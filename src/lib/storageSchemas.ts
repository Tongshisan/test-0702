import { z } from "zod";

// Safe JSON parse helper
export const safeJsonParse = <T>(raw: string | null, schema: z.ZodType<T>, defaultValue: T): T => {
  if (!raw) return defaultValue;
  try {
    const parsed = JSON.parse(raw);
    const result = schema.safeParse(parsed);
    return result.success ? result.data : defaultValue;
  } catch {
    return defaultValue;
  }
};

// ── String arrays ────────────────────────────────────────────────────────────
export const StringArraySchema = z.array(z.string());

// ── String sets (stored as arrays in JSON) ───────────────────────────────────
export const StringSetSchema = z.array(z.string()).transform((arr) => new Set(arr));

// ── String-to-string records ─────────────────────────────────────────────────
export const StringRecordSchema = z.record(z.string(), z.string());

// ── String-to-any records ────────────────────────────────────────────────────
export const AnyRecordSchema = z.record(z.string(), z.unknown());

// ── Simple primitives ────────────────────────────────────────────────────────
export const NumberSchema = z.number();
export const BooleanSchema = z.boolean();

// ── Dismissed IDs (string array) ───────────────────────────────────────────────
export const DismissedIdsSchema = z.array(z.string()).default([]);

// ── Build photo slots ───────────────────────────────────────────────────────────
export const PhotoSlotsSchema = z.array(z.string()).default([]);

// ── Photo URL map ──────────────────────────────────────────────────────────────
export const PhotoUrlMapSchema = z.record(z.string(), z.string()).default({});

// ── Region Info ────────────────────────────────────────────────────────────────
export const RegionInfoSchema = z.object({
  regionCode: z.string(),
  countryCode: z.string(),
  currency: z.string(),
  currencySymbol: z.string(),
  detected: z.boolean(),
  subRegion: z.string().optional(),
  subRegionCode: z.string().optional(),
}).passthrough();

// ── Locale Theme Result ──────────────────────────────────────────────────────
export const LocaleThemeResultSchema = z.object({
  paletteId: z.string(),
  themeId: z.string(),
  regionLabel: z.string(),
  regionCode: z.string(),
  source: z.enum(["user-override", "setup-location", "auto-detect"]),
}).passthrough();

// ── Sub-region override ─────────────────────────────────────────────────────────
export const SubRegionOverrideSchema = z.object({
  countryCode: z.string(),
  subRegionCode: z.string(),
  subRegionLabel: z.string(),
}).passthrough();

// ── Guest build cache ──────────────────────────────────────────────────────────
export const GuestBuildCacheSchema = z.object({
  buildId: z.string(),
  buildName: z.string(),
}).passthrough();

// ── Guest edits ────────────────────────────────────────────────────────────────
export const GuestBuildLoadSchema = z.object({
  id: z.string(),
  label: z.string(),
  watts: z.number(),
  hoursPerDay: z.number(),
  qty: z.number(),
  enabled: z.boolean(),
  peakWatts: z.number().optional(),
}).passthrough();

export const GuestEditsSchema = z.object({
  dcLoads: z.array(GuestBuildLoadSchema).default([]),
  acLoads: z.array(GuestBuildLoadSchema).default([]),
  locationName: z.string(),
  lastStage: z.string(),
}).passthrough();

export const GuestEditsMapSchema = z.record(z.string(), GuestEditsSchema).default({});

// ── GTD Item (localStorage simplified shape) ───────────────────────────────────
export const GTDItemLocalSchema = z.object({
  id: z.string(),
  text: z.string(),
  type: z.string().optional(),
  capture_type: z.string().optional(),
  processed: z.boolean().optional().default(false),
  dest: z.string().optional(),
  status: z.string().optional(),
  system_id: z.string().optional(),
  deferUntil: z.string().optional(),
  context: z.string().optional(),
  projectId: z.string().optional(),
  created_at: z.string(),
}).passthrough();

export const GTDInboxLocalSchema = z.array(GTDItemLocalSchema).default([]);

// ── Next actions ───────────────────────────────────────────────────────────────
export const NextActionsSchema = z.record(z.string(), z.string()).default({});

// ── Skill Profile ───────────────────────────────────────────────────────────────
export const SkillLevelSchema = z.enum(["beginner", "intermediate", "advanced", "expert"]);
export const LifeStageSchema = z.enum(["planning", "building", "living", "troubleshooting"]);
export const ContentDepthSchema = z.enum(["beginner", "standard", "advanced", "expert"]);

