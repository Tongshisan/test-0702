import { useRef, useState } from "react";
import { hapticManager } from "@/lib/hapticManager";
import { type TimelineBar, type TimeSegment } from "./types";
import TimelinePreview from "./TimelinePreview";
import { type SeasonKey } from "@/lib/seasonDetect";

// Season metadata for tinting the planner with seasonal colors
const SEASON_META_PP: Record<SeasonKey, { label: string; icon: string; cssVar: string }> = {
  summer: { label: "Summer", icon: "ri-sun-line",       cssVar: "var(--color-season-summer)" },
  autumn: { label: "Autumn", icon: "ri-leaf-line",      cssVar: "var(--color-season-autumn)" },
  winter: { label: "Winter", icon: "ri-snowflake-line", cssVar: "var(--color-season-winter)" },
  spring: { label: "Spring", icon: "ri-flower-line",    cssVar: "var(--color-season-spring)" },
};

interface Props {
  bars: TimelineBar[];
  /** Season-filtered bars — when in a specific season view, only loads active that season */
  seasonFilteredBars?: TimelineBar[];
  /** The currently active season tab — used to tint bars with seasonal color variants */
  activeSeason?: SeasonKey | null;
  acPeak: number;
  peakHour: number;
  capacityWatts: number;
  staggeredPeak: number;
  staggerCalculating: boolean;
  staggerSummary: Array<{ label: string; watts: number; from: string; to: string }> | null;
  onAutoStagger: () => void;
  onDragSegment: (barId: string, segIdx: number, newStart: number, newEnd: number) => void;
  onAddSegment: (barId: string) => void;
  onEditSegment: (barId: string, segIdx: number) => void;
  onRemoveLoad: (barId: string) => void;
  onRemoveSegment: (barId: string, segIdx: number) => void;
  onUndoLastDrag: () => void;
  undoSnapshot: { barId: string; previousSegments: TimeSegment[] } | null;
  hoveredBarId: string | null;
  onHoverBar: (barId: string | null) => void;
  sortMode: string;
  onSortModeChange: (mode: string) => void;
}

