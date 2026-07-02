import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useNearbyCampsites } from "@/hooks/useNearbyCampsites";
import { useNearbyRigOwners } from "@/hooks/useNearbyRigOwners";
import { loadAllSystemsAsync, getActiveSystemId, type OffGridSystem } from "@/lib/systemData";

interface RegionalAlert {
  type: "fire_ban" | "generator_restriction" | "seasonal_tip" | "weather_alert";
  title: string;
  body: string;
  severity: "info" | "warning" | "critical";
  source?: string;
}

function severityColor(sev: RegionalAlert["severity"]): { bg: string; border: string; icon: string; iconColor: string } {
  switch (sev) {
    case "critical": return { bg: "#f43f5e08", border: "#f43f5e25", icon: "ri-alarm-warning-line", iconColor: "#f43f5e" };
    case "warning": return { bg: "#eab30808", border: "#eab30825", icon: "ri-alert-line", iconColor: "#eab308" };
    default: return { bg: "#38bdf808", border: "#38bdf825", icon: "ri-information-line", iconColor: "#38bdf8" };
  }
}

function getSeasonalTips(lat: number, month: number): RegionalAlert[] {
  const tips: RegionalAlert[] = [];
  // Southern hemisphere
  if (lat < 0) {
    if (month >= 5 && month <= 8) {
      tips.push({
        type: "seasonal_tip",
        title: "Winter solar tip",
        body: "Shorter days and lower sun angle mean 20-40% less solar yield. Consider tilting panels to 45° and reducing non-essential loads.",
        severity: "info",
      });
    }
    if (month >= 11 || month <= 2) {
      tips.push({
        type: "seasonal_tip",
        title: "Summer heat alert",
        body: "High temps reduce panel efficiency by 0.4% per °C above 25°C. Ensure adequate ventilation behind panels.",
        severity: "info",
      });
    }
  } else {
    // Northern hemisphere
    if (month >= 11 || month <= 2) {
      tips.push({
        type: "seasonal_tip",
        title: "Winter solar tip",
        body: "Shorter days and snow risk. Keep panels clear of snow — even a thin layer blocks 100% of light.",
        severity: "info",
      });
    }
  }
  return tips;
}

