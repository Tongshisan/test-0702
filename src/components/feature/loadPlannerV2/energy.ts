import { type LoadInstance, type EnergyCalcResult, type SeasonalEnergy, type PeakCoincidenceResult, type TimeSlot, TIME_SLOTS } from "./types";
import { type SeasonKey } from "@/lib/seasonDetect";

const AC_OVERHEAD = 1.10;

// ── Segment duration helpers ─────────────────────────────────────────────────

function segDur(seg: { startHour: number; endHour: number }): number {
  if (seg.endHour === seg.startHour) return 24;
  return seg.endHour >= seg.startHour
    ? seg.endHour - seg.startHour
    : (24 - seg.startHour) + seg.endHour;
}

/**
 * Resolve the effective hours-per-day for a load.
 *
 * SOURCE OF TRUTH: segment duration wins when segments are present and non-trivial
 * (i.e. not the synthetic all-day sentinel [0,24]).
 * This ensures the Power Planner visual and the Loads tab energy display always
 * use identical numbers — the drag position in the planner IS the hours value.
 *
 * Falls back to load.hoursPerDay when:
 *  - No segments defined (catalog default, not yet placed in planner)
 *  - The only segment is the all-day sentinel [0, 24]
 */
export function resolveEffectiveHours(load: LoadInstance): number {
  const segs = load.segments;
  // Guard: no segments or trivial all-day sentinel → use hoursPerDay
  if (!segs || segs.length === 0) return load.hoursPerDay;
  // All-day sentinel: single segment 0→24 = 24h, which matches hoursPerDay for always-on loads
  if (segs.length === 1 && segs[0].startHour === 0 && segs[0].endHour === 24) {
    return load.hoursPerDay;
  }
  // Compute total duration from segments — this IS the canonical hours value
  const totalFromSegs = segs.reduce((sum, s) => sum + segDur(s), 0);
  // Guard against floating-point noise: if segment total is within 1 second of hoursPerDay, use hoursPerDay
  // This prevents micro-drift from changing energy numbers when nothing meaningful changed
  const diff = Math.abs(totalFromSegs - load.hoursPerDay);
  if (diff < 1 / 3600) return load.hoursPerDay;
  return totalFromSegs;
}

// ── Daily Wh per load ────────────────────────────────────────────────────────

export function loadDailyWh(load: LoadInstance, season: SeasonKey): number {
  if (!load.enabled) return 0;
  if (load.activeSeasons.length > 0 && !load.activeSeasons.includes(season)) return 0;
  const overhead = load.isAc ? AC_OVERHEAD : 1;
  // Use segment-based effective hours so Loads tab and Power Planner are always in sync
  const hours = resolveEffectiveHours(load);
  return Math.round(load.watts * hours * load.dutyCycle * load.qty * overhead);
}

export function totalDailyWhForSeason(loads: LoadInstance[], season: SeasonKey): number {
  return loads.reduce((sum, l) => sum + loadDailyWh(l, season), 0);
}

// ── Peak coincidence ────────────────────────────────────────────────────────

/** Check whether a segment covers a given integer hour */
function segmentCoversHour(seg: { startHour: number; endHour: number }, hour: number): boolean {
  const s = seg.startHour;
  const e = seg.endHour;
  // Full 24h wrap: covers every hour
  if (e === s) return true;
  if (e < s) return hour >= s || hour < e;
  return hour >= s && hour < e;
}

/**
 * Calculate peak simultaneous wattage from segment overlap.
 *
 * Scans every hour and finds the maximum concurrent draw, then
 * aggregates results into the TimeSlot buckets for chart display.
 * All-day loads (empty segments) contribute to every slot.
 */
