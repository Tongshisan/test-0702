import { z } from "zod";
import { InstallationZoneSchema } from "@/lib/systemSchema";

// ── Load enums ──────────────────────────────────────────────────────────────
export const LoadTypeSchema = z.enum(["dc", "ac"]);
export const LoadPrioritySchema = z.enum(["critical", "flexible", "opportunistic"]);
export const UsageModeSchema = z.enum(["continuous", "cyclic"]);
export const ConcurrentGroupSchema = z.enum([
  "cooking", "climate", "tools", "refrigeration", "electronics",
  "lighting", "plumbing", "navigation", "entertainment", "other",
]);

// ── FuelMode ────────────────────────────────────────────────────────────────
export const FuelSourceSchema = z.enum(["gas", "electric_ac", "electric_dc", "mixed", "none"]);
export const FuelModeSchema = z.object({
  fuel: FuelSourceSchema,
  watts: z.number(),
  dutyCycle: z.number().min(0).max(1),
  label: z.string(),
});

// ── Scheduled segment ────────────────────────────────────────────────────────
export const ScheduledSegmentSchema = z.object({
  startHour: z.number(),
  endHour: z.number(),
});

// ── LoadItem (a single load entry inside a profile) ────────────────────────
export const LoadItemSchema = z.object({
  id: z.string().min(1, "load item id must not be empty"),
  presetId: z.string().nullable(),
  label: z.string(),
  icon: z.string(),
  watts: z.number(),
  continuousWatts: z.number().optional(),
  peakWatts: z.number().optional(),
  loadCycle: z.number().min(0).max(1).optional(),
  hoursPerDay: z.number(),
  qty: z.number().default(1),
  type: LoadTypeSchema,
  category: z.string(),
  enabled: z.boolean().default(true),
  notes: z.string().optional(),
  loadClass: z.enum(["year-round", "seasonal"]).optional(),
  activeSeasons: z.array(z.string()).optional(),
  priority: LoadPrioritySchema.default("flexible"),
  usageMode: UsageModeSchema.default("continuous"),
  cycleCount: z.number().optional(),
  cycleDurationMinutes: z.number().optional(),
  concurrentGroup: ConcurrentGroupSchema.optional(),
  scheduledStartHour: z.number().optional(),
  /** Time-of-day segments from Power Planner (camelCase canonical form) */
  scheduledSegments: z.array(ScheduledSegmentSchema).optional(),
  selectedFuelIndex: z.number().optional(),
  fuelModes: z.array(FuelModeSchema).optional(),
  customBrand: z.string().optional(),
  customModel: z.string().optional(),
  applianceSpecId: z.string().optional(),
  standbyWatts: z.number().optional(),
});

// ── SeasonalOverride (per-load, per-season tweak) ───────────────────────────
export const SeasonalOverrideSchema = z.object({
  enabled: z.boolean(),
  hoursPerDay: z.number().optional(),
  cycleCount: z.number().optional(),
  cycleDurationMinutes: z.number().optional(),
});

// ── SavedLoadProfile (named profile belonging to a setup) ─────────────────────
export const SavedLoadProfileSchema = z.object({
  id: z.string().min(1, "profile id must not be empty"),
  setupId: z.string().min(1, "setupId must not be empty"),
  name: z.string().min(1, "profile name must not be empty"),
  dcLoads: z.array(LoadItemSchema).default([]),
  acLoads: z.array(LoadItemSchema).default([]),
  savedAt: z.string(),
  seasonalOverrides: z.record(SeasonalOverrideSchema).optional(),
  standbyOverrides: z.record(z.object({ enabled: z.boolean(), hoursPerDay: z.number().optional() })).optional(),
  inverterOffInStandby: z.boolean().optional(),
});

// ── AlternatorDetails (shared by SavedSetup) ────────────────────────────────
export const AlternatorTypeSchema = z.enum(["standard", "smart"]);
export const EngineTypeSchema = z.enum(["diesel", "petrol", "outboard", "inboard"]);

export const AlternatorDetailsSchema = z.object({
  hasAlternator: z.boolean(),
  alternatorAmps: z.number(),
  alternatorType: AlternatorTypeSchema,
  engineType: EngineTypeSchema,
});

// ── SavedSetup (legacy setup snapshot) ──────────────────────────────────────
export const SavedSetupSchema = z.object({
  id: z.string().min(1, "setup id must not be empty"),
  name: z.string().min(1, "setup name must not be empty"),
  setupType: z.string(),
  setupLabel: z.string(),
  setupColor: z.string().default("#f97316"),
  voltage: z.number().default(12),
  selectedSeasons: z.array(z.string()).default([]),
  avgSunHours: z.number().nullable().optional(),
  locationName: z.string().default(""),
  locationLat: z.number().nullable().optional(),
  locationLon: z.number().nullable().optional(),
  locationCountry: z.string().nullable().optional(),
  savedAt: z.string(),
  autonomyDays: z.number().default(2),
  selectedCharging: z.array(z.string()).default([]),
  selectedMount: z.string().nullable().optional(),
  tilt: z.number().nullable().optional(),
  roofDirection: z.number().nullable().optional(),
  shadeRisk: z.string().nullable().optional(),
  alternator: AlternatorDetailsSchema.nullable().optional(),
  vehicleMake: z.string().nullable().optional(),
  vehicleModel: z.string().nullable().optional(),
  vehicleYear: z.string().nullable().optional(),
  powerMode: z.string().nullable().optional(),
  installationZones: z.array(InstallationZoneSchema).default([]),
});

