import { type SeasonKey } from "@/lib/seasonDetect";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import {
  type TimeOverride,
  type TimeSegment,
  type LoadEdit,
  type LoadVariant,
  type TimelineDefault,
  type TimelineBar,
  type LoadProfileTemplate,
} from "./types";
import { DC_BASE_LOAD_META } from "@/lib/wizardShared";
import { getLoadColor, getPowerRankedColorMap } from "@/lib/loadColors";
import { getAcOverhead } from "@/lib/solarCapacity";
import { computeLoadDailyWhForSeason } from "./calcEngine";

export function fmtWh(wh: number): string {
  return wh >= 1000 ? `${(wh / 1000).toFixed(3)}kWh` : `${Math.round(wh)}Wh`;
}

export function fmtHour(h: number): string {
  const ampm = h >= 12 ? "pm" : "am";
  const hr = Math.floor(h) % 12 || 12;
  const min = Math.round((h % 1) * 60);
  return min === 0 ? `${hr}${ampm}` : `${hr}:${min.toString().padStart(2, "0")}${ampm}`;
}

export function fmtHoursShort(h: number): string {
  if (h < 1) return `${Math.round(h * 60)}m`;
  if (h === 24) return "24h";
  return `${Math.round(h * 10) / 10}h`;
}

export function fmtMinutes(mins: number): string {
  const rounded = Math.round(mins);
  if (rounded < 60) return `${rounded}m`;
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  return `${h}:${String(m).padStart(2, "0")}`;
}

export const USE_DEFAULTS: Record<string, { minutesPerUse: number; usesPerDay: number; maxMins: number }> = {
  // ── Always-on / continuous (1 use per day, full duration) ──
  fridge:      { minutesPerUse: 1440, usesPerDay: 1, maxMins: 1440 },
  // router: intentionally omitted — rig-type hours drive the per-use default.
  // Van = 10h, cabin = 24h, marine = 12h. Hardcoding 1440 here would flatten all to 24h.
  vhf:         { minutesPerUse: 1440, usesPerDay: 1, maxMins: 1440 },
  bilge:       { minutesPerUse: 1440, usesPerDay: 1, maxMins: 1440 },
  inverter:    { minutesPerUse: 900,  usesPerDay: 1, maxMins: 1440 },
  // starlink/starlink_mini: intentionally omitted — rig-type hours drive the default.
  // Larger rigs (cabin, rv) at 16-24h vs van at 10h vs truck at 8h.

  // ── Long blocks (1 use per day, seasonal hours as one block) ──
  lights:      { minutesPerUse: 300,  usesPerDay: 1, maxMins: 960 },
  fan:         { minutesPerUse: 480,  usesPerDay: 1, maxMins: 960 },
  heater:      { minutesPerUse: 360,  usesPerDay: 1, maxMins: 960 },
  laptop:      { minutesPerUse: 240,  usesPerDay: 1, maxMins: 960 },
  tv:          { minutesPerUse: 180,  usesPerDay: 1, maxMins: 960 },
  ac:          { minutesPerUse: 120,  usesPerDay: 1, maxMins: 960 },
  speaker:     { minutesPerUse: 240,  usesPerDay: 1, maxMins: 960 },
  phone:       { minutesPerUse: 120,  usesPerDay: 1, maxMins: 480 },
  camera:      { minutesPerUse: 120,  usesPerDay: 1, maxMins: 480 },
  nav:         { minutesPerUse: 600,  usesPerDay: 1, maxMins: 960 },
  autopilot:   { minutesPerUse: 720,  usesPerDay: 1, maxMins: 960 },
  uhf:         { minutesPerUse: 480,  usesPerDay: 1, maxMins: 960 },
  radio:       { minutesPerUse: 300,  usesPerDay: 1, maxMins: 960 },
  charger:     { minutesPerUse: 90,   usesPerDay: 1, maxMins: 480 },

  // ── Medium blocks ──
  tools:       { minutesPerUse: 30,   usesPerDay: 1, maxMins: 480 },
  watermaker:  { minutesPerUse: 120,  usesPerDay: 1, maxMins: 480 },
  washing:     { minutesPerUse: 60,   usesPerDay: 1, maxMins: 480 },
  hotwater:    { minutesPerUse: 30,   usesPerDay: 1, maxMins: 180 },

  // ── Short burst (per-use × uses/day) ──
  coffee:      { minutesPerUse: 10,   usesPerDay: 1, maxMins: 30 },
  espresso:    { minutesPerUse: 5,    usesPerDay: 1, maxMins: 20 },
  pod_coffee:  { minutesPerUse: 1,    usesPerDay: 2, maxMins: 10 },
  kettle:      { minutesPerUse: 4,    usesPerDay: 2, maxMins: 15 },
  toaster:     { minutesPerUse: 5,    usesPerDay: 1, maxMins: 15 },
  microwave:   { minutesPerUse: 5,    usesPerDay: 1, maxMins: 20 },
  airfryer:    { minutesPerUse: 18,   usesPerDay: 1, maxMins: 45 },
  induction:   { minutesPerUse: 15,   usesPerDay: 1, maxMins: 45 },
  blender:     { minutesPerUse: 3,    usesPerDay: 1, maxMins: 15 },
  slow_cooker: { minutesPerUse: 240,  usesPerDay: 1, maxMins: 720 },
  // Water pump: 3 realistic uses per day
  //   - morning: 5-min shower OR 3-min handwash+brushteeth = avg 4 min
  //   - lunchtime: 2-min dish rinse
  //   - evening: 4-min dishes
  // Total: ~10-12 mins/day. Old value of 30 min was 3-6× too high.
  pump:        { minutesPerUse: 4,    usesPerDay: 3, maxMins: 25 },
  compressor:  { minutesPerUse: 12,   usesPerDay: 1, maxMins: 30 },
  air_compressor:{ minutesPerUse: 12, usesPerDay: 1, maxMins: 30 },
  grinder:     { minutesPerUse: 5,    usesPerDay: 1, maxMins: 20 },
  drill:       { minutesPerUse: 5,    usesPerDay: 1, maxMins: 20 },
  welder:      { minutesPerUse: 5,    usesPerDay: 1, maxMins: 20 },
  winch:       { minutesPerUse: 2,    usesPerDay: 1, maxMins: 10 },
  windlass:    { minutesPerUse: 3,    usesPerDay: 1, maxMins: 10 },
  air_pump:    { minutesPerUse: 9,    usesPerDay: 1, maxMins: 20 },
  battery_charger:{ minutesPerUse: 90, usesPerDay: 1, maxMins: 480 },
  inverter_standby:{ minutesPerUse: 900, usesPerDay: 1, maxMins: 1440 },
  hair_dryer:  { minutesPerUse: 10,   usesPerDay: 1, maxMins: 30 },
  shaver:      { minutesPerUse: 5,    usesPerDay: 1, maxMins: 15 },
  straightener:{ minutesPerUse: 15,   usesPerDay: 1, maxMins: 30 },
  cpap:        { minutesPerUse: 480,  usesPerDay: 1, maxMins: 960 },
  electric_blanket:{ minutesPerUse: 480, usesPerDay: 1, maxMins: 960 },
  macerator:   { minutesPerUse: 2,    usesPerDay: 5, maxMins: 15 },
  dehumidifier:{ minutesPerUse: 480,  usesPerDay: 1, maxMins: 960 },

  // ── DB-picked / common small appliances ──
  nutribullet: { minutesPerUse: 3, usesPerDay: 1, maxMins: 15 },
  nutri_bullet:{ minutesPerUse: 3, usesPerDay: 1, maxMins: 15 },
  bullet_blender: { minutesPerUse: 3, usesPerDay: 1, maxMins: 15 },
  personal_blender: { minutesPerUse: 3, usesPerDay: 1, maxMins: 15 },
  immersion_blender: { minutesPerUse: 2, usesPerDay: 1, maxMins: 10 },
  hand_mixer:  { minutesPerUse: 5, usesPerDay: 1, maxMins: 20 },
  food_processor: { minutesPerUse: 5, usesPerDay: 1, maxMins: 30 },
  stand_mixer: { minutesPerUse: 10, usesPerDay: 1, maxMins: 60 },
  juicer:      { minutesPerUse: 5, usesPerDay: 1, maxMins: 20 },
  rice_cooker: { minutesPerUse: 30, usesPerDay: 1, maxMins: 120 },
  sandwich_press: { minutesPerUse: 5, usesPerDay: 1, maxMins: 20 },
  waffle_maker: { minutesPerUse: 8, usesPerDay: 1, maxMins: 20 },
  electric_kettle: { minutesPerUse: 4, usesPerDay: 2, maxMins: 15 },
  instant_pot: { minutesPerUse: 30, usesPerDay: 1, maxMins: 120 },
  smoothie_maker: { minutesPerUse: 3, usesPerDay: 1, maxMins: 15 },
};

