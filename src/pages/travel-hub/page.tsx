import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { loadAllLocationProfiles } from "@/lib/systemData";
import HubShell from "@/components/feature/HubShell";
import SmartHandoff from "@/components/feature/SmartHandoff";
import GuestPrompt from "@/components/feature/GuestPrompt";
import SampleBuildPreview from "@/components/feature/SampleBuildPreview";
import FeatureTasteStrip from "@/components/feature/FeatureTasteStrip";
import BuildContextWidget from "@/components/feature/sidebar-widgets/BuildContextWidget";
import SmartHandoffWidget from "@/components/feature/sidebar-widgets/SmartHandoffWidget";
import QuickActionsWidget from "@/components/feature/sidebar-widgets/QuickActionsWidget";
import InfoTipsWidget from "@/components/feature/sidebar-widgets/InfoTipsWidget";
import { useTripToPins } from "./hooks/useTripToPins";
import MyAdventuresMap from "./components/MyAdventuresMap";
import CommunityAdventuresMap from "./components/CommunityAdventuresMap";
import { useRegisterPageHelp } from "@/contexts/PageHelpContext";
import { SafeRender } from "@/components/base/SafeRender";
import pageHelpContent from "@/lib/pageHelpContent";

// ── Types ─────────────────────────────────────────────────────────────────────
interface Trip {
  id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  status: "planned" | "active" | "completed";
  coverage_pct: number | null;
  stops_count: number;
}

interface TripTemplate {
  id: string;
  name: string;
  description: string;
  region: string;
  duration_days: number;
  stops_count: number;
  image: string;
  tags: string[];
  lat?: number | null;
  lng?: number | null;
}

interface Campsite {
  id: string;
  name: string;
  location_name: string;
  solar_score: number | null;
  avg_sun_hours: number | null;
  type: string;
  is_free: boolean;
  lat?: number | null;
  lng?: number | null;
}

const TABS = [
  { id: "my-adventures", label: "My Adventures", icon: "ri-map-pin-fill" },
  { id: "community", label: "Community", icon: "ri-earth-line" },
  { id: "my-trips", label: "My Trips", icon: "ri-route-line" },
  { id: "templates", label: "Templates", icon: "ri-layout-grid-line" },
  { id: "campsites", label: "Campsites", icon: "ri-tent-line" },
  { id: "planner", label: "Trip Planner", icon: "ri-map-2-line" },
];

const SEED_TEMPLATES: TripTemplate[] = [
  { id: "t1", name: "Great Ocean Road", description: "Australia's most iconic coastal drive with solar-scored stops", region: "Victoria", duration_days: 7, stops_count: 6, lat: -38.6805, lng: 143.3900, image: "https://readdy.ai/api/search-image?query=Great%20Ocean%20Road%20Australia%20coastal%20drive%20with%20Twelve%20Apostles%20limestone%20stacks%20in%20background%2C%20dramatic%20cliffs%20and%20ocean%2C%20golden%20hour%20light%2C%20photorealistic%20landscape&width=600&height=300&seq=trip-template-1&orientation=landscape", tags: ["Coastal", "7 days", "VIC"] },
  { id: "t2", name: "Red Centre Explorer", description: "Alice Springs to Uluru — the heart of Australia", region: "Northern Territory", duration_days: 5, stops_count: 4, lat: -25.3444, lng: 131.0369, image: "https://readdy.ai/api/search-image?query=Uluru%20Ayers%20Rock%20at%20sunset%20with%20red%20desert%20landscape%2C%20dramatic%20orange%20and%20purple%20sky%2C%20Australian%20outback%2C%20photorealistic%20wide%20angle&width=600&height=300&seq=trip-template-2&orientation=landscape", tags: ["Outback", "5 days", "NT"] },
  { id: "t3", name: "Tasmania Wild West", description: "Cradle Mountain to Strahan — wilderness and coast", region: "Tasmania", duration_days: 6, stops_count: 5, lat: -41.6867, lng: 145.9400, image: "https://readdy.ai/api/search-image?query=Cradle%20Mountain%20Tasmania%20with%20Dove%20Lake%20reflection%2C%20pristine%20wilderness%2C%20snow-capped%20peaks%2C%20photorealistic%20landscape%20photography&width=600&height=300&seq=trip-template-3&orientation=landscape", tags: ["Wilderness", "6 days", "TAS"] },
  { id: "t4", name: "East Coast Beaches", description: "Byron Bay to Noosa — surf, sun, and solar", region: "Queensland / NSW", duration_days: 10, stops_count: 8, lat: -28.6439, lng: 153.6150, image: "https://readdy.ai/api/search-image?query=Byron%20Bay%20lighthouse%20with%20coastal%20beach%20and%20turquoise%20water%2C%20tropical%20Queensland%20vibe%2C%20golden%20hour%2C%20photorealistic&width=600&height=300&seq=trip-template-4&orientation=landscape", tags: ["Beaches", "10 days", "QLD/NSW"] },
];

