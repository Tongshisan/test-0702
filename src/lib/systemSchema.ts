import { z } from "zod";

// ── Primitive enums ──────────────────────────────────────────────────────
export const SystemTypeSchema = z.enum([
  "van", "rv", "truck", "rooftop_tent", "cabin", "marine", "skoolie",
  "caravan", "camper_trailer",
]);

export const VoltageNumSchema = z.union([z.literal(12), z.literal(24)]);
export const PowerModeSchema = z.enum(["dc-only", "ac-dc"]);
export const AlternatorTypeSchema = z.enum(["standard", "smart", "variable"]);
export const BatteryChemistrySchema = z.enum(["lifepo4", "agm", "lead-acid", "gel"]);
export const ComponentStatusSchema = z.enum(["active", "bypassed", "pending_repair", "decommissioned"]);
export const BuildStatusSchema = z.enum(["planning", "building", "built"]);
export const PrimaryUseSchema = z.enum(["weekend", "fulltime", "touring", "work", "emergency"]);

export const ShorePowerInletTypeSchema = z.enum([
  "15a_standard", "30a_rv", "50a_rv", "10a_aus", "other",
]);

// ── Component meta ─────────────────────────────────────────────────────────
export const ComponentMetaSchema = z.object({
  status: ComponentStatusSchema,
  installDate: z.string().nullable(),
  purchaseDate: z.string().nullable(),
  purchasePrice: z.number().nullable(),
  supplier: z.string().nullable(),
  warrantyYears: z.number().nullable(),
  warrantyExpiry: z.string().nullable(),
  warrantyRegistered: z.boolean(),
  serialNumber: z.string().nullable(),
  receiptPhotoUrl: z.string().nullable(),
  notes: z.string().nullable(),
});

// ── Solar Array (per-array deployment config) ─────────────────────────────
export const SolarArraySchema = z.object({
  id: z.string(),
  name: z.string(),
  panelWatts: z.number(),
  panelQty: z.number(),
  panelBrand: z.string(),
  panelModel: z.string(),
  tilt: z.number().nullable(),
  orientation: z.number().nullable(),
  mountType: z.string().nullable(),
  shadeRisk: z.enum(["low", "medium", "high"]).nullable(),
  active: z.boolean().default(true),
});

// ── Existing equipment ─────────────────────────────────────────────────────
export const ExistingBatterySchema = z.object({
  brand: z.string(),
  model: z.string(),
  ah: z.number(),
  qty: z.number(),
  chemistry: BatteryChemistrySchema,
  voltageV: z.number(),
  meta: ComponentMetaSchema.optional(),
});

export const ExistingInverterSchema = z.object({
  brand: z.string(),
  model: z.string(),
  watts: z.number(),
  type: z.enum(["pure-sine", "modified-sine", "inverter-charger", "all-in-one"]),
  meta: ComponentMetaSchema.optional(),
});

export const ExistingPanelsSchema = z.object({
  brand: z.string(),
  model: z.string(),
  watts: z.number(),
  qty: z.number(),
  voc: z.number().nullable().optional(),
  vmp: z.number().nullable().optional(),
  isc: z.number().nullable().optional(),
  imp: z.number().nullable().optional(),
  cellType: z.enum(["monocrystalline", "polycrystalline", "thin-film", "bifacial", "perovskite", "unknown"]).nullable().optional(),
  wiring: z.enum(["series", "parallel", "series-parallel", "unknown"]).nullable().optional(),
  panelsInSeries: z.number().nullable().optional(),
  stringsInParallel: z.number().nullable().optional(),
  tilt: z.number().nullable().optional(),
  orientation: z.number().nullable().optional(),
  meta: ComponentMetaSchema.optional(),
});

export const ExistingMpptSchema = z.object({
  brand: z.string(),
  model: z.string(),
  maxChargeA: z.number(),
  maxPvV: z.number().nullable().optional(),
  meta: ComponentMetaSchema.optional(),
});

export const ExistingDcDcSchema = z.object({
  brand: z.string(),
  model: z.string(),
  outputA: z.number(),
  meta: ComponentMetaSchema.optional(),
});

