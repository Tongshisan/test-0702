import { useState, useMemo, useEffect, type ReactNode } from "react";
import DevicesTab from "./DevicesTab";
import DarkMonitorDashboard from "@/components/feature/DarkMonitorDashboard";

import {
  type TankInfo,
  type TempInfo,
  type RelayChannel,
  type DeviceStatusInfo,
  type DeviceMetric,
  type ChargingSource,
  type SocBar,
  type CurrentBar,
  type ChargingBar,
  type InverterBar,
  type ShuntBar,
  type HistoryChartData,
  type ChartType,
  type TimeRange,
  type EnergyDailyRecord,
  type EnergyHistorySummary,
  type PowerTrendData,
  type SolarYieldBar,
} from "./charts/types";

import { SocLineChart } from "./charts/SocLineChart";
import { CurrentChart } from "./charts/CurrentChart";
import { ChargingDualChart } from "./charts/ChargingDualChart";
import { InverterDualChart } from "./charts/InverterDualChart";
import { ShuntDualAxisChart } from "./charts/ShuntDualAxisChart";
import { PowerTrendChart } from "./charts/PowerTrendChart";
import { SolarYieldChart } from "./charts/SolarYieldChart";

// Re-export types for backward compatibility
export type {
  TankInfo,
  TempInfo,
  RelayChannel,
  DeviceStatusInfo,
  DeviceMetric,
  ChargingSource,
  SocBar,
  CurrentBar,
  ChargingBar,
  InverterBar,
  ShuntBar,
  HistoryChartData,
  ChartType,
  TimeRange,
  EnergyDailyRecord,
  EnergyHistorySummary,
};

// ─── Chart config ────────────────────────────────────────────────────

const CHART_CONFIG: Record<ChartType, { label: string; icon: string }> = {
  power:    { label: "Power",    icon: "ri-line-chart-line" },
  solar:    { label: "Solar",    icon: "ri-sun-line" },
  shunt:    { label: "Shunt",    icon: "ri-battery-charge-line" },
  current:  { label: "Current",  icon: "ri-arrow-right-line" },
  charging: { label: "Charging", icon: "ri-flashlight-line" },
  inverter: { label: "Inverter", icon: "ri-plug-line" },
  energy:   { label: "Energy",   icon: "ri-sun-line" },
};

const TIME_RANGE_LABELS: Record<TimeRange, string> = {
  "24h": "24 Hours",
  "7d": "7 Days",
  "30d": "30 Days",
  "90d": "90 Days",
};

// ─── Utilities ─────────────────────────────────────────────────────

function getSocColorVar(pct: number): string {
  if (pct >= 80) return "var(--color-success)";
  if (pct >= 40) return "var(--color-warning)";
  return "var(--color-danger)";
}

function getSocColorClass(pct: number): string {
  if (pct >= 80) return "text-success";
  if (pct >= 40) return "text-warning";
  return "text-danger";
}

// ─── SOC Circle ──────────────────────────────────────────────────────

function SocCircle({ soc }: { soc: number | null }) {
  const pct = soc != null ? Math.max(0, Math.min(100, soc)) : 0;
  const colorVar = soc != null ? getSocColorVar(soc) : "var(--color-ink-faint)";
  const colorClass = soc != null ? getSocColorClass(soc) : "text-ink-faint";
  return (
    <div className="relative flex items-center justify-center flex-shrink-0" style={{ width: 140, height: 140 }}>
      <div
        className="w-full h-full rounded-full flex items-center justify-center bg-surface-subtle"
        style={{ border: `6px solid ${colorVar}` }}
      >
        <div className="flex flex-col items-center justify-center">
          <span className={`text-[42px] font-black leading-none tracking-tight tabular-nums ${colorClass}`}>
            {soc != null ? `${Math.round(pct)}%` : "--"}
          </span>
          <span className="text-[10px] font-bold uppercase tracking-[0.3em] mt-1 text-ink-faint">SOC</span>
        </div>
      </div>
    </div>
  );
}

// ─── Stat Tile ───────────────────────────────────────────────────────

type StatAccent = "green" | "amber" | "red" | "neutral" | "cyan" | "blue" | "yellow";

const ACCENT_CLASS: Record<StatAccent, string> = {
  green:   "text-success",
  amber:   "text-warning",
  red:     "text-danger",
  cyan:    "text-primary",
  blue:    "text-secondary",
  yellow:  "text-accent",
  neutral: "text-ink-muted",
};

