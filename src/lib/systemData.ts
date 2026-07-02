/**
 * OffGridSystem — the rig's identity + electrical build snapshot
 *
 * Philosophy: the rig IS its electrical identity.
 * - Roof panels have a fixed tilt & orientation (part of the rig)
 * - Shore power inlet is a rig property
 * - Portable panels are trip-level (not stored here)
 * - Loads are part of the build (not the vehicle)
 */

import { supabase, safeGetSession } from "@/lib/supabase";
import {
  normalizeAndValidateSystem,
  validateExistingComponents,
  normalizeLocationProfile,
  safeValidateLocationProfile,
  type ZodExistingComponents,
  type ZodOffGridSystem,
  type ZodLocationProfile,
} from "@/lib/systemSchema";
import { safeParseJson } from "@/lib/safeStorage";
import { controllerAcceptsSolar, arrayTotalW, getControllerCapabilities, type AtomicInventory } from "@/lib/atomicComponents";

export type SystemType = "van" | "rv" | "truck" | "rooftop_tent" | "cabin" | "marine" | "skoolie" | "caravan" | "camper_trailer";
export type VoltageNum = 12 | 24;
export type PowerMode = "dc-only" | "ac-dc";
export type AlternatorType = "standard" | "smart" | "variable";
export type BatteryChemistry = "lifepo4" | "agm" | "lead-acid" | "gel";
export type ComponentStatus = "active" | "bypassed" | "pending_repair" | "decommissioned";

// ── Per-component metadata ────────────────────────────────────────────────
export interface ComponentMeta {
  status: ComponentStatus;
  installDate: string | null;
  purchaseDate: string | null;
  purchasePrice: number | null;
  supplier: string | null;
  warrantyYears: number | null;
  warrantyExpiry: string | null;
  warrantyRegistered: boolean;
  serialNumber: string | null;
  receiptPhotoUrl: string | null;
  notes: string | null;
}

export function defaultMeta(): ComponentMeta {
  return {
    status: "active",
    installDate: null,
    purchaseDate: null,
    purchasePrice: null,
    supplier: null,
    warrantyYears: null,
    warrantyExpiry: null,
    warrantyRegistered: false,
    serialNumber: null,
    receiptPhotoUrl: null,
    notes: null,
  };
}

export function computeWarrantyExpiry(purchaseDate: string | null, warrantyYears: number | null): string | null {
  if (!purchaseDate || !warrantyYears) return null;
  const d = new Date(purchaseDate);
  d.setFullYear(d.getFullYear() + warrantyYears);
  return d.toISOString().split("T")[0];
}

export type WarrantyStatus = "valid" | "expiring_soon" | "expired" | "unknown";