export const SkillProfileSchema = z.object({
  skillLevel: SkillLevelSchema.default("beginner"),
  lifeStage: LifeStageSchema.default("planning"),
  defaultDepth: ContentDepthSchema.default("standard"),
  weakTopics: z.array(z.string()).default([]),
  strongTopics: z.array(z.string()).default([]),
  assessmentCompleted: z.boolean().default(false),
  simplifyClicks: z.number().default(0),
  deeperClicks: z.number().default(0),
}).passthrough();

// ── Unit Preferences ────────────────────────────────────────────────────────────
export const UnitPreferencesSchema = z.object({
  temperature: z.enum(["celsius", "fahrenheit", "auto"]).default("auto"),
  distance: z.enum(["metric", "imperial", "auto"]).default("auto"),
}).passthrough();

// ── Streak Data ─────────────────────────────────────────────────────────────────
export const StreakDataSchema = z.object({
  currentStreak: z.number().default(0),
  longestStreak: z.number().default(0),
  lastCheckIn: z.string().nullable().default(null),
  weekendModeUntil: z.string().nullable().default(null),
  recoveryAvailableUntil: z.string().nullable().default(null),
  totalCheckIns: z.number().default(0),
}).passthrough();

// ── Read history ───────────────────────────────────────────────────────────────
export const ReadHistoryEntrySchema = z.object({
  page: z.string(),
  pageLabel: z.string(),
  sectionId: z.string(),
  sectionLabel: z.string(),
  timestamp: z.number(),
}).passthrough();

export const ReadHistoryArraySchema = z.array(ReadHistoryEntrySchema).default([]);

// ── Last section ───────────────────────────────────────────────────────────────
export const LastSectionSchema = z.object({
  page: z.string(),
  pageLabel: z.string(),
  sectionId: z.string(),
  sectionLabel: z.string(),
  timestamp: z.number(),
}).passthrough();

// ── Recent Tool ───────────────────────────────────────────────────────────────
export const RecentToolSchema = z.object({
  path: z.string(),
  label: z.string(),
  icon: z.string(),
  visitedAt: z.number(),
}).passthrough();

export const RecentToolsArraySchema = z.array(RecentToolSchema).default([]);

// ── Location detection arrival cache ─────────────────────────────────────────
export const ArrivalCacheSchema = z.object({
  date: z.string(),
  lat: z.number(),
  lon: z.number(),
  welcomed: z.boolean(),
}).passthrough();

// ── Reverse geocode cache ───────────────────────────────────────────────────────
export const RgcCacheSchema = z.object({
  place: z.string(),
  ts: z.number(),
}).passthrough();

// ── Monitoring cache ───────────────────────────────────────────────────────────
export const MonitoringCacheSchema = z.object({
  data: z.object({
    liveReadingContext: z.string(),
    socHistoryContext: z.string(),
  }).passthrough(),
  fetchedAt: z.number(),
}).passthrough();

// ── Wizard analytics ───────────────────────────────────────────────────────────
export const AnalyticsEventSchema = z.object({
  type: z.string(),
  step: z.string().optional(),
  value: z.union([z.string(), z.number(), z.boolean()]).optional(),
  timestamp: z.number(),
  sessionId: z.string(),
}).passthrough();

export const AnalyticsStateSchema = z.object({
  events: z.array(AnalyticsEventSchema).default([]),
  startedAt: z.number(),
}).passthrough();

// ── Wizard state ─────────────────────────────────────────────────────────────
export const WizardStateSchema = z.object({
  step: z.string(),
  mode: z.string().nullable().default(null),
  selectedType: z.string().nullable().default(null),
  selectedRegionId: z.string().nullable().default(null),
  selectedSeasons: z.array(z.string()).default([]),
  selectedLoads: z.array(z.string()).default([]),
  rigName: z.string().default(""),
  timestamp: z.number(),
}).passthrough();

// ── Onboarding data ────────────────────────────────────────────────────────────
export const OnboardingDataSchema = z.object({
  setupType: z.string().nullable().optional(),
}).passthrough();

// ── Active setup cache ─────────────────────────────────────────────────────────
export const ActiveSetupSchema = z.object({
  lat: z.number().nullable().optional(),
  lon: z.number().nullable().optional(),
}).passthrough();

// ── Tool history entry ────────────────────────────────────────────────────────
export const ToolHistoryEntrySchema = z.object({
  id: z.string(),
  toolKey: z.string(),
  timestamp: z.number(),
  label: z.string(),
  inputs: z.record(z.string(), z.unknown()).default({}),
  outputs: z.record(z.string(), z.unknown()).default({}),
}).passthrough();

