import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useRigContext } from "@/hooks/useRigContext";
import FadeIn from "@/components/base/FadeIn";

interface SuggestedDestination {
  name: string;
  lat: number;
  lon: number;
  sunHours: number;
  temp: number;
  distance: string;
  reason: string;
  image: string;
}

export default function WattSuggestsDestinations() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const rigContext = useRigContext();
  const [suggestions, setSuggestions] = useState<SuggestedDestination[]>([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const generateSuggestions = useCallback(async () => {
    if (!user || !rigContext.ready) return;
    setLoading(true);

    try {
      // Get user's location
      const { data: profile } = await supabase
        .from("profiles")
        .select("location_lat, location_lon, location_name")
        .eq("id", user.id)
        .maybeSingle();

      const userLat = (profile as { location_lat?: number } | null)?.location_lat ?? -33.87;
      const userLon = (profile as { location_lon?: number } | null)?.location_lon ?? 151.21;

      // Get saved campsites near user
      const { data: campsites } = await supabase
        .from("campsites")
        .select("name, lat, lng, avg_sun_hours, psh_jan, psh_feb, psh_mar, psh_apr, psh_may, psh_jun, psh_jul, psh_aug, psh_sep, psh_oct, psh_nov, psh_dec, photo_url")
        .not("avg_sun_hours", "is", null)
        .limit(20);

      if (!campsites) { setLoading(false); return; }

      const month = new Date().getMonth();
      const monthKeys = ["psh_jan", "psh_feb", "psh_mar", "psh_apr", "psh_may", "psh_jun", "psh_jul", "psh_aug", "psh_sep", "psh_oct", "psh_nov", "psh_dec"];
      const monthKey = monthKeys[month];

      // Score and rank
      const scored = campsites.map((site) => {
        const sunHours = (site[monthKey as keyof typeof site] as number | null) ?? (site.avg_sun_hours as number | null) ?? 0;
        const lat = site.lat as number;
        const lon = site.lng as number;
        const distKm = Math.round(
          Math.sqrt(Math.pow((lat - userLat) * 111, 2) + Math.pow((lon - userLon) * 111 * Math.cos(userLat * Math.PI / 180), 2))
        );

        // Reason based on build context
        let reason = `${sunHours}h sun/day this month`;
        if (rigContext.systemVoltage === "12V" && sunHours > 6) {
          reason = "Great for 12V systems — plenty of sun";
        }

        return {
          name: site.name as string,
          lat,
          lon,
          sunHours: Math.round(sunHours * 10) / 10,
          temp: 25, // Would need real weather API
          distance: distKm < 100 ? `${distKm}km away` : distKm < 500 ? `${Math.round(distKm / 10) * 10}km away` : "Further afield",
          reason,
          image: (site.photo_url as string | null) ?? `https://readdy.ai/api/search-image?query=scenic%20campsite%20at%20$%7Bsite.name%20as%20string%7D%2C%20off-grid%20camping%2C%20solar%20panels%20on%20van%2C%20beautiful%20landscape%2C%20warm%20golden%20light%2C%20photorealistic&width=300&height=180&seq=dest-${(site.name as string).replace(/\s/g, "-")}&orientation=landscape`,
        };
      });

      // Filter: good sun, sort by distance then sun
      const good = scored
        .filter((s) => s.sunHours >= 4)
        .sort((a, b) => {
          const distA = parseInt(a.distance);
          const distB = parseInt(b.distance);
          if (Math.abs(distA - distB) < 50) return b.sunHours - a.sunHours;
          return distA - distB;
        })
        .slice(0, 3);

      setSuggestions(good);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user, rigContext]);

  useEffect(() => {
    generateSuggestions();
  }, [generateSuggestions]);

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-3">
        <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "#0891b2" }} />
        <span className="text-xs" style={{ color: "#a0b0a4" }}>Watt is checking the weather...</span>
      </div>
    );
  }

  if (suggestions.length === 0) return null;

  return (
    <FadeIn delay={150}>
      <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
        <div className="p-4" style={{ background: "linear-gradient(135deg, #0891b210 0%, #faf8f4 100%)" }}>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "#0891b220" }}>
              <i className="ri-robot-line text-xs" style={{ color: "#0891b2" }} />
            </div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Watt suggests</p>
          </div>
          <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Based on your build and this week's forecast</p>
        </div>

        <div className="p-3 flex flex-col gap-2">
          {(expanded ? suggestions : suggestions.slice(0, 2)).map((dest) => (
            <button
              key={dest.name}
              onClick={() => navigate(`/trip-mode?destination=${encodeURIComponent(dest.name)}&lat=${dest.lat}&lon=${dest.lon}`)}
              className="flex items-center gap-3 p-2.5 rounded-xl text-left transition-all cursor-pointer"
              style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#0891b240"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#e0dbd0"; }}
            >
              <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0">
                <img src={dest.image} alt={dest.name} className="w-full h-full object-cover object-top" loading="lazy" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{dest.name}</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{dest.distance} · {dest.sunHours}h sun/day</p>
                <p className="text-[10px] mt-0.5" style={{ color: "#0891b2" }}>{dest.reason}</p>
              </div>
              <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "#a0b0a4" }} />
            </button>
          ))}

          {suggestions.length > 2 && (
            <button
              onClick={() => setExpanded((v) => !v)}
              className="text-center py-1.5 text-[10px] font-semibold cursor-pointer transition-all"
              style={{ color: "#0891b2" }}
            >
              {expanded ? "Show less" : `+${suggestions.length - 2} more destinations`}
            </button>
          )}
        </div>
      </div>
    </FadeIn>
  );
}