export function getWarrantyStatus(meta: ComponentMeta): WarrantyStatus {
  const expiry = meta.warrantyExpiry ?? computeWarrantyExpiry(meta.purchaseDate, meta.warrantyYears);
  if (!expiry) return "unknown";
  const now = new Date();
  const exp = new Date(expiry);
  const daysLeft = Math.floor((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
  if (daysLeft < 0) return "expired";
  if (daysLeft <= 60) return "expiring_soon";
  return "valid";
}

export function getComponentAgeMonths(meta: ComponentMeta): number | null {
  const dateStr = meta.installDate ?? meta.purchaseDate;
  if (!dateStr) return null;
  const d = new Date(dateStr);
  const now = new Date();
  return Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
}

export function formatAge(months: number): string {
  if (months < 1) return "< 1 month";
  if (months < 12) return `${months} month${months !== 1 ? "s" : ""}`;
  const years = Math.floor(months / 12);
  const rem = months % 12;
  if (rem === 0) return `${years} year${years !== 1 ? "s" : ""}`;
  return `${years}y ${rem}m`;
}

export type OffGridSystem = ZodOffGridSystem;

// Re-export related types from Zod schema for backward compat
export type ExistingComponents = ZodExistingComponents;

// Standalone types used throughout the codebase
export type BuildStatus = "planning" | "building" | "built";
export type PrimaryUse = "weekend" | "fulltime" | "touring" | "work";

export interface LocationProfile {
  id: string; systemId: string; name: string;
  locationName: string; lat: number | null; lon: number | null; country: string | null;
  timezone: string | null;
  selectedSeasons: string[]; avgSunHours: number | null;
  tilt: number; roofDirection: number; shadeRisk: string;
  selectedMount: string; selectedCharging: string[];
  installationZones: import("@/components/setup/InstallationZones").InstallationZone[];
  autonomyDays: number;
  /** Per-season autonomy days — keyed by season name */
  seasonalAutonomy?: Record<string, number>;
  /** Per-season shade risk — keyed by season name */
  seasonalShadeRisk?: Record<string, string>;
  /** Per-season duration type — keyed by season name. Values: "weekend" | "touring" | "fulltime" | "custom" */
  seasonDurations?: Record<string, string>;
  /** Whether this is the designated Home / primary base location */
  isHome?: boolean;
  /** Soiling level for solar panels */
  soilingLevel?: string;
  /** Theme palette ID applied when this location was set as active — persists across sessions */
  themePaletteId?: string | null;
  createdAt: string; updatedAt: string;
}

// ── Derive legacy existingComponents from atomicInventory ──────────────────
const DCDC_CONTROLLER_TYPES = new Set(["mppt_dcdc", "mppt_dcdc_ac", "dcdc", "dcdc_ac", "power_hub", "dual_mppt_dcdc"]);

/** Build existingComponents from atomicInventory when legacy field is empty */
export function deriveExistingComponents(system: OffGridSystem): ExistingComponents {
  const ec = system.existingComponents;
  // If legacy field already has data, use it
  if (ec && (ec.battery || ec.panels || ec.mppt || ec.inverter || ec.dcdc)) {
    return ec;
  }

  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  if (!ai) return ec ?? EMPTY_COMPONENTS;

  const derived: ExistingComponents = {
    battery: null, inverter: null, panels: null, mppt: null, dcdc: null,
  };

  // Battery: aggregate from atomic batteries
  if (ai.batteries && ai.batteries.length > 0) {
    const b = ai.batteries[0];
    const totalAh = ai.batteries.reduce((s, bat) => s + (bat.nominalAh ?? 0) * (bat.qty ?? 1), 0);
    derived.battery = {
      brand: b.brand ?? "Unknown",
      model: b.model ?? `${b.nominalAh}Ah`,
      ah: totalAh,
      qty: 1,
      chemistry: (b.chemistry as BatteryChemistry) ?? "lifepo4",
      voltageV: b.nominalVoltage ?? system.voltage ?? 12,
    };
  }

  // Panels: aggregate from solar arrays
  if (ai.solarArrays && ai.solarArrays.length > 0) {
    const arr = ai.solarArrays[0];
    const totalW = ai.solarArrays.reduce((s, a) => s + (a.wattsPerPanel ?? 0) * (a.qty ?? 1), 0);
    derived.panels = {
      brand: arr.brand ?? "Unknown",
      model: arr.model ?? `${arr.wattsPerPanel}W`,
      watts: totalW,
      qty: 1,
      voc: arr.voc ?? null,
      isc: arr.isc ?? null,
    };
  }

  // MPPT: from charge controllers (solar-capable only)
  if (ai.chargeControllers && ai.chargeControllers.length > 0) {
    const solarControllers = ai.chargeControllers.filter((c) => {
      const t = c.controllerType;
      return t !== "dcdc" && t !== "dcdc_ac" && t !== "ac_charger" && t !== "other";
    });
    if (solarControllers.length > 0) {
      const c = solarControllers[0];
      derived.mppt = {
        brand: c.brand ?? "Unknown",
        model: c.model ?? `${c.maxChargeA}A`,
        maxChargeA: c.maxChargeA ?? 0,
        maxPvV: c.maxPvVoltage ?? null,
      };
    }
  }

  // Inverter: from inverters
  if (ai.inverters && ai.inverters.length > 0) {
    const inv = ai.inverters[0];
    derived.inverter = {
      brand: inv.brand ?? "Unknown",
      model: inv.model ?? `${inv.continuousW}W`,
      watts: inv.continuousW ?? 0,
      type: "pure-sine",
    };
  }

  // DC-DC: check BOTH standalone dcdcChargers AND chargeControllers with DC-DC capability
  if (ai.dcdcChargers && ai.dcdcChargers.length > 0) {
    const d = ai.dcdcChargers[0];
    derived.dcdc = {
      brand: d.brand ?? "Unknown",
      model: d.model ?? `${d.outputA}A`,
      outputA: d.outputA ?? 0,
    };
  } else if (ai.chargeControllers && ai.chargeControllers.length > 0) {
    const dcdcControllers = ai.chargeControllers.filter((c) => DCDC_CONTROLLER_TYPES.has(c.controllerType));
    if (dcdcControllers.length > 0) {
      const c = dcdcControllers[0];
      const solarA = c.mpptOnlyChargeA ?? 0;
      const dcdcA = Math.max(0, (c.maxChargeA ?? 0) - solarA);
      derived.dcdc = {
        brand: c.brand ?? "Unknown",
        model: c.model ?? `${dcdcA}A`,
        outputA: dcdcA,
      };
    }
  }

  return derived;
}

// ── Storage keys ────────────────────────────────────────────────────────────
const SYSTEMS_KEY = "offgrid_rigs_v2";
const LEGACY_SYSTEMS_KEY = "offgrid_systems_v2";
const LOCATION_PROFILES_KEY = "offgrid_location_profiles_v2";
const ACTIVE_SYSTEM_KEY = "offgrid_active_rig_id";
const LEGACY_ACTIVE_SYSTEM_KEY = "offgrid_active_system_id";

// ── Row mappers ───────────────────────────────────────────────────────────
const VALID_SYSTEM_TYPES = new Set<string>(["van", "rv", "truck", "rooftop_tent", "cabin", "marine", "skoolie", "caravan", "camper_trailer"]);

function rowToSystem(row: Record<string, unknown>): OffGridSystem {
  // 1. Coerce raw row into a loose system shape (what Supabase actually returns)
  const rawType = (row.system_type ?? row.type) as string;
  const safeType: SystemType = VALID_SYSTEM_TYPES.has(rawType) ? rawType as SystemType : "van";

  const rawComponents = (row.existing_components ?? { battery: null, inverter: null, panels: null, mppt: null, dcdc: null }) as Record<string, unknown>;
  const components = {
    battery: (rawComponents.battery as Record<string, unknown> | null) ?? null,
    inverter: (rawComponents.inverter as Record<string, unknown> | null) ?? null,
    panels: rawComponents.panels
      ? { ...(rawComponents.panels as Record<string, unknown>), tilt: (rawComponents.panels as Record<string, unknown>).tilt ?? null, orientation: (rawComponents.panels as Record<string, unknown>).orientation ?? null }
      : null,
    mppt: (rawComponents.mppt as Record<string, unknown> | null) ?? null,
    dcdc: (rawComponents.dcdc as Record<string, unknown> | null) ?? null,
  };

  const looseSystem: Record<string, unknown> = {
    id: row.id,
    name: row.name,
    type: safeType,
    color: row.system_color ?? row.color ?? "#f97316",
    voltage: (row.voltage_num ?? row.voltage_v ?? 12) as number,
    powerMode: row.power_mode ?? "ac-dc",
    vehicleMake: row.vehicle_make ?? null,
    vehicleModel: row.vehicle_model ?? null,
    vehicleYear: row.vehicle_year_text ?? (row.vehicle_year ? String(row.vehicle_year) : null) ?? null,
    vehicleColor: row.vehicle_color ?? null,
    vehicleTrim: (row as Record<string, unknown>).vehicle_trim ?? null,
    // Normalize alternator: supports both legacy DB format {amps, type} AND schema format {hasAlternator, alternatorAmps, alternatorType, engineType}
    alternator: (() => {
      const rawAlt = row.alternator ?? null;
      if (rawAlt && typeof rawAlt === "object") {
        const alt = rawAlt as Record<string, unknown>;
        // Already in schema format (written by systemToRow)
        if (typeof alt.hasAlternator === "boolean" || typeof alt.alternatorAmps === "number") {
          return {
            hasAlternator: alt.hasAlternator === true,
            alternatorAmps: typeof alt.alternatorAmps === "number" ? alt.alternatorAmps : 100,
            alternatorType: typeof alt.alternatorType === "string" ? alt.alternatorType : "standard",
            engineType: typeof alt.engineType === "string" ? alt.engineType : "diesel",
          };
        }
        // Legacy DB format {amps, type, is_default}
        const amps = typeof alt.amps === "number" ? alt.amps : 0;
        const altType = typeof alt.type === "string" ? alt.type : "standard";
        return {
          hasAlternator: amps > 0,
          alternatorAmps: amps,
          alternatorType: altType,
          engineType: "diesel",
        };
      }
      return rawAlt;
    })(),
    shorePower: row.shore_power ?? null,
    existingComponents: components,
    locationProfileIds: row.location_profile_ids ?? [],
    activeLocationProfileId: row.active_location_profile_id ?? null,
    photoUrl: row.photo_url ?? row.hero_image_url ?? null,
    sortOrder: row.sort_order ?? 0,
    buildStatus: row.build_status ?? null,
    primaryUse: row.primary_use ?? null,
    locationHint: row.location_hint ?? null,
    autonomyDays: row.autonomy_days ?? 2,
    motto: row.motto ?? null,
    manufacturerBrand: row.manufacturer_brand ?? null,
    manufacturerModel: row.manufacturer_model ?? null,
    manufacturerModelId: row.manufacturer_model_id ?? null,
    manufacturerYear: row.manufacturer_year ?? null,
    rigOrigin: row.rig_origin ?? null,
    isDemo: row.is_demo ?? false,
    vehicleLengthM: row.vehicle_length_cm != null ? (row.vehicle_length_cm as number) / 100 : null,
    vehicleHeightM: row.vehicle_height_cm != null ? (row.vehicle_height_cm as number) / 100 : null,
    vehicleWidthM: row.vehicle_width_cm != null ? (row.vehicle_width_cm as number) / 100 : null,
    vehicleWeightKg: row.vehicle_weight_kg ?? null,
    panelMountType: row.panel_mount_type ?? null,
    shadeRisk: row.shade_risk_default ?? null,
    panelTilt: row.panel_tilt ?? null,
    roofDirection: row.roof_direction_num ?? null,
    roofMaterial: row.roof_material ?? null,
    hasSolarPrewire: row.has_solar_prewire ?? null,
    maxRoofLoadKg: row.max_roof_load_kg ?? null,
    gvmKg: row.gvm_kg ?? null,
    payloadKg: row.payload_kg ?? null,
    batteryBoxLocation: row.battery_box_location ?? null,
    solarArrays: Array.isArray(row.solar_arrays) ? (row.solar_arrays as Record<string, unknown>[]) : [],
    atomicInventory: row.atomic_inventory ?? null,
    verifiedDefaults: row.verified_defaults ?? null,
    // Keep snake_case copy so components that access it directly still work
    verified_defaults: row.verified_defaults ?? null,
    // Map completion_status from DB so smart tips can check real data
    completion_status: row.completion_status ?? null,
    createdAt: row.created_at ?? new Date().toISOString(),
    updatedAt: row.updated_at ?? new Date().toISOString(),
  };

  // 2. Run through Zod validator — guarantees shape, fills defaults, logs issues
  try {
    return normalizeAndValidateSystem(looseSystem);
  } catch (err) {
    console.error("[Zod] rowToSystem validation failed:", err);
    // Fallback: return a valid but minimal system so the UI doesn't crash
    const minimal = { id: row.id as string, name: row.name as string || "Unnamed Rig", atomicInventory: row.atomic_inventory ?? null, verifiedDefaults: row.verified_defaults ?? null, verified_defaults: row.verified_defaults ?? null };
    return normalizeAndValidateSystem(minimal);
  }
}

export function systemToRow(system: OffGridSystem, userId: string): Record<string, unknown> {
  // Guard: ensure the system is structurally valid before saving
  const validation = validateExistingComponents(system.existingComponents);
  if (!validation.success) {
    console.error("[Zod] systemToRow: invalid existingComponents — saving with empty defaults", validation.error.flatten());
    system = { ...system, existingComponents: EMPTY_COMPONENTS };
  }

  const row: Record<string, unknown> = {
    id: system.id,
    user_id: userId,
    name: system.name,
    system_type: system.type,
    system_label: SYSTEM_TYPE_META[system.type]?.label ?? system.type,
    system_color: system.color,
    voltage: `${system.voltage}V`,
    voltage_num: system.voltage,
    power_mode: system.powerMode,
    vehicle_make: system.vehicleMake,
    vehicle_model: system.vehicleModel,
    vehicle_year: system.vehicleYear ? parseInt(system.vehicleYear) : null,
    vehicle_year_text: system.vehicleYear,
    vehicle_color: system.vehicleColor ?? null,
    vehicle_length_cm: system.vehicleLengthM != null ? Math.round(system.vehicleLengthM * 100) : null,
    vehicle_height_cm: system.vehicleHeightM != null ? Math.round(system.vehicleHeightM * 100) : null,
    vehicle_width_cm: system.vehicleWidthM != null ? Math.round(system.vehicleWidthM * 100) : null,
    vehicle_weight_kg: system.vehicleWeightKg ?? null,
    vehicle_trim: system.vehicleTrim ?? null,
    alternator: system.alternator,
    shore_power: system.shorePower ?? null,
    existing_components: system.existingComponents,
    location_profile_ids: system.locationProfileIds,
    active_location_profile_id: system.activeLocationProfileId,
    photo_url: system.photoUrl ?? null,
    sort_order: system.sortOrder ?? 0,
    build_status: system.buildStatus ?? null,
    primary_use: system.primaryUse ?? null,
    location_hint: system.locationHint ?? null,
    autonomy_days: system.autonomyDays ?? 2,
    motto: system.motto ?? null,
    manufacturer_brand: system.manufacturerBrand ?? null,
    manufacturer_model: system.manufacturerModel ?? null,
    manufacturer_model_id: system.manufacturerModelId ?? null,
    manufacturer_year: system.manufacturerYear ?? null,
    rig_origin: system.rigOrigin ?? null,
    is_demo: system.isDemo ?? false,
    panel_mount_type: system.panelMountType ?? null,
    shade_risk_default: system.shadeRisk ?? null,
    panel_tilt: system.panelTilt ?? null,
    roof_direction_num: system.roofDirection ?? null,
    roof_material: system.roofMaterial ?? null,
    has_solar_prewire: system.hasSolarPrewire ?? null,
    max_roof_load_kg: system.maxRoofLoadKg ?? null,
    gvm_kg: system.gvmKg ?? null,
    payload_kg: system.payloadKg ?? null,
    battery_box_location: system.batteryBoxLocation ?? null,
    atomic_inventory: (system as Record<string, unknown>).atomicInventory ?? null,
    verified_defaults: (
      (system as Record<string, unknown>).verified_defaults ??
      (system as Record<string, unknown>).verifiedDefaults ??
      null
    ),
    completion_status: (system as Record<string, unknown>).completion_status ?? null,
    updated_at: new Date().toISOString(),
  };

  // Only include solar_arrays if the system has data for it.
  // This keeps the payload clean when the column is unused.
  const arrays = system.solarArrays ?? [];
  if (Array.isArray(arrays) && arrays.length > 0) {
    row.solar_arrays = arrays;
  }

  return row;
}

function rowToLocationProfile(row: Record<string, unknown>): LocationProfile {
  return normalizeLocationProfile(row);
}

// ── Normalize a partial system (from localStorage or legacy format)
// Delegates to Zod schema validator for guaranteed shape + safe defaults
export function normalizeSystem(raw: Partial<OffGridSystem>): OffGridSystem {
  try {
    return normalizeAndValidateSystem(raw);
  } catch (err) {
    console.error("[Zod] normalizeSystem failed:", err);
    // Never crash — return a minimally valid rig
    return normalizeAndValidateSystem({});
  }
}

function locationProfileToRow(profile: LocationProfile, userId: string): Record<string, unknown> {
  return {
    id: profile.id,
    user_id: userId,
    system_id: profile.systemId,
    name: profile.name,
    location_name: profile.locationName,
    lat: profile.lat,
    lon: profile.lon,
    country: profile.country,
    timezone: profile.timezone ?? null,
    selected_seasons: profile.selectedSeasons,
    avg_sun_hours: profile.avgSunHours,
    tilt: profile.tilt,
    roof_direction: profile.roofDirection,
    shade_risk: profile.shadeRisk,
    selected_mount: profile.selectedMount,
    selected_charging: profile.selectedCharging,
    installation_zones: profile.installationZones,
    autonomy_days: profile.autonomyDays,
    seasonal_autonomy: profile.seasonalAutonomy ?? null,
    season_durations: profile.seasonDurations ?? null,
    seasonal_psh: (profile as Record<string, unknown>).seasonalPsh ?? null,
    monthly_psh: (profile as Record<string, unknown>).monthlyPsh ?? null,
    seasonal_shade_risk: profile.seasonalShadeRisk ?? null,
    is_home: profile.isHome === true,
    theme_palette_id: profile.themePaletteId ?? null,
    updated_at: new Date().toISOString(),
  };
}

// ── Auth helper — with timeout guard to prevent infinite hangs in preview ───
import { DEV_FORCE_LOGIN, DEV_USER_ID } from "@/lib/devAuth";

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

async function getCurrentUserId(): Promise<string | null> {
  if (DEV_FORCE_LOGIN) return DEV_USER_ID;
  // Use safeGetSession — catches the 'hasAuth' crash from Supabase auth internals.
  // Also wrapped in 5s timeout for Readdy iframe previews where auth hangs silently.
  const { data: { session } } = await withTimeout(
    safeGetSession(),
    5000,
    { data: { session: null } }
  );
  return session?.user?.id ?? null;
}

// ── System CRUD ───────────────────────────────────────────────────────────

export async function loadAllSystemsAsync(userId?: string | null): Promise<OffGridSystem[]> {
  // If userId is explicitly passed as null or a string, use it.
  // If userId is undefined (no arg), check session.
  // This lets callers say "I know there's no user" to skip the network entirely.
  const resolvedUserId: string | null | undefined = userId === undefined
    ? await getCurrentUserId()
    : userId;

  const localFallback = () => {
    try { return safeParseJson(localStorage.getItem(SYSTEMS_KEY), [] as unknown[]); }
    catch { return []; }
  };

  if (resolvedUserId) {
    // Wrap Supabase query in its own timeout — slow networks or cold starts
    // can take >3s. Use 10s to avoid false-positive timeouts.
    const result = await withTimeout(
      supabase
        .from("saved_systems")
        .select("*")
        .eq("user_id", resolvedUserId)
        .is("deleted_at", null)
        .order("created_at", { ascending: true }),
      10000,
      { data: null, error: { message: "Query timed out — using localStorage fallback" } } as { data: null; error: { message: string } }
    );
    const data = (result as { data: unknown[] | null; error: { message: string } | null }).data;
    const error = (result as { data: unknown[] | null; error: { message: string } | null }).error;
    if (error) {
      // Timeouts and network hiccups are graceful fallbacks, not hard errors.
      console.warn("loadAllSystemsAsync Supabase warning:", error.message);
      return localFallback();
    }
    if (data && data.length > 0) return data.map((r) => {
      const sys = rowToSystem(r as Record<string, unknown>);
      return normalizeSystem(sys);
    });
  }
  // Guest user: NEVER fall back to localStorage. Stale rig data from prior
  // logged-in sessions must not surface for unauthenticated visitors.
  clearAllRigLocalStorage();
  return [];
}

export async function upsertSystemAsync(system: OffGridSystem): Promise<void> {
  const userId = await getCurrentUserId();
  if (userId) {
    const row = systemToRow(system, userId);
    let { error } = await supabase
      .from("saved_systems")
      .upsert({ ...row, created_at: system.createdAt }, { onConflict: "id" });

    // Defensive: if PGRST204 (unknown column) or similar schema mismatch,
    // retry with only known columns by dropping any field that might not exist yet.
    if (error && error.code === "PGRST204" && error.message?.includes("column of 'saved_systems'")) {
      const stripped = { ...row };
      const colMatch = error.message.match(/'([^']+)' column of 'saved_systems'/);
      if (colMatch) {
        delete stripped[colMatch[1]];
        ({ error } = await supabase
          .from("saved_systems")
          .upsert({ ...stripped, created_at: system.createdAt }, { onConflict: "id" }));
      }
    }

    if (error) {
      console.error("upsertSystemAsync Supabase error:", error.message, error.code, error.details);
      // Emergency fallback: save to localStorage so user doesn't lose data
      const all = loadAllSystems();
      const idx = all.findIndex((s) => s.id === system.id);
      if (idx >= 0) all[idx] = system; else all.push(system);
      localStorage.setItem(SYSTEMS_KEY, JSON.stringify(all));
      // Surface the actual error — RLS blocks show as "new row violates row-level security policy"
      const detail = error.details ? ` (${error.details})` : "";
      throw new Error(`Failed to save rig${detail}: ${error.message}`);
    }
    return;
  }
  const all = loadAllSystems();
  const idx = all.findIndex((s) => s.id === system.id);
  if (idx >= 0) all[idx] = system; else all.push(system);
  localStorage.setItem(SYSTEMS_KEY, JSON.stringify(all));
}

export async function deleteSystemAsync(id: string): Promise<void> {
  const userId = await getCurrentUserId();
  if (userId) {
    await supabase
      .from("saved_systems")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("user_id", userId);
    return;
  }
  const all = loadAllSystems().filter((s) => s.id !== id);
  localStorage.setItem(SYSTEMS_KEY, JSON.stringify(all));
  const profiles = loadAllLocationProfiles().filter((p) => p.systemId !== id);
  localStorage.setItem(LOCATION_PROFILES_KEY, JSON.stringify(profiles));
  if (getActiveSystemId() === id) setActiveSystemId(all[0]?.id ?? null);
}

export async function loadDeletedSystemsAsync(): Promise<OffGridSystem[]> {
  const userId = await getCurrentUserId();
  if (!userId) return [];
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await supabase
    .from("saved_systems")
    .select("*")
    .eq("user_id", userId)
    .not("deleted_at", "is", null)
    .gte("deleted_at", thirtyDaysAgo)
    .order("deleted_at", { ascending: false });
  if (!error && data) return data.map((r) => rowToSystem(r as Record<string, unknown>));
  return [];
}

export async function restoreSystemAsync(id: string): Promise<void> {
  const userId = await getCurrentUserId();
  if (!userId) return;
  await supabase
    .from("saved_systems")
    .update({ deleted_at: null, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("user_id", userId);
}

export async function cloneSystemAsync(original: OffGridSystem, userId?: string): Promise<OffGridSystem> {
  const newId = generateId("sys");
  const now = new Date().toISOString();
  const cloned: OffGridSystem = {
    ...original,
    id: newId,
    name: `${original.name} (Copy)`,
    locationProfileIds: [],
    activeLocationProfileId: null,
    photoUrl: null,
    sortOrder: 0,
    isDemo: false,
    createdAt: now,
    updatedAt: now,
  };
  await upsertSystemAsync(cloned);

  const locations = await loadLocationProfilesAsync(original.id);
  for (const loc of locations) {
    const newLocId = generateId("loc");
    await upsertLocationProfileAsync({
      ...loc,
      id: newLocId,
      systemId: newId,
      createdAt: now,
      updatedAt: now,
    });
    cloned.locationProfileIds.push(newLocId);
  }
  if (cloned.locationProfileIds.length > 0) {
    cloned.activeLocationProfileId = cloned.locationProfileIds[0];
    await upsertSystemAsync(cloned);
  }

  try {
    const { loadAllLoadProfiles, saveAllLoadProfiles, upsertLoadProfileAsync } = await import("@/pages/rig-hub/loads/data");
    const allProfiles = loadAllLoadProfiles();
    const originalProfiles = allProfiles.filter((p) => p.setupId === original.id);
    for (const profile of originalProfiles) {
      const newProfileId = generateId("lp");
      const clonedProfile = {
        ...profile,
        id: newProfileId,
        setupId: newId,
        name: profile.name.includes("Copy") ? profile.name : `${profile.name} (Copy)`,
        savedAt: now,
      };
      saveAllLoadProfiles([...loadAllLoadProfiles(), clonedProfile]);
      if (userId) {
        await upsertLoadProfileAsync(clonedProfile).catch(() => {});
      }
    }
  } catch {
    /* ignore load profile clone errors */
  }

  return cloned;
}

/** Create a new rig from a community/template rig — copies type, voltage, and components only.
 *  Does NOT copy: locations, loads, seasons, photos.
 */
export async function createRigFromTemplateAsync(
  source: OffGridSystem,
  newName: string,
  userId?: string | null
): Promise<OffGridSystem> {
  const newId = generateId("sys");
  const now = new Date().toISOString();

  const newRig: OffGridSystem = {
    ...source,
    id: newId,
    name: newName,
    locationProfileIds: [],
    activeLocationProfileId: null,
    photoUrl: null,
    sortOrder: 0,
    isDemo: false,
    buildStatus: "planning",
    createdAt: now,
    updatedAt: now,
  };

  await upsertSystemAsync(newRig);
  return newRig;
}

export interface SampleBuild {
  id: string;
  systemType: SystemType;
  voltageNum: VoltageNum;
  name: string;
  description: string | null;
  imageUrl: string | null;
  systemSnapshot: Partial<OffGridSystem>;
  locationSnapshot: Partial<LocationProfile> | null;
}

export async function loadSampleBuildsAsync(): Promise<SampleBuild[]> {
  const { data, error } = await supabase
    .from("sample_systems")
    .select("*")
    .order("created_at", { ascending: true });
  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id as string,
    systemType: r.system_type as SystemType,
    voltageNum: r.voltage_num as VoltageNum,
    name: r.name as string,
    description: r.description as string | null,
    imageUrl: (r.image_url as string | null) ?? null,
    systemSnapshot: r.system_snapshot as Partial<OffGridSystem>,
    locationSnapshot: r.location_snapshot as Partial<LocationProfile> | null,
  }));
}

