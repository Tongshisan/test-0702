import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface Campsite {
  id: string;
  name: string;
  type: string;
  state_region: string | null;
  solar_score: number | null;
  avg_sun_hours: number | null;
  photo_url: string | null;
  is_free: boolean;
}

interface SmartRecommendationsProps {
  currentCampsiteId: string;
  currentType: string;
  currentState: string | null;
  currentSolarScore: number | null;
  systemType?: string | null;
}

export default function SmartRecommendations({
  currentCampsiteId,
  currentType,
  currentState,
  currentSolarScore,
  systemType,
}: SmartRecommendationsProps) {
  const [recs, setRecs] = useState<Campsite[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRecs = async () => {
      setLoading(true);
      // Strategy: same state + similar solar score, or same type + high score
      let query = supabase
        .from("campsites")
        .select("id, name, type, state_region, solar_score, avg_sun_hours, photo_url, is_free")
        .neq("id", currentCampsiteId)
        .limit(6);

      if (currentState) {
        query = query.eq("state_region", currentState);
      }

      const { data } = await query;
      if (data) {
        let scored = (data as Campsite[]).map((c) => {
          let score = 0;
          // Same type = strong match
          if (c.type === currentType) score += 30;
          // Similar solar score (within 15 points)
          if (currentSolarScore != null && c.solar_score != null) {
            const diff = Math.abs(c.solar_score - currentSolarScore);
            if (diff <= 10) score += 25;
            else if (diff <= 20) score += 15;
            else if (diff <= 30) score += 5;
          }
          // High solar score bonus
          if ((c.solar_score ?? 0) >= 80) score += 15;
          // Free bonus
          if (c.is_free) score += 10;
          return { ...c, matchScore: score };
        });
        scored.sort((a, b) => b.matchScore - a.matchScore);
        setRecs(scored.slice(0, 4));
      }
      setLoading(false);
    };
    fetchRecs();
  }, [currentCampsiteId, currentType, currentState, currentSolarScore]);

  if (loading) {
    return (
      <div className="flex gap-3 overflow-x-auto pb-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="flex-shrink-0 w-48 h-28 rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
        ))}
      </div>
    );
  }

  if (recs.length === 0) return null;

  const typeLabel: Record<string, string> = {
    free: "Free Camp",
    caravan_park: "Caravan Park",
    national_park: "National Park",
    station: "Station Stay",
    rest_area: "Rest Area",
  };

  return (
    <div className="rounded-2xl p-4" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
      <div className="flex items-center gap-2 mb-3">
        <i className="ri-sparkling-line text-sm" style={{ color: "var(--color-warning)" }} />
        <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>
          You Might Also Like
        </p>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-1">
        {recs.map((c) => (
          <Link
            key={c.id}
            to={`/campsites?highlight=${c.id}`}
            className="flex-shrink-0 w-48 rounded-xl overflow-hidden border cursor-pointer transition-all hover:opacity-90"
            style={{ background: "#faf8f4", borderColor: "#e8e3da" }}
          >
            {c.photo_url ? (
              <div className="h-24 overflow-hidden">
                <img src={c.photo_url} alt={c.name} className="w-full h-full object-cover object-top" loading="lazy" />
              </div>
            ) : (
              <div className="h-24 flex items-center justify-center" style={{ background: "#f0ece4" }}>
                <i className="ri-tent-line text-xl" style={{ color: "#c0c8c2" }} />
              </div>
            )}
            <div className="p-2.5">
              <p className="text-[11px] font-bold truncate" style={{ color: "#1c2b1e" }}>{c.name}</p>
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "#f0ece4", color: "#7a8a7c" }}>
                  {typeLabel[c.type] ?? c.type}
                </span>
                {c.solar_score != null && (
                  <span className="text-[9px] font-bold" style={{ color: c.solar_score >= 75 ? "var(--color-success)" : c.solar_score >= 50 ? "var(--color-warning)" : "#f43f5e" }}>
                    {c.solar_score}%
                  </span>
                )}
              </div>
              <p className="text-[9px] mt-1" style={{ color: "#9a9a8a" }}>{c.state_region}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}