export default function PowerPlannerTabContent({
  bars,
  seasonFilteredBars,
  activeSeason,
  acPeak: _acPeak,
  peakHour: _peakHour,
  capacityWatts,
  staggeredPeak: _staggeredPeak,
  staggerCalculating,
  staggerSummary,
  onAutoStagger,
  onDragSegment,
  onAddSegment,
  onEditSegment,
  onRemoveLoad,
  onRemoveSegment,
  onUndoLastDrag,
  undoSnapshot,
  hoveredBarId,
  onHoverBar,
  sortMode,
  onSortModeChange,
}: Props) {
  // When a specific season is selected, show only that season's loads in the planner.
  // Fall back to full bars when in "all seasons" mode.
  const displayBars = seasonFilteredBars ?? bars;

  const sortRef = useRef<HTMLDivElement | null>(null);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);

  return (
    <div>
      <p className="text-[11px] mb-4 flex items-center gap-1.5" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-timeline-view" />
        Drag load blocks to reschedule — shift overlapping loads to reduce peak demand
      </p>

      <div className="rounded-2xl p-4 mb-4" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
        {/* Header with Power Planner label + season badge */}
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: "var(--color-learn)", color: "#fff" }}>
              <i className="ri-timeline-view mr-0.5" /> Power Planner
            </span>
            {activeSeason && SEASON_META_PP[activeSeason] && (
              <span
                className="text-[10px] font-bold px-2 py-1 rounded-full flex items-center gap-1"
                style={{
                  background: `color-mix(in srgb, ${SEASON_META_PP[activeSeason].cssVar} 12%, var(--color-surface))`,
                  color: SEASON_META_PP[activeSeason].cssVar,
                  border: `1px solid ${SEASON_META_PP[activeSeason].cssVar}30`,
                }}
              >
                <i className={SEASON_META_PP[activeSeason].icon} style={{ fontSize: "9px" }} />
                {SEASON_META_PP[activeSeason].label} view
              </span>
            )}
          </div>

          {/* Sort + Auto-Stagger */}
          <div className="flex items-center gap-2">
            <div className="relative" ref={sortRef}>
              <button
                onClick={() => setSortDropdownOpen((v) => !v)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer"
                style={{ border: "1px solid var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-surface-muted)" }}
              >
                <i className="ri-arrow-up-down-line" /> Sort
              </button>
              {sortDropdownOpen && (
                <div className="absolute right-0 top-full mt-1 z-20 rounded-xl p-1.5 min-w-[160px] shadow-lg" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                  {[
                    { key: "default", label: "Default order" },
                    { key: "wattage", label: "Highest wattage first" },
                    { key: "energy", label: "Most Wh/day first" },
                    { key: "runtime", label: "Longest runtime first" },
                    { key: "start", label: "Earliest start first" },
                    { key: "name", label: "Name A–Z" },
                  ].map((opt) => (
                    <button
                      key={opt.key}
                      onClick={() => { hapticManager.trigger("buttonPress"); onSortModeChange(opt.key); setSortDropdownOpen(false); }}
                      className="w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer transition-all"
                      style={{ color: sortMode === opt.key ? "var(--color-learn)" : "var(--color-ink-muted)", background: sortMode === opt.key ? "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))" : "transparent" }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              onClick={onAutoStagger}
              disabled={staggerCalculating}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all disabled:opacity-60"
              style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 25%, var(--color-border))" }}
            >
              {staggerCalculating ? (
                <><i className="ri-loader-4-line animate-spin" /> Calculating...</>
              ) : (
                <><i className="ri-magic-line" /> Auto-Stagger</>
              )}
            </button>
          </div>
        </div>

        {/* Stagger summary banner */}
        {staggerSummary !== null && (
          <div
            className="rounded-xl p-3 sm:p-4 mb-3 transition-all"
            style={{
              background: staggerSummary.length > 0 ? "color-mix(in srgb, var(--color-learn) 6%, var(--color-card))" : "color-mix(in srgb, var(--color-success) 6%, var(--color-card))",
              border: `1px solid ${staggerSummary.length > 0 ? "color-mix(in srgb, var(--color-learn) 20%, var(--color-border))" : "color-mix(in srgb, var(--color-success) 20%, var(--color-border))"}`,
            }}
          >
            {staggerSummary.length === 0 ? (
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))" }}>
                  <i className="ri-check-line text-xs" style={{ color: "var(--color-success)" }} />
                </div>
                <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>No stagger needed — peak is already as low as it can go.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
                    <i className="ri-arrow-left-right-line text-xs" style={{ color: "var(--color-learn)" }} />
                  </div>
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                    Staggered {staggerSummary.length} load{staggerSummary.length !== 1 ? "s" : ""} to spread the peak
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {staggerSummary.map((s, i) => (
                    <span key={i} className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border)" }}>
                      {s.label} <span className="font-bold" style={{ color: "var(--color-ink)" }}>{s.watts}W</span>
                      <i className="ri-arrow-right-line text-[9px]" />
                      {s.from} → {s.to}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Timeline — background bands are already season-tinted via CSS vars from applyPeriodColorsForSeason */}
        {displayBars.length > 0 ? (
          <TimelinePreview
            bars={displayBars}
            activeSeason={activeSeason}
            onDragSegment={onDragSegment}
            onAddSegment={onAddSegment}
            onEditSegment={onEditSegment}
            onRemoveLoad={onRemoveLoad}
            onRemoveSegment={onRemoveSegment}
            viewMode="bars"
            capacityWatts={capacityWatts}
            highlightedBarId={hoveredBarId}
            onHoverBar={onHoverBar}
            onUndoLastDrag={onUndoLastDrag}
            undoSnapshot={undoSnapshot}
          />
        ) : (
          <div className="text-center py-6">
            <i className="ri-timeline-view text-2xl mb-2 block" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
              {bars.length > 0 && seasonFilteredBars && seasonFilteredBars.length === 0
                ? "No loads active in this season — switch to All seasons or pick a different season"
                : "Select loads on the Loads tab to see them here"}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}