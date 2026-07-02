/**
 * calcEngine.ts — Single source of truth for all wizard energy math.
 *
 * Previously, daily Wh and peak load were computed in 3 different places with
 * subtle divergences. This module is the canonical implementation that all three
 * consumers (NewRigWizard, useLoadCalculations, TimeBucketSection) now share.
 *
 * RULES:
 *  - "Worst case season" = the season where ALL active loads combined peak together.
 *    Only seasonal loads assigned to that season are included.
 *  - Daily Wh uses segment duration from timeOverrides if present, otherwise
 *    seasonalHours[season] → edit.hours → load.hours.
 *  - Peak load uses hour-by-hour timeline overlap (calculatePeakLoad), NOT the sum
 *    of all loads. The sum-of-all is kept as a safety floor at 25% of concurrent peak.
 *  - TimeBucket peak is the max concurrent wattage within that bucket's hour window,
 *    NOT the sum of all loads in the bucket.
 *  - All three were previously inconsistent: NewRigWizard summed all loads naively,
 *    TimeBucketSection summed bucket loads, useLoadCalculations used isLoadActiveInSeason
 *    but without seasonal override fields. This file fixes all three.
 */

import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type SeasonKey } from "@/lib/seasonDetect";
import { type TimeOverride, type LoadEdit, type TimelineBar } from "./types";
import { getAcOverhead } from "@/lib/solarCapacity";
import { isLoadActiveInSeason, calculatePeakLoad, getTimelineBarsForSeason } from "./utils";

// ── Canonical daily-Wh formula — THE single source of truth ─────────────────
// Every Wh calculation in the entire codebase must route through this function.
// Previously 13+ separate implementations existed with subtle divergences
// (missing Math.round, missing AC overhead, wrong qty handling, etc.).

export function computeSeasonalDailyWh(
  watts: number,
  hours: number,
  loadCycle: number | null | undefined,
  qty: number | undefined,
  isAc: boolean,
): number {
  const duty = Math.min(1, Math.max(0, loadCycle ?? 1));
  const q = qty ?? 1;
  const acOverhead = isAc ? getAcOverhead() : 1;
  return Math.round(watts * hours * duty * q * acOverhead);
}

// ── Per-season daily Wh for a single load ──────────────────────────────────

export function computeLoadDailyWhForSeason(
  load: QuickLoad,
  season: SeasonKey,
  baseEdit: LoadEdit | undefined,
  seasonalOverrides: Partial<Record<SeasonKey, LoadEdit>> | undefined,
  override: TimeOverride | undefined,
): number {
  // Resolve effective edit: season-specific override takes precedence
  const seasonalEdit = seasonalOverrides?.[season];
  const edit = seasonalEdit ? { ...baseEdit, ...seasonalEdit } : baseEdit;

  const watts = edit?.watts ?? load.watts;
  const rawDuty = edit?.dutyCycle ?? load.dutyCycle ?? 1;
  const duty = Math.min(1, Math.max(0, rawDuty));

  // Determine effective hours
  let hours: number;
  if (override?.segments && override.segments.length > 0) {
    hours = override.segments.reduce((s, seg) => {
      const dur = seg.endHour < seg.startHour
        ? (24 - seg.startHour) + seg.endHour
        : seg.endHour - seg.startHour;
      return s + Math.max(0, dur);
    }, 0);
  } else if (edit?.hours != null) {
    hours = edit.hours;
  } else {
    hours = load.seasonalHours?.[season] ?? load.hours;
  }

  return computeSeasonalDailyWh(watts, hours, rawDuty, load.qty, load.isAc ?? false);
}

// ── Worst-case season total Wh across ALL active loads ───────────────────────
// This is the number that drives battery + solar sizing.
// "Worst case" = the season where every load that is active in that season,
// combined, produces the highest Wh total.

export interface WorstCaseResult {
  dailyWh: number;
  season: SeasonKey | null;
}

export function computeWorstCaseSeasonWh(
  activeLoads: QuickLoad[],
  selectedSeasons: SeasonKey[],
  loadEdits: Record<string, LoadEdit>,
  timeOverrides: Record<string, TimeOverride>,
): WorstCaseResult {
  if (selectedSeasons.length === 0) {
    // No seasons: sum using load.hours (no seasonal scope)
    const total = activeLoads.reduce((sum, load) => {
      const edit = loadEdits[load.id];
      const override = timeOverrides[load.id];
      return sum + computeLoadDailyWhForSeason(load, "summer", edit, undefined, override);
    }, 0);
    return { dailyWh: Math.round(total), season: null };
  }

  let maxWh = 0;
  let worstSeason: SeasonKey | null = null;

  for (const season of selectedSeasons) {
    const seasonTotal = activeLoads.reduce((sum, load) => {
      // Seasonal loads: skip if not assigned to this season
      const edit = loadEdits[load.id];
      if (!isLoadActiveInSeason(load, season, loadEdits)) return sum;

      // Get seasonalOverrides if stored on the edit (LoadEditWithSeasonal pattern)
      const seasonalOverrides = (edit as { seasonalOverrides?: Partial<Record<SeasonKey, LoadEdit>> })
        ?.seasonalOverrides;
      const override = timeOverrides[load.id];

      return sum + computeLoadDailyWhForSeason(load, season, edit, seasonalOverrides, override);
    }, 0);

    if (seasonTotal > maxWh) {
      maxWh = seasonTotal;
      worstSeason = season;
    }
  }

  return { dailyWh: Math.round(maxWh), season: worstSeason };
}

// ── Timeline-aware peak load ─────────────────────────────────────────────────
// Uses hour-by-hour segment overlap. This is the REALISTIC peak — not the
// sum of every load running simultaneously (which never happens in practice).