// ── Location Profile CRUD ─────────────────────────────────────────────────

export async function loadLocationProfilesAsync(systemId?: string, userId?: string | null): Promise<LocationProfile[]> {
  const resolvedUserId = userId === undefined ? await getCurrentUserId() : userId;
  if (resolvedUserId) {
    let query = supabase.from("location_profiles").select("*").eq("user_id", resolvedUserId);
    if (systemId) query = query.eq("system_id", systemId);
    const { data, error } = await query.order("created_at", { ascending: true });
    if (!error && data) return data.map((r) => rowToLocationProfile(r as Record<string, unknown>));
  }
  const all = loadAllLocationProfiles();
  return systemId ? all.filter((p) => p.systemId === systemId) : all;
}

export async function upsertLocationProfileAsync(profile: LocationProfile): Promise<void> {
  const userId = await getCurrentUserId();
  if (userId) {
    const { error } = await supabase
      .from("location_profiles")
      .upsert(locationProfileToRow(profile, userId), { onConflict: "id" });
    if (error) {
      console.error("upsertLocationProfileAsync Supabase error:", error.message);
      throw new Error(`Failed to save location: ${error.message}`);
    }
    const { data: sysRow } = await supabase
      .from("saved_systems").select("location_profile_ids, active_location_profile_id")
      .eq("id", profile.systemId).eq("user_id", userId).maybeSingle();
    if (sysRow) {
      const ids: string[] = (sysRow as Record<string, unknown>).location_profile_ids as string[] ?? [];
      if (!ids.includes(profile.id)) ids.push(profile.id);
      const { error: sysUpdateError } = await supabase.from("saved_systems").update({
        location_profile_ids: ids,
        active_location_profile_id: (sysRow as Record<string, unknown>).active_location_profile_id ?? profile.id,
        updated_at: new Date().toISOString(),
      }).eq("id", profile.systemId).eq("user_id", userId);
      if (sysUpdateError) {
        console.error("upsertLocationProfileAsync system update error:", sysUpdateError.message);
      }
    }
    return;
  }
  const all = loadAllLocationProfiles();
  const idx = all.findIndex((p) => p.id === profile.id);
  if (idx >= 0) all[idx] = profile; else all.push(profile);
  localStorage.setItem(LOCATION_PROFILES_KEY, JSON.stringify(all));
  const systems = loadAllSystems();
  const sys = systems.find((s) => s.id === profile.systemId);
  if (sys && !sys.locationProfileIds.includes(profile.id)) {
    sys.locationProfileIds.push(profile.id);
    sys.updatedAt = new Date().toISOString();
    const idx2 = systems.findIndex((s) => s.id === sys.id);
    if (idx2 >= 0) systems[idx2] = sys;
    localStorage.setItem(SYSTEMS_KEY, JSON.stringify(systems));
  }
}

