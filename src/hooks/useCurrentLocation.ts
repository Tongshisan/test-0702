/**
 * useCurrentLocation — Travel-aware location sync for the entire dashboard
 *
 * Problem: When a user checks in at a new location during travel, they expect
 * all dashboard widgets (weather, solar forecast, morning briefing) to reflect
 * that new location immediately. Without this hook, each widget reads its own
 * location source and can be stale for hours.
 *
 * Solution:
 *   1. If the user has set a manual location in the last 24h (SOC check-in modal),
 *      use that as the "effective location".
 *   2. Otherwise, fall back to the active rig's location profile.
 *   3. Broadcast changes so all widgets re-render without individual polling.
 *
 * Consumers:
 *   - WeatherWidget (fetches weather for current location)
 *   - HeroWeatherStrip (shows 7-day forecast at current location)
 *   - MorningBriefingInline (solar forecast for current location)
 *   - DashboardGrid (location chip display)
 *
 * Storage:
 *   - localStorage key: offgrid_last_manual_location
 *   - 24h TTL — auto-expires so the user doesn't accidentally stay stuck at a
 *     travel location after returning home.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useActiveRig } from "@/hooks/useActiveRig";
import { loadLocationProfilesAsync, type LocationProfile } from "@/lib/systemData";

// ── Types ───────────────────────────────────────────────────────────────────

// Re-export LocationResult from UnifiedLocationPicker for convenience
export type { LocationResult } from "@/components/feature/UnifiedLocationPicker";

export interface LastManualLocation {
  name: string;
  lat: number;
  lon: number;
  country?: string | null;
  state?: string | null;
  postcode?: string | null;
  timestamp: number; // ms since epoch
}

export interface EffectiveLocation {
  name: string;
  lat: number;
  lon: number;
  country: string | null;
  state: string | null;
  postcode: string | null;
  source: "manual" | "profile";
  expiresAt: number | null; // ms since epoch; null if from profile
}

// ── Constants ───────────────────────────────────────────────────────────────

const STORAGE_KEY = "offgrid_last_manual_location";
const TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days — travel locations persist for a full trip
const CHANGE_EVENT = "offgrid:current-location-changed";

// ── Storage helpers ───────────────────────────────────────────────────────────

export function readLastManualLocation(): LastManualLocation | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastManualLocation;
    if (!parsed.name || !parsed.lat || !parsed.lon || !parsed.timestamp) return null;
    if (Date.now() - parsed.timestamp > TTL_MS) {
      // Expired — clean up
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function writeLastManualLocation(loc: LastManualLocation): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(loc));
  } catch {
    /* ignore */
  }
}

export function clearLastManualLocation(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { location: null } }));
}

export function broadcastLocationChange(location: EffectiveLocation | null): void {
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { location } }));
}

export function toEffectiveLocation(
  manual: LastManualLocation | null,
  profile: LocationProfile | null,
): EffectiveLocation | null {
  if (manual) {
    return {
      name: manual.name,
      lat: manual.lat,
      lon: manual.lon,
      country: manual.country ?? null,
      state: manual.state ?? null,
      postcode: manual.postcode ?? null,
      source: "manual",
      expiresAt: manual.timestamp + TTL_MS,
    };
  }
  if (profile?.lat && profile?.lon) {
    return {
      name: profile.locationName,
      lat: profile.lat,
      lon: profile.lon,
      country: profile.country ?? null,
      state: null,
      postcode: null,
      source: "profile",
      expiresAt: null,
    };
  }
  return null;
}

function profileEqualsManual(manual: LastManualLocation | null, profile: LocationProfile | null): boolean {
  if (!manual || !profile) return false;
  return (
    Math.abs(manual.lat - (profile.lat ?? 0)) < 0.01 &&
    Math.abs(manual.lon - (profile.lon ?? 0)) < 0.01
  );
}

// ── Main hook ─────────────────────────────────────────────────────────────────

