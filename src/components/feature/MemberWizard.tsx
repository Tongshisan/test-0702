/**
 * MemberWizard — Persisted rig sizing for logged-in members
 *
 * - Reuses AhaWizard step components for consistent feel
 * - Auto-saves draft to Supabase after every step change
 * - LoadPlannerRig handles loads (V2 unified component)
 * - BirthMomentStep replaces cinematic guest results
 * - No guest-specific behavior (no sessionStorage, no signup CTAs)
 */

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { supabase } from "@/lib/supabase";
import { hapticManager } from "@/lib/hapticManager";
import { soundManager } from "@/lib/soundManager";

import {
  OffGridSystem,
  LocationProfile,
  generateId,
  SYSTEM_TYPE_META,
  upsertSystemAsync,
  upsertLocationProfileAsync,
  setActiveSystemId,
} from "@/lib/systemData";
import {
  getRigTypesForRegion,
  getSystemVoltage,
  DEFAULT_LOADS_BY_TYPE,
  AC_DEFAULTS_BY_TYPE,
  QUICK_LOADS_BY_TYPE,
  getLoadsForMode,
  getDefaultSelectedLoads,
  type QuickLoad,
  type WizardMode,
} from "@/lib/rigTypeConfig";
import { useAppliances, getEffectiveHoursForSeason } from "@/hooks/useAppliances";
import { type SeasonKey } from "@/lib/seasonDetect";
import { fetchSolarProfile, getWorstMonthInSeasons, type SolarProfile } from "@/lib/solarApi";
import { computeDeratingFactors } from "@/lib/solarEngine";

import WizardHeader from "./wizard/WizardHeader";
import WizardLocationStep from "./wizard/WizardLocationStep";
import WizardRigTypeStep from "./wizard/WizardRigTypeStep";
import WizardSeasonStep from "./wizard/WizardSeasonStep";
import WizardCurrentSetupStep from "./wizard/WizardCurrentSetupStep";
import LoadPlannerRig from "./loadPlannerV2/LoadPlannerRig";
import type { LoadInstance } from "./loadPlannerV2/types";
import BirthMomentStep from "./wizard/BirthMomentStep";
import WizardCrunching from "./wizard/WizardCrunching";

import { useDraftRig } from "@/hooks/useDraftRig";
import {
  type WizardStep,
  REGIONS,
  REGION_COUNTRIES,
  detectHomeCountry,
  getBrowserLocaleCountry,
  DC_BASE_LOADS,
} from "@/lib/wizardShared";

const AUTO_ADVANCE_MS = 400;

interface MemberWizardProps {
  onComplete?: () => void;
  /** When true, suppress full-page chrome (hero, blobs, header) — parent shell owns it */
  embedded?: boolean;
}

