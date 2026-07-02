import { useMemo } from "react";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type SeasonKey } from "@/lib/seasonDetect";
import {
  type TimeOverride,
  type LoadEdit,
} from "./types";
import {
  getDailyWh,
  getTimelineBars,
  calculatePeakLoad,
  isLoadActiveInSeason,
} from "./utils";
import { computeSolarInstallW, computeBatteryAh } from "@/lib/solarCapacity";
import { computeWorstCaseSeasonWh } from "./calcEngine";

/* ─────────────────────────────────────────────────────────────────────────────
   Types for QuickLoad model (wizard)
───────────────────────────────────────────────────────────────────────────── */

interface UseLoadCalculationsInput {
  quickLoads: QuickLoad[];
  selectedLoads: Set<string>;
  loadEdits: Record<string, LoadEdit>;
  timeOverrides: Record<string, TimeOverride>;
  selectedSeasons: SeasonKey[];
  voltage: number;
  sunHours?: number;
  autonomyDays?: number;
  systemEfficiency?: number;
  /**
   * Battery cold-weather capacity factor. Multiplier applied to rough Ah sizing.
   * 1.0 = no cold penalty. 1.25 = size battery 25% larger for cold.
   */
  batteryCapacityFactor?: number;
  /**
   * Battery usable DoD percent (from CHEMISTRY_DOD). Default 95 (LiFePO4).
   * AGM = 50, lead-acid = 30. Affects how many Ah the wizard recommends.
   */
  batteryDodPct?: number;
  /**
   * Safety buffer percentage (0–30). Default 0.
   * All real-world losses (temperature, tilt, shade, soiling, wiring) are
   * modelled explicitly by computeDeratingFactors(). The buffer is only a
   * user-adjustable fudge factor for load underestimation.
   */
  bufferPct?: number;
}

interface UseLoadCalculationsResult {
  activeLoads: QuickLoad[];
  /** Raw sum of all load Wh — before any safety buffer.
   * NOTE: This is the per-load-max sum — each load uses its own worst season.
   * This can be HIGHER than worstCaseDailyWh (the physically-correct single-season peak). */
  totalDailyWh: number;
  /**
   * Worst-case SINGLE SEASON total Wh — the same algorithm as NewRigWizard.worstCaseLoad.
   * This is the physically-correct number: find the season where ALL loads combined peak together.
   * The Loads step UI and the wizard sizing BOTH use this number so they agree.
   */
  worstCaseDailyWh: number;
  /** worstCaseDailyWh + optional buffer — kept for UI flexibility but defaults to 0%. */
  totalWithBuffer: number;
  /** Amp-hours at system voltage, derived from totalWithBuffer */
  dailyAh: number;
  /**
   * Battery-side peak draw (watts, including inverter AC overhead).
   * Use this for cable sizing, fuse sizing, battery discharge rate.
   */
  peakLoad: number;
  /**
   * Inverter output-side peak (raw watts, no AC overhead).
   * Use THIS for inverter sizing — it's what the inverter needs to output, not what the battery sees.
   * Passed to InverterSizingInsight.
   */
  acPeak: number;
  peakHour: number;
  peakBarIds: string[];
  surgePeak: number;
  peakAmps: number;
  roughBatteryAh: number;
  roughSolarW: number;
  /** Which season drives the worst-case sizing (highest combined daily Wh). Null if no seasons selected. */
  worstCaseSeason: SeasonKey | null;
}

export const DEFAULT_BUFFER_PCT = 0;

/**
 * Returns all energy metrics for the currently selected QuickLoads.
 *
 * Memoised: only recomputes when inputs change.
 */
export function useLoadCalculations({
  quickLoads,
  selectedLoads,
  loadEdits,
  timeOverrides,
  selectedSeasons,
  voltage,
  sunHours = 5,
  autonomyDays = 2,
  systemEfficiency,
  batteryCapacityFactor = 1.0,
  batteryDodPct = 95,
  bufferPct = DEFAULT_BUFFER_PCT,
}: UseLoadCalculationsInput): UseLoadCalculationsResult {
  const activeLoads = useMemo(
    () => quickLoads.filter((l) => selectedLoads.has(l.id)),
    [quickLoads, selectedLoads],
  );

  /**
   * Raw sum of all load Wh — before any safety buffer.
   * Now delegates to the same canonical computeWorstCaseSeasonWh as worstCaseDailyWh
   * so there is one source of truth and no divergence when seasonal overrides exist.
   */
  const worstCaseResult = useMemo(
    () => computeWorstCaseSeasonWh(activeLoads, selectedSeasons, loadEdits, timeOverrides),
    [activeLoads, selectedSeasons, loadEdits, timeOverrides],
  );

  const worstCaseDailyWh = worstCaseResult.dailyWh;
  const worstCaseSeason = worstCaseResult.season;

  const totalDailyWh = worstCaseDailyWh;

  const totalWithBuffer = useMemo(
    () => Math.round(worstCaseDailyWh * (1 + bufferPct / 100)),
    [worstCaseDailyWh, bufferPct],
  );

  const dailyAh = useMemo(
    () => (voltage > 0 ? Math.round(totalWithBuffer / voltage) : 0),
    [totalWithBuffer, voltage],
  );

  const bars = useMemo(
    () =>
      getTimelineBars(
        quickLoads,
        new Set(activeLoads.map((l) => l.id)),
        timeOverrides,
        loadEdits,
        selectedSeasons,
      ),
    [quickLoads, activeLoads, timeOverrides, loadEdits, selectedSeasons],
  );

  const { peak, acPeak, peakHour, peakBarIds, surgePeak } = useMemo(
    () => calculatePeakLoad(bars),
    [bars],
  );

  const peakAmps = useMemo(
    () => (voltage > 0 ? Math.round(peak / voltage) : 0),
    [peak, voltage],
  );

  // Rough sizing — applies chemistry DoD + cold-weather capacity factor.
  // batteryDodPct: usable fraction of rated Ah (LiFePO4=95%, AGM=50%, lead-acid=30%)
  // batteryCapacityFactor: cold-weather Ah multiplier from ERA5 climate data
  // Battery and solar both use totalWithBuffer (which defaults to worstCaseDailyWh when buffer=0).
  const effectiveDod = (batteryDodPct ?? 95) / 100;
  const roughBatteryAh = useMemo(
    () => computeBatteryAh(totalWithBuffer, autonomyDays, voltage, effectiveDod, batteryCapacityFactor),
    [totalWithBuffer, autonomyDays, voltage, effectiveDod, batteryCapacityFactor],
  );

  // Use the actual system efficiency derived from the wizard's derating calculation
  // (mount type, tilt, shade risk, temperature from ERA5) when available.
  // Fall back to 0.80 (industry-standard 80% for roof-mounted panels with moderate losses).
  const effectiveEfficiency = systemEfficiency ?? 0.80;

  const roughSolarW = useMemo(
    () => computeSolarInstallW(totalWithBuffer, sunHours, effectiveEfficiency),
    [totalWithBuffer, sunHours, effectiveEfficiency],
  );

  return {
    activeLoads,
    totalDailyWh,
    worstCaseDailyWh,
    totalWithBuffer,
    dailyAh,
    peakLoad: peak,
    acPeak,
    peakHour,
    peakBarIds,
    surgePeak,
    peakAmps,
    roughBatteryAh,
    roughSolarW,
    worstCaseSeason,
  };
}