const SEED_CAMPSITES: Campsite[] = [
  { id: "c1", name: "Cape Range National Park", location_name: "Exmouth, WA", solar_score: 95, avg_sun_hours: 8.5, type: "National Park", is_free: false, lat: -22.1234, lng: 114.0123 },
  { id: "c2", name: "Wilsons Promontory", location_name: "Victoria", solar_score: 78, avg_sun_hours: 5.2, type: "National Park", is_free: false, lat: -39.0200, lng: 146.3300 },
  { id: "c3", name: "Karijini Eco Retreat", location_name: "Karijini, WA", solar_score: 92, avg_sun_hours: 7.8, type: "Eco Retreat", is_free: false, lat: -22.4800, lng: 118.3700 },
  { id: "c4", name: "Lake Boga Foreshore", location_name: "Lake Boga, VIC", solar_score: 82, avg_sun_hours: 6.1, type: "Free Camp", is_free: true, lat: -35.4600, lng: 143.6300 },
  { id: "c5", name: "Coral Bay", location_name: "Coral Bay, WA", solar_score: 96, avg_sun_hours: 8.8, type: "Coastal", is_free: false, lat: -23.1440, lng: 113.7760 },
  { id: "c6", name: "Flinders Ranges", location_name: "SA", solar_score: 88, avg_sun_hours: 7.2, type: "National Park", is_free: false, lat: -31.4200, lng: 138.7000 },
];

function coverageColor(pct: number | null): string {
  if (pct == null) return "var(--color-ink-faint)";
  if (pct >= 90) return "var(--color-success)";
  if (pct >= 70) return "var(--color-connect)";
  if (pct >= 50) return "var(--color-warning)";
  return "var(--color-danger)";
}

function coverageLabel(pct: number | null): string {
  if (pct == null) return "Unknown";
  if (pct >= 90) return "Excellent";
  if (pct >= 70) return "Good";
  if (pct >= 50) return "Moderate";
  return "Tight";
}

