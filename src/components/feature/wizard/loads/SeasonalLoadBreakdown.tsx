/**
 * SeasonalLoadBreakdown
 *
 * Shows a per-season energy matrix inside the loads step.
 * For each selected season it renders:
 *   - Total daily Wh (computed from seasonal hours)
 *   - ALL active loads sorted by Wh contribution (top 4 shown, rest collapsed behind expander)
 *   - A "worst season" badge on the highest-Wh season
 */

import { useMemo, useState } from "react";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type SeasonKey } from "@/lib/seasonDetect";
import { type LoadEdit, type LoadEditWithSeasonal, type TimeOverride } from "./types";
import { fmtWh, isLoadActiveInSeason } from "./utils";
import { computeLoadDailyWhForSeason } from "./calcEngine";
import { getPowerRankedColorMap } from "@/lib/loadColors";

const SEASON_META: Record<SeasonKey, { label: string; icon: string; color: string; bg: string }> = {
  summer: { label: "Summer", icon: "ri-sun-line",       color: "var(--color-season-summer)", bg: "var(--color-season-summer-light)" },
  autumn: { label: "Autumn", icon: "ri-leaf-line",      color: "var(--color-season-autumn)", bg: "var(--color-season-autumn-light)" },
  winter: { label: "Winter", icon: "ri-snowflake-line", color: "var(--color-season-winter)", bg: "var(--color-season-winter-light)" },
  spring: { label: "Spring", icon: "ri-flower-line",    color: "var(--color-season-spring)", bg: "var(--color-season-spring-light)" },
};

/** How many loads to show before collapsing. 4 visible + "X more" expander */
const COLLAPSE_THRESHOLD = 4;

interface Props {
  activeLoads: QuickLoad[];
  selectedSeasons: SeasonKey[];
  loadEdits: Record<string, LoadEdit>;
  timeOverrides: Record<string, TimeOverride>;
  /** The season with highest combined daily Wh — drives battery/solar sizing */
  worstCaseSeason: SeasonKey | null;
}

function computeSeasonWh(
  loads: QuickLoad[],
  season: SeasonKey,
  loadEdits: Record<string, LoadEdit>,
  timeOverrides: Record<string, TimeOverride>
): { total: number; perLoad: Array<{ id: string; label: string; wh: number; icon: string; watts: number }> } {
  const perLoad: Array<{ id: string; label: string; wh: number; icon: string; watts: number }> = [];
  let total = 0;

  for (const l of loads) {
    // Skip seasonal loads that aren't assigned to this season
    if (!isLoadActiveInSeason(l, season, loadEdits)) continue;

    const edit = loadEdits[l.id] as LoadEditWithSeasonal | undefined;
    const override = timeOverrides[l.id];

    // Route through canonical calcEngine — handles seasonalOverrides, duty cycle,
    // AC overhead, and timeline overrides the same way as useLoadCalculations.
    const wh = computeLoadDailyWhForSeason(
      l,
      season,
      edit,
      edit?.seasonalOverrides,
      override,
    );

    total += wh;
    perLoad.push({
      id: l.id,
      label: edit?.variantLabel ?? l.label,
      wh,
      icon: l.icon,
      watts: edit?.watts ?? l.watts,
    });
  }

  perLoad.sort((a, b) => b.wh - a.wh);
  return { total, perLoad };
}

/**
 * Per-season collapsible load list.
 * State is local to each season column so one expanded season doesn't affect others.
 */
