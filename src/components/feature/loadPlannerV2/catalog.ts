import { type LoadCatalogEntry, type LoadInstance, type CategoryThemeColor, type TimeSegment, type TimeSlot, TIME_SLOTS, type LoadMode } from "./types";

/**
 * Unified load catalog — single source of truth for load templates.
 * Replaces DC_LOAD_PRESETS + AC_LOAD_PRESETS + QUICK_LOADS_BY_TYPE.
 */
export const LOAD_CATALOG: LoadCatalogEntry[] = [
  // ── Refrigeration ──────────────────────────────────────────────────────────
  { id: "fridge", label: "12V Compressor Fridge", icon: "ri-fridge-line", category: "Refrigeration", isAc: false, watts: 55, defaultHoursPerDay: 24, dutyCycle: 0.38, rigTypes: ["van","rv","caravan","truck","camper_trailer","rooftop_tent","marine","skoolie"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "Compressor runs ~38% of the time. Stays on 24h but cycles.", priority: 100 },
  { id: "freezer", label: "12V Compressor Freezer", icon: "ri-temp-cold-line", category: "Refrigeration", isAc: false, watts: 65, defaultHoursPerDay: 24, dutyCycle: 0.42, rigTypes: ["rv","caravan","marine"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "Runs colder so duty cycle is higher.", priority: 60 },
  { id: "cfx525", label: "Dometic CFX3 55 (Dual Zone)", icon: "ri-fridge-line", category: "Refrigeration", isAc: false, watts: 55, defaultHoursPerDay: 24, dutyCycle: 0.38, rigTypes: ["van","rv","caravan","truck","camper_trailer","rooftop_tent","marine","skoolie"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "Dual-zone compressor fridge. 12/24V DC direct or 100-240V AC via adapter.", priority: 95, modes: [
    { id: "dc", label: "12V DC", isAc: false, watts: 55 },
    { id: "ac", label: "240V AC", isAc: true, watts: 65 },
  ]},

  // ── Lighting ──────────────────────────────────────────────────────────────
  { id: "lights", label: "LED Interior Lights", icon: "ri-lightbulb-line", category: "Lighting", isAc: false, watts: 18, defaultHoursPerDay: 5, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","camper_trailer","rooftop_tent","marine","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "evening", tip: "5h avg — runs longer in winter, shorter in summer.", priority: 100 },
  { id: "work-light", label: "LED Work/Camp Lights", icon: "ri-flashlight-line", category: "Lighting", isAc: false, watts: 50, defaultHoursPerDay: 3, dutyCycle: 1, rigTypes: ["truck","van","rv","skoolie"], naturalSeasons: [], defaultTimeSlot: "evening", tip: "Flood lights for camp setup or work site.", priority: 50 },

  // ── Ventilation ────────────────────────────────────────────────────────────
  { id: "fan", label: "Roof Vent Fan", icon: "ri-temp-hot-line", category: "Ventilation", isAc: false, watts: 25, defaultHoursPerDay: 7, dutyCycle: 1, rigTypes: ["van","rv","caravan","skoolie"], naturalSeasons: ["summer","spring","autumn"], defaultTimeSlot: "all-day", tip: "Summer: 10–12h. Winter: 1h condensation purge. 7h is the year-round avg.", priority: 90 },
  { id: "desk-fan", label: "12V Desk Fan", icon: "ri-temp-hot-line", category: "Ventilation", isAc: false, watts: 18, defaultHoursPerDay: 5, dutyCycle: 1, rigTypes: ["truck","camper_trailer","rooftop_tent","marine"], naturalSeasons: ["summer","spring"], defaultTimeSlot: "night", tip: "Small portable fan for sleeping comfort.", priority: 60 },

  // ── Heating ───────────────────────────────────────────────────────────────
  { id: "heater", label: "Diesel/Gas Heater", icon: "ri-fire-line", category: "Heating", isAc: false, watts: 30, defaultHoursPerDay: 8, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","camper_trailer","skoolie"], naturalSeasons: ["winter","autumn"], defaultTimeSlot: "night", tip: "~30W fan draw only. Heat comes from diesel/LPG — not your battery.", priority: 80 },
  { id: "truma-water", label: "Truma Ultra Rapid Water Heater", icon: "ri-drop-line", category: "Water Heating", isAc: false, watts: 110, defaultHoursPerDay: 0.125, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","skoolie"], naturalSeasons: [], defaultTimeSlot: "morning", tip: "Dual-voltage hot water. 12V DC control board (110W), 240V AC heating element (1415W). Heats 14L in ~40 min electric.", priority: 85, modes: [
    { id: "dc", label: "12V DC", isAc: false, watts: 110 },
    { id: "ac", label: "240V AC", isAc: true, watts: 1415 },
  ]},

  // ── Water ─────────────────────────────────────────────────────────────────
  { id: "pump", label: "Water Pump", icon: "ri-drop-line", category: "Plumbing", isAc: false, watts: 40, defaultHoursPerDay: 0.2, dutyCycle: 0.8, rigTypes: ["van","rv","caravan","marine","skoolie"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "~12 min total daily. Runs on demand, not continuously.", priority: 80 },
  { id: "bilge-pump", label: "Bilge Pump", icon: "ri-water-flash-line", category: "Plumbing", isAc: false, watts: 60, defaultHoursPerDay: 0.1, dutyCycle: 0.3, rigTypes: ["marine"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "Auto bilge pump. Very low average draw.", priority: 90 },

  // ── Electronics ───────────────────────────────────────────────────────────
  { id: "phone", label: "Phone / USB Charging", icon: "ri-smartphone-line", category: "Electronics", isAc: false, watts: 12, defaultHoursPerDay: 3, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","camper_trailer","rooftop_tent","marine","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "morning", tip: "Modern phones fast-charge. 3h covers multiple devices.", priority: 95 },
  { id: "router", label: "Mobile Router / Hotspot", icon: "ri-wifi-line", category: "Electronics", isAc: false, watts: 15, defaultHoursPerDay: 12, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "4G/5G router. Not running 24/7 for most.", priority: 80 },
  { id: "starlink", label: "Starlink Satellite Internet", icon: "ri-signal-tower-line", category: "Electronics", isAc: false, watts: 50, defaultHoursPerDay: 24, dutyCycle: 0.75, rigTypes: ["van","rv","caravan","truck","cabin","marine","skoolie"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "Starlink draws ~50W average, peaks to ~100W during dish movement/heating. 24h for always-on remote work.", priority: 85 },
  { id: "uhf", label: "UHF / CB Radio", icon: "ri-radio-line", category: "Electronics", isAc: false, watts: 20, defaultHoursPerDay: 6, dutyCycle: 0.15, rigTypes: ["truck","camper_trailer","van"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "Mostly receive (~3W). Transmit ~20W. 15% TX duty cycle.", priority: 75 },
  { id: "gps-nav", label: "GPS / Navigation", icon: "ri-compass-3-line", category: "Electronics", isAc: false, watts: 10, defaultHoursPerDay: 6, dutyCycle: 1, rigTypes: ["truck","van","rv","marine"], naturalSeasons: [], defaultTimeSlot: "midday", tip: "Dedicated GPS or tablet nav while driving.", priority: 70 },
  { id: "camera-security", label: "Security Camera", icon: "ri-camera-line", category: "Electronics", isAc: false, watts: 8, defaultHoursPerDay: 24, dutyCycle: 1, rigTypes: ["cabin","van","rv"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "IP camera with night vision. Runs 24/7.", priority: 50 },

  // ── Marine Navigation ──────────────────────────────────────────────────────
  { id: "nav-electronics", label: "Chartplotter / MFD", icon: "ri-compass-3-line", category: "Navigation", isAc: false, watts: 80, defaultHoursPerDay: 8, dutyCycle: 1, rigTypes: ["marine"], naturalSeasons: [], defaultTimeSlot: "midday", tip: "GPS + chart display + AIS combined. 8h underway.", priority: 95 },
  { id: "vhf-radio", label: "VHF Radio", icon: "ri-radio-line", category: "Navigation", isAc: false, watts: 25, defaultHoursPerDay: 24, dutyCycle: 0.1, rigTypes: ["marine"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "Receive ~3W. Transmit ~25W. Mostly standby.", priority: 95 },
  { id: "autopilot", label: "Autopilot", icon: "ri-steering-2-line", category: "Navigation", isAc: false, watts: 50, defaultHoursPerDay: 10, dutyCycle: 0.4, rigTypes: ["marine"], naturalSeasons: [], defaultTimeSlot: "midday", tip: "Average draw ~20W. Peaks in rough seas.", priority: 80 },

  // ── Entertainment ─────────────────────────────────────────────────────────
  { id: "tv-12v", label: "12V TV / Monitor", icon: "ri-tv-line", category: "Entertainment", isAc: false, watts: 30, defaultHoursPerDay: 3, dutyCycle: 1, rigTypes: ["van","rv","caravan","marine"], naturalSeasons: [], defaultTimeSlot: "evening", tip: "Direct 12V — no inverter overhead.", priority: 65 },
  { id: "speaker", label: "Bluetooth Speaker", icon: "ri-music-line", category: "Entertainment", isAc: false, watts: 10, defaultHoursPerDay: 4, dutyCycle: 1, rigTypes: ["van","truck","camper_trailer","rooftop_tent","marine"], naturalSeasons: [], defaultTimeSlot: "evening", tip: "Camp tunes. Very low draw.", priority: 60 },

  // ── Battery Monitor ───────────────────────────────────────────────────────
  { id: "battery-monitor", label: "Battery Monitor / Display", icon: "ri-battery-2-charge-line", category: "Electronics", isAc: false, watts: 2, defaultHoursPerDay: 24, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","marine","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "Victron BMV or similar. Negligible draw.", priority: 90 },

  // ═══════════════════ AC LOADS ═══════════════════════════════════════════════

  // ── Laptop ────────────────────────────────────────────────────────────────
  { id: "laptop", label: "Laptop", icon: "ri-computer-line", category: "Electronics", isAc: true, watts: 55, defaultHoursPerDay: 4, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","camper_trailer","rooftop_tent","marine","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "midday", tip: "50–65W AC adapter. The most common van AC load.", priority: 90, standbyWatts: 1 },
  { id: "starlink-ac", label: "Starlink Satellite Internet (AC)", icon: "ri-signal-tower-line", category: "Electronics", isAc: true, watts: 65, defaultHoursPerDay: 24, dutyCycle: 0.75, rigTypes: ["van","rv","caravan","truck","cabin","marine","skoolie"], naturalSeasons: [], defaultTimeSlot: "all-day", tip: "Starlink via inverter. ~65W average, peaks to ~100W. 24h for always-on remote work.", priority: 85, standbyWatts: 2 },

  // ── Television ────────────────────────────────────────────────────────────
  { id: "tv-ac", label: "TV (AC)", icon: "ri-tv-line", category: "Entertainment", isAc: true, watts: 70, defaultHoursPerDay: 3, dutyCycle: 1, rigTypes: ["rv","caravan","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "evening", tip: "32\" LED TV. Evening entertainment — 3h typical.", priority: 65, standbyWatts: 5 },

  // ── Coffee ────────────────────────────────────────────────────────────────
  { id: "coffee", label: "Coffee Machine", icon: "ri-cup-line", category: "Cooking", isAc: true, watts: 1000, defaultHoursPerDay: 0.17, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "early-morning", tip: "Drip: 1000W × 10 min = 0.17h. Nespresso: 0.05h. Both need inverter.", priority: 85, standbyWatts: 2 },

  // ── Kettle ────────────────────────────────────────────────────────────────
  { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", category: "Cooking", isAc: true, watts: 1200, defaultHoursPerDay: 0.12, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "early-morning", tip: "1200W boils 1L in ~3.5 min. 2 boils/day = 7–9 min total.", priority: 80, standbyWatts: 1 },

  // ── Microwave ─────────────────────────────────────────────────────────────
  { id: "microwave", label: "Microwave", icon: "ri-restaurant-line", category: "Cooking", isAc: true, watts: 1300, defaultHoursPerDay: 0.08, dutyCycle: 1, rigTypes: ["rv","caravan","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "evening", tip: "900W output = 1300W battery draw. One reheat at 5 min.", priority: 75, standbyWatts: 3 },

  // ── Toaster ───────────────────────────────────────────────────────────────
  { id: "toaster", label: "Toaster", icon: "ri-restaurant-2-line", category: "Cooking", isAc: true, watts: 700, defaultHoursPerDay: 0.08, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","cabin"], naturalSeasons: [], defaultTimeSlot: "morning", tip: "700W × 5 min = one breakfast round.", priority: 70, standbyWatts: 1 },

  // ── Air Fryer ─────────────────────────────────────────────────────────────
  { id: "airfryer", label: "Air Fryer", icon: "ri-oil-line", category: "Cooking", isAc: true, watts: 1500, defaultHoursPerDay: 0.3, dutyCycle: 1, rigTypes: ["van","rv","caravan","truck","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "evening", tip: "1500W × 18 min = one meal. Needs 2000W+ inverter.", priority: 65, standbyWatts: 2 },

  // ── Induction ─────────────────────────────────────────────────────────────
  { id: "induction", label: "Induction Cooktop", icon: "ri-fire-line", category: "Cooking", isAc: true, watts: 1800, defaultHoursPerDay: 0.25, dutyCycle: 1, rigTypes: ["rv","caravan","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "evening", tip: "1800W × 15 min. Needs 2000W+ inverter.", priority: 60, standbyWatts: 2 },

  // ── Air Con ───────────────────────────────────────────────────────────────
  { id: "air-con", label: "Air Conditioner", icon: "ri-temp-cold-line", category: "Climate", isAc: true, watts: 1500, defaultHoursPerDay: 3, dutyCycle: 0.5, rigTypes: ["rv","caravan","cabin","skoolie"], naturalSeasons: ["summer"], defaultTimeSlot: "afternoon", tip: "Cycles 50%. 1500W peak, 750W avg. Needs large battery + solar.", priority: 55, standbyWatts: 3 },

  // ── Washing Machine ───────────────────────────────────────────────────────
  { id: "washing", label: "Washing Machine", icon: "ri-t-shirt-line", category: "Laundry", isAc: true, watts: 500, defaultHoursPerDay: 1, dutyCycle: 0.6, rigTypes: ["rv","caravan","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "midday", tip: "Small front-loader, cold wash. 1h cycle, 500W avg.", priority: 50, standbyWatts: 2 },

  // ── Power Tools ───────────────────────────────────────────────────────────
  { id: "angle-grinder", label: "Angle Grinder", icon: "ri-tools-line", category: "Tools", isAc: true, watts: 1200, defaultHoursPerDay: 0.5, dutyCycle: 0.4, rigTypes: ["truck","van","cabin"], naturalSeasons: [], defaultTimeSlot: "midday", tip: "1200W × 40% duty cycle on site.", priority: 50, standbyWatts: 0 },
  { id: "drill-ac", label: "Drill / Impact Driver", icon: "ri-tools-line", category: "Tools", isAc: true, watts: 800, defaultHoursPerDay: 1, dutyCycle: 0.3, rigTypes: ["truck","van","cabin"], naturalSeasons: [], defaultTimeSlot: "midday", tip: "Corded drill. Short bursts of use.", priority: 55, standbyWatts: 0 },

  // ── Watermaker ────────────────────────────────────────────────────────────
  { id: "watermaker", label: "Watermaker", icon: "ri-drop-line", category: "Plumbing", isAc: true, watts: 400, defaultHoursPerDay: 2, dutyCycle: 1, rigTypes: ["marine"], naturalSeasons: [], defaultTimeSlot: "midday", tip: "Runs 2h to fill tanks. Offshore: daily. Coastal: every few days.", priority: 70, standbyWatts: 1 },
  { id: "projector", label: "Projector", icon: "ri-projector-line", category: "Entertainment", isAc: true, watts: 150, defaultHoursPerDay: 2, dutyCycle: 1, rigTypes: ["van","rv","caravan","cabin","skoolie"], naturalSeasons: [], defaultTimeSlot: "evening", tip: "LED projector ~150W. Evening movies — 2h typical. Needs inverter.", priority: 55, standbyWatts: 3 },
];

// ── Category → Theme role mapping (replaces hardcoded hex) ──────────────────

export const CATEGORY_THEME: Record<string, CategoryThemeColor> = {
  "Refrigeration":  { role: "primary",   scale: 500 },
  "Lighting":       { role: "accent",    scale: 500 },
  "Ventilation":    { role: "secondary", scale: 500 },
  "Heating":        { role: "accent",    scale: 600 },
  "Water Heating":  { role: "accent",    scale: 500 },
  "Plumbing":       { role: "primary",   scale: 300 },
  "Electronics":    { role: "secondary", scale: 400 },
  "Navigation":     { role: "primary",   scale: 400 },
  "Entertainment":  { role: "accent",    scale: 400 },
  "Cooking":        { role: "accent",    scale: 500 },
  "Climate":        { role: "primary",   scale: 600 },
  "Laundry":        { role: "secondary", scale: 300 },
  "Tools":          { role: "secondary", scale: 600 },
};

/** Get theme role for a category — falls back to secondary */
export function getCategoryTheme(category: string): CategoryThemeColor {
  return CATEGORY_THEME[category] ?? { role: "secondary", scale: 500 };
}

/**
 * Returns a CSS color value using the theme variable.
 * Used for inline styles where Tailwind classes aren't enough.
 * e.g. style={{ color: getCategoryColor("Cooking") }} → "var(--color-accent)"
 */
export function getCategoryColor(category: string): string {
  const t = getCategoryTheme(category);
  // Map theme role+scale to an actual existing CSS variable
  const roleVarMap: Record<string, string> = {
    "primary": "var(--color-primary)",
    "accent": "var(--color-accent)",
    "secondary": "var(--color-secondary)",
  };
  return roleVarMap[t.role] ?? "var(--color-secondary)";
}

// ── Season → Theme role mapping ─────────────────────────────────────────────

export const SEASON_THEME: Record<string, { role: "accent" | "primary" | "secondary"; scale: number }> = {
  summer: { role: "accent",    scale: 500 },
  autumn: { role: "secondary", scale: 500 },
  winter: { role: "primary",   scale: 500 },
  spring: { role: "secondary", scale: 300 },
};

/** Returns the actual seasonal CSS variable (e.g. var(--color-season-summer))
 *  that is set at runtime by applyPalette(). This is the single source of truth
 *  for season colors across the app. */
export function getSeasonColor(season: string): string {
  const map: Record<string, string> = {
    summer: "var(--color-season-summer)",
    autumn: "var(--color-season-autumn)",
    winter: "var(--color-season-winter)",
    spring: "var(--color-season-spring)",
  };
  return map[season] ?? "var(--color-season-summer)";
}

// ── Derive Tailwind class helpers ────────────────────────────────────────────

/** e.g. getCategoryBgClass("Cooking") → "bg-accent-500/10" */
export function getCategoryBgClass(category: string): string {
  const t = getCategoryTheme(category);
  return `bg-${t.role}-${t.scale}/10`;
}

/** e.g. getCategoryTextClass("Cooking") → "text-accent-700" */
export function getCategoryTextClass(category: string): string {
  const t = getCategoryTheme(category);
  const textScale = Math.min(t.scale + 200, 900) as number;
  return `text-${t.role}-${textScale}`;
}

/** e.g. getCategoryBorderClass("Cooking") → "border-accent-300/60" */
export function getCategoryBorderClass(category: string): string {
  const t = getCategoryTheme(category);
  const borderScale = Math.max(t.scale - 200, 50) as number;
  return `border-${t.role}-${borderScale}/60`;
}

// ── Wattage-based warm-to-cool color helper ─────────────────────────────────

/** Map a load's wattage to a visually distinct warm-to-cool color.
 *  Higher wattage = warmer / more vivid (red → amber → gold)
 *  Lower wattage = cooler / more muted (teal → steel → slate)
 *
 *  Uses ABSOLUTE watt thresholds so colors stay meaningful regardless of
 *  which high-wattage load happens to be the plan maximum.
 *  The maxWatts param is kept for API compat but not used for thresholds.
 */
export function getWattageColor(watts: number, _maxWatts?: number): string {
  // Absolute watt thresholds — colour scale is fixed, not relative
  if (watts >= 1000) return "#c0392b"; // hot red    — air con, induction, air fryer (1kW+)
  if (watts >= 400)  return "#e67e22"; // amber      — coffee, kettle, microwave (400W+)
  if (watts >= 150)  return "#f39c12"; // gold       — fridge, heater, laptop (150W+)
  if (watts >= 60)   return "#27ae60"; // green      — TV, water pump, fan (60W+)
  if (watts >= 20)   return "#2980b9"; // steel blue — router, phone, lights (20W+)
  return "#7f8c8d";                    // slate      — battery monitor, UHF (<20W)
}

// ── Query helpers ────────────────────────────────────────────────────────────

export function getCatalogForRigType(rigType: string): LoadCatalogEntry[] {
  return LOAD_CATALOG.filter((e) => e.rigTypes.includes(rigType) || e.rigTypes.length === 0)
    .sort((a, b) => b.priority - a.priority);
}

export const DEFAULT_SELECTIONS_BY_TYPE: Record<string, string[]> = {
  van:            ["fridge","lights","phone","fan","pump","router","starlink","heater"],
  rv:             ["fridge","lights","phone","fan","pump","router","heater","battery-monitor"],
  caravan:        ["fridge","lights","phone","fan","pump","router","heater","battery-monitor"],
  truck:          ["fridge","lights","phone","uhf","gps-nav","battery-monitor"],
  camper_trailer: ["lights","phone","fridge","desk-fan"],
  rooftop_tent:   ["lights","phone","desk-fan"],
  cabin:          ["lights","phone","pump","router","camera-security","battery-monitor"],
  marine:         ["fridge","lights","phone","vhf-radio","nav-electronics","bilge-pump","battery-monitor"],
  skoolie:        ["fridge","lights","phone","fan","pump","router","heater","battery-monitor"],
};

export function getCatalogEntry(id: string): LoadCatalogEntry | undefined {
  return LOAD_CATALOG.find((e) => e.id === id);
}

// ── Slot → default segment helper ────────────────────────────────────────────

/** Convert a coarse time slot into a realistic TimeSegment for initial placement. */
function slotToDefaultSegment(slot: TimeSlot, hoursPerDay: number): TimeSegment[] {
  if (slot === "all-day") {
    // Truly continuous 24h loads (fridge, battery monitor) span the full day
    if (hoursPerDay >= 20) return [{ startHour: 0, endHour: 24 }];
    // Short on-demand loads get a sensible daytime default (not midnight)
    const start = 8;
    return [{ startHour: start, endHour: Math.min(start + hoursPerDay, 24) }];
  }
  const info = TIME_SLOTS.find((s) => s.id === slot);
  if (!info) return [{ startHour: 8, endHour: Math.min(8 + hoursPerDay, 24) }];
  // Place the load at the start of its window, capped by the window duration
  const start = info.windowStart;
  const windowDur = info.windowEnd > info.windowStart
    ? info.windowEnd - info.windowStart
    : (24 - info.windowStart) + info.windowEnd;
  const dur = Math.min(hoursPerDay, Math.max(windowDur, 0.25));
  return [{ startHour: start, endHour: Math.min(start + dur, 24) }];
}

export function instanceFromCatalog(entry: LoadCatalogEntry, overrides?: Partial<{ watts: number; hoursPerDay: number; notes: string }>): LoadInstance {
  const hours = overrides?.hoursPerDay ?? entry.defaultHoursPerDay;
  const segments = slotToDefaultSegment(entry.defaultTimeSlot, hours);

  // If the entry has dual modes, default to the first mode
  const activeMode = entry.modes?.[0];
  const baseWatts = activeMode?.watts ?? entry.watts;
  const baseIsAc = activeMode?.isAc ?? entry.isAc;

  return {
    id: `${entry.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    presetId: entry.id,
    label: entry.label,
    icon: entry.icon,
    watts: overrides?.watts ?? baseWatts,
    hoursPerDay: hours,
    dutyCycle: entry.dutyCycle,
    isAc: baseIsAc,
    qty: 1,
    category: entry.category,
    enabled: true,
    activeSeasons: entry.naturalSeasons,
    segments,
    timeSlot: entry.defaultTimeSlot,
    notes: overrides?.notes,
    modes: entry.modes,
    activeModeId: activeMode?.id,
    standbyWatts: entry.standbyWatts,
  };
}