export async function deleteLocationProfileAsync(id: string): Promise<void> {
  const userId = await getCurrentUserId();
  if (userId) {
    const { data: profileRow } = await supabase
      .from("location_profiles").select("system_id").eq("id", id).maybeSingle();
    await supabase.from("location_profiles").delete().eq("id", id).eq("user_id", userId);
    if (profileRow) {
      const systemId = (profileRow as Record<string, unknown>).system_id as string;
      const { data: sysRow } = await supabase
        .from("saved_systems").select("location_profile_ids, active_location_profile_id")
        .eq("id", systemId).eq("user_id", userId).maybeSingle();
      if (sysRow) {
        const ids = ((sysRow as Record<string, unknown>).location_profile_ids as string[] ?? []).filter((i) => i !== id);
        const activeId = (sysRow as Record<string, unknown>).active_location_profile_id as string | null;
        await supabase.from("saved_systems").update({
          location_profile_ids: ids,
          active_location_profile_id: activeId === id ? (ids[0] ?? null) : activeId,
          updated_at: new Date().toISOString(),
        }).eq("id", systemId).eq("user_id", userId);
      }
    }
    return;
  }
  const profile = loadAllLocationProfiles().find((p) => p.id === id);
  const all = loadAllLocationProfiles().filter((p) => p.id !== id);
  localStorage.setItem(LOCATION_PROFILES_KEY, JSON.stringify(all));
  if (profile) {
    const systems = loadAllSystems();
    const sys = systems.find((s) => s.id === profile.systemId);
    if (sys) {
      sys.locationProfileIds = sys.locationProfileIds.filter((pid) => pid !== id);
      if (sys.activeLocationProfileId === id) sys.activeLocationProfileId = sys.locationProfileIds[0] ?? null;
      sys.updatedAt = new Date().toISOString();
      const idx = systems.findIndex((s) => s.id === sys.id);
      if (idx >= 0) systems[idx] = sys;
      localStorage.setItem(SYSTEMS_KEY, JSON.stringify(systems));
    }
  }
}