export const ExistingComponentsSchema = z.object({
  battery: ExistingBatterySchema.nullable(),
  inverter: ExistingInverterSchema.nullable(),
  panels: ExistingPanelsSchema.nullable(),
  mppt: ExistingMpptSchema.nullable(),
  dcdc: ExistingDcDcSchema.nullable(),
});

// ── Shore / Alternator ────────────────────────────────────────────────────
export const ShorePowerInfoSchema = z.object({
  hasInlet: z.boolean(),
  inletAmps: z.number().nullable(),
  inletType: ShorePowerInletTypeSchema.nullable(),
});

export const AlternatorInfoSchema = z.object({
  hasAlternator: z.boolean(),
  alternatorAmps: z.number(),
  alternatorType: AlternatorTypeSchema,
  engineType: z.enum(["diesel", "petrol", "outboard", "inboard"]),
});

// ── InstallationZone (imported from setup page) ───────────────────────────
export const InstallationZoneSchema = z.object({
  id: z.string(),
  name: z.string(),
  customName: z.string().optional(),
  widthM: z.number(),
  lengthM: z.number(),
  mountType: z.enum(["elevated", "bracket", "flush-bonded"]),
  tilt: z.number(),
  roofDirection: z.number(),
  shadeRisk: z.enum(["none", "low", "medium", "high"]),
  panelIds: z.array(z.string()).optional(),
});

// ── Core OffGridSystem ────────────────────────────────────────────────────
export const OffGridSystemSchema = z.object({
  id: z.string().min(1, "id must not be empty"),
  name: z.string(),
  type: SystemTypeSchema,
  color: z.string().default("#f97316"),
  voltage: VoltageNumSchema,
  powerMode: PowerModeSchema,
  vehicleMake: z.string().nullable(),
  vehicleModel: z.string().nullable(),
  vehicleYear: z.string().nullable(),
  vehicleColor: z.string().nullable(),
  vehicleLengthM: z.number().nullable(),
  vehicleHeightM: z.number().nullable(),
  vehicleWidthM: z.number().nullable(),
  vehicleWeightKg: z.number().nullable(),
  alternator: AlternatorInfoSchema.nullable(),
  shorePower: ShorePowerInfoSchema.nullable(),
  existingComponents: ExistingComponentsSchema,
  locationProfileIds: z.array(z.string()),
  activeLocationProfileId: z.string().nullable(),
  photoUrl: z.string().nullable(),
  sortOrder: z.number().default(0),
  buildStatus: BuildStatusSchema.nullable(),
  primaryUse: PrimaryUseSchema.nullable(),
  locationHint: z.string().nullable(),
  autonomyDays: z.number().default(2),
  motto: z.string().nullable(),
  manufacturerBrand: z.string().nullable(),
  manufacturerModel: z.string().nullable(),
  manufacturerModelId: z.string().nullable(),
  manufacturerYear: z.number().nullable(),
  rigOrigin: z.enum(["diy", "prebuilt", "gear"]).nullable(),
  isDemo: z.boolean().default(false),
  panelMountType: z.string().nullable(),
  shadeRisk: z.enum(["low", "medium", "high"]).nullable(),
  // Legacy
  panelTilt: z.number().nullable(),
  roofDirection: z.number().nullable(),
  roofMaterial: z.string().nullable(),
  hasSolarPrewire: z.boolean().nullable(),
  maxRoofLoadKg: z.number().nullable(),
  gvmKg: z.number().nullable(),
  payloadKg: z.number().nullable(),
  batteryBoxLocation: z.string().nullable(),
  solarArrays: z.array(SolarArraySchema).default([]),
  atomicInventory: z.unknown().nullable().optional(),
  verifiedDefaults: z.record(z.boolean()).nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  vehicleTrim: z.string().nullable(),
});

