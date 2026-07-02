import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

interface SeasonIntel {
  season: string;
  months: string;
  psh: number;
  loadMultiplier: number;
  solarMultiplier: number;
  label: string;
  tip: string;
  gear: string[];
}

// In-memory cache — survives for the lifetime of the edge function instance
const ERA5_CACHE = new Map<string, { data: SeasonIntel[]; ts: number; source: string }>();
const CACHE_TTL = 1000 * 60 * 60; // 1 hour

// Region coordinate lookup (matches frontend useSeasonIntel.ts)
const REGION_COORDS: Record<string, { lat: number; lon: number }> = {
  "au-nsw": { lat: -33.87, lon: 151.21 },
  "au-vic": { lat: -37.8, lon: 144.96 },
  "au-qld": { lat: -27.47, lon: 153.02 },
  "au-wa": { lat: -31.95, lon: 115.86 },
  "au-sa": { lat: -34.93, lon: 138.6 },
  "au-nt": { lat: -12.46, lon: 130.85 },
  "au-act": { lat: -35.28, lon: 149.13 },
  "au-tas": { lat: -42.88, lon: 147.33 },
  "us-east": { lat: 40.7, lon: -74.0 },
  "us-west": { lat: 34.0, lon: -118.2 },
  "us-nw": { lat: 47.6, lon: -122.3 },
  "us-sw": { lat: 33.45, lon: -112.07 },
  "us-mw": { lat: 41.88, lon: -87.63 },
  "us-south": { lat: 30.27, lon: -97.74 },
  "us-northeast": { lat: 42.36, lon: -71.06 },
  "us-southeast": { lat: 33.75, lon: -84.39 },
  "us-midwest": { lat: 41.88, lon: -87.63 },
  "us-texas": { lat: 30.27, lon: -97.74 },
  "us-florida": { lat: 25.77, lon: -80.19 },
  "us-mountain": { lat: 39.74, lon: -104.98 },
  "us-southwest": { lat: 33.45, lon: -112.07 },
  "us-california": { lat: 34.05, lon: -118.24 },
  "us-pacific-nw": { lat: 47.6, lon: -122.33 },
  "us-alaska": { lat: 61.22, lon: -149.90 },
  "uk-eng": { lat: 51.5, lon: -0.12 },
  "uk-sct": { lat: 56.49, lon: -4.2 },
  "uk-wls": { lat: 52.13, lon: -3.78 },
  "uk-nir": { lat: 54.6, lon: -5.93 },
  "eu-west": { lat: 48.8, lon: 2.35 },
  "eu-south": { lat: 40.42, lon: -3.7 },
  "eu-north": { lat: 59.33, lon: 18.07 },
  "eu-med": { lat: 40.42, lon: -3.70 },
  "eu-atlantic": { lat: 47.22, lon: -1.55 },
  "eu-continental": { lat: 52.52, lon: 13.40 },
  "eu-alpine": { lat: 47.37, lon: 8.54 },
  "eu-baltic": { lat: 56.95, lon: 24.10 },
  "eu-benelux": { lat: 52.37, lon: 4.90 },
  "eu-eastern": { lat: 50.06, lon: 19.94 },
  "sc-norway": { lat: 59.91, lon: 10.75 },
  "sc-norway-north": { lat: 69.65, lon: 18.96 },
  "sc-sweden": { lat: 59.33, lon: 18.07 },
  "sc-denmark": { lat: 55.68, lon: 12.57 },
  "sc-finland": { lat: 60.17, lon: 24.94 },
  "sc-finland-north": { lat: 66.50, lon: 25.73 },
  "sc-iceland": { lat: 64.13, lon: -21.82 },
  "nz-ni": { lat: -36.85, lon: 174.76 },
  "nz-si": { lat: -43.53, lon: 172.63 },
  "ca-bc": { lat: 49.28, lon: -123.12 },
  "ca-on": { lat: 43.65, lon: -79.38 },
  "ca-ab": { lat: 51.05, lon: -114.07 },
  "ca-qc": { lat: 45.5, lon: -73.57 },
  "ca-prairies": { lat: 52.14, lon: -106.67 },
  "ca-north": { lat: 60.72, lon: -135.06 },
  "za-wc": { lat: -33.93, lon: 18.42 },
  "za-kzn": { lat: -29.86, lon: 31.02 },
  "za-gp": { lat: -25.75, lon: 28.19 },
  "za-ec": { lat: -33.02, lon: 27.91 },
  "jp-kanto": { lat: 35.68, lon: 139.69 },
  "jp-kansai": { lat: 34.69, lon: 135.50 },
  "jp-kyushu": { lat: 33.59, lon: 130.40 },
  "jp-hokkaido": { lat: 43.06, lon: 141.35 },
};

