import { type SeasonKey } from "@/lib/seasonDetect";

// ── Time segment (precise start/end, replaces coarse timeSlot) ────────────────

/** A time span on the 24h clock. endHour < startHour means it wraps midnight. */
export interface TimeSegment {
  startHour: number;
  endHour: number;
}

// ── Legacy time-of-day slots (kept for PowerChart display + backwards compat) ─

/**
 * Sub-slots within a time period allow staggering high-draw loads.
 * "all-day" = runs continuously, contributes to every slot for peak coincidence.
 *
 * NOTE: The primary scheduling model is now TimeSegment[] (drag-to-move on a 24h
 * timeline). These slots are used for chart bucketing and for deriving default
 * segment positions when no segments have been set yet.
 */
export type TimeSlot =
  | "early-morning"   // 6–8am
  | "morning"         // 8–10am
  | "midday"          // 10am–2pm
  | "afternoon"       // 2–5pm
  | "evening"         // 5–9pm
  | "night"           // 9pm–6am
  | "all-day";        // 24h continuous

export const TIME_SLOTS: { id: TimeSlot; label: string; icon: string; hours: string; windowStart: number; windowEnd: number }[] = [
  { id: "early-morning", label: "Early morning", icon: "ri-sun-foggy-line",  hours: "6–8am",     windowStart: 6,  windowEnd: 8  },
  { id: "morning",       label: "Morning",       icon: "ri-sun-line",         hours: "8–10am",    windowStart: 8,  windowEnd: 10 },
  { id: "midday",        label: "Midday",        icon: "ri-sun-fill",         hours: "10am–2pm",  windowStart: 10, windowEnd: 14 },
  { id: "afternoon",     label: "Afternoon",     icon: "ri-contrast-2-line", hours: "2–5pm",     windowStart: 14, windowEnd: 17 },
  { id: "evening",       label: "Evening",       icon: "ri-moon-line",        hours: "5–9pm",     windowStart: 17, windowEnd: 21 },
  { id: "night",         label: "Night",         icon: "ri-moon-fill",        hours: "9pm–6am",   windowStart: 21, windowEnd: 6  },
  { id: "all-day",       label: "All day",       icon: "ri-timer-flash-line", hours: "24h",       windowStart: 0,  windowEnd: 24 },
];

/** Map old 4-slot names to new 7-slot names for backwards compat */
export const LEGACY_SLOT_MAP: Record<string, TimeSlot> = {
  morning: "morning",
  midday:  "midday",
  evening: "evening",
  night:   "night",
};

// ── Theme color role mapping (replaces hardcoded hex) ────────────────────────

export type ThemeColorRole = "primary" | "accent" | "secondary";
export type ThemeColorScale = 50 | 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900 | 950;

export interface CategoryThemeColor {
  role: ThemeColorRole;
  /** Base scale used for text/icons. Backgrounds use `role-${scale}/10`. */
  scale: ThemeColorScale;
}

// ── Dual power mode (e.g. AC vs DC) ─────────────────────────────────────────

export interface LoadMode {
  id: string;
  label: string;
  isAc: boolean;
  watts: number;
  /** Optional: different duration default per mode */
  hoursPerDay?: number;
}

// ── Load instance ────────────────────────────────────────────────────────────

/** A single load item in the planner */
export interface LoadInstance {
  id: string;
  presetId: string;
  label: string;
  icon: string;
  watts: number;
  hoursPerDay: number;
  dutyCycle: number;        // 0–1, default 1
  isAc: boolean;
  qty: number;
  category: string;
  enabled: boolean;
  /** Which seasons this load is active in. Empty array = year-round */
  activeSeasons: SeasonKey[];
  /** When this load runs — used for peak coincidence. Empty = all-day continuous. */
  segments: TimeSegment[];
  /** Legacy: derived from the first segment's window. Kept for bridge compat. */
  timeSlot: TimeSlot;
  notes?: string;
  /** True if this load came from Supabase DB rather than the TypeScript catalog */
  fromDb?: boolean;
  /** Available power modes (e.g. AC vs DC). When present, user can switch. */
  modes?: LoadMode[];
  /** Which mode is currently active (matches a mode.id). */
  activeModeId?: string;
  /** Standby/phantom power draw in watts when appliance is "off" but still connected (AC loads only) */
  standbyWatts?: number;
}

// ── Energy result ────────────────────────────────────────────────────────────

export interface SeasonalEnergy {
  season: SeasonKey;
  dailyWh: number;
  loadCount: number;
}

export interface PeakCoincidenceResult {
  /** Maximum simultaneous wattage across all time slots */
  peakW: number;
  /** Which time slot has the highest load */
  peakSlot: TimeSlot | null;
  /** Breakdown by time slot (computed from segment overlap within each window) */
  bySlot: Record<TimeSlot, { loadCount: number; coincidentW: number; names: string[] }>;
}

export interface EnergyCalcResult {
  worstCaseDailyWh: number;
  worstCaseSeason: SeasonKey | null;
  peakW: number;
  peakCoincidence: PeakCoincidenceResult;
  allSeasons: SeasonalEnergy[];
  roughBatteryAh: number;
  roughSolarW: number;
}

// ── Component props ──────────────────────────────────────────────────────────

export interface LoadPlannerRigProps {
  systemType: string;
  selectedSeasons: SeasonKey[];
  voltage: number;
  sunHours?: number;
  autonomyDays?: number;
  loads: LoadInstance[];
  onLoadsChange: (loads: LoadInstance[]) => void;
  inverterWatts?: number;
  defaultSeason?: SeasonKey;
  /** Parasitic/system overhead Wh/day (inverter idle, MPPT, BMS, monitoring) — added to energy totals for parity with Overview tab */
  parasiticWh?: number;
  /** When true, the internal h2 heading is hidden (parent renders its own heading above) */
  hideHeader?: boolean;
  /** Called when the real concurrent peak changes — for inverter/battery sizing */
  onPeakChange?: (peakW: number) => void;
  /** When provided, replaces the inline catalog toggle with a simple button that calls this */
  onAddLoad?: () => void;
  /** AC-only concurrent peak from Power Planner — for displaying AC peak in daily energy summary */
  acConcurrentPeakW?: number;
  /** Sum of all enabled AC loads regardless of scheduling — worst-case unscheduled peak */
  acUnscheduledPeakW?: number;
  /** Total concurrent peak (all loads, DC + AC with overhead) from rigCalc.peakW — overrides internal calculation for the Total cell */
  totalConcurrentPeakW?: number;
}

// ── Catalog entry ────────────────────────────────────────────────────────────

export interface LoadCatalogEntry {
  id: string;
  label: string;
  icon: string;
  category: string;
  isAc: boolean;
  watts: number;
  defaultHoursPerDay: number;
  dutyCycle: number;
  rigTypes: string[];
  naturalSeasons: SeasonKey[];
  /** Which time slot this load typically runs in */
  defaultTimeSlot: TimeSlot;
  tip: string;
  priority: number;
  /** True if sourced from DB, not TypeScript catalog */
  fromDb?: boolean;
  /** Available power modes (e.g. AC vs DC). When present, user can choose between them. */
  modes?: LoadMode[];
  /** Standby/phantom power draw in watts when appliance is "off" but still connected (AC loads only) */
  standbyWatts?: number;
}