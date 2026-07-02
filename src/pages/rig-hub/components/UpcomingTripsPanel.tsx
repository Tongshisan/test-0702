/**
 * UpcomingTripsPanel — Trip Ecosystem Integration for Rig Overview
 *
 * Shows upcoming trips for this rig with pre-trip readiness checks,
 * solar coverage preview per stop, and weather cache integration.
 */

import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import FeatureTasteStrip from "@/components/feature/FeatureTasteStrip";
import { supabase } from "@/lib/supabase";
import { getDisplayName } from "@/lib/systemData";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aText: "#92400e",
  ok: "#15803d",
  okBg: "rgba(21,128,61,0.06)",
  critical: "#dc2626",
  criticalBg: "rgba(220,38,38,0.06)",
  watch: "#f97316",
  watchBg: "rgba(249,115,22,0.06)",
};

interface TripStop {
  id: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  arrive_date: string;
  nights: number | null;
  avg_sun_hours: number | null;
  coverage_pct: number | null;
  weather_temp_max: number | null;
  weather_rain_chance: number | null;
}

interface UpcomingTrip {
  id: string;
  name: string;
  start_date: string;
  end_date: string | null;
  status: string;
  total_distance_km: number | null;
  coverage_pct: number | null;
  worst_stop_name: string | null;
  worst_stop_psh: number | null;
  daysUntil: number;
  stops: TripStop[];
}

interface Props {
  systemId: string;
  systemName: string;
  batteryAh: number | null;
  totalSolarW: number | null;
  dailyWh: number | null;
  compact?: boolean;
  hideIfEmpty?: boolean;
}