// ── Migration ───────────────────────────────────────────────────────────────
export async function migrateLocalStorageToSupabase(userId: string): Promise<number> {
  const localSystems = loadAllSystems();
  const localProfiles = loadAllLocationProfiles();
  if (localSystems.length === 0) return 0;

  let migrated = 0;
  for (const system of localSystems) {
    // Check if this exact system already exists in Supabase
    const { data: existing } = await supabase
      .from("saved_systems")
      .select("id")
      .eq("id", system.id)
      .maybeSingle();
    if (!existing) {
      await supabase.from("saved_systems").upsert(systemToRow(system, userId), { onConflict: "id" });
      migrated++;
    }
  }
  for (const profile of localProfiles) {
    const { data: existing } = await supabase
      .from("location_profiles")
      .select("id")
      .eq("id", profile.id)
      .maybeSingle();
    if (!existing) {
      await supabase.from("location_profiles").upsert(locationProfileToRow(profile, userId), { onConflict: "id" });
    }
  }
  return migrated;
}

// ── Active system ID ────────────────────────────────────────────────────────
export function getActiveSystemId(): string | null {
  return localStorage.getItem("offgrid_active_rig_id")
    ?? localStorage.getItem(ACTIVE_SYSTEM_KEY);
}
export function setActiveSystemId(id: string | null): void {
  if (id) {
    localStorage.setItem(ACTIVE_SYSTEM_KEY, id);
    localStorage.setItem("offgrid_active_rig_id", id);
  } else {
    localStorage.removeItem(ACTIVE_SYSTEM_KEY);
    localStorage.removeItem("offgrid_active_rig_id");
  }
}

// ── Rig aliases ─────────────────────────────────────────────────────────────
export const getActiveRigId = getActiveSystemId;
export const setActiveRigId = setActiveSystemId;
export const loadAllRigsAsync = loadAllSystemsAsync;
export const upsertRigAsync = upsertSystemAsync;
export const deleteRigAsync = deleteSystemAsync;
export type OffGridRig = OffGridSystem;
export type RigType = SystemType;

