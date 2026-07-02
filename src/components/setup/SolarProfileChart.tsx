import { useMemo } from "react";
import { SolarProfile, getSeasonMonths } from "@/lib/solarApi";

interface Props {
  profile: SolarProfile;
  selectedSeasons: string[];
  worstMonth: { psh: number; monthName: string; month: number; season: string } | null;
  color: string;
  loading?: boolean;
}

const SEASON_COLORS: Record<string, string> = {
  summer: "var(--color-season-summer)",
  autumn: "var(--color-season-autumn)",
  spring: "var(--color-season-spring)",
  winter: "var(--color-season-winter)",
};

const SEASON_LABELS: Record<string, string> = {
  summer: "Summer",
  autumn: "Autumn",
  spring: "Spring",
  winter: "Winter",
};

export default function SolarProfileChart({ profile, selectedSeasons, worstMonth, color, loading }: Props) {
  const maxPsh = useMemo(() => Math.max(...profile.monthly.map((m) => m.psh), 1), [profile]);

  // Which months are in selected seasons?
  const selectedMonths = useMemo(() => {
    const set = new Set<number>();
    for (const season of selectedSeasons) {
      const months = getSeasonMonths(season, profile.isNorthernHemisphere);
      months.forEach((m) => set.add(m));
    }
    return set;
  }, [selectedSeasons, profile.isNorthernHemisphere]);

  // Get season for a given month (for coloring)
  const getMonthSeason = (month: number): string | null => {
    for (const season of ["summer", "autumn", "winter", "spring"]) {
      const months = getSeasonMonths(season, profile.isNorthernHemisphere);
      if (months.includes(month)) return season;
    }
    return null;
  };

  if (loading) {
    return (
      <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-4 h-4 flex items-center justify-center">
            <i className="ri-loader-4-line animate-spin text-white/30 text-sm" />
          </div>
          <p className="text-xs text-white/30">Fetching real solar data for your location...</p>
        </div>
        <div className="flex items-end gap-1 h-20">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="flex-1 bg-white/5 rounded-t animate-pulse" style={{ height: `${40 + Math.random() * 40}%` }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#1a1a1a] border border-white/10 rounded-xl p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ backgroundColor: `${color}20` }}>
            <i className="ri-bar-chart-2-line text-sm" style={{ color }} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-white">Real Solar Profile</h4>
            <p className="text-[10px] text-white/30">20-year average · Open-Meteo ERA5</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[10px] text-white/25 bg-white/5 border border-white/8 rounded-full px-2 py-0.5">
            Annual avg: {profile.annualAvgPsh} hrs/day
          </span>
        </div>
      </div>

      {/* Bar chart */}
      <div className="flex items-end gap-1 h-24 mb-2">
        {profile.monthly.map((m) => {
          const isSelected = selectedMonths.has(m.month);
          const isWorst = worstMonth?.month === m.month;
          const season = getMonthSeason(m.month);
          const barColor = isSelected && season ? SEASON_COLORS[season] : "rgba(255,255,255,0.12)";
          const heightPct = Math.max(4, (m.psh / maxPsh) * 100);

          return (
            <div key={m.month} className="flex-1 flex flex-col items-center gap-0.5 group relative">
              {/* Worst month indicator */}
              {isWorst && (
                <div
                  className="absolute -top-5 left-1/2 -translate-x-1/2 text-[8px] font-bold px-1 py-0.5 rounded whitespace-nowrap"
                  style={{ backgroundColor: `${color}30`, color }}
                >
                  ★ worst
                </div>
              )}
              {/* Bar */}
              <div
                className="w-full rounded-t transition-all duration-500 relative"
                style={{
                  height: `${heightPct}%`,
                  backgroundColor: barColor,
                  outline: isWorst ? `2px solid ${color}` : "none",
                  outlineOffset: "1px",
                }}
              >
                {/* Tooltip on hover */}
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 bg-[#111] border border-white/15 rounded-lg px-2 py-1 text-[9px] text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-10 pointer-events-none">
                  {m.monthName}: {m.psh} hrs/day
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Month labels */}
      <div className="flex gap-1">
        {profile.monthly.map((m) => (
          <div key={m.month} className="flex-1 text-center">
            <span className={`text-[9px] ${selectedMonths.has(m.month) ? "text-white/60" : "text-white/20"}`}>
              {m.monthName}
            </span>
          </div>
        ))}
      </div>

      {/* Season legend */}
      {selectedSeasons.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-white/8">
          {selectedSeasons.map((s) => (
            <div key={s} className="flex items-center gap-1.5">
              <div className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: SEASON_COLORS[s] }} />
              <span className="text-[10px] text-white/40">{SEASON_LABELS[s]}</span>
            </div>
          ))}
          <div className="flex items-center gap-1.5 ml-auto">
            <div className="w-2.5 h-2.5 rounded-sm bg-white/12" />
            <span className="text-[10px] text-white/25">Not selected</span>
          </div>
        </div>
      )}

      {/* Worst month callout */}
      {worstMonth && selectedSeasons.length > 0 && (
        <div
          className="mt-3 flex items-center gap-3 rounded-lg p-3 border"
          style={{ backgroundColor: `${color}10`, borderColor: `${color}30` }}
        >
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${color}20` }}>
            <i className="ri-focus-3-line text-sm" style={{ color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-white">
              Sizing for {worstMonth.monthName} — your worst selected month
            </p>
            <p className="text-[10px] text-white/40 mt-0.5">
              {worstMonth.psh} hrs/day effective sun · {SEASON_LABELS[worstMonth.season] ?? worstMonth.season}
            </p>
          </div>
          <div className="text-right flex-shrink-0">
            <p className="text-xl font-extrabold" style={{ color }}>{worstMonth.psh}</p>
            <p className="text-[9px] text-white/30">hrs/day</p>
          </div>
        </div>
      )}
    </div>
  );
}