// ── LocationProfile ────────────────────────────────────────────────────────
export const LocationProfileSchema = z.object({
  id: z.string().min(1, "id must not be empty"),
  systemId: z.string().min(1, "systemId must not be empty"),
  name: z.string(),
  locationName: z.string(),
  lat: z.number().nullable(),
  lon: z.number().nullable(),
  country: z.string().nullable(),
  timezone: z.string().nullable().optional(),
  selectedSeasons: z.array(z.string()),
  avgSunHours: z.number().nullable(),
  tilt: z.number().default(15),
  roofDirection: z.number().default(0),
  shadeRisk: z.enum(["low", "medium", "high"]).default("medium"),
  selectedMount: z.string().default("roof_fixed"),
  selectedCharging: z.array(z.string()).default([]),
  installationZones: z.array(InstallationZoneSchema).default([]),
  autonomyDays: z.number().default(2),
  /** Per-season autonomy days — keyed by season name (summer/autumn/winter/spring) */
  seasonalAutonomy: z.record(z.number()).nullable().optional(),
  /** Real ERA5 per-season worst-month PSH — populated by LocationCompactModal after save */
  seasonalPsh: z.record(z.number()).nullable().optional(),
  /** Real ERA5 per-month PSH array — 12 entries, index 0 = Jan */
  monthlyPsh: z.array(z.number()).length(12).nullable().optional(),
  /** Per-season duration type — keyed by season name. Values: "weekend" | "touring" | "fulltime" | "custom" */
  seasonDurations: z.record(z.string()).nullable().optional(),
  /** Per-season shade risk — keyed by season name (summer/autumn/winter/spring) */
  seasonalShadeRisk: z.record(z.enum(["low", "medium", "high"])).nullable().optional(),
  /** Whether this is the designated Home location for the rig */
  isHome: z.boolean().default(false),
  /** Theme palette ID applied when this location was set as active — persists across sessions */
  themePaletteId: z.string().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

// ── Partial / loose schema for localStorage / legacy data ─────────────────
export const PartialOffGridSystemSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  type: z.string().optional(),
  color: z.string().optional(),
  voltage: z.union([z.literal(12), z.literal(24)]).optional(),
  powerMode: z.string().optional(),
  vehicleMake: z.string().nullable().optional(),
  vehicleModel: z.string().nullable().optional(),
  vehicleYear: z.string().nullable().optional(),
  vehicleColor: z.string().nullable().optional(),
  vehicleLengthM: z.number().nullable().optional(),
  vehicleHeightM: z.number().nullable().optional(),
  vehicleWidthM: z.number().nullable().optional(),
  vehicleWeightKg: z.number().nullable().optional(),
  alternator: z.unknown().nullable().optional(),
  shorePower: z.unknown().nullable().optional(),
  existingComponents: z.unknown().optional(),
  locationProfileIds: z.array(z.string()).optional(),
  activeLocationProfileId: z.string().nullable().optional(),
  photoUrl: z.string().nullable().optional(),
  sortOrder: z.number().optional(),
  buildStatus: z.string().nullable().optional(),
  primaryUse: z.string().nullable().optional(),
  locationHint: z.string().nullable().optional(),
  autonomyDays: z.number().optional(),
  motto: z.string().nullable().optional(),
  manufacturerBrand: z.string().nullable().optional(),
  manufacturerModel: z.string().nullable().optional(),
  manufacturerModelId: z.string().nullable().optional(),
  manufacturerYear: z.number().nullable().optional(),
  vehicleTrim: z.string().nullable().optional(),
  rigOrigin: z.enum(["diy", "prebuilt", "gear"]).nullable().optional(),
  isDemo: z.boolean().optional(),
  panelMountType: z.string().nullable().optional(),
  shadeRisk: z.string().nullable().optional(),
  panelTilt: z.number().nullable().optional(),
  roofDirection: z.number().nullable().optional(),
  roofMaterial: z.string().nullable().optional(),
  hasSolarPrewire: z.boolean().nullable().optional(),
  maxRoofLoadKg: z.number().nullable().optional(),
  gvmKg: z.number().nullable().optional(),
  payloadKg: z.number().nullable().optional(),
  batteryBoxLocation: z.string().nullable().optional(),
  solarArrays: z.array(z.unknown()).default([]).optional(),
  atomicInventory: z.unknown().nullable().optional(),
  verifiedDefaults: z.record(z.boolean()).nullable().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

// ── Helpers ───────────────────────────────────────────────────────────────

export type ZodOffGridSystem = z.infer<typeof OffGridSystemSchema>;
export type ZodExistingComponents = z.infer<typeof ExistingComponentsSchema>;
export type ZodLocationProfile = z.infer<typeof LocationProfileSchema>;

/**
 * Validate + normalize a full system. Throws on truly invalid data,
 * returns a validated + defaulted system on success.
 */
export function validateSystem(input: unknown): z.infer<typeof OffGridSystemSchema> {
  return OffGridSystemSchema.parse(input);
}

/**
 * Safe validation — never throws. Returns { success, data?, error? }
 * Use this for user-facing paths (localStorage, Supabase fallback).
 */
export function safeValidateSystem(input: unknown):
  { success: true; data: z.infer<typeof OffGridSystemSchema> } |
  { success: false; error: z.ZodError } {
  const result = OffGridSystemSchema.safeParse(input);
  return result;
}

/**
 * Validate + normalize a LocationProfile. Never crashes the UI.
 */
export function safeValidateLocationProfile(input: unknown):
  { success: true; data: z.infer<typeof LocationProfileSchema> } |
  { success: false; error: z.ZodError } {
  return LocationProfileSchema.safeParse(input);
}

/**
 * Coerce a value to number, falling back to a default if it's invalid.
 */
function coerceNum(val: unknown, defaultVal: number): number {
  if (typeof val === "number" && !Number.isNaN(val)) return val;
  if (typeof val === "string") {
    const parsed = Number(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return defaultVal;
}

/**
 * Normalize a raw location profile row (from Supabase or localStorage)
 * into a fully typed LocationProfile with safe defaults.
 */
export function normalizeLocationProfile(raw: unknown): z.infer<typeof LocationProfileSchema> {
  const result = safeValidateLocationProfile(raw);
  if (result.success) return result.data;

  // Fallback: coerce loose shape with defaults
  const loose = raw as Record<string, unknown>;
  return LocationProfileSchema.parse({
    id: loose?.id ?? `loc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    systemId: loose?.systemId ?? loose?.system_id ?? "",
    name: loose?.name ?? "Location",
    locationName: loose?.locationName ?? loose?.location_name ?? "",
    lat: loose?.lat ?? null,
    lon: loose?.lon ?? null,
    country: loose?.country ?? null,
    selectedSeasons: loose?.selectedSeasons ?? loose?.selected_seasons ?? [],
    avgSunHours: coerceNum(loose?.avgSunHours ?? loose?.avg_sun_hours, 0) || null,
    tilt: coerceNum(loose?.tilt, 15),
    roofDirection: coerceNum(loose?.roofDirection ?? loose?.roof_direction, 0),
    shadeRisk: loose?.shadeRisk ?? loose?.shade_risk ?? "medium",
    selectedMount: loose?.selectedMount ?? loose?.selected_mount ?? "roof_fixed",
    selectedCharging: loose?.selectedCharging ?? loose?.selected_charging ?? [],
    installationZones: loose?.installationZones ?? loose?.installation_zones ?? [],
    autonomyDays: coerceNum(loose?.autonomyDays ?? loose?.autonomy_days, 2),
    seasonalAutonomy: (loose?.seasonalAutonomy ?? loose?.seasonal_autonomy ?? null) as Record<string, number> | null | undefined,
    seasonDurations: (loose?.seasonDurations ?? loose?.season_durations ?? null) as Record<string, string> | null | undefined,
    seasonalPsh: (loose?.seasonalPsh ?? loose?.seasonal_psh ?? null) as Record<string, number> | null | undefined,
    monthlyPsh: (loose?.monthlyPsh ?? loose?.monthly_psh ?? null) as number[] | null | undefined,
    seasonalShadeRisk: (loose?.seasonalShadeRisk ?? loose?.seasonal_shade_risk ?? null) as Record<string, "low" | "medium" | "high"> | null | undefined,
    isHome: (loose?.isHome ?? loose?.is_home) === true,
    themePaletteId: (loose?.themePaletteId ?? loose?.theme_palette_id ?? null) as string | null | undefined,
    createdAt: loose?.createdAt ?? loose?.created_at ?? new Date().toISOString(),
    updatedAt: loose?.updatedAt ?? loose?.updated_at ?? new Date().toISOString(),
  });
}

/**
 * Sanitize solar arrays before Zod validation.
 * Supabase JSONB can contain partial/null fields that Zod rejects.
 */
function sanitizeSolarArrays(raw: unknown): unknown[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => {
    if (!item || typeof item !== "object") return null;
    const it = item as Record<string, unknown>;
    return {
      id: typeof it.id === "string" ? it.id : `sa-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: typeof it.name === "string" ? it.name : "Array",
      panelWatts: typeof it.panelWatts === "number" && !Number.isNaN(it.panelWatts) ? it.panelWatts : 0,
      panelQty: typeof it.panelQty === "number" && !Number.isNaN(it.panelQty) ? it.panelQty : 1,
      panelBrand: typeof it.panelBrand === "string" ? it.panelBrand : "",
      panelModel: typeof it.panelModel === "string" ? it.panelModel : "",
      tilt: typeof it.tilt === "number" && !Number.isNaN(it.tilt) ? it.tilt : null,
      orientation: typeof it.orientation === "number" && !Number.isNaN(it.orientation) ? it.orientation : null,
      mountType: typeof it.mountType === "string" ? it.mountType : null,
      shadeRisk: ["low", "medium", "high"].includes(it.shadeRisk as string) ? it.shadeRisk : "medium",
      active: it.active !== false,
    };
  }).filter(Boolean);
}

/**
 * Parse a loose / partial / legacy object into a full validated system,
 * filling in every missing field with safe defaults.
 */
export function normalizeAndValidateSystem(raw: unknown): z.infer<typeof OffGridSystemSchema> {
  // Step 0: sanitize solar arrays — Supabase JSONB often has nulls that Zod rejects
  let solarArraysSanitized: unknown[] | undefined;
  if (raw && typeof raw === "object") {
    const r = raw as Record<string, unknown>;
    solarArraysSanitized = sanitizeSolarArrays(r.solarArrays ?? r.solar_arrays);
  }

  // Step 1: coerce whatever we got into a loose system shape
  const loose = PartialOffGridSystemSchema.safeParse(raw);
  const partial = loose.success ? loose.data : {};

  // Step 2: construct a complete object with all defaults
  const defaulted = {
    id: partial.id ?? `sys-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: partial.name ?? "New Rig",
    type: partial.type && SystemTypeSchema.safeParse(partial.type).success
      ? partial.type
      : "van",
    color: partial.color ?? "#f97316",
    voltage: partial.voltage ?? 12,
    powerMode: partial.powerMode ?? "ac-dc",
    vehicleMake: partial.vehicleMake ?? null,
    vehicleModel: partial.vehicleModel ?? null,
    vehicleYear: partial.vehicleYear ?? null,
    vehicleColor: partial.vehicleColor ?? null,
    vehicleLengthM: partial.vehicleLengthM ?? null,
    vehicleHeightM: partial.vehicleHeightM ?? null,
    vehicleWidthM: partial.vehicleWidthM ?? null,
    vehicleWeightKg: partial.vehicleWeightKg ?? null,
    alternator: partial.alternator ?? null,
    shorePower: partial.shorePower ?? null,
    existingComponents: normalizeExistingComponents(partial.existingComponents),
    locationProfileIds: partial.locationProfileIds ?? [],
    activeLocationProfileId: partial.activeLocationProfileId ?? null,
    photoUrl: partial.photoUrl ?? null,
    sortOrder: partial.sortOrder ?? 0,
    buildStatus: partial.buildStatus && BuildStatusSchema.safeParse(partial.buildStatus).success
      ? partial.buildStatus
      : null,
    primaryUse: partial.primaryUse && PrimaryUseSchema.safeParse(partial.primaryUse).success
      ? partial.primaryUse
      : null,
    locationHint: partial.locationHint ?? null,
    autonomyDays: partial.autonomyDays ?? 2,
    motto: partial.motto ?? null,
    manufacturerBrand: partial.manufacturerBrand ?? null,
    manufacturerModel: partial.manufacturerModel ?? null,
    manufacturerModelId: partial.manufacturerModelId ?? null,
    manufacturerYear: partial.manufacturerYear ?? null,
    vehicleTrim: partial.vehicleTrim ?? null,
    rigOrigin: partial.rigOrigin === "diy" || partial.rigOrigin === "prebuilt" || partial.rigOrigin === "gear"
      ? partial.rigOrigin
      : null,
    isDemo: partial.isDemo ?? false,
    panelMountType: partial.panelMountType ?? null,
    shadeRisk: partial.shadeRisk && ["low", "medium", "high"].includes(partial.shadeRisk)
      ? partial.shadeRisk
      : null,
    panelTilt: partial.panelTilt ?? null,
    roofDirection: partial.roofDirection ?? null,
    roofMaterial: partial.roofMaterial ?? null,
    hasSolarPrewire: partial.hasSolarPrewire ?? null,
    maxRoofLoadKg: partial.maxRoofLoadKg ?? null,
    gvmKg: partial.gvmKg ?? null,
    payloadKg: partial.payloadKg ?? null,
    batteryBoxLocation: partial.batteryBoxLocation ?? null,
    solarArrays: solarArraysSanitized ?? [],
    atomicInventory: partial.atomicInventory ?? null,
    verifiedDefaults: partial.verifiedDefaults ?? null,
    createdAt: partial.createdAt ?? new Date().toISOString(),
    updatedAt: partial.updatedAt ?? new Date().toISOString(),
  };

  // Carry over any extra snake_case fields that Supabase provides (not in schema)
  const extraFields: Record<string, unknown> = {};
  if (raw && typeof raw === "object") {
    const r = raw as Record<string, unknown>;
    if (r.verified_defaults !== undefined) extraFields.verified_defaults = r.verified_defaults;
    if (r.atomic_inventory !== undefined) extraFields.atomic_inventory = r.atomic_inventory;
  }

  // Step 3: strict validate — use safeParse so we never crash the UI
  const strictResult = OffGridSystemSchema.safeParse(defaulted);
  if (strictResult.success) {
    // Re-attach any extra snake_case runtime fields that Supabase provides
    return Object.assign(strictResult.data, extraFields);
  }

  // Step 4: if strict still fails, log and return minimal valid system
  console.error("[normalizeAndValidateSystem] Strict validation failed:", strictResult.error.flatten());
  const minimal = {
    ...defaulted,
    solarArrays: [],
    existingComponents: { battery: null, inverter: null, panels: null, mppt: null, dcdc: null },
    locationProfileIds: [],
    activeLocationProfileId: null,
  };
  return Object.assign(OffGridSystemSchema.parse(minimal), extraFields);
}

/**
 * Deep-normalize existingComponents so every sub-object has all required keys
 * with null / safe fallbacks. Prevents Zod rejections on old stored data.
 */
function normalizeExistingComponents(raw: unknown): Record<string, unknown> {
  const base = { battery: null, inverter: null, panels: null, mppt: null, dcdc: null };
  if (!raw || typeof raw !== "object") return base;
  const src = raw as Record<string, unknown>;

  const validChemistry = (val: unknown): string => {
    if (val === "lifepo4" || val === "agm" || val === "lead-acid" || val === "gel") return val as string;
    return "lifepo4";
  };

  const validInverterType = (val: unknown): string => {
    if (val === "pure-sine" || val === "modified-sine" || val === "inverter-charger" || val === "all-in-one") return val as string;
    return "pure-sine";
  };

  return {
    battery: src.battery && typeof src.battery === "object"
      ? {
          brand: (src.battery as Record<string, unknown>).brand ?? "",
          model: (src.battery as Record<string, unknown>).model ?? "",
          ah: (src.battery as Record<string, unknown>).ah ?? 0,
          qty: (src.battery as Record<string, unknown>).qty ?? 1,
          chemistry: validChemistry((src.battery as Record<string, unknown>).chemistry),
          voltageV: (src.battery as Record<string, unknown>).voltageV ?? 12,
          meta: (src.battery as Record<string, unknown>).meta ?? undefined,
        }
      : null,
    inverter: src.inverter && typeof src.inverter === "object"
      ? {
          brand: (src.inverter as Record<string, unknown>).brand ?? "",
          model: (src.inverter as Record<string, unknown>).model ?? "",
          watts: (src.inverter as Record<string, unknown>).watts ?? 0,
          type: validInverterType((src.inverter as Record<string, unknown>).type),
          meta: (src.inverter as Record<string, unknown>).meta ?? undefined,
        }
      : null,
    panels: src.panels && typeof src.panels === "object"
      ? {
          brand: (src.panels as Record<string, unknown>).brand ?? "",
          model: (src.panels as Record<string, unknown>).model ?? "",
          watts: (src.panels as Record<string, unknown>).watts ?? 0,
          qty: (src.panels as Record<string, unknown>).qty ?? 1,
          voc: (src.panels as Record<string, unknown>).voc ?? null,
          vmp: (src.panels as Record<string, unknown>).vmp ?? null,
          isc: (src.panels as Record<string, unknown>).isc ?? null,
          imp: (src.panels as Record<string, unknown>).imp ?? null,
          cellType: (src.panels as Record<string, unknown>).cellType ?? null,
          wiring: (src.panels as Record<string, unknown>).wiring ?? null,
          panelsInSeries: (src.panels as Record<string, unknown>).panelsInSeries ?? null,
          stringsInParallel: (src.panels as Record<string, unknown>).stringsInParallel ?? null,
          tilt: (src.panels as Record<string, unknown>).tilt ?? null,
          orientation: (src.panels as Record<string, unknown>).orientation ?? null,
          meta: (src.panels as Record<string, unknown>).meta ?? undefined,
        }
      : null,
    mppt: src.mppt && typeof src.mppt === "object"
      ? {
          brand: (src.mppt as Record<string, unknown>).brand ?? "",
          model: (src.mppt as Record<string, unknown>).model ?? "",
          maxChargeA: (src.mppt as Record<string, unknown>).maxChargeA ?? 0,
          maxPvV: (src.mppt as Record<string, unknown>).maxPvV ?? null,
          meta: (src.mppt as Record<string, unknown>).meta ?? undefined,
        }
      : null,
    dcdc: src.dcdc && typeof src.dcdc === "object"
      ? {
          brand: (src.dcdc as Record<string, unknown>).brand ?? "",
          model: (src.dcdc as Record<string, unknown>).model ?? "",
          outputA: (src.dcdc as Record<string, unknown>).outputA ?? 0,
          meta: (src.dcdc as Record<string, unknown>).meta ?? undefined,
        }
      : null,
  };
}

/**
 * Validate existingComponents alone — useful for runtime guards
 * in child components before doing deep property access.
 */
export function validateExistingComponents(input: unknown):
  { success: true; data: z.infer<typeof ExistingComponentsSchema> } |
  { success: false; error: z.ZodError } {
  return ExistingComponentsSchema.safeParse(input);
}

// ── Re-export BuildCategory and BuildMode types used by rig-hub ──────────
export type BuildCategory = {
  id: string;
  label: string;
  icon: string;
  color: string;
  description: string;
  devices: BuildDevice[];
  sizingComplete: boolean;
  warnings: string[];
};

export type BuildDevice = {
  id: string;
  type: string;
  brand: string;
  model: string;
  qty: number;
  provides: string[];
  primaryCategory: string;
  specs: Record<string, unknown>;
  status: "active" | "bypassed" | "pending_repair" | "decommissioned";
};

export type BuildMode = "planning" | "assessment";