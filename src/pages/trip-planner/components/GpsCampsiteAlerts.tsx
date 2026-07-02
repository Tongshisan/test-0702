import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface NearbyCampsiteAlert {
  id: string;
  name: string;
  lat: number;
  lng: number;
  distance_km: number;
  solar_score: number | null;
  avg_sun_hours: number | null;
  is_free: boolean;
  type: string;
  notified: boolean;
}

interface Props {
  tripStatus: "planned" | "active" | "completed" | "cancelled";
  onCampsiteFound?: (campsite: NearbyCampsiteAlert) => void;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const ALERT_RADIUS_KM = 20;
const WATCH_OPTIONS = { enableHighAccuracy: true, maximumAge: 30000, timeout: 10000 };

export default function GpsCampsiteAlerts({ tripStatus, onCampsiteFound }: Props) {
  const { user } = useAuth();
  const [enabled, setEnabled] = useState(false);
  const [watching, setWatching] = useState(false);
  const [lastPosition, setLastPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [nearbyCampsites, setNearbyCampsites] = useState<NearbyCampsiteAlert[]>([]);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [showPanel, setShowPanel] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const notifiedIdsRef = useRef<Set<string>>(new Set());
  const lastFetchRef = useRef<number>(0);

  const isActiveTrip = tripStatus === "active";

  // Load saved preference
  useEffect(() => {
    if (!user) return;
    const saved = localStorage.getItem(`gps_campsite_alerts_${user.id}`);
    if (saved === "true" && isActiveTrip) {
      setEnabled(true);
    }
  }, [user, isActiveTrip]);

  // Persist preference
  useEffect(() => {
    if (!user) return;
    localStorage.setItem(`gps_campsite_alerts_${user.id}`, enabled.toString());
  }, [enabled, user]);

  const fetchNearbyCampsites = useCallback(async (lat: number, lng: number) => {
    const now = Date.now();
    if (now - lastFetchRef.current < 60000) return; // throttle to 1 min
    lastFetchRef.current = now;

    try {
      const latDelta = ALERT_RADIUS_KM / 111;
      const lngDelta = ALERT_RADIUS_KM / (111 * Math.cos((lat * Math.PI) / 180));

      const { data, error } = await supabase
        .from("campsites")
        .select("id, name, lat, lng, solar_score, avg_sun_hours, is_free, type")
        .gte("lat", lat - latDelta)
        .lte("lat", lat + latDelta)
        .gte("lng", lng - lngDelta)
        .lte("lng", lng + lngDelta)
        .order("solar_score", { ascending: false })
        .limit(50);

      if (error || !data) return;

      const mapped = (data as Record<string, unknown>[])
        .map((r) => ({
          id: r.id as string,
          name: r.name as string,
          lat: r.lat as number,
          lng: r.lng as number,
          distance_km: Math.round(haversineKm(lat, lng, r.lat as number, r.lng as number) * 10) / 10,
          solar_score: r.solar_score as number | null,
          avg_sun_hours: r.avg_sun_hours as number | null,
          is_free: r.is_free as boolean,
          type: r.type as string,
          notified: notifiedIdsRef.current.has(r.id as string),
        }))
        .filter((c) => c.distance_km <= ALERT_RADIUS_KM)
        .sort((a, b) => a.distance_km - b.distance_km)
        .slice(0, 8);

      setNearbyCampsites(mapped);

      // Fire notifications for new nearby campsites
      for (const campsite of mapped) {
        if (!campsite.notified && campsite.distance_km <= 10) {
          notifiedIdsRef.current.add(campsite.id);
          onCampsiteFound?.(campsite);

          // Browser notification
          if ("Notification" in window && Notification.permission === "granted") {
            new Notification("Campsite nearby!", {
              body: `${campsite.name} · ${campsite.distance_km}km away · ${campsite.solar_score ?? "?"}/100 solar score`,
              icon: "/icon-192.png",
              tag: `campsite-${campsite.id}`,
            });
          }
        }
      }
    } catch {
      // silent fail
    }
  }, [onCampsiteFound]);

  const startWatching = useCallback(() => {
    if (!navigator.geolocation) return;
    setWatching(true);
    setPermissionDenied(false);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setLastPosition({ lat: latitude, lng: longitude });
        fetchNearbyCampsites(latitude, longitude);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setPermissionDenied(true);
          setWatching(false);
        }
      },
      WATCH_OPTIONS
    );
  }, [fetchNearbyCampsites]);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current != null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setWatching(false);
  }, []);

  useEffect(() => {
    if (enabled && isActiveTrip) {
      // Request notification permission first
      if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission();
      }
      startWatching();
    } else {
      stopWatching();
    }
    return () => stopWatching();
  }, [enabled, isActiveTrip, startWatching, stopWatching]);

  const handleToggle = async () => {
    if (!enabled) {
      // Request geolocation permission explicitly
      if (!navigator.geolocation) {
        setPermissionDenied(true);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        () => setEnabled(true),
        (err) => {
          if (err.code === err.PERMISSION_DENIED) setPermissionDenied(true);
        }
      );
    } else {
      setEnabled(false);
    }
  };

  if (!isActiveTrip) return null;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}>
            <i className="ri-radar-line text-sm" style={{ color: "var(--color-success)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>GPS Campsite Alerts</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {watching && lastPosition
                ? `Watching · ${nearbyCampsites.length} campsites within ${ALERT_RADIUS_KM}km`
                : "Get notified when solar campsites are nearby"}
            </p>
          </div>
        </div>
        <button
          onClick={handleToggle}
          className="relative w-11 h-6 rounded-full transition-colors cursor-pointer"
          style={{ background: enabled ? "var(--color-success)" : "#e8e3da" }}
        >
          <div
            className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-transform"
            style={{ transform: enabled ? "translateX(22px)" : "translateX(2px)" }}
          />
        </button>
      </div>

      {/* Permission denied */}
      {permissionDenied && (
        <div className="flex items-start gap-2 px-4 py-3" style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", borderBottom: "1px solid color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
          <i className="ri-error-warning-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
          <p className="text-[11px]" style={{ color: "var(--color-danger)" }}>
            Location permission denied. Enable it in your browser settings to use campsite alerts.
          </p>
        </div>
      )}

      {/* Position info */}
      {enabled && lastPosition && (
        <div className="flex items-center gap-2 px-4 py-2" style={{ background: "color-mix(in srgb, var(--color-success) 4%, transparent)" }}>
          <i className="ri-map-pin-line text-[10px]" style={{ color: "var(--color-success)" }} />
          <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            {lastPosition.lat.toFixed(4)}, {lastPosition.lng.toFixed(4)}
          </span>
          {watching && (
            <span className="flex items-center gap-1 ml-auto">
              <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "var(--color-success)" }} />
              <span className="text-[10px]" style={{ color: "var(--color-success)" }}>Live</span>
            </span>
          )}
        </div>
      )}

      {/* Nearby campsites list */}
      {enabled && nearbyCampsites.length > 0 && (
        <div className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Nearby Campsites</p>
            <button
              onClick={() => setShowPanel(!showPanel)}
              className="text-[10px] font-bold cursor-pointer"
              style={{ color: "var(--color-ink-muted)" }}
            >
              {showPanel ? "Hide" : "Show all"}
            </button>
          </div>
          <div className="flex flex-col gap-2">
            {(showPanel ? nearbyCampsites : nearbyCampsites.slice(0, 3)).map((c) => (
              <a
                key={c.id}
                href={`/campsites?id=${c.id}`}
                className="flex items-center gap-3 p-2.5 rounded-xl border transition-colors cursor-pointer"
                style={{ background: "var(--color-surface)", borderColor: "var(--color-border-light)" }}
              >
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: c.solar_score && c.solar_score >= 70 ? "color-mix(in srgb, var(--color-success) 10%, transparent)" : "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
                  <i className="ri-tent-line text-xs" style={{ color: c.solar_score && c.solar_score >= 70 ? "var(--color-success)" : "var(--color-warning)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold truncate" style={{ color: "var(--color-ink)" }}>{c.name}</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>{c.distance_km}km away</span>
                    {c.solar_score != null && (
                      <span className="text-[9px] font-bold px-1 py-0.5 rounded" style={{ background: `color-mix(in srgb, ${c.solar_score >= 70 ? "var(--color-success)" : c.solar_score >= 50 ? "var(--color-warning)" : "var(--color-danger)"} 7%, transparent)`, color: c.solar_score >= 70 ? "var(--color-success)" : c.solar_score >= 50 ? "var(--color-warning)" : "var(--color-danger)" }}>
                        {c.solar_score}/100
                      </span>
                    )}
                    {c.is_free && (
                      <span className="text-[9px] font-bold px-1 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>Free</span>
                    )}
                  </div>
                </div>
                <i className="ri-arrow-right-s-line text-xs flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              </a>
            ))}
          </div>
        </div>
      )}

      {enabled && nearbyCampsites.length === 0 && watching && (
        <div className="flex items-center gap-2 px-4 py-3">
          <i className="ri-search-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
          <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>No campsites within {ALERT_RADIUS_KM}km of your current location.</p>
        </div>
      )}
    </div>
  );
}