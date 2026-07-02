/**
 * ChargingStrategyWidget — Unified charging plan for today
 * Shows solar + alternator + shore power sources with net surplus/shortfall.
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { RigBriefingState } from "@/hooks/useRigBriefing";

interface Props {
  briefing: RigBriefingState;
}

function fmtWh(wh: number): string {
  if (wh >= 1000) return `${(wh / 1000).toFixed(1)} kWh`;
  return `${Math.round(wh)} Wh`;
}

export default function ChargingStrategyWidget({ briefing }: Props) {
  const navigate = useNavigate();

  const {
    rig, solarToday, dailyLoadWh, panelWatts, upcomingTrips,
  } = briefing;

  const ec = rig?.existingComponents;
  const hasSolar = panelWatts > 0;
  const hasDcdc = !!ec?.dcdc;
  const hasShore = ec?.charging && (ec.charging as string[]).some(
    (c) => c === "shore" || c === "inverter-charger"
  );

  const tripToday = upcomingTrips.find((t) => t.daysUntil === 0);
  const drivingToday = !!tripToday;

  const sources = useMemo(() => {
    const list: { label: string; icon: string; color: string; wh: number; note: string; available: boolean }[] = [];

    // Solar
    list.push({
      label: "Solar",
      icon: "ri-sun-line",
      color: "var(--color-warning)",
      wh: solarToday?.totalWh ?? 0,
      note: solarToday ? solarToday.conditionLabel : "No forecast",
      available: hasSolar,
    });

    // Alternator (DC-DC)
    if (hasDcdc) {
      const dcA = ec?.dcdc?.outputA ?? 20;
      const voltage = rig?.voltage ?? 12;
      const driveHours = drivingToday ? 4 : 0;
      const altWh = driveHours * dcA * voltage * 0.7;
      list.push({
        label: "Alternator",
        icon: "ri-car-line",
        color: "var(--color-cool)",
        wh: altWh,
        note: drivingToday ? `~${driveHours}h drive est.` : "No drive today",
        available: drivingToday,
      });
    }

    // Shore power
    if (hasShore) {
      list.push({
        label: "Shore Power",
        icon: "ri-plug-line",
        color: "var(--color-learn)",
        wh: 0,
        note: "Available if needed",
        available: false,
      });
    }

    return list;
  }, [solarToday, hasSolar, hasDcdc, hasShore, drivingToday, ec, rig]);

  const totalChargeWh = sources.reduce((s, src) => s + (src.available ? src.wh : 0), 0);
  const netWh = totalChargeWh - dailyLoadWh;
  const isSurplus = netWh >= 0;
  const netColor = isSurplus ? "var(--color-success)" : "var(--color-danger)";

  const recommendation = useMemo(() => {
    if (!hasSolar && !hasDcdc && !hasShore) {
      return "Add a charging source to see your daily plan.";
    }
    if (!Number.isFinite(netWh)) return "Calculating charging plan...";
    if (netWh > 500) return "You're in surplus — good to run high-draw appliances tonight.";
    if (netWh > 0) return "Balanced day — avoid extra loads to stay comfortable.";
    if (netWh > -500) return "Slight shortfall — reduce non-essential loads or find shore power.";
    return "Significant shortfall — prioritise essential loads and find shore power.";
  }, [hasSolar, hasDcdc, hasShore, netWh]);

  return (
    <div
      className="rounded-2xl overflow-hidden h-full flex flex-col"
      style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center justify-between border-b"
        style={{ borderColor: "var(--color-border-light)" }}
      >
        <div className="flex items-center gap-2">
          <i className="ri-battery-charge-line text-sm" style={{ color: "var(--color-warning)" }} />
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Today&apos;s Charging Plan</p>
        </div>
        <button
          onClick={() => navigate("/rigs")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-warning)" }}
        >
          Edit rig →
        </button>
      </div>

      <div className="px-4 py-3 flex-1 flex flex-col gap-3">
        {/* Sources */}
        <div className="flex flex-col gap-2">
          {sources.map((src) => (
            <div key={src.label} className="flex items-center gap-3">
              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ background: `${src.color}15` }}
              >
                <i className={`${src.icon} text-xs`} style={{ color: src.available ? src.color : "var(--color-ink-faint)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{src.label}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{src.note}</p>
              </div>
              <span
                className="text-xs font-extrabold flex-shrink-0"
                style={{ color: src.available && src.wh > 0 ? src.color : "var(--color-ink-faint)" }}
              >
                {src.available && src.wh > 0 ? `+${fmtWh(src.wh)}` : src.label === "Shore Power" ? "Available" : "—"}
              </span>
            </div>
          ))}
        </div>

        {/* Divider */}
        <div style={{ borderTop: "1px solid var(--color-border-light)" }} />

        {/* Net calculation */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Total charge</span>
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
              {Number.isFinite(totalChargeWh) ? fmtWh(totalChargeWh) : "—"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Daily load</span>
            <span className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>
              {dailyLoadWh > 0 && Number.isFinite(dailyLoadWh) ? `−${fmtWh(dailyLoadWh)}` : "—"}
            </span>
          </div>
          <div
            className="flex items-center justify-between px-3 py-2 rounded-xl mt-1"
            style={{ background: `${netColor}10`, border: `1px solid ${netColor}25` }}
          >
            <span className="text-[10px] font-bold" style={{ color: netColor }}>
              {isSurplus ? "Surplus" : "Shortfall"}
            </span>
            <span className="text-sm font-extrabold" style={{ color: netColor }}>
              {isSurplus ? "+" : ""}{Number.isFinite(netWh) ? fmtWh(netWh) : "—"}
            </span>
          </div>
        </div>

        {/* Recommendation */}
        <div
          className="px-3 py-2 rounded-xl mt-auto"
          style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}
        >
          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            {recommendation}
          </p>
        </div>
      </div>
    </div>
  );
}