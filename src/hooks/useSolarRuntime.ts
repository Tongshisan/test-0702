/**
 * useSolarRuntime — Unified Solar Runtime Hook
 *
 * One hook that computes solar data once using the unified solarRuntime library.
 * Consumed by any page that needs "how much solar will my rig produce" data.
 *
 * For full per-hour physics, use useRigSolarForecast.
 * For quick estimates (trip mode, trip viability), use this hook.
 */

import { useState, useEffect, useCallback } from "react";
import { fetchWeatherForecast, type WeatherForecast } from "@/lib/weatherService";
import {
  calculateSimplifiedDailyYield,
  getSystemPanelWatts,
  getSystemBatteryUsableWh,
  getSystemDailyLoadWh,
  getAlternatorChargeWhPerHour,
  getDailyWhFromV2Loads,
  type SimplifiedDailyYield,
} from "@/lib/solarRuntime";
import type { OffGridSystem } from "@/lib/systemData";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface SolarRuntimeDay {
  date: string;
  psh: number;
  cloudCoverPct: number;
  tempMaxC: number | null;
  yieldWh: number;
  systemEfficiency: number;
  cloudFactor: number;
  tempDerateFactor: number;
  conditionLabel: string;
  conditionColor: string;
  /** Battery SOC delta for this day (positive = charging, negative = draining) */
  battSocDeltaPct: number | null;
}

export interface SolarRuntimeState {
  days: SolarRuntimeDay[];
  today: SolarRuntimeDay | null;
  tomorrow: SolarRuntimeDay | null;
  /** Panel watts for this rig */
  totalPanelW: number;
  /** Usable battery Wh */
  batteryUsableWh: number;
  /** Daily load Wh (from load profile or estimate) */
  dailyLoadWh: number;
  /** Alternator charge per driving hour (Wh/h) */
  alternatorWhPerHour: number;
  loading: boolean;
  error: string | null;
  /** When data was last fetched */
  lastFetchedAt: number | null;
}

// ── Hook ─────────────────────────────────────────────────────────────────────

/** Minimal V2 load shape for solar runtime integration */
interface V2LoadMinimal {
  enabled: boolean;
  watts: number;
  hoursPerDay: number;
  dutyCycle: number;
  qty: number;
  isAc: boolean;
}

export function useSolarRuntime(
  system: OffGridSystem | null,
  lat: number | null,
  lon: number | null,
  options?: {
    dailyLoadWhOverride?: number; // Override the load profile estimate
    drivingHoursPerDay?: number;  // For alternator contribution
    /** V2 LoadInstance array from LoadPlannerRig — used instead of load profile when provided */
    v2Loads?: V2LoadMinimal[];
  },
): SolarRuntimeState {
  const [weather, setWeather] = useState<WeatherForecast | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null);

  const totalPanelW = getSystemPanelWatts(system);
  const batteryUsableWh = getSystemBatteryUsableWh(system);
  // Priority: explicit override > v2Loads > load profile estimate
  const dailyLoadWh = options?.dailyLoadWhOverride
    ?? (options?.v2Loads && options.v2Loads.length > 0 ? getDailyWhFromV2Loads(options.v2Loads) : null)
    ?? getSystemDailyLoadWh(system, system?.id ?? null);
  const alternatorWhPerHour = getAlternatorChargeWhPerHour(system);

  const fetch = useCallback(async () => {
    if (!lat || !lon) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchWeatherForecast(lat, lon);
      setWeather(result);
      setLastFetchedAt(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch weather");
    } finally {
      setLoading(false);
    }
  }, [lat, lon]);

  useEffect(() => { fetch(); }, [fetch]);

  // Compute runtime from weather
  const days: SolarRuntimeDay[] = (weather?.daily ?? []).map((d) => {
    const yieldData: SimplifiedDailyYield = calculateSimplifiedDailyYield(
      totalPanelW,
      d.estimatedPsh,
      system,
      d.cloudCoverPct,
      d.tempMax ?? 25,
    );

    const drivingBonus = (options?.drivingHoursPerDay ?? 0) * alternatorWhPerHour;
    const totalYieldWh = yieldData.yieldWh + drivingBonus;

    let battSocDeltaPct: number | null = null;
    if (batteryUsableWh > 0 && dailyLoadWh > 0) {
      const netWh = totalYieldWh - dailyLoadWh;
      battSocDeltaPct = Math.round((netWh / batteryUsableWh) * 100);
    }

    return {
      date: d.date,
      psh: d.estimatedPsh,
      cloudCoverPct: d.cloudCoverPct,
      tempMaxC: d.tempMax,
      yieldWh: totalYieldWh,
      systemEfficiency: yieldData.systemEfficiency,
      cloudFactor: yieldData.cloudFactor,
      tempDerateFactor: yieldData.tempDerateFactor,
      conditionLabel: d.conditionLabel,
      conditionColor: d.conditionColor,
      battSocDeltaPct,
    };
  });

  return {
    days,
    today: days[0] ?? null,
    tomorrow: days[1] ?? null,
    totalPanelW,
    batteryUsableWh,
    dailyLoadWh,
    alternatorWhPerHour,
    loading,
    error,
    lastFetchedAt,
  };
}