export const ToolHistoryArraySchema = z.array(ToolHistoryEntrySchema).default([]);

// ── Briefing cache ────────────────────────────────────────────────────────────
export const BriefingItemSchema = z.object({
  id: z.string(),
  type: z.enum(["alert", "suggestion", "info", "task", "weather"]),
  icon: z.string(),
  title: z.string(),
  message: z.string(),
  priority: z.number(),
  link: z.string().optional(),
  linkLabel: z.string().optional(),
  dismissible: z.boolean(),
}).passthrough();

export const BriefingCacheSchema = z.object({
  items: z.array(BriefingItemSchema).default([]),
  lastUpdated: z.string(),
}).passthrough();

// ── Saved region cache ────────────────────────────────────────────────────────
export const SavedRegionCacheSchema = z.object({
  regionCode: z.string().optional(),
  countryCode: z.string().optional(),
  currency: z.string().optional(),
  currencySymbol: z.string().optional(),
  detected: z.boolean().optional(),
}).passthrough();

// ── Page context ────────────────────────────────────────────────────────────────
export const PageContextSchema = z.object({
  page: z.string(),
  data: z.record(z.string(), z.unknown()).default({}),
}).passthrough();

// ── Page visit log (lost user detection) ──────────────────────────────────────
export const PageVisitLogSchema = z.array(
  z.object({ page: z.string(), ts: z.number() }).passthrough()
).default([]);

// ── System row (for localStorage reads) ────────────────────────────────────────
export const SystemRowSchema = z.object({
  id: z.string(),
  createdAt: z.string().optional(),
  type: z.string().optional(),
  name: z.string().optional(),
  existingComponents: z.object({
    battery: z.object({
      ah: z.number(),
      qty: z.number(),
      chemistry: z.string().optional(),
      meta: z.record(z.string(), z.unknown()).optional(),
    }).passthrough().nullable().optional(),
    panels: z.object({
      watts: z.number(),
      qty: z.number(),
      voc: z.number().optional(),
      vmp: z.number().optional(),
      meta: z.record(z.string(), z.unknown()).optional(),
    }).passthrough().nullable().optional(),
    mppt: z.object({
      maxChargeA: z.number(),
      meta: z.record(z.string(), z.unknown()).optional(),
    }).passthrough().nullable().optional(),
    inverter: z.object({
      watts: z.number(),
      meta: z.record(z.string(), z.unknown()).optional(),
    }).passthrough().nullable().optional(),
    dcdc: z.object({
      outputA: z.number(),
      meta: z.record(z.string(), z.unknown()).optional(),
    }).passthrough().nullable().optional(),
  }).passthrough().optional(),
}).passthrough();

export const SystemsArraySchema = z.array(SystemRowSchema).default([]);

// ── Maintenance v2 data ────────────────────────────────────────────────────────
export const MaintenanceV2Schema = z.object({
  currentKm: z.number().optional(),
  serviceItems: z.array(z.object({
    next_due_km: z.number().optional(),
    next_due_date: z.string().optional(),
    last_done_km: z.number().optional(),
    last_done_date: z.string().optional(),
    interval_km: z.number().optional(),
    interval_months: z.number().optional(),
  }).passthrough()).default([]),
  warrantyItems: z.array(z.object({
    expiry_date: z.string(),
  }).passthrough()).default([]),
  adminItems: z.array(z.object({
    renewal_date: z.string().optional(),
  }).passthrough()).default([]),
}).passthrough();

// ── Smart default loads ───────────────────────────────────────────────────────
export const SmartDefaultLoadSchema = z.object({
  name: z.string(),
  watts: z.number(),
  hoursPerDay: z.number(),
  qty: z.number(),
  category: z.string(),
  isDc: z.boolean(),
}).passthrough();

export const SmartDefaultLoadsArraySchema = z.array(SmartDefaultLoadSchema).default([]);

// ── Saved load profiles v2 ──────────────────────────────────────────────────
export const SavedLoadProfileV2Schema = z.object({
  id: z.string(),
  setupId: z.string().optional(),
  name: z.string(),
  dcLoads: z.array(z.record(z.string(), z.unknown())).default([]),
  acLoads: z.array(z.record(z.string(), z.unknown())).default([]),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
}).passthrough();

export const LoadProfilesV2ArraySchema = z.array(SavedLoadProfileV2Schema).default([]);