// ── Sync-safe legacy wrappers ───────────────────────────────────────────────
export function loadAllSystems(): OffGridSystem[] {
  try {
    const raw = localStorage.getItem(SYSTEMS_KEY) || localStorage.getItem(LEGACY_SYSTEMS_KEY) || "[]";
    const parsed = safeParseJson(raw, [] as unknown[]);
    return parsed.map((s) => normalizeSystem(s as Partial<OffGridSystem>));
  }
  catch { return []; }
}
export function loadAllLocationProfiles(): LocationProfile[] {
  try {
    const raw = localStorage.getItem(LOCATION_PROFILES_KEY) || "[]";
    const parsed = safeParseJson(raw, [] as unknown[]);
    return parsed.map((item) => normalizeLocationProfile(item));
  }
  catch { return []; }
}
export function getActiveSystem(): OffGridSystem | null {
  const id = getActiveSystemId();
  const systems = loadAllSystems();
  const sys = (id ? systems.find((s) => s.id === id) : null) ?? systems[0] ?? null;
  if (!sys) return null;
  return sys;
}
export function upsertSystem(system: OffGridSystem): void {
  const all = loadAllSystems();
  const idx = all.findIndex((s) => s.id === system.id);
  if (idx >= 0) all[idx] = system; else all.push(system);
  localStorage.setItem(SYSTEMS_KEY, JSON.stringify(all));
}
export function saveAllSystems(systems: OffGridSystem[]): void {
  localStorage.setItem(SYSTEMS_KEY, JSON.stringify(systems));
}
export function deleteSystem(id: string): void {
  const all = loadAllSystems().filter((s) => s.id !== id);
  localStorage.setItem(SYSTEMS_KEY, JSON.stringify(all));
  const profiles = loadAllLocationProfiles().filter((p) => p.systemId !== id);
  localStorage.setItem(LOCATION_PROFILES_KEY, JSON.stringify(profiles));
  if (getActiveSystemId() === id) setActiveSystemId(all[0]?.id ?? null);
}
export function upsertLocationProfile(profile: LocationProfile): void {
  const all = loadAllLocationProfiles();
  const idx = all.findIndex((p) => p.id === profile.id);
  if (idx >= 0) all[idx] = profile; else all.push(profile);
  localStorage.setItem(LOCATION_PROFILES_KEY, JSON.stringify(all));
  const systems = loadAllSystems();
  const sys = systems.find((s) => s.id === profile.systemId);
  if (sys && !sys.locationProfileIds.includes(profile.id)) {
    sys.locationProfileIds.push(profile.id);
    sys.updatedAt = new Date().toISOString();
    upsertSystem(sys);
  }
}
export function saveAllLocationProfiles(profiles: LocationProfile[]): void {
  localStorage.setItem(LOCATION_PROFILES_KEY, JSON.stringify(profiles));
}
export function deleteLocationProfile(id: string): void {
  const profile = loadAllLocationProfiles().find((p) => p.id === id);
  const all = loadAllLocationProfiles().filter((p) => p.id !== id);
  localStorage.setItem(LOCATION_PROFILES_KEY, JSON.stringify(all));
  if (profile) {
    const systems = loadAllSystems();
    const sys = systems.find((s) => s.id === profile.systemId);
    if (sys) {
      sys.locationProfileIds = sys.locationProfileIds.filter((pid) => pid !== id);
      if (sys.activeLocationProfileId === id) sys.activeLocationProfileId = sys.locationProfileIds[0] ?? null;
      sys.updatedAt = new Date().toISOString();
      upsertSystem(sys);
    }
  }
}
export function getLocationProfilesForSystem(systemId: string): LocationProfile[] {
  return loadAllLocationProfiles().filter((p) => p.systemId === systemId);
}

// ── System type metadata ──────────────────────────────────────────────────
const SYSTEM_TYPE_META_RAW: Record<string, { label: string; icon: string; color: string; hasVehicle: boolean; hasAlternator: boolean }> = {
  van:          { label: "Van / Campervan",        icon: "ri-car-line",       color: "var(--color-build)", hasVehicle: true,  hasAlternator: true  },
  rv:           { label: "Motorhome / RV",          icon: "ri-caravan-line",   color: "var(--color-warning)", hasVehicle: true,  hasAlternator: true  },
  caravan:      { label: "Caravan / Travel Trailer", icon: "ri-caravan-line",   color: "var(--color-warning)", hasVehicle: false, hasAlternator: false },
  truck:        { label: "4WD / Ute / Truck Camper", icon: "ri-truck-line",     color: "var(--color-danger)", hasVehicle: true,  hasAlternator: true  },
  camper_trailer: { label: "Camper Trailer",        icon: "ri-tent-line",      color: "var(--color-info)", hasVehicle: false, hasAlternator: false },
  rooftop_tent: { label: "Rooftop Tent Rig",       icon: "ri-tent-line",      color: "var(--color-info)", hasVehicle: true,  hasAlternator: true  },
  cabin:        { label: "Off-Grid Building",      icon: "ri-home-3-line",    color: "var(--color-success)", hasVehicle: false, hasAlternator: false },
  marine:       { label: "Boat / Watercraft",      icon: "ri-ship-line",      color: "var(--color-travel)", hasVehicle: true,  hasAlternator: true  },
  skoolie:      { label: "Skoolie / Bus",          icon: "ri-bus-2-line",     color: "var(--color-build)", hasVehicle: true,  hasAlternator: true  },
};

export const SYSTEM_TYPE_META = new Proxy(SYSTEM_TYPE_META_RAW, {
  get(target, prop: string) {
    return target[prop] ?? target.van;
  },
}) as Record<string, { label: string; icon: string; color: string; hasVehicle: boolean; hasAlternator: boolean }>;

export function suggestSystemNames(type: SystemType, vehicleMake: string | null, vehicleModel: string | null, existingNames: string[]): string[] {
  const suggestions: string[] = [];
  if (vehicleMake) {
    const make = vehicleMake.trim();
    const model = vehicleModel?.trim() ?? "";
    suggestions.push(`${make} ${model}`.trim(), `My ${make}`, `${make} Build`);
  }
  const typeNames: Record<string, string[]> = {
    van:          ["Van Build", "Camper Van", "My Van", "Weekend Van", "Full-Time Van", "Stealth Build"],
    rv:           ["My RV", "Motorhome Build", "Home on Wheels", "RV System", "Touring RV", "Motorhome Build"],
    caravan:      ["My Caravan", "Caravan Build", "Tourer Setup", "The Caravan", "On the Road", "Towed Home"],
    truck:        ["My Truck", "Ute Build", "4WD Setup", "Overland Truck", "Work Ute", "Weekend Warrior"],
    camper_trailer: ["My Camper Trailer", "Trailer Build", "Off-Road Trailer", "The Trailer", "Camping Rig"],
    rooftop_tent: ["Rooftop Tent", "RTT Build", "My Tent Setup", "Trail Rig", "Weekend RTT"],
    cabin:        ["Off-Grid Cabin", "Bush Cabin", "Mountain Cabin", "Weekend Cabin", "Remote Cabin", "The Cabin"],
    marine:       ["My Boat", "Sailing Yacht", "Cruising Boat", "The Boat", "Offshore Build", "Coastal Cruiser"],
    skoolie:      ["My Skoolie", "Bus Build", "School Bus Conversion", "The Skoolie", "Road School"],
  };
  suggestions.push(...typeNames[type]);
  const used = new Set(existingNames.map((n) => n.toLowerCase()));
  const seen = new Set<string>();
  return suggestions.filter((s) => {
    const key = s.toLowerCase();
    if (used.has(key) || seen.has(key)) return false;
    seen.add(key); return true;
  }).slice(0, 6);
}

export function suggestLocationProfileNames(locationName: string, country: string | null, selectedSeasons: string[], existingNames: string[]): string[] {
  const suggestions: string[] = [];
  const place = locationName.split(",")[0].trim();
  const seasonLabel = selectedSeasons.length === 4 ? "Year-Round"
    : selectedSeasons.length === 1 ? selectedSeasons[0].charAt(0).toUpperCase() + selectedSeasons[0].slice(1)
    : selectedSeasons.length === 2 ? selectedSeasons.map((s) => s.charAt(0).toUpperCase() + s.slice(1)).join(" & ")
    : "Multi-Season";
  if (place) {
    suggestions.push(`${place} — ${seasonLabel}`, `${place} ${seasonLabel}`, place);
    if (country) suggestions.push(`${place}, ${country}`);
  }
  suggestions.push("Home Base", "Primary Location", "Main Location", "Travelling");
  const used = new Set(existingNames.map((n) => n.toLowerCase()));
  const seen = new Set<string>();
  return suggestions.filter((s) => {
    const key = s.toLowerCase();
    if (used.has(key) || seen.has(key)) return false;
    seen.add(key); return true;
  }).slice(0, 6);
}

// ── Compatibility check ─────────────────────────────────────────────────────
export type CompatStatus = "ok" | "marginal" | "undersized" | "unknown";
export interface ComponentCompatibility {
  battery: { status: CompatStatus; message: string; requiredAh: number | null };
  panels:  { status: CompatStatus; message: string; requiredW: number | null };
  inverter:{ status: CompatStatus; message: string; requiredW: number | null };
  mppt:    { status: CompatStatus; message: string; requiredA: number | null };
  dcdc:    { status: CompatStatus; message: string; requiredA: number | null };
}