export function getUseDefaults(loadId: string, fallbackHours: number, watts?: number): { minutesPerUse: number; usesPerDay: number; maxMins: number } {
  if (USE_DEFAULTS[loadId]) return USE_DEFAULTS[loadId];
  // Strip -dc-plan, -ac-plan, -dc, -ac suffixes for stored load ID lookup
  const baseId = loadId.replace(/-(dc|ac)-(plan|default|wiz\d*)$/, "").replace(/-(dc|ac)$/, "");
  if (baseId !== loadId && USE_DEFAULTS[baseId]) return USE_DEFAULTS[baseId];
  // Guard: fallbackHours may be undefined, NaN, or 0 from DB-picked loads — clamp to a safe minimum
  const safeHours = (typeof fallbackHours === "number" && isFinite(fallbackHours) && fallbackHours > 0)
    ? fallbackHours
    : 1;
  // Unknown / DB load — derive sensible defaults from its declared hours
  const totalMins = Math.max(5, Math.round(safeHours * 60));
  // Treat anything >= 4h as a single long use, otherwise as one short burst
  if (safeHours >= 4) {
    return { minutesPerUse: totalMins, usesPerDay: 1, maxMins: Math.min(1440, Math.max(60, totalMins * 2)) };
  }
  // High-wattage burst appliance with unreasonably long runtime — clamp to realistic values
  if (watts != null && watts > 200 && totalMins > 30) {
    const perUse = watts > 1000 ? 5 : 10;
    const maxUses = watts > 1000 ? 3 : 5;
    const inferredUses = Math.max(1, Math.round(totalMins / perUse));
    const usesPerDay = Math.min(maxUses, inferredUses);
    return { minutesPerUse: perUse, usesPerDay, maxMins: Math.max(60, perUse * 5) };
  }
  return { minutesPerUse: totalMins, usesPerDay: 1, maxMins: Math.max(60, totalMins * 3) };
}

// Re-export for backward compatibility — all callers should migrate to importing
// computeLoadDailyWhForSeason from calcEngine directly.
export { computeLoadDailyWhForSeason as getDailyWhForSeason } from "./calcEngine";

/**
 * Daily Wh for a load across multiple seasons — takes the max across all seasons
 * to show the worst-case daily energy on the load card.
 */
export function getDailyWh(
  load: QuickLoad,
  seasons: SeasonKey[],
  edit?: LoadEdit,
  override?: TimeOverride
): number {
  if (seasons.length === 0) {
    return computeLoadDailyWhForSeason(load, "summer", edit, undefined, override);
  }
  return Math.max(...seasons.map((s) =>
    computeLoadDailyWhForSeason(load, s, edit, undefined, override)
  ));
}

// ── Timeline bar daily Wh (TimelineBar already bakes qty into watts) ────────
export function getDailyWhForBar(bar: TimelineBar): number {
  const hours = bar.segments.reduce((s, seg) => s + segmentDuration(seg), 0);
  const acOverhead = bar.isAc ? getAcOverhead() : 1;
  return Math.round(bar.watts * hours * bar.dutyCycle * acOverhead);
}

// Check whether a seasonal load is actually assigned to the given season.
// Always-on (or unscoped) loads are included in every season.
export function isLoadActiveInSeason(
  load: QuickLoad,
  season: SeasonKey,
  loadEdits: Record<string, LoadEdit>
): boolean {
  const edit = loadEdits[load.id];
  if (!edit || edit.scope !== "seasonal") return true;
  const assigned = edit.assignedSeasons ?? [];
  return assigned.includes(season);
}

// ── Timeline defaults: realistic start times based on common usage patterns ──
// Principles:
// - Continuous loads (fridge, router, vhf, bilge) = 0-24h always-on
// - Morning loads (coffee, kettle, toaster, hotwater) = 7:00-7:30am
// - Midday loads (microwave, induction for lunch) = 12:00-12:30pm
// - Evening loads (TV, airfryer for dinner, speaker) = 18:00-19:00pm
// - Overnight loads (fan, heater, lights, phone charging) = evening start, run to morning
// - Daytime work loads (laptop, router) = 8am-5pm working hours
// - Outdoor loads (nav, uhf) = 7am-5pm travel hours
export const TIMELINE_DEFAULTS: Record<string, TimelineDefault> = {
  fridge:     { color: getLoadColor("fridge"), segments: [{ startHour: 0, endHour: 24 }] },
  // Lights: on at sunset (varies seasonally — getSeasonAwareDefaults handles this)
  lights:     { color: getLoadColor("lights"), segments: [{ startHour: 19, endHour: 23.5 }] },
  // Fan: on at bedtime to cool sleeping space, off mid-morning
  fan:        { color: getLoadColor("fan"), segments: [{ startHour: 21, endHour: 8 }] },
  // Heater: on at dinner time, warms the rig for sleeping, off mid-morning (getSeasonAwareDefaults overrides for season)
  heater:     { color: getLoadColor("heater"), segments: [{ startHour: 18, endHour: 8 }] },
  // Pump: 3 uses per day — morning shower, midday dishes, evening wash. 4 min each = clearly visible on timeline.
  pump:       { color: getLoadColor("pump"), segments: [{ startHour: 7.5, endHour: 7.567 }, { startHour: 13, endHour: 13.067 }, { startHour: 19.5, endHour: 19.567 }] },
  // Phone: plug in at night before bed
  phone:      { color: getLoadColor("phone"), segments: [{ startHour: 21.5, endHour: 23.5 }] },
  // Laptop: workday hours
  laptop:     { color: getLoadColor("laptop"), segments: [{ startHour: 8, endHour: 17 }] },
  // TV: after dinner evening
  tv:         { color: getLoadColor("tv"), segments: [{ startHour: 19, endHour: 22 }] },
  // Microwave: lunchtime reheat
  microwave:  { color: getLoadColor("microwave"), segments: [{ startHour: 12.25, endHour: 12.33 }] },
  // Coffee: morning routine — pot brewed at 7am
  coffee:     { color: getLoadColor("coffee"), segments: [{ startHour: 7, endHour: 7.17 }] },
  // Kettle: morning and afternoon — 7am and 15:00
  kettle:     { color: getLoadColor("kettle"), segments: [{ startHour: 7, endHour: 7.08 }, { startHour: 15, endHour: 15.08 }] },
  // Air fryer: dinner time
  airfryer:   { color: getLoadColor("airfryer"), segments: [{ startHour: 17.5, endHour: 17.83 }] },
  // AC: hottest part of the day
  ac:         { color: getLoadColor("ac"), segments: [{ startHour: 12, endHour: 17 }] },
  // Router: daytime use (not overnight)
  router:     { color: getLoadColor("router"), segments: [{ startHour: 7, endHour: 22 }] },
  // Nav: underway hours (travelling)
  nav:        { color: getLoadColor("nav"), segments: [{ startHour: 8, endHour: 18 }] },
  autopilot:  { color: getLoadColor("autopilot"), segments: [{ startHour: 8, endHour: 20 }] },
  // Inverter: active during working/cooking hours
  inverter:   { color: getLoadColor("inverter"), segments: [{ startHour: 7, endHour: 22 }] },
  // Toaster: breakfast time
  toaster:    { color: getLoadColor("toaster"), segments: [{ startHour: 7.5, endHour: 7.63 }] },
  // Induction: lunch/dinner
  induction:  { color: getLoadColor("induction"), segments: [{ startHour: 18, endHour: 18.25 }] },
  // Washing: morning before the sun is at peak (good solar for the load)
  washing:    { color: getLoadColor("washing"), segments: [{ startHour: 9, endHour: 10 }] },
  // Hot water: morning shower time
  hotwater:   { color: getLoadColor("hotwater"), segments: [{ startHour: 7, endHour: 7.5 }] },
  tools:      { color: getLoadColor("tools"), segments: [{ startHour: 9, endHour: 17 }] },
  grinder:    { color: getLoadColor("grinder"), segments: [{ startHour: 9, endHour: 9.25 }] },
  compressor: { color: getLoadColor("compressor"), segments: [{ startHour: 7.5, endHour: 7.75 }] },  // Tyre inflation before driving
  welder:     { color: getLoadColor("welder"), segments: [{ startHour: 10, endHour: 10.17 }] },
  drill:      { color: getLoadColor("drill"), segments: [{ startHour: 9, endHour: 9.25 }] },
  charger:    { color: getLoadColor("charger"), segments: [{ startHour: 17, endHour: 18.5 }] },  // Charge batteries at end of day
  radio:      { color: getLoadColor("radio"), segments: [{ startHour: 9, endHour: 14 }] },
  camera:     { color: getLoadColor("camera"), segments: [{ startHour: 17, endHour: 19 }] },  // Charge camera after day's shooting
  winch:      { color: getLoadColor("winch"), segments: [{ startHour: 9, endHour: 9.08 }] },
  uhf:        { color: getLoadColor("uhf"), segments: [{ startHour: 7, endHour: 17 }] },  // Convoy hours
  air_pump:   { color: getLoadColor("air_pump"), segments: [{ startHour: 7.5, endHour: 7.67 }] },  // Inflate before driving
  speaker:    { color: getLoadColor("speaker"), segments: [{ startHour: 17, endHour: 21 }] },  // Camp afternoon/evening
  vhf:        { color: getLoadColor("vhf"), segments: [{ startHour: 0, endHour: 24 }] },
  bilge:      { color: getLoadColor("bilge"), segments: [{ startHour: 0, endHour: 24 }] },
  watermaker: { color: getLoadColor("watermaker"), segments: [{ startHour: 10, endHour: 11 }] },  // Midday when solar is strongest
  windlass:   { color: getLoadColor("windlass"), segments: [{ startHour: 8, endHour: 8.08 }] },  // Morning anchor departure
};