export interface PeakLoadResult {
  peakW: number;
  /** Also computed: the naive sum of all load watts (used as a safety floor only) */
  sumOfAllW: number;
}

export function computeRealisticPeakLoad(
  activeLoads: QuickLoad[],
  quickLoads: QuickLoad[],
  selectedSeasons: SeasonKey[],
  loadEdits: Record<string, LoadEdit>,
  timeOverrides: Record<string, TimeOverride>,
): PeakLoadResult {
  const sumOfAllW = activeLoads.reduce(
    (s, l) => s + (loadEdits[l.id]?.watts ?? l.watts),
    0,
  );

  // We need the seasonalOverrides from each load edit for getTimelineBarsForSeason
  const seasonalOverridesMap: Record<string, Partial<Record<SeasonKey, LoadEdit>>> = {};
  for (const load of activeLoads) {
    const edit = loadEdits[load.id];
    const so = (edit as { seasonalOverrides?: Partial<Record<SeasonKey, LoadEdit>> })?.seasonalOverrides;
    if (so) seasonalOverridesMap[load.id] = so;
  }

  // Check ALL selected seasons and take the highest peak — not just the first one.
  // Different seasons have different active loads (heater in winter, fan in summer)
  // so peak concurrent wattage varies by season.
  let maxPeak = 0;
  const seasonsToCheck = selectedSeasons.length > 0 ? selectedSeasons : (["summer"] as SeasonKey[]);

  for (const season of seasonsToCheck) {
    const bars: TimelineBar[] = getTimelineBarsForSeason(
      quickLoads,
      new Set(activeLoads.map((l) => l.id)),
      timeOverrides,
      loadEdits,
      seasonalOverridesMap,
      season,
    );
    const { peak } = calculatePeakLoad(bars);
    if (peak > maxPeak) maxPeak = peak;
  }

  // Realistic peak: use max concurrent timeline overlap across all seasons.
  // Safety floor: 25% of sum-of-all so inverter is never catastrophically undersized.
  const peakW = maxPeak > 0
    ? Math.max(maxPeak, Math.ceil(sumOfAllW * 0.25))
    : sumOfAllW;

  return { peakW, sumOfAllW };
}

// ── Unified RigCalculation — single source of truth ────────────────────────
// All wizard steps read from this object. Nothing re-derives these numbers.

export interface RigCalculation {
  /** System voltage (12 or 24) */
  voltage: number;
  /** Worst-case season total daily Wh (drives battery + solar sizing) */
  dailyWh: number;
  /** Timeline-aware peak concurrent watts (drives inverter + cable sizing) */
  peakW: number;
  /** Peak amps at system voltage (battery-side, with AC overhead) */
  peakA: number;
  /** Which season drives worst-case Wh (null if no seasons selected) */
  worstSeason: SeasonKey | null;
  /** Sum of all load watts (safety floor reference, NOT for sizing) */
  sumOfAllW: number;
}

/**
 * The ONE function that computes all energy math for the wizard.
 * Call once in NewRigWizard via useMemo. All child steps read from the result.
 * Eliminates the 6+ duplicated peak / Wh calculations scattered across the codebase.
 */
export function calculateRig(
  activeLoads: QuickLoad[],
  quickLoads: QuickLoad[],
  selectedSeasons: SeasonKey[],
  loadEdits: Record<string, LoadEdit>,
  timeOverrides: Record<string, TimeOverride>,
  voltage: number,
): RigCalculation {
  const { dailyWh, season: worstSeason } = computeWorstCaseSeasonWh(
    activeLoads,
    selectedSeasons,
    loadEdits,
    timeOverrides,
  );

  const { peakW, sumOfAllW } = computeRealisticPeakLoad(
    activeLoads,
    quickLoads,
    selectedSeasons,
    loadEdits,
    timeOverrides,
  );

  const peakA = voltage > 0 ? Math.ceil(peakW / voltage) : 0;

  return { voltage, dailyWh, peakW, peakA, worstSeason, sumOfAllW };
}

// ── Bucket-level realistic peak ──────────────────────────────────────────────
// Used by TimeBucketSection to show the MAX concurrent wattage within a time window,
// rather than the sum of all loads that pass through that window (the old bug).

/** Bucket-level realistic peak — supports wraparound buckets (e.g. 22–30 = overnight).
 *  Checks every 15-minute slot (0.25h step) for max concurrent wattage.
 *  Uses a two-window approach for buckets that cross midnight so loads
 *  running after midnight are correctly counted.
 */
export function computeBucketPeakW(
  bars: TimelineBar[],
  bucketStartHour: number,
  bucketEndHour: number,
): number {
  let bucketPeak = 0;
  const step = 0.25; // 15-minute granularity for accurate peak-minute detection

  // Wraparound buckets span midnight — split into [start, 24) and [0, end-24)
  const windows: Array<[number, number]> =
    bucketEndHour > 24
      ? [[bucketStartHour, 24], [0, bucketEndHour - 24]]
      : [[bucketStartHour, bucketEndHour]];

  for (const [winStart, winEnd] of windows) {
    for (let h = winStart; h < winEnd; h += step) {
      let concurrent = 0;
      for (const bar of bars) {
        const active = bar.segments.some((seg) => {
          const s = seg.startHour;
          const e = seg.endHour;
          const wraps = e < s;
          return wraps ? (h >= s || h < e) : (h >= s && h < e);
        });
        if (active) concurrent += bar.watts * (bar.isAc ? getAcOverhead() : 1);
      }
      if (concurrent > bucketPeak) bucketPeak = concurrent;
    }
  }

  return bucketPeak;
}