// Season month definitions
const SEASON_MONTHS_SH: Record<string, number[]> = {
  summer: [12, 1, 2],
  autumn: [3, 4, 5],
  winter: [6, 7, 8],
  spring: [9, 10, 11],
};
const SEASON_MONTHS_NH: Record<string, number[]> = {
  summer: [6, 7, 8],
  autumn: [9, 10, 11],
  winter: [12, 1, 2],
  spring: [3, 4, 5],
};

/**
 * Compute a rolling 5-year date range ending yesterday.
 * Matches frontend solarApi.ts getRecent5YearRange() exactly.
 */
function getRecent5YearRange(): { startDate: string; endDate: string } {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  const startDate = new Date(yesterday);
  startDate.setFullYear(startDate.getFullYear() - 5);

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  return { startDate: fmt(startDate), endDate: fmt(yesterday) };
}

/**
 * Fetch real Open-Meteo ERA5 monthly averages and compute per-season PSH.
 * Uses the same rolling 5-year window as the frontend solarApi.ts.
 */
async function fetchEra5SeasonPsh(
  lat: number,
  lon: number,
  tilt: number,
  azimuth: number,
): Promise<{ pshBySeason: Record<string, number>; source: string } | null> {
  try {
    const { startDate, endDate } = getRecent5YearRange();

    const url = new URL("https://archive-api.open-meteo.com/v1/archive");
    url.searchParams.set("latitude", lat.toFixed(4));
    url.searchParams.set("longitude", lon.toFixed(4));
    url.searchParams.set("start_date", startDate);
    url.searchParams.set("end_date", endDate);
    url.searchParams.set("models", "era5_seamless");
    url.searchParams.set("daily", "shortwave_radiation_sum");
    url.searchParams.set("timezone", "auto");

    const response = await fetch(url.toString(), {
      signal: AbortSignal.timeout(12000), // 12 second timeout
    });

    if (!response.ok) return null;

    const data = await response.json();
    const times: string[] = data?.daily?.time ?? [];
    const ghiMj: number[] = data?.daily?.shortwave_radiation_sum ?? [];

    if (times.length === 0) return null;

    // Aggregate by month
    const monthSums: number[] = new Array(12).fill(0);
    const monthCounts: number[] = new Array(12).fill(0);

    for (let i = 0; i < times.length; i++) {
      const val = ghiMj[i];
      if (val == null || isNaN(val)) continue;
      const month = new Date(times[i]).getMonth(); // 0-indexed
      monthSums[month] += val;
      monthCounts[month]++;
    }

    // Convert MJ/m²/day → Wh/m²/day → PSH with tilt correction
    // Matches solarApi.ts: shortwave_radiation_sum is in MJ/m²/day (ERA5 seamless)
    const MJ_TO_WH = 277.78;
    const tiltFactor = computeTiltFactor(lat, tilt, azimuth - 180);

    const monthlyPsh: number[] = monthSums.map((sum, i) => {
      const count = monthCounts[i];
      if (count === 0) return 0;
      const avgGhiMj = sum / count;
      const gtiWh = avgGhiMj * MJ_TO_WH * tiltFactor;
      return Math.round((gtiWh / 1000) * 10) / 10;
    });

    // Map to seasons — worst month within each season
    const isSH = lat < 0;
    const seasonMonths = isSH ? SEASON_MONTHS_SH : SEASON_MONTHS_NH;
    const pshBySeason: Record<string, number> = {};

    for (const [season, months] of Object.entries(seasonMonths)) {
      let worstPsh = Infinity;
      for (const m of months) {
        // m is 1-indexed, array is 0-indexed. Dec is month 12 → index 11.
        const monthIdx = m - 1;
        const psh = monthlyPsh[monthIdx] ?? 0;
        if (psh > 0 && psh < worstPsh) worstPsh = psh;
      }
      pshBySeason[season] = worstPsh === Infinity ? 0 : worstPsh;
    }

    return { pshBySeason, source: "era5" };
  } catch (e) {
    console.error("ERA5 fetch error:", e);
    return null;
  }
}