export function getLoadDefaults(loadId: string, watts?: number): TimelineDefault {
  const known = TIMELINE_DEFAULTS[loadId];
  if (known) return known;
  // Strip -dc-plan, -ac-plan, -dc, -ac suffixes from stored load IDs (demo rigs, wizard bridge)
  const baseId = loadId.replace(/-(dc|ac)-(plan|default|wiz\d*)$/, "").replace(/-(dc|ac)$/, "");
  if (baseId !== loadId && TIMELINE_DEFAULTS[baseId]) return TIMELINE_DEFAULTS[baseId];
  // Unknown high-wattage load = likely burst appliance, don't default to 12h
  if (watts != null && watts > 200) {
    return { color: "#64748b", segments: [{ startHour: 8, endHour: 8.25 }] };
  }
  return { color: "#64748b", segments: [{ startHour: 8, endHour: 20 }] };
}

export function scaleSegmentsToHours(defaults: TimelineDefault, targetHours: number): TimeSegment[] {
  if (targetHours >= 23.5) {
    return [{ startHour: 0, endHour: 24 }];
  }
  const firstStart = defaults.segments[0]?.startHour ?? 8;
  const rawEnd = firstStart + targetHours;
  // If the segment would overflow past 24 hours, start from 0 instead so we don't
  // accidentally clamp and produce a shorter-than-intended bar.
  if (rawEnd > 24) {
    return [{ startHour: 0, endHour: Math.min(24, targetHours) }];
  }
  return [{ startHour: firstStart, endHour: rawEnd }];
}

export function splitIntoUseSegments(defaults: TimelineDefault, edit: LoadEdit): TimeSegment[] {
  const usesPerDay = edit.usesPerDay ?? 1;
  const minutesPerUse = edit.minutesPerUse;
  if (usesPerDay <= 1 || minutesPerUse == null) {
    return scaleSegmentsToHours(defaults, edit.hours ?? 1);
  }

  // Don't split always-on loads — they run continuously regardless of usesPerDay
  const isAlwaysOnLoad = defaults.segments.some((s) => segmentDuration(s) >= 23.5);
  if (isAlwaysOnLoad) return scaleSegmentsToHours(defaults, edit.hours ?? 1);

  const perUseHours = minutesPerUse / 60;

  // If the default already has the right number of segments, scale their durations
  if (usesPerDay === defaults.segments.length) {
    return defaults.segments.map((seg) => ({
      startHour: seg.startHour,
      endHour: (seg.startHour + perUseHours) % 24,
    }));
  }

  // Otherwise, space them evenly starting from the first default start time
  const firstStart = defaults.segments[0]?.startHour ?? 8;
  const segments: TimeSegment[] = [];
  for (let i = 0; i < usesPerDay; i++) {
    const start = (firstStart + (i * 24 / usesPerDay)) % 24;
    const end = (start + perUseHours) % 24;
    segments.push({ startHour: start, endHour: end });
  }
  return segments;
}

export function getSeasonAwareDefaults(loadId: string, seasons: SeasonKey[], watts?: number): TimelineDefault {
  const base = getLoadDefaults(loadId, watts);
  if (seasons.length === 0) return base;

  const hasSummer = seasons.includes("summer");
  const hasWinter = seasons.includes("winter");
  const hasAutumn = seasons.includes("autumn");
  const hasSpring = seasons.includes("spring");

  // Summer-only or summer+spring: no heating loads, max cooling
  if (hasSummer && !hasWinter && !hasAutumn) {
    if (loadId === "heater") return { ...base, segments: [] };  // 0h — no heater in summer
    if (loadId === "ac") return { ...base, segments: [{ startHour: 11, endHour: 18 }] };
    if (loadId === "fan") return { ...base, segments: [{ startHour: 10, endHour: 22 }] }; // daytime cooling in summer
    if (loadId === "lights") return { ...base, segments: [{ startHour: 20.5, endHour: 23 }] };
  }

  // Spring-only (no summer, no winter): mild, no heater, no AC
  if (hasSpring && !hasSummer && !hasWinter && !hasAutumn) {
    if (loadId === "heater") return { ...base, segments: [] };  // 0h — no heater in spring
    if (loadId === "ac") return { ...base, segments: [] };      // 0h — no AC in spring
    if (loadId === "fan") return { ...base, segments: [{ startHour: 21, endHour: 7 }] };
    if (loadId === "lights") return { ...base, segments: [{ startHour: 19.5, endHour: 23 }] };
  }

  // Winter-dominant: extend heating/lights, compress cooling
  if (hasWinter && !hasSummer && !hasSpring) {
    if (loadId === "heater") return { ...base, segments: [{ startHour: 16, endHour: 10 }] };
    if (loadId === "lights") return { ...base, segments: [{ startHour: 16, endHour: 23.5 }] };
    if (loadId === "fan") return { ...base, segments: [{ startHour: 23, endHour: 6 }] };
    if (loadId === "ac") return { ...base, segments: [] };  // 0h — no AC in winter
  }

  // Autumn-only (shoulder): moderate heating start, no AC
  if (hasAutumn && !hasSummer && !hasWinter && !hasSpring) {
    if (loadId === "heater") return { ...base, segments: [{ startHour: 20, endHour: 7 }] };
    if (loadId === "ac") return { ...base, segments: [] };  // 0h — no AC in autumn
    if (loadId === "fan") return { ...base, segments: [{ startHour: 21, endHour: 7 }] };
    if (loadId === "lights") return { ...base, segments: [{ startHour: 18.5, endHour: 23 }] };
  }

  // Summer+autumn or summer+spring: no significant heating, moderate cooling
  if (hasSummer && !hasWinter) {
    if (loadId === "heater") return { ...base, segments: [] };  // 0h — no heater for warm seasons
    if (loadId === "ac") return { ...base, segments: [{ startHour: 12, endHour: 18 }] };
    if (loadId === "fan") return { ...base, segments: [{ startHour: 10, endHour: 22 }] }; // daytime cooling
  }

  // Autumn+winter or winter+spring: heating dominant
  if (hasWinter && !hasSummer) {
    if (loadId === "ac") return { ...base, segments: [] };  // 0h — no AC for cold seasons
    if (loadId === "heater") return { ...base, segments: [{ startHour: 17, endHour: 9 }] };
  }

  // Mixed summer+winter (year-round): keep base defaults — user likely wants all-season rig
  return base;
}

