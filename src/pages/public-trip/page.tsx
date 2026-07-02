import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import PageSEO from "@/components/base/PageSEO";
import PageShell from "@/components/feature/PageShell";
import { calculateTripViability, type ViabilityInputStop } from "@/lib/tripViability";
import { normalizeAndValidateSystem } from "@/lib/systemSchema";
import type { OffGridSystem } from "@/lib/systemData";
import { loadAllSystemsAsync, getActiveSystemId } from "@/lib/systemData";

interface TripStop {
  id: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  arrive_date: string | null;
  depart_date: string | null;
  nights: number | null;
  order_index: number;
  avg_sun_hours: number | null;
  coverage_pct: number | null;
  distance_from_prev_km: number | null;
  driving_duration_min: number | null;
  weather_temp_max: number | null;
  weather_rain_chance: number | null;
  weather_cloud_cover: number | null;
  estimated_yield_wh: number | null;
  estimated_daily_load_wh: number | null;
}

interface Trip {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  coverage_pct: number | null;
  worst_stop_name: string | null;
  worst_stop_psh: number | null;
  user_id: string;
  system_id: string;
  status: string;
  is_public: boolean;
  view_count: number;
  clone_count: number;
}

function coverageColor(pct: number | null): string {
  if (pct == null) return "#94a3b8";
  if (pct >= 100) return "var(--color-success)";
  if (pct >= 80) return "var(--color-warning)";
  if (pct >= 60) return "var(--color-warning-alt)";
  return "#f43f5e";
}

function coverageLabel(pct: number | null): string {
  if (pct == null) return "Unknown";
  if (pct >= 100) return "Surplus";
  if (pct >= 80) return "Good";
  if (pct >= 60) return "Tight";
  return "Insufficient";
}

function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en", { day: "numeric", month: "short" });
}

function formatDateFull(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}

function statusColor(status: string): string {
  switch (status) {
    case "surplus": return "var(--color-success)";
    case "comfortable": return "#38bdf8";
    case "tight": return "var(--color-warning-alt)";
    case "critical": return "#f43f5e";
    default: return "#94a3b8";
  }
}

function statusLabel(status: string): string {
  switch (status) {
    case "surplus": return "Surplus";
    case "comfortable": return "Comfortable";
    case "tight": return "Tight";
    case "critical": return "Critical";
    default: return "Unknown";
  }
}