// ── Types ───────────────────────────────────────────────────────────────────
export type ZodLoadItem = z.infer<typeof LoadItemSchema>;
export type ZodSavedLoadProfile = z.infer<typeof SavedLoadProfileSchema>;
export type ZodSavedSetup = z.infer<typeof SavedSetupSchema>;

// ── Safe validators (never throw) ───────────────────────────────────────────
export function safeValidateLoadItem(input: unknown):
  { success: true; data: ZodLoadItem } | { success: false; error: z.ZodError } {
  return LoadItemSchema.safeParse(input);
}

export function safeValidateLoadProfile(input: unknown):
  { success: true; data: ZodSavedLoadProfile } | { success: false; error: z.ZodError } {
  return SavedLoadProfileSchema.safeParse(input);
}

export function safeValidateSavedSetup(input: unknown):
  { success: true; data: ZodSavedSetup } | { success: false; error: z.ZodError } {
  return SavedSetupSchema.safeParse(input);
}

/**
 * Normalize a raw load item, handling both camelCase (localStorage) and
 * snake_case (Supabase) field names. This ensures scheduledSegments is always
 * available regardless of where the data came from.
 */
function normalizeLoadItem(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const item = raw as Record<string, unknown>;
  return {
    ...item,
    // scheduledSegments: prefer camelCase, fall back to snake_case from Supabase
    scheduledSegments:
      (item.scheduledSegments as unknown[]) ??
      (item.scheduled_segments as unknown[]) ??
      undefined,
    // standbyWatts: prefer camelCase, fall back to snake_case
    standbyWatts:
      (item.standbyWatts as number | undefined) ??
      (item.standby_watts as number | undefined) ??
      undefined,
  };
}

/**
 * Normalize a raw load profile from localStorage or Supabase.
 * Never crashes — returns a safe default on failure.
 */
export function normalizeLoadProfile(raw: unknown): ZodSavedLoadProfile {
  // First normalize all nested load items so scheduled_segments is mapped
  const loose = (raw ?? {}) as Record<string, unknown>;
  const rawDc = (loose.dcLoads ?? loose.dc_loads ?? []) as unknown[];
  const rawAc = (loose.acLoads ?? loose.ac_loads ?? []) as unknown[];
  const normalizedRaw = {
    ...loose,
    dcLoads: rawDc.map(normalizeLoadItem),
    acLoads: rawAc.map(normalizeLoadItem),
  };

  const result = safeValidateLoadProfile(normalizedRaw);
  if (result.success) return result.data;

  return SavedLoadProfileSchema.parse({
    id: loose?.id ?? `profile-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    setupId: loose?.setupId ?? loose?.setup_id ?? loose?.system_id ?? "",
    name: loose?.name ?? "Default",
    dcLoads: rawDc.map(normalizeLoadItem),
    acLoads: rawAc.map(normalizeLoadItem),
    savedAt: loose?.savedAt ?? loose?.saved_at ?? loose?.updated_at ?? new Date().toISOString(),
    seasonalOverrides: loose?.seasonalOverrides ?? loose?.seasonal_overrides ?? {},
    standbyOverrides: loose?.standbyOverrides ?? loose?.standby_overrides ?? undefined,
    inverterOffInStandby: loose?.inverterOffInStandby ?? loose?.inverter_off_in_standby ?? undefined,
  });
}

/**
 * Normalize a raw SavedSetup from localStorage or Supabase.
 * Never crashes — returns a safe default on failure.
 */
export function normalizeSavedSetup(raw: unknown): ZodSavedSetup {
  const result = safeValidateSavedSetup(raw);
  if (result.success) return result.data;

  const loose = (raw ?? {}) as Record<string, unknown>;
  return SavedSetupSchema.parse({
    id: loose?.id ?? `setup-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: loose?.name ?? "New Setup",
    setupType: loose?.setupType ?? loose?.setup_type ?? "van",
    setupLabel: loose?.setupLabel ?? loose?.setup_label ?? "Van / Campervan",
    setupColor: loose?.setupColor ?? loose?.setup_color ?? "#f97316",
    voltage: loose?.voltage ?? 12,
    selectedSeasons: loose?.selectedSeasons ?? loose?.selected_seasons ?? [],
    avgSunHours: loose?.avgSunHours ?? loose?.avg_sun_hours ?? null,
    locationName: loose?.locationName ?? loose?.location_name ?? "",
    locationLat: loose?.locationLat ?? loose?.location_lat ?? null,
    locationLon: loose?.locationLon ?? loose?.location_lon ?? null,
    locationCountry: loose?.locationCountry ?? loose?.location_country ?? null,
    savedAt: loose?.savedAt ?? loose?.saved_at ?? loose?.created_at ?? new Date().toISOString(),
    autonomyDays: loose?.autonomyDays ?? loose?.autonomy_days ?? 2,
    selectedCharging: loose?.selectedCharging ?? loose?.selected_charging ?? [],
    selectedMount: loose?.selectedMount ?? loose?.selected_mount ?? null,
    tilt: loose?.tilt ?? null,
    roofDirection: loose?.roofDirection ?? loose?.roof_direction ?? null,
    shadeRisk: loose?.shadeRisk ?? loose?.shade_risk ?? null,
    alternator: loose?.alternator ?? null,
    vehicleMake: loose?.vehicleMake ?? loose?.vehicle_make ?? null,
    vehicleModel: loose?.vehicleModel ?? loose?.vehicle_model ?? null,
    vehicleYear: loose?.vehicleYear ?? loose?.vehicle_year ?? null,
    powerMode: loose?.powerMode ?? loose?.power_mode ?? null,
    installationZones: loose?.installationZones ?? loose?.installation_zones ?? [],
  });
}