function coverageColor(pct: number | null): string {
  if (pct == null) return "var(--color-ink-faint)";
  if (pct >= 100) return "var(--color-success)";
  if (pct >= 80) return "var(--color-build, var(--color-warning))";
  if (pct >= 60) return "var(--color-warning)";
  return "var(--color-danger)";
}

function coverageLabel(pct: number | null): string {
  if (pct == null) return "Unknown";
  if (pct >= 100) return "Surplus";
  if (pct >= 80) return "Good";
  if (pct >= 60) return "Tight";
  return "Insufficient";
}

interface TripStop {
  id: string;
  trip_id: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  arrive_date: string | null;
  depart_date: string | null;
  nights: number | null;
  order_index: number;
  avg_sun_hours: number | null;
  estimated_yield_wh: number | null;
  estimated_daily_load_wh: number | null;
  coverage_pct: number | null;
  notes: string | null;
  distance_from_prev_km: number | null;
  driving_duration_min: number | null;
  weather_temp_max: number | null;
  weather_rain_chance: number | null;
  weather_cloud_cover: number | null;
}

interface TripSummaryCardProps {
  stops: TripStop[];
}

export default function TripSummaryCard({ stops }: TripSummaryCardProps) {
  if (stops.length === 0) return null;
  const stopsWithData = stops.filter((s) => s.coverage_pct != null);
  if (stopsWithData.length === 0) return null;

  const avgCoverage = Math.round(stopsWithData.reduce((a, s) => a + (s.coverage_pct ?? 0), 0) / stopsWithData.length);
  const worstStop = stopsWithData.reduce((w, s) => ((s.coverage_pct ?? 100) < (w.coverage_pct ?? 100) ? s : w));
  const totalNights = stops.reduce((a, s) => a + (s.nights ?? 1), 0);
  const color = coverageColor(avgCoverage);
  const totalDist = stops.reduce((a, s) => a + (s.distance_from_prev_km ?? 0), 0);

  return (
    <div className="rounded-2xl overflow-hidden border" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
      <div className="h-2" style={{ background: "var(--color-surface-muted)" }}>
        <div className="h-full transition-all" style={{ width: `${Math.min(avgCoverage, 100)}%`, background: color }} />
      </div>
      <div className="p-4 flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Trip Summary</p>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: `${color}12`, border: `1px solid ${color}25` }}>
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
            <span className="text-[10px] font-bold" style={{ color }}>{coverageLabel(avgCoverage)}</span>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: "Avg Coverage", value: `${avgCoverage}%`, color },
            { label: "Total Nights", value: `${totalNights}`, color: "var(--color-ink-muted)" },
            { label: "Stops", value: `${stops.length}`, color: "var(--color-ink-muted)" },
            { label: "Est. Distance", value: totalDist > 0 ? `${Math.round(totalDist)} km` : "—", color: "var(--color-ink-muted)" },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col gap-0.5 p-2.5 rounded-xl" style={{ background: "var(--color-surface)" }}>
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</span>
              <span className="text-base font-black" style={{ color: stat.color }}>{stat.value}</span>
            </div>
          ))}
        </div>
        {(worstStop.coverage_pct ?? 100) < 100 && (
          <div className="flex items-center gap-2.5 p-3 rounded-xl" style={{ background: "rgba(239,68,68,0.04)", border: "1px solid rgba(239,68,68,0.12)" }}>
            <i className="ri-alert-line text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
            <div>
              <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>Tightest stop: {worstStop.location_name}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                {worstStop.avg_sun_hours?.toFixed(1)}h sun/day · {worstStop.coverage_pct}% solar coverage
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}