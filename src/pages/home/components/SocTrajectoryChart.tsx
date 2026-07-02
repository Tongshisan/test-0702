/**
 * SocTrajectoryChart — Projected battery SOC through the day
 *
 * Now consumes the unified power model's hourlyForecast slots directly.
 * Supports drain-only mode when no solar is configured.
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { HourlyForecastSlot } from "@/lib/powerModel";

interface Props {
  currentSoc: number | null;
  batteryWh: number;
  batteryChemistry: string | null;
  /**
   * Accepts EITHER the unified power model HourlyForecastSlot array
   * OR the legacy HourlySolarSlot array (for backward compat).
   */
  hourlySlots: HourlyForecastSlot[] | LegacySolarSlot[];
  dailyLoadWh: number;
  voltage: number;
  drainOnly?: boolean;
}

// Legacy shape from useRigSolarForecast (if passed directly)
interface LegacySolarSlot {
  hour: number;
  clippedPowerW: number;
  sunUp?: boolean;
}

function isUnifiedSlot(s: HourlyForecastSlot | LegacySolarSlot): s is HourlyForecastSlot {
  return "netToBatteryW" in s;
}

function fmtHour(h: number): string {
  if (h === 0) return "12am";
  if (h < 12) return `${h}am`;
  if (h === 12) return "12pm";
  return `${h - 12}pm`;
}