export function getTimelineBarsForSeason(
  loads: QuickLoad[],
  selectedIds: Set<string>,
  overrides: Record<string, TimeOverride>,
  loadEdits: Record<string, LoadEdit>,
  seasonalOverrides: Record<string, Partial<Record<SeasonKey, LoadEdit>>> | undefined,
  season: SeasonKey
): TimelineBar[] {
  const bars: TimelineBar[] = [];
  const activeLoads = loads.filter((l) => selectedIds.has(l.id));
  for (const load of activeLoads) {
    const defaults = getSeasonAwareDefaults(load.id, [season], load.watts);
    const override = overrides[load.id];
    const baseEdit = loadEdits[load.id];
    const seasonEdit = seasonalOverrides?.[load.id]?.[season];
    const edit = seasonEdit ? { ...baseEdit, ...seasonEdit } : baseEdit;
    let segments: TimeSegment[];
    if (override) {
      segments = override.segments;
    } else if (edit?.hours != null) {
      if (edit.usesPerDay != null && edit.usesPerDay > 1 && edit.minutesPerUse != null) {
        segments = splitIntoUseSegments(defaults, edit);
      } else {
        segments = scaleSegmentsToHours(defaults, edit.hours);
      }
    } else if (edit?.usesPerDay != null && edit?.minutesPerUse != null) {
      const derivedHours = (edit.minutesPerUse * edit.usesPerDay) / 60;
      segments = splitIntoUseSegments(defaults, { ...edit, hours: derivedHours });
    } else {
      // Derive segment duration from the energy-model hours so the graph
      // cumulative matches the summary calculation exactly.
      const energyModelHours = load.seasonalHours?.[season] ?? load.hours;
      segments = scaleSegmentsToHours(defaults, energyModelHours);
    }
    const rawDutyCycle = edit?.dutyCycle ?? (load.dutyCycle ?? 1);
    const clampedDutyCycle = Math.min(1, Math.max(0, rawDutyCycle));
    bars.push({
      id: load.id,
      label: edit?.variantLabel ?? load.label,
      icon: load.icon,
      color: defaults.color, // will be overridden with power-rank color below
      segments,
      watts: edit?.watts ?? load.watts,
      dutyCycle: clampedDutyCycle,
      isCycling: clampedDutyCycle < 1,
      isAc: load.isAc ?? false,
      startupSurgeMultiplier: load.startupSurgeMultiplier,
      usesPerDay: edit?.usesPerDay,
    });
  }
  // Apply power-ranked colour map: highest-wattage loads get warmest colours
  const colorMap = getPowerRankedColorMap(bars.map((b) => ({ id: b.id, watts: b.watts })));
  return bars.map((b) => ({ ...b, color: colorMap[b.id] ?? b.color }));
}

export function getTimelineBars(
  loads: QuickLoad[],
  selectedIds: Set<string>,
  overrides: Record<string, TimeOverride>,
  loadEdits: Record<string, LoadEdit>,
  seasons: SeasonKey[] = []
): TimelineBar[] {
  const bars: TimelineBar[] = [];
  const activeLoads = loads.filter((l) => selectedIds.has(l.id));
  for (const load of activeLoads) {
    const defaults = getSeasonAwareDefaults(load.id, seasons, load.watts);
    const override = overrides[load.id];
    const edit = loadEdits[load.id];
    let segments: TimeSegment[];
    if (override) {
      segments = override.segments;
    } else if (edit?.hours != null) {
      if (edit.usesPerDay != null && edit.usesPerDay > 1 && edit.minutesPerUse != null) {
        segments = splitIntoUseSegments(defaults, edit);
      } else {
        segments = scaleSegmentsToHours(defaults, edit.hours);
      }
    } else if (edit?.usesPerDay != null && edit?.minutesPerUse != null) {
      // usesPerDay set but hours not explicitly overridden yet — derive from minutesPerUse * usesPerDay
      const derivedHours = (edit.minutesPerUse * edit.usesPerDay) / 60;
      segments = splitIntoUseSegments(defaults, { ...edit, hours: derivedHours });
    } else {
      // Derive segment duration from the energy-model hours so the graph
      // cumulative matches the summary calculation exactly.
      const energyModelHours = seasons.length === 0
        ? load.hours
        : Math.max(...seasons.map((s) => load.seasonalHours?.[s] ?? load.hours));
      segments = scaleSegmentsToHours(defaults, energyModelHours);
    }
    // Clamp duty cycle to [0, 1] — physically impossible to exceed 100%
    const rawDutyCycle = edit?.dutyCycle ?? (load.dutyCycle ?? 1);
    const clampedDutyCycle = Math.min(1, Math.max(0, rawDutyCycle));
    bars.push({
      id: load.id,
      label: edit?.variantLabel ?? load.label,
      icon: load.icon,
      color: defaults.color, // will be overridden with power-rank colour below
      segments,
      watts: edit?.watts ?? load.watts,
      dutyCycle: clampedDutyCycle,
      isCycling: clampedDutyCycle < 1,
      isAc: load.isAc ?? false,
      startupSurgeMultiplier: load.startupSurgeMultiplier,
      usesPerDay: edit?.usesPerDay,
    });
  }
  // Apply power-ranked colour map: highest-wattage loads get warmest colours.
  // This means microwave/induction get red, fridge/heater get amber, phone gets grey, etc.
  // Colours are consistent across both chart types and any load list reference.
  const colorMap = getPowerRankedColorMap(bars.map((b) => ({ id: b.id, watts: b.watts })));
  return bars.map((b) => ({ ...b, color: colorMap[b.id] ?? b.color }));
}

export function sortTimelineBars(bars: TimelineBar[], mode: string): TimelineBar[] {
  const arr = [...bars];
  switch (mode) {
    case "wattage":
      return arr.sort((a, b) => b.watts - a.watts);
    case "energy":
      return arr.sort((a, b) => getDailyWhForBar(b) - getDailyWhForBar(a));
    case "runtime": {
      const getDur = (bar: TimelineBar) => bar.segments.reduce((s, seg) => s + segmentDuration(seg), 0);
      return arr.sort((a, b) => getDur(b) - getDur(a));
    }
    case "start":
      return arr.sort((a, b) => (a.segments[0]?.startHour ?? 0) - (b.segments[0]?.startHour ?? 0));
    case "name":
      return arr.sort((a, b) => a.label.localeCompare(b.label));
    default:
      return arr;
  }
}

export function isHourActive(hour: number, segments: TimeSegment[]): boolean {
  return segments.some((seg) => {
    const s = seg.startHour;
    const e = seg.endHour;
    const wraps = e < s;
    return wraps ? (hour >= s || hour < e) : (hour >= s && hour < e);
  });
}

/** Returns true if any segment starts within the given integer hour */
export function isStartupHour(hour: number, segments: TimeSegment[]): boolean {
  const STEP = 5 / 60;
  return segments.some((seg) => seg.startHour >= hour && seg.startHour < hour + STEP);
}

/**
 * Calculate peak load from timeline bars.
 *
 * Returns TWO peak values to avoid confusion:
 *  - `peak`     = battery-side draw (AC loads include inverter overhead) — used for battery/cable sizing.
 *  - `acPeak`   = inverter output side (raw watts, no overhead) — used for INVERTER sizing.
 *
 * Previously only `peak` (battery-side) was returned, and it was passed into InverterSizingInsight
 * which then labelled it as inverter wattage — that made the inverter recommendation ~10% too high.
 * The graph was ALSO independently computing peak at 0.5h resolution, producing a third different number.
 * Now the hook is the single source of truth for both quantities.
 */
export function calculatePeakLoad(bars: TimelineBar[]): {
  peak: number;
  acPeak: number;
  peakHour: number;
  peakBarIds: string[];
  surgePeak: number;
} {
  let peak = 0;      // battery-side (AC overhead included)
  let acPeak = 0;    // inverter output side (raw AC watts, no overhead)
  let surgePeak = 0;
  let peakHour = 0;
  let peakBarIds: string[] = [];

  const PEAK_STEP = 5 / 60;
  for (let h = 0; h < 24; h += PEAK_STEP) {
    let concurrent = 0;     // battery-side
    let concurrentAc = 0;  // inverter-output-side
    let surgeConcurrent = 0;
    const activeIds: string[] = [];
    for (const bar of bars) {
      if (isHourActive(h, bar.segments)) {
        const acOverhead = bar.isAc ? getAcOverhead() : 1;
        concurrent += bar.watts * acOverhead;
        concurrentAc += bar.watts; // raw watts (inverter sizes to this)
        if (isStartupHour(h, bar.segments)) {
          const surge = bar.startupSurgeMultiplier ?? 1;
          surgeConcurrent += bar.watts * surge * acOverhead;
        } else {
          surgeConcurrent += bar.watts * acOverhead;
        }
        activeIds.push(bar.id);
      }
    }
    if (concurrent > peak) {
      peak = concurrent;
      acPeak = concurrentAc;
      surgePeak = surgeConcurrent;
      peakHour = h;
      peakBarIds = activeIds;
    }
  }
  return { peak, acPeak, peakHour, peakBarIds, surgePeak };
}

export function clampHour(h: number): number {
  return Math.max(0, Math.min(24, h));
}

