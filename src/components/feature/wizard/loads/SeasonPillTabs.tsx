/**
 * SeasonPillTabs — multi-season tab pill bar for the loads step.
 * Summer → Autumn → Winter → Spring canonical order.
 */
import { type SeasonKey } from "@/lib/seasonDetect";
import { fmtWh } from "./utils";

interface SeasonTabMeta {
  label: string;
  icon: string;
  color: string;
}

const SEASON_META_TABS: Record<SeasonKey, SeasonTabMeta> = {
  summer: { label: "Summer", icon: "ri-sun-line",       color: "var(--color-season-summer)" },
  autumn: { label: "Autumn", icon: "ri-leaf-line",      color: "var(--color-season-autumn)" },
  winter: { label: "Winter", icon: "ri-snowflake-line", color: "var(--color-season-winter)" },
  spring: { label: "Spring", icon: "ri-flower-line",    color: "var(--color-season-spring)" },
};

const CANONICAL_ORDER: SeasonKey[] = ["summer", "autumn", "winter", "spring"];

interface SeasonPillTabsProps {
  selectedSeasons: SeasonKey[];
  activeSeasonMode: SeasonKey | "all";
  onSetActiveSeasonMode: (mode: SeasonKey | "all") => void;
  /** Computes total Wh for a season — passed from parent for correctness */
  getSeasonTotalWh: (season: SeasonKey) => number;
  /** Computes load count for a season — passed from parent */
  getSeasonLoadCount: (season: SeasonKey) => number;
}

export default function SeasonPillTabs({
  selectedSeasons,
  activeSeasonMode,
  onSetActiveSeasonMode,
  getSeasonTotalWh,
  getSeasonLoadCount,
}: SeasonPillTabsProps) {
  const orderedSeasons = CANONICAL_ORDER.filter((s) => selectedSeasons.includes(s));

  return (
    <div className="mb-4">
      <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-calendar-line mr-0.5" /> Season planning lens
      </p>
      <div className="flex items-center gap-2">
        {orderedSeasons.map((s) => {
          const sm = SEASON_META_TABS[s];
          const isActive = activeSeasonMode === s;
          const totalWh = getSeasonTotalWh(s);
          const loadCount = getSeasonLoadCount(s);
          return (
            <button
              key={s}
              onClick={() => onSetActiveSeasonMode(s)}
              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-3 rounded-full text-[11px] font-bold cursor-pointer transition-all whitespace-nowrap"
              style={{
                background: isActive
                  ? `color-mix(in srgb, ${sm.color} 15%, var(--color-surface))`
                  : "var(--color-surface-muted)",
                color: isActive ? sm.color : "var(--color-ink-muted)",
                border: isActive
                  ? `1.5px solid ${sm.color}`
                  : "1.5px solid var(--color-border)",
                boxShadow: isActive ? `0 0 0 1px ${sm.color}30` : "none",
              }}
            >
              <i className={sm.icon} style={{ fontSize: "10px" }} />
              {sm.label}
              {totalWh > 0 && (
                <span className="text-[9px] opacity-80">{fmtWh(totalWh)}</span>
              )}
              {loadCount > 0 && (
                <span
                  className="text-[8px] font-bold px-1 py-0.5 rounded-full"
                  style={{
                    background: isActive ? `${sm.color}25` : "var(--color-border)",
                    color: isActive ? sm.color : "var(--color-ink-faint)",
                  }}
                >
                  {loadCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}