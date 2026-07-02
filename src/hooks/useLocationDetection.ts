/**
 * useLocationDetection
 *
 * Handles the full GPS permission → detect → compare → cache pipeline
 * for the morning modal arrival detection feature.
 *
 * Flow:
 *  1. permissions.query('geolocation') — check state without prompting
 *  2. If 'granted': fire getCurrentPosition silently
 *  3. Compare result vs saved LocationProfile lat/lon (50km threshold)
 *  4. Reverse geocode new coords via Nominatim if moved
 *  5. Cache result in localStorage (reset on new day)
 */

import { useState, useEffect, useCallback } from "react";
import type { LocationProfile } from "@/lib/systemData";
import { safeParseJson } from "@/lib/safeStorage";
import { supabase } from "@/lib/supabase";

export type GeoPermissionState = "granted" | "prompt" | "denied" | "unsupported";

export interface LocationDetectionResult {
  permissionState: GeoPermissionState;
  /** GPS coords captured this session */
  currentCoords: { lat: number; lon: number } | null;
  /** Place name from reverse geocode */
  currentPlaceName: string | null;
  /** km distance from active location profile */
  distanceKm: number | null;
  /** True when moved >50km from saved profile */
  hasMovedSignificantly: boolean;
  /** True while GPS is firing */
  detecting: boolean;
  /** Whether this is the first time showing the welcome for this new location */
  isFirstArrival: boolean;
  /** Trigger the browser permission prompt (for 'prompt' state) */
  requestPermission: () => void;
  /** Dismiss the nudge forever */
  dismissNudge: () => void;
  /** Whether the one-time nudge should be shown */
  showNudge: boolean;
}

const NUDGE_KEY = "offgrid_location_nudge_dismissed";
const ARRIVAL_KEY = "offgrid_last_arrival_check"; // { date: YYYY-MM-DD, lat: n, lon: n, welcomed: bool }
const CACHE_TTL_MS = 60 * 60 * 1000; // 1hr

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Google reverse geocode — via Edge Function */
async function reverseGeocode(lat: number, lon: number): Promise<string | null> {
  const cacheKey = `offgrid_rgc_${Math.round(lat * 100) / 100}_${Math.round(lon * 100) / 100}`;
  const cached = safeParseJson(localStorage.getItem(cacheKey), null) as { place: string; ts: number } | null;
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.place;

  try {
    const { data, error } = await supabase.functions.invoke("reverse-geocode", {
      body: { lat, lon },
    });

    if (error || !data?.result) return null;

    const r = data.result;
    const place = [r.placeName, r.state, r.country].filter(Boolean).join(", ") || r.name;

    if (place) {
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ place, ts: Date.now() }));
      } catch { /* ignore */ }
    }
    return place;
  } catch {
    return null;
  }
}