/**
 * Per-controller MPPT compatibility result.
 * Checks each charge controller independently against the solar arrays
 * linked to it via sourceSolarArrayIds, using real-world derating.
 */
export interface PerControllerMpptResult {
  controllerId: string;
  label: string;
  status: CompatStatus;
  message: string;
  totalPanelW: number;
  requiredA: number;
  capacityA: number;
}

/**
 * Compute MPPT compatibility per controller by checking real-world derated
 * output against each controller's MPPT current rating.
 *
 * Falls back to aggregated check if no atomic inventory data is available.
 */
export function checkMpptPerController(
  system: OffGridSystem,
  voltage: number,
): PerControllerMpptResult[] {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | undefined;

  if (!ai?.chargeControllers?.length || !ai?.solarArrays?.length) {
    // Fallback: aggregated check using deriveExistingComponents
    const ec = deriveExistingComponents(system);
    if (!ec.mppt || !ec.panels) return [];
    const totalW = ec.panels.watts * ec.panels.qty;
    const REAL_WORLD_DERATING = 0.70;
    const realA = Math.ceil((totalW * REAL_WORLD_DERATING) / voltage);
    const ratio = ec.mppt.maxChargeA / realA;
    let status: CompatStatus = "ok";
    if (ratio < 0.85) status = "undersized";
    else if (ratio < 1.0) status = "marginal";
    return [{
      controllerId: "legacy",
      label: `${ec.mppt.brand ?? ""} ${ec.mppt.model ?? ec.mppt.maxChargeA + "A"}`.trim(),
      status,
      message: ratio >= 1.0
        ? `${ec.mppt.maxChargeA}A handles ${totalW}W array (~${realA}A real-world)`
        : `${ec.mppt.maxChargeA}A may be small for ${totalW}W (~${realA}A real-world)`,
      totalPanelW: totalW,
      requiredA: realA,
      capacityA: ec.mppt.maxChargeA,
    }];
  }

  const results: PerControllerMpptResult[] = [];

  for (const ctrl of ai.chargeControllers) {
    const caps = getControllerCapabilities(ctrl.controllerType);
    if (!caps.hasMppt && !caps.hasPwm) continue;

    const linkedArrays = ai.solarArrays.filter((a) => ctrl.sourceSolarArrayIds.includes(a.id));
    // Also include arrays linked to this controller via linkedMpptId
    const mpptLinked = ai.solarArrays.filter((a) => a.linkedMpptId === ctrl.id);
    const allLinked = [...linkedArrays, ...mpptLinked.filter((a) => !linkedArrays.some((la) => la.id === a.id))];

    const totalW = allLinked.reduce((s, a) => s + arrayTotalW(a), 0);
    const mpptCapacityA = ctrl.mpptOnlyChargeA ?? ctrl.maxChargeA;
    const REAL_WORLD_DERATING = 0.70;
    const realA = Math.ceil((totalW * REAL_WORLD_DERATING) / voltage);

    const label = `${ctrl.brand ?? ""} ${ctrl.model ?? ""}`.trim() || `Controller ${ctrl.maxChargeA}A`;

    if (totalW === 0) {
      results.push({
        controllerId: ctrl.id,
        label,
        status: "unknown",
        message: "No solar arrays linked to this controller",
        totalPanelW: 0,
        requiredA: 0,
        capacityA: mpptCapacityA,
      });
      continue;
    }

    const ratio = mpptCapacityA / realA;
    let status: CompatStatus;
    let message: string;

    if (ratio >= 1.0) {
      status = "ok";
      message = `${label}: ${mpptCapacityA}A handles ${totalW}W array (~${realA}A real-world)`;
    } else if (ratio >= 0.85) {
      status = "marginal";
      message = `${label}: ${mpptCapacityA}A is close to limit for ${totalW}W (~${realA}A real-world)`;
    } else {
      status = "undersized";
      message = `${label}: ${mpptCapacityA}A too small for ${totalW}W array (~${realA}A real-world)`;
    }

    results.push({ controllerId: ctrl.id, label, status, message, totalPanelW: totalW, requiredA: realA, capacityA: mpptCapacityA });
  }

  return results;
}