function computeTiltFactor(lat: number, tiltDeg: number, omAzimuth: number): number {
  const absLat = Math.abs(lat);
  const optimalTilt = absLat;
  const tiltDev = Math.abs(tiltDeg - optimalTilt);

  let tiltFactor = 1.0;
  if (tiltDev <= 5) tiltFactor = 1.05;
  else if (tiltDev <= 15) tiltFactor = 1.02;
  else if (tiltDev <= 25) tiltFactor = 0.97;
  else if (tiltDev <= 35) tiltFactor = 0.92;
  else tiltFactor = 0.85;

  const azDev = Math.abs(omAzimuth);
  let azFactor = 1.0;
  if (azDev <= 15) azFactor = 1.0;
  else if (azDev <= 30) azFactor = 0.97;
  else if (azDev <= 60) azFactor = 0.92;
  else if (azDev <= 90) azFactor = 0.85;
  else azFactor = 0.75;

  const latFactor = absLat > 40 ? 1.08 : absLat > 25 ? 1.04 : 1.0;
  return tiltFactor * azFactor * latFactor;
}

serve(async (req) => {
  const origin = req.headers.get("origin") ?? "*";
  const corsHeaders = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };

  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const body = await req.json().catch(() => ({}) as Record<string, unknown>);
  const { lat, lon, tilt, azimuth, systemId, region_id, rig_type } = body;

  // Derive lat/lon from region_id if provided
  let resolvedLat = lat as number | undefined;
  let resolvedLon = lon as number | undefined;
  if (region_id && (resolvedLat == null || resolvedLon == null)) {
    const coords = REGION_COORDS[region_id as string];
    if (coords) {
      resolvedLat = coords.lat;
      resolvedLon = coords.lon;
    }
  }

  if (resolvedLat == null || resolvedLon == null) {
    return new Response(JSON.stringify({ error: "lat and lon required (or provide region_id)" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const panelTilt = (tilt as number | undefined) ?? Math.min(45, Math.abs(resolvedLat));
  const panelAzimuth = (azimuth as number | undefined) ?? (resolvedLat >= 0 ? 180 : 0);

  // Check cache first
  const cacheKey = `${resolvedLat.toFixed(2)},${resolvedLon.toFixed(2)},${panelTilt},${panelAzimuth}`;
  const cached = ERA5_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return new Response(
      JSON.stringify({ seasons: cached.data, source: cached.source + "-cache" }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // Try real ERA5 data first
  let seasons: SeasonIntel[];
  let dataSource: string;

  const era5Result = await fetchEra5SeasonPsh(resolvedLat, resolvedLon, panelTilt, panelAzimuth);

  if (era5Result && Object.keys(era5Result.pshBySeason).length > 0) {
    seasons = buildSeasonIntelFromEra5(resolvedLat, resolvedLon, era5Result.pshBySeason, rig_type as string | undefined);
    dataSource = "era5";
  } else {
    // Fallback to simple model — network failure or timeout
    seasons = calculateSimpleSeasons(resolvedLat, resolvedLon, panelTilt, panelAzimuth);
    dataSource = "simple-model-fallback";
  }

  // Cache result
  ERA5_CACHE.set(cacheKey, { data: seasons, ts: Date.now(), source: dataSource });

  // Optionally persist to DB
  if (systemId) {
    try {
      await supabase
        .from("maintenance_data")
        .upsert(
          {
            system_id: systemId,
            data_type: "seasonal_intel",
            data: { seasons, generatedAt: new Date().toISOString(), source: dataSource },
            updated_at: new Date().toISOString(),
          },
          { onConflict: "system_id,data_type" }
        );
    } catch { /* ignore persistence errors */ }
  }

  return new Response(
    JSON.stringify({ seasons, source: dataSource }),
    { headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});

function buildSeasonIntelFromEra5(
  lat: number,
  _lon: number,
  pshBySeason: Record<string, number>,
  _rigType?: string,
): SeasonIntel[] {
  const isSH = lat < 0;

  const seasonDefs = isSH
    ? [
        { season: "summer", months: "Dec–Feb", loadMult: 1.0, solarMult: 1.25 },
        { season: "autumn", months: "Mar–May", loadMult: 1.0, solarMult: 1.0 },
        { season: "winter", months: "Jun–Aug", loadMult: 1.15, solarMult: 0.7 },
        { season: "spring", months: "Sep–Nov", loadMult: 1.0, solarMult: 1.1 },
      ]
    : [
        { season: "summer", months: "Jun–Aug", loadMult: 1.0, solarMult: 1.25 },
        { season: "autumn", months: "Sep–Nov", loadMult: 1.0, solarMult: 1.0 },
        { season: "winter", months: "Dec–Feb", loadMult: 1.15, solarMult: 0.7 },
        { season: "spring", months: "Mar–May", loadMult: 1.0, solarMult: 1.1 },
      ];

  const tips: Record<string, string> = {
    summer: "Peak sun hours — great for charging, watch battery temperature",
    autumn: "Balanced season — good time for system check",
    winter: "Shortest days, highest loads — consider extra solar or generator",
    spring: "Improving sun — clean panels after winter dust",
  };

  const gear: Record<string, string[]> = {
    summer: ["Panel cleaning kit", "Battery fan", "Shade sail"],
    autumn: ["Multimeter", "Cable tester", "Spare fuses"],
    winter: ["Portable panel", "Generator fuel", "Battery heater mat"],
    spring: ["Panel cleaner", "Roof sealant", "MPPT check"],
  };

  return seasonDefs.map((s) => {
    const realPsh = pshBySeason[s.season] ?? 0;
    return {
      season: s.season,
      months: s.months,
      psh: realPsh,
      loadMultiplier: s.loadMult,
      solarMultiplier: realPsh > 0 ? s.solarMult : 1.0,
      label: s.season.charAt(0).toUpperCase() + s.season.slice(1),
      tip: tips[s.season],
      gear: gear[s.season],
    };
  });
}

function calculateSimpleSeasons(lat: number, _lon: number, tilt: number, azimuth: number): SeasonIntel[] {
  const absLat = Math.abs(lat);
  const isSouthern = lat < 0;

  const basePsh = Math.max(2, 7 - absLat / 15);
  const optimalTilt = absLat;
  const tiltPenalty = Math.abs(tilt - optimalTilt) * 0.02;
  const azimuthDiff = Math.abs(azimuth - 180);
  const azimuthPenalty = Math.min(azimuthDiff / 90, 1) * 0.15;

  const seasonDefs = isSouthern
    ? [
        { season: "summer", months: "Dec–Feb", solarMult: 1.25, loadMult: 1.0 },
        { season: "autumn", months: "Mar–May", solarMult: 1.0, loadMult: 1.0 },
        { season: "winter", months: "Jun–Aug", solarMult: 0.7, loadMult: 1.15 },
        { season: "spring", months: "Sep–Nov", solarMult: 1.1, loadMult: 1.0 },
      ]
    : [
        { season: "summer", months: "Jun–Aug", solarMult: 1.25, loadMult: 1.0 },
        { season: "autumn", months: "Sep–Nov", solarMult: 1.0, loadMult: 1.0 },
        { season: "winter", months: "Dec–Feb", solarMult: 0.7, loadMult: 1.15 },
        { season: "spring", months: "Mar–May", solarMult: 1.1, loadMult: 1.0 },
      ];

  const tips: Record<string, string> = {
    summer: "Peak sun hours — great for charging, watch battery temperature",
    autumn: "Balanced season — good time for system check",
    winter: "Shortest days, highest loads — consider extra solar or generator",
    spring: "Improving sun — clean panels after winter dust",
  };

  const gear: Record<string, string[]> = {
    summer: ["Panel cleaning kit", "Battery fan", "Shade sail"],
    autumn: ["Multimeter", "Cable tester", "Spare fuses"],
    winter: ["Portable panel", "Generator fuel", "Battery heater mat"],
    spring: ["Panel cleaner", "Roof sealant", "MPPT check"],
  };

  return seasonDefs.map((s) => ({
    season: s.season,
    months: s.months,
    psh: Math.max(1, +(basePsh * s.solarMult - tiltPenalty - azimuthPenalty).toFixed(1)),
    loadMultiplier: s.loadMult,
    solarMultiplier: s.solarMult,
    label: s.season.charAt(0).toUpperCase() + s.season.slice(1),
    tip: tips[s.season],
    gear: gear[s.season],
  }));
}
