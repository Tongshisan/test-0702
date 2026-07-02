import { useSeasonalProfile, type Season } from "@/hooks/useSeasonalProfile";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aLight: "rgba(180,83,9,0.10)",
  aText: "#92400e",
};

interface Props {
  systemId: string;
  lat?: number | null;
  lon?: number | null;
}

const SEASON_META: Record<Season, { label: string; icon: string; colorVar: string; bgVar: string }> = {
  spring: { label: "Spring", icon: "ri-flower-line", colorVar: "var(--color-season-spring)", bgVar: "var(--color-season-spring-10)" },
  summer: { label: "Summer", icon: "ri-sun-line", colorVar: "var(--color-season-summer)", bgVar: "var(--color-season-summer-10)" },
  autumn: { label: "Autumn", icon: "ri-leaf-line", colorVar: "var(--color-season-autumn)", bgVar: "var(--color-season-autumn-10)" },
  winter: { label: "Winter", icon: "ri-snowy-line", colorVar: "var(--color-season-winter)", bgVar: "var(--color-season-winter-10)" },
};

export default function SeasonalProfilePanel({ systemId, lat, lon }: Props) {
  const {
    selectedSeasons,
    allSeasonsData,
    seasonalData,
    seasonalBadge,
    loading,
  } = useSeasonalProfile(systemId, lat, lon, null, null);

  if (loading || !allSeasonsData) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      </div>
    );
  }

  const worstSeason = selectedSeasons.reduce((best, s) => {
    const d = allSeasonsData[s];
    if (!best || d.psh < best.psh) return d;
    return best;
  }, null as ReturnType<typeof allSeasonsData[keyof typeof allSeasonsData]> | null);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
      <div className="p-4 border-b" style={{ borderColor: P.border }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: P.aLight }}>
            <i className="ri-calendar-todo-line text-lg" style={{ color: P.a }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: P.ink }}>Seasonal Profile</p>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>{seasonalBadge} · {seasonalData?.psh ?? 0}h peak sun</p>
          </div>
        </div>
      </div>

      {/* Season comparison mini-grid */}
      <div className="grid grid-cols-2 gap-2 p-4">
        {selectedSeasons.map((season) => {
          const data = allSeasonsData[season];
          const meta = SEASON_META[season];
          const isWorst = worstSeason?.season === season;
          return (
            <div
              key={season}
              className="flex flex-col gap-1 p-2.5 rounded-xl border"
              style={{
                background: isWorst ? meta.bgVar : "var(--color-surface)",
                borderColor: isWorst ? meta.colorVar : P.border,
              }}
            >
              <div className="flex items-center gap-1.5">
                <i className={`${meta.icon} text-[10px]`} style={{ color: meta.colorVar }} />
                <span className="text-[10px] font-bold" style={{ color: meta.colorVar }}>{meta.label}</span>
                {isWorst && (
                  <span className="text-[8px] font-black px-1 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${meta.colorVar} 15%, transparent)`, color: meta.colorVar }}>
                    Worst
                  </span>
                )}
              </div>
              <p className="text-xs font-black" style={{ color: P.ink }}>{data.psh}h</p>
              <p className="text-[9px]" style={{ color: P.inkMuted }}>
                Load ×{data.loadMultiplier} · Solar ×{data.solarMultiplier}
              </p>
            </div>
          );
        })}
      </div>

      {/* Current season detail */}
      {seasonalData && (
        <div className="px-4 pb-3">
          <div className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: P.aSoft }}>
            <i className="ri-information-line text-xs mt-0.5" style={{ color: P.aText }} />
            <p className="text-[10px] leading-relaxed" style={{ color: P.inkMuted }}>
              Sizing uses the <strong style={{ color: P.aText }}>worst season</strong> from your selection ({worstSeason?.label ?? "—"}).
              {seasonalData.tempAdjustment !== 0 && ` Temperature delta: ${seasonalData.tempAdjustment > 0 ? "+" : ""}${seasonalData.tempAdjustment}°C.`}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}