function StatTile({ label, value, unit, accent, subValue }: {
  label: string; value: string; unit?: string; accent: StatAccent; subValue?: string;
}) {
  return (
    <div className="rounded-xl px-4 py-3.5 flex flex-col justify-center w-full bg-surface-subtle border border-surface-border">
      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-faint">{label}</span>
      <span className={`text-xl font-black mt-1.5 leading-tight tabular-nums ${ACCENT_CLASS[accent]}`}>
        {value}
        {unit && <span className="text-[10px] font-semibold ml-0.5 text-ink-faint">{unit}</span>}
      </span>
      {subValue && <span className="text-[9px] font-semibold leading-tight mt-1 truncate text-ink-faint">{subValue}</span>}
    </div>
  );
}

// ─── Relay Toggle ────────────────────────────────────────────────────

function RelayToggleRow({ channel, onToggle, isToggling, isActive }: {
  channel: RelayChannel;
  onToggle: (deviceId: string, channelId: string, currentState: "on" | "off") => void;
  isToggling: boolean; isActive: boolean;
}) {
  const isOn = channel.state === "on";
  const isUnknown = channel.state === "unknown";
  return (
    <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-surface-subtle border border-surface-border">
      <div className="flex items-center gap-2 min-w-0">
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
          <i className={`text-xs ${isOn ? "ri-lightbulb-flash-line text-warning" : "ri-lightbulb-line text-ink-faint"}`} />
        </div>
        <div className="min-w-0">
          <span className="text-[11px] font-bold block truncate text-ink">{channel.label}</span>
          <span className="text-[8px] font-semibold text-ink-faint">{channel.deviceName}</span>
        </div>
      </div>
      {isUnknown ? (
        <span className="text-[9px] font-semibold text-ink-faint">Unknown</span>
      ) : (
        <button
          onClick={() => onToggle(channel.deviceId, channel.channelId, channel.state as "on" | "off")}
          disabled={isToggling}
          className={`relative w-11 h-6 rounded-full transition-all cursor-pointer flex-shrink-0 disabled:opacity-50 ${isOn ? "bg-accent/40 border-accent/50" : "bg-ink/5 border-surface-border"} border`}
        >
          <div className={`absolute top-0.5 w-5 h-5 rounded-full transition-all shadow-sm ${isOn ? "bg-accent" : "bg-ink-faint"}`} style={{ left: isOn ? "22px" : "2px" }} />
          {isActive && (
            <div className="absolute inset-0 flex items-center justify-center">
              <i className="ri-loader-4-line animate-spin text-[8px] text-white" />
            </div>
          )}
        </button>
      )}
    </div>
  );
}

// ─── History Tab ─────────────────────────────────────────────────────

