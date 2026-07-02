import { useEffect, useState } from "react";
import Sparkline from "@/components/base/Sparkline";

interface Props {
  icon: string;
  label: string;
  value?: string | number;
  sub?: string;
  color?: string;
  trend?: number; // positive = up, negative = down
  trendLabel?: string;
  sparkData?: number[];
  onClick?: () => void;
  loading?: boolean;
  badge?: string;
  badgeColor?: string;
  /** Show as "placeholder" (dashed border, add CTA) */
  empty?: boolean;
  emptyLabel?: string;
  hero?: boolean;
  /** Compact 2×2 stat pills replacing the big value layout */
  pills?: Array<{ icon: string; label: string; value: string | number; unit?: string; comment?: string; color?: string }>;
}

function CountUp({ target, duration = 600 }: { target: number; duration?: number }) {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    let start = 0;
    const step = target / (duration / 16);
    const interval = setInterval(() => {
      start += step;
      if (start >= target) { setCurrent(target); clearInterval(interval); }
      else setCurrent(Math.round(start));
    }, 16);
    return () => clearInterval(interval);
  }, [target, duration]);

  return <>{current}</>;
}

export default function DashboardMetricCard({
  icon,
  label,
  value,
  sub,
  color = "var(--color-warning)",
  trend,
  trendLabel,
  sparkData,
  onClick,
  loading = false,
  badge,
  badgeColor,
  empty = false,
  emptyLabel,
  hero = false,
  pills,
}: Props) {
  const hasTrend = trend !== undefined && trend !== null;
  const trendPositive = hasTrend && trend! > 0;
  const trendNeutral = hasTrend && trend === 0;
  const trendColor = trendNeutral ? "var(--color-ink-faint)" : trendPositive ? "var(--color-success)" : "var(--color-danger)";
  const hasPills = pills != null && pills.length > 0;

  if (empty) {
    return (
      <button
        onClick={onClick}
        className="flex flex-col gap-2 p-4 rounded-xl border-2 border-dashed cursor-pointer transition-all w-full text-left h-full"
        style={{ borderColor: `color-mix(in srgb, ${color} 30%, transparent)`, background: `color-mix(in srgb, ${color} 4%, transparent)` }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${color} 60%, transparent)`; (e.currentTarget as HTMLElement).style.background = `color-mix(in srgb, ${color} 8%, transparent)`; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${color} 30%, transparent)`; (e.currentTarget as HTMLElement).style.background = `color-mix(in srgb, ${color} 4%, transparent)`; }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}>
          <i className={`${icon} text-sm`} style={{ color: `color-mix(in srgb, ${color} 60%, transparent)` }} />
        </div>
        <div>
          <p className="text-xs font-bold" style={{ color: `color-mix(in srgb, ${color} 80%, transparent)` }}>{emptyLabel ?? label}</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Tap to set up</p>
        </div>
      </button>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-3 p-4 rounded-xl h-full" style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}>
        <div className="skeleton-shimmer h-3 w-16 rounded" />
        <div className="skeleton-shimmer h-7 w-20 rounded" />
        <div className="skeleton-shimmer h-2 w-24 rounded" />
      </div>
    );
  }

  const numericValue = typeof value === "number" ? value : null;

  return (
    <>
      <style>{`
        @keyframes heroPulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
      <button
        onClick={onClick}
        className={`flex flex-col gap-1 p-4 rounded-xl cursor-pointer transition-all w-full text-left h-full group ${hero ? "relative overflow-hidden" : ""}`}
        style={{
          background: hero ? `color-mix(in srgb, ${color} 12%, var(--color-card))` : "var(--color-card)",
          border: hero ? `2px solid color-mix(in srgb, ${color} 50%, transparent)` : "1px solid var(--color-border-light)",
          boxShadow: hero ? `0 0 0 4px color-mix(in srgb, ${color} 15%, transparent)` : "none",
        }}
        onMouseEnter={(e) => {
          if (onClick) {
            (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${color} 40%, transparent)`;
            (e.currentTarget as HTMLElement).style.background = `color-mix(in srgb, ${color} 4%, transparent)`;
          }
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLElement).style.borderColor = hero ? `color-mix(in srgb, ${color} 50%, transparent)` : "var(--color-border-light)";
          (e.currentTarget as HTMLElement).style.background = hero ? `color-mix(in srgb, ${color} 12%, var(--color-card))` : "var(--color-card)";
        }}
      >
        {hero && (
          <div className="absolute top-0 left-0 right-0 h-0.5" style={{ background: color, animation: "heroPulse 2s ease-in-out infinite" }} />
        )}

        {hasPills ? (
          <>
            {/* 4 equal-width stat pills */}
            <div className="grid grid-cols-4 gap-1.5">
              {pills.map((pill, i) => (
                <div key={i} className="flex flex-col items-start">
                  {/* Line 1: Icon + heading same line */}
                  <div className="flex items-center gap-1">
                    <i className={`${pill.icon} text-[10px]`} style={{ color: pill.color ?? color }} />
                    <span className="text-[9px] font-bold uppercase tracking-wide whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                      {pill.label}
                    </span>
                  </div>
                  {/* Line 2: Number */}
                  <span className="text-lg font-extrabold leading-tight" style={{ color: pill.color ?? "var(--color-ink)" }}>
                    {pill.value}
                    {pill.unit && (
                      <span className="text-[9px] font-medium ml-0.5" style={{ color: "var(--color-ink-faint)" }}>
                        {pill.unit}
                      </span>
                    )}
                  </span>
                  {/* Line 3: Comment */}
                  {pill.comment && (
                    <span className="text-[8px] leading-tight" style={{ color: "var(--color-ink-faint)" }}>
                      {pill.comment}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {sub && (
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{sub}</p>
            )}
          </>
        ) : (
          <>
            {/* Icon + badge row */}
            <div className="flex items-center justify-between mb-1">
              <div className={`flex items-center justify-center rounded-lg flex-shrink-0 ${hero ? "w-9 h-9" : "w-7 h-7"}`} style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}>
                <i className={`${icon} ${hero ? "text-base" : "text-sm"}`} style={{ color }} />
              </div>
              {badge && (
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap"
                  style={{ background: `color-mix(in srgb, ${badgeColor ?? color} 15%, transparent)`, color: badgeColor ?? color }}>
                  {badge}
                </span>
              )}
            </div>

            {/* Value */}
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--color-ink-faint)" }}>
                {label}
              </p>
              <div className="flex items-baseline gap-1.5 flex-wrap">
                <span className={`font-extrabold leading-none ${hero ? "text-2xl" : "text-xl"}`} style={{ color: hero ? color : "var(--color-ink)" }}>
                  {numericValue !== null ? <CountUp target={numericValue} /> : value}
                </span>
                {hasTrend && (
                  <span className="flex items-center gap-0.5 text-[10px] font-bold">
                    <i className={trendNeutral ? "ri-subtract-line" : trendPositive ? "ri-arrow-up-line" : "ri-arrow-down-line"}
                      style={{ color: trendColor, fontSize: 10 }} />
                    <span style={{ color: trendColor }}>{Math.abs(trend!)}%</span>
                  </span>
                )}
              </div>
              {trendLabel && (
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{trendLabel}</p>
              )}
              {sub && !trendLabel && (
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{sub}</p>
              )}
            </div>

            {/* Sparkline */}
            {sparkData && sparkData.length > 2 && (
              <div className="mt-auto pt-2">
                <Sparkline
                  data={sparkData}
                  width={120}
                  height={28}
                  color={color}
                  fill
                  animate
                  className="w-full"
                />
              </div>
            )}
          </>
        )}
      </button>
    </>
  );
}