export function useLocationDetection(activeLocationProfile: LocationProfile | null): LocationDetectionResult {
  const [permissionState, setPermissionState] = useState<GeoPermissionState>("unsupported");
  const [currentCoords, setCurrentCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [currentPlaceName, setCurrentPlaceName] = useState<string | null>(null);
  const [distanceKm, setDistanceKm] = useState<number | null>(null);
  const [hasMovedSignificantly, setHasMovedSignificantly] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [isFirstArrival, setIsFirstArrival] = useState(false);
  const [showNudge, setShowNudge] = useState(false);

  // ── Check permission state on mount ─────────────────────────────────────
  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setPermissionState("unsupported");
      return;
    }

    if (!("permissions" in navigator)) {
      // Older browsers — can't check without prompting, treat as 'prompt'
      setPermissionState("prompt");
      return;
    }

    navigator.permissions
      .query({ name: "geolocation" })
      .then((result) => {
        setPermissionState(result.state as GeoPermissionState);

        // If denied or prompt — check if nudge should show (one-time only)
        if (result.state === "denied" || result.state === "prompt") {
          const dismissed = localStorage.getItem(NUDGE_KEY);
          if (!dismissed) setShowNudge(true);
        }

        // If granted — fire GPS silently
        if (result.state === "granted") {
          fireGps();
        }

        // Listen for permission changes (user grants mid-session)
        result.addEventListener("change", () => {
          setPermissionState(result.state as GeoPermissionState);
          if (result.state === "granted") {
            setShowNudge(false);
            fireGps();
          }
        });
      })
      .catch(() => {
        setPermissionState("prompt");
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fireGps = useCallback(() => {
    if (!("geolocation" in navigator)) return;
    setDetecting(true);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setCurrentCoords({ lat, lon });
        setDetecting(false);

        // Compare to active profile
        if (activeLocationProfile?.lat != null && activeLocationProfile.lon != null) {
          const km = haversineKm(lat, lon, activeLocationProfile.lat, activeLocationProfile.lon);
          setDistanceKm(km);
          const moved = km > 50;
          setHasMovedSignificantly(moved);

          if (moved) {
            const today = new Date().toISOString().slice(0, 10);
            const arrivalCached = safeParseJson(localStorage.getItem(ARRIVAL_KEY), null) as { date: string; lat: number; lon: number; welcomed: boolean } | null;
            if (arrivalCached) {
              const sameDayAndPlace = arrivalCached.date === today && haversineKm(lat, lon, arrivalCached.lat, arrivalCached.lon) < 30;
              if (sameDayAndPlace && arrivalCached.welcomed) {
                setIsFirstArrival(false);
                const place = await reverseGeocode(lat, lon);
                setCurrentPlaceName(place);
                return;
              }
            }

            // First arrival at this new location today
            setIsFirstArrival(true);
            const place = await reverseGeocode(lat, lon);
            setCurrentPlaceName(place);

            // Cache so we don't repeat today
            try {
              localStorage.setItem(
                ARRIVAL_KEY,
                JSON.stringify({ date: today, lat, lon, welcomed: false }),
              );
            } catch { /* ignore */ }
          }
        } else {
          // No saved profile to compare against
          setDistanceKm(null);
          setHasMovedSignificantly(false);
          const place = await reverseGeocode(lat, lon);
          setCurrentPlaceName(place);
        }
      },
      () => {
        // GPS failed or timed out — silently ignore
        setDetecting(false);
      },
      { timeout: 10000, maximumAge: 300000, enableHighAccuracy: false },
    );
  }, [activeLocationProfile]);

  const requestPermission = useCallback(() => {
    // Trigger the browser native prompt
    if (!("geolocation" in navigator)) return;
    setDetecting(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setPermissionState("granted");
        setShowNudge(false);
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        setCurrentCoords({ lat, lon });
        setDetecting(false);
        const place = await reverseGeocode(lat, lon);
        setCurrentPlaceName(place);
      },
      () => {
        setPermissionState("denied");
        setDetecting(false);
        // Show the denied nudge now
        const dismissed = localStorage.getItem(NUDGE_KEY);
        if (!dismissed) setShowNudge(true);
      },
      { timeout: 15000 },
    );
  }, []);

  const dismissNudge = useCallback(() => {
    setShowNudge(false);
    try {
      localStorage.setItem(NUDGE_KEY, "1");
    } catch { /* ignore */ }
  }, []);

  /** Call this after showing the welcome screen so it doesn't repeat */
  const markWelcomed = useCallback(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (currentCoords) {
      try {
        localStorage.setItem(
          ARRIVAL_KEY,
          JSON.stringify({ date: today, lat: currentCoords.lat, lon: currentCoords.lon, welcomed: true }),
        );
      } catch { /* ignore */ }
    }
    setIsFirstArrival(false);
  }, [currentCoords]);

  return {
    permissionState,
    currentCoords,
    currentPlaceName,
    distanceKm,
    hasMovedSignificantly,
    detecting,
    isFirstArrival,
    requestPermission,
    dismissNudge,
    showNudge,
    // expose markWelcomed via the object so GoodMorningModal can call it
    ...({ markWelcomed } as Record<string, unknown>),
  } as LocationDetectionResult & { markWelcomed: () => void };
}
