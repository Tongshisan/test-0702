import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useTripToPins } from "../hooks/useTripToPins";
import { useOfflineAdventures } from "../hooks/useOfflineAdventures";
import { useAdventureLimits, AdventureFeatureGate, PinLimitGate } from "./AdventurePremiumGate";
import AdventureStatsBar from "./AdventureStatsBar";
import AdventureMemoryCard from "./AdventureMemoryCard";
import AddAdventurePinModal from "./AddAdventurePinModal";
import AdventureMapCanvas from "./AdventureMapCanvas";
import PinDetailPopup from "./PinDetailPopup";
import ShareButton from "./ShareButton";
import AdventureStreaks from "./AdventureStreaks";
import AIAdventureJournal from "./AIAdventureJournal";
import WhereNextPanel from "./WhereNextPanel";
import ARWayfinding from "./ARWayfinding";
import SolarHeatmapLayer from "./SolarHeatmapLayer";
import LiveRigOnMap from "./LiveRigOnMap";

interface AdventurePin {
  id: string;
  pin_type: "been_there" | "want_to_go";
  location_name: string;
  lat: number;
  lng: number;
  country: string | null;
  region: string | null;
  visit_date: string | null;
  notes: string | null;
  mood: string | null;
  photo_url: string | null;
  soc_on_arrival: number | null;
  soc_on_departure: number | null;
  avg_sun_hours: number | null;
  days_stayed: number | null;
  is_public: boolean;
}

type FilterType = "all" | "been_there" | "want_to_go";
type ViewMode = "map" | "grid" | "timeline" | "badges" | "journal" | "where-next" | "ar";

