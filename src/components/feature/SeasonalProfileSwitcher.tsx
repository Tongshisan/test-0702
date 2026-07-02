import { useState, useCallback } from "react";

export type Season = "spring" | "summer" | "autumn" | "winter";
export type SeasonMode = Season | "all";

interface SeasonMeta {
  season: SeasonMode;
  label: string;
  icon: string;
  color: string;
  bg: string;
  description: string;
}

const SEASONS: SeasonMeta[] = [
  {
    season: "all",
    label: "All",
    icon: "ri-calendar-line",
    color: "#7c9a6e",
    bg: "#f0fdf4",
    description: "Compare all four seasons. Solar sizing uses the worst season automatically.",
  },
  {
    season: "spring",
    label: "Spring",
    icon: "ri-flower-line",
    color: "#22c55e",
    bg: "#f0fdf4",
    description: "Rising sun hours, mild temps. Good balance of generation and moderate loads.",
  },
  {
    season: "summer",
    label: "Summer",
    icon: "ri-sun-line",
    color: "#f59e0b",
    bg: "#fffbeb",
    description: "Peak sun hours, higher ambient temps. Solar performs best but cooling loads increase.",
  },
  {
    season: "autumn",
    label: "Autumn",
    icon: "ri-leaf-line",
    color: "#d97706",
    bg: "#fef3c7",
    description: "Declining sun hours, mild temps. Balanced generation and load profile.",
  },
  {
    season: "winter",
    label: "Winter",
    icon: "ri-snowy-line",
    color: "#38bdf8",
    bg: "#f0f9ff",
    description: "Lowest sun hours, lowest temps. Solar output drops but heating loads rise.",
  },
];

const SEASON_ONLY = SEASONS.filter((s) => s.season !== "all");

interface SeasonalProfileSwitcherProps {
  currentSeason?: SeasonMode;
  onSeasonChange?: (season: SeasonMode) => void;
  compact?: boolean;
  mode?: "single" | "multi";
  selectedSeasons?: Season[];
  onSeasonsChange?: (seasons: Season[]) => void;
}