/* ─────────────────────────────────────────────────────────────────────────────
   Bridge: LoadItem model (/loads page)
───────────────────────────────────────────────────────────────────────────── */

import { type LoadItem } from "@/pages/rig-hub/loads/data";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";

export interface UseLoadItemCalculationsInput {
  dcLoads: LoadItem[];
  acLoads: LoadItem[];
  voltage: number;
  sunHours?: number;
  autonomyDays?: number;
}

export interface UseLoadItemCalculationsResult {
  totalDcWh: number;
  totalAcWh: number;
  totalDailyWh: number;
  totalWithBuffer: number;
  dailyAh: number;
  peakLoad: number;
  peakAmps: number;
  surgePeak: number;
  roughBatteryAh: number;
  roughSolarW: number;
}

/**
 * Energy metrics for the /loads page LoadItem data model.
 *
 * Bridges the LoadItem shape (with qty, enabled, loadCycle, cyclic mode)
 * to the same output metrics as useLoadCalculations so both pages speak
 * the same numbers.
 */
export function useLoadItemCalculations({
  dcLoads,
  acLoads,
  voltage,
  sunHours = 5,
  autonomyDays = 2,
}: UseLoadItemCalculationsInput): UseLoadItemCalculationsResult {
  const totalDcWh = useMemo(
    () => dcLoads.filter((l) => l.enabled).reduce((s, l) => s + calcDailyWh(l), 0),
    [dcLoads],
  );

  const totalAcWh = useMemo(
    () => acLoads.filter((l) => l.enabled).reduce((s, l) => s + calcDailyWh(l), 0),
    [acLoads],
  );

  const totalDailyWh = totalDcWh + totalAcWh;

  const totalWithBuffer = useMemo(
    () => Math.round(totalDailyWh * (1 + DEFAULT_BUFFER_PCT / 100)),
    [totalDailyWh],
  );

  const dailyAh = useMemo(
    () => (voltage > 0 ? Math.round(totalWithBuffer / voltage) : 0),
    [totalWithBuffer, voltage],
  );

  // Worst-case simultaneous peak: sum of all enabled loads at peakWatts × qty
  const peakLoad = useMemo(() => {
    const all = [...dcLoads, ...acLoads].filter((l) => l.enabled);
    return all.reduce((s, l) => s + (l.peakWatts ?? l.watts) * l.qty, 0);
  }, [dcLoads, acLoads]);

  const peakAmps = useMemo(
    () => (voltage > 0 ? Math.round(peakLoad / voltage) : 0),
    [peakLoad, voltage],
  );

  // LoadItem doesn't model startup surge separately — use peak as surge
  const surgePeak = peakLoad;

  // Use the same computeBatteryAh formula as the wizard so /loads page Ah numbers match.
  // Assumes LiFePO4 (95% DoD), no cold-weather penalty (factor=1.0).
  const roughBatteryAh = useMemo(
    () => computeBatteryAh(totalWithBuffer, autonomyDays, voltage, 0.95, 1.0),
    [totalWithBuffer, autonomyDays, voltage],
  );

  // The /loads page doesn't have location profile or setup data available,
  // so we use the industry-standard 80% efficiency for a conservative estimate.
  // This is clearly labelled in the UI as an estimate that improves with Rig Hub setup.
  const roughSolarW = useMemo(
    () => Math.ceil(totalWithBuffer / (sunHours * 0.80)),
    [totalWithBuffer, sunHours],
  );

  return {
    totalDcWh,
    totalAcWh,
    totalDailyWh,
    totalWithBuffer,
    dailyAh,
    peakLoad,
    peakAmps,
    surgePeak,
    roughBatteryAh,
    roughSolarW,
  };
}