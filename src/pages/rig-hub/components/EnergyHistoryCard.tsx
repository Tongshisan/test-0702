import { useMemo, useState } from "react";
import type { EnergyDailyRecord, EnergyHistorySummary } from "@/hooks/useEnergyHistory";

interface Props {
  summary: EnergyHistorySummary;
  records: EnergyDailyRecord[];
  isLoading: boolean;
  isFetching: boolean;
  daysBack: number;
  effectiveDaysBack: number;
  onDaysBackChange: (days: number) => void;
  onRefresh?: () => void;
  onBackfill?: (monthsBack: number) => void;
  backfillProgress?: { completed: number; total: number } | null;
  hasMoreHistory?: boolean;
  onBackfillReadings?: () => void;
}

const TIME_RANGES: Array<{ days: number; label: string }> = [
  { days: 7, label: "7d" },
  { days: 30, label: "30d" },
  { days: 90, label: "90d" },
];

function formatWh(wh: number): string {
  if (wh >= 1000) return `${(wh / 1000).toFixed(1)}kWh`;
  return `${Math.round(wh)}Wh`;
}

function formatAh(ah: number): string {
  if (Math.abs(ah) >= 100) return `${ah.toFixed(0)}Ah`;
  return `${ah.toFixed(1)}Ah`;
}