export function segmentDuration(seg: TimeSegment): number {
  const s = seg.startHour;
  const e = seg.endHour;
  if (e < s) return (24 - s) + e;
  return e - s;
}

export function totalDuration(segments: TimeSegment[]): number {
  return segments.reduce((sum, seg) => sum + segmentDuration(seg), 0);
}

export function isAlwaysOn(bar: TimelineBar): boolean {
  return bar.segments.some((seg) => segmentDuration(seg) >= 23.5);
}

/**
 * Compute overlap score for a candidate start time: sum of watts from OTHER loads
 * that are active during the same time window.
 */
function overlapScore(
  bars: TimelineBar[],
  loadId: string,
  candidateStart: number,
  dur: number
): number {
  let score = 0;
  const candidateEnd = (candidateStart + dur) % 24;
  const wraps = candidateEnd < candidateStart;
  for (const other of bars) {
    if (other.id === loadId) continue;
    for (let h = 0; h < 24; h += 0.5) {
      const inCandidate = wraps
        ? (h >= candidateStart || h < candidateEnd)
        : (h >= candidateStart && h < candidateEnd);
      if (inCandidate && isHourActive(h, other.segments)) {
        score += other.watts;
      }
    }
  }
  return score;
}

/** Shortest circular distance between two hours on a 24h clock. */
function hourDistance(a: number, b: number): number {
  const d = Math.abs(((a - b + 12) % 24) - 12);
  return d;
}

/**
 * Check if a segment is active at the given hour (supports wrapping past midnight).
 */
function segmentCoversHour(seg: TimeSegment, hour: number): boolean {
  const s = seg.startHour;
  const e = seg.endHour;
  const wraps = e < s;
  return wraps ? (hour >= s || hour < e) : (hour >= s && hour < e);
}

// ═══════════════════════════════════════════════════════════════
//  Smart stagger: iteratively find ALL peaks and stagger until
//  no more improvements can be made — resolves all time slots
//  in a single autoStagger call.
//
//  RULES:
//    - Only stagger loads > 200W (the "big hitters")
//    - Never touch 24h / always-on loads
//    - Keep the largest overlapping load anchored at its preferred time
//    - Shift the next-biggest loads to the nearest low-power slot
//    - Even 3-minute segments can be shifted (dur >= 0.05h)
//    - Multi-segment loads: only shift the segment at the peak
//    - Runs up to 6 iterations to clear all peak hours
// ═══════════════════════════════════════════════════════════════
export function autoStagger(bars: TimelineBar[]): Record<string, TimeOverride> {
  const overrides: Record<string, TimeOverride> = {};
  let workingBars = [...bars];

  // Run multiple passes until all peaks are resolved or no more improvements possible
  const MAX_PASSES = 6;
  const SNAP = 0.5;

  for (let pass = 0; pass < MAX_PASSES; pass++) {
    // ── Step 1: find the current peak hour ──
    let peakHour = 0;
    let peakWatts = 0;
    const PEAK_STEP = 5 / 60;
    for (let h = 0; h < 24; h += PEAK_STEP) {
      let concurrent = 0;
      for (const bar of workingBars) {
        if (bar.segments.some((seg) => segmentCoversHour(seg, h))) {
          concurrent += bar.watts;
        }
      }
      if (concurrent > peakWatts) {
        peakWatts = concurrent;
        peakHour = h;
      }
    }

    // ── Step 2: find all non-always-on loads active at the peak, sorted by wattage ──
    const peakLoads = workingBars
      .filter((b) => {
        if (isAlwaysOn(b)) return false;
        if (b.watts <= 200) return false;
        return b.segments.some((seg) => {
          if (!segmentCoversHour(seg, peakHour)) return false;
          const dur = segmentDuration(seg);
          return dur < 4 && dur >= 0.05;
        });
      })
      .sort((a, b) => b.watts - a.watts);

    // No more than 1 load at peak means we can't improve — stop
    if (peakLoads.length <= 1) break;

    const toShift = peakLoads.slice(1); // anchor largest, shift the rest
    let madeChange = false;

    for (const bar of toShift) {
      const peakSegIdx = bar.segments.findIndex((seg) =>
        segmentCoversHour(seg, peakHour)
      );
      if (peakSegIdx === -1) continue;

      const peakSeg = bar.segments[peakSegIdx];
      const dur = segmentDuration(peakSeg);
      if (dur >= 4 || dur < 0.05) continue;

      const originalStart = peakSeg.startHour;

      // ── Step 3: find the best time slot (±12 half-hour steps = 6h range) ──
      let bestStart = originalStart;
      let bestScore = Infinity;

      for (let offset = -12; offset <= 12; offset++) {
        const candidate = ((originalStart + offset * SNAP) % 24 + 24) % 24;

        let concurrentAtCandidate = 0;
        for (const other of workingBars) {
          if (other.id === bar.id) continue;
          const candidateEnd = (candidate + dur) % 24;
          const overlaps = other.segments.some((seg) => {
            const s1 = candidate;
            const e1 = candidateEnd;
            const s2 = seg.startHour;
            const e2 = seg.endHour;
            if (e1 < s1) {
              return segmentCoversHour(seg, Math.floor(candidate)) || segmentCoversHour(seg, Math.floor(candidateEnd));
            }
            if (e2 < s2) {
              return (s1 >= s2 || s1 < e2) || (e1 > s2 || e1 <= e2);
            }
            return s1 < e2 && s2 < e1;
          });
          if (overlaps) concurrentAtCandidate += other.watts;
        }

        const distFromPeak = Math.abs(((candidate - peakHour + 12) % 24) - 12);
        const distFromOriginal = Math.abs(((candidate - originalStart + 12) % 24) - 12);
        const score = concurrentAtCandidate + distFromOriginal * 80 - distFromPeak * 60;

        if (score < bestScore) {
          bestScore = score;
          bestStart = candidate;
        }
      }

      // ── Step 4: apply the shift if it's different ──
      if (Math.abs(bestStart - originalStart) >= 0.05) {
        const newSegments = [...bar.segments];
        newSegments[peakSegIdx] = {
          startHour: bestStart,
          endHour: (bestStart + dur) % 24,
        };
        // Merge with any existing override for this bar
        const existingSegs = overrides[bar.id]?.segments ?? bar.segments;
        const mergedSegs = [...existingSegs];
        mergedSegs[peakSegIdx] = newSegments[peakSegIdx];
        overrides[bar.id] = { segments: mergedSegs };
        workingBars = workingBars.map((b) =>
          b.id === bar.id ? { ...b, segments: mergedSegs } : b
        );
        madeChange = true;
      }
    }

    // No changes were made in this pass — further passes won't help
    if (!madeChange) break;
  }

  return overrides;
}

/**
 * Compute what the peak would be AFTER applying autoStagger, without committing.
 * Returns the battery-side peak (same as canonicalPeakW from calculateRig)
 * so "run together" and "smart stagger" numbers share the same source.
 */
export function computePostStaggerPeak(bars: TimelineBar[]): number {
  const overrides = autoStagger(bars);
  if (Object.keys(overrides).length === 0) return calculatePeakLoad(bars).peak;
  const newBars = bars.map((b) =>
    overrides[b.id] ? { ...b, segments: overrides[b.id].segments } : b
  );
  return calculatePeakLoad(newBars).peak;
}

/** Derive a human-readable stagger plan from the actual autoStagger result. */
export function getStaggerPlan(bars: TimelineBar[]): Array<{
  bar: TimelineBar;
  originalStart: number;
  newStart: number;
  shiftHours: number;
}> {
  const overrides = autoStagger(bars);
  const plan: Array<{ bar: TimelineBar; originalStart: number; newStart: number; shiftHours: number }> = [];

  for (const [barId, override] of Object.entries(overrides)) {
    const bar = bars.find((b) => b.id === barId);
    if (!bar || !override.segments[0]) continue;
    // Find which segment changed
    for (let i = 0; i < bar.segments.length; i++) {
      const orig = bar.segments[i];
      const shifted = override.segments[i];
      if (shifted && Math.abs(shifted.startHour - orig.startHour) >= 0.05) {
        const originalStart = orig.startHour;
        const newStart = shifted.startHour;
        let shift = newStart - originalStart;
        if (shift > 12) shift -= 24;
        if (shift < -12) shift += 24;
        plan.push({ bar, originalStart, newStart, shiftHours: Math.round(shift * 10) / 10 });
        break; // Only report the first changed segment per bar
      }
    }
  }

  return plan;
}

/**
 * Season-aware typical start times for new segments.
 */