function SeasonLoadList({
  perLoad,
  meta,
  colorMap,
}: {
  perLoad: Array<{ id: string; label: string; wh: number; icon: string; watts: number }>;
  meta: { color: string };
  colorMap: Record<string, string>;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? perLoad : perLoad.slice(0, COLLAPSE_THRESHOLD);
  const hiddenCount = perLoad.length - COLLAPSE_THRESHOLD;

  return (
    <div className="space-y-1">
      {visible.map((l) => {
        const dotColor = colorMap[l.id] ?? "var(--color-ink-faint)";
        return (
          <div key={l.id} className="flex items-center gap-1">
            <div
              className="w-1.5 h-1.5 rounded-sm flex-shrink-0"
              style={{ background: dotColor }}
            />
            <i className={`${l.icon} text-[8px] flex-shrink-0`} style={{ color: dotColor }} />
            <span className="text-[9px] truncate flex-1" style={{ color: "var(--color-ink-muted)" }}>
              {l.label}
            </span>
            <span className="text-[9px] font-bold ml-auto flex-shrink-0 tabular-nums" style={{ color: dotColor }}>
              {fmtWh(l.wh)}
            </span>
          </div>
        );
      })}

      {/* Expander — shown only when there are more than COLLAPSE_THRESHOLD loads */}
      {!expanded && hiddenCount > 0 && (
        <button
          onClick={() => setExpanded(true)}
          className="w-full flex items-center gap-1 pt-0.5 cursor-pointer transition-all hover:opacity-80"
          style={{ color: meta.color }}
        >
          <i className="ri-add-line text-[9px]" />
          <span className="text-[9px] font-bold">{hiddenCount} more</span>
        </button>
      )}

      {/* Collapse button when expanded and there were hidden items */}
      {expanded && hiddenCount > 0 && (
        <button
          onClick={() => setExpanded(false)}
          className="w-full flex items-center gap-1 pt-0.5 cursor-pointer transition-all hover:opacity-80"
          style={{ color: "var(--color-ink-faint)" }}
        >
          <i className="ri-subtract-line text-[9px]" />
          <span className="text-[9px] font-bold">Show less</span>
        </button>
      )}
    </div>
  );
}

export default function SeasonalLoadBreakdown({
  activeLoads,
  selectedSeasons,
  loadEdits,
  timeOverrides,
  worstCaseSeason,
}: Props) {
  const seasonData = useMemo(() => {
    return selectedSeasons.map((season) => {
      const { total, perLoad } = computeSeasonWh(activeLoads, season, loadEdits, timeOverrides);
      return { season, total, perLoad };
    });
  }, [activeLoads, selectedSeasons, loadEdits, timeOverrides]);

  // Build a single power-ranked color map from ALL active loads across all seasons
  // so the same load always gets the same color regardless of which season column it appears in.
  const globalColorMap = useMemo(() => {
    const allLoadsFlat = Array.from(
      new Map(
        activeLoads.map((l) => [l.id, { id: l.id, watts: l.watts }])
      ).values()
    );
    return getPowerRankedColorMap(allLoadsFlat);
  }, [activeLoads]);

  if (selectedSeasons.length === 0) return null;

  const maxWh = Math.max(...seasonData.map((d) => d.total), 1);

  return (
    <div
      className="rounded-2xl border overflow-hidden mb-4"
      style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center gap-2"
        style={{ borderBottom: "1px solid var(--color-border)" }}
      >
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg"
          style={{ background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))" }}
        >
          <i className="ri-calendar-2-line text-xs" style={{ color: "var(--color-build)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Why your size is driven by{" "}
            {worstCaseSeason
              ? <span style={{ color: SEASON_META[worstCaseSeason].color }}>{SEASON_META[worstCaseSeason].label}</span>
              : "the worst season"}
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            Batteries and panels are sized for your highest-demand season
          </p>
        </div>
        {worstCaseSeason && (
          <span
            className="text-[9px] font-bold px-2 py-1 rounded-full whitespace-nowrap flex-shrink-0"
            style={{
              background: `${SEASON_META[worstCaseSeason].bg}`,
              color: SEASON_META[worstCaseSeason].color,
              border: `1px solid ${SEASON_META[worstCaseSeason].color}30`,
            }}
          >
            <i className={`${SEASON_META[worstCaseSeason].icon} mr-0.5`} />
            Sized for {SEASON_META[worstCaseSeason].label}
          </span>
        )}
      </div>

      {/* Season columns */}
      <div className="grid gap-0" style={{ gridTemplateColumns: `repeat(${selectedSeasons.length}, 1fr)` }}>
        {seasonData.map(({ season, total, perLoad }, idx) => {
          const meta = SEASON_META[season];
          const isWorst = season === worstCaseSeason;
          const barPct = maxWh > 0 ? (total / maxWh) * 100 : 0;
          const isLast = idx === seasonData.length - 1;

          return (
            <div
              key={season}
              className="p-3"
              style={{
                background: isWorst
                  ? `color-mix(in srgb, ${meta.color} 5%, var(--color-surface))`
                  : "var(--color-card)",
                borderRight: !isLast ? "1px solid var(--color-border)" : "none",
                borderTop: "none",
              }}
            >
              {/* Season label */}
              <div className="flex items-center gap-1.5 mb-2">
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                  style={{ background: `${meta.color}15` }}
                >
                  <i className={`${meta.icon} text-[10px]`} style={{ color: meta.color }} />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold leading-none" style={{ color: meta.color }}>
                    {meta.label}
                  </p>
                  {isWorst && (
                    <p className="text-[8px] font-bold leading-none mt-0.5" style={{ color: meta.color }}>
                      WORST
                    </p>
                  )}
                </div>
              </div>

              {/* Daily Wh */}
              <p className="text-sm font-black mb-1.5" style={{ color: isWorst ? meta.color : "var(--color-ink)" }}>
                {fmtWh(total)}
              </p>

              {/* Bar */}
              <div className="h-1.5 rounded-full mb-2" style={{ background: "var(--color-surface-muted)" }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${barPct}%`,
                    background: isWorst ? meta.color : `${meta.color}80`,
                  }}
                />
              </div>

              {/* All loads — collapsible after COLLAPSE_THRESHOLD */}
              {perLoad.length > 0 ? (
                <SeasonLoadList perLoad={perLoad} meta={meta} colorMap={globalColorMap} />
              ) : (
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>No loads active</p>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer note */}
      <div
        className="px-4 py-2.5"
        style={{ borderTop: "1px solid var(--color-border)", background: "var(--color-surface-muted)" }}
      >
        <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-information-line mr-1" />
          Seasonal hours are sourced from expert-reviewed defaults. Loads without seasonal variation (fridge, router) use the same Wh year-round. Manual time overrides apply to all seasons.
        </p>
      </div>
    </div>
  );
}