export default function MemberWizard({ onComplete, embedded }: MemberWizardProps) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { saveDraft, loadDraft, deleteDraft } = useDraftRig();
  const homeCountry = detectHomeCountry();

  const [step, setStep] = useState<WizardStep>("location");
  const [direction, setDirection] = useState<"forward" | "back">("forward");
  const mode: WizardMode = "build";
  const [selectedType, setSelectedType] = useState<OffGridSystem["type"] | null>(null);
  const [selectedSeasons, setSelectedSeasons] = useState<SeasonKey[]>([]);
  const [seasonSunHours, setSeasonSunHours] = useState<number | null>(null);
  const [rigName, setRigName] = useState("");
  const [selectedRegion, setSelectedRegion] = useState<
    (typeof REGIONS)[number] | null
  >(null);
  const [selectedLoads, setSelectedLoads] = useState<Set<string>>(new Set());
  /** Loads the user has explicitly REMOVED — never re-added by auto-preselection. */
  const [manuallyDeselectedLoads, setManuallyDeselectedLoads] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [sizingResult, setSizingResult] = useState<{
    batteryAh: number;
    solarW: number;
    dailyWh: number;
    sunHours: number;
  } | null>(null);
  const [activeLoads, setActiveLoads] = useState<QuickLoad[]>([]);
  const [showCrunching, setShowCrunching] = useState(false);
  const [wizardVoltage, setWizardVoltage] = useState<number>(12);
  const [wizardRigName, setWizardRigName] = useState<string>("");
  const [solarProfile, setSolarProfile] = useState<SolarProfile | null>(null);
  const [solarProfileLoading, setSolarProfileLoading] = useState(false);
  const [currentSetup, setCurrentSetup] = useState<{
    batteryAh: number;
    solarW: number;
    inverterW: number | null;
  } | null>(null);
  const [memberTimeOverrides, setMemberTimeOverrides] = useState<Record<string, { segments: { startHour: number; endHour: number }[] }>>({});
  const [memberLoadEdits, setMemberLoadEdits] = useState<Record<string, { watts?: number; dutyCycle?: number; variantLabel?: string; hours?: number }>>({});
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const draftRestored = useRef(false);

  // ── Load draft on mount ────────────────────────────────────────────
  useEffect(() => {
    if (!user || draftRestored.current) return;
    loadDraft().then((draft) => {
      if (draft && draft.step && draft.step !== "aha") {
        setStep(draft.step as WizardStep);
        if (draft.selectedType) setSelectedType(draft.selectedType as OffGridSystem["type"]);
        if (draft.selectedRegionId) {
          const found = REGIONS.find((r) => r.id === draft.selectedRegionId);
          if (found) setSelectedRegion(found);
        }
        if (draft.selectedSeasons?.length) setSelectedSeasons(draft.selectedSeasons as SeasonKey[]);
        if (draft.selectedLoads?.length) setSelectedLoads(new Set(draft.selectedLoads));
        if (draft.rigName) {
          setRigName(draft.rigName);
          setWizardRigName(draft.rigName);
        }
        if (draft.voltage) setWizardVoltage(draft.voltage);
        if (draft.currentSetup) setCurrentSetup(draft.currentSetup);
        if (draft.manuallyDeselectedLoads?.length) {
          setManuallyDeselectedLoads(new Set(draft.manuallyDeselectedLoads as string[]));
        }
      }
      draftRestored.current = true;
    });
  }, [user, loadDraft]);

  // ── Auto-save draft after every meaningful change ──────────────────
  const queueAutoSave = useCallback(() => {
    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(() => {
      if (!user || step === "aha" || step === "saving") return;
      saveDraft({
        step,
        selectedType,
        selectedRegionId: selectedRegion?.id ?? null,
        selectedSeasons,
        selectedLoads: Array.from(selectedLoads),
        manuallyDeselectedLoads: Array.from(manuallyDeselectedLoads),
        rigName: wizardRigName || rigName,
        currentSetup,
        voltage: wizardVoltage,
      }).catch(() => {
        /* silent */
      });
    }, 800);
  }, [user, step, selectedType, selectedRegion, selectedSeasons, selectedLoads, rigName, wizardRigName, currentSetup, wizardVoltage, saveDraft]);

  useEffect(() => {
    queueAutoSave();
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, [queueAutoSave]);

  // ── Pre-fetch solar profile ────────────────────────────────────────
  useEffect(() => {
    if (!selectedRegion) {
      setSolarProfile(null);
      return;
    }
    let cancelled = false;
    setSolarProfileLoading(true);
    fetchSolarProfile(
      selectedRegion.lat,
      selectedRegion.lon,
      Math.abs(selectedRegion.lat),
      180,
    )
      .then((profile) => {
        if (!cancelled) {
          setSolarProfile(profile);
          setSolarProfileLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setSolarProfileLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedRegion?.id]);

  // ── Auto-generate rig name + voltage when type selected ────────────
  useEffect(() => {
    if (selectedType) {
      const label = buildTypes.find((b) => b.id === selectedType)?.label.split(" / ")[0] ?? "Rig";
      const generated = `My ${label}`;
      setRigName(generated);
      setWizardRigName(generated);
      setWizardVoltage(getSystemVoltage(selectedType));
    }
  }, [selectedType]);

  const buildTypes = selectedRegion
    ? getRigTypesForRegion(selectedRegion.country)
    : getRigTypesForRegion();
  const systemType = selectedType ?? "van";
  const meta = SYSTEM_TYPE_META[systemType];
  const baseQuickLoads = QUICK_LOADS_BY_TYPE[systemType] ?? QUICK_LOADS_BY_TYPE.van;
  const quickLoads = getLoadsForMode(baseQuickLoads, mode ?? "build", selectedRegion?.id ?? "");

  // ── DB seasonal enrichment (same as NewRigWizard) ─────────────────────────────
  // Fetch DB appliances for this rig type and enrich the local preset list with
  // real seasonal_defaults so load cards + Wh calculations use accurate per-season hours.
  const { presets: dbPresetsDC } = useAppliances({
    type: "dc",
    rigType: systemType,
    enabled: !!selectedType,
  });
  const { presets: dbPresetsAC } = useAppliances({
    type: "ac",
    rigType: systemType,
    enabled: !!selectedType,
  });

  const dbPresets = useMemo(() => [...dbPresetsDC, ...dbPresetsAC], [dbPresetsDC, dbPresetsAC]);

  // Quick loads are used directly — no DB seasonalDefaults enrichment needed.
  // Seasonal variation is handled by loadClass/activeSeasons on the QuickLoad
  // presets (from DEFAULT_SEASONAL_BY_TYPE in rigTypeConfig.ts).

  // ── Pre-select defaults when type changes (region + intent aware) ──────────
  useEffect(() => {
    if (!selectedType) return;
    if (selectedLoads.size > 0) return; // preserve user selections
    const defaults = getDefaultSelectedLoads(
      selectedType,
      quickLoads,
      selectedRegion?.country ?? "",
      null,
      manuallyDeselectedLoads,
    );
    setSelectedLoads(defaults);
  }, [selectedType, quickLoads, selectedRegion?.country, manuallyDeselectedLoads]);

  const canAdvance = useCallback(() => {
    switch (step) {
      case "location":
        return selectedRegion !== null;
      case "type":
        return selectedType !== null;
      case "setup":
        return true;
      case "season":
        return selectedSeasons.length > 0;
      case "loads":
        return true;
      default:
        return false;
    }
  }, [step, selectedRegion, selectedType, selectedSeasons]);

  const getAllActiveLoads = useCallback(() => {
    const base = quickLoads.filter(
      (l) => DC_BASE_LOADS.has(l.id) || selectedLoads.has(l.id),
    );
    const hasAcLoads = base.some((l) => l.isAc);
    return base.filter((l) => l.id !== "inverter" || hasAcLoads);
  }, [selectedLoads, quickLoads]);

  const calculateSizing = useCallback(() => {
    const loads = getAllActiveLoads();
    const dailyWh = loads.reduce(
      (sum, l) => sum + l.watts * l.hours * (l.dutyCycle ?? 1),
      0,
    );
    const sunHours = seasonSunHours ?? selectedRegion?.sunHours ?? 5.0;
    const voltage = wizardVoltage;
    const batteryAh = Math.ceil((dailyWh * 2) / (voltage * 0.9));
    // Dynamic derating — uses rig type + seasons + voltage (mount/tilt/shade refined later in Rig Hub)
    const derating = computeDeratingFactors({
      system_type: selectedType ?? "van",
      voltage,
      avg_sun_hours: sunHours,
      selected_seasons: selectedSeasons,
      autonomy_days: 2,
      mount_type: null,
      tilt_angle: null,
      roof_direction: null,
      shade_risk: null,
      real_temp_mean_c: null,
    });
    const sysEff = Math.max(0.45, Math.min(0.90, 1 - derating.totalSolarLossPercent / 100));
    const solarW = Math.ceil(dailyWh / (sunHours * sysEff));
    return { batteryAh, solarW, dailyWh, sunHours };
  }, [getAllActiveLoads, selectedRegion, seasonSunHours, wizardVoltage, selectedType, selectedSeasons]);

  const getLiveEstimate = useCallback(() => {
    if (!selectedRegion) return null;
    const loads = getAllActiveLoads();
    const dailyWh = loads.reduce(
      (sum, l) => sum + l.watts * l.hours * (l.dutyCycle ?? 1),
      0,
    );
    const voltage = wizardVoltage;
    const batteryAh = Math.ceil((dailyWh * 2) / (voltage * 0.9));
    const sunHours = seasonSunHours ?? selectedRegion?.sunHours ?? 5.0;
    const derating = computeDeratingFactors({
      system_type: selectedType ?? "van",
      voltage,
      avg_sun_hours: sunHours,
      selected_seasons: selectedSeasons,
      autonomy_days: 2,
      mount_type: null,
      tilt_angle: null,
      roof_direction: null,
      shade_risk: null,
      real_temp_mean_c: null,
    });
    const sysEff = Math.max(0.45, Math.min(0.90, 1 - derating.totalSolarLossPercent / 100));
    const solarW = Math.ceil(dailyWh / (sunHours * sysEff));
    return { batteryAh, solarW, dailyWh };
  }, [getAllActiveLoads, selectedRegion, seasonSunHours, wizardVoltage, selectedType, selectedSeasons]);

  // ── Finalize: create rig, clear draft, show birth moment ─────────
  const handleCreateBuild = useCallback(async () => {
    hapticManager.trigger("heavyClick");
    soundManager.playSequence(["buttonClick", "success"], 120);
    setStep("saving");
    setShowCrunching(true);
    setSaving(true);

    const loads = getAllActiveLoads();
    setActiveLoads(loads);
    const sizing = calculateSizing();
    setSizingResult(sizing);

    await new Promise((resolve) => setTimeout(resolve, 1800));
    setShowCrunching(false);

    try {
      const systemId = generateId("sys");
      const locId = generateId("loc");
      const now = new Date().toISOString();
      const voltage = wizardVoltage;

      const system: OffGridSystem = {
        id: systemId,
        name: wizardRigName || rigName,
        type: systemType,
        color: meta.color,
        voltage: voltage as OffGridSystem["voltage"],
        powerMode: "ac-dc",
        vehicleMake: null,
        vehicleModel: null,
        vehicleYear: null,
        vehicleColor: null,
        alternator: null,
        existingComponents: {
          battery: {
            brand: "Recommended",
            model: `${sizing.batteryAh}Ah LiFePO4`,
            ah: sizing.batteryAh,
            qty: 1,
            chemistry: "lifepo4",
            voltageV: voltage,
          },
          panels: {
            brand: "Recommended",
            model: `${sizing.solarW}W Array`,
            watts: sizing.solarW,
            qty: 1,
            voc: null,
            isc: null,
          },
          inverter: null,
          mppt: null,
          dcdc: null,
        },
        locationProfileIds: [locId],
        activeLocationProfileId: locId,
        photoUrl: null,
        sortOrder: 0,
        buildStatus: "planning",
        primaryUse: "weekend",
        locationHint: null,
        autonomyDays: 2,
        createdAt: now,
        updatedAt: now,
        vehicleLengthM: null,
        vehicleHeightM: null,
        vehicleWidthM: null,
        vehicleWeightKg: null,
        manufacturerBrand: null,
        manufacturerModel: null,
        manufacturerModelId: null,
        manufacturerYear: null,
        rigOrigin: null,
        motto: null,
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
        autonomyDays: 2,
        createdAt: now,
        updatedAt: now,
      };

      await upsertSystemAsync(system);
      await upsertLocationProfileAsync(location);
      setActiveSystemId(systemId);

      const dcLoads = quickLoads
        .filter(
          (l) =>
            DC_BASE_LOADS.has(l.id) ||
            (selectedLoads.has(l.id) && !l.isAc),
        )
        .map((l) => ({
          id: `${l.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          presetId: l.id,
          label: l.label,
          icon: l.icon,
          watts: l.watts,
          hoursPerDay: l.hours,
          qty: 1,
          type: "dc" as const,
          category: "DC",
          enabled: true,
        }));
      const acLoads = quickLoads
        .filter((l) => selectedLoads.has(l.id) && l.isAc)
        .map((l) => ({
          id: `${l.id}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          presetId: l.id,
          label: l.label,
          icon: l.icon,
          watts: l.watts,
          hoursPerDay: l.hours,
          qty: 1,
          type: "ac" as const,
          category: "AC",
          enabled: true,
        }));

      // Save canonical load profile to Supabase (single source of truth)
      await supabase.from("load_profiles").upsert({
        id: generateId("lp"),
        user_id: user!.id,
        system_id: systemId,
        name: "Wizard loads",
        dc_loads: dcLoads,
        ac_loads: acLoads,
        updated_at: now,
      }, { onConflict: "id" });

      // Clear draft since rig is finalized
      await deleteDraft();

      setStep("aha");
      setSaving(false);
      hapticManager.trigger("milestone");
      soundManager.playSequence(["notification", "success", "milestone"], 200);
    } catch (err) {
      setSaving(false);
      showToast("Something went wrong creating your rig", "error");
      console.error(err);
    }
  }, [
    user,
    rigName,
    systemType,
    meta,
    selectedRegion,
    selectedSeasons,
    selectedLoads,
    calculateSizing,
    showToast,
    wizardRigName,
    wizardVoltage,
    deleteDraft,
    quickLoads,
  ]);

  // ── Save & Exit ──────────────────────────────────────────────────
  const handleSaveExit = useCallback(async () => {
    await saveDraft({
      step,
      selectedType,
      selectedRegionId: selectedRegion?.id ?? null,
      selectedSeasons,
      selectedLoads: Array.from(selectedLoads),
      manuallyDeselectedLoads: Array.from(manuallyDeselectedLoads),
      rigName: wizardRigName || rigName,
      currentSetup,
      voltage: wizardVoltage,
    });
    showToast("Draft saved. You can continue anytime from your Rig Hub.", "success");
    onComplete?.();
    navigate("/rigs");
  }, [
    step,
    selectedType,
    selectedRegion,
    selectedSeasons,
    selectedLoads,
    rigName,
    wizardRigName,
    currentSetup,
    wizardVoltage,
    saveDraft,
    showToast,
    onComplete,
    navigate,
  ]);

  // ── Navigation helpers ────────────────────────────────────────────
  const goToStep = useCallback(
    (nextStep: WizardStep, dir: "forward" | "back" = "forward") => {
      setDirection(dir);
      setStep(nextStep);
    },
    [],
  );

  const handleRegionSelect = useCallback((region: (typeof REGIONS)[number]) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("buttonClick");
    setSelectedRegion(region);
  }, []);

  const handleTypeSelect = useCallback((id: string) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("buttonClick");
    setSelectedType(id as OffGridSystem["type"]);
  }, []);

  const handleSeasonSelect = useCallback(
    (season: SeasonKey) => {
      hapticManager.trigger("buttonPress");
      soundManager.play("toggle");
      setSelectedSeasons((prev) => {
        const hasSeason = prev.includes(season);
        const next = hasSeason ? prev.filter((s) => s !== season) : [...prev, season];
        if (next.length === 0) {
          setSeasonSunHours(null);
        } else if (solarProfile) {
          const worst = getWorstMonthInSeasons(solarProfile, next);
          if (worst) {
            setSeasonSunHours(worst.psh);
          } else {
            setSeasonSunHours(selectedRegion?.sunHours ?? 5.0);
          }
        } else {
          setSeasonSunHours(selectedRegion?.sunHours ?? 5.0);
        }
        return next;
      });
    },
    [selectedRegion, solarProfile],
  );

  const handleSetupChange = useCallback(
    (setup: { batteryAh: number; solarW: number; inverterW: number | null }) => {
      setCurrentSetup(setup);
    },
    [],
  );

  const toggleLoad = useCallback((id: string) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("toggle");
    setSelectedLoads((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        // Record this as a deliberate removal — never re-add via auto-preselection
        setManuallyDeselectedLoads((excl) => new Set([...excl, id]));
      } else {
        next.add(id);
        // User re-added it — remove from exclusion list
        setManuallyDeselectedLoads((excl) => {
          const next2 = new Set(excl);
          next2.delete(id);
          return next2;
        });
      }
      return next;
    });
  }, []);

  const toggleCategory = useCallback((ids: string[], active: boolean) => {
    hapticManager.trigger("buttonPress");
    soundManager.play("toggle");
    setSelectedLoads((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (active) {
          if (next.size < 12) next.add(id);
        } else {
          next.delete(id);
        }
      }
      return next;
    });
  }, []);

  // Pre-select all seasons when entering season step
  useEffect(() => {
    if (step === "season" && selectedSeasons.length === 0 && selectedRegion) {
      const allSeasons: SeasonKey[] = ["summer", "autumn", "winter", "spring"];
      setSelectedSeasons(allSeasons);
      if (solarProfile) {
        const worst = getWorstMonthInSeasons(solarProfile, allSeasons);
        if (worst) setSeasonSunHours(worst.psh);
        else setSeasonSunHours(selectedRegion.sunHours ?? 5.0);
      } else {
        setSeasonSunHours(selectedRegion.sunHours ?? 5.0);
      }
    }
  }, [step, selectedRegion, solarProfile]);

  // step order without the removed "mode" step for progress calculation
  const MEMBER_STEP_ORDER: WizardStep[] = ["location", "season", "type", "setup", "loads", "aha"];
  const stepIndex = MEMBER_STEP_ORDER.indexOf(step === "saving" ? "aha" : step);
  const totalSteps = MEMBER_STEP_ORDER.length;
  const liveEstimate = getLiveEstimate();

  const groupedRegions = REGION_COUNTRIES.map((c) => ({
    ...c,
    regions: REGIONS.filter((r) => r.country === c.code),
  })).filter((g) => g.regions.length > 0);
  const otherRegions = REGIONS.filter((r) => r.country === "");

  // ── Save & Exit pill (visible on all steps except birth) ─────────
  const renderSaveExit = () => {
    if (step === "aha" || step === "saving") return null;
    return (
      <div className="fixed bottom-4 right-4 z-40">
        <button
          onClick={handleSaveExit}
          className="flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90 shadow-lg"
          style={{
            background: "var(--color-learn)",
            boxShadow: "0 4px 16px rgba(28,43,30,0.15)",
          }}
        >
          <i className="ri-save-3-line" />
          Save &amp; Exit
        </button>
      </div>
    );
  };

  return (
    <div
      className={embedded ? "flex flex-col flex-1 relative overflow-hidden" : "min-h-screen flex flex-col relative overflow-hidden"}
      style={{ background: "#f8f6f1" }}
    >
      {/* Warm accent blobs */}
      {!embedded && (
        <>
          <div
            className="absolute top-0 left-0 w-[600px] h-[600px] rounded-full pointer-events-none -translate-x-1/3 -translate-y-1/3"
            style={{
              background:
                "radial-gradient(circle, color-mix(in srgb, var(--color-learn) 14%, transparent) 0%, transparent 65%)",
            }}
          />
          <div
            className="absolute bottom-0 right-0 w-[700px] h-[700px] rounded-full pointer-events-none translate-x-1/4 translate-y-1/4"
            style={{
              background:
                "radial-gradient(circle, color-mix(in srgb, var(--color-build) 10%, transparent) 0%, transparent 60%)",
            }}
          />
        </>
      )}

      {showCrunching && (
        <WizardCrunching
          regionLabel={selectedRegion?.label}
          rigLabel={meta?.label.split(" / ")[0]}
          sizingResult={sizingResult ?? undefined}
          selectedSeasons={selectedSeasons}
          selectedLoads={Array.from(selectedLoads)}
        />
      )}

      {!embedded && (
        <WizardHeader
          step={step}
          selectedSeasons={selectedSeasons}
          isGuestFlow={false}
          firstStepHidden={true}
        />
      )}

      {/* Step content */}
      <div className="flex-1 flex items-start justify-center p-4 md:p-6 relative z-10">
        <div className="w-full max-w-3xl">
          {step === "location" && (
            <div
              className={
                direction === "forward" ? "wizard-slide-in-right" : "wizard-slide-in-left"
              }
            >
              <WizardLocationStep
                selectedRegion={selectedRegion}
                onSelect={handleRegionSelect}
                onBack={() => navigate("/new-rig")}
                onNext={() => canAdvance() && goToStep("season", "forward")}
                canAdvance={canAdvance()}
                mode={mode}
                homeCountry={homeCountry}
                groupedRegions={groupedRegions}
                otherRegions={otherRegions}
                systemType={systemType}
                selectedSeasons={selectedSeasons}
                seasonSunHours={seasonSunHours}
              />
            </div>
          )}

          {step === "season" && (
            <div
              className={
                direction === "forward" ? "wizard-slide-in-right" : "wizard-slide-in-left"
              }
            >
              <WizardSeasonStep
                selectedRegion={selectedRegion}
                selectedType={selectedType}
                selectedSeasons={selectedSeasons}
                onToggleSeason={handleSeasonSelect}
                onBack={() => navigate("/new-rig")}
                onNext={() => canAdvance() && goToStep("type", "forward")}
                canAdvance={canAdvance()}
                mode={mode}
                showContextCard={false}
              />
            </div>
          )}

          {step === "type" && (
            <div
              className={
                direction === "forward" ? "wizard-slide-in-right" : "wizard-slide-in-left"
              }
            >
              <WizardRigTypeStep
                buildTypes={buildTypes}
                selectedType={selectedType}
                onSelect={handleTypeSelect}
                onBack={() => goToStep("season", "back")}
                onNext={() => canAdvance() && goToStep("setup", "forward")}
                canAdvance={canAdvance()}
                selectedRegion={selectedRegion}
                selectedSeasons={selectedSeasons}
                mode={mode}
              />
            </div>
          )}

          {step === "setup" && (
            <div
              className={
                direction === "forward" ? "wizard-slide-in-right" : "wizard-slide-in-left"
              }
            >
              <WizardCurrentSetupStep
                systemType={systemType}
                mode={mode}
                selectedRegion={selectedRegion ? { label: selectedRegion.label } : null}
                onSetupChange={handleSetupChange}
                onBack={() => goToStep("type", "back")}
                onNext={() => goToStep("loads", "forward")}
              />
            </div>
          )}

          {step === "loads" && (
            <div
              className={
                direction === "forward" ? "wizard-slide-in-right" : "wizard-slide-in-left"
              }
            >
              <LoadPlannerRig
                systemType={systemType}
                selectedSeasons={selectedSeasons}
                voltage={wizardVoltage}
                sunHours={seasonSunHours ?? selectedRegion?.sunHours ?? 5}
                autonomyDays={2}
                loads={[]}
                onLoadsChange={(newLoads: LoadInstance[]) => {
                  const ids = new Set(newLoads.filter((l) => l.enabled).map((l) => l.presetId));
                  setSelectedLoads(ids);
                }}
                hideHeader
              />
              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => goToStep("setup", "back")}
                  className="flex items-center gap-1.5 px-4 py-3.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80 border"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}
                >
                  <i className="ri-arrow-left-line" /> Back
                </button>
                <button
                  onClick={handleCreateBuild}
                  className="flex-1 flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                  style={{ background: "var(--color-learn)" }}
                >
                  <i className="ri-check-line" /> Looks good — size my rig
                </button>
              </div>
            </div>
          )}

          {step === "aha" && sizingResult && (
            <div
              className={
                direction === "forward" ? "wizard-slide-in-right" : "wizard-slide-in-left"
              }
            >
              <BirthMomentStep
                sizingResult={sizingResult}
                selectedRegion={selectedRegion ? { label: selectedRegion.label, id: selectedRegion.id } : null}
                selectedSeasons={selectedSeasons}
                selectedLoads={selectedLoads}
                rigName={wizardRigName || rigName}
                systemType={systemType}
                voltage={wizardVoltage}
                onSaveExit={handleSaveExit}
              />
            </div>
          )}
        </div>
      </div>

      {renderSaveExit()}
    </div>
  );
}