const SEASONAL_TYPICAL_START: Record<string, Record<string, number>> = {
  heater:   { winter: 18, summer: 23, default: 20 },
  fan:      { summer: 21, winter: 23, default: 21 },
  ac:       { summer: 12, winter: 13, default: 13 },
  lights:   { winter: 16, summer: 20, default: 18 },
  coffee:   { default: 7 },
  kettle:   { default: 7 },
  microwave:{ default: 18 },
  airfryer: { default: 18 },
  toaster:  { default: 7 },
  tv:       { winter: 18, summer: 20, default: 19 },
  laptop:   { default: 9 },
  router:   { default: 0 },
  pump:     { default: 7 },
  phone:    { default: 21 },
  induction:{ default: 18 },
};

export function createStaggeredSegment(
  defaults: TimelineDefault,
  existingOverride?: TimeOverride,
  loadId?: string,
  seasons?: SeasonKey[]
): TimeOverride {
  const base = existingOverride?.segments ?? defaults.segments;
  const dur = segmentDuration(base[0] ?? { startHour: 0, endHour: 1 });

  // Find the existing time ranges to avoid overlap
  const occupiedHours = new Set<number>();
  for (const seg of base) {
    for (let h = Math.floor(seg.startHour); h <= Math.ceil(seg.endHour); h++) {
      occupiedHours.add(h % 24);
    }
  }

  // Pick season-aware typical start time
  const seasonalMap = loadId ? SEASONAL_TYPICAL_START[loadId] : null;
  let typicalStart: number | null = null;
  if (seasonalMap) {
    const hasSummer = seasons?.includes("summer");
    const hasWinter = seasons?.includes("winter");
    if (hasWinter && !hasSummer && seasonalMap.winter != null) typicalStart = seasonalMap.winter;
    else if (hasSummer && !hasWinter && seasonalMap.summer != null) typicalStart = seasonalMap.summer;
    else if (seasonalMap.default != null) typicalStart = seasonalMap.default;
  }

  const candidateStarts = typicalStart !== null
    ? [typicalStart, typicalStart + 6, typicalStart - 4, 7, 12, 18, 21, 14, 10]
    : [7, 12, 18, 21, 14, 10, 17, 22];

  for (const candidate of candidateStarts) {
    const start = ((candidate % 24) + 24) % 24;
    const end = (start + dur) % 24;
    // Check if this time slot is already used
    const isOccupied = occupiedHours.has(Math.floor(start)) || occupiedHours.has(Math.floor(start + 1));
    if (!isOccupied) {
      return { segments: [...base, { startHour: start, endHour: end }] };
    }
  }

  // Fallback: place 3h after the last segment
  const lastSeg = base[base.length - 1];
  const afterEnd = lastSeg.endHour;
  const newStart = (afterEnd + 3) % 24;
  const newEnd = (newStart + dur) % 24;
  return { segments: [...base, { startHour: newStart, endHour: newEnd }] };
}

export const DURATION_PRESETS = [
  { label: "5 min", hours: 5 / 60 },
  { label: "10 min", hours: 10 / 60 },
  { label: "15 min", hours: 15 / 60 },
  { label: "20 min", hours: 20 / 60 },
  { label: "30 min", hours: 0.5 },
  { label: "45 min", hours: 0.75 },
  { label: "1 hour", hours: 1 },
  { label: "2 hours", hours: 2 },
  { label: "3 hours", hours: 3 },
  { label: "4 hours", hours: 4 },
  { label: "6 hours", hours: 6 },
  { label: "8 hours", hours: 8 },
  { label: "12 hours", hours: 12 },
  { label: "24 hours", hours: 24 },
];