export default function TravelHubPage() {
  useRegisterPageHelp(pageHelpContent.travelHub, "var(--color-travel)");
  const { user } = useAuth();
  const { activeRig } = useActiveRig();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("my-adventures");
  const [trips, setTrips] = useState<Trip[]>([]);
  const [templates, setTemplates] = useState<TripTemplate[]>([]);
  const [campsites, setCampsites] = useState<Campsite[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [campsiteFilter, setCampsiteFilter] = useState<"all" | "free" | "paid">("all");
  const [convertingTrip, setConvertingTrip] = useState<string | null>(null);
  const [convertResult, setConvertResult] = useState<{tripId: string; created: number} | null>(null);
  const [guestPrompt, setGuestPrompt] = useState<{action: string; benefit?: string} | null>(null);
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);

  const { convertTrip } = useTripToPins();

  // Get rig's active location for proximity sorting
  useEffect(() => {
    if (!activeRig?.activeLocationProfileId) return;
    const profiles = loadAllLocationProfiles();
    const active = profiles.find((p) => p.id === activeRig.activeLocationProfileId);
    if (active && active.lat != null && active.lon != null) {
      setUserLat(active.lat);
      setUserLng(active.lon);
    }
  }, [activeRig?.activeLocationProfileId]);

  // Haversine distance in km
  const haversine = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLng = ((lng2 - lng1) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };

  const formatDistance = (km: number): string => {
    if (km < 1) return `${Math.round(km * 1000)} m`;
    if (km < 10) return `${km.toFixed(1)} km`;
    return `${Math.round(km)} km`;
  };

  const getDistanceKm = (lat: number | null | undefined, lng: number | null | undefined): number | null => {
    if (userLat == null || userLng == null || lat == null || lng == null) return null;
    return haversine(userLat, userLng, lat, lng);
  };

  useEffect(() => {
    setLoading(true);
    Promise.all([
      user ? supabase.from("trips").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(10) : Promise.resolve({ data: [] }),
      supabase.from("trip_templates").select("*").limit(12),
      supabase.from("campsites").select("*").order("solar_score", { ascending: false }).limit(20),
    ]).then(([tripsRes, templatesRes, campsitesRes]) => {
      setTrips((tripsRes.data as Trip[]) ?? []);
      const dbTemplates = (templatesRes.data as TripTemplate[]) ?? [];
      setTemplates(dbTemplates.length > 0 ? dbTemplates : SEED_TEMPLATES);
      const dbCampsites = (campsitesRes.data as Campsite[]) ?? [];
      setCampsites(dbCampsites.length > 0 ? dbCampsites : SEED_CAMPSITES);
      setLoading(false);
    });
  }, [user]);

  const filteredCampsites = useMemo(() => {
    let list = campsites.filter((c) => {
      if (campsiteFilter === "free" && !c.is_free) return false;
      if (campsiteFilter === "paid" && c.is_free) return false;
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return c.name.toLowerCase().includes(q) || c.location_name.toLowerCase().includes(q);
    });

    if (userLat != null && userLng != null) {
      list = [...list].sort((a, b) => {
        const distA = (a.lat != null && a.lng != null) ? haversine(userLat, userLng, a.lat, a.lng) : Infinity;
        const distB = (b.lat != null && b.lng != null) ? haversine(userLat, userLng, b.lat, b.lng) : Infinity;
        return distA - distB;
      });
    }

    return list;
  }, [campsites, campsiteFilter, searchQuery, userLat, userLng]);

  const filteredTemplates = useMemo(() => {
    let list = templates.filter((t) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return t.name.toLowerCase().includes(q) || t.region.toLowerCase().includes(q) || t.tags.some((tag) => tag.toLowerCase().includes(q));
    });

    if (userLat != null && userLng != null) {
      list = [...list].sort((a, b) => {
        const distA = (a.lat != null && a.lng != null) ? haversine(userLat, userLng, a.lat, a.lng) : Infinity;
        const distB = (b.lat != null && b.lng != null) ? haversine(userLat, userLng, b.lat, b.lng) : Infinity;
        return distA - distB;
      });
    }

    return list;
  }, [templates, searchQuery, userLat, userLng]);

  // ── Right Sidebar (standardised widgets) ──
  const rightSidebar = (
    <div className="flex flex-col gap-4">
      <BuildContextWidget
        system={user ? activeRig : null}
        contextLabel="Trip solar coverage based on"
      />

      <SmartHandoffWidget
        from="travel"
        actions={[
          { to: "learn", context: { section: "electrical-basics" } },
          { to: "community", context: { query: "camping solar" } },
          { to: "support" },
        ]}
      />

      <QuickActionsWidget
        title="Plan"
        icon="ri-compass-3-line"
        actions={[
          {
            label: "New Trip",
            icon: "ri-route-line",
            variant: "primary",
            color: "var(--color-connect)",
            onClick: () => {
              if (!user) {
                setGuestPrompt({ action: "plan trips with solar forecasts", benefit: "Add stops, see per-stop solar coverage, and get weather alerts for your build." });
                return;
              }
              navigate("/trip-planner");
            },
          },
          { label: "Quick Trip Check", icon: "ri-road-map-line", variant: "muted", to: "/trip-mode" },
          { label: "Browse Campsites", icon: "ri-tent-line", variant: "muted", to: "/campsites" },
        ]}
      />

      <InfoTipsWidget
        title="Solar Tips"
        icon="ri-sun-line"
        color="var(--color-connect)"
        tips={[
          "Park with panels facing north (AU) / south (NZ)",
          "Avoid shade from trees, buildings, roof racks",
          "Tilt panels 15-30° in winter for better angle",
          "Clean panels regularly — dust reduces output 10-20%",
        ]}
      />
    </div>
  );

  return (
    <>
    <HubShell
      hubName="Travel"
      hubTagline="Plan my next adventure"
      hubColor="var(--color-connect)"
      hubIcon="ri-route-line"
      tabs={TABS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      heroCTA={{
        label: "Plan a Trip",
        onClick: () => {
          if (!user) {
            setGuestPrompt({ action: "plan your next adventure", benefit: "Create multi-stop trips with solar forecasts based on your build specs." });
            return;
          }
          navigate("/trip-planner");
        },
        icon: "ri-route-line",
      }}
      heroSecondaryCTA={{
        label: "Quick Check",
        onClick: () => {
          if (!user) {
            setGuestPrompt({ action: "check trip viability", benefit: "See if your build will handle a destination before you leave." });
            return;
          }
          navigate("/trip-mode");
        },
        icon: "ri-road-map-line",
      }}
      rightSidebar={rightSidebar}
      seoTitle="My Travel — Off-Grid Trip Planning | DIY Off-Grid Advisor"
      seoDescription="Plan multi-stop off-grid trips with per-stop solar forecasts, weather, and driving distances. Templates, campsites, and route optimization."
      seoKeywords="off-grid trip planner, solar trip planning, van life itinerary, campsite solar, off-grid travel"
      canonical="/travel-hub"
      showBuildContext={false}
      schema={{
        "@context": "https://schema.org",
        "@type": "WebPage",
        "name": "Travel Hub — Off-Grid Trip Planning",
        "description": "Plan multi-stop off-grid trips with solar forecasts and campsite scoring.",
        "url": "https://www.diyoffgridadvisor.com/travel",
      }}
      heroStats={[
        { label: "templates", value: templates.length, icon: "ri-layout-grid-line" },
        { label: "campsites", value: campsites.length, icon: "ri-tent-line" },
        { label: "my trips", value: trips.length, icon: "ri-route-line" },
        { label: "regions", value: "AU·NZ·UK·US", icon: "ri-earth-line" },
      ]}
    >
      {/* ── MY ADVENTURES TAB ── */}
      {activeTab === "my-adventures" && (
        <div className="flex flex-col gap-4">
          {!user && (
            <GuestPrompt
              action="track your adventures on the map"
              benefit="Pin every stop, attach photos, and build a visual travel journal — all linked to your rig's solar data."
              context="banner"
              color="var(--color-connect)"
              icon="ri-map-pin-fill"
            />
          )}
          <SafeRender name="MyAdventuresMap">
            <MyAdventuresMap />
          </SafeRender>
        </div>
      )}

      {/* ── COMMUNITY ADVENTURES TAB ── */}
      {activeTab === "community" && (
        <SafeRender name="CommunityAdventuresMap">
          <CommunityAdventuresMap />
        </SafeRender>
      )}

      {/* AI Trip Debrief taste — for locked users, show in Adventures tab */}
      {activeTab === "my-adventures" && user && (
        <div className="mt-4">
          <FeatureTasteStrip feature="ai_trip_debrief" variant="teaser" />
        </div>
      )}

      {/* ── MY TRIPS TAB ── */}
      {activeTab === "my-trips" && (
        <div className="flex flex-col gap-4">
          {!user ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "1px dashed var(--color-surface-border)" }}>
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-4" style={{ background: "var(--color-surface-subtle)" }}>
                <i className="ri-route-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Plan your first trip</p>
              <p className="text-xs mb-4 max-w-xs" style={{ color: "var(--color-ink-muted)" }}>Create a free account to save multi-stop trips with solar forecasts for your build.</p>
              <div className="flex gap-2">
                <button
                  onClick={() => navigate("/auth?intent=signup")}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-connect)" }}
                >
                  Sign up free
                </button>
                <button
                  onClick={() => setActiveTab("templates")}
                  className="px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
                  style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink-muted)" }}
                >
                  Browse Templates
                </button>
              </div>

              {/* Show sample trip preview */}
              <div className="mt-8 w-full max-w-md text-left">
                <p className="text-[10px] font-black uppercase tracking-widest mb-3 text-center" style={{ color: "var(--color-ink-faint)" }}>Sample Trip Preview</p>
                <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "var(--color-connect-10)" }}>
                      <i className="ri-route-line text-xs" style={{ color: "var(--color-connect)" }} />
                    </div>
                    <div>
                      <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Great Ocean Road — 7 Days</p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>4 stops · 78% avg coverage</p>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5 mb-3">
                    {[
                      { name: "Melbourne", coverage: 78, sun: 5.1 },
                      { name: "Apollo Bay", coverage: 74, sun: 4.8 },
                      { name: "Twelve Apostles", coverage: 65, sun: 4.2 },
                      { name: "Warrnambool", coverage: 75, sun: 4.9 },
                    ].map((s) => (
                      <div key={s.name} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg" style={{ background: "var(--color-surface)" }}>
                        <span className="text-[11px] font-medium" style={{ color: "var(--color-ink)" }}>{s.name}</span>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px]" style={{ color: "var(--color-warning)" }}>{s.sun}h sun</span>
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: s.coverage >= 70 ? "color-mix(in srgb, var(--color-success) 12%, transparent)" : "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: s.coverage >= 70 ? "var(--color-success)" : "var(--color-warning)" }}>
                            {s.coverage}%
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>Based on a 24V 200Ah LiFePO4 + 350W solar setup</p>
                </div>
              </div>
            </div>
          ) : trips.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "1px dashed var(--color-surface-border)" }}>
              <i className="ri-route-line text-3xl mb-3" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No trips yet</p>
              <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>Start planning your first off-grid adventure.</p>
              <div className="flex gap-2">
                <button onClick={() => navigate("/trip-planner")} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-connect)" }}>
                  <i className="ri-add-line mr-1" />New Trip
                </button>
                <button onClick={() => setActiveTab("templates")} className="px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap" style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
                  Browse Templates
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {trips.map((trip) => {
                const color = coverageColor(trip.coverage_pct);
                return (
                  <button
                    key={trip.id}
                    onClick={() => navigate("/trip-planner")}
                    className="flex flex-col p-4 rounded-xl border text-left cursor-pointer transition-all"
                    style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{trip.name}</p>
                      {trip.coverage_pct != null && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${color}12`, color }}>
                          {coverageLabel(trip.coverage_pct)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>
                      {trip.start_date ? new Date(trip.start_date).toLocaleDateString("en", { day: "numeric", month: "short" }) : "Date TBD"}
                      {" · "}{trip.stops_count} stop{trip.stops_count !== 1 ? "s" : ""}
                    </p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)" }}>{trip.status}</span>
                      {trip.coverage_pct != null && (
                        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{trip.coverage_pct}% solar coverage</span>
                      )}
                      {trip.status === "completed" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setConvertingTrip(trip.id);
                            convertTrip(trip.id).then((res) => {
                              setConvertingTrip(null);
                              if (res.success) {
                                setConvertResult({ tripId: trip.id, created: res.created ?? 0 });
                                setTimeout(() => setConvertResult(null), 3000);
                              }
                            });
                          }}
                          disabled={convertingTrip === trip.id}
                          className="text-[9px] font-bold px-2 py-0.5 rounded-md cursor-pointer whitespace-nowrap transition-all"
                          style={{
                            background: convertResult?.tripId === trip.id ? "color-mix(in srgb, var(--color-success) 12%, transparent)" : "color-mix(in srgb, var(--color-connect) 10%, transparent)",
                            color: convertResult?.tripId === trip.id ? "var(--color-success)" : "var(--color-connect)",
                          }}
                        >
                          {convertingTrip === trip.id ? (
                            <span className="flex items-center gap-1">
                              <div className="w-3 h-3 flex items-center justify-center">
                                <i className="ri-loader-4-line text-[9px] animate-spin" />
                              </div>
                              Converting...
                            </span>
                          ) : convertResult?.tripId === trip.id ? (
                            <span className="flex items-center gap-1">
                              <div className="w-3 h-3 flex items-center justify-center">
                                <i className="ri-check-line text-[9px]" />
                              </div>
                              +{convertResult.created} pins
                            </span>
                          ) : (
                            <span className="flex items-center gap-1">
                              <div className="w-3 h-3 flex items-center justify-center">
                                <i className="ri-map-pin-add-line text-[9px]" />
                              </div>
                              Add to Map
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TEMPLATES TAB ── */}
      {activeTab === "templates" && (
        <div className="flex flex-col gap-4">
          <div className="relative mb-2">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--color-ink-faint)" }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search templates by region or style..."
              className="w-full pl-9 pr-4 py-3 rounded-xl text-sm focus:outline-none"
              style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredTemplates.map((template) => {
              const distKm = getDistanceKm(template.lat, template.lng);
              return (
              <div
                key={template.id}
                className="rounded-2xl border overflow-hidden"
                style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
              >
                <div className="h-36 overflow-hidden">
                  <img
                    src={template.image}
                    alt={template.name}
                    className="w-full h-full object-cover object-top"
                    loading="lazy"
                  />
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-subtle)", color: "var(--color-connect)" }}>{template.region}</span>
                    <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)" }}>{template.duration_days} days</span>
                    {distKm != null && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md flex items-center gap-1" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-faint)" }}>
                        <div className="w-3 h-3 flex items-center justify-center">
                          <i className="ri-map-pin-line text-[8px]" />
                        </div>
                        {formatDistance(distKm)}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>{template.name}</p>
                  <p className="text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>{template.description}</p>
                  <div className="flex items-center justify-between">
                    <div className="flex flex-wrap gap-1">
                      {template.tags.map((tag) => (
                        <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-faint)" }}>{tag}</span>
                      ))}
                    </div>
                    <button
                      onClick={() => navigate("/trip-planner")}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0"
                      style={{ background: "var(--color-connect)" }}
                    >
                      Use Template
                    </button>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── CAMPSITES TAB ── */}
      {activeTab === "campsites" && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[200px]">
              <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--color-ink-faint)" }} />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search campsites..."
                className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm focus:outline-none"
                style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
              />
            </div>
            {(["all", "free", "paid"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setCampsiteFilter(f)}
                className="px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={campsiteFilter === f
                  ? { background: "var(--color-connect-10)", color: "var(--color-connect)", border: "1px solid var(--color-connect-20)" }
                  : { background: "var(--color-card)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }
                }
              >
                {f === "all" ? "All" : f === "free" ? "Free" : "Paid"}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredCampsites.map((site) => {
              const color = coverageColor(site.solar_score);
              const distKm = getDistanceKm(site.lat, site.lng);
              return (
                <button
                  key={site.id}
                  onClick={() => navigate("/campsites")}
                  className="flex flex-col p-4 rounded-xl border text-left cursor-pointer transition-all"
                  style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{site.name}</p>
                    {site.is_free && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-md flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)", color: "var(--color-success)" }}>FREE</span>
                    )}
                  </div>
                  <p className="text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-map-pin-line mr-1" />{site.location_name}{distKm != null ? ` · ${formatDistance(distKm)}` : ""}
                  </p>
                  <div className="flex items-center gap-2 mt-auto">
                    <div className="flex items-center gap-1.5">
                      <div className="w-16 h-1.5 rounded-full" style={{ background: "var(--color-surface-subtle)" }}>
                        <div className="h-full rounded-full" style={{ width: `${site.solar_score ?? 0}%`, background: color }} />
                      </div>
                      <span className="text-[10px] font-bold" style={{ color }}>{site.solar_score ?? 0}%</span>
                    </div>
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{site.avg_sun_hours?.toFixed(1)}h sun</span>
                  </div>
                </button>
              );
            })}
          </div>

          {filteredCampsites.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <i className="ri-search-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>No campsites match your filters</p>
            </div>
          )}
        </div>
      )}

      {/* ── PLANNER TAB ── */}
      {activeTab === "planner" && (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl p-6 border" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl" style={{ background: "var(--color-connect-10)" }}>
                <i className="ri-route-line text-lg" style={{ color: "var(--color-connect)" }} />
              </div>
              <div>
                <p className="text-lg font-bold" style={{ color: "var(--color-ink)" }}>Trip Planner</p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Multi-stop planning with solar forecasts and weather</p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
              {[
                { icon: "ri-map-pin-add-line", title: "Add Stops", desc: "Build your route stop by stop" },
                { icon: "ri-sun-line", title: "Solar Forecast", desc: "Per-stop solar coverage based on your build" },
                { icon: "ri-cloud-line", title: "Weather", desc: "14-day forecast for every stop" },
              ].map((f) => (
                <div key={f.title} className="p-3 rounded-xl" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
                  <i className={`${f.icon} text-sm mb-1 block`} style={{ color: "var(--color-connect)" }} />
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{f.title}</p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{f.desc}</p>
                </div>
              ))}
            </div>
            <button
              onClick={() => navigate("/trip-planner")}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-connect)" }}
            >
              <i className="ri-route-line" />Open Trip Planner
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link
              to="/trip-templates"
              className="flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }}
            >
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "var(--color-connect-10)" }}>
                <i className="ri-layout-grid-line text-sm" style={{ color: "var(--color-connect)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Trip Templates</p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Pre-built routes for popular destinations</p>
              </div>
            </Link>
            <Link
              to="/campsites"
              className="flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            >
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "var(--color-connect-10)" }}>
                <i className="ri-tent-line text-sm" style={{ color: "var(--color-connect)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Campsite Finder</p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Solar-scored campsites with legal status</p>
              </div>
            </Link>
            <Link
              to="/campsite-map"
              className="flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            >
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "var(--color-connect-10)" }}>
                <i className="ri-map-2-line text-sm" style={{ color: "var(--color-connect)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Campsite Map</p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Interactive map with solar-scored pins</p>
              </div>
            </Link>
          </div>
        </div>
      )}
    </HubShell>

    {/* Guest prompt modal */}
    {guestPrompt && (
      <GuestPrompt
        action={guestPrompt.action}
        benefit={guestPrompt.benefit}
        context="modal"
        color="var(--color-connect)"
        icon="ri-route-line"
        onDismiss={() => setGuestPrompt(null)}
      />
    )}
    </>
  );
}