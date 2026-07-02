/**
 * RigIdentityCard — Compact horizontal identity bar
 * Replaces the old 3-column card with a tight inline band.
 * Shows: rig icon + name + voltage + SOC ring + status + spec pills
 * Collapses to the header strip — no more dedicated 3-col card.
 */

import { useNavigate } from "react-router-dom";
import { SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";
import type { OffGridSystem } from "@/lib/systemData";
import { useState, useEffect } from "react";

interface Props {
  rig: OffGridSystem;
  latestSoc: number | null;
  loadsCount?: number;
  isMonitoringConnected?: boolean;
}

// ── Animated SOC Ring ─────────────────────────────────────────────────────

function AnimatedSocRing({
  soc,
  size = 52,
  isLive = false,
}: {
  soc: number | null;
  size?: number;
  isLive?: boolean;
}) {
  const [animatedSoc, setAnimatedSoc] = useState(0);

  useEffect(() => {
    if (soc === null) { setAnimatedSoc(0); return; }
    const target = Math.max(0, Math.min(100, soc));
    const from = animatedSoc;
    const to = target;
    const duration = 1200;
    const start = Date.now();

    const animate = () => {
      const elapsed = Date.now() - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedSoc(Math.round(from + (to - from) * eased));
      if (progress < 1) requestAnimationFrame(animate);
    };

    requestAnimationFrame(animate);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [soc]);

  const r = (size - 6) / 2;
  const circ = 2 * Math.PI * r;
  const dash = (animatedSoc / 100) * circ;
  const color = soc === null
    ? "var(--color-ink-faint)"
    : soc >= 70
      ? "var(--color-success)"
      : soc >= 40
        ? "var(--color-warning)"
        : "var(--color-danger)";

  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      {isLive && soc !== null && (
        <span
          className="absolute inset-0 rounded-full animate-ping opacity-20"
          style={{ background: color }}
        />
      )}
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke="var(--color-border-light)" strokeWidth={5}
        />
        <circle
          cx={size / 2} cy={size / 2} r={r}
          fill="none" stroke={color} strokeWidth={5}
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          style={{ transition: "stroke-dasharray 0.15s linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[10px] font-extrabold leading-none" style={{ color }}>
          {soc !== null ? `${Math.round(soc)}%` : "—"}
        </span>
        <span className="text-[7px] font-semibold uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>
          SOC
        </span>
      </div>
    </div>
  );
}

export default function RigIdentityCard({
  rig,
  latestSoc,
  loadsCount = 0,
  isMonitoringConnected = false,
}: Props) {
  const navigate = useNavigate();
  const meta = SYSTEM_TYPE_META[rig.type] ?? SYSTEM_TYPE_META.van;

  const ec = rig.existingComponents;
  const batteryLabel = ec?.battery
    ? `${ec.battery.ah * ec.battery.qty}Ah ${ec.battery.chemistry?.toUpperCase() ?? "Batt"}`
    : null;
  const panelLabel = ec?.panels
    ? `${ec.panels.watts * ec.panels.qty}W Solar`
    : null;

  const statusColor = latestSoc !== null
    ? (latestSoc >= 70 ? "var(--color-success)" : latestSoc >= 40 ? "var(--color-warning)" : "var(--color-danger)")
    : "var(--color-ink-faint)";

  const statusLabel = latestSoc !== null
    ? (latestSoc >= 70 ? "Healthy" : latestSoc >= 40 ? "Monitor" : "Low")
    : "No data";

  // Component completeness indicator
  const componentCount = [
    !!ec?.battery,
    !!ec?.panels,
    !!(ec as Record<string, unknown>)?.inverter,
    !!(ec as Record<string, unknown>)?.dcDc,
    loadsCount > 0,
  ].filter(Boolean).length;

  return (
    <div
      className="rounded-2xl overflow-hidden h-full flex flex-col"
      style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
    >
      {/* Rig type banner — name + SOC + status all inline */}
      <div
        className="px-4 py-3 flex items-center gap-3"
        style={{
          background: `color-mix(in srgb, ${meta.color} 6%, var(--color-surface))`,
          borderBottom: "1px solid var(--color-border-light)",
        }}
      >
        <div
          className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${meta.color} 15%, transparent)` }}
        >
          <i className={`${meta.icon} text-base`} style={{ color: meta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold truncate" style={{ color: "var(--color-ink)" }}>
            {getDisplayName(rig)}
          </p>
          {/* Make/model/type row with health status inline */}
          <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {meta.label} · {rig.voltage}V
            </p>
            {/* Status inline with make/model */}
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: statusColor }} />
              <span className="text-[10px] font-bold" style={{ color: statusColor }}>{statusLabel}</span>
            </span>
            {isMonitoringConnected && latestSoc !== null && (
              <span
                className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide"
                style={{ color: "var(--color-success)" }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full animate-pulse inline-block"
                  style={{ background: "var(--color-success)" }}
                />
                Live
              </span>
            )}
            {!isMonitoringConnected && (
              <span
                className="text-[9px] font-medium"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Manual
              </span>
            )}
          </div>
        </div>

        {/* SOC Ring — stays on the right */}
        <AnimatedSocRing soc={latestSoc} size={52} isLive={isMonitoringConnected} />
      </div>

      {/* Spec pills + completeness bar */}
      <div className="px-4 py-3 flex-1 flex flex-col gap-3">
        {/* Spec pills */}
        <div className="flex flex-wrap gap-1.5">
          {batteryLabel && (
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
              style={{
                background: "color-mix(in srgb, var(--color-success) 10%, transparent)",
                color: "var(--color-success)",
              }}
            >
              {batteryLabel}
            </span>
          )}
          {panelLabel && (
            <span
              className="text-[10px] font-bold px-2 py-0.5 rounded-full"
              style={{
                background: "color-mix(in srgb, var(--color-warning) 10%, transparent)",
                color: "var(--color-warning)",
              }}
            >
              {panelLabel}
            </span>
          )}
          {!batteryLabel && !panelLabel && (
            <span
              className="text-[10px] px-2 py-0.5 rounded-full"
              style={{
                background: "var(--color-surface-muted)",
                color: "var(--color-ink-faint)",
              }}
            >
              No components yet
            </span>
          )}
        </div>

        {/* Component completeness bar */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              {componentCount}/5 components
            </span>
            <span
              className="text-[9px] font-bold"
              style={{ color: componentCount === 5 ? "var(--color-success)" : "var(--color-warning)" }}
            >
              {componentCount === 5 ? "Complete" : `${componentCount * 20}%`}
            </span>
          </div>
          <div
            className="h-1 rounded-full overflow-hidden"
            style={{ background: "var(--color-surface-muted)" }}
          >
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${(componentCount / 5) * 100}%`,
                background: componentCount === 5 ? "var(--color-success)" : "var(--color-warning)",
              }}
            />
          </div>
        </div>

        {/* Inline action — single contextual link to rig hub */}
        <button
          onClick={() => navigate(`/rigs/${rig.id}`)}
          className="mt-auto flex items-center justify-center gap-1.5 py-2 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all w-full"
          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-border-light)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; }}
        >
          <i className="ri-arrow-right-line text-[10px]" />
          View full rig details
        </button>
      </div>
    </div>
  );
}