export function calcPeakCoincidence(loads: LoadInstance[], season?: SeasonKey): PeakCoincidenceResult {
  const active = loads.filter((l) => {
    if (!l.enabled) return false;
    if (season && l.activeSeasons.length > 0 && !l.activeSeasons.includes(season)) return false;
    return true;
  });

  // Hourly concurrent wattage
  const hourlyW: number[] = new Array(24).fill(0);
  const hourlyLoads: Map<number, string[]> = new Map();
  for (let h = 0; h < 24; h++) {
    const names: string[] = [];
    let total = 0;
    for (const load of active) {
      const segs = load.segments && load.segments.length > 0 ? load.segments : [{ startHour: 0, endHour: 24 }];
      if (segs.some((seg) => segmentCoversHour(seg, h))) {
        const overhead = load.isAc ? AC_OVERHEAD : 1;
        total += load.watts * load.qty * overhead;
        names.push(load.label);
      }
    }
    hourlyW[h] = Math.round(total);
    hourlyLoads.set(h, names);
  }

  // Aggregate into TimeSlot buckets — pick the max hourly W within each window
  const bySlot = {} as PeakCoincidenceResult["bySlot"];

  for (const slot of TIME_SLOTS) {
    if (slot.id === "all-day") continue;
    // Collect hours in this slot's window
    const hours: number[] = [];
    if (slot.windowEnd > slot.windowStart) {
      for (let h = slot.windowStart; h < slot.windowEnd; h++) hours.push(h);
    } else {
      // Wrapping window (e.g. night: 21→6)
      for (let h = slot.windowStart; h < 24; h++) hours.push(h);
      for (let h = 0; h < slot.windowEnd; h++) hours.push(h);
    }
    if (hours.length === 0) continue;

    // Find the peak hour within this window
    let peakH = hours[0];
    for (const h of hours) {
      if (hourlyW[h] > hourlyW[peakH]) peakH = h;
    }
    const coincidentW = hourlyW[peakH];
    const slotLoads = active.filter((l) => {
      const segs = l.segments && l.segments.length > 0 ? l.segments : [{ startHour: 0, endHour: 24 }];
      return segs.some((seg) => segmentCoversHour(seg, peakH));
    });
    bySlot[slot.id] = {
      loadCount: slotLoads.length,
      coincidentW,
      names: slotLoads.map((l) => l.label),
    };
  }

  // All-day slot (synthetic) — just loads with empty segments
  const allDayLoads = active.filter((l) => !l.segments || l.segments.length === 0 || l.segments.some((s) => s.startHour === 0 && s.endHour === 24));
  bySlot["all-day"] = {
    loadCount: allDayLoads.length,
    coincidentW: allDayLoads.reduce((s, l) => s + l.watts * l.qty * (l.isAc ? AC_OVERHEAD : 1), 0),
    names: allDayLoads.map((l) => l.label),
  };

  // Find peak slot
  let peakSlot: TimeSlot | null = null;
  let peakW = 0;
  const CHART_SLOTS = TIME_SLOTS.filter((s) => s.id !== "all-day");
  for (const slot of CHART_SLOTS) {
    if (bySlot[slot.id] && bySlot[slot.id].coincidentW > peakW) {
      peakW = bySlot[slot.id].coincidentW;
      peakSlot = slot.id;
    }
  }

  return { peakW, peakSlot, bySlot };
}

// ── Full energy calculation ─────────────────────────────────────────────────

export function calcEnergy(
  loads: LoadInstance[],
  selectedSeasons: SeasonKey[],
  voltage: number,
  sunHours: number,
  autonomyDays: number,
): EnergyCalcResult {
  const seasons: SeasonKey[] = selectedSeasons.length > 0
    ? selectedSeasons
    : ["summer", "autumn", "winter", "spring"];

  const allSeasons: SeasonalEnergy[] = seasons.map((s) => ({
    season: s,
    dailyWh: totalDailyWhForSeason(loads, s),
    loadCount: loads.filter((l) => l.enabled && (l.activeSeasons.length === 0 || l.activeSeasons.includes(s))).length,
  }));

  const worstCase = allSeasons.reduce((best, s) => s.dailyWh > best.dailyWh ? s : best, allSeasons[0]);
  const worstCaseDailyWh = worstCase?.dailyWh ?? 0;
  const worstCaseSeason = worstCase?.season ?? null;

  // Peak coincidence uses worst-case season filter
  const peakCoincidence = calcPeakCoincidence(loads, worstCaseSeason ?? undefined);

  // Simple peak (all loads simultaneously, unlikely but used for inverter headroom)
  const peakW = loads.filter((l) => l.enabled).reduce((s, l) => {
    const overhead = l.isAc ? AC_OVERHEAD : 1;
    return s + l.watts * l.qty * overhead;
  }, 0);

  const dod = 0.90;
  const roughBatteryAh = voltage > 0
    ? Math.ceil((worstCaseDailyWh * autonomyDays) / (voltage * dod))
    : 0;

  const eff = 0.80;
  const roughSolarW = sunHours > 0
    ? Math.ceil(worstCaseDailyWh / (sunHours * eff))
    : 0;

  return {
    worstCaseDailyWh,
    worstCaseSeason,
    peakW,
    peakCoincidence,
    allSeasons,
    roughBatteryAh,
    roughSolarW,
  };
}

// ── Formatting ───────────────────────────────────────────────────────────────

export function fmtWh(wh: number): string {
  return wh >= 1000 ? `${(wh / 1000).toFixed(3)}kWh` : `${Math.round(wh)}Wh`;
}

export function fmtW(w: number): string {
  return w >= 1000 ? `${(w / 1000).toFixed(1)}kW` : `${Math.round(w)}W`;
}