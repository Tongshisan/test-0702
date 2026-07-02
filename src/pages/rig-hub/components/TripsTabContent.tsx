/**
 * TripsTabContent — Real Trips tab content for the Rig Hub
 *
 * Shows:
 *  - Quick-start cards: Trip Planner, Trip Mode, Campsite Finder
 *  - Recent trips preview (from saved trips)
 *  - Travel Hub link
 *  - Adventure map preview
 */

import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { OffGridSystem } from "@/lib/systemData";

interface TripPreview {
  id: string;
  name: string;
  start_date: string;
  end_date: string | null;
  status: string;
  stops_count: number;
}

interface Props {
  system: OffGridSystem;
}

export default function TripsTabContent({ system }: Props) {
  const { user } = useAuth();
  const [trips, setTrips] = useState<TripPreview[]>([]);
  const [loading, setLoading] = useState(true);

  const loadTrips = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    try {
      const { data } = await supabase
        .from("trips")
        .select("id, name, start_date, end_date, status")
        .eq("system_id", system.id)
        .order("start_date", { ascending: false })
        .limit(5);

      if (data && data.length > 0) {
        // Get stop counts
        const tripIds = data.map((t) => t.id);
        const { data: stops } = await supabase
          .from("trip_stops")
          .select("trip_id")
          .in("trip_id", tripIds);

        const stopCounts: Record<string, number> = {};
        stops?.forEach((s) => {
          stopCounts[s.trip_id] = (stopCounts[s.trip_id] ?? 0) + 1;
        });

        setTrips(data.map((t) => ({ ...t, stops_count: stopCounts[t.id] ?? 0 })) as TripPreview[]);
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, [user, system.id]);

  useEffect(() => { loadTrips(); }, [loadTrips]);

  const formatDate = (d: string) => {
    const date = new Date(d);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  const statusColor = (s: string) => {
    switch (s) {
      case "active": return "var(--color-success)";
      case "planned": return "var(--color-build)";
      case "completed": return "var(--color-ink-faint)";
      default: return "var(--color-ink-faint)";
    }
  };

  return (
    <div className="space-y-6">
      {/* Quick-start cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          to="/trip-planner"
          className="rounded-2xl border p-5 cursor-pointer transition-all hover:opacity-90"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-3" style={{ background: "color-mix(in srgb, var(--color-travel) 12%, transparent)" }}>
            <i className="ri-route-line text-lg" style={{ color: "var(--color-travel)" }} />
          </div>
          <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Trip Planner</h3>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Plan multi-stop trips with route optimization, solar viability checks, and weather-alert integration.
          </p>
          <div className="flex items-center gap-1 mt-3 text-[10px] font-bold" style={{ color: "var(--color-travel)" }}>
            Plan a trip <i className="ri-arrow-right-line" />
          </div>
        </Link>

        <Link
          to="/trip-mode"
          className="rounded-2xl border p-5 cursor-pointer transition-all hover:opacity-90"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-3" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
            <i className="ri-compass-3-line text-lg" style={{ color: "var(--color-build)" }} />
          </div>
          <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Trip Mode</h3>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Check battery viability for upcoming trips, simulate power budget, and get solar forecasts for your destination.
          </p>
          <div className="flex items-center gap-1 mt-3 text-[10px] font-bold" style={{ color: "var(--color-build)" }}>
            Check viability <i className="ri-arrow-right-line" />
          </div>
        </Link>

        <Link
          to="/campsites"
          className="rounded-2xl border p-5 cursor-pointer transition-all hover:opacity-90"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-xl mb-3" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
            <i className="ri-tent-line text-lg" style={{ color: "var(--color-learn)" }} />
          </div>
          <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Campsite Finder</h3>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Discover and review campsites, dump points, and free camping spots with community intel and solar exposure data.
          </p>
          <div className="flex items-center gap-1 mt-3 text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>
            Find campsites <i className="ri-arrow-right-line" />
          </div>
        </Link>
      </div>

      {/* Recent trips */}
      {!loading && trips.length > 0 && (
        <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-travel) 10%, transparent)" }}>
                <i className="ri-road-map-line text-sm" style={{ color: "var(--color-travel)" }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Recent Trips</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{trips.length} trip{trips.length !== 1 ? "s" : ""} for this rig</p>
              </div>
            </div>
            <Link to="/trip-planner" className="text-xs font-bold cursor-pointer" style={{ color: "var(--color-travel)" }}>
              View all <i className="ri-arrow-right-line" />
            </Link>
          </div>
          <div className="px-5 py-3 space-y-2">
            {trips.map((trip) => (
              <Link
                key={trip.id}
                to={`/trip-planner?id=${trip.id}`}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-all hover:opacity-80"
                style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}
              >
                <div
                  className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: `color-mix(in srgb, ${statusColor(trip.status)} 10%, transparent)` }}
                >
                  <i className="ri-route-line text-xs" style={{ color: statusColor(trip.status) }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{trip.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                      {formatDate(trip.start_date)}
                      {trip.end_date && ` — ${formatDate(trip.end_date)}`}
                    </span>
                    <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>·</span>
                    <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{trip.stops_count} stops</span>
                  </div>
                </div>
                <span
                  className="text-[9px] font-bold px-2 py-0.5 rounded-full flex-shrink-0"
                  style={{ background: `color-mix(in srgb, ${statusColor(trip.status)} 8%, transparent)`, color: statusColor(trip.status) }}
                >
                  {trip.status}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {!loading && trips.length === 0 && (
        <div
          className="rounded-2xl border p-8 text-center"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}
        >
          <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-surface-subtle)" }}>
            <i className="ri-road-map-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No trips yet</p>
          <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>
            Plan your first adventure — check battery viability before you go.
          </p>
          <Link
            to="/trip-planner"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-travel)" }}
          >
            <i className="ri-route-line" /> Plan a Trip
          </Link>
        </div>
      )}

      {/* Travel Hub + Adventure Map */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/travel"
          className="rounded-2xl border p-5 cursor-pointer transition-all hover:opacity-90"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
              <i className="ri-compass-discover-line text-lg" style={{ color: "var(--color-learn)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Travel Hub</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Adventure maps, pin journals &amp; community spots</p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>
            Explore Travel Hub <i className="ri-arrow-right-line" />
          </div>
        </Link>

        <Link
          to="/solar-forecast"
          className="rounded-2xl border p-5 cursor-pointer transition-all hover:opacity-90"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          <div className="flex items-center gap-3 mb-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
              <i className="ri-sun-line text-lg" style={{ color: "var(--color-warning)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Solar Forecast</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Solar production estimates for your destinations</p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>
            Check forecast <i className="ri-arrow-right-line" />
          </div>
        </Link>
      </div>
    </div>
  );
}