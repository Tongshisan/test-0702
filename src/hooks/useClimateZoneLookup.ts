/**
 * useClimateZoneLookup — Resolves a climate zone + live PSH for any location.
 *
 * Used in the wizard location step when the user picks "Other / Somewhere else"
 * or a region that has lat/lon = 0. We call Open-Meteo to get real seasonal PSH
 * and map it to a Köppen climate zone for the "Similar climates" fallback UX.
 *
 * This is a lightweight alternative to the full useSeasonIntel which requires
 * an edge function call. This hook works purely client-side with Open-Meteo.
 */

import { useState, useEffect, useCallback } from "react";
import {
  getClimateZone,
  getClimateZoneCode,
  getClimateZoneCodeForRegion,
  getClimateZoneForRegion,
  type ClimateZoneTemplate,
  type KoppenCode,
} from "@/lib/climateZones";

export interface ClimateZoneResult {
  koppenCode: KoppenCode;
  zone: ClimateZoneTemplate;
  /** Annual average PSH from Open-Meteo ERA5 */
  annualPsh: number | null;
  /** Seasonal PSH from ERA5 */
  seasonalPsh: {
    summer: number;
    autumn: number;
    winter: number;
    spring: number;
  } | null;
  /** "Similar to" label for the UX banner */
  similarToLabel: string;
  /** Countries that share this climate zone */
  exampleCountries: string[];
  isLoading: boolean;
  error: string | null;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MJ_TO_WH = 277.78;

// Season → month ranges (NH)
const SEASON_MONTHS_NH: Record<string, number[]> = {
  summer: [6, 7, 8],
  autumn: [9, 10, 11],
  winter: [12, 1, 2],
  spring: [3, 4, 5],
};
// Season → month ranges (SH)
const SEASON_MONTHS_SH: Record<string, number[]> = {
  summer: [12, 1, 2],
  autumn: [3, 4, 5],
  winter: [6, 7, 8],
  spring: [9, 10, 11],
};

// In-memory cache keyed by rounded lat/lon
const cache = new Map<string, { result: Omit<ClimateZoneResult, "isLoading" | "error">; ts: number }>();
const CACHE_TTL = 30 * 60 * 1000; // 30 min

function roundLatLon(lat: number, lon: number): string {
  return `${Math.round(lat * 2) / 2},${Math.round(lon * 2) / 2}`;
}

/** Friendly climate labels for the "Similar to" UX */
const ZONE_SIMILAR_LABELS: Record<KoppenCode, string> = {
  Af: "Tropical rainforest (Indonesia, Malaysia, Amazon)",
  Am: "Tropical monsoon (Bangladesh, Myanmar coast, SW India)",
  Aw: "Tropical savanna (sub-Saharan Africa, Brazil, N Australia)",
  BSk: "Cold steppe (Spain interior, Morocco, SA Highveld)",
  BSh: "Hot steppe (Sahel, SW US, Patagonia north)",
  BWk: "Cold desert (Central Asia, Nevada, Patagonia south)",
  BWh: "Hot desert (Sahara, Arabian peninsula, AU outback)",
  Cfa: "Humid subtropical (SE US, SE Brazil, E Australia coast)",
  Cfb: "Oceanic temperate (UK, W Europe, Pacific NW, SW Australia)",
  Cfc: "Subpolar oceanic (Norway fjord coast, Iceland, Faroe Islands) — wet with mild winters for latitude; strong polar day/night solar swing",
  Csa: "Mediterranean hot (S Europe, California, SW Australia, Chile)",
  Csb: "Mediterranean warm (Pacific NW coast, N California, S Chile)",
  Dfb: "Continental warm (Germany, Poland, US Midwest, Sweden, Japan)",
  Dfc: "Continental subarctic (Russia, Canada boreal, Finland, N Scandinavia) — very cold winters, short but productive summers",
  ET: "Polar tundra (Arctic, Antarctic, high alpine)",
  EF: "Polar ice cap (Greenland interior, Antarctica)",
};

const ZONE_EXAMPLE_COUNTRIES: Record<KoppenCode, string[]> = {
  Af: ["Indonesia", "Malaysia", "DR Congo", "Brazil"],
  Am: ["Bangladesh", "Myanmar", "Sri Lanka", "Philippines"],
  Aw: ["Kenya", "Ghana", "Brazil interior", "N Australia"],
  BSk: ["Spain", "Morocco", "Argentina", "South Africa"],
  BSh: ["Sahel", "Pakistan", "Mexico", "Sudan"],
  BWk: ["Kazakhstan", "Nevada", "Patagonia", "Mongolia"],
  BWh: ["Egypt", "Saudi Arabia", "AU outback", "Arizona"],
  Cfa: ["SE United States", "SE Brazil", "E Australia", "Japan SE"],
  Cfb: ["UK", "France W", "Germany W", "Pacific NW US"],
  Cfc: ["Iceland", "Norway highlands", "Faroe Islands"],
  Csa: ["Spain", "Italy", "California", "SW Australia"],
  Csb: ["Oregon coast", "N California", "S Chile", "Portugal N"],
  Dfb: ["Germany", "Poland", "US Midwest", "NE China"],
  Dfc: ["Russia interior", "Canada boreal", "Scandinavia N", "Alaska"],
  ET: ["Arctic", "Greenland coast", "High alpine"],
  EF: ["Greenland interior", "Antarctica"],
};

async function fetchPshForLatLon(lat: number, lon: number): Promise<{ annual: number; seasonal: ClimateZoneResult["seasonalPsh"] }> {
  const url = new URL("https://archive-api.open-meteo.com/v1/archive");
  url.searchParams.set("latitude", lat.toFixed(3));
  url.searchParams.set("longitude", lon.toFixed(3));
  url.searchParams.set("start_date", "2010-01-01");
  url.searchParams.set("end_date", "2022-12-31");
  url.searchParams.set("models", "era5_seamless");
  url.searchParams.set("daily", "shortwave_radiation_sum");
  url.searchParams.set("timezone", "auto");

  const resp = await fetch(url.toString());
  if (!resp.ok) throw new Error(`Open-Meteo error: ${resp.status}`);
  const data = await resp.json() as { daily?: { time?: string[]; shortwave_radiation_sum?: (number | null)[] } };

  const times: string[] = data.daily?.time ?? [];
  const ghiMj: (number | null)[] = data.daily?.shortwave_radiation_sum ?? [];

  const monthSums: number[] = new Array(12).fill(0);
  const monthCounts: number[] = new Array(12).fill(0);

  times.forEach((dateStr, i) => {
    const val = ghiMj[i];
    if (val == null || isNaN(val)) return;
    const month = new Date(dateStr).getMonth();
    monthSums[month] += val;
    monthCounts[month]++;
  });

  const monthlyPsh: number[] = monthSums.map((sum, i) => {
    const count = monthCounts[i];
    if (count === 0) return 0;
    const avgGhiMj = sum / count;
    const avgGhiWh = avgGhiMj * MJ_TO_WH;
    return Math.round((avgGhiWh / 1000) * 10) / 10;
  });

  const annual = Math.round((monthlyPsh.reduce((a, b) => a + b, 0) / 12) * 10) / 10;

  const isNH = lat >= 0;
  const seasonMap = isNH ? SEASON_MONTHS_NH : SEASON_MONTHS_SH;

  const getPsh = (season: string): number => {
    const months = seasonMap[season] ?? [];
    const vals = months.map((m) => monthlyPsh[m - 1]).filter((v) => v > 0);
    if (vals.length === 0) return annual;
    return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
  };

  return {
    annual,
    seasonal: {
      summer: getPsh("summer"),
      autumn: getPsh("autumn"),
      winter: getPsh("winter"),
      spring: getPsh("spring"),
    },
  };
}

/**
 * Resolve climate zone + live PSH for a country code + optional lat/lon.
 *
 * @param countryCode ISO 3166-1 alpha-2 (e.g. "NO", "JP", "CL")
 * @param lat Optional latitude — if provided, fetches real ERA5 PSH
 * @param lon Optional longitude
 * @param regionId Optional wizard region ID (e.g. "au-nt") for more precise zone lookup
 */
export function useClimateZoneLookup(
  countryCode: string | null,
  lat?: number,
  lon?: number,
  regionId?: string,
): ClimateZoneResult {
  const [result, setResult] = useState<ClimateZoneResult>({
    koppenCode: "Cfb",
    zone: getClimateZone("AU"),
    annualPsh: null,
    seasonalPsh: null,
    similarToLabel: ZONE_SIMILAR_LABELS.Cfb,
    exampleCountries: ZONE_EXAMPLE_COUNTRIES.Cfb,
    isLoading: false,
    error: null,
  });

  const fetch = useCallback(async () => {
    if (!countryCode && !regionId) return;

    // Resolve the climate zone — region-specific first, then country
    const code = regionId
      ? getClimateZoneCodeForRegion(regionId, countryCode ?? undefined)
      : getClimateZoneCode(countryCode ?? "AU");

    const zone = regionId
      ? getClimateZoneForRegion(regionId, countryCode ?? undefined)
      : getClimateZone(countryCode ?? "AU");

    // If no lat/lon, just use the template defaults
    if (lat === undefined || lon === undefined || (lat === 0 && lon === 0)) {
      setResult({
        koppenCode: code,
        zone,
        annualPsh: zone.annualAvgPsh,
        seasonalPsh: {
          summer: zone.seasonalPsh.summer,
          autumn: zone.seasonalPsh.autumn,
          winter: zone.seasonalPsh.winter,
          spring: zone.seasonalPsh.spring,
        },
        similarToLabel: ZONE_SIMILAR_LABELS[code],
        exampleCountries: ZONE_EXAMPLE_COUNTRIES[code],
        isLoading: false,
        error: null,
      });
      return;
    }

    // Check cache first
    const cacheKey = roundLatLon(lat, lon);
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL) {
      setResult({ ...cached.result, isLoading: false, error: null });
      return;
    }

    setResult((prev) => ({ ...prev, isLoading: true, error: null, koppenCode: code, zone }));

    try {
      const { annual, seasonal } = await fetchPshForLatLon(lat, lon);
      const res: Omit<ClimateZoneResult, "isLoading" | "error"> = {
        koppenCode: code,
        zone,
        annualPsh: annual,
        seasonalPsh: seasonal,
        similarToLabel: ZONE_SIMILAR_LABELS[code],
        exampleCountries: ZONE_EXAMPLE_COUNTRIES[code],
      };
      cache.set(cacheKey, { result: res, ts: Date.now() });
      setResult({ ...res, isLoading: false, error: null });
    } catch (err) {
      // Fallback to template defaults on API error
      setResult({
        koppenCode: code,
        zone,
        annualPsh: zone.annualAvgPsh,
        seasonalPsh: {
          summer: zone.seasonalPsh.summer,
          autumn: zone.seasonalPsh.autumn,
          winter: zone.seasonalPsh.winter,
          spring: zone.seasonalPsh.spring,
        },
        similarToLabel: ZONE_SIMILAR_LABELS[code],
        exampleCountries: ZONE_EXAMPLE_COUNTRIES[code],
        isLoading: false,
        error: err instanceof Error ? err.message : "Failed to fetch solar data",
      });
    }
  }, [countryCode, lat, lon, regionId]);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return result;
}

export { ZONE_SIMILAR_LABELS, ZONE_EXAMPLE_COUNTRIES };