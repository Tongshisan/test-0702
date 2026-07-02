import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import AdventureMapCanvas from "./AdventureMapCanvas";
import AdventureMemoryCard from "./AdventureMemoryCard";

interface PublicPin {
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
}

interface ProfileInfo {
  display_name: string | null;
  avatar_url: string | null;
  bio: string | null;
  community_points_total: number;
  contributor_level: string;
}

export default function PublicAdventuresPage() {
  const { username } = useParams<{ username: string }>();
  const [profile, setProfile] = useState<ProfileInfo | null>(null);
  const [pins, setPins] = useState<PublicPin[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedPin, setSelectedPin] = useState<PublicPin | null>(null);
  const [filter, setFilter] = useState<"all" | "been_there" | "want_to_go">("all");

  useEffect(() => {
    if (!username) { setError("No username provided"); setLoading(false); return; }

    async function load() {
      setLoading(true);
      setError("");

      // Find user by display_name (case-insensitive)
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, bio, community_points_total, contributor_level")
        .ilike("display_name", username)
        .limit(1);

      if (!profiles || profiles.length === 0) {
        setError(`No adventurer found with the name "${username}"`);
        setLoading(false);
        return;
      }

      const userProfile = profiles[0];
      setProfile(userProfile as ProfileInfo);

      // Fetch public pins only
      const { data: publicPins } = await supabase
        .from("adventure_pins")
        .select("*")
        .eq("user_id", userProfile.id)
        .eq("is_public", true)
        .order("visit_date", { ascending: false });

      setPins((publicPins as PublicPin[]) ?? []);
      setLoading(false);
    }

    load();
  }, [username]);

  const beenTherePins = pins.filter((p) => p.pin_type === "been_there");
  const wantToGoPins = pins.filter((p) => p.pin_type === "want_to_go");
  const countries = new Set(beenTherePins.map((p) => p.country).filter(Boolean));
  const totalDays = beenTherePins.reduce((sum, p) => sum + (p.days_stayed ?? 1), 0);
  const avgSun = beenTherePins.filter((p) => p.avg_sun_hours).length > 0
    ? beenTherePins.filter((p) => p.avg_sun_hours).reduce((sum, p) => sum + (p.avg_sun_hours ?? 0), 0) / beenTherePins.filter((p) => p.avg_sun_hours).length
    : null;

  const filteredPins = filter === "all" ? pins : pins.filter((p) => p.pin_type === filter);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--color-surface)" }}>
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-connect) 15%, transparent)", borderTopColor: "var(--color-connect)" }} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-4" style={{ background: "var(--color-surface)" }}>
        <div className="w-14 h-14 flex items-center justify-center mb-4">
          <i className="ri-map-pin-line text-4xl" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>{error}</p>
        <Link to="/travel-hub" className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-connect)" }}>
          Go to Travel Hub
        </Link>
      </div>
    );
  }

  if (!profile) return null;

  return (
    <div className="min-h-screen" style={{ background: "var(--color-surface)" }}>
      {/* Header */}
      <div className="border-b" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-6 md:py-8">
          <div className="flex items-center gap-4">
            {profile.avatar_url ? (
              <img src={profile.avatar_url} alt={profile.display_name ?? ""} className="w-14 h-14 md:w-16 md:h-16 rounded-full object-cover flex-shrink-0" />
            ) : (
              <div className="w-14 h-14 md:w-16 md:h-16 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--color-connect-10)" }}>
                <i className="ri-user-line text-xl md:text-2xl" style={{ color: "var(--color-connect)" }} />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-lg md:text-xl font-bold truncate" style={{ color: "var(--color-ink)" }}>
                {profile.display_name ?? username}&apos;s Adventures
              </h1>
              {profile.bio && (
                <p className="text-xs md:text-sm mt-0.5 line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>{profile.bio}</p>
              )}
              <div className="flex items-center gap-3 mt-1.5">
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: "var(--color-connect-10)", color: "var(--color-connect)" }}>
                  {profile.contributor_level}
                </span>
                <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                  {profile.community_points_total} community points
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 md:px-6 py-6 flex flex-col gap-6">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: "ri-map-pin-fill", value: beenTherePins.length, label: "Places Visited", color: "var(--color-connect)", bg: "var(--color-connect-10)" },
            { icon: "ri-earth-line", value: countries.size, label: "Countries", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)" },
            { icon: "ri-bookmark-line", value: wantToGoPins.length, label: "On Wishlist", color: "#8b5cf6", bg: "#ede9fe" },
            { icon: "ri-calendar-line", value: totalDays, label: "Days Off-Grid", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 10%, transparent)" },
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

        {/* Filter + Map */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--color-surface-muted)" }}>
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
          </div>

          {/* Map */}
          <div className="rounded-2xl overflow-hidden border" style={{ borderColor: "var(--color-surface-border)", height: "420px" }}>
            {pins.length === 0 ? (
              <div className="w-full h-full flex flex-col items-center justify-center" style={{ background: "var(--color-surface)" }}>
                <div className="w-12 h-12 flex items-center justify-center mb-2">
                  <i className="ri-map-2-line text-3xl" style={{ color: "var(--color-ink-faint)" }} />
                </div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No public pins yet</p>
                <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>This adventurer hasn&apos;t shared any pins publicly.</p>
              </div>
            ) : (
              <AdventureMapCanvas
                pins={filteredPins}
                onPinClick={(pin) => setSelectedPin(pin)}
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
                <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Been There ({beenTherePins.length})</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: "var(--color-warning)" }} />
                <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Wishlist ({wantToGoPins.length})</span>
              </div>
            </div>
          )}
        </div>

        {/* Pin cards */}
        {filteredPins.length > 0 && (
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
              {filter === "all" ? "All Pins" : filter === "been_there" ? "Places Visited" : "Wishlist"}
              {" · "}{filteredPins.length}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredPins.map((pin) => (
                <AdventureMemoryCard key={pin.id} pin={pin} />
              ))}
            </div>
          </div>
        )}

        {/* CTA */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 py-6">
          <Link
            to="/travel-hub"
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-connect)" }}
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-map-pin-add-line text-xs" />
            </div>
            Start Your Own Adventure Map
          </Link>
          <Link
            to="/community-rigs"
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)", color: "var(--color-ink-muted)" }}
          >
            <div className="w-4 h-4 flex items-center justify-center">
              <i className="ri-community-line text-xs" />
            </div>
            Browse Community Rigs
          </Link>
        </div>
      </div>

      {/* Pin detail popup (read-only, no delete) */}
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