export const LOAD_VARIANTS: Record<string, LoadVariant[]> = {
  fridge: [
    { id: "fridge-40l", label: "40L Compressor Fridge", watts: 60, hours: 24, dutyCycle: 0.4, note: "Engel/Dometic 40L — most common van fridge" },
    { id: "fridge-60l", label: "60L Compressor Fridge", watts: 70, hours: 24, dutyCycle: 0.42, note: "60L — popular in RVs and caravans" },
    { id: "fridge-3way", label: "3-Way Absorption Fridge", watts: 150, hours: 24, dutyCycle: 1, note: "Gas/12V/240V — older caravans. Inefficient on 12V" },
    { id: "fridge-12v-mini", label: "12V Mini Fridge", watts: 35, hours: 24, dutyCycle: 0.35, note: "20L portable — RTT and camper trailer builds" },
  ],
  heater: [
    { id: "heater-diesel", label: "Diesel Heater (Webasto/Espar)", watts: 30, hours: 6, note: "Premium brand — quieter, more reliable" },
    { id: "heater-chinese", label: "Diesel Heater (Vevor-style)", watts: 25, hours: 6, note: "Budget Chinese diesel heater — same principle, noisier" },
    { id: "heater-propex", label: "Propex Gas Heater", watts: 10, hours: 6, note: "LPG heater — very low DC draw, heat from gas" },
    { id: "heater-electric", label: "Electric Fan Heater", watts: 1500, hours: 3, note: "Only viable with shore power or large inverter" },
  ],
  hotwater: [
    { id: "hotwater-gas", label: "Gas Water Heater (Truma/Suburban)", watts: 10, hours: 0.5, note: "LPG heat, ~10W DC for ignition and fan" },
    { id: "hotwater-electric", label: "Electric Water Heater", watts: 1200, hours: 1.5, note: "240V element — needs shore power or big inverter" },
    { id: "hotwater-instant", label: "Instant Gas Hot Water", watts: 5, hours: 0.3, note: "Rinnai/Camplux instant — very low DC draw" },
  ],
  microwave: [
    { id: "microwave-700w", label: "700W Microwave (small)", watts: 1000, hours: 0.15, note: "700W output = ~1000W input. Smallest practical size" },
    { id: "microwave-900w", label: "900W Microwave (standard)", watts: 1300, hours: 0.15, note: "900W output = ~1300W input. Most common" },
    { id: "microwave-1100w", label: "1100W Microwave (large)", watts: 1500, hours: 0.15, note: "1100W output = ~1500W input. Needs 2000W+ inverter" },
  ],
  fan: [
    { id: "fan-maxxair", label: "Maxxair / Fan-Tastic Roof Fan", watts: 25, hours: 8, note: "Most popular van roof fan — 3 speeds" },
    { id: "fan-12v-desk", label: "12V Desk Fan", watts: 15, hours: 6, note: "Small portable fan — low draw" },
    { id: "fan-diesel-exhaust", label: "Diesel Heater Exhaust Fan", watts: 10, hours: 8, note: "Included in diesel heater draw — don't double-count" },
  ],
  ac: [
    { id: "ac-rooftop", label: "Rooftop AC (RV/Caravan)", watts: 1500, hours: 2, dutyCycle: 0.5, note: "Dometic/Truma rooftop — 1200-1800W, cycles 50%" },
    { id: "ac-minisplit", label: "Mini-Split AC", watts: 900, hours: 3, dutyCycle: 0.5, note: "Inverter mini-split — more efficient, cycles 50%" },
    { id: "ac-portable", label: "Portable AC Unit", watts: 1200, hours: 2, dutyCycle: 0.6, note: "Portable unit — less efficient, needs exhaust hose" },
    { id: "ac-dometic", label: "Dometic RTX 2000", watts: 1600, hours: 2, dutyCycle: 0.55, note: "Premium rooftop — very efficient inverter compressor" },
    { id: "ac-coleman", label: "Coleman Mach 3", watts: 1300, hours: 2, dutyCycle: 0.5, note: "Common RV rooftop AC — reliable but power-hungry" },
  ],
  laptop: [
    { id: "laptop-small", label: "Small Laptop / Chromebook", watts: 30, hours: 4, note: "Thin & light — 30W adapter" },
    { id: "laptop-standard", label: "Standard Laptop", watts: 50, hours: 4, note: "Most 13-15in laptops — 45-65W adapter" },
    { id: "laptop-gaming", label: "Gaming / Pro Laptop", watts: 120, hours: 4, note: "High-performance — 100-140W adapter" },
  ],
  coffee: [
    { id: "coffee-12v", label: "12V Coffee Maker (DC)", watts: 120, hours: 0.25, note: "No inverter needed. Drip-style DC percolator: ~15 mins per pot. Very rig-friendly." },
    { id: "coffee-nespresso", label: "Nespresso / Pod Machine", watts: 1200, hours: 0.05, note: "~1200W for ~25 secs per pod = 0.05h per shot. Tiny Wh total but needs inverter." },
    { id: "coffee-drip", label: "Drip Coffee Machine (1 pot)", watts: 1000, hours: 0.17, note: "Standard drip: ~1000W for 10 mins per pot = 0.17h per brew. 1 pot/day default." },
    { id: "coffee-espresso", label: "Espresso Machine (prosumer)", watts: 1500, hours: 0.1, note: "Breville/DeLonghi: ~1500W for 5-6 mins per session. Needs 2000W+ inverter." },
  ],
  kettle: [
    { id: "kettle-12v", label: "12V Travel Kettle", watts: 150, hours: 0.67, note: "No inverter needed. ~40 mins to boil 1L at 150W per boil. Most realistic for DC-only vans." },
    { id: "kettle-05l", label: "0.5L Camping Kettle (600W)", watts: 600, hours: 0.17, note: "Small mains kettle: ~10 mins per boil at 600W. 1 cup/use. Needs inverter." },
    { id: "kettle-1l", label: "1L Electric Kettle (1200W)", watts: 1200, hours: 0.15, note: "Standard kettle: ~3.5 mins per boil at 1200W. 2 boils/day = 9 mins total." },
    { id: "kettle-17l", label: "1.7L Family Kettle (1800W)", watts: 1800, hours: 0.12, note: "Fast boil family kettle: ~2.5 mins per boil at 1800W. Needs 2000W+ inverter." },
    { id: "kettle-induction", label: "Induction Hot Plate (1800W)", watts: 1800, hours: 0.25, note: "Boil water on induction: ~15 mins per session. Versatile but high draw." },
  ],
  tv: [
    { id: "tv-12v-24", label: "12V DC TV 24\"", watts: 20, hours: 3, note: "Runs straight off 12V — no inverter overhead" },
    { id: "tv-12v-32", label: "12V DC TV 32\"", watts: 35, hours: 3, note: "Larger DC TV — still no inverter needed" },
    { id: "tv-ac-24", label: "AC LED TV 24\"", watts: 40, hours: 3, note: "Small mains TV — add 15% inverter overhead" },
    { id: "tv-ac-32", label: "AC LED TV 32\"", watts: 60, hours: 3, note: "Standard van TV — most common size" },
    { id: "tv-ac-40", label: "AC LED TV 40\"", watts: 80, hours: 3, note: "Large TV — popular in RVs and caravans" },
    { id: "tv-smart-32", label: "Smart TV 32\"", watts: 50, hours: 3, note: "Built-in streaming — higher draw than basic LED" },
    // Projectors
    { id: "projector-mini-led", label: "Mini LED Projector (battery)", watts: 30, hours: 3, note: "BenQ GS2, LG PF50K etc — compact, 720p, USB-C power. No inverter needed on many models" },
    { id: "projector-portable", label: "Portable 1080p Projector", watts: 80, hours: 3, note: "XGIMI Halo, Anker Nebula etc — 200-300 ANSI lumens, great for van movie nights" },
    { id: "projector-standard", label: "Standard DLP Projector (1080p)", watts: 250, hours: 3, note: "Epson/BenQ 1080p — bright, needs mains (inverter req). Popular in cabin/skoolie builds" },
    { id: "projector-4k", label: "4K Laser Projector", watts: 400, hours: 3, note: "LG CineBeam, Samsung Premiere — premium home cinema quality, high draw, needs good inverter" },
  ],
  lights: [
    { id: "lights-strip", label: "LED Strip 5m", watts: 15, hours: 5, note: "Warm white strip — most common van lighting" },
    { id: "lights-bulbs-4", label: "LED Bulbs 4×", watts: 10, hours: 5, note: "4 small LED downlights — efficient and bright" },
    { id: "lights-bulbs-8", label: "LED Bulbs 8×", watts: 20, hours: 5, note: "8 downlights — larger rigs with more zones" },
    { id: "lights-mixed", label: "Mixed LEDs + strip", watts: 25, hours: 5, note: "Strips + downlights — typical RV/caravan setup" },
    { id: "lights-fairy", label: "Fairy / Festoon Lights", watts: 8, hours: 4, note: "Decorative only — very low draw" },
  ],
  pump: [
    { id: "pump-sink-only", label: "Sink-only (handwash + teeth)", watts: 30, hours: 0.033, note: "Quick hand wash, tooth brushing, gear rinse — 4-6 bursts × 20-30 sec each = ~2 mins total. Lowest water use." },
    { id: "pump-shower-only", label: "Outdoor / Compact Shower", watts: 40, hours: 0.083, note: "Outdoor shower or compact van setup — ~3 mins active spray + 2 mins soaping with pump off = ~5 mins total pump runtime." },
    { id: "pump-full-routine", label: "Shower + Sink + Dishes", watts: 40, hours: 0.25, note: "Full daily routine: 5 min shower + 3 min dishes + 2 min hand wash + 5 min misc = ~15 mins total. Typical for a couple in a caravan or fully-plumbed van." },
  ],
  airfryer: [
    { id: "airfryer-2l", label: "2L Mini Air Fryer", watts: 1000, hours: 0.25, note: "Compact — 15 mins for chips. Single person" },
    { id: "airfryer-3l", label: "3L Standard Air Fryer", watts: 1500, hours: 0.3, note: "Most popular size — 18 mins per meal" },
    { id: "airfryer-5l", label: "5L Family Air Fryer", watts: 1800, hours: 0.33, note: "Big — 20 mins. Needs 2000W+ inverter" },
    { id: "airfryer-oven", label: "Air Fryer Oven Combo", watts: 1700, hours: 0.4, note: "Larger cavity — roast chicken, bake" },
  ],
  toaster: [
    { id: "toaster-camping", label: "Camping Toaster (300W)", watts: 300, hours: 0.25, note: "Low-watt stovetop-style toaster: ~15 mins per side on a gas stove element. Very inverter-friendly." },
    { id: "toaster-2slice", label: "2-Slice Toaster (700W)", watts: 700, hours: 0.13, note: "Standard toaster: ~5 mins per round at 700W. 0.13h = one breakfast." },
    { id: "toaster-4slice", label: "4-Slice Toaster (1200W)", watts: 1200, hours: 0.08, note: "Fast 4-slice: ~3 mins per round at 1200W. Higher inverter demand." },
  ],
  induction: [
    { id: "induction-single", label: "Single Induction Burner", watts: 1800, hours: 0.25, note: "One pot — 15 mins boil. Needs 2000W+ inverter" },
    { id: "induction-double", label: "Double Induction", watts: 3500, hours: 0.33, note: "Two pots — 20 mins. Huge draw, rare in vans" },
    { id: "induction-portable", label: "Portable 12V Induction", watts: 1200, hours: 0.3, note: "Lower wattage — slower but gentler on battery" },
  ],
  washing: [
    { id: "washing-mini", label: "Mini Twin-Tub", watts: 250, hours: 0.75, note: "Small twin-tub — 45 mins, no heating" },
    { id: "washing-front", label: "Front-Loader (cold)", watts: 400, hours: 1, note: "Cold wash — 1h cycle, no heating element" },
    { id: "washing-heat", label: "Front-Loader (hot)", watts: 1500, hours: 1, note: "Hot wash — heating element kicks in. Big draw" },
  ],
  inverter: [
    { id: "inverter-pcl", label: "PCL / Budget Inverter", watts: 30, hours: 15, note: "Standard modified sine or cheap pure sine — higher standby draw (~25-35W)" },
    { id: "inverter-hf-pro", label: "HF Pro / Victron Phoenix", watts: 10, hours: 15, note: "High-frequency pure sine — very low standby (~8-12W). Victron Phoenix, Enerdrive ePower" },
    { id: "inverter-multiplus", label: "Victron Multiplus / Inverter-Charger", watts: 15, hours: 15, note: "Inverter-charger combo — ~15W standby. Includes AC charger" },
    { id: "inverter-giandel", label: "Giandel / AIMS / Budget 2000W", watts: 35, hours: 15, note: "Budget 2000W+ inverters — high standby draw (~30-40W)" },
    { id: "inverter-renogy", label: "Renogy / Growatt Inverter", watts: 20, hours: 15, note: "Mid-range pure sine — ~18-22W standby" },
  ],
};

export const LOAD_PROFILE_STORAGE_KEY = "watt_load_profile_templates";

export function getSavedTemplates(): LoadProfileTemplate[] {
  try {
    return JSON.parse(localStorage.getItem(LOAD_PROFILE_STORAGE_KEY) ?? "[]") as LoadProfileTemplate[];
  } catch {
    return [];
  }
}