export default function SeasonalProfileSwitcher({
  currentSeason = "all",
  onSeasonChange,
  compact = false,
  mode = "single",
  selectedSeasons = ["spring", "summer", "autumn", "winter"],
  onSeasonsChange,
}: SeasonalProfileSwitcherProps) {
  const [active, setActive] = useState<SeasonMode>(currentSeason);
  const [multiActive, setMultiActive] = useState<Season[]>(selectedSeasons);

  const handleSingleChange = useCallback(
    (season: SeasonMode) => {
      setActive(season);
      onSeasonChange?.(season);
    },
    [onSeasonChange]
  );

  const handleMultiToggle = useCallback(
    (season: Season) => {
      setMultiActive((prev) => {
        const isSelected = prev.includes(season);
        let next: Season[];
        if (isSelected) {
          // Prevent unselecting the last season
          if (prev.length <= 1) return prev;
          next = prev.filter((s) => s !== season);
        } else {
          next = [...prev, season].sort(
            (a, b) =>
              SEASON_ONLY.findIndex((s) => s.season === a) -
              SEASON_ONLY.findIndex((s) => s.season === b)
          );
        }
        onSeasonsChange?.(next);
        return next;
      });
    },
    [onSeasonsChange]
  );

  // Multi-select compact mode
  if (mode === "multi" && compact) {
    return (
      <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: "#f8f6f1" }}>
        {SEASON_ONLY.map((s) => {
          const isActive = multiActive.includes(s.season as Season);
          return (
            <button
              key={s.season}
              onClick={() => handleMultiToggle(s.season as Season)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{
                background: isActive ? s.bg : "transparent",
                color: isActive ? s.color : "#a0b0a4",
              }}
            >
              <i className={`${s.icon} text-[10px]`} />
              {s.label}
            </button>
          );
        })}
      </div>
    );
  }

  // Multi-select full mode
  if (mode === "multi" && !compact) {
    const activeProfile =
      multiActive.length === 1
        ? SEASON_ONLY.find((s) => s.season === multiActive[0])!
        : SEASON_ONLY[0];

    return (
      <div className="rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: activeProfile.color }}>
              Seasonal Profile
            </p>
            <h3 className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>
              Real ERA5 climate data
            </h3>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: "#f8f6f1" }}>
            {SEASON_ONLY.map((s) => {
              const isActive = multiActive.includes(s.season as Season);
              return (
                <button
                  key={s.season}
                  onClick={() => handleMultiToggle(s.season as Season)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                  style={{
                    background: isActive ? s.bg : "transparent",
                    color: isActive ? s.color : "#a0b0a4",
                  }}
                >
                  <i className={`${s.icon} text-[10px]`} />
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-xs leading-relaxed mb-3" style={{ color: "#6b7c6e" }}>
          {multiActive.length === 4
            ? "All four seasons selected. Sizing uses the worst-case season automatically."
            : multiActive.length > 1
              ? `${multiActive.length} seasons selected. Sizing uses the worst-case among them.`
              : activeProfile.description}
        </p>

        <div className="grid grid-cols-3 gap-2">
          <div className="p-2.5 rounded-lg text-center" style={{ background: activeProfile.bg }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Solar</p>
            <p className="text-sm font-black" style={{ color: activeProfile.color }}>
              {multiActive.length > 1 ? "Worst-case" : "Dynamic"}
            </p>
          </div>
          <div className="p-2.5 rounded-lg text-center" style={{ background: activeProfile.bg }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Loads</p>
            <p className="text-sm font-black" style={{ color: activeProfile.color }}>Dynamic</p>
          </div>
          <div className="p-2.5 rounded-lg text-center" style={{ background: activeProfile.bg }}>
            <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Temp</p>
            <p className="text-sm font-black" style={{ color: activeProfile.color }}>ERA5</p>
          </div>
        </div>
      </div>
    );
  }

  // Single-select compact mode (default)
  if (compact) {
    return (
      <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: "#f8f6f1" }}>
        {SEASONS.map((s) => (
          <button
            key={s.season}
            onClick={() => handleSingleChange(s.season)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
            style={{
              background: active === s.season ? s.bg : "transparent",
              color: active === s.season ? s.color : "#a0b0a4",
            }}
          >
            <i className={`${s.icon} text-[10px]`} />
            {s.label}
          </button>
        ))}
      </div>
    );
  }

  // Single-select full mode
  const activeProfile = SEASONS.find((s) => s.season === active)!;

  return (
    <div className="rounded-2xl border p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: activeProfile.color }}>Seasonal Profile</p>
          <h3 className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>Real ERA5 climate data</h3>
        </div>
        <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: "#f8f6f1" }}>
          {SEASONS.map((s) => (
            <button
              key={s.season}
              onClick={() => handleSingleChange(s.season)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
              style={{
                background: active === s.season ? s.bg : "transparent",
                color: active === s.season ? s.color : "#a0b0a4",
              }}
            >
              <i className={`${s.icon} text-[10px]`} />
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs leading-relaxed mb-3" style={{ color: "#6b7c6e" }}>{activeProfile.description}</p>

      <div className="grid grid-cols-3 gap-2">
        <div className="p-2.5 rounded-lg text-center" style={{ background: activeProfile.bg }}>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Solar</p>
          <p className="text-sm font-black" style={{ color: activeProfile.color }}>{activeProfile.season === "all" ? "Worst-case" : "Dynamic"}</p>
        </div>
        <div className="p-2.5 rounded-lg text-center" style={{ background: activeProfile.bg }}>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Loads</p>
          <p className="text-sm font-black" style={{ color: activeProfile.color }}>Dynamic</p>
        </div>
        <div className="p-2.5 rounded-lg text-center" style={{ background: activeProfile.bg }}>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>Temp</p>
          <p className="text-sm font-black" style={{ color: activeProfile.color }}>ERA5</p>
        </div>
      </div>
    </div>
  );
}