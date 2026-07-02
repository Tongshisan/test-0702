import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import AdventureMapCanvas from "./AdventureMapCanvas";
import AdventureMemoryCard from "./AdventureMemoryCard";

interface CommunityPin {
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
  avg_sun_hours: number | null;
  days_stayed: number | null;
  display_name: string | null;
  avatar_url: string | null;
}

type FilterType = "all" | "been_there" | "want_to_go";

export default function CommunityAdventuresMap() {
  const [pins, setPins] = useState<CommunityPin[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterType>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPin, setSelectedPin] = useState<CommunityPin | null>(null);
  const [regionFilter, setRegionFilter] = useState<string>("all");

  const loadPins = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("adventure_pins")
      .select("*, profiles: user_id (display_name, avatar_url)")
      .eq("is_public", true)
      .order("created_at", { ascending: false })
      .limit(200);

    const normalized = (data ?? []).map((row: any) => ({
      ...row,
      display_name: row.profiles?.display_name ?? "Anonymous",
      avatar_url: row.profiles?.avatar_url ?? null,
    })) as CommunityPin[];

    setPins(normalized);
    setLoading(false);
  }, []);

  useEffect(() => { loadPins(); }, [loadPins]);

  const regions = Array.from(new Set(pins.map((p) => p.country).filter(Boolean))).sort();

  const filteredPins = pins.filter((p) => {
    if (filter !== "all" && p.pin_type !== filter) return false;
    if (regionFilter !== "all" && p.country !== regionFilter) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      p.location_name.toLowerCase().includes(q) ||
      (p.country ?? "").toLowerCase().includes(q) ||
      (p.region ?? "").toLowerCase().includes(q) ||
      (p.display_name ?? "").toLowerCase().includes(q)
    );
  });

  const beenThereCount = pins.filter((p) => p.pin_type === "been_there").length;
  const wantToGoCount = pins.filter((p) => p.pin_type === "want_to_go").length;
  const uniqueCountries = new Set(pins.map((p) => p.country).filter(Boolean)).size;
  const uniqueAdventurers = new Set(pins.map((p) => p.display_name).filter(Boolean)).size;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-connect) 15%, transparent)", borderTopColor: "var(--color-connect)" }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Community stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: "ri-map-pin-fill", value: beenThereCount, label: "Places Visited", color: "var(--color-connect)", bg: "var(--color-connect-10)" },
          { icon: "ri-bookmark-line", value: wantToGoCount, label: "On Wishlist", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)" },
          { icon: "ri-earth-line", value: uniqueCountries, label: "Countries", color: "#8b5cf6", bg: "#ede9fe" },
          { icon: "ri-user-line", value: uniqueAdventurers, label: "Adventurers", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 10%, transparent)" },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col items-center justify-center p-3 rounded-xl text-center" style={{ background: stat.bg, border: `1px solid ${stat.color}20` }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg mb-1.5" style={{ background: "var(--color-card)" }}>
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={`${stat.icon} text-sm`} style={{ color: stat.color }} />
              </div>
            </div>
            <p className="text-lg font-black leading-none mb-0.5" style={{ color: stat.color }}>{stat.value}</p>
            <p className="text-[9px] font-semibold uppercase tracking-wide" style={{ color: stat.color, opacity: 0.7 }}>{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2 flex-wrap">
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
            </button>
          ))}
        </div>

        {/* Region filter */}
        {regions.length > 0 && (
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
          >
            <option value="all">All Countries</option>
            {regions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        )}

        {/* Search */}
        <div className="relative flex-1 min-w-[160px]">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center">
            <i className="ri-search-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search places, countries, adventurers..."
            className="w-full pl-8 pr-3 py-2 rounded-xl text-xs focus:outline-none"
            style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink)" }}
          />
        </div>
      </div>

      {/* Map */}
      <div className="rounded-2xl overflow-hidden border" style={{ borderColor: "var(--color-surface-border)", height: "480px" }}>
        {pins.length === 0 ? (
          <div className="w-full h-full flex flex-col items-center justify-center" style={{ background: "var(--color-surface)" }}>
            <div className="w-14 h-14 flex items-center justify-center mb-3">
              <i className="ri-map-2-line text-4xl" style={{ color: "var(--color-ink-faint)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No public pins yet</p>
            <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Be the first to share your adventure!</p>
          </div>
        ) : (
          <AdventureMapCanvas
            pins={filteredPins}
            onPinClick={(pin) => setSelectedPin(pin as CommunityPin)}
            filter={filter}
            selectedPinId={selectedPin?.id ?? null}
          />
        )}
      </div>

      {/* Legend */}
      {pins.length > 0 && (
        <div className="flex items-center gap-4 px-1">
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: "var(--color-success)" }} />
            <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Been There</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: "var(--color-warning)" }} />
            <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Wishlist</span>
          </div>
          <p className="text-[10px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>
            <div className="w-4 h-4 flex items-center justify-center inline-block">
              <i className="ri-information-line text-xs" />
            </div>
            Community-sourced pins from {uniqueAdventurers} adventurers
          </p>
        </div>
      )}

      {/* Pin cards */}
      {filteredPins.length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
            Recent Community Pins · {filteredPins.length}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredPins.slice(0, 12).map((pin) => (
              <div key={pin.id} className="relative">
                <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 px-2 py-1 rounded-full text-[9px] font-bold" style={{ background: "rgba(0,0,0,0.6)", color: "#fff" }}>
                  {pin.avatar_url ? (
                    <img src={pin.avatar_url} alt="" className="w-4 h-4 rounded-full object-cover" />
                  ) : (
                    <div className="w-4 h-4 flex items-center justify-center">
                      <i className="ri-user-line text-[9px]" />
                    </div>
                  )}
                  {pin.display_name}
                </div>
                <AdventureMemoryCard pin={pin} />
              </div>
            ))}
          </div>
          {filteredPins.length > 12 && (
            <p className="text-xs text-center mt-3" style={{ color: "var(--color-ink-faint)" }}>
              +{filteredPins.length - 12} more pins on the map
            </p>
          )}
        </div>
      )}

      {/* Pin detail popup (read-only) */}
      {selectedPin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" className="bg-black/40 backdrop-blur-sm" onClick={() => setSelectedPin(null)}>
          <div className="w-full max-w-sm rounded-2xl overflow-hidden flex flex-col max-h-[85vh]" style={{ background: "var(--color-card)" }} onClick={(e) => e.stopPropagation()}>
            {selectedPin.photo_url ? (
              <div className="h-48 overflow-hidden flex-shrink-0">
                <img src={selectedPin.photo_url} alt={selectedPin.location_name} className="w-full h-full object-cover object-top" />
              </div>
            ) : (
              <div className="h-32 flex items-center justify-center flex-shrink-0" style={{ background: selectedPin.pin_type === "been_there" ? "color-mix(in srgb, var(--color-connect) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
                <i className={`${selectedPin.pin_type === "been_there" ? "ri-map-pin-fill" : "ri-bookmark-line"} text-4xl`} style={{ color: selectedPin.pin_type === "been_there" ? "var(--color-connect)" : "var(--color-warning)", opacity: 0.3 }} />
              </div>
            )}
            <div className="p-5 flex flex-col gap-3 overflow-y-auto">
              <div className="flex items-center gap-2">
                {selectedPin.avatar_url ? (
                  <img src={selectedPin.avatar_url} alt="" className="w-6 h-6 rounded-full object-cover" />
                ) : (
                  <div className="w-6 h-6 flex items-center justify-center rounded-full" style={{ background: "var(--color-connect-10)" }}>
                    <i className="ri-user-line text-xs" style={{ color: "var(--color-connect)" }} />
                  </div>
                )}
                <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{selectedPin.display_name}</span>
              </div>
              <div>
                <p className="text-base font-bold" style={{ color: "var(--color-ink)" }}>{selectedPin.location_name}</p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                  {[selectedPin.region, selectedPin.country].filter(Boolean).join(", ")}
                </p>
              </div>
              {selectedPin.visit_date && (
                <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
                  <div className="w-4 h-4 flex items-center justify-center inline-block">
                    <i className="ri-calendar-line text-xs" />
                  </div>
                  {" "}{new Date(selectedPin.visit_date).toLocaleDateString("en", { day: "numeric", month: "long", year: "numeric" })}
                </p>
              )}
              {selectedPin.notes && (
                <div className="p-3 rounded-xl" style={{ background: "var(--color-surface)" }}>
                  <p className="text-xs leading-relaxed italic" style={{ color: "var(--color-ink-muted)" }}>
                    &ldquo;{selectedPin.notes}&rdquo;
                  </p>
                </div>
              )}
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${selectedPin.lat},${selectedPin.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-connect-10)", color: "var(--color-connect)" }}
              >
                <div className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-map-2-line text-xs" />
                </div>
                Open in Google Maps
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}