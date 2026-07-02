import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";

interface AdventurePin {
  id: string;
  pin_type: "been_there" | "want_to_go";
  location_name: string;
  country: string | null;
  region: string | null;
  avg_sun_hours: number | null;
  mood: string | null;
}

interface Suggestion {
  name: string;
  country: string;
  region: string;
  reason: string;
  solar_score: number;
  best_month: string;
  distance_hint: string;
  tags: string[];
  lat: number;
  lng: number;
}

interface Props {
  pins: AdventurePin[];
}

// Curated suggestions database keyed by country/mood
const SUGGESTIONS: Suggestion[] = [
  { name: "Karijini National Park", country: "Australia", region: "Western Australia", reason: "Builders who loved Cape Range also rave about Karijini — gorges, waterfalls, and 8+ sun hours daily", solar_score: 94, best_month: "May–Aug", distance_hint: "~1,400km from Perth", tags: ["Gorges", "High solar", "4WD"], lat: -22.5, lng: 118.3 },
  { name: "Flinders Ranges", country: "Australia", region: "South Australia", reason: "Iconic outback scenery with excellent solar. Popular with van lifers for its open skies and free camps", solar_score: 88, best_month: "Apr–Oct", distance_hint: "~450km from Adelaide", tags: ["Outback", "Free camps", "Stargazing"], lat: -31.5, lng: 138.7 },
  { name: "Cape Tribulation", country: "Australia", region: "Queensland", reason: "Where the rainforest meets the reef — unique ecosystem, great for solar in the dry season", solar_score: 82, best_month: "Jun–Sep", distance_hint: "~140km from Cairns", tags: ["Tropical", "Rainforest", "Reef"], lat: -16.1, lng: 145.5 },
  { name: "Milford Sound", country: "New Zealand", region: "Southland", reason: "Dramatic fiords and waterfalls. Lower solar but unforgettable scenery — bring extra battery capacity", solar_score: 55, best_month: "Dec–Feb", distance_hint: "~290km from Queenstown", tags: ["Fiords", "Scenic", "Wet"], lat: -44.6, lng: 167.9 },
  { name: "Abel Tasman National Park", country: "New Zealand", region: "Nelson", reason: "Golden beaches and clear water — NZ's sunniest national park, great for solar charging", solar_score: 78, best_month: "Nov–Mar", distance_hint: "~70km from Nelson", tags: ["Beaches", "Sunny", "Kayaking"], lat: -40.9, lng: 172.9 },
  { name: "Namib Desert", country: "South Africa", region: "Namibia", reason: "One of the world's oldest deserts — extreme solar potential and otherworldly landscapes", solar_score: 97, best_month: "May–Sep", distance_hint: "~350km from Windhoek", tags: ["Desert", "Extreme solar", "Dunes"], lat: -24.7, lng: 15.9 },
  { name: "Scottish Highlands", country: "United Kingdom", region: "Scotland", reason: "Epic scenery, wild camping legal, and surprisingly good solar in summer months", solar_score: 52, best_month: "Jun–Aug", distance_hint: "~200km from Edinburgh", tags: ["Wild camping", "Scenic", "Summer solar"], lat: 57.1, lng: -4.7 },
  { name: "Banff National Park", country: "Canada", region: "Alberta", reason: "Turquoise lakes and mountain peaks — summer solar is excellent at altitude", solar_score: 76, best_month: "Jun–Sep", distance_hint: "~130km from Calgary", tags: ["Mountains", "Lakes", "Summer"], lat: 51.5, lng: -115.9 },
  { name: "Zion National Park", country: "United States", region: "Utah", reason: "Red rock canyons with 300+ sunny days per year — a solar paradise", solar_score: 91, best_month: "Mar–May, Sep–Nov", distance_hint: "~160km from Las Vegas", tags: ["Canyons", "High solar", "Hiking"], lat: 37.3, lng: -113.0 },
  { name: "Patagonia", country: "Argentina", region: "Santa Cruz", reason: "The ultimate off-grid adventure — vast wilderness, strong winds for hybrid solar/wind setups", solar_score: 65, best_month: "Nov–Feb", distance_hint: "~2,800km from Buenos Aires", tags: ["Wilderness", "Wind", "Epic"], lat: -50.3, lng: -72.3 },
];

