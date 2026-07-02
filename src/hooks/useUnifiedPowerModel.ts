import { useMemo } from "react";
import type { OffGridSystem } from "@/lib/systemData";
import type { LiveReading } from "@/hooks/useLiveMonitoring";
import type { HourlySolarSlot } from "@/hooks/useRigSolarForecast";
import { getEffectiveComponents } from "@/lib/componentsBridge";
import { computeUnifiedPowerModel, type UnifiedPowerModel } from "@/lib/powerModel";

interface UseUnifiedPowerModelOptions {
  rig: OffGridSystem | null;
  liveReading: LiveReading | null;
  isMonitoringConnected: boolean;
  solarHourlyToday: HourlySolarSlot[];
  solarToday: { totalWh: number } | null;
  dailyLoadWh: number;
  dcWh: number;
  acWh: number;
  peakAcW: number;
  batteryAh: number;
  batteryWh: number;
  voltage: number;
  latestSoc: number | null;
  /** Current hour in rig timezone (0-23). Falls back to browser local if not provided. */
  rigHour?: number;
  // Standby mode
  standbyActive?: boolean;
  standbyOverrides?: Record<string, { enabled: boolean; hoursPerDay?: number }>;
}

export function useUnifiedPowerModel(opts: UseUnifiedPowerModelOptions): UnifiedPowerModel {
  const ec = opts.rig ? getEffectiveComponents(opts.rig) : null;
  const nowHour = opts.rigHour ?? new Date().getHours();

  return useMemo(() => {
    return computeUnifiedPowerModel({
      ...opts,
      ec: ec as Record<string, unknown> | null,
    });
  }, [
    opts.rig,
    opts.liveReading?.pv_power_w,
    opts.liveReading?.ac_load_w,
    opts.liveReading?.dc_load_w,
    opts.liveReading?.battery_power_w,
    opts.liveReading?.battery_voltage,
    opts.liveReading?.soc_percent,
    opts.isMonitoringConnected,
    opts.solarHourlyToday,
    opts.solarToday?.totalWh,
    opts.dailyLoadWh,
    opts.dcWh,
    opts.acWh,
    opts.peakAcW,
    opts.batteryAh,
    opts.batteryWh,
    opts.voltage,
    opts.latestSoc,
    opts.standbyActive,
    opts.standbyOverrides,
    ec,
    nowHour,
    opts.rigHour,
  ]);
}