export function checkCompatibility(system: OffGridSystem, locationProfile: LocationProfile | null, totalDcWh: number, totalAcWh: number, peakAcW: number): ComponentCompatibility {
  const ec = deriveExistingComponents(system);
  const voltage = system.voltage;
  const autonomy = locationProfile?.autonomyDays ?? 2;
  const sunHours = locationProfile?.avgSunHours ?? null;
  const totalWh = totalDcWh + totalAcWh;

  let batteryStatus: CompatStatus = "unknown", batteryMsg = "No existing battery entered", requiredAh: number | null = null;
  if (ec.battery) {
    const usablePercent = ec.battery.chemistry === "lifepo4" ? 0.90 : 0.50;
    const totalAh = ec.battery.ah * ec.battery.qty;
    const usableWh = totalAh * voltage * usablePercent;
    requiredAh = Math.ceil((totalWh * autonomy) / (voltage * usablePercent));
    const ratio = usableWh / (totalWh * autonomy);
    if (totalWh === 0) { batteryStatus = "ok"; batteryMsg = "No loads entered yet"; }
    else if (ratio >= 1.15) { batteryStatus = "ok"; batteryMsg = `${totalAh}Ah provides ${Math.round(ratio * 100)}% of required capacity`; }
    else if (ratio >= 0.85) { batteryStatus = "marginal"; batteryMsg = `${totalAh}Ah is within 15% of minimum — consider upgrading`; }
    else { batteryStatus = "undersized"; batteryMsg = `${totalAh}Ah covers only ${Math.round(ratio * 100)}% of required — needs upgrade`; }
  }

  let panelsStatus: CompatStatus = "unknown", panelsMsg = "No existing panels entered", requiredW: number | null = null;
  if (ec.panels && sunHours) {
    const totalPanelW = ec.panels.watts * ec.panels.qty;
    const systemEfficiency = 0.80;
    const dailyYieldWh = totalPanelW * sunHours * systemEfficiency;
    requiredW = Math.ceil(totalWh / (sunHours * systemEfficiency));
    const ratio = dailyYieldWh / totalWh;
    if (totalWh === 0) { panelsStatus = "ok"; panelsMsg = "No loads entered yet"; }
    else if (ratio >= 1.20) { panelsStatus = "ok"; panelsMsg = `${totalPanelW}W generates ${Math.round(ratio * 100)}% of daily needs`; }
    else if (ratio >= 0.85) { panelsStatus = "marginal"; panelsMsg = `${totalPanelW}W generates ${Math.round(ratio * 100)}% — marginal for your loads`; }
    else { panelsStatus = "undersized"; panelsMsg = `${totalPanelW}W generates only ${Math.round(ratio * 100)}% of daily needs`; }
  } else if (ec.panels && !sunHours) {
    panelsStatus = "unknown"; panelsMsg = "Add a location profile with sun hours to check panel sizing";
  }

  let inverterStatus: CompatStatus = "unknown", inverterMsg = "No existing inverter entered", requiredInvW: number | null = null;
  if (ec.inverter) {
    requiredInvW = peakAcW > 0 ? Math.ceil(peakAcW * 1.25) : null;
    if (peakAcW === 0) { inverterStatus = "ok"; inverterMsg = "No AC loads — inverter not required"; }
    else {
      const ratio = ec.inverter.watts / (peakAcW * 1.25);
      if (ratio >= 1.0) { inverterStatus = "ok"; inverterMsg = `${ec.inverter.watts}W handles peak AC load of ${peakAcW}W`; }
      else if (ratio >= 0.80) { inverterStatus = "marginal"; inverterMsg = `${ec.inverter.watts}W is close to peak AC load — may trip on surge`; }
      else { inverterStatus = "undersized"; inverterMsg = `${ec.inverter.watts}W is too small for ${peakAcW}W peak AC load`; }
    }
  }

  let mpptStatus: CompatStatus = "unknown", mpptMsg = "No existing MPPT entered", requiredMpptA: number | null = null;
  if (ec.mppt && ec.panels) {
    const totalPanelW = ec.panels.watts * ec.panels.qty;
    requiredMpptA = Math.ceil(totalPanelW / voltage * 1.25);
    const ratio = ec.mppt.maxChargeA / requiredMpptA;
    if (ratio >= 1.0) { mpptStatus = "ok"; mpptMsg = `${ec.mppt.maxChargeA}A handles ${totalPanelW}W array at ${voltage}V`; }
    else if (ratio >= 0.85) { mpptStatus = "marginal"; mpptMsg = `${ec.mppt.maxChargeA}A is close to limit — may clip on peak sun`; }
    else { mpptStatus = "undersized"; mpptMsg = `${ec.mppt.maxChargeA}A is too small for ${totalPanelW}W at ${voltage}V`; }
  }

  let dcdcStatus: CompatStatus = "unknown", dcdcMsg = "No existing DC-DC charger entered", requiredDcdcA: number | null = null;
  const hasDcdc = !!ec.dcdc;
  if (hasDcdc && system.alternator?.hasAlternator) {
    const altA = system.alternator.alternatorAmps;
    requiredDcdcA = Math.ceil(altA * 0.5);
    const ratio = ec.dcdc ? ec.dcdc.outputA / requiredDcdcA : 0;
    if (ratio >= 0.5 && ratio <= 1.5) { dcdcStatus = "ok"; dcdcMsg = `${ec.dcdc.outputA}A is appropriate for ${altA}A alternator`; }
    else if (ratio > 1.5) { dcdcStatus = "marginal"; dcdcMsg = `${ec.dcdc.outputA}A may overload ${altA}A alternator — check manufacturer limits`; }
    else { dcdcStatus = "marginal"; dcdcMsg = `${ec.dcdc.outputA}A is conservative for ${altA}A alternator — could charge faster`; }
  } else if (hasDcdc && !system.alternator?.hasAlternator) {
    dcdcStatus = "unknown"; dcdcMsg = "Add alternator details to check DC-DC sizing";
  }

  return {
    battery: { status: batteryStatus, message: batteryMsg, requiredAh },
    panels:  { status: panelsStatus,  message: panelsMsg,  requiredW },
    inverter:{ status: inverterStatus, message: inverterMsg, requiredW: requiredInvW },
    mppt:    { status: mpptStatus,    message: mpptMsg,    requiredA: requiredMpptA },
    dcdc:    { status: dcdcStatus,    message: dcdcMsg,    requiredA: requiredDcdcA },
  };
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export const EMPTY_COMPONENTS: ExistingComponents = {
  battery: null, inverter: null, panels: null, mppt: null, dcdc: null,
};

export const BUILD_STATUS_META: Record<BuildStatus, { label: string; icon: string; color: string }> = {
  planning: { label: "Planning",     icon: "ri-search-eye-line",    color: "var(--color-ink-muted)" },
  building: { label: "Building",     icon: "ri-hammer-line",        color: "var(--color-ink-muted)" },
  built:    { label: "Already built", icon: "ri-check-double-line", color: "var(--color-ink-muted)" },
};

export const PRIMARY_USE_META: Record<PrimaryUse, { label: string; icon: string }> = {
  weekend:   { label: "Weekends",       icon: "ri-calendar-2-line" },
  fulltime:  { label: "Full-time",      icon: "ri-home-4-line" },
  touring:   { label: "Touring",        icon: "ri-route-line" },
  work:      { label: "Work / Trade",   icon: "ri-briefcase-line" },
};

// ── Auto-name generation ────────────────────────────────────────────────────
export interface AutoNameParts {
  primary: string;
  voltage: string;
  battery: string | null;
  charging: string | null;
}

export function getAutoNameParts(system: OffGridSystem): AutoNameParts {
  let primary = "";
  if (system.vehicleMake) {
    primary = system.vehicleModel
      ? `${system.vehicleMake} ${system.vehicleModel}`.trim()
      : system.vehicleMake.trim();
  } else {
    const typeShortLabels: Record<string, string> = {
      van: "Van", rv: "RV", truck: "Truck", rooftop_tent: "RTT", cabin: "Cabin", marine: "Boat", skoolie: "Skoolie", caravan: "Caravan", camper_trailer: "Trailer",
    };
    primary = typeShortLabels[system.type] ?? "Build";
  }

  const voltage = `${system.voltage}V`;

  const ec = deriveExistingComponents(system);

  let battery: string | null = null;
  if (ec.battery) {
    const b = ec.battery;
    const totalAh = b.ah * b.qty;
    const chemLabel: Record<string, string> = {
      lifepo4: "LiFePO4", agm: "AGM", "lead-acid": "Lead-Acid", gel: "Gel",
    };
    battery = `${totalAh}Ah ${chemLabel[b.chemistry] ?? b.chemistry}`;
  }

  let charging: string | null = null;
  const sources: string[] = [];
  if (ec.panels) sources.push("Solar");
  // Check DCDC in atomic inventory as implicit alternator source
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  const hasDcdc = !!(ec.dcdc || (ai?.chargeControllers?.some((c) => DCDC_CONTROLLER_TYPES.has(c.controllerType))));
  if (system.alternator?.hasAlternator || hasDcdc) sources.push("Alternator");
  if (system.shorePower?.hasInlet) sources.push("Shore");
  if (ec.mppt && !ec.panels) sources.push("MPPT");
  if (sources.length > 0) charging = sources.join(" + ");

  return { primary, voltage, battery, charging };
}

export function generateAutoName(system: OffGridSystem): string {
  const parts = getAutoNameParts(system);
  const segments = [parts.primary, parts.voltage];
  if (parts.battery) segments.push(parts.battery);
  if (parts.charging) segments.push(parts.charging);
  return segments.join(" · ");
}

export function getDisplayName(system: OffGridSystem): string {
  const hasNickname = system.name && !system.name.includes(" · ") && system.name.trim().length > 0;
  return hasNickname ? system.name : generateAutoName(system);
}

export function getDisplaySubtitle(system: OffGridSystem): string | null {
  const hasNickname = system.name && !system.name.includes(" · ") && system.name.trim().length > 0;
  if (!hasNickname) return null;
  const autoName = generateAutoName(system);
  return autoName !== system.name ? autoName : null;
}

export function clearAllRigLocalStorage(): void {
  const keys = [
    "offgrid_rigs_v2",
    "offgrid_systems_v2",
    "offgrid_location_profiles_v2",
    "offgrid_active_rig_id",
    "offgrid_active_system_id",
    "offgrid_active_setup",
    "offgrid_active_setup_id",
    "offgrid_active_load_profile",
    "offgrid_load_profiles",
    "offgrid_load_profiles_v2",
    "offgrid_load_plan",
    "offgrid_guest_wizard_draft",
    "offgrid_guest_rig_needs_migration",
    "offgrid_guest_edits",
    "offgrid_guest_last_build",
    "offgrid_preview_migrated",
    "offgrid_remember_me",
    "offgrid_remember_me_pending",
    "offgrid-theme-concept",
    "offgrid-palette",
    "offgrid-last-season",
    "offgrid_watt_preview_data",
    "offgrid_demo_mode",
  ];
  for (const key of keys) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }
  // Also clear any photo URLs keyed by system ID
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith("offgrid_photos_") || k.startsWith("offgrid_photo_urls_") || k.startsWith("offgrid_maintenance_"))) {
        localStorage.removeItem(k);
      }
    }
  } catch { /* ignore */ }
}