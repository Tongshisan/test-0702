import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface DestinationStat {
  location_name: string;
  trip_count: number;
  avg_coverage_pct: number;
  avg_sun_hours: number;
  avg_nights: number;
}

interface CommunityDestinationInsightsProps {
  locationName: string;
  lat: number;
  lon: number;
}

export default function CommunityDestinationInsights({
  locationName,
  lat,
  lon,
}: CommunityDestinationInsightsProps) {
  const [stats, setStats] = useState<DestinationStat | null>(null);
  const [nearbyStats, setNearbyStats] = useState<DestinationStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);

    // Search for this destination and nearby ones in trip_stops
    const shortName = locationName.split(",")[0].trim().toLowerCase();

    supabase
      .from("trip_stops")
      .select("location_name, avg_sun_hours, coverage_pct, nights, lat, lng")
      .not("coverage_pct", "is", null)
      .not("avg_sun_hours", "is", null)
      .then(({ data }) => {
        if (!data || data.length === 0) {
          setLoading(false);
          return;
        }

        // Find stops matching this destination (fuzzy name match or proximity)
        const matchingStops = data.filter((stop) => {
          const stopName = (stop.location_name as string ?? "").toLowerCase();
          const nameMatch = stopName.includes(shortName) || shortName.includes(stopName.split(",")[0]);

          // Proximity check: within ~1 degree (~100km)
          const stopLat = stop.lat as number;
          const stopLng = stop.lng as number;
          const proximityMatch = lat && lon
            ? Math.abs(stopLat - lat) < 1.0 && Math.abs(stopLng - lon) < 1.0
            : false;

          return nameMatch || proximityMatch;
        });

        if (matchingStops.length > 0) {
          const avgCoverage = Math.round(
            matchingStops.reduce((s, r) => s + (r.coverage_pct as number), 0) / matchingStops.length
          );
          const avgSun = Math.round(
            (matchingStops.reduce((s, r) => s + (r.avg_sun_hours as number), 0) / matchingStops.length) * 10
          ) / 10;
          const avgNights = Math.round(
            matchingStops.reduce((s, r) => s + (r.nights as number ?? 1), 0) / matchingStops.length
          );

          setStats({
            location_name: locationName.split(",")[0],
            trip_count: matchingStops.length,
            avg_coverage_pct: avgCoverage,
            avg_sun_hours: avgSun,
            avg_nights: avgNights,
          });
        }

        // Find popular nearby destinations (within ~3 degrees)
        if (lat && lon) {
          const nearbyMap: Record<string, { count: number; coverage: number; sun: number }> = {};
          data.forEach((stop) => {
            const stopLat = stop.lat as number;
            const stopLng = stop.lng as number;
            const stopName = (stop.location_name as string ?? "").split(",")[0].trim();
            if (
              Math.abs(stopLat - lat) < 3.0 &&
              Math.abs(stopLng - lon) < 3.0 &&
              !stopName.toLowerCase().includes(shortName)
            ) {
              if (!nearbyMap[stopName]) nearbyMap[stopName] = { count: 0, coverage: 0, sun: 0 };
              nearbyMap[stopName].count++;
              nearbyMap[stopName].coverage += stop.coverage_pct as number;
              nearbyMap[stopName].sun += stop.avg_sun_hours as number;
            }
          });

          const nearby = Object.entries(nearbyMap)
            .filter(([, v]) => v.count >= 1)
            .map(([name, v]) => ({
              location_name: name,
              trip_count: v.count,
              avg_coverage_pct: Math.round(v.coverage / v.count),
              avg_sun_hours: Math.round((v.sun / v.count) * 10) / 10,
              avg_nights: 0,
            }))
            .sort((a, b) => b.trip_count - a.trip_count)
            .slice(0, 3);

          setNearbyStats(nearby);
        }

        setLoading(false);
      });
  }, [locationName, lat, lon]);

  if (loading) {
    return (
      <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
        <div className="px-5 py-4 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
          <div className="h-4 w-40 rounded animate-pulse" style={{ background: "#e8e3da" }} />
        </div>
        <div className="p-5 flex flex-col gap-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-14 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
          ))}
        </div>
      </div>
    );
  }

  if (!stats && nearbyStats.length === 0) return null;

  const coverageColor = (pct: number) =>
    pct >= 100 ? "var(--color-success)" : pct >= 80 ? "#84cc16" : pct >= 60 ? "#fbbf24" : pct >= 40 ? "var(--color-warning)" : "#f43f5e";

  return (
    <div
      className="rounded-2xl overflow-hidden"
      style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}
    >
      {/* Header */}
      <div
        className="px-5 py-4 border-b flex items-center gap-2.5"
        style={{ borderColor: "#f0ece4", background: "#faf8f4" }}
      >
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}>
          <i className="ri-group-line text-sm" style={{ color: "var(--color-success)" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Community Insights</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Real data from members who've been here</p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {/* This destination stats */}
        {stats && (
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
              {stats.location_name}
            </p>
            <div className="grid grid-cols-3 gap-2">
              <div
                className="rounded-xl p-3 text-center"
                style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}
              >
                <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{stats.trip_count}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>members visited</p>
              </div>
              <div
                className="rounded-xl p-3 text-center"
                style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}
              >
                <p className="text-lg font-black" style={{ color: coverageColor(stats.avg_coverage_pct) }}>
                  {stats.avg_coverage_pct}%
                </p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>avg coverage</p>
              </div>
              <div
                className="rounded-xl p-3 text-center"
                style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}
              >
                <p className="text-lg font-black" style={{ color: "#fbbf24" }}>{stats.avg_sun_hours}h</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>avg sun/day</p>
              </div>
            </div>

            {/* Coverage bar */}
            <div className="mt-3">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Community avg solar coverage</span>
                <span className="text-[9px] font-bold" style={{ color: coverageColor(stats.avg_coverage_pct) }}>
                  {stats.avg_coverage_pct}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full" style={{ background: "var(--color-surface-muted)" }}>
                <div
                  className="h-1.5 rounded-full transition-all"
                  style={{
                    width: `${Math.min(stats.avg_coverage_pct, 100)}%`,
                    background: coverageColor(stats.avg_coverage_pct),
                  }}
                />
              </div>
            </div>
          </div>
        )}

        {/* Nearby popular destinations */}
        {nearbyStats.length > 0 && (
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
              Popular nearby destinations
            </p>
            <div className="flex flex-col gap-2">
              {nearbyStats.map((nearby) => (
                <div
                  key={nearby.location_name}
                  className="flex items-center gap-3 p-3 rounded-xl"
                  style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(249,115,22,0.08)" }}>
                    <i className="ri-map-pin-line text-sm" style={{ color: "var(--color-warning)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{nearby.location_name}</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      {nearby.trip_count} builder{nearby.trip_count !== 1 ? "s" : ""} · {nearby.avg_sun_hours}h sun/day
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-black" style={{ color: coverageColor(nearby.avg_coverage_pct) }}>
                      {nearby.avg_coverage_pct}%
                    </p>
                    <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>coverage</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