export default function EnergyHistoryCard({
  summary, records, isLoading, isFetching,
  daysBack, onDaysBackChange,
  onRefresh, onBackfill, backfillProgress, hasMoreHistory,
}: Props) {
  const hasData = records.length > 0;
  const [backfillMonths, setBackfillMonths] = useState(3);

  const barChart = useMemo(() => {
    if (records.length === 0) return null;
    const maxSolar = Math.max(...records.map((r) => r.solar_yield_wh), 1);
    const maxAlt = Math.max(...records.map((r) => r.alternator_charge_wh), 0);
    const maxShore = Math.max(...records.map((r) => r.shore_charge_wh), 0);
    const chartMax = Math.max(maxSolar, maxAlt, maxShore, 1);

    // Show at most 14 bars, picking every Nth record if there are more
    const displayRecords = records.length <= 14
      ? records
      : (() => {
          const step = Math.ceil(records.length / 14);
          return records.filter((_, i) => i % step === 0);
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
  }, [records]);

  // Last day with shunt data
  const lastShuntDay = useMemo(() => {
    return [...records].reverse().find((r) =>
      r.total_charge_ah != null || r.total_discharge_ah != null || r.peak_charge_a != null || r.peak_discharge_a != null
    );
  }, [records]);

  const isBackfilling = backfillProgress != null;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
            <i className="ri-sun-line text-xs" style={{ color: "var(--color-success)" }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Energy History</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>Charge source breakdown</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Time range picker */}
          <div className="flex items-center rounded-lg p-0.5" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
            {TIME_RANGES.map((range) => {
              const isActive = daysBack === range.days;
              const showLabel = isActive ? `${effectiveDaysBack}d` : range.label;
              return (
              <button
                key={range.days}
                onClick={() => onDaysBackChange(range.days)}
                className={`px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                  isActive
                    ? ""
                    : ""
                }`}
                style={isActive
                  ? { background: "var(--color-card)", color: "var(--color-ink)", boxShadow: "0 1px 2px rgba(0,0,0,0.06)" }
                  : { color: "var(--color-ink-muted)" }
                }
              >
                {showLabel}
              </button>
            )})
          </div>

          {/* Sync button */}
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isFetching || isBackfilling}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "color-mix(in srgb, var(--color-build) 8%, transparent)", color: "var(--color-build)", border: "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)" }}
            >
              <i className={`ri-refresh-line text-[9px] ${isFetching ? "animate-spin" : ""}`} />
              {isFetching ? "Syncing..." : "Sync"}
            </button>
          )}
        </div>
      </div>

      <div className="p-4 space-y-4">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-ink-faint)" }} />
          </div>
        ) : !hasData ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <i className="ri-history-line text-xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>No energy history yet</p>
            <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
              Click Sync to fetch historical data from your monitoring device
            </p>
          </div>
        ) : (
          <>
            {/* Bar chart */}
            <div className="rounded-xl p-3" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
              {barChart}
              {/* Legend */}
              <div className="flex items-center justify-center gap-4 mt-3">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-accent)" }} />
                  <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Solar</span>
                </div>
                {summary.weekAlternatorWh > 0 && (
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-warning)" }} />
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Alternator</span>
                  </div>
                )}
                {summary.weekShoreWh > 0 && (
                  <div className="flex items-center gap-1.5">
                    <div className="w-2.5 h-2.5 rounded-sm" style={{ background: "var(--color-accent)" }} />
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Shore</span>
                  </div>
                )}
              </div>
            </div>

            {/* Summary stats */}
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-xl p-3" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Today</p>
                <p className="text-lg font-black tabular-nums" style={{ color: "var(--color-ink)" }}>
                  {formatWh(summary.todayTotalChargeWh)}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  {summary.todaySolarWh > 0 && (
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-accent)" }}>
                      <i className="ri-sun-line text-[7px] mr-0.5" />{formatWh(summary.todaySolarWh)}
                    </span>
                  )}
                  {summary.todayAlternatorWh > 0 && (
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-warning)" }}>
                      <i className="ri-car-line text-[7px] mr-0.5" />{formatWh(summary.todayAlternatorWh)}
                    </span>
                  )}
                  {summary.todayShoreWh > 0 && (
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-accent)" }}>
                      <i className="ri-plug-line text-[7px] mr-0.5" />{formatWh(summary.todayShoreWh)}
                    </span>
                  )}
                </div>
              </div>

              <div className="rounded-xl p-3" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Total ({effectiveDaysBack}d)</p>
                <p className="text-lg font-black tabular-nums" style={{ color: "var(--color-ink)" }}>
                  {formatWh(summary.weekTotalChargeWh)}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  {summary.weekSolarWh > 0 && (
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-accent)" }}>
                      <i className="ri-sun-line text-[7px] mr-0.5" />{formatWh(summary.weekSolarWh)}
                    </span>
                  )}
                  {summary.weekAlternatorWh > 0 && (
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-warning)" }}>
                      <i className="ri-car-line text-[7px] mr-0.5" />{formatWh(summary.weekAlternatorWh)}
                    </span>
                  )}
                  {summary.weekShoreWh > 0 && (
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-accent)" }}>
                      <i className="ri-plug-line text-[7px] mr-0.5" />{formatWh(summary.weekShoreWh)}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* SOC / Voltage / Temp range */}
            <div className="flex items-center gap-4 flex-wrap">
              {summary.weekMinSoc != null && summary.weekMaxSoc != null && (
                <div className="flex items-center gap-1.5">
                  <i className="ri-battery-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                  <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                    SOC: {summary.weekMinSoc}% – {summary.weekMaxSoc}%
                  </span>
                </div>
              )}
              {summary.weekMinVoltage != null && summary.weekMaxVoltage != null && (
                <div className="flex items-center gap-1.5">
                  <i className="ri-flashlight-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                  <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                    V: {summary.weekMinVoltage.toFixed(1)} – {summary.weekMaxVoltage.toFixed(1)}V
                  </span>
                </div>
              )}
              {summary.weekTempMinC != null && summary.weekTempMaxC != null && (
                <div className="flex items-center gap-1.5">
                  <i className="ri-temp-hot-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                  <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                    {summary.weekTempMinC.toFixed(1)}°C – {summary.weekTempMaxC.toFixed(1)}°C
                  </span>
                </div>
              )}
            </div>

            {/* Shunt detail row */}
            {lastShuntDay && (
              <div className="rounded-xl p-3" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Battery Monitor</p>
                <div className="grid grid-cols-3 gap-3">
                  {summary.weekNetAh !== null && (
                    <div>
                      <p className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Net Ah</p>
                      <p className={`text-xs font-black tabular-nums ${summary.weekNetAh >= 0 ? '' : ''}`}
                        style={{ color: summary.weekNetAh >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                        {summary.weekNetAh >= 0 ? "+" : ""}{formatAh(summary.weekNetAh)}
                      </p>
                    </div>
                  )}
                  {summary.weekPeakChargeA != null && (
                    <div>
                      <p className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Peak Charge</p>
                      <p className="text-xs font-black tabular-nums" style={{ color: "var(--color-success)" }}>
                        {summary.weekPeakChargeA.toFixed(1)}A
                      </p>
                    </div>
                  )}
                  {summary.weekPeakDischargeA != null && (
                    <div>
                      <p className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Peak Discharge</p>
                      <p className="text-xs font-black tabular-nums" style={{ color: "var(--color-danger)" }}>
                        {summary.weekPeakDischargeA.toFixed(1)}A
                      </p>
                    </div>
                  )}
                  {summary.weekCycleCount != null && (
                    <div>
                      <p className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Cycles</p>
                      <p className="text-xs font-black tabular-nums" style={{ color: "var(--color-ink)" }}>
                        {summary.weekCycleCount}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Backfill section */}
            {isBackfilling ? (
              <div className="rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-build) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)" }}>
                <div className="flex items-center gap-2 mb-2">
                  <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-build)" }} />
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-build)" }}>
                    Backfilling... {backfillProgress.completed}/{backfillProgress.total} months
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full" style={{ background: "var(--color-surface-border)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{ background: "var(--color-build)", width: `${(backfillProgress.completed / backfillProgress.total) * 100}%` }}
                  />
                </div>
              </div>
            ) : onBackfill ? (
              <div className="rounded-xl p-3" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Backfill:</span>
                  <select
                    value={backfillMonths}
                    onChange={(e) => setBackfillMonths(Number(e.target.value))}
                    className="px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer"
                    style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
                  >
                    <option value={1}>1 month</option>
                    <option value={3}>3 months</option>
                    <option value={6}>6 months</option>
                    <option value={12}>12 months</option>
                  </select>
                  <button
                    onClick={() => onBackfill(backfillMonths)}
                    disabled={isFetching}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "color-mix(in srgb, var(--color-learn) 8%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}
                  >
                    <i className="ri-download-line text-[9px]" />
                    Fetch History
                  </button>
                  {hasMoreHistory && !isFetching && (
                    <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-faint)" }}>
                      More available — click to continue
                    </span>
                  )}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}