export default function WhereNextPanel({ pins }: Props) {
  const { user } = useAuth();
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    // Smart filtering: exclude already visited, weight by mood match and solar preference
    const visitedNames = new Set(pins.filter((p) => p.pin_type === "been_there").map((p) => p.location_name));
    const visitedCountries = new Set(pins.filter((p) => p.pin_type === "been_there").map((p) => p.country).filter(Boolean));
    const wishlistNames = new Set(pins.filter((p) => p.pin_type === "want_to_go").map((p) => p.location_name));

    const avgSun = pins.filter((p) => p.avg_sun_hours).length > 0
      ? pins.filter((p) => p.avg_sun_hours).reduce((s, p) => s + (p.avg_sun_hours ?? 0), 0) / pins.filter((p) => p.avg_sun_hours).length
      : 6;

    const moodCounts: Record<string, number> = {};
    pins.forEach((p) => { if (p.mood) moodCounts[p.mood] = (moodCounts[p.mood] ?? 0) + 1; });
    const topMood = Object.entries(moodCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "adventurous";

    const scored = SUGGESTIONS
      .filter((s) => !visitedNames.has(s.name) && !wishlistNames.has(s.name))
      .map((s) => {
        let score = 0;
        // Prefer high solar if user averages high sun hours
        if (avgSun >= 7 && s.solar_score >= 85) score += 3;
        if (avgSun < 5 && s.solar_score >= 70) score += 2;
        // Prefer new countries
        if (!visitedCountries.has(s.country)) score += 2;
        // Mood match
        if (topMood === "epic" && s.tags.some((t) => ["Epic", "Gorges", "Wilderness"].includes(t))) score += 2;
        if (topMood === "peaceful" && s.tags.some((t) => ["Beaches", "Lakes", "Scenic"].includes(t))) score += 2;
        if (topMood === "adventurous" && s.tags.some((t) => ["4WD", "Wild camping", "Hiking"].includes(t))) score += 2;
        return { ...s, _score: score };
      })
      .sort((a, b) => b._score - a._score)
      .slice(0, 6);

    setSuggestions(scored);
    setLoading(false);
  }, [pins]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: "color-mix(in srgb, var(--color-connect) 15%, transparent)", borderTopColor: "var(--color-connect)" }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>Where Next?</p>
        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
          Personalised suggestions based on your adventure history, solar preferences, and vibe
        </p>
      </div>

      {suggestions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-center rounded-2xl" style={{ border: "1px dashed var(--color-surface-border)" }}>
          <div className="w-12 h-12 flex items-center justify-center mb-3">
            <i className="ri-compass-3-line text-3xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Add some adventures first</p>
          <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>We&apos;ll suggest destinations based on where you&apos;ve been.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {suggestions.map((s) => {
            const solarColor = s.solar_score >= 85 ? "var(--color-success)" : s.solar_score >= 65 ? "var(--color-warning)" : "var(--color-ink-faint)";
            return (
              <div key={s.name} className="flex flex-col rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                <div className="h-1.5 w-full" style={{ background: solarColor }} />
                <div className="p-4 flex flex-col gap-2 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{s.name}</p>
                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{s.region}, {s.country}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1 flex-shrink-0">
                      <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md" style={{ background: `${solarColor}15`, color: solarColor }}>
                        {s.solar_score}% solar
                      </span>
                    </div>
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{s.reason}</p>

                  <div className="flex items-center gap-2 flex-wrap">
                    {s.tags.map((t) => (
                      <span key={t} className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>{t}</span>
                    ))}
                  </div>

                  <div className="flex items-center gap-3 mt-auto pt-2 border-t" style={{ borderColor: "var(--color-surface-muted)" }}>
                    <span className="flex items-center gap-1 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      <div className="w-3 h-3 flex items-center justify-center">
                        <i className="ri-calendar-line text-[9px]" />
                      </div>
                      {s.best_month}
                    </span>
                    <span className="flex items-center gap-1 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      <div className="w-3 h-3 flex items-center justify-center">
                        <i className="ri-route-line text-[9px]" />
                      </div>
                      {s.distance_hint}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}