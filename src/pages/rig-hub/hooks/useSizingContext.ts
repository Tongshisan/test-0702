import { useMemo } from "react";
import { type OffGridSystem, type LocationProfile } from "@/lib/systemData";
import { systemTotalBatteryAh, systemTotalSolarW } from "@/lib/componentsBridge";
import { getEffectiveSystemEfficiency } from "@/lib/solarRuntime";
import { CHEMISTRY_DOD } from "@/lib/solarEngine";

interface SeasonIntelLike {
  era5SunHours: Record<string, number>;
}

export interface SizingContext {
  totalAh: number;
  totalSolarW: number;
  batteryWh: number;
  usableWh: number;
  sunHours: number;
  worstSunHours: number;
  solarWh: number;
  worstSolarWh: number;
  netDrain: number;
  worstNetDrain: number;
  autonomyDays: number;
  worstAutonomyDays: number;
  coverage: number;
  worstCoverage: number;
  hasBattery: boolean;
  hasSolar: boolean;
  hasLoads: boolean;
}

export function useSizingContext(
  system: OffGridSystem,
  activeProfile: LocationProfile | null,
  dailyWh: number,
  seasonIntel: SeasonIntelLike,
): SizingContext {
  return useMemo(() => {
    const totalAh = systemTotalBatteryAh(system);
    const totalSolarW = systemTotalSolarW(system);
    const batteryWh = totalAh * system.voltage;
    // Use CHEMISTRY_DOD from the unified engine instead of inline hardcode
    const dodPct = (() => {
      const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
      const chem = (ai?.batteries?.[0]?.chemistry ?? system.existingComponents?.battery?.chemistry ?? "lifepo4").toLowerCase();
      const key = chem as keyof typeof CHEMISTRY_DOD;
      return CHEMISTRY_DOD[key]?.dodPct ?? 95;
    })();
    const usableWh = batteryWh * dodPct / 100;
    const sunHours = activeProfile?.avgSunHours ?? 5;
    const era5WinterPsh = seasonIntel.era5SunHours["winter"] ?? null;
    const worstSunHours = era5WinterPsh != null
      ? era5WinterPsh
      : activeProfile?.avgSunHours != null ? Math.max(0, activeProfile.avgSunHours * 0.5) : 2.5;
    // Use actual system efficiency from the derating engine instead of hardcoded 0.8
    const sysEff = getEffectiveSystemEfficiency(system);
    const systemRetention = sysEff.combined;
    const solarWh = totalSolarW * sunHours * systemRetention;
    const worstSolarWh = totalSolarW * worstSunHours * systemRetention;
    const netDrain = dailyWh > 0 ? Math.max(0, dailyWh - solarWh) : 0;
    const worstNetDrain = dailyWh > 0 ? Math.max(0, dailyWh - worstSolarWh) : 0;
    const autonomyDays = netDrain > 0 ? usableWh / netDrain : dailyWh > 0 ? Infinity : 0;
    const worstAutonomyDays = worstNetDrain > 0 ? usableWh / worstNetDrain : dailyWh > 0 ? Infinity : 0;
    const coverage = dailyWh > 0 ? Math.round((solarWh / dailyWh) * 100) : 0;
    const worstCoverage = dailyWh > 0 ? Math.round((worstSolarWh / dailyWh) * 100) : 0;
    return {
      totalAh, totalSolarW, batteryWh, usableWh, sunHours, worstSunHours,
      solarWh, worstSolarWh, netDrain, worstNetDrain,
      autonomyDays, worstAutonomyDays, coverage, worstCoverage,
      hasBattery: totalAh > 0, hasSolar: totalSolarW > 0, hasLoads: dailyWh > 0,
    };
  }, [system, activeProfile, dailyWh, seasonIntel.era5SunHours]);
}