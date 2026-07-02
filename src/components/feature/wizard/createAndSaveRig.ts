/**
 * createAndSaveRig — unified save logic extracted from NewRigWizard.
 *
 * Handles: system creation, location profile, seasonal PSH, alternator defaults,
 * tilt defaults, soiling defaults, load profile bridging, and DB persistence.
 */

import { supabase } from "@/lib/supabase";
import {
  OffGridSystem, LocationProfile,
  SYSTEM_TYPE_META, generateId,
  upsertSystemAsync, upsertLocationProfileAsync,
  setActiveSystemId,
} from "@/lib/systemData";
import { refreshSnapshotAndNotify } from "@/lib/wattSnapshot";
import {
  saveAllLoadProfiles,
  loadAllLoadProfiles,
  setActiveLoadProfileId,
  type SavedLoadProfile,
} from "@/pages/rig-hub/loads/data";
import { bridgeWizardLoadsToProfile } from "@/lib/wizardLoadsBridge";
import { getModelById } from "@/lib/manufacturerModels";
import { type SeasonKey } from "@/lib/seasonDetect";
import { getBrowserLocaleCountry } from "@/lib/wizardShared";
import type { SolarProfile, getWorstMonthInSeasons } from "@/lib/solarApi";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { EditableSpec } from "./EditableSpec";
import type { LifestyleProfile } from "./WizardLifestyleStep";
import type { QuickLoad } from "@/lib/rigTypeConfig";
import type { RegionPreset } from "@/lib/wizardShared";
import type { User } from "@supabase/supabase-js";
import type { WizardIntent } from "@/lib/wizardIntentCopy";
import type { HaveType } from "@/pages/new-rig/components/HaveSelector";
import { DURATION_OPTIONS } from "@/lib/wizardShared";

export interface CreateAndSaveRigOpts {
  mode: "plan" | "gear" | "prebuilt" | null;
  wizardVoltage: number;
  rigName: string;
  meta: ReturnType<typeof getMeta>;
  systemType: string;
  selectedRegion: RegionPreset | null;
  selectedSeasons: SeasonKey[];
  selectedLoads: Set<string>;
  selectedBrand: string | null;
  selectedModelId: string | null;
  selectedYear: number | null;
  editableSpec: EditableSpec | null;
  atomicInventory: AtomicInventory;
  calculateSizing: () => { batteryAh: number; solarW: number; dailyWh: number; bufferedDailyWh: number; sunHours: number };
  getAllActiveLoads: () => QuickLoad[];
  seasonSunHours: number | null;
  solarProfile?: SolarProfile | null;
  seasonDurations: Record<SeasonKey, LifestyleProfile | null>;
  autonomyDays: number;
  currentSetup: { batteryAh: number; solarW: number; inverterW: number | null } | null;
  user: User | null;
  timeOverrides?: Record<string, { segments: { startHour: number; endHour: number }[] }>;
  loadEdits?: Record<string, { watts?: number; dutyCycle?: number; variantLabel?: string; hours?: number }>;
  /** The wizard intent from the entry flow — drives outcome personalisation */
  intent?: WizardIntent | null;
  /** What the user said they have — drives step filtering and build_mode */
  haveType?: HaveType | null;
  /** If provided, update this existing system instead of creating a new one (wizard draft flow) */
  existingSystemId?: string | null;
}

function getMeta(systemType: string) {
  return SYSTEM_TYPE_META[systemType];
}

// Default alternator by rig type
const DEFAULT_ALTERNATOR_BY_TYPE: Record<string, { amps: number; type: string }> = {
  van: { amps: 130, type: "standard" },
  rv: { amps: 160, type: "standard" },
  truck: { amps: 140, type: "standard" },
  rooftop_tent: { amps: 140, type: "standard" },
  skoolie: { amps: 160, type: "standard" },
  marine: { amps: 80, type: "standard" },
  cabin: { amps: 0, type: "none" },
  caravan: { amps: 0, type: "none" },
  camper_trailer: { amps: 0, type: "none" },
};

// Flat/flush mount rig types
const FLUSH_TYPES = ["van", "rv", "caravan", "camper_trailer", "truck", "skoolie", "rooftop_tent"];
const TILT_RACK_TYPES = ["cabin", "shed"];

