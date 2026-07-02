/**
 * PowerOutlook — 24h Power Outlook
 *
 * Merges solar forecast yield bars + SOC trajectory into one chart.
 * Shows:
 *  - Hourly solar yield bars (W) based on physics engine forecast
 *  - SOC trajectory line overlay
 *  - Net power zones (charging green / discharging red)
 *  - Key stats: peak solar hour, hours until empty, net daily balance
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { UnifiedPowerModel } from "@/lib/powerModel";

interface Props {
  powerModel: UnifiedPowerModel;
  batteryWh: number;
  batteryChemistry: string | null;
  hasSolar: boolean;
  hasBattery: boolean;
  panelWatts: number;
}

function fmtHour(h: number): string {
  const hr = h % 24;
  if (hr === 0) return "12am";
  if (hr < 12) return `${hr}am`;
  if (hr === 12) return "12pm";
  return `${hr - 12}pm`;
}

export default function PowerOutlook({
  powerModel,
  batteryWh,
  batteryChemistry,
  hasSolar,
  hasBattery,
  panelWatts,
}: Props) {
  const navigate = useNavigate();

  const hourly = powerModel.hourlyForecast;
  const usablePct = batteryChemistry === "lifepo4" ? 0.9 : 0.5;
  const usableWh = batteryWh * usablePct;

  const chartData = useMemo(() => {
    if (!hourly || hourly.length === 0) return [];
    return hourly.map((s) => ({
      hour: s.hour,
      solarW: s.solarW,
      netW: s.netToBatteryW,
      soc: s.soc,
      status: s.status,
      dcLoadW: s.dcLoadW,
      acLoadW: s.acLoadW,
    }));
  }, [hourly]);

  if (chartData.length < 2) return null;

  const maxSolarW = Math.max(...chartData.map((d) => d.solarW), 1);
  const maxNetW = Math.max(...chartData.map((d) => Math.abs(d.netW)), 1);
  const minSoc = Math.min(...chartData.map((d) => d.soc));
  const maxSoc = Math.max(...chartData.map((d) => d.soc));
  const startSoc = chartData[0]?.soc ?? 50;
  const finalSoc = chartData[chartData.length - 1]?.soc ?? startSoc;
  const socDelta = finalSoc - startSoc;

  const peakSolar = chartData.reduce((best, d) => (d.solarW > best.solarW ? d : best), chartData[0]);
  const totalSolarWh = chartData.reduce((s, d) => s + d.solarW, 0);
  const totalLoadWh = chartData.reduce((s, d) => s + d.dcLoadW + d.acLoadW, 0);
  const netDailyWh = totalSolarWh - totalLoadWh;

  const hoursUntilEmpty = !hasSolar && totalLoadWh > 0 && usableWh > 0
    ? Math.round((startSoc / 100) * usableWh / (totalLoadWh / chartData.length) * 10) / 10
    : null;

  const lineColor = finalSoc >= 70 ? "var(--color-success)" : finalSoc >= 40 ? "var(--color-warning)" : "var(--color-danger)";
  const deltaColor = socDelta >= 0 ? "var(--color-success)" : "var(--color-danger)";

  // Chart dimensions
  const svgW = 400;
  const svgH = 120;
  const padX = 8;
  const padY = 8;
  const chartW = svgW - padX * 2;
  const chartH = svgH - padY * 2;
  const barWidth = (chartW / chartData.length) * 0.6;
  const barGap = (chartW / chartData.length) * 0.4;

  // SOC line points
  const socPoints = chartData.map((d, i) => {
    const x = padX + (i / (chartData.length - 1)) * chartW;
    const y = padY + chartH - ((d.soc / 100) * chartH);
    return `${x},${y}`;
  });
  const socPath = `M ${socPoints.join(" L ")}`;

  return (
    <div className="rounded-2xl border overflow-hidden mb-5"
      style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
    >
      {/* Header */}
      <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
            <i className="ri-sun-cloudy-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--dash-text)" }}>24h Power Outlook</p>
            <p className="text-[10px]" style={{ color: "var(--dash-muted)" }}>
              Solar yield + battery trajectory
              {powerModel.isMonitoringConnected && (
                <span className="ml-1.5 inline-flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  <span className="w-1 h-1 rounded-full animate-pulse inline-block" style={{ background: "var(--color-success)" }} />
                  Live
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm font-extrabold" style={{ color: lineColor }}>
            {Number.isFinite(finalSoc) ? finalSoc.toFixed(2) : "—"}%
          </p>
          <p className="text-[10px]" style={{ color: deltaColor }}>
            {Number.isFinite(socDelta) ? (socDelta >= 0 ? "+" : "") + socDelta.toFixed(2) + "% by " + fmtHour(chartData[chartData.length - 1].hour) : "—"}
          </p>
        </div>
      </div>

      <div className="px-5 py-4">
        {/* Chart */}
        <div className="relative flex">
          <div className="flex-1 min-w-0">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full" style={{ height: 140 }} preserveAspectRatio="none">
              {/* SOC gridlines: 0%, 20%, 40%, 60%, 80%, 100% */}
              {[0, 20, 40, 60, 80, 100].map((pct) => (
                <line
                  key={`soc-grid-${pct}`}
                  x1={padX}
                  y1={padY + chartH - ((pct / 100) * chartH)}
                  x2={padX + chartW}
                  y2={padY + chartH - ((pct / 100) * chartH)}
                  stroke="color-mix(in srgb, var(--color-ink) 8%, transparent)"
                  strokeWidth={0.5}
                  strokeDasharray="2,3"
                />
              ))}

              {/* Background zones: charging (green) vs discharging (red) */}
              {chartData.map((d, i) => {
                const x = padX + (i / chartData.length) * chartW;
                const w = chartW / chartData.length;
                const isCharging = d.netW > 10;
                const isDischarging = d.netW < -10;
                if (!isCharging && !isDischarging) return null;
                return (
                  <rect
                    key={`zone-${d.hour}`}
                    x={x}
                    y={padY}
                    width={w}
                    height={chartH}
                    fill={isCharging ? "var(--color-success)" : "var(--color-danger)"}
                    opacity={0.06}
                  />
                );
              })}

              {/* Solar yield bars */}
              {chartData.map((d, i) => {
                const x = padX + (i / chartData.length) * chartW + barGap / 2;
                const barH = (d.solarW / maxSolarW) * (chartH * 0.65);
                const barY = padY + chartH - barH;
                return (
                  <rect
                    key={`bar-${d.hour}`}
                    x={x}
                    y={barY}
                    width={barWidth}
                    height={barH}
                    rx={2}
                    fill={d.solarW > 0 ? "var(--color-warning)" : "color-mix(in srgb, var(--color-ink) 8%, transparent)"}
                    opacity={d.solarW > 0 ? 0.5 : 0.2}
                  />
                );
              })}

              {/* SOC trajectory line */}
              <path d={socPath} fill="none" stroke={lineColor} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />

              {/* SOC start point */}
              <circle
                cx={padX}
                cy={padY + chartH - ((chartData[0].soc / 100) * chartH)}
                r="3"
                fill={lineColor}
              />
              {/* SOC end point */}
              <circle
                cx={padX + chartW}
                cy={padY + chartH - ((chartData[chartData.length - 1].soc / 100) * chartH)}
                r="3"
                fill={lineColor}
              />
            </svg>
          </div>

          {/* Right Z-axis: SOC % labels */}
          <div className="flex flex-col justify-between pl-1 flex-shrink-0" style={{ width: 24, height: 140, paddingTop: 8 * 140 / 120, paddingBottom: 8 * 140 / 120 }}>
            {[100, 80, 60, 40, 20, 0].map((v) => (
              <span key={v} className="text-[7px] block" style={{ color: lineColor, opacity: 0.8 }}>
                {v}%
              </span>
            ))}
          </div>
        </div>

        {/* Hour labels — all hours */}
        <div className="flex justify-between mt-1">
          {chartData.map((d) => (
            <span key={d.hour} className="text-[9px]" style={{ color: "var(--dash-subtle)" }}>{fmtHour(d.hour)}</span>
          ))}
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-3 gap-3 mt-4">
          <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl"
            style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)" }}
          >
            <div className="flex items-center gap-1">
              <i className="ri-sun-line text-[10px]" style={{ color: "var(--color-warning)" }} />
              <span className="text-[9px] font-bold" style={{ color: "var(--color-warning)" }}>Solar today</span>
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{(totalSolarWh / 1000).toFixed(2)} kWh</p>
            <p className="text-[8px]" style={{ color: "var(--color-ink)" }}>Peak at {fmtHour(peakSolar.hour)} · {peakSolar.solarW}W</p>
          </div>

          <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl"
            style={{ background: "color-mix(in srgb, var(--color-secondary) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-secondary) 15%, transparent)" }}
          >
            <div className="flex items-center gap-1">
              <i className="ri-plug-2-line text-[10px]" style={{ color: "var(--color-secondary)" }} />
              <span className="text-[9px] font-bold" style={{ color: "var(--color-secondary)" }}>Load today</span>
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{(totalLoadWh / 1000).toFixed(2)} kWh</p>
            <p className="text-[8px]" style={{ color: "var(--color-ink)" }}>DC {(totalLoadWh / 1000 * 0.6).toFixed(2)} + AC {(totalLoadWh / 1000 * 0.4).toFixed(2)} kWh</p>
          </div>

          <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl"
            style={{ background: netDailyWh >= 0 ? "color-mix(in srgb, var(--color-success) 8%, transparent)" : "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: `1px solid ${netDailyWh >= 0 ? "color-mix(in srgb, var(--color-success) 15%, transparent)" : "color-mix(in srgb, var(--color-danger) 15%, transparent)"}` }}
          >
            <div className="flex items-center gap-1">
              <i className={`${netDailyWh >= 0 ? "ri-arrow-up-line" : "ri-arrow-down-line"} text-[10px]`} style={{ color: netDailyWh >= 0 ? "var(--color-success)" : "var(--color-danger)" }} />
              <span className="text-[9px] font-bold" style={{ color: netDailyWh >= 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                {netDailyWh >= 0 ? "Net surplus" : "Net deficit"}
              </span>
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              {netDailyWh >= 0 ? "+" : ""}{(netDailyWh / 1000).toFixed(2)} kWh
            </p>
            <p className="text-[8px]" style={{ color: "var(--color-ink)" }}>
              {netDailyWh >= 0 ? "Battery gaining" : "Battery draining"}
            </p>
          </div>
        </div>

        {/* Hourly breakdown table */}
        <div className="mt-4">
          <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink)" }}>Hourly breakdown</p>
          <div className="flex items-end gap-0.5 h-16">
            {chartData.map((d) => {
              const pct = d.solarW / maxSolarW;
              const netColor = d.netW > 10 ? "var(--color-success)" : d.netW < -10 ? "var(--color-danger)" : "color-mix(in srgb, var(--color-ink) 12%, transparent)";
              return (
                <div key={d.hour} className="flex-1 flex flex-col items-center gap-0.5">
                  <div className="w-full rounded-t-sm transition-all"
                    style={{
                      height: `${Math.max(2, pct * 100)}%`,
                      background: d.solarW > 0 ? "var(--color-warning)" : "color-mix(in srgb, var(--color-ink) 8%, transparent)",
                      opacity: d.solarW > 0 ? 0.6 : 0.2,
                    }}
                    title={`${fmtHour(d.hour)} — ${d.solarW}W solar · ${d.solarW > 0 ? "+" : ""}${d.netW}W net · ${d.soc.toFixed(1)}% SOC`}
                  />
                  <div className="w-full h-0.5 rounded-full" style={{ background: netColor, opacity: 0.5 }} />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between mt-1">
            <span className="text-[8px]" style={{ color: "var(--color-ink)" }}>{fmtHour(chartData[0].hour)}</span>
            <span className="text-[8px]" style={{ color: "var(--color-ink)" }}>{fmtHour(chartData[chartData.length - 1].hour)}</span>
          </div>
        </div>

        {/* Bottom info row */}
        <div className="flex items-center gap-4 mt-3 pt-3 border-t flex-wrap" style={{ borderColor: "var(--color-border-light)" }}>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ background: lineColor }} />
            <span className="text-[10px]" style={{ color: "var(--dash-muted)" }}>Now: {Number.isFinite(startSoc) ? startSoc.toFixed(2) : "—"}%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <i className="ri-arrow-down-line text-[10px]" style={{ color: "var(--color-danger)" }} />
            <span className="text-[10px]" style={{ color: "var(--dash-muted)" }}>Low: {Number.isFinite(minSoc) ? minSoc.toFixed(2) : "—"}%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <i className="ri-arrow-up-line text-[10px]" style={{ color: "var(--color-success)" }} />
            <span className="text-[10px]" style={{ color: "var(--dash-muted)" }}>Peak: {Number.isFinite(maxSoc) ? maxSoc.toFixed(2) : "—"}%</span>
          </div>
          {hoursUntilEmpty !== null && (
            <div className="flex items-center gap-1.5">
              <i className="ri-time-line text-[10px]" style={{ color: "var(--color-warning)" }} />
              <span className="text-[10px]" style={{ color: "var(--dash-muted)" }}>~{hoursUntilEmpty}h until empty</span>
            </div>
          )}
          {usableWh > 0 && (
            <div className="flex items-center gap-1.5 ml-auto">
              <span className="text-[10px]" style={{ color: "var(--dash-subtle)" }}>{Math.round(usableWh)}Wh usable</span>
            </div>
          )}
        </div>

        {/* No solar nudge */}
        {!hasSolar && (
          <button
            onClick={() => navigate("/rigs")}
            className="mt-3 w-full flex items-center justify-center gap-2 py-2 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)" }}
          >
            <i className="ri-sun-line text-[10px]" />
            Add solar panels to see yield forecast
          </button>
        )}
      </div>
    </div>
  );
}