/** Expert-reviewed seasonal defaults for optional (non-base) loads. */
export const OPTIONAL_SEASONAL_MINUTES: Record<
  string,
  { defaultMinutes: number; seasonalMinutes: Partial<Record<SeasonKey, number>> }
> = {
  ac:       { defaultMinutes: 2 * 60, seasonalMinutes: { summer: 5 * 60, autumn: 30, winter: 0, spring: 30 } },
  // Diesel heater: Victorian May nights are 9-12°C — running 6pm-11pm + 5am-8am = 8h.
  // Winter: 16°C colder than autumn, runs longer through the night = 10h.
  // Spring: brief morning chill only = 1.5h.
  heater:   { defaultMinutes: 6 * 60, seasonalMinutes: { summer: 0, autumn: 8 * 60, winter: 10 * 60, spring: 1.5 * 60 } },
  // Ventilation fan: when the heater is running you don't cool-ventilate for 6h.
  // Autumn: 1.5h evening condensation purge after cooking/heater. Winter: 1h only.
  fan:      { defaultMinutes: 8 * 60, seasonalMinutes: { summer: 12 * 60, autumn: 1.5 * 60, winter: 1 * 60, spring: 6 * 60 } },
  lights:   { defaultMinutes: 5 * 60, seasonalMinutes: { summer: 3 * 60, autumn: 5 * 60, winter: 7 * 60, spring: 5 * 60 } },
  tv:       { defaultMinutes: 3 * 60, seasonalMinutes: { summer: 2 * 60, autumn: 3 * 60, winter: 4 * 60, spring: 3 * 60 } },
  laptop:   { defaultMinutes: 4 * 60, seasonalMinutes: { summer: 3 * 60, autumn: 4 * 60, winter: 5 * 60, spring: 4 * 60 } },
  hotwater: { defaultMinutes: 30, seasonalMinutes: { summer: 15, autumn: 30, winter: 45, spring: 20 } },
  // coffee: drip = 10 mins per pot. Nespresso/pod = 1-2 mins. Espresso = 5-6 mins.
  // Default assumes drip. Users pick the right variant from the model selector.
  coffee:   { defaultMinutes: 10, seasonalMinutes: {} },
  // kettle: 1200W standard boils 1L in ~3.5 mins. 2 boils/day = 7-9 mins total.
  // 12V travel kettle: ~40 mins per boil. Users pick variant.
  kettle:   { defaultMinutes: 9, seasonalMinutes: {} },
  // toaster: 700W, one breakfast round = ~5 mins. Not 8 min (that's 12V kettle territory).
  toaster:  { defaultMinutes: 5, seasonalMinutes: {} },
  // microwave: one reheat = 5 mins. Single use per day default.
  microwave:{ defaultMinutes: 5, seasonalMinutes: {} },
  airfryer: { defaultMinutes: 18, seasonalMinutes: {} },
  induction:{ defaultMinutes: 15, seasonalMinutes: {} },
  windlass: { defaultMinutes: 3, seasonalMinutes: {} },
  winch:    { defaultMinutes: 2, seasonalMinutes: {} },
  compressor:{ defaultMinutes: 12, seasonalMinutes: {} },
  grinder:  { defaultMinutes: 15, seasonalMinutes: {} },
  drill:    { defaultMinutes: 15, seasonalMinutes: {} },
  welder:   { defaultMinutes: 10, seasonalMinutes: {} },
  air_pump: { defaultMinutes: 9, seasonalMinutes: {} },
  watermaker:{ defaultMinutes: 2 * 60, seasonalMinutes: {} },
  washing:  { defaultMinutes: 1 * 60, seasonalMinutes: {} },
  pump:     { defaultMinutes: 12, seasonalMinutes: { summer: 16, autumn: 12, winter: 10, spring: 12 } },
  phone:    { defaultMinutes: 2 * 60, seasonalMinutes: { summer: 1.5 * 60, autumn: 2 * 60, winter: 2 * 60, spring: 2 * 60 } },
  // NOTE: router and starlink intentionally omitted here so that rig-type-specific
  // hours from QUICK_LOADS_BY_TYPE are respected instead of always defaulting to 24h.
  // A van router at 10h/day and an RV router at 16h/day should stay distinct.
  inverter: { defaultMinutes: 15 * 60, seasonalMinutes: {} },
  tools:    { defaultMinutes: 30, seasonalMinutes: {} },
  charger:  { defaultMinutes: 1.5 * 60, seasonalMinutes: {} },
  radio:    { defaultMinutes: 5 * 60, seasonalMinutes: {} },
  camera:   { defaultMinutes: 2 * 60, seasonalMinutes: {} },
  uhf:      { defaultMinutes: 8 * 60, seasonalMinutes: {} },
  vhf:      { defaultMinutes: 24 * 60, seasonalMinutes: {} },
  bilge:    { defaultMinutes: 6, seasonalMinutes: {} },
  nav:      { defaultMinutes: 8 * 60, seasonalMinutes: {} },
  autopilot:{ defaultMinutes: 12 * 60, seasonalMinutes: {} },
  speaker:  { defaultMinutes: 4 * 60, seasonalMinutes: {} },
};

/** Return a sensible max slider minutes based on the load category. */
export function getSliderMaxMinutes(loadId: string): number {
  if (["fridge", "router", "vhf", "bilge", "camera", "nav", "autopilot"].includes(loadId)) return 24 * 60;
  if (["heater", "fan", "ac", "lights", "tv", "laptop", "uhf", "speaker"].includes(loadId)) return 16 * 60;
  if (["pump", "hotwater", "watermaker", "inverter"].includes(loadId)) return 3 * 60;
  if (["coffee", "kettle", "toaster", "microwave", "airfryer", "induction", "windlass", "winch", "compressor", "grinder", "drill", "welder", "air_pump", "tools", "charger", "radio", "washing"].includes(loadId)) return 2 * 60;
  return 12 * 60;
}

/** Return season-aware starting minutes for a load. Checks DC_BASE first, then optional seasonal table, then falls back to load.hours. */
export function getSeasonalMinutes(loadId: string, selectedSeasons: SeasonKey[], fallbackHours: number): number {
  const baseMeta = DC_BASE_LOAD_META[loadId];
  // Strip -dc-plan, -ac-plan, -dc, -ac suffixes for stored load ID lookup in DC_BASE_LOAD_META
  const baseId = loadId.replace(/-(dc|ac)-(plan|default|wiz\d*)$/, "").replace(/-(dc|ac)$/, "");
  const resolvedMeta = baseMeta ?? (baseId !== loadId ? DC_BASE_LOAD_META[baseId] : undefined);
  if (resolvedMeta) {
    if (selectedSeasons.length === 0) return resolvedMeta.defaultMinutes;
    const candidates = selectedSeasons
      .map((s) => resolvedMeta.seasonalMinutes[s] ?? resolvedMeta.defaultMinutes)
      .filter((m) => m > 0);
    return candidates.length > 0 ? Math.max(...candidates) : resolvedMeta.defaultMinutes;
  }

  const optional = OPTIONAL_SEASONAL_MINUTES[loadId];
  // Also try stripped suffix for optional seasonal lookup
  const resolvedOptional = optional ?? (baseId !== loadId ? OPTIONAL_SEASONAL_MINUTES[baseId] : undefined);
  if (resolvedOptional) {
    if (selectedSeasons.length === 0) return resolvedOptional.defaultMinutes;
    const candidates = selectedSeasons
      .map((s) => resolvedOptional.seasonalMinutes[s] ?? resolvedOptional.defaultMinutes)
      .filter((m) => m > 0);
    return candidates.length > 0 ? Math.max(...candidates) : resolvedOptional.defaultMinutes;
  }

  return Math.round(fallbackHours * 60);
}

/** Load model options for a given load ID, from either DC_BASE_LOAD_META or LOAD_VARIANTS. */
export function getModelsForLoad(loadId: string): Array<{ label: string; watts: number; note: string }> | undefined {
  const baseMeta = DC_BASE_LOAD_META[loadId];
  if (baseMeta) return baseMeta.models;

  const variants = LOAD_VARIANTS[loadId];
  if (variants) {
    return variants.map((v) => ({ label: v.label, watts: v.watts, note: v.note }));
  }

  return undefined;
}

/** Standard retail inverter sizes (W). Round up to the next size. */
export function recommendedInverterW(watts: number): number {
  const steps = [500, 1000, 1500, 2000, 2500, 3000, 4000, 5000];
  const match = steps.find((s) => s >= watts);
  return match ?? Math.ceil(watts / 500) * 500;
}