import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface Campsite {
  name: string;
  distanceKm: number;
  solarScore: number;
  legalStatus: string;
  lat: number;
  lng: number;
  isFree: boolean;
  feesPerNight: number | null;
  bookingUrl: string | null;
  potableWater: boolean;
}

interface CampsiteRecommendationsProps {
  lat: number;
  lon: number;
  locationName: string;
}

export default function CampsiteRecommendations({ lat, lon, locationName }: CampsiteRecommendationsProps) {
  const [campsites, setCampsites] = useState<Campsite[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (lat === 0 && lon === 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(false);

    supabase.rpc("search_campsites", {
      search_lat: lat,
      search_lng: lon,
      radius_km: 100,
      limit_count: 6,
    }).then(({ data, error: rpcError }) => {
      if (!rpcError && data) {
        const mapped: Campsite[] = (data as Record<string, unknown>[]).map((r) => ({
          name: (r.name as string) ?? "Unknown",
          distanceKm: Math.round((r.distance_km as number) ?? 0),
          solarScore: (r.solar_score as number) ?? 5,
          legalStatus: (r.legal_status as string) ?? "grey",
          lat: (r.lat as number) ?? 0,
          lng: (r.lng as number) ?? 0,
          isFree: (r.is_free as boolean) ?? false,
          feesPerNight: (r.fees_per_night as number) ?? null,
          bookingUrl: (r.booking_url as string) ?? null,
          potableWater: (r.potable_water_available as boolean) ?? false,
        }));
        setCampsites(mapped.sort((a, b) => b.solarScore - a.solarScore));
      } else {
        setError(true);
      }
      setLoading(false);
    }).catch(() => {
      setError(true);
      setLoading(false);
    });
  }, [lat, lon]);

  const legalConfig: Record<string, { label: string; color: string; bg: string }> = {
    legal: { label: "Legal", color: "var(--color-success)", bg: "rgba(34,197,94,0.08)" },
    grey: { label: "Grey area", color: "#fbbf24", bg: "rgba(251,191,36,0.08)" },
    stealth: { label: "Stealth", color: "#94a3b8", bg: "rgba(148,163,184,0.08)" },
  };

  function solarColor(score: number): string {
    if (score >= 8) return "var(--color-success)";
    if (score >= 6) return "#fbbf24";
    return "var(--color-warning)";
  }

  const mapUrl = `https://www.google.com/maps/embed?pb=!1m14!1m12!1m3!1d50000!2d${lon}!3d${lat}!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!5e0!3m2!1sen!2sau!4v1`;

  if (lat === 0 && lon === 0) return null;

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
      <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}>
          <i className="ri-tent-line text-sm" style={{ color: "var(--color-success)" }} />
        </div>
        <div>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Campsites Near {locationName.split(",")[0]}</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Solar-scored spots within 100km</p>
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {/* Mini map */}
        <div className="rounded-xl overflow-hidden" style={{ height: 160, border: "1px solid var(--color-surface-border)" }}>
          <iframe
            src={mapUrl}
            width="100%"
            height="100%"
            style={{ border: 0 }}
            allowFullScreen
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            title={`Map of campsites near ${locationName}`}
          />
        </div>

        {loading ? (
          <div className="flex flex-col gap-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center py-4 gap-2">
            <i className="ri-error-warning-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>
              Couldn't load campsites right now.
            </p>
          </div>
        ) : campsites.length > 0 ? (
          <div className="flex flex-col gap-2">
            {campsites.map((site) => {
              const legal = legalConfig[site.legalStatus] ?? legalConfig.grey;
              return (
                <div key={site.name} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${solarColor(site.solarScore)}12` }}>
                    <i className="ri-sun-line text-sm" style={{ color: solarColor(site.solarScore) }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{site.name}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{site.distanceKm}km away</span>
                      <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full" style={{ background: legal.bg, color: legal.color }}>
                        {legal.label}
                      </span>
                      {site.isFree && (
                        <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.08)", color: "var(--color-success)" }}>
                          Free
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <i
                          key={star}
                          className={star <= Math.round(site.solarScore / 2) ? "ri-star-fill" : "ri-star-line"}
                          style={{ color: star <= Math.round(site.solarScore / 2) ? "#fbbf24" : "var(--color-surface-muted)", fontSize: 10 }}
                        />
                      ))}
                    </div>
                    <span className="text-[9px] font-bold" style={{ color: solarColor(site.solarScore) }}>
                      Solar {site.solarScore}/10
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col items-center py-4 gap-2">
            <i className="ri-map-pin-5-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>
              No campsites found within 100km. Try searching Google Maps.
            </p>
          </div>
        )}

        <a
          href={`https://www.google.com/maps/search/campsite+free+camping+@${lat},${lon},12z`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 font-bold px-4 py-2.5 rounded-xl transition-all cursor-pointer text-xs whitespace-nowrap"
          style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
        >
          <i className="ri-map-pin-line" />
          Find More Campsites on Google Maps
        </a>
      </div>
    </div>
  );
}