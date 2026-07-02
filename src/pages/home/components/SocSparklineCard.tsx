/**
 * SocSparklineCard — SOC history sparkline for the CompanionHome dashboard
 * Shows last 7–14 days of SOC history with a sparkline chart, trend arrow,
 * and current SOC. Only renders if the user has soc_history data.
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSocHistory } from "@/hooks/useSocHistory";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useAuth } from "@/contexts/AuthContext";
import Sparkline from "@/components/base/Sparkline";

export default function SocSparklineCard() {
  const { user } = useAuth();
  const { activeRig } = useActiveRig();
  const systemId = activeRig?.id ?? null;

  const { history, latestSoc, loading } = useSocHistory(systemId ?? "", 14);

  if (!user || !systemId || loading) return null;
  if (history.length < 3) return null;

  const socValues = history.map((h) => h.soc_pct as number);
  const currentSoc = latestSoc ?? socValues[socValues.length - 1];
  const firstSoc = socValues[0];
  const trend = currentSoc - firstSoc;
  const trendColor = trend > 5 ? "var(--color-success)" : trend < -10 ? "var(--color-danger)" : "var(--color-warning)";
  const socColor = currentSoc >= 80 ? "var(--color-success)" : currentSoc >= 50 ? "var(--color-warning)" : "var(--color-danger)";

  const avgSoc = Math.round(socValues.reduce((a, b) => a + b, 0) / socValues.length);
  const minSoc = Math.round(Math.min(...socValues));
  const maxSoc = Math.round(Math.max(...socValues));

  return (
    <div
      className="rounded-2xl border overflow-hidden"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${socColor} 12%, transparent)` }}>
            <i className="ri-battery-2-charge-line text-sm" style={{ color: socColor }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Battery SOC</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Last {history.length} readings</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1">
            <i
              className={trend > 2 ? "ri-arrow-up-line" : trend < -2 ? "ri-arrow-down-line" : "ri-subtract-line"}
              style={{ color: trendColor, fontSize: 12 }}
            />
            <span className="text-[10px] font-bold" style={{ color: trendColor }}>
              {trend > 0 ? "+" : ""}{Math.round(trend)}%
            </span>
          </div>
          <span className="text-lg font-extrabold" style={{ color: socColor }}>
            {Math.round(currentSoc)}%
          </span>
        </div>
      </div>

      {/* Sparkline */}
      <div className="px-4 pt-3 pb-1">
        <Sparkline
          data={socValues}
          width={280}
          height={48}
          color={socColor}
          fill
          animate
          className="w-full"
        />
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 divide-x px-2 pb-3" style={{ borderColor: "var(--color-surface-border)" }}>
        {[
          { label: "Min", value: `${minSoc}%`, color: minSoc < 30 ? "var(--color-danger)" : "var(--color-ink-muted)" },
          { label: "Avg", value: `${avgSoc}%`, color: "var(--color-ink-muted)" },
          { label: "Max", value: `${maxSoc}%`, color: "var(--color-success)" },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col items-center py-2">
            <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>
              {stat.label}
            </span>
            <span className="text-sm font-extrabold" style={{ color: stat.color }}>
              {stat.value}
            </span>
          </div>
        ))}
      </div>

      {/* Footer link */}
      <div className="px-4 pb-3">
        <Link
          to="/live-monitoring"
          className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: `color-mix(in srgb, ${socColor} 8%, transparent)`, color: socColor, border: `1px solid color-mix(in srgb, ${socColor} 20%, transparent)` }}
        >
          <i className="ri-pulse-line text-[10px]" />
          View live dashboard
        </Link>
      </div>
    </div>
  );
}