export default function LocationAwareWidget() {
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [activeSystem, setActiveSystem] = useState<OffGridSystem | null>(null);
  const [expanded, setExpanded] = useState(false);

  const { campsites: nearbyCampsites, loading: campsitesLoading } = useNearbyCampsites(
    userLocation?.lat ?? null,
    userLocation?.lng ?? null,
    50,
    50,
    false
  );

  const { owners: nearbyOwners, loading: ownersLoading } = useNearbyRigOwners(
    userLocation?.lat ?? null,
    userLocation?.lng ?? null,
    100,
    activeSystem?.type
  );

  useEffect(() => {
    loadAllSystemsAsync().then((systems) => {
      const activeId = getActiveSystemId();
      setActiveSystem(systems.find((s) => s.id === activeId) ?? systems[0] ?? null);
    });
  }, []);

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setLocationError("Geolocation not supported by your browser");
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      (err) => {
        setLocationError(err.message || "Could not get your location");
        setLocating(false);
      },
      { timeout: 10000, enableHighAccuracy: false }
    );
  };

  const month = new Date().getMonth() + 1;
  const seasonalTips = userLocation ? getSeasonalTips(userLocation.lat, month) : [];

  const topCampsites = nearbyCampsites.slice(0, 3);
  const topBuilders = nearbyOwners.slice(0, 2);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      {/* Header */}
      <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#38bdf812" }}>
            <i className="ri-map-pin-user-line text-sm" style={{ color: "#38bdf8" }} />
          </div>
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Location Intel</p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
              {userLocation ? "Based on your location" : "Set your location for nearby intel"}
            </p>
          </div>
        </div>
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer"
          style={{ background: "#f0ece4" }}
        >
          <i className={expanded ? "ri-arrow-up-line text-xs" : "ri-arrow-down-line text-xs"} style={{ color: "#7a8a7c" }} />
        </button>
      </div>

      <div className="p-4 flex flex-col gap-3">
        {/* Location button */}
        {!userLocation && (
          <button
            onClick={handleLocate}
            disabled={locating}
            className="flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-60 whitespace-nowrap"
            style={{ background: "#38bdf8", color: "#fff" }}
          >
            <i className={`${locating ? "ri-loader-4-line animate-spin" : "ri-map-pin-user-line"} text-xs`} />
            {locating ? "Getting location..." : "Use My Location"}
          </button>
        )}
        {locationError && (
          <p className="text-[10px] text-center" style={{ color: "#f43f5e" }}>{locationError}</p>
        )}

        {/* Nearby campsites */}
        {userLocation && (
          <>
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>
                Nearby Campsites
              </p>
              <Link to="/campsite-map" className="text-[10px] font-bold cursor-pointer" style={{ color: "#f97316" }}>
                View Map <i className="ri-arrow-right-line text-[9px]" />
              </Link>
            </div>
            {campsitesLoading ? (
              <div className="flex items-center gap-2 py-2">
                <i className="ri-loader-4-line text-xs animate-spin" style={{ color: "#a0b0a4" }} />
                <span className="text-[10px]" style={{ color: "#a0b0a4" }}>Finding campsites...</span>
              </div>
            ) : topCampsites.length === 0 ? (
              <p className="text-[10px] py-1" style={{ color: "#9a9a8a" }}>No campsites with good solar within 50km</p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {topCampsites.map((c) => {
                  const scoreColor = c.solar_score != null
                    ? c.solar_score >= 75 ? "#22c55e" : c.solar_score >= 50 ? "#f97316" : "#eab308"
                    : "#94a3b8";
                  return (
                    <Link
                      key={c.id}
                      to="/campsites"
                      className="flex items-center gap-2.5 p-2.5 rounded-xl cursor-pointer transition-all"
                      style={{ background: "#f8f6f1" }}
                    >
                      <div
                        className="w-6 h-6 flex items-center justify-center rounded-full text-[8px] font-black text-white flex-shrink-0"
                        style={{ background: scoreColor }}
                      >
                        {c.solar_score ?? "?"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-bold truncate" style={{ color: "var(--color-ink)" }}>{c.name}</p>
                        <p className="text-[9px] truncate" style={{ color: "#9a9a8a" }}>
                          {c.distance_km}km · {c.avg_sun_hours?.toFixed(1) ?? "—"}h sun · {c.is_free ? "Free" : "Paid"}
                        </p>
                      </div>
                      <i className="ri-arrow-right-s-line text-xs flex-shrink-0" style={{ color: "#c0c8c2" }} />
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Nearby builders */}
            {expanded && (
              <>
                <div className="flex items-center justify-between pt-1">
                  <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "#a0b0a4" }}>
                    Members Nearby
                  </p>
                  <Link to="/nearby-members" className="text-[10px] font-bold cursor-pointer" style={{ color: "#22c55e" }}>
                    Find More <i className="ri-arrow-right-line text-[9px]" />
                  </Link>
                </div>
                {ownersLoading ? (
                  <div className="flex items-center gap-2 py-2">
                    <i className="ri-loader-4-line text-xs animate-spin" style={{ color: "#a0b0a4" }} />
                    <span className="text-[10px]" style={{ color: "#a0b0a4" }}>Finding members...</span>
                  </div>
                ) : topBuilders.length === 0 ? (
                  <p className="text-[10px] py-1" style={{ color: "#9a9a8a" }}>No members nearby with matching rigs</p>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {topBuilders.map((b) => (
                      <div key={b.id} className="flex items-center gap-2.5 p-2.5 rounded-xl" style={{ background: "#f8f6f1" }}>
                        <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "#f0ece4" }}>
                          <i className="ri-user-line text-xs" style={{ color: "#a0b0a4" }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[11px] font-bold truncate" style={{ color: "var(--color-ink)" }}>{b.display_name}</p>
                          <p className="text-[9px] truncate" style={{ color: "#9a9a8a" }}>
                            {b.distance_km}km · {b.system_type ?? "Unknown rig"} · {b.voltage}V
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* Seasonal tips */}
            {seasonalTips.length > 0 && (
              <>
                <p className="text-[10px] font-black uppercase tracking-wider pt-1" style={{ color: "#a0b0a4" }}>
                  Seasonal Tips
                </p>
                <div className="flex flex-col gap-1.5">
                  {seasonalTips.map((tip, i) => {
                    const colors = severityColor(tip.severity);
                    return (
                      <div key={i} className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: colors.bg, border: `1px solid ${colors.border}` }}>
                        <i className={`${colors.icon} text-xs flex-shrink-0 mt-0.5`} style={{ color: colors.iconColor }} />
                        <div>
                          <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{tip.title}</p>
                          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{tip.body}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}