export default function MyAdventuresMap() {
  const { user } = useAuth();
  const [pins, setPins] = useState<AdventurePin[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("map");
  const [showAddModal, setShowAddModal] = useState(false);
  const [addType, setAddType] = useState<"been_there" | "want_to_go">("been_there");
  const [totalTripKm, setTotalTripKm] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPin, setSelectedPin] = useState<AdventurePin | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [mapType, setMapType] = useState<"terrain" | "satellite">("terrain");
  const [userLat, setUserLat] = useState<number | null>(null);
  const [userLng, setUserLng] = useState<number | null>(null);
  const { convertTrip } = useTripToPins();
  const { isOffline, lastSynced, isSyncing, sync } = useOfflineAdventures();
  const { maxPins } = useAdventureLimits();

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setUserLat(pos.coords.latitude);
        setUserLng(pos.coords.longitude);
      });
    }
  }, []);

  const loadPins = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    setLoading(true);
    const [pinsRes, tripsRes] = await Promise.all([
      supabase.from("adventure_pins").select("*").eq("user_id", user.id).order("visit_date", { ascending: false }),
      supabase.from("trips").select("total_distance_km").eq("user_id", user.id).eq("status", "completed"),
    ]);
    setPins((pinsRes.data as AdventurePin[]) ?? []);
    const km = (tripsRes.data ?? []).reduce((sum: number, t: { total_distance_km: number | null }) => sum + (t.total_distance_km ?? 0), 0);
    setTotalTripKm(km);
    setLoading(false);
  }, [user]);

  useEffect(() => { loadPins(); }, [loadPins]);

  // Auto-sync to offline cache when pins load
  useEffect(() => {
    if (pins.length > 0 && !isOffline) {
      sync();
    }
  }, [pins, isOffline, sync]);

  async function handleDelete(id: string) {
    await supabase.from("adventure_pins").delete().eq("id", id);
    setPins((prev) => prev.filter((p) => p.id !== id));
    setSelectedPin(null);
  }

  async function sendAdventureNotification(title: string, body: string) {
    if (!user) return;
    try {
      await supabase.functions.invoke("send-push-notification", {
        body: {
          user_id: user.id,
          type: "trip_reminder",
          trip_name: title,
          hours_until_trip: 0,
        },
      });
    } catch {
      // Silently fail — notifications are best-effort
    }
  }

  const filteredPins = pins.filter((p) => {
    if (filter !== "all" && p.pin_type !== filter) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.location_name.toLowerCase().includes(q) ||
      (p.country ?? "").toLowerCase().includes(q) ||
      (p.region ?? "").toLowerCase().includes(q)
    );
  });

  const beenTherePins = pins.filter((p) => p.pin_type === "been_there");
  const wantToGoPins = pins.filter((p) => p.pin_type === "want_to_go");

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl" style={{ border: "1px dashed var(--color-surface-border)" }}>
        <div className="w-14 h-14 flex items-center justify-center mb-3">
          <i className="ri-map-pin-line text-4xl" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Sign in to track your adventures</p>
        <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Pin every place you&apos;ve been and everywhere you want to go.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Offline indicator */}
      {isOffline && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}>
          <div className="w-4 h-4 flex items-center justify-center">
            <i className="ri-wifi-off-line text-xs" />
          </div>
          Offline mode — viewing cached data
          {lastSynced && (
            <span className="ml-auto opacity-70">Last synced {lastSynced.toLocaleDateString("en", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
          )}
        </div>
      )}
      {isSyncing && !isOffline && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)", border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)" }}>
          <div className="w-4 h-4 flex items-center justify-center">
            <i className="ri-loader-4-line animate-spin text-xs" />
          </div>
          Syncing adventure data for offline use...
        </div>
      )}

      {/* Stats bar */}
      {!loading && pins.length > 0 && (
        <AdventureStatsBar pins={pins} totalTripKm={totalTripKm} />
      )}

      {/* Controls */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Filter pills */}
        <div className="flex gap-1 p-1 rounded-xl flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
          {([
            { id: "all", label: "All", icon: "ri-map-2-line" },
            { id: "been_there", label: "Been There", icon: "ri-map-pin-fill" },
            { id: "want_to_go", label: "Wishlist", icon: "ri-bookmark-line" },
          ] as const).map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={filter === f.id
                ? { background: "var(--color-card)", color: f.id === "want_to_go" ? "var(--color-warning)" : "var(--color-connect)", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }
                : { color: "var(--color-ink-faint)" }
              }
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={`${f.icon} text-xs`} />
              </div>
              {f.label}
              {f.id === "been_there" && beenTherePins.length > 0 && (
                <span className="text-[9px] font-black px-1 rounded-full" style={{ background: "var(--color-connect-10)", color: "var(--color-connect)" }}>{beenTherePins.length}</span>
              )}
              {f.id === "want_to_go" && wantToGoPins.length > 0 && (
                <span className="text-[9px] font-black px-1 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>{wantToGoPins.length}</span>
              )}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative flex-1 min-w-[160px]">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
            <i className="ri-search-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search places..."
            className="w-full pl-8 pr-3 py-2 rounded-xl text-xs focus:outline-none"
            style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
          />
        </div>

        {/* View mode */}
        <div className="flex gap-1 p-1 rounded-xl flex-shrink-0 flex-wrap" style={{ background: "var(--color-surface-muted)" }}>
          {([
            { id: "map", icon: "ri-map-2-line", title: "Map" },
            { id: "grid", icon: "ri-grid-line", title: "Grid" },
            { id: "timeline", icon: "ri-time-line", title: "Timeline" },
            { id: "badges", icon: "ri-award-line", title: "Badges" },
            { id: "journal", icon: "ri-quill-pen-line", title: "Journal" },
            { id: "where-next", icon: "ri-compass-3-line", title: "Where Next" },
            { id: "ar", icon: "ri-camera-line", title: "AR" },
          ] as const).map((v) => (
            <button
              key={v.id}
              onClick={() => setViewMode(v.id)}
              title={v.title}
              className="w-8 h-8 flex items-center justify-center rounded-lg transition-all cursor-pointer"
              style={viewMode === v.id
                ? { background: "var(--color-card)", color: "var(--color-connect)", boxShadow: "0 1px 3px rgba(0,0,0,0.06)" }
                : { color: "var(--color-ink-faint)" }
              }
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={`${v.icon} text-xs`} />
              </div>
            </button>
          ))}
        </div>

        {/* Add buttons with pin limit gate */}
        <PinLimitGate currentPinCount={pins.length}>
          <button
            onClick={() => { setAddType("been_there"); setShowAddModal(true); }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-connect)" }}
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-map-pin-add-line text-xs" />
            </div>
            Been There
          </button>
        </PinLimitGate>
        <PinLimitGate currentPinCount={pins.length}>
          <button
            onClick={() => { setAddType("want_to_go"); setShowAddModal(true); }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-bookmark-line text-xs" />
            </div>
            Want to Go
          </button>
        </PinLimitGate>

        {/* Share button */}
        {pins.length > 0 && (
          <ShareButton />
        )}
      </div>

      {/* MAP VIEW */}
      {viewMode === "map" && (
        <div className="flex flex-col gap-4">
          {/* Map controls row */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* 3D terrain toggle */}
            <button
              onClick={() => setMapType((t) => t === "terrain" ? "satellite" : "terrain")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
              style={mapType === "satellite" ? { background: "color-mix(in srgb, var(--color-connect) 10%, transparent)", color: "var(--color-connect)", border: "1px solid color-mix(in srgb, var(--color-connect) 20%, transparent)" } : { background: "var(--color-card)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className="ri-earth-line text-xs" />
              </div>
              {mapType === "terrain" ? "3D Satellite" : "Terrain"}
            </button>
            {/* Solar heatmap toggle — premium gated */}
            <AdventureFeatureGate
              feature="solar_heatmap"
              featureName="Solar Heatmap"
              description="See solar potential across the globe on your adventure map"
              fallback={
                <button
                  onClick={() => setShowHeatmap((h) => !h)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
                  style={showHeatmap ? { background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", border: "1px solid #fde68a" } : { background: "#fff", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
                >
                  <div className="w-4 h-4 flex items-center justify-center">
                    <i className="ri-sun-line text-xs" />
                  </div>
                  Solar Heatmap
                </button>
              }
            >
              <button
                onClick={() => setShowHeatmap((h) => !h)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
                style={showHeatmap ? { background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", border: "1px solid #fde68a" } : { background: "#fff", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
              >
                <div className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-sun-line text-xs" />
                </div>
                Solar Heatmap
              </button>
            </AdventureFeatureGate>
          </div>

          {/* Solar heatmap (separate map) */}
          {showHeatmap && (
            <AdventureFeatureGate
              feature="solar_heatmap"
              featureName="Solar Heatmap"
              description="See solar potential across the globe on your adventure map"
            >
              <SolarHeatmapLayer visible={showHeatmap} />
            </AdventureFeatureGate>
          )}

          {/* Live rig stats */}
          <LiveRigOnMap userLat={userLat} userLng={userLng} />

          {/* Real custom marker map */}
          <div className="rounded-2xl overflow-hidden border" style={{ borderColor: "var(--color-surface-border)", height: "480px" }}>
            {pins.length === 0 ? (
              <div className="w-full h-full flex flex-col items-center justify-center" style={{ background: "var(--color-surface)" }}>
                <div className="w-14 h-14 flex items-center justify-center mb-3">
                  <i className="ri-map-2-line text-4xl" style={{ color: "var(--color-ink-faint)" }} />
                </div>
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Your map is empty</p>
                <p className="text-xs mb-4" style={{ color: "var(--color-ink-faint)" }}>Add your first pin to start building your adventure map.</p>
                <div className="flex gap-2">
                  <PinLimitGate currentPinCount={pins.length}>
                    <button
                      onClick={() => { setAddType("been_there"); setShowAddModal(true); }}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-connect)" }}
                    >
                      <div className="w-4 h-4 flex items-center justify-center">
                        <i className="ri-map-pin-add-line text-xs" />
                      </div>
                      Add First Pin
                    </button>
                  </PinLimitGate>
                </div>
              </div>
            ) : (
              <AdventureMapCanvas
                pins={filteredPins.length > 0 ? filteredPins : pins}
                onPinClick={(pin) => setSelectedPin(pin)}
                filter={filter}
                selectedPinId={selectedPin?.id ?? null}
                mapType={mapType}
              />
            )}
          </div>

          {/* Pin legend */}
          {pins.length > 0 && (
            <div className="flex items-center gap-4 px-1">
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: "var(--color-success)" }} />
                <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Been There ({beenTherePins.length})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: "#f59e0b" }} />
                <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Wishlist ({wantToGoPins.length})</span>
              </div>
              <p className="text-[10px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>
                <div className="w-4 h-4 flex items-center justify-center inline-block">
                  <i className="ri-information-line text-xs" />
                </div>
                Click any pin for details
              </p>
            </div>
          )}

          {/* Recent pins below map */}
          {filteredPins.length > 0 && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
                {filter === "all" ? "All Pins" : filter === "been_there" ? "Places Visited" : "Wishlist"}
                {" · "}{filteredPins.length}
                {pins.length >= maxPins && (
                  <span className="ml-2 px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>Limit reached</span>
                )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPins.slice(0, 6).map((pin) => (
                  <AdventureMemoryCard key={pin.id} pin={pin} onDelete={handleDelete} />
                ))}
              </div>
              {filteredPins.length > 6 && (
                <button
                  onClick={() => setViewMode("grid")}
                  className="mt-3 text-xs font-semibold cursor-pointer"
                  style={{ color: "var(--color-connect)" }}
                >
                  View all {filteredPins.length} pins <div className="w-4 h-4 flex items-center justify-center inline-block"><i className="ri-arrow-right-line text-xs" /></div>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* BADGES VIEW */}
      {viewMode === "badges" && <AdventureStreaks pins={pins} />}

      {/* JOURNAL VIEW — premium gated */}
      {viewMode === "journal" && (
        <AdventureFeatureGate
          feature="ai_journal"
          featureName="AI Adventure Journal"
          description="Watt generates a narrative from all your adventure pins"
        >
          <AIAdventureJournal pins={pins} />
        </AdventureFeatureGate>
      )}

      {/* WHERE NEXT VIEW */}
      {viewMode === "where-next" && <WhereNextPanel pins={pins} />}

      {/* AR VIEW — premium gated */}
      {viewMode === "ar" && (
        <AdventureFeatureGate
          feature="ar_wayfinding"
          featureName="AR Wayfinding"
          description="Point your camera at the horizon to see directional arrows to your wishlist pins"
        >
          <ARWayfinding wishlistPins={pins.filter((p) => p.pin_type === "want_to_go")} />
        </AdventureFeatureGate>
      )}

      {/* GRID VIEW */}
      {viewMode === "grid" && (
        <div>
          {filteredPins.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "1px dashed var(--color-surface-border)" }}>
              <div className="w-12 h-12 flex items-center justify-center mb-3">
                <i className="ri-map-pin-line text-3xl" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                {searchQuery ? "No pins match your search" : "No pins yet"}
              </p>
              {!searchQuery && (
                <PinLimitGate currentPinCount={pins.length}>
                  <button
                    onClick={() => { setAddType("been_there"); setShowAddModal(true); }}
                    className="mt-3 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    style={{ background: "var(--color-connect)" }}
                  >
                    Add Your First Pin
                  </button>
                </PinLimitGate>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredPins.map((pin) => (
                <AdventureMemoryCard key={pin.id} pin={pin} onDelete={handleDelete} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* TIMELINE VIEW */}
      {viewMode === "timeline" && (
        <div className="flex flex-col gap-0">
          {filteredPins.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl" style={{ border: "1px dashed var(--color-surface-border)" }}>
              <div className="w-12 h-12 flex items-center justify-center mb-3">
                <i className="ri-time-line text-3xl" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No adventures yet</p>
            </div>
          ) : (
            filteredPins
              .filter((p) => p.pin_type === "been_there")
              .sort((a, b) => {
                if (!a.visit_date && !b.visit_date) return 0;
                if (!a.visit_date) return 1;
                if (!b.visit_date) return -1;
                return new Date(b.visit_date).getTime() - new Date(a.visit_date).getTime();
              })
              .map((pin, i, arr) => {
                const year = pin.visit_date ? new Date(pin.visit_date).getFullYear() : null;
                const prevYear = i > 0 && arr[i - 1].visit_date ? new Date(arr[i - 1].visit_date!).getFullYear() : null;
                const showYear = year && year !== prevYear;

                return (
                  <div key={pin.id}>
                    {showYear && (
                      <div className="flex items-center gap-3 py-3">
                        <div className="w-12 h-px flex-shrink-0" style={{ background: "var(--color-surface-border)" }} />
                        <span className="text-xs font-black" style={{ color: "var(--color-ink-faint)" }}>{year}</span>
                        <div className="flex-1 h-px" style={{ background: "var(--color-surface-border)" }} />
                      </div>
                    )}
                    <div className="flex gap-4 pb-4">
                      {/* Timeline line */}
                      <div className="flex flex-col items-center flex-shrink-0 w-8">
                        <div
                          className="w-3 h-3 rounded-full flex-shrink-0 mt-1"
                          style={{ background: "var(--color-connect)", border: "2px solid var(--color-card)", boxShadow: "0 0 0 2px var(--color-connect)" }}
                        />
                        {i < arr.length - 1 && (
                          <div className="flex-1 w-px mt-1" style={{ background: "#e0dbd0", minHeight: "40px" }} />
                        )}
                      </div>
                      {/* Card */}
                      <div className="flex-1 min-w-0">
                        <AdventureMemoryCard pin={pin} onDelete={handleDelete} />
                      </div>
                    </div>
                  </div>
                );
              })
          )}

          {/* Wishlist section at bottom of timeline */}
          {wantToGoPins.length > 0 && filter !== "been_there" && (
            <div className="mt-4">
              <div className="flex items-center gap-3 py-3">
                <div className="w-12 h-px flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 25%, transparent)" }} />
                <span className="text-xs font-black" style={{ color: "var(--color-warning)" }}>Wishlist</span>
                <div className="flex-1 h-px" style={{ background: "color-mix(in srgb, var(--color-warning) 25%, transparent)" }} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {wantToGoPins.map((pin) => (
                  <AdventureMemoryCard key={pin.id} pin={pin} onDelete={handleDelete} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add modal */}
      {showAddModal && (
        <AddAdventurePinModal
          defaultType={addType}
          onClose={() => setShowAddModal(false)}
          onSaved={() => {
            setShowAddModal(false);
            setJustAdded(true);
            loadPins();
            setTimeout(() => setJustAdded(false), 2000);
            sendAdventureNotification(
              "New Adventure Pin!",
              `You just added a new ${addType === "been_there" ? "Been There" : "Want to Go"} pin to your map.`
            );
          }}
        />
      )}

      {/* Just added toast */}
      {justAdded && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl text-sm font-bold text-white flex items-center gap-2 animate-bounce" style={{ background: "var(--color-connect)" }}>
          <div className="w-5 h-5 flex items-center justify-center">
            <i className="ri-check-line text-sm" />
          </div>
          Pin added to your map!
        </div>
      )}

      {/* Pin detail popup */}
      {selectedPin && (
        <PinDetailPopup
          pin={selectedPin}
          onClose={() => setSelectedPin(null)}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}