export default function SocTrajectoryChart({
  currentSoc,
  batteryWh,
  batteryChemistry,
  hourlySlots,
  dailyLoadWh,
  voltage,
  drainOnly = false,
}: Props) {
  const navigate = useNavigate();
  const usablePct = batteryChemistry === "lifepo4" ? 0.9 : 0.5;
  const usableWh = batteryWh * usablePct;

  // ── Trajectory: use unified slots if available, else build from solar slots ──
  const trajectory = useMemo(() => {
    if (!usableWh || usableWh <= 0) return [];
    if (currentSoc === null || !Number.isFinite(currentSoc)) return [];

    // If unified slots already have soc values, use them directly
    if (hourlySlots.length > 0 && isUnifiedSlot(hourlySlots[0])) {
      const unified = hourlySlots as HourlyForecastSlot[];
      return unified.map((s) => ({
        hour: s.hour,
        soc: s.soc,
        solar: s.solarW,
        load: s.dcLoadW + s.acLoadW,
        net: s.netToBatteryW,
      }));
    }

    // Legacy: build trajectory from solar slots
    const legacySlots = hourlySlots as LegacySolarSlot[];
    const hourlyLoadW = dailyLoadWh > 0 ? dailyLoadWh / 24 : 0;
    const now = new Date();
    const currentHour = now.getHours();
    let soc = currentSoc;
    const points: Array<{ hour: number; soc: number; solar: number; load: number; net: number }> = [];

    const solarByHour: Record<number, number> = {};
    for (const slot of legacySlots) {
      solarByHour[slot.hour] = slot.clippedPowerW;
    }

    for (let h = currentHour; h <= 23; h++) {
      const solarW = drainOnly ? 0 : (solarByHour[h] ?? 0);
      const loadW = hourlyLoadW;
      const netW = solarW - loadW;
      const deltaSocPct = (netW / usableWh) * 100;
      soc = Math.max(0, Math.min(100, soc + deltaSocPct));
      points.push({ hour: h, soc: Math.round(soc * 10) / 10, solar: solarW, load: loadW, net: netW });
    }

    return points;
  }, [currentSoc, usableWh, hourlySlots, dailyLoadWh, drainOnly]);

  if (trajectory.length < 2 || !batteryWh) return null;

  const minSoc = Math.min(...trajectory.map((p) => p.soc));
  const maxSoc = Math.max(...trajectory.map((p) => p.soc));
  const finalSoc = trajectory[trajectory.length - 1]?.soc ?? currentSoc ?? 50;
  const startSoc = currentSoc !== null && Number.isFinite(currentSoc) ? currentSoc : 50;
  const socDelta = finalSoc - startSoc;

  const svgWidth = 300;
  const svgHeight = 60;
  const padX = 4;
  const padY = 4;
  const chartW = svgWidth - padX * 2;
  const chartH = svgHeight - padY * 2;

  const points = trajectory.map((p, i) => {
    const x = padX + (i / (trajectory.length - 1)) * chartW;
    const y = padY + chartH - ((p.soc / 100) * chartH);
    return `${x},${y}`;
  });

  const pathD = `M ${points.join(" L ")}`;
  const areaD = `M ${points[0]} L ${points.join(" L ")} L ${padX + chartW},${padY + chartH} L ${padX},${padY + chartH} Z`;

  const lineColor = finalSoc >= 70 ? "var(--color-success)" : finalSoc >= 40 ? "var(--color-warning)" : "var(--color-danger)";
  const deltaColor = socDelta >= 0 ? "var(--color-success)" : "var(--color-danger)";

  const labelHours = trajectory.filter((_, i) => i === 0 || i === Math.floor(trajectory.length / 2) || i === trajectory.length - 1);

  const hoursUntilEmpty = drainOnly && dailyLoadWh > 0 && usableWh > 0
    ? Math.round((startSoc / 100) * usableWh / (dailyLoadWh / 24) * 10) / 10
    : null;

  // Show charging efficiency badge if positive trajectory
  const hasChargingEfficiencyApplied = trajectory.some((p) => p.net > 0);
  const chargingEff = batteryChemistry === "lifepo4" ? 95 : 85;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--dash-card-bg)", borderColor: "var(--dash-border)" }}>
      <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "var(--dash-border)" }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
            <i className="ri-battery-2-charge-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--dash-text)" }}>SOC Trajectory</p>
            <p className="text-[10px]" style={{ color: "var(--dash-muted)" }}>
              {drainOnly ? "Drain-only projection (no solar)" : "Projected battery level through today"}
              {hasChargingEfficiencyApplied && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full text-[9px] font-bold"
                  style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  {chargingEff}% charge eff.
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm font-extrabold" style={{ color: lineColor }}>
            {Number.isFinite(finalSoc) ? Math.round(finalSoc) : "—"}%
          </p>
          <p className="text-[10px]" style={{ color: deltaColor }}>
            {Number.isFinite(socDelta) ? (socDelta >= 0 ? "+" : "") + Math.round(socDelta) + "% by midnight" : "—"}
          </p>
        </div>
      </div>

      <div className="px-5 py-4">
        <div className="relative">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full"
            style={{ height: 64 }}
            preserveAspectRatio="none"
          >
            <line
              x1={padX} y1={padY + chartH * 0.5}
              x2={padX + chartW} y2={padY + chartH * 0.5}
              stroke="color-mix(in srgb, var(--color-ink) 8%, transparent)" strokeWidth={1} strokeDasharray="3,3"
            />
            <line
              x1={padX} y1={padY + chartH * 0.8}
              x2={padX + chartW} y2={padY + chartH * 0.8}
              stroke="color-mix(in srgb, var(--color-danger) 15%, transparent)" strokeWidth={1} strokeDasharray="2,4"
            />
            <path d={areaD} fill={`color-mix(in srgb, ${lineColor} 15%, transparent)`} />
            <path d={pathD} fill="none" stroke={lineColor} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            {trajectory[0] && (
              <circle
                cx={padX}
                cy={padY + chartH - ((trajectory[0].soc / 100) * chartH)}
                r="3"
                fill={lineColor}
              />
            )}
          </svg>

          <div className="flex justify-between mt-1">
            {labelHours.map((p) => (
              <span key={p.hour} className="text-[9px]" style={{ color: "var(--dash-subtle)" }}>{fmtHour(p.hour)}</span>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-4 mt-3 pt-3 border-t flex-wrap" style={{ borderColor: "var(--dash-border)" }}>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-full" style={{ background: lineColor }} />
            <span className="text-[10px]" style={{ color: "var(--dash-muted)" }}>Now: {Number.isFinite(startSoc) ? Math.round(startSoc) : "—"}%</span>
          </div>
          <div className="flex items-center gap-1.5">
            <i className="ri-arrow-down-line text-[10px]" style={{ color: "var(--color-danger)" }} />
            <span className="text-[10px]" style={{ color: "var(--dash-muted)" }}>Low: {Number.isFinite(minSoc) ? Math.round(minSoc) : "—"}%</span>
          </div>
          {!drainOnly && (
            <div className="flex items-center gap-1.5">
              <i className="ri-arrow-up-line text-[10px]" style={{ color: "var(--color-success)" }} />
              <span className="text-[10px]" style={{ color: "var(--dash-muted)" }}>Peak: {Number.isFinite(maxSoc) ? Math.round(maxSoc) : "—"}%</span>
            </div>
          )}
          {drainOnly && hoursUntilEmpty !== null && (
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

        {drainOnly && (
          <button
            onClick={() => navigate("/rigs")}
            className="mt-3 w-full flex items-center justify-center gap-2 py-2 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)" }}
          >
            <i className="ri-sun-line text-[10px]" />
            Add solar to see charge trajectory
          </button>
        )}
      </div>
    </div>
  );
}