function HistoryTabContent({
  chartData, timeRange, onTimeRangeChange, activeChartType, onChartTypeChange, historyLoading, currentLoadW,
  latestDeviceMetrics,
  energyRecords, energySummary, energyLoading, energyDaysBack, onBackfill, backfillProgress, hasMoreHistory,
  powerTrendData, solarYieldData, onEnergyDaysBackChange,
}: {
  chartData?: HistoryChartData; timeRange?: TimeRange;
  onTimeRangeChange?: (range: TimeRange) => void;
  activeChartType?: ChartType;
  onChartTypeChange?: (type: ChartType) => void;
  historyLoading?: boolean;
  currentLoadW?: number | null;
  latestDeviceMetrics?: DeviceMetric[];
  energyRecords?: EnergyDailyRecord[];
  energySummary?: EnergyHistorySummary;
  energyLoading?: boolean;
  energyDaysBack?: number;
  onBackfill?: (months: number) => void;
  backfillProgress?: { completed: number; total: number } | null;
  hasMoreHistory?: boolean;
  powerTrendData?: PowerTrendData | null;
  solarYieldData?: SolarYieldBar[] | null;
  onEnergyDaysBackChange?: (days: number) => void;
}) {
  const chartType = activeChartType ?? "power";
  const [hiddenDevices, setHiddenDevices] = useState<Set<string>>(new Set());
  const [chargingViewMode, setChargingViewMode] = useState<"stacked" | "clustered">("stacked");
  const [backfillMonths, setBackfillMonths] = useState(3);

  const toggleDevice = (name: string) => {
    if (name === "__viewMode_stacked__") { setChargingViewMode("stacked"); return; }
    if (name === "__viewMode_clustered__") { setChargingViewMode("clustered"); return; }

    setHiddenDevices(prev => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const data = chartData?.[chartType as keyof HistoryChartData];
  const bars = timeRange === "24h" ? (data as any)?.hourly : (data as any)?.daily;
  const hasData = chartType === "power"
    ? (powerTrendData && powerTrendData.points && powerTrendData.points.length > 0)
    : chartType === "solar"
    ? (solarYieldData && solarYieldData.length > 0)
    : (bars && bars.length > 0);

  const erroredDevices = (latestDeviceMetrics ?? []).filter(
    (dm) => dm.metrics?._error != null
  );

  const chartHeight = 280;

  // Energy bar chart from daily records
  const energyBarChart = useMemo(() => {
    if (!energyRecords || energyRecords.length === 0) return null;
    const maxSolar = Math.max(...energyRecords.map((r) => r.solar_yield_wh), 1);
    const maxAlt = Math.max(...energyRecords.map((r) => r.alternator_charge_wh), 0);
    const maxShore = Math.max(...energyRecords.map((r) => r.shore_charge_wh), 0);
    const chartMax = Math.max(maxSolar, maxAlt, maxShore, 1);

    const displayRecords = energyRecords.length <= 14
      ? energyRecords
      : (() => {
          const step = Math.ceil(energyRecords.length / 14);
          return energyRecords.filter((_, i) => i % step === 0);
        })();

    return (
      <div className="flex items-end gap-1 h-24" style={{ width: "100%" }}>
        {displayRecords.map((r) => {
          const solarH = (r.solar_yield_wh / chartMax) * 100;
          const altH = (r.alternator_charge_wh / chartMax) * 100;
          const shoreH = (r.shore_charge_wh / chartMax) * 100;
          const dateLabel = r.date.slice(5);

          return (
            <div key={r.date} className="flex-1 flex flex-col items-center gap-0.5 min-w-0">
              <div className="flex flex-col-reverse w-full" style={{ height: 96 }}>
                {shoreH > 0.5 && (
                  <div
                    className="w-full rounded-t-sm flex-shrink-0"
                    style={{ height: `${Math.max(shoreH, 0.5)}%`, background: "var(--color-accent)", minHeight: shoreH > 0 ? 2 : 0 }}
                    title={`Shore: ${Math.round(r.shore_charge_wh)}Wh`}
                  />
                )}
                {altH > 0.5 && (
                  <div
                    className="w-full flex-shrink-0"
                    style={{ height: `${Math.max(altH, 0.5)}%`, background: "var(--color-warning)", minHeight: altH > 0 ? 2 : 0 }}
                    title={`Alternator: ${Math.round(r.alternator_charge_wh)}Wh`}
                  />
                )}
                {solarH > 0.5 && (
                  <div
                    className="w-full rounded-t-sm flex-shrink-0"
                    style={{ height: `${Math.max(solarH, 0.5)}%`, background: "var(--color-accent)", minHeight: solarH > 0 ? 2 : 0 }}
                    title={`Solar: ${Math.round(r.solar_yield_wh)}Wh`}
                  />
                )}
              </div>
              <span className="text-[8px] font-semibold whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                {dateLabel}
              </span>
            </div>
          );
        })}
      </div>
    );
  }, [energyRecords]);

  const lastShuntDay = useMemo(() => {
    if (!energyRecords) return null;
    return [...energyRecords].reverse().find((r) =>
      r.total_charge_ah != null || r.total_discharge_ah != null || r.peak_charge_a != null || r.peak_discharge_a != null
    );
  }, [energyRecords]);

  const isBackfilling = backfillProgress != null;

  function formatWh(wh: number): string {
    if (wh >= 1000) return `${(wh / 1000).toFixed(1)}kWh`;
    return `${Math.round(wh)}Wh`;
  }

  function formatAh(ah: number): string {
    if (Math.abs(ah) >= 100) return `${ah.toFixed(0)}Ah`;
    return `${ah.toFixed(1)}Ah`;
  }

  return (
    <div className="space-y-3 min-h-[400px]">
      {erroredDevices.length > 0 && (
        <div className="rounded-lg p-3 border border-danger/20 bg-danger/5">
          <div className="flex items-center gap-2 mb-2">
            <i className="ri-close-circle-line text-xs text-danger" />
            <span className="text-[11px] font-bold text-danger">{erroredDevices.length} device{erroredDevices.length > 1 ? "s" : ""} reporting errors</span>
          </div>
          <div className="space-y-1.5">
            {erroredDevices.map((dm) => (
              <div key={dm.deviceId} className="flex items-start gap-2 text-[10px]">
                <span className="font-bold text-ink">{dm.name}</span>
                <span className="text-danger">{dm.metrics._error as string}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {onChartTypeChange && (
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-surface-subtle">
          {(Object.keys(CHART_CONFIG) as ChartType[]).map((type) => (
            <button key={type} onClick={() => onChartTypeChange(type)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[10px] font-bold whitespace-nowrap transition-all ${
                chartType === type ? "bg-surface-muted text-ink" : "bg-transparent text-ink-muted"
              } cursor-pointer`}>
              <i className={`${CHART_CONFIG[type].icon} text-[9px]`} />
              {CHART_CONFIG[type].label}
            </button>
          ))}
        </div>
      )}

      {onTimeRangeChange && timeRange && (
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-surface-subtle">
          {(["24h", "7d", "30d", "90d"] as TimeRange[]).map((r) => (
            <button key={r} onClick={() => {
              onTimeRangeChange(r);
              const days = r === "24h" ? 7 : r === "7d" ? 7 : r === "30d" ? 30 : 90;
              onEnergyDaysBackChange?.(days);
            }}
              className={`flex-1 py-1.5 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all ${timeRange === r ? "bg-surface-muted text-ink" : "bg-transparent text-ink-muted"}`}>
              {TIME_RANGE_LABELS[r]}
            </button>
          ))}
        </div>
      )}

      {/* Energy chart (for all ranges) */}
      {chartType === "energy" && (
        <div className="space-y-3">
          {energyLoading ? (
            <div className="flex items-center justify-center py-6 min-h-[200px]">
              <i className="ri-loader-4-line animate-spin text-lg text-ink-faint" />
            </div>
          ) : !energyRecords || energyRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center min-h-[200px]">
              <i className="ri-history-line text-xl mb-2 text-ink-faint" />
              <p className="text-[11px] font-semibold text-ink-muted">No energy history yet</p>
              <p className="text-[9px] mt-1 text-ink-faint">
                Click Sync or Backfill to fetch historical data from your monitoring device
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-xl p-3 bg-surface-subtle border border-surface-border">
                {energyBarChart}
                <div className="flex items-center justify-center gap-4 mt-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-accent)" }} />
                    <span className="text-[9px] font-semibold text-ink-muted">Solar</span>
                  </div>
                  {(energySummary?.weekAlternatorWh ?? 0) > 0 && (
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-warning)" }} />
                      <span className="text-[9px] font-semibold text-ink-muted">Alternator</span>
                    </div>
                  )}
                  {(energySummary?.weekShoreWh ?? 0) > 0 && (
                    <div className="flex items-center gap-1.5">
                      <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-accent)" }} />
                      <span className="text-[9px] font-semibold text-ink-muted">Shore</span>
                    </div>
                  )}
                </div>
              </div>

              {energySummary && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl p-3 bg-surface-subtle border border-surface-border">
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-1 text-ink-faint">Today</p>
                    <p className="text-lg font-black tabular-nums text-ink">
                      {formatWh(energySummary.todayTotalChargeWh)}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      {energySummary.todaySolarWh > 0 && (
                        <span className="text-[9px] font-semibold" style={{ color: "var(--color-accent)" }}>
                          <i className="ri-sun-line text-[7px] mr-0.5" />{formatWh(energySummary.todaySolarWh)}
                        </span>
                      )}
                      {energySummary.todayAlternatorWh > 0 && (
                        <span className="text-[9px] font-semibold" style={{ color: "var(--color-warning)" }}>
                          <i className="ri-car-line text-[7px] mr-0.5" />{formatWh(energySummary.todayAlternatorWh)}
                        </span>
                      )}
                      {energySummary.todayShoreWh > 0 && (
                        <span className="text-[9px] font-semibold" style={{ color: "var(--color-accent)" }}>
                          <i className="ri-plug-line text-[7px] mr-0.5" />{formatWh(energySummary.todayShoreWh)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl p-3 bg-surface-subtle border border-surface-border">
                    <p className="text-[9px] font-bold uppercase tracking-wider mb-1 text-ink-faint">Total ({effectiveEnergyDaysBack ?? energyDaysBack ?? 7}d)</p>
                    <p className="text-lg font-black tabular-nums text-ink">
                      {formatWh(energySummary.weekTotalChargeWh)}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      {energySummary.weekSolarWh > 0 && (
                        <span className="text-[9px] font-semibold" style={{ color: "var(--color-accent)" }}>
                          <i className="ri-sun-line text-[7px] mr-0.5" />{formatWh(energySummary.weekSolarWh)}
                        </span>
                      )}
                      {energySummary.weekAlternatorWh > 0 && (
                        <span className="text-[9px] font-semibold" style={{ color: "var(--color-warning)" }}>
                          <i className="ri-car-line text-[7px] mr-0.5" />{formatWh(energySummary.weekAlternatorWh)}
                        </span>
                      )}
                      {energySummary.weekShoreWh > 0 && (
                        <span className="text-[9px] font-semibold" style={{ color: "var(--color-accent)" }}>
                          <i className="ri-plug-line text-[7px] mr-0.5" />{formatWh(energySummary.weekShoreWh)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {energySummary && (
                <div className="flex items-center gap-4 flex-wrap">
                  {energySummary.weekMinSoc != null && energySummary.weekMaxSoc != null && (
                    <div className="flex items-center gap-1.5">
                      <i className="ri-battery-line text-[10px] text-ink-faint" />
                      <span className="text-[10px] font-semibold text-ink-muted">
                        SOC: {energySummary.weekMinSoc}% – {energySummary.weekMaxSoc}%
                      </span>
                    </div>
                  )}
                  {energySummary.weekMinVoltage != null && energySummary.weekMaxVoltage != null && (
                    <div className="flex items-center gap-1.5">
                      <i className="ri-flashlight-line text-[10px] text-ink-faint" />
                      <span className="text-[10px] font-semibold text-ink-muted">
                        V: {energySummary.weekMinVoltage.toFixed(1)} – {energySummary.weekMaxVoltage.toFixed(1)}V
                      </span>
                    </div>
                  )}
                  {energySummary.weekTempMinC != null && energySummary.weekTempMaxC != null && (
                    <div className="flex items-center gap-1.5">
                      <i className="ri-temp-hot-line text-[10px] text-ink-faint" />
                      <span className="text-[10px] font-semibold text-ink-muted">
                        {energySummary.weekTempMinC.toFixed(1)}°C – {energySummary.weekTempMaxC.toFixed(1)}°C
                      </span>
                    </div>
                  )}
                </div>
              )}

              {lastShuntDay && energySummary && (
                <div className="rounded-xl p-3 bg-surface-subtle border border-surface-border">
                  <p className="text-[9px] font-bold uppercase tracking-wider mb-2 text-ink-faint">Battery Monitor</p>
                  <div className="grid grid-cols-3 gap-3">
                    {energySummary.weekNetAh !== null && (
                      <div>
                        <p className="text-[9px] font-bold text-ink-faint">Net Ah</p>
                        <p className={`text-xs font-black tabular-nums`}
                          style={{ color: energySummary.weekNetAh >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                          {energySummary.weekNetAh >= 0 ? "+" : ""}{formatAh(energySummary.weekNetAh)}
                        </p>
                      </div>
                    )}
                    {energySummary.weekPeakChargeA != null && (
                      <div>
                        <p className="text-[9px] font-bold text-ink-faint">Peak Charge</p>
                        <p className="text-xs font-black tabular-nums" style={{ color: "var(--color-success)" }}>
                          {energySummary.weekPeakChargeA.toFixed(1)}A
                        </p>
                      </div>
                    )}
                    {energySummary.weekPeakDischargeA != null && (
                      <div>
                        <p className="text-[9px] font-bold text-ink-faint">Peak Discharge</p>
                        <p className="text-xs font-black tabular-nums" style={{ color: "var(--color-danger)" }}>
                          {energySummary.weekPeakDischargeA.toFixed(1)}A
                        </p>
                      </div>
                    )}
                    {energySummary.weekCycleCount != null && (
                      <div>
                        <p className="text-[9px] font-bold text-ink-faint">Cycles</p>
                        <p className="text-xs font-black tabular-nums text-ink">
                          {energySummary.weekCycleCount}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {isBackfilling ? (
                <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-build) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)" }}>
                  <div className="flex items-center gap-2 mb-2">
                    <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-build)" }} />
                    <span className="text-[10px] font-bold" style={{ color: "var(--color-build)" }}>
                      Backfilling... {backfillProgress!.completed}/{backfillProgress!.total} months
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-border">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ background: "var(--color-build)", width: `${(backfillProgress!.completed / backfillProgress!.total) * 100}%` }}
                    />
                  </div>
                </div>
              ) : onBackfill ? (
                <div className="rounded-xl p-3 bg-surface-subtle border border-surface-border">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-semibold text-ink-muted">Backfill:</span>
                    <select
                      value={backfillMonths}
                      onChange={(e) => setBackfillMonths(Number(e.target.value))}
                      className="px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer bg-card border border-surface-border text-ink"
                    >
                      <option value={1}>1 month</option>
                      <option value={3}>3 months</option>
                      <option value={6}>6 months</option>
                      <option value={12}>12 months</option>
                    </select>
                    <button
                      onClick={() => onBackfill(backfillMonths)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                      style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}
                    >
                      <i className="ri-download-line text-[9px]" />
                      Fetch History
                    </button>
                    {hasMoreHistory && (
                      <span className="text-[9px] font-semibold text-ink-faint">
                        More available — click to continue
                      </span>
                    )}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </div>
      )}

      {/* Non-energy charts */}
      {chartType !== "energy" && (
        <>
          {!hasData && !historyLoading ? (
            <div className="flex flex-col items-center justify-center py-10 text-center min-h-[300px]">
              <i className="ri-history-line text-2xl mb-2 text-ink-faint" />
              <span className="text-[11px] font-semibold text-ink-muted">No history yet</span>
              <span className="text-[9px] mt-1 text-ink-faint">Readings appear after monitoring is connected</span>
            </div>
          ) : (
            <div className="rounded-lg p-3 bg-surface-subtle border border-surface-border">
              {historyLoading ? (
                <div className="flex items-center justify-center py-6 min-h-[300px]">
                  <i className="ri-loader-4-line animate-spin text-lg text-ink-faint" />
                </div>
              ) : (
                <>
                  {chartType === "power" && powerTrendData && (
                    <PowerTrendChart data={powerTrendData} height={chartHeight} />
                  )}
                  {chartType === "solar" && solarYieldData && solarYieldData.length > 0 && (
                    <SolarYieldChart bars={solarYieldData} height={chartHeight} />
                  )}
                  {chartType === "shunt" && bars && <ShuntDualAxisChart bars={bars as ShuntBar[]} height={chartHeight} />}
                  {chartType === "current" && bars && <CurrentChart bars={bars as CurrentBar[]} height={chartHeight} />}
                  {chartType === "charging" && bars && (
                    <ChargingDualChart bars={bars as ChargingBar[]} height={chartHeight} hiddenDevices={hiddenDevices} onToggleDevice={toggleDevice} viewMode={chargingViewMode} />
                  )}
                  {chartType === "inverter" && bars && (
                    <InverterDualChart bars={bars as InverterBar[]} height={chartHeight} currentLoadW={currentLoadW} />
                  )}
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── Remote Tab ──────────────────────────────────────────────────────

function RemoteTabContent({ relayChannels, onToggleRelay, isToggling, togglingChannelId, deviceMetrics }: {
  relayChannels: RelayChannel[];
  onToggleRelay: (deviceId: string, channelId: string, currentState: "on" | "off") => void;
  isToggling: boolean; togglingChannelId: string | null;
  deviceMetrics?: DeviceMetric[];
}) {
  if (relayChannels.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center min-h-[400px]">
        <i className="ri-router-line text-2xl mb-2 text-ink-faint" />
        <span className="text-[11px] font-semibold text-ink-muted">No controllable devices found</span>
        <span className="text-[9px] mt-1 text-ink-faint">Connect a Smart Relay or Distribution Box to control loads remotely</span>
      </div>
    );
  }

  const controllableDevices = (deviceMetrics ?? []).filter(dm => {
    const cat = (dm.category ?? "").toLowerCase();
    const hasRelays = dm.relays && dm.relays.length > 0;
    return hasRelays || cat.includes("smart distribution") || cat.includes("distribution box") || cat.includes("relay") || cat.includes("switch panel") || cat.includes("auxiliary control");
  });

  const controllableRelayChannels = relayChannels.filter(ch => controllableDevices.some(d => d.deviceId === ch.deviceId));

  if (controllableRelayChannels.length === 0 && controllableDevices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-10 text-center min-h-[400px]">
        <i className="ri-router-line text-2xl mb-2 text-ink-faint" />
        <span className="text-[11px] font-semibold text-ink-muted">No controllable devices found</span>
        <span className="text-[9px] mt-1 text-ink-faint">Connect a Smart Relay or Distribution Box to control loads remotely</span>
      </div>
    );
  }

  return (
    <div className="space-y-2 max-h-[420px] overflow-y-auto min-h-[300px]">
      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-faint">Remote Control</span>
      {controllableRelayChannels.length > 0 && (
        <div className="space-y-1.5">
          {controllableRelayChannels.map((ch) => (
            <RelayToggleRow key={`${ch.deviceId}-${ch.channelId}`} channel={ch} onToggle={onToggleRelay} isToggling={isToggling} isActive={togglingChannelId === ch.channelId} />
          ))}
        </div>
      )}
      {controllableDevices.map((dm) => {
        const deviceRelays = relayChannels.filter(ch => ch.deviceId === dm.deviceId);
        if (deviceRelays.length > 0) return null;
        return (
          <div key={dm.deviceId} className="rounded-xl overflow-hidden bg-surface-subtle border border-surface-border">
            <div className="flex items-center justify-between px-3 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className={`w-2 h-2 rounded-full flex-shrink-0 ${dm.online ? "bg-success" : "bg-danger"}`} />
                <div className="min-w-0">
                  <span className="text-[11px] font-bold block truncate text-ink">{dm.name || "Unknown"}</span>
                  <span className="text-[8px] font-semibold text-ink-faint">{dm.category}</span>
                </div>
              </div>
              <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap ${dm.online ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>
                {dm.online ? "Online" : "Offline"}
              </span>
            </div>
            <div className="px-3 pb-2.5">
              <div className="border-t border-surface-border pt-2">
                <span className="text-[8px] font-semibold text-ink-faint">
                  <i className="ri-information-line text-[8px] mr-0.5" />
                  No relay channels configured — pair relays in DC Home app
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Props ───────────────────────────────────────────────────────────

interface Props {
  socPercent: number | null;
  pvPowerW: number | null;
  acLoadW: number | null;
  dcLoadW: number | null;
  batteryVoltage: number | null;
  batteryCurrent: number | null;
  batteryPowerW: number | null;
  dailyYieldWh: number | null;
  batteryTempC: number | null;
  chargeState: string | null;
  providerLabel: string;
  isLive: boolean;
  batteryCapacityAh: number | null;
  batteryChemistry?: string | null;
  tankLevels: TankInfo[];
  tempReadings: TempInfo[];
  chargingSources?: ChargingSource[];
  relayChannels?: RelayChannel[];
  onToggleRelay?: (deviceId: string, channelId: string, currentState: "on" | "off") => void;
  isToggling?: boolean;
  togglingChannelId?: string | null;
  deviceStatuses?: DeviceStatusInfo[];
  deviceMetrics?: DeviceMetric[];
  timeRange?: TimeRange;
  onTimeRangeChange?: (range: TimeRange) => void;
  historyLoading?: boolean;
  chartData?: HistoryChartData;
  probeButton?: ReactNode;
  powerTrendData?: PowerTrendData | null;
  solarYieldData?: SolarYieldBar[] | null;
  onRefresh?: () => void;
  isFetching?: boolean;
  lastRecordedAt?: string | null;
  energyRecords?: EnergyDailyRecord[];
  energySummary?: EnergyHistorySummary;
  energyLoading?: boolean;
  energyDaysBack?: number;
  effectiveEnergyDaysBack?: number;
  onEnergyDaysBackChange?: (days: number) => void;
  onBackfill?: (monthsBack: number) => void;
  backfillProgress?: { completed: number; total: number } | null;
  hasMoreHistory?: boolean;
}

// ─── Main Component ──────────────────────────────────────────────────

export default function BatteryMonitorDisplay({
  socPercent, pvPowerW, acLoadW, dcLoadW: _dcLoadW, batteryVoltage, batteryCurrent, batteryPowerW, dailyYieldWh,
  batteryTempC, chargeState: _chargeState, providerLabel: _providerLabel, isLive, batteryCapacityAh, tankLevels, tempReadings,
  chargingSources, relayChannels = [], onToggleRelay, isToggling = false, togglingChannelId = null,
  deviceStatuses, deviceMetrics: _deviceMetrics,
  batteryChemistry,
  timeRange, onTimeRangeChange, historyLoading, chartData,
  probeButton,
  powerTrendData,
  solarYieldData,
  onRefresh, isFetching, lastRecordedAt,
  energyRecords, energySummary, energyLoading, energyDaysBack, effectiveEnergyDaysBack, onEnergyDaysBackChange, onBackfill, backfillProgress, hasMoreHistory,
}: Props) {
  const [now, setNow] = useState(() => new Date());
  const [activeTab, setActiveTab] = useState<"monitor" | "devices" | "history" | "remote">("monitor");
  const [activeChartType, setActiveChartType] = useState<ChartType>("power");

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(interval);
  }, []);

  const totalChargingW = useMemo(() => {
    let w = 0;
    if (pvPowerW != null && pvPowerW > 0) w += pvPowerW;
    const sourceTotal = chargingSources ? chargingSources.reduce((sum, s) => sum + (s.watts > 0 ? s.watts : 0), 0) : 0;
    return Math.max(w, sourceTotal) > 0 ? Math.max(w, sourceTotal) : null;
  }, [pvPowerW, chargingSources]);

  const timeEstimate = useMemo(() => {
    const soc = socPercent;
    const voltage = batteryVoltage ?? 12.8;
    const capacityAh = batteryCapacityAh ?? 100;
    const totalWh = voltage * capacityAh;
    const power = batteryCurrent != null && batteryVoltage != null ? batteryCurrent * batteryVoltage : batteryPowerW;
    if (soc == null || power == null || Math.abs(power) < 0.1) return null;
    if (power > 0) {
      const remainingWh = ((100 - soc) / 100) * totalWh;
      const hours = remainingWh / power;
      if (hours > 99) { const days = Math.floor(hours / 24); return { label: "To Full", value: `${days}d ${Math.floor(hours % 24)}h`, isCharging: true }; }
      return { label: "To Full", value: `${Math.floor(hours)}h ${Math.round((hours - Math.floor(hours)) * 60)}m`, isCharging: true };
    } else {
      const remainingWh = (soc / 100) * totalWh;
      const hours = remainingWh / Math.abs(power);
      if (hours > 99) { const days = Math.floor(hours / 24); return { label: "To Empty", value: `${days}d ${Math.floor(hours % 24)}h`, isCharging: false }; }
      return { label: "To Empty", value: `${Math.floor(hours)}h ${Math.round((hours - Math.floor(hours)) * 60)}m`, isCharging: false };
    }
  }, [socPercent, batteryVoltage, batteryCurrent, batteryPowerW, batteryCapacityAh]);

  const tabs = [
    { key: "monitor" as const, label: "Monitor", icon: "ri-pulse-line" },
    { key: "devices" as const, label: "Devices", icon: "ri-cpu-line" },
    { key: "history" as const, label: "History", icon: "ri-history-line" },
    { key: "remote" as const, label: "Remote", icon: "ri-remote-control-line" },
  ];

  const fmtTime = (d: Date) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: true });

  return (
    <div className="w-full rounded-2xl overflow-hidden bg-surface border border-surface-border">
      <div className="flex items-center justify-between px-4 pt-4 pb-1">
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-surface-subtle">
          {tabs.map((tab) => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all ${activeTab === tab.key ? "bg-surface-muted text-ink" : "bg-transparent text-ink-muted"}`}>
              <i className={`${tab.icon} text-[10px]`} />{tab.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          {probeButton}
          {isLive ? (
            <div className="flex items-center gap-1.5">
              <div className="relative w-2 h-2">
                <div className="absolute inset-0 rounded-full animate-ping opacity-60 bg-success" />
                <div className="relative w-2 h-2 rounded-full bg-success" />
              </div>
              <span className="text-[8px] font-black uppercase tracking-wider text-success">Live</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-danger" />
              <span className="text-[8px] font-black uppercase tracking-wider text-danger">Offline</span>
            </div>
          )}
          <span className="text-[9px] font-semibold tabular-nums text-ink-muted">{fmtTime(now)}</span>
        </div>
      </div>

      <div className="p-4 pt-2">
        {activeTab === "monitor" && (
          <DarkMonitorDashboard
            socPercent={socPercent}
            pvPowerW={pvPowerW}
            acLoadW={acLoadW}
            dcLoadW={_dcLoadW ?? null}
            batteryVoltage={batteryVoltage}
            batteryCurrent={batteryCurrent}
            batteryPowerW={batteryPowerW}
            dailyYieldWh={dailyYieldWh}
            batteryTempC={batteryTempC}
            chargeState={_chargeState}
            isLive={isLive}
            batteryCapacityAh={batteryCapacityAh}
            batteryChemistry={batteryChemistry}
            chargingSources={chargingSources}
            deviceMetrics={_deviceMetrics}
            tomorrowWh={null}
            onRefresh={onRefresh}
            isFetching={isFetching}
            lastRecordedAt={lastRecordedAt}
          />
        )}
        {activeTab === "devices" && (
          <DevicesTab
            deviceStatuses={deviceStatuses}
            deviceMetrics={_deviceMetrics}
            tankLevels={tankLevels}
            tempReadings={tempReadings}
            batteryVoltage={batteryVoltage}
            batteryCurrent={batteryCurrent}
            socPercent={socPercent}
            acLoadW={acLoadW}
          />
        )}
        {activeTab === "history" && (
          <HistoryTabContent chartData={chartData}
            timeRange={timeRange} onTimeRangeChange={onTimeRangeChange}
            activeChartType={activeChartType} onChartTypeChange={setActiveChartType}
            historyLoading={historyLoading} currentLoadW={acLoadW} latestDeviceMetrics={_deviceMetrics}
            energyRecords={energyRecords} energySummary={energySummary} energyLoading={energyLoading}
            energyDaysBack={energyDaysBack} onBackfill={onBackfill} backfillProgress={backfillProgress}
            hasMoreHistory={hasMoreHistory}
            powerTrendData={powerTrendData}
            solarYieldData={solarYieldData}
            onEnergyDaysBackChange={onEnergyDaysBackChange}
          />
        )}
        {activeTab === "remote" && (
          <RemoteTabContent relayChannels={relayChannels} onToggleRelay={onToggleRelay ?? (() => {})} isToggling={isToggling} togglingChannelId={togglingChannelId} deviceMetrics={_deviceMetrics} />
        )}
      </div>
    </div>
  );
}