export default function UpcomingTripsPanel({ systemId, systemName, batteryAh, totalSolarW, dailyWh, compact, hideIfEmpty }: Props) {
  const { user } = useAuth();
  const [trips, setTrips] = useState<UpcomingTrip[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedTrip, setExpandedTrip] = useState<string | null>(null);

  const loadTrips = useCallback(async () => {
    if (!user || !systemId) return;
    setLoading(true);

    const { data } = await supabase
      .from("trips")
      .select("id, name, start_date, end_date, status, total_distance_km, coverage_pct, worst_stop_name, worst_stop_psh")
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .in("status", ["planned", "ready", "in_progress"])
      .gte("start_date", new Date().toISOString())
      .order("start_date", { ascending: true })
      .limit(compact ? 2 : 3);

    if (!data) { setLoading(false); return; }

    const enriched = await Promise.all(
      data.map(async (trip) => {
        const daysUntil = Math.ceil((new Date(trip.start_date as string).getTime() - Date.now()) / 86400000);

        const { data: stopsData } = await supabase
          .from("trip_stops")
          .select("id, location_name, lat, lng, arrive_date, nights, avg_sun_hours, coverage_pct, weather_temp_max, weather_rain_chance")
          .eq("trip_id", trip.id)
          .order("order_index", { ascending: true })
          .limit(5);

        const stops: TripStop[] = (stopsData ?? []).map((s) => ({
          id: s.id,
          location_name: s.location_name,
          lat: s.lat,
          lng: s.lng,
          arrive_date: s.arrive_date,
          nights: s.nights,
          avg_sun_hours: s.avg_sun_hours,
          coverage_pct: s.coverage_pct,
          weather_temp_max: s.weather_temp_max,
          weather_rain_chance: s.weather_rain_chance,
        }));

        return {
          id: trip.id,
          name: trip.name as string,
          start_date: trip.start_date as string,
          end_date: trip.end_date as string | null,
          status: trip.status as string,
          total_distance_km: trip.total_distance_km as number | null,
          coverage_pct: trip.coverage_pct as number | null,
          worst_stop_name: trip.worst_stop_name as string | null,
          worst_stop_psh: trip.worst_stop_psh as number | null,
          daysUntil,
          stops,
        };
      })
    );

    setTrips(enriched);
    setLoading(false);
  }, [user, systemId, compact]);

  useEffect(() => { loadTrips(); }, [loadTrips]);

  const getReadinessStatus = (trip: UpcomingTrip) => {
    const issues: string[] = [];
    let ok = true;

    if (!batteryAh || batteryAh <= 0) { issues.push("No battery"); ok = false; }
    if (!totalSolarW || totalSolarW <= 0) { issues.push("No solar"); ok = false; }
    if (trip.worst_stop_psh != null && totalSolarW && dailyWh && dailyWh > 0) {
      const worstDailySolar = totalSolarW * trip.worst_stop_psh * 0.8;
      if (worstDailySolar < dailyWh * 0.7) { issues.push(`Low sun at ${trip.worst_stop_name ?? "worst stop"}`); ok = false; }
    }

    return { ok, issues };
  };

  if (loading) {
    return (
      <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-road-map-line text-xs" style={{ color: P.aText }} />
          </div>
          <p className="text-xs font-extrabold" style={{ color: P.ink }}>Trips</p>
        </div>
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      </div>
    );
  }

  if (trips.length === 0 && !loading) {
    if (hideIfEmpty) return null;
    return (
      <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-road-map-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Trips</p>
            {!compact && <p className="text-[9px]" style={{ color: P.inkFaint }}>No trips planned</p>}
          </div>
        </div>
        <FeatureTasteStrip feature="trip_planner" variant="teaser" className="mb-3" />
        <a
          href={`/trip-planner?systemId=${systemId}`}
          className={`flex items-center gap-2 px-3 ${compact ? 'py-2 text-[11px]' : 'py-2.5 text-xs'} font-bold text-white cursor-pointer whitespace-nowrap`}
          style={{ background: P.a, borderRadius: '12px' }}
        >
          <i className="ri-add-line text-xs" />Plan a Trip
        </a>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
      <div className={`flex items-center ${compact ? 'mb-2' : 'justify-between mb-3'}`}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-road-map-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Trips</p>
            {!compact && <p className="text-[9px]" style={{ color: P.inkFaint }}>{trips.length} planned</p>}
          </div>
        </div>
        <a
          href={`/trip-planner?systemId=${systemId}`}
          className={`flex items-center gap-1 px-2.5 ${compact ? 'py-1' : 'py-1.5'} rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap`}
          style={{ background: P.aSoft, color: P.aText, border: `1px solid ${P.aSoft}` }}
        >
          <i className="ri-add-line text-[9px]" />New
        </a>
      </div>

      <div className="flex flex-col gap-2">
        {trips.map((trip) => {
          const readiness = getReadinessStatus(trip);
          const isExpanded = expandedTrip === trip.id;
          const statusColor = trip.status === "ready" ? P.ok : trip.status === "in_progress" ? P.a : P.watch;

          return (
            <div key={trip.id} className="rounded-xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
              <button
                onClick={() => setExpandedTrip(isExpanded ? null : trip.id)}
                className="w-full flex items-start gap-2.5 p-3 text-left cursor-pointer"
              >
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${statusColor}12` }}>
                  <i className="ri-map-pin-2-line text-sm" style={{ color: statusColor }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[11px] font-bold" style={{ color: P.ink }}>{trip.name}</p>
                    <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${statusColor}12`, color: statusColor }}>
                      {trip.status.toUpperCase()}
                    </span>
                    {trip.daysUntil <= 7 && trip.daysUntil >= 0 && (
                      <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: P.criticalBg, color: P.critical }}>
                        {trip.daysUntil === 0 ? "TODAY" : `${trip.daysUntil}d`}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-1 flex-wrap">
                    <span className="text-[10px]" style={{ color: P.inkMuted }}>
                      <i className="ri-calendar-line text-[9px] mr-0.5" />
                      {new Date(trip.start_date).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    </span>
                    {trip.coverage_pct != null && (
                      <span className="text-[10px] font-semibold" style={{ color: trip.coverage_pct >= 80 ? P.ok : trip.coverage_pct >= 50 ? P.aText : P.critical }}>
                        <i className="ri-sun-line text-[9px] mr-0.5" />{trip.coverage_pct}% cover
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    {readiness.ok ? (
                      <span className="flex items-center gap-1 text-[9px] font-bold" style={{ color: P.ok }}>
                        <i className="ri-shield-check-line text-[8px]" />Trip ready
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[9px] font-bold" style={{ color: P.critical }}>
                        <i className="ri-error-warning-line text-[8px]" />{readiness.issues.length} issue{readiness.issues.length > 1 ? "s" : ""}
                      </span>
                    )}
                  </div>
                </div>
                {!compact && <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs flex-shrink-0 mt-1`} style={{ color: P.inkFaint }} />}
              </button>

              {isExpanded && !compact && (
                <div className="px-3 pb-3 border-t" style={{ borderColor: P.border }}>
                  {trip.stops.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: P.inkFaint }}>Stops</p>
                      {trip.stops.map((stop) => (
                        <div key={stop.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg" style={{ background: "color-mix(in srgb, #0000.02)" }}>
                          <i className="ri-map-pin-line text-[9px]" style={{ color: P.inkFaint }} />
                          <span className="text-[10px] font-semibold" style={{ color: P.ink }}>{stop.location_name}</span>
                          <span className="text-[9px]" style={{ color: P.inkMuted }}>
                            {stop.nights != null ? `${stop.nights}n` : ""}
                            {stop.avg_sun_hours != null ? ` · ${stop.avg_sun_hours}h sun` : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-2.5 flex-wrap">
                    <a href={`/trip-mode?tripId=${trip.id}`} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: P.a }}>
                      <i className="ri-compass-3-line text-[9px]" />Trip Mode
                    </a>
                    <a href={`/trips/${trip.id}`} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ background: P.aSoft, color: P.aText, border: `1px solid ${P.aSoft}` }}>
                      <i className="ri-file-list-line text-[9px]" />Details
                    </a>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}