export default function PublicTripPage() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [stops, setStops] = useState<TripStop[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ownerName, setOwnerName] = useState<string | null>(null);
  const [ownerSystem, setOwnerSystem] = useState<OffGridSystem | null>(null);
  const [viabilityResult, setViabilityResult] = useState<ReturnType<typeof calculateTripViability> | null>(null);
  const [showEmbed, setShowEmbed] = useState(false);
  const [cloned, setCloned] = useState(false);
  const [cloning, setCloning] = useState(false);

  useEffect(() => {
    const fetchTrip = async () => {
      if (!token) { setError("Invalid link"); setLoading(false); return; }

      const { data: tripData } = await supabase
        .from("trips")
        .select("id, name, start_date, end_date, coverage_pct, worst_stop_name, worst_stop_psh, user_id, system_id, status, is_public, share_token, view_count, clone_count")
        .eq("share_token", token)
        .eq("is_public", true)
        .maybeSingle();

      if (!tripData) { setError("Trip not found or not public"); setLoading(false); return; }

      const trip = tripData as Trip;
      setTrip(trip);

      // Fetch owner profile
      const { data: profileData } = await supabase.from("profiles").select("display_name").eq("id", trip.user_id).maybeSingle();
      if (profileData) setOwnerName((profileData as { display_name: string }).display_name);

      // Fetch owner's system for viability calc
      const { data: systemData } = await supabase
        .from("saved_systems")
        .select("*")
        .eq("id", trip.system_id)
        .maybeSingle();
      if (systemData) {
        const sys = normalizeAndValidateSystem(systemData);
        setOwnerSystem(sys);
      }

      // Increment view count
      await supabase.from("trips").update({ view_count: (tripData.view_count ?? 0) + 1 }).eq("id", trip.id);

      // Fetch stops
      const { data: stopsData } = await supabase
        .from("trip_stops")
        .select("*")
        .eq("trip_id", trip.id)
        .order("order_index");

      if (stopsData) {
        const typedStops = stopsData as TripStop[];
        setStops(typedStops);

        // Calculate viability if we have the system
        if (systemData) {
          const sys = normalizeAndValidateSystem(systemData);
          const inputStops: ViabilityInputStop[] = typedStops.map((s) => ({
            id: s.id,
            location_name: s.location_name,
            order_index: s.order_index,
            lat: s.lat,
            lng: s.lng,
            arrive_date: s.arrive_date,
            nights: s.nights,
            avg_sun_hours: s.avg_sun_hours,
            distance_from_prev_km: s.distance_from_prev_km,
            driving_duration_min: s.driving_duration_min,
            weather_cloud_cover: s.weather_cloud_cover,
            weather_rain_chance: s.weather_rain_chance,
          }));
          const result = calculateTripViability(inputStops, sys, 100);
          setViabilityResult(result);
        }
      }

      setLoading(false);
    };
    fetchTrip();
  }, [token]);

  const handleClone = async () => {
    if (!user || !trip) {
      navigate("/auth?returnTo=/trip/" + token);
      return;
    }

    setCloning(true);

    // Load user's active system
    const allSystems = await loadAllSystemsAsync();
    const activeId = getActiveSystemId();
    const userSystem = allSystems.find((s) => s.id === activeId) ?? allSystems[0];

    if (!userSystem) {
      setCloning(false);
      return;
    }

    // Create new trip
    const { data: newTrip } = await supabase.from("trips").insert({
      user_id: user.id,
      system_id: userSystem.id,
      name: trip.name + " (cloned)",
      start_date: trip.start_date,
      end_date: trip.end_date,
      status: "planned",
    }).select().maybeSingle();

    if (newTrip) {
      // Clone stops
      const newStops = stops.map((s, i) => ({
        trip_id: (newTrip as Trip).id,
        location_name: s.location_name,
        lat: s.lat,
        lng: s.lng,
        arrive_date: s.arrive_date,
        depart_date: s.depart_date,
        nights: s.nights,
        order_index: i,
        notes: s.notes,
      }));

      await supabase.from("trip_stops").insert(newStops);

      // Increment clone count
      await supabase.from("trips").update({ clone_count: (trip.clone_count ?? 0) + 1 }).eq("id", trip.id);

      setCloned(true);
      setTimeout(() => {
        navigate("/trip-planner");
      }, 1500);
    }

    setCloning(false);
  };

  const embedCode = trip && token
    ? `<iframe src="${window.location.origin}/trip/${token}" width="100%" height="600" frameborder="0" style="border-radius: 16px; border: 1px solid #e8e3da;"></iframe>`
    : "";

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#f8f6f1" }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(249,115,22,0.3)", borderTopColor: "var(--color-warning)" }} />
      </div>
    );
  }

  if (error || !trip) {
    return (
      <PageShell seoTitle="Trip Not Found | DIY Off-Grid Advisor" seoDescription="This trip is not available.">
        <div className="flex flex-col items-center justify-center min-h-[60vh] px-6 text-center">
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-5" style={{ background: "#f0ece4", border: "1px solid #e8e3da" }}>
            <i className="ri-error-warning-line text-2xl" style={{ color: "#f43f5e" }} />
          </div>
          <h1 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>{error ?? "Trip not found"}</h1>
          <p className="text-sm mb-6" style={{ color: "#7a8a7c" }}>This trip may have been made private or the link has expired.</p>
          <Link to="/trip-planner" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-build, #f97316)" }}>
            <i className="ri-route-line" />Go to Trip Planner
          </Link>
        </div>
      </PageShell>
    );
  }

  const totalNights = stops.reduce((a, s) => a + (s.nights ?? 1), 0);
  const totalDist = stops.reduce((a, s) => a + (s.distance_from_prev_km ?? 0), 0);
  const color = coverageColor(trip.coverage_pct);
  const viabilityColor = viabilityResult ? (viabilityResult.overallViabilityPct >= 80 ? "var(--color-success)" : viabilityResult.overallViabilityPct >= 60 ? "var(--color-warning-alt)" : "#f43f5e") : color;

  return (
    <PageShell seoTitle={`${trip.name} — Off-Grid Trip Plan`} seoDescription={`${stops.length}-stop off-grid trip plan. ${totalNights} nights, ${Math.round(totalDist)} km.`} seoKeywords="off-grid trip, solar camping, van life itinerary" canonical={`/trip/${token}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        "@context": "https://schema.org",
        "@type": "HowTo",
        "name": trip.name,
        "description": `An off-grid solar trip plan with ${stops.length} stops over ${totalNights} nights.`,
        "totalTime": `P${totalNights}D`,
        "step": stops.map((stop, i) => ({
          "@type": "HowToStep",
          "position": i + 1,
          "name": stop.location_name,
          "text": `Stay ${stop.nights ?? 1} night${(stop.nights ?? 1) !== 1 ? "s" : ""}${stop.avg_sun_hours ? ` · ${stop.avg_sun_hours.toFixed(1)}h sun/day` : ""}${stop.coverage_pct ? ` · ${stop.coverage_pct}% solar coverage` : ""}`,
        }))
      }) }} />
      <div>
        <div className="max-w-3xl mx-auto px-6 py-8">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full" style={{ background: "rgba(249,115,22,0.10)", color: "var(--color-warning)", border: "1px solid rgba(249,115,22,0.25)" }}>
                  Shared Trip
                </span>
                {ownerName && <span className="text-[11px]" style={{ color: "#9a9a8a" }}>by {ownerName}</span>}
                <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#7a8a7c" }}>
                  <i className="ri-eye-line mr-1" />{trip.view_count ?? 0} views
                </span>
              </div>
              <h1 className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>{trip.name}</h1>
              <p className="text-sm mt-1" style={{ color: "#9a9a8a" }}>
                {trip.start_date ? formatDateFull(trip.start_date) : "Date TBD"} · {stops.length} stops · {totalNights} nights
              </p>
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full flex-shrink-0" style={{ background: `${viabilityColor}12`, border: `1px solid ${viabilityColor}25` }}>
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: viabilityColor }} />
              <span className="text-[10px] font-bold" style={{ color: viabilityColor }}>
                {viabilityResult ? `${viabilityResult.overallViabilityPct}% viable` : coverageLabel(trip.coverage_pct)}
              </span>
            </div>
          </div>

          {/* Viability timeline (if available) */}
          {viabilityResult && viabilityResult.stops.length > 0 && (
            <div className="rounded-2xl border overflow-hidden mb-6" style={{ background: "#fff", borderColor: "#e8e3da" }}>
              <div className="p-4 border-b" style={{ borderColor: "#f0ece4" }}>
                <div className="flex items-center gap-2 mb-2">
                  <i className="ri-battery-charge-line text-sm" style={{ color: viabilityColor }} />
                  <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Battery Timeline</p>
                </div>
                <div className="h-2 rounded-full overflow-hidden mb-2" style={{ background: "#f0ece4" }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, viabilityResult.overallViabilityPct)}%`, background: viabilityColor }} />
                </div>
                <div className="flex items-center gap-4 flex-wrap">
                  <span className="text-[10px]" style={{ color: "#9a9a8a" }}>
                    <i className="ri-route-line mr-1" />{viabilityResult.totalDistanceKm} km
                  </span>
                  <span className="text-[10px]" style={{ color: "#9a9a8a" }}>
                    <i className="ri-sun-line mr-1" />{viabilityResult.totalSolarYieldWh.toLocaleString()}Wh solar
                  </span>
                  <span className="text-[10px]" style={{ color: "#9a9a8a" }}>
                    <i className="ri-plug-line mr-1" />{viabilityResult.totalLoadWh.toLocaleString()}Wh consumed
                  </span>
                </div>
              </div>
              <div className="p-4 flex flex-col gap-2">
                {viabilityResult.stops.map((stop, i) => {
                  const sc = statusColor(stop.status);
                  return (
                    <div key={stop.stopId} className="flex items-center gap-3">
                      <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 text-[10px] font-black" style={{ background: `${sc}15`, color: sc }}>
                        {i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{stop.stopName}</span>
                          <span className="text-[9px] font-semibold" style={{ color: sc }}>{statusLabel(stop.status)}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                            <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, stop.minSocPct))}%`, background: sc }} />
                          </div>
                          <span className="text-[9px] flex-shrink-0" style={{ color: "#9a9a8a" }}>
                            {stop.startingSocPct}% → {stop.minSocPct}% → {stop.endingSocPct}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Summary stats */}
          <div className="grid grid-cols-4 gap-2 mb-6">
            {[
              { label: "Stops", value: `${stops.length}`, color: "#7a8a7c" },
              { label: "Nights", value: `${totalNights}`, color: "#7a8a7c" },
              { label: "Est. Distance", value: totalDist > 0 ? `${Math.round(totalDist)} km` : "—", color: "#7a8a7c" },
              { label: "Avg Coverage", value: `${trip.coverage_pct ?? "—"}%`, color },
            ].map((stat) => (
              <div key={stat.label} className="flex flex-col gap-0.5 p-3 rounded-xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
                <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>{stat.label}</span>
                <span className="text-lg font-black" style={{ color: stat.color }}>{stat.value}</span>
              </div>
            ))}
          </div>

          {/* Stops */}
          <div className="flex flex-col gap-3 mb-8">
            {stops.map((stop, i) => (
              <div key={stop.id} className="flex items-start gap-3 p-4 rounded-2xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
                <div className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0 text-sm font-black" style={{ background: "var(--color-build, #f97316)", color: "#fff" }}>
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{stop.location_name}</p>
                  <div className="flex items-center gap-3 flex-wrap mt-1">
                    {stop.arrive_date && (
                      <span className="text-[10px]" style={{ color: "#9a9a8a" }}>
                        <i className="ri-calendar-line mr-1" />{formatDate(stop.arrive_date)}
                        {stop.nights && ` · ${stop.nights} night${stop.nights !== 1 ? "s" : ""}`}
                      </span>
                    )}
                    {stop.distance_from_prev_km != null && i > 0 && (
                      <span className="text-[10px]" style={{ color: "#9a9a8a" }}>
                        <i className="ri-road-map-line mr-1" />{Math.round(stop.distance_from_prev_km)} km
                        {stop.driving_duration_min && ` · ${Math.round(stop.driving_duration_min / 60 * 10) / 10}h drive`}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-wrap mt-2">
                    {stop.avg_sun_hours != null && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "rgba(249,115,22,0.08)", color: "var(--color-warning)" }}>
                        <i className="ri-sun-line mr-1" />{stop.avg_sun_hours.toFixed(1)}h sun/day
                      </span>
                    )}
                    {stop.coverage_pct != null && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: `${coverageColor(stop.coverage_pct)}12`, color: coverageColor(stop.coverage_pct) }}>
                        {stop.coverage_pct}% coverage
                      </span>
                    )}
                    {stop.estimated_yield_wh != null && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#7a8a7c" }}>
                        ~{stop.estimated_yield_wh.toLocaleString()}Wh/day
                      </span>
                    )}
                    {(stop.weather_rain_chance ?? 0) > 50 && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "rgba(56,189,248,0.08)", color: "#0ea5e9" }}>
                        <i className="ri-rainy-line mr-1" />{stop.weather_rain_chance}% rain
                      </span>
                    )}
                  </div>
                </div>
                {stop.lat && stop.lng && (
                  <a
                    href={`https://www.google.com/maps?q=${stop.lat},${stop.lng}`}
                    target="_blank"
                    rel="nofollow noopener"
                    className="flex-shrink-0 w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer"
                    style={{ background: "#f0ece4" }}
                  >
                    <i className="ri-map-pin-line text-sm" style={{ color: "#7a8a7c" }} />
                  </a>
                )}
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-3">
            {/* Clone trip */}
            <div className="p-5 rounded-2xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Clone this trip</p>
                  <p className="text-[11px]" style={{ color: "#7a8a7c" }}>
                    Copy this route into your own planner with your system specs. {trip.clone_count ? `${trip.clone_count} others have cloned it.` : ""}
                  </p>
                </div>
                <button
                  onClick={handleClone}
                  disabled={cloning || cloned}
                  className="flex-shrink-0 flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  style={{ background: "var(--color-build, #f97316)" }}
                >
                  {cloned ? (
                    <><i className="ri-check-line" />Cloned!</>
                  ) : cloning ? (
                    <><i className="ri-loader-4-line animate-spin" />Cloning...</>
                  ) : (
                    <><i className="ri-file-copy-line" />Clone Trip</>
                  )}
                </button>
              </div>
            </div>

            {/* Embed */}
            <div className="p-5 rounded-2xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
              <button
                onClick={() => setShowEmbed(!showEmbed)}
                className="flex items-center justify-between w-full cursor-pointer"
              >
                <div className="text-left">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Embed this trip</p>
                  <p className="text-[11px]" style={{ color: "#7a8a7c" }}>Add this trip to your blog or forum post</p>
                </div>
                <i className={`${showEmbed ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`} style={{ color: "#a0b0a4" }} />
              </button>
              {showEmbed && (
                <div className="mt-3">
                  <div className="p-3 rounded-xl text-[11px] font-mono break-all" style={{ background: "#f8f6f1", border: "1px solid #e8e3da", color: "#7a8a7c" }}>
                    {embedCode}
                  </div>
                  <button
                    onClick={() => { navigator.clipboard.writeText(embedCode); }}
                    className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer"
                    style={{ color: "var(--color-warning)" }}
                  >
                    <i className="ri-clipboard-line" />Copy embed code
                  </button>
                </div>
              )}
            </div>

            {/* CTA */}
            <div className="p-5 rounded-2xl text-center" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
              <p className="text-sm font-bold mb-2" style={{ color: "var(--color-ink)" }}>Plan your own off-grid trip</p>
              <p className="text-xs mb-4" style={{ color: "#7a8a7c" }}>Build a multi-stop itinerary with solar forecasts, weather, and driving distances.</p>
              <Link to="/trip-planner" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-build, #f97316)" }}>
                <i className="ri-route-line" />Start Planning
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}