export function useCurrentLocation(): {
  effectiveLocation: EffectiveLocation | null;
  activeLocationProfile: LocationProfile | null;
  lastManualLocation: LastManualLocation | null;
  isExpired: boolean;
  setManualLocation: (loc: { name: string; lat: number; lon: number; country?: string | null; state?: string | null; postcode?: string | null }) => void;
  clearManualLocation: () => void;
} {
  const { activeRig } = useActiveRig();
  const [activeLocationProfile, setActiveLocationProfile] = useState<LocationProfile | null>(null);
  const [lastManualLocation, setLastManualLocation] = useState<LastManualLocation | null>(readLastManualLocation);

  // Load active location profile from rig
  const loadProfile = useCallback(async () => {
    if (!activeRig?.id) {
      setActiveLocationProfile(null);
      return;
    }
    try {
      const profiles = await loadLocationProfilesAsync(activeRig.id);
      const active =
        profiles.find((p) => p.id === activeRig.activeLocationProfileId) ??
        profiles.find((p) => activeRig.locationProfileIds?.includes(p.id)) ??
        profiles[0] ??
        null;
      setActiveLocationProfile(active);
    } catch {
      setActiveLocationProfile(null);
    }
  }, [activeRig]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // Listen for location changes from other components (e.g. SOC check-in modal)
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ location: LastManualLocation | null }>).detail;
      if (detail?.location) {
        setLastManualLocation(detail.location);
      } else {
        setLastManualLocation(readLastManualLocation());
      }
    };
    window.addEventListener(CHANGE_EVENT, handler);
    return () => window.removeEventListener(CHANGE_EVENT, handler);
  }, []);

  // Listen for rig-saved events to re-sync profile
  useEffect(() => {
    const handler = () => loadProfile();
    window.addEventListener("offgrid:rig-saved", handler);
    window.addEventListener("offgrid:setup-saved", handler);
    return () => {
      window.removeEventListener("offgrid:rig-saved", handler);
      window.removeEventListener("offgrid:setup-saved", handler);
    };
  }, [loadProfile]);

  // Periodic expiry check (every 5 minutes)
  useEffect(() => {
    const timer = setInterval(() => {
      const current = readLastManualLocation();
      setLastManualLocation((prev) => {
        if (prev && !current) {
          // Expired — broadcast change
          broadcastLocationChange(toEffectiveLocation(null, activeLocationProfile));
          return null;
        }
        return current;
      });
    }, 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, [activeLocationProfile]);

  // If the manual location is the same as the profile, treat it as profile
  const dedupedManual = useMemo(() => {
    if (profileEqualsManual(lastManualLocation, activeLocationProfile)) {
      return null;
    }
    return lastManualLocation;
  }, [lastManualLocation, activeLocationProfile]);

  const effectiveLocation = useMemo(
    () => toEffectiveLocation(dedupedManual, activeLocationProfile),
    [dedupedManual, activeLocationProfile],
  );

  const isExpired = useMemo(() => {
    if (!lastManualLocation) return false;
    return Date.now() - lastManualLocation.timestamp > TTL_MS;
  }, [lastManualLocation]);

  const setManualLocation = useCallback(
    (loc: { name: string; lat: number; lon: number; country?: string | null; state?: string | null; postcode?: string | null }) => {
      const entry: LastManualLocation = {
        name: loc.name,
        lat: loc.lat,
        lon: loc.lon,
        country: loc.country ?? null,
        state: loc.state ?? null,
        postcode: loc.postcode ?? null,
        timestamp: Date.now(),
      };
      writeLastManualLocation(entry);
      setLastManualLocation(entry);
      broadcastLocationChange(toEffectiveLocation(entry, activeLocationProfile));
    },
    [activeLocationProfile],
  );

  const clearManualLocation = useCallback(() => {
    clearLastManualLocation();
    setLastManualLocation(null);
  }, []);

  return {
    effectiveLocation,
    activeLocationProfile,
    lastManualLocation: dedupedManual,
    isExpired,
    setManualLocation,
    clearManualLocation,
  };
}