export async function createAndSaveRig(opts: CreateAndSaveRigOpts): Promise<{ systemId: string | null; destination: string }> {
  const {
    mode, wizardVoltage, rigName, meta, systemType, selectedRegion,
    selectedSeasons, selectedLoads, selectedBrand, selectedModelId,
    selectedYear, editableSpec, atomicInventory, calculateSizing,
    getAllActiveLoads, seasonSunHours, seasonDurations, autonomyDays,
    currentSetup, user, intent, haveType,
  } = opts;

  const systemId = opts.existingSystemId ?? generateId("sys");
  const isUpdate = !!opts.existingSystemId;
  const locId = generateId("loc");
  const now = new Date().toISOString();
  const voltage = wizardVoltage;

  let sizing = calculateSizing();

  if (mode === "prebuilt" && editableSpec && selectedModelId) {
    const model = getModelById(selectedModelId);
    if (model) {
      const totalAh = editableSpec.batteryAh * editableSpec.batteryQty;
      sizing = {
        ...sizing,
        batteryAh: totalAh,
        solarW: editableSpec.panelWatts * editableSpec.panelQty,
      };
    }
  }

  if (mode === "plan" && currentSetup) {
    if (currentSetup.batteryAh > 0) sizing.batteryAh = currentSetup.batteryAh;
    if (currentSetup.solarW > 0) sizing.solarW = currentSetup.solarW;
  }

  let existingComponents: OffGridSystem["existingComponents"];

  if (atomicInventory && (atomicInventory.batteries.length > 0 || atomicInventory.solarArrays.length > 0)) {
    const primaryBattery = atomicInventory.batteries[0] ?? null;
    existingComponents = {
      battery: primaryBattery ? {
        brand: primaryBattery.brand,
        model: primaryBattery.model,
        ah: primaryBattery.nominalAh,
        qty: atomicInventory.batteries.reduce((sum, b) => sum + b.qty, 0),
        chemistry: primaryBattery.chemistry,
        voltageV: primaryBattery.nominalVoltage,
      } : null,
      panels: atomicInventory.solarArrays.length > 0 ? {
        brand: atomicInventory.solarArrays[0].brand,
        model: atomicInventory.solarArrays.map((a) => a.model).join(" + "),
        watts: atomicInventory.solarArrays.reduce((sum, a) => sum + a.wattsPerPanel * a.qty, 0),
        qty: 1,
        voc: atomicInventory.solarArrays[0].voc,
        isc: atomicInventory.solarArrays[0].isc,
      } : null,
      mppt: atomicInventory.chargeControllers.length > 0 ? {
        brand: atomicInventory.chargeControllers[0].brand,
        model: atomicInventory.chargeControllers.map((c) => c.model).join(" + "),
        maxChargeA: atomicInventory.chargeControllers.reduce((sum, c) => sum + c.maxChargeA, 0),
        maxPvV: atomicInventory.chargeControllers[0].maxPvVoltage,
      } : null,
      inverter: atomicInventory.inverters.length > 0 ? {
        brand: atomicInventory.inverters[0].brand,
        model: atomicInventory.inverters.map((i) => i.model).join(" + "),
        watts: Math.max(...atomicInventory.inverters.map((i) => i.continuousW)),
        type: atomicInventory.inverters[0].inverterType === "inverter_charger" ? "inverter-charger" : "pure-sine",
      } : null,
      dcdc: atomicInventory.dcdcChargers.length > 0 ? {
        brand: atomicInventory.dcdcChargers[0].brand,
        model: atomicInventory.dcdcChargers.map((d) => d.model).join(" + "),
        outputA: atomicInventory.dcdcChargers.reduce((sum, d) => sum + d.outputA, 0),
      } : null,
    };
  } else if (mode === "prebuilt" && editableSpec && selectedModelId) {
    const model = getModelById(selectedModelId);
    existingComponents = {
      battery: {
        brand: model?.factory.batteryBrand || model?.brand || "Factory",
        model: model?.factory.batteryModel || "Factory",
        ah: editableSpec.batteryAh,
        qty: editableSpec.batteryQty,
        chemistry: editableSpec.batteryChemistry as OffGridSystem["existingComponents"]["battery"]["chemistry"],
        voltageV: model?.factory.voltage ?? 12,
      },
      panels: {
        brand: model?.factory.panelBrand || model?.brand || "Factory",
        model: "Factory Panel",
        watts: editableSpec.panelWatts,
        qty: editableSpec.panelQty,
        voc: null,
        isc: null,
      },
      mppt: editableSpec.hasMppt ? {
        brand: model?.factory.mpptBrand || model?.brand || "Factory",
        model: model?.factory.mpptModel || "Factory MPPT",
        maxChargeA: editableSpec.mpptMaxChargeA,
        maxPvV: model?.factory.voltage ? model.factory.voltage * 2 : null,
      } : null,
      inverter: editableSpec.hasInverter ? {
        brand: model?.factory.inverterBrand || model?.brand || "Factory",
        model: model?.factory.inverterModel || "Factory Inverter",
        watts: editableSpec.inverterWatts,
        type: (model?.factory.inverterType || "pure-sine") as OffGridSystem["existingComponents"]["inverter"]["type"],
      } : null,
      dcdc: editableSpec.hasDcdc ? {
        brand: model?.factory.dcdcBrand || model?.brand || "Factory",
        model: model?.factory.dcdcModel || "Factory DC-DC",
        outputA: editableSpec.dcdcOutputA,
      } : null,
    };
  } else {
    existingComponents = {
      battery: { brand: "Recommended", model: `${sizing.batteryAh}Ah LiFePO4`, ah: sizing.batteryAh, qty: 1, chemistry: "lifepo4", voltageV: voltage },
      panels: { brand: "Recommended", model: `${sizing.solarW}W Array`, watts: sizing.solarW, qty: 1, voc: null, isc: null },
      inverter: null,
      mppt: null,
      dcdc: null,
    };
  }

  const selectedModel = mode === "prebuilt" && selectedModelId ? getModelById(selectedModelId) : null;
  const vd = selectedModel?.vehicleDefaults;

  const primaryUse = (() => {
    const durations = selectedSeasons.map((s) => seasonDurations[s]).filter(Boolean);
    if (durations.includes("fulltime")) return "fulltime";
    if (durations.includes("touring")) return "touring";
    return "weekend";
  })();

  const system: OffGridSystem = {
    id: systemId,
    name: rigName.trim() || `My ${meta?.label.split(" / ")[0] ?? "Rig"}`,
    type: systemType,
    color: meta.color,
    voltage: voltage as OffGridSystem["voltage"],
    powerMode: "ac-dc",
    vehicleMake: mode === "prebuilt" ? (selectedModel?.brand ?? selectedBrand ?? null) : null,
    vehicleModel: mode === "prebuilt" ? (selectedModel?.model ?? null) : null,
    vehicleYear: mode === "prebuilt" && selectedYear ? String(selectedYear) : null,
    vehicleColor: null,
    vehicleLengthM: vd?.lengthM ?? null,
    vehicleHeightM: vd?.heightM ?? null,
    vehicleWidthM: vd?.widthM ?? null,
    vehicleWeightKg: vd?.weightKg ?? null,
    alternator: vd?.alternatorAmps ? {
      hasAlternator: true,
      alternatorAmps: vd.alternatorAmps,
      alternatorType: vd.alternatorType ?? "standard",
      engineType: vd.engineType ?? "diesel",
    } : null,
    existingComponents,
    atomicInventory: (mode === "gear" || mode === "plan") && atomicInventory.batteries.length > 0 ? atomicInventory : null,
    locationProfileIds: [locId],
    activeLocationProfileId: locId,
    photoUrl: null,
    sortOrder: 0,
    buildStatus: mode === "gear" || mode === "prebuilt" ? "built" : "planning",
    primaryUse,
    locationHint: null,
    autonomyDays,
    createdAt: now,
    updatedAt: now,
    motto: null,
    manufacturerBrand: mode === "prebuilt" ? selectedBrand : null,
    manufacturerModel: mode === "prebuilt" ? (selectedModel?.model ?? null) : null,
    manufacturerModelId: mode === "prebuilt" ? selectedModelId : null,
    manufacturerYear: mode === "prebuilt" ? selectedYear : null,
    rigOrigin: mode === "prebuilt" ? "prebuilt" : mode === "gear" ? "gear" : "diy",
    isDemo: !user,
    panelMountType: vd?.panelMountType ?? null,
    panelTilt: null,
    roofDirection: null,
    shadeRisk: null,
    roofMaterial: vd?.roofMaterial ?? null,
    hasSolarPrewire: vd?.hasSolarPrewire ?? null,
    maxRoofLoadKg: vd?.maxRoofLoadKg ?? null,
    gvmKg: vd?.gvmKg ?? null,
    payloadKg: vd?.payloadKg ?? null,
    batteryBoxLocation: vd?.batteryBoxLocation ?? null,
    shorePower: mode === "prebuilt" && editableSpec?.hasShorepower
      ? { hasInlet: true, inletAmps: 15, inletType: "15a_standard" }
      : ["van", "campervan", "motorhome", "rv", "caravan", "camper_trailer", "truck", "skoolie"].includes(systemType)
        ? { hasInlet: true, inletAmps: 15, inletType: "15a_standard" }
        : null,
  };

  const location: LocationProfile = {
    id: locId,
    systemId,
    name: "Home Base",
    locationName: selectedRegion?.label ?? "My Location",
    lat: selectedRegion?.lat ?? null,
    lon: selectedRegion?.lon ?? null,
    country: selectedRegion?.country ?? getBrowserLocaleCountry(),
    selectedSeasons: selectedSeasons.length > 0 ? selectedSeasons : ["summer", "autumn", "winter", "spring"],
    avgSunHours: sizing.sunHours,
    tilt: 15,
    roofDirection: 0,
    shadeRisk: "medium",
    selectedMount: "roof_fixed",
    selectedCharging: ["solar"],
    installationZones: [],
    autonomyDays,
    seasonDurations: Object.fromEntries(
      selectedSeasons.map((s) => [s, seasonDurations[s] ?? "weekend"]),
    ),
    seasonalAutonomy: Object.fromEntries(
      selectedSeasons.map((s) => {
        const dur = seasonDurations[s] ?? "weekend";
        const opt = DURATION_OPTIONS.find((d) => d.id === dur);
        return [s, opt?.autonomyDays ?? 1];
      }),
    ),
    createdAt: now,
    updatedAt: now,
  };

  await upsertSystemAsync(system);
  await upsertLocationProfileAsync(location);

  // If updating an existing draft, flip status to active
  if (isUpdate && user) {
    await supabase
      .from("saved_systems")
      .update({ status: "active", updated_at: now })
      .eq("id", systemId)
      .eq("user_id", user.id);
  }

  // Persist seasonal PSH, alternator, tilt, soiling, and completion_status
  if (user) {
    const ALL_SEASONS: SeasonKey[] = ["summer", "autumn", "winter", "spring"];
    const seasonsToStore = selectedSeasons.length > 0 ? selectedSeasons : ALL_SEASONS;
    const seasonalPshData: Record<string, number> = {};

    // Use ERA5 solar profile for per-season PSH
    const sp = opts.solarProfile as SolarProfile | null | undefined;
    // Dynamic import to avoid circular deps
    const { getWorstMonthInSeasons: worstImport } = await import("@/lib/solarApi");
    for (const s of seasonsToStore) {
      const worstForSeason = sp ? worstImport(sp, [s]) : null;
      seasonalPshData[s] = worstForSeason?.psh ?? seasonSunHours ?? selectedRegion?.sunHours ?? 5.0;
    }

    // Alternator defaults
    const typeAlternator = DEFAULT_ALTERNATOR_BY_TYPE[systemType] ?? { amps: 130, type: "standard" };
    const alternatorData = (system.alternator as Record<string, unknown> | null) ?? {
      amps: typeAlternator.amps,
      type: typeAlternator.type,
      is_default: true,
    };

    let dbAlternator = alternatorData;
    if ("hasAlternator" in alternatorData) {
      const alt = alternatorData as { hasAlternator: boolean; alternatorAmps: number; alternatorType: string };
      dbAlternator = { amps: alt.alternatorAmps, type: alt.alternatorType, is_default: false };
    }

    // Rig-type aware tilt default
    const primaryFixedArray = atomicInventory.solarArrays.find(
      (a) => a.mountType !== "portable-ground" && a.mountType !== "portable-roof"
    );
    const lat = selectedRegion?.lat ?? null;
    const latBasedTilt = lat != null ? Math.round(Math.abs(lat)) : 30;

    let defaultTilt: number;
    if (primaryFixedArray?.tiltAngle != null) {
      defaultTilt = primaryFixedArray.tiltAngle;
    } else if (FLUSH_TYPES.includes(systemType)) {
      defaultTilt = 0;
    } else if (TILT_RACK_TYPES.includes(systemType)) {
      defaultTilt = latBasedTilt;
    } else if (systemType === "marine") {
      defaultTilt = 20;
    } else {
      defaultTilt = Math.min(15, latBasedTilt);
    }

    // Soiling default: region + rig type
    const { getRegionSoilingDefault } = await import("@/components/feature/wizard/wiring/SolarArrayConfigPanel");
    const baseSoiling = getRegionSoilingDefault(selectedRegion?.id ?? null);
    const soilingOverride: Record<string, string> = {
      marine: "coastal",
      cabin: baseSoiling === "heavy" ? "moderate" : baseSoiling,
    };
    const finalSoiling = soilingOverride[systemType] ?? baseSoiling;

    const storedSeasons = selectedSeasons.length > 0 ? selectedSeasons : ALL_SEASONS;
    const hasMonitoring = atomicInventory.monitoringDevices && atomicInventory.monitoringDevices.length > 0;

    const updatePayload: Record<string, unknown> = {
      seasonal_psh: seasonalPshData,
      selected_seasons: storedSeasons,
      alternator: dbAlternator,
      tilt: defaultTilt,
      roof_direction: atomicInventory.solarArrays.length > 0 ? (atomicInventory.solarArrays[0].azimuth ?? null) : null,
      shade_risk: atomicInventory.solarArrays.length > 0 ? (atomicInventory.solarArrays[0].shadeRisk ?? "light") : null,
      soiling_level: finalSoiling,
      completion_status: {
        cable_runs: { completed: false, last_checked: null },
        fuse_sizing: { completed: false, last_checked: null },
        busbar: { completed: false, last_checked: null },
        grounding: { completed: false, last_checked: null },
        monitoring: { completed: hasMonitoring, last_checked: hasMonitoring ? new Date().toISOString() : null },
        lvd: { completed: false, last_checked: null },
      },
    };

    // --- write wizard_progress so other features (trips, diagnosis, trip-planner, monitoring)
    //     know what the wizard was doing and what gear was sized / audited / verified ---
    if (intent) {
      const sizing = calculateSizing();
      const now = new Date().toISOString();
      updatePayload.wizard_progress = {
        intent,
        haveType: haveType ?? null,
        sizing: {
          solarW: sizing.solarW,
          batteryAh: sizing.batteryAh,
          dailyWh: sizing.dailyWh,
          bufferedDailyWh: sizing.bufferedDailyWh,
          sunHours: sizing.sunHours,
        },
        completedAt: now,
      };

      // derive build_mode from intent + haveType
      const BUILD_MODE: Record<string, string> = {
        plan_from_scratch: "sizing",
        build_new_rig: "sizing",
        already_have_gear: "audit",
        upgrade_existing: "upgrade",
        prebuilt_kit: "verify",
        plan_trip: "operational",
        get_help: "diagnose",
      };
      updatePayload.build_mode = BUILD_MODE[intent] ?? null;
    }

    const { error: updateErr } = await supabase
      .from("saved_systems")
      .update(updatePayload)
      .eq("id", systemId)
      .eq("user_id", user.id);

    if (updateErr) {
      console.error("[createAndSaveRig] Failed to persist seasonal PSH / alternator:", updateErr);
      // Non-fatal — the base system is saved, just missing enrichment
    }
  }

  setActiveSystemId(systemId);

  const active = getAllActiveLoads();
  const { dcLoads, acLoads } = bridgeWizardLoadsToProfile(
    active,
    opts.timeOverrides ?? {},
    opts.loadEdits ?? {},
    selectedSeasons,
  );

  const loadProfile: SavedLoadProfile = {
    id: generateId("lp"),
    setupId: systemId,
    name: "Wizard loads",
    dcLoads,
    acLoads,
    savedAt: now,
  };

  const existingProfiles = loadAllLoadProfiles();
  saveAllLoadProfiles([...existingProfiles, loadProfile]);
  setActiveLoadProfileId(systemId, loadProfile.id);

  if (user) {
    await supabase.from("load_profiles").upsert({
      id: loadProfile.id,
      user_id: user.id,
      system_id: systemId,
      name: loadProfile.name,
      dc_loads: dcLoads,
      ac_loads: acLoads,
      updated_at: now,
    }, { onConflict: "id" });
  }

  // Trigger a fresh rig snapshot so Watt has current data immediately after wizard
  setTimeout(() => refreshSnapshotAndNotify(systemId), 2000);

  return { systemId, destination: `/rigs/${systemId}` };
}