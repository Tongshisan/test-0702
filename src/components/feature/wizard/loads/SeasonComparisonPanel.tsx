/**
 * SeasonComparisonPanel
 *
 * Shows all 4 selected seasons side-by-side at the bottom of the Loads tab:
 * - Daily Wh total for each season
 * - Active load count
 * - Worst-case flag on the highest-Wh season
 * - A "sizing basis" callout above it showing which season drives sizing
 */

import { type SeasonKey } from "@/lib/seasonDetect";
import { fmtWh } from "./utils";

const SEASON_META: Record<SeasonKey, { label: string; icon: string; color: string }> = {
  summer: { label: "Summer", icon: "ri-sun-line",       color: "var(--color-season-summer)" },
  autumn: { label: "Autumn", icon: "ri-leaf-line",      color: "var(--color-season-autumn)" },
  winter: { label: "Winter", icon: "ri-snowflake-line", color: "var(--color-season-winter)" },
  spring: { label: "Spring", icon: "ri-flower-line",    color: "var(--color-season-spring)" },
};

interface SeasonStat {
  season: SeasonKey;
  totalWh: number;
  loadCount: number;
}

interface Props {
  seasonStats: SeasonStat[];
  worstCaseSeason: SeasonKey | null;
}

export default function SeasonComparisonPanel({ seasonStats, worstCaseSeason }: Props) {
  if (seasonStats.length < 2) return null;

  const worstStat = worstCaseSeason
    ? seasonStats.find((s) => s.season === worstCaseSeason)
    : seasonStats.reduce((w, s) => (s.totalWh > w.totalWh ? s : w), seasonStats[0]);

  const maxWh = Math.max(...seasonStats.map((s) => s.totalWh), 1);

  return (
    <div className="space-y-3 mt-2">
      {/* Sizing basis callout */}
      {worstStat && worstStat.totalWh > 0 && (
        <div
          className="rounded-xl p-3 flex items-start gap-2.5"
          style={{
            background: `color-mix(in srgb, ${SEASON_META[worstStat.season].color} 7%, var(--color-surface))`,
            border: `1px solid color-mix(in srgb, ${SEASON_META[worstStat.season].color} 20%, var(--color-border))`,
          }}
        >
          <i
            className="ri-focus-3-line text-sm flex-shrink-0 mt-0.5"
            style={{ color: SEASON_META[worstStat.season].color }}
          />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
              Your system is sized for{" "}
              <span style={{ color: SEASON_META[worstStat.season].color }}>
                {SEASON_META[worstStat.season].label}
              </span>{" "}
              — your highest-demand season
            </p>
            <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              At{" "}
              <strong style={{ color: "var(--color-ink)" }}>{fmtWh(worstStat.totalWh)}/day</strong>,{" "}
              {SEASON_META[worstStat.season].label} drives your battery and solar sizing.
              Other seasons need less — any surplus charges your battery faster.
            </p>
          </div>
        </div>
      )}

      {/* Season comparison grid */}
      <div>
        <p className="text-[9px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-bar-chart-grouped-line mr-0.5" /> Season comparison
        </p>
        <div
          className="rounded-xl border overflow-hidden"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
        >
          <div className="grid" style={{ gridTemplateColumns: `repeat(${seasonStats.length}, 1fr)` }}>
            {seasonStats.map((stat, idx) => {
              const meta = SEASON_META[stat.season];
              const isWorst = stat.season === worstCaseSeason;
              const barPct = maxWh > 0 ? Math.round((stat.totalWh / maxWh) * 100) : 0;
              const isLast = idx === seasonStats.length - 1;

              return (
                <div
                  key={stat.season}
                  className="p-3.5"
                  style={{
                    background: isWorst
                      ? `color-mix(in srgb, ${meta.color} 7%, var(--color-surface))`
                      : "var(--color-card)",
                    borderRight: !isLast ? "1px solid var(--color-border)" : "none",
                    borderTop: `3px solid ${isWorst ? meta.color : `${meta.color}40`}`,
                  }}
                >
                  {/* Season label */}
                  <div className="flex items-center gap-1 mb-2.5">
                    <i className={meta.icon} style={{ fontSize: "11px", color: meta.color }} />
                    <span className="text-[10px] font-bold" style={{ color: meta.color }}>
                      {meta.label}
                    </span>
                    {isWorst && (
                      <i
                        className="ri-trophy-line text-[9px] ml-auto"
                        style={{ color: meta.color }}
                        title="Worst case — drives sizing"
                      />
                    )}
                  </div>

                  {/* Daily Wh */}
                  <p
                    className="text-base font-black leading-none mb-1"
                    style={{ color: isWorst ? meta.color : "var(--color-ink)" }}
                  >
                    {stat.totalWh > 0 ? fmtWh(stat.totalWh) : "—"}
                  </p>

                  {/* Load count */}
                  <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-faint)" }}>
                    {stat.loadCount} load{stat.loadCount !== 1 ? "s" : ""}
                  </p>

                  {/* Bar */}
                  <div className="h-2.5 rounded-full" style={{ background: "var(--color-surface-muted)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${barPct}%`,
                        background: isWorst ? meta.color : `${meta.color}90`,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}