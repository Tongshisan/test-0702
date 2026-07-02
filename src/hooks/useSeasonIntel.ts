/**
 * useSeasonIntel — Fetches community intelligence + real solar data
 * for the wizard season step. Caches aggressively since data changes slowly.
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { fetchSolarProfile, getWorstMonthInSeasons, type SolarProfile } from "@/lib/solarApi";

export interface SeasonIntel {
  communityTopSeasons: string[];
  communitySeasonPct: Record<string, number>;
  measuredSunHours: Record<string, number>;
  dataConfidence: "high" | "medium" | "low";
  sampleSize: number;
  communityRigCount: number;
  topRigTypes: { type: string; count: number }[];
  realDataSource: string;
}

export interface SeasonIntelWithSolar extends SeasonIntel {
  solarProfile: SolarProfile | null;
  era5SunHours: Record<string, number>; // season -> worst month PSH from ERA5
  worstMonthInSeasons: Record<string, { psh: number; monthName: string; month: number }>;
  isLoading: boolean;
  error: string | null;
}

const cache = new Map<string, { data: SeasonIntelWithSolar; ts: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// Simple lat/lon lookup for wizard region IDs (covers all regions in wizardShared.ts)
function getRegionCoords(regionId: string): { lat: number; lon: number } | null {
  const coords: Record<string, { lat: number; lon: number }> = {
    // Australia
    "au-nsw": { lat: -33.87, lon: 151.21 },
    "au-vic": { lat: -37.8, lon: 144.96 },
    "au-qld": { lat: -27.47, lon: 153.02 },
    "au-wa": { lat: -31.95, lon: 115.86 },
    "au-sa": { lat: -34.93, lon: 138.6 },
    "au-nt": { lat: -12.46, lon: 130.85 },
    "au-act": { lat: -35.28, lon: 149.13 },
    "au-tas": { lat: -42.88, lon: 147.33 },
    // United States (11 regions)
    "us-northeast": { lat: 42.36, lon: -71.06 },
    "us-southeast": { lat: 33.75, lon: -84.39 },
    "us-midwest": { lat: 41.88, lon: -87.63 },
    "us-south": { lat: 30.27, lon: -97.74 },
    "us-texas": { lat: 30.27, lon: -97.74 },
    "us-florida": { lat: 25.77, lon: -80.19 },
    "us-mountain": { lat: 39.74, lon: -104.98 },
    "us-southwest": { lat: 33.45, lon: -112.07 },
    "us-california": { lat: 34.05, lon: -118.24 },
    "us-pacific-nw": { lat: 47.6, lon: -122.33 },
    "us-alaska": { lat: 61.22, lon: -149.90 },
    // Legacy US region IDs (backward compat)
    "us-east": { lat: 40.7, lon: -74.0 },
    "us-west": { lat: 34.0, lon: -118.2 },
    "us-nw": { lat: 47.6, lon: -122.3 },
    "us-sw": { lat: 33.45, lon: -112.07 },
    "us-mw": { lat: 41.88, lon: -87.63 },
    // United Kingdom
    "uk-eng": { lat: 51.5, lon: -0.12 },
    "uk-sct": { lat: 56.49, lon: -4.2 },
    "uk-wls": { lat: 52.13, lon: -3.78 },
    "uk-nir": { lat: 54.6, lon: -5.93 },
    // Europe (7 sub-regions)
    "eu-med": { lat: 40.42, lon: -3.70 },
    "eu-atlantic": { lat: 47.22, lon: -1.55 },
    "eu-continental": { lat: 52.52, lon: 13.40 },
    "eu-alpine": { lat: 47.37, lon: 8.54 },
    "eu-baltic": { lat: 56.95, lon: 24.10 },
    "eu-benelux": { lat: 52.37, lon: 4.90 },
    "eu-eastern": { lat: 50.06, lon: 19.94 },
    // Legacy EU region IDs
    "eu-west": { lat: 48.8, lon: 2.35 },
    "eu-south": { lat: 40.42, lon: -3.7 },
    "eu-north": { lat: 59.33, lon: 18.07 },
    // Scandinavia
    "sc-norway": { lat: 59.91, lon: 10.75 },
    "sc-norway-north": { lat: 69.65, lon: 18.96 },  // Tromsø — polar tundra
    "sc-sweden": { lat: 59.33, lon: 18.07 },
    "sc-denmark": { lat: 55.68, lon: 12.57 },
    "sc-finland": { lat: 60.17, lon: 24.94 },
    "sc-finland-north": { lat: 66.50, lon: 25.73 },  // Rovaniemi — subarctic Lapland
    "sc-iceland": { lat: 64.13, lon: -21.82 },
    // New Zealand
    "nz-ni": { lat: -36.85, lon: 174.76 },
    "nz-si": { lat: -43.53, lon: 172.63 },
    // Canada
    "ca-bc": { lat: 49.28, lon: -123.12 },
    "ca-on": { lat: 43.65, lon: -79.38 },
    "ca-ab": { lat: 51.05, lon: -114.07 },
    "ca-qc": { lat: 45.5, lon: -73.57 },
    "ca-prairies": { lat: 52.14, lon: -106.67 },
    "ca-north": { lat: 60.72, lon: -135.06 },
    // South Africa
    "za-wc": { lat: -33.93, lon: 18.42 },
    "za-kzn": { lat: -29.86, lon: 31.02 },
    "za-gp": { lat: -25.75, lon: 28.19 },
    "za-ec": { lat: -33.02, lon: 27.91 },
    // Japan
    "jp-kanto": { lat: 35.68, lon: 139.69 },
    "jp-kansai": { lat: 34.69, lon: 135.50 },
    "jp-kyushu": { lat: 33.59, lon: 130.40 },
    "jp-hokkaido": { lat: 43.06, lon: 141.35 },
  };
  return coords[regionId] ?? null;
}

export function useSeasonIntel(regionId: string | null, rigType: string | null) {
  const [result, setResult] = useState<SeasonIntelWithSolar>({
    communityTopSeasons: [],
    communitySeasonPct: {},
    measuredSunHours: {},
    dataConfidence: "low",
    sampleSize: 0,
    communityRigCount: 0,
    topRigTypes: [],
    realDataSource: "",
    solarProfile: null,
    era5SunHours: {},
    worstMonthInSeasons: {},
    isLoading: false,
    error: null,
  });

  const fetchIntel = useCallback(async () => {
    if (!regionId) return;

    const cacheKey = `${regionId}-${rigType ?? "any"}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL) {
      setResult(cached.data);
      return;
    }

    setResult((prev) => ({ ...prev, isLoading: true, error: null }));

    try {
      // Get lat/lon from regionId
      const coords = getRegionCoords(regionId);
      if (!coords) {
        setResult((prev) => ({
          ...prev,
          isLoading: false,
          error: `Unknown region: ${regionId}`,
        }));
        return;
      }

      // 1. Fetch season intel from edge function (now accepts region_id + lat/lon)
      const { data: intelData, error: intelError } = await supabase.functions.invoke(
        "get-rig-season-intel",
        {
          body: {
            region_id: regionId,
            lat: coords.lat,
            lon: coords.lon,
            rig_type: rigType ?? "van",
          },
        }
      );

      if (intelError) {
        console.warn("Season intel edge function error:", intelError);
      }

      // Extract seasons array from response
      const seasonsData = intelData?.seasons as Array<{
        season: string;
        psh: number;
        loadMultiplier: number;
        solarMultiplier: number;
      }> | undefined;

      const measuredSunHours: Record<string, number> = {};
      if (seasonsData) {
        for (const s of seasonsData) {
          measuredSunHours[s.season] = s.psh;
        }
      }

      const intel: SeasonIntel = {
        communityTopSeasons: [],
        communitySeasonPct: {},
        measuredSunHours,
        dataConfidence: "low",
        sampleSize: 0,
        communityRigCount: 0,
        topRigTypes: [],
        realDataSource: intelData?.source ?? "simple-model",
      };

      // 2. Fetch real Open-Meteo ERA5 solar profile
      let solarProfile: SolarProfile | null = null;
      const era5SunHours: Record<string, number> = {};
      const worstMonthInSeasons: Record<string, { psh: number; monthName: string; month: number }> = {};

      try {
        solarProfile = await fetchSolarProfile(
          coords.lat,
          coords.lon,
          Math.abs(coords.lat), // optimal tilt ≈ latitude
          180 // south-facing default
        );

        const seasons = ["summer", "autumn", "winter", "spring"];
        for (const season of seasons) {
          const worst = getWorstMonthInSeasons(solarProfile, [season]);
          if (worst) {
            era5SunHours[season] = worst.psh;
            worstMonthInSeasons[season] = {
              psh: worst.psh,
              monthName: worst.monthName,
              month: worst.month,
            };
          }
        }
      } catch (e) {
        console.warn("Solar profile fetch failed:", e);
      }

      const final: SeasonIntelWithSolar = {
        ...intel,
        solarProfile,
        era5SunHours,
        worstMonthInSeasons,
        isLoading: false,
        error: null,
      };

      cache.set(cacheKey, { data: final, ts: Date.now() });
      setResult(final);
    } catch (err) {
      setResult((prev) => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err.message : "Failed to load season intelligence",
      }));
    }
  }, [regionId, rigType]);

  useEffect(() => {
    fetchIntel();
  }, [fetchIntel]);

  return { ...result, refetch: fetchIntel };
}