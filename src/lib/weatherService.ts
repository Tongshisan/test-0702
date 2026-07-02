/**
 * weatherService.ts — Unified Weather Service
 *
 * Single source of truth for all weather data across the app.
 * One fetch per (lat, lon) per hour — shared cache, all consumers.
 *
 * Replaces the duplicate caches in:
 * - solarApi.ts (forecastCache)
 * - weatherForecast.ts (fetch14DayForecast — trip weather)
 * - trip-mode/page.tsx (inline fetch14DayForecast call)
 */

import type { SolarForecastResult } from "@/lib/solarApi";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface DailyWeather {
  date: string;
  tempMax: number | null;
  tempMin: number | null;
  rainChancePct: number;
  cloudCoverPct: number;
  windSpeedKmh: number;
  uvIndex: number;
  shortwaveRadiationMJ: number;   // MJ/m²/day from Open-Meteo archive
  estimatedPsh: number;           // Peak Sun Hours derived from above
  conditionLabel: string;
  conditionColor: string;
  confidence: "high" | "medium" | "low"; // days 1-3=high, 4-7=medium, 8+=low
}

export interface HourlyWeather {
  hour: number;
  shortwaveRadiationWm2: number;
  cloudCoverPct: number;
  directRadiationWm2: number;
  diffuseRadiationWm2: number;
  temperatureC: number | null;
  windSpeedKmh: number;
}

export interface WeatherForecast {
  lat: number;
  lon: number;
  timezone: string;
  daily: DailyWeather[];
  hourlyByDay: Record<string, HourlyWeather[]>; // keyed by YYYY-MM-DD
  fetchedAt: number;
}

// ── Cache ──────────────────────────────────────────────────────────────────────

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

// Shared in-memory cache — keyed by "lat,lon"
const weatherCache = new Map<string, WeatherForecast>();

function cacheKey(lat: number, lon: number): string {
  // Round to 0.1° precision — ~11km, good enough for weather
  const rLat = Math.round(lat * 10) / 10;
  const rLon = Math.round(lon * 10) / 10;
  return `${rLat},${rLon}`;
}

/** Invalidate cache for a location (call when rig location changes). */
export function invalidateWeatherCache(lat?: number, lon?: number): void {
  if (lat != null && lon != null) {
    weatherCache.delete(cacheKey(lat, lon));
  } else {
    weatherCache.clear();
  }
}

/** Get cached forecast without fetching (returns null if stale or absent). */
export function getCachedForecast(lat: number, lon: number): WeatherForecast | null {
  const key = cacheKey(lat, lon);
  const cached = weatherCache.get(key);
  if (!cached) return null;
  if (Date.now() - cached.fetchedAt > CACHE_TTL_MS) {
    weatherCache.delete(key);
    return null;
  }
  return cached;
}

// ── Fetch ──────────────────────────────────────────────────────────────────────

/**
 * Fetch 14-day weather forecast from Open-Meteo.
 * Returns cached data if fresh (< 1 hour old).
 *
 * This is the ONLY place in the app that should call the Open-Meteo forecast API.
 * All other files should call this function instead of calling Open-Meteo directly.
 */
export async function fetchWeatherForecast(
  lat: number,
  lon: number,
): Promise<WeatherForecast> {
  const key = cacheKey(lat, lon);
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return cached;

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set("daily", [
    "shortwave_radiation_sum",
    "cloud_cover_mean",
    "temperature_2m_max",
    "temperature_2m_min",
    "precipitation_probability_max",
    "windspeed_10m_max",
    "uv_index_max",
  ].join(","));
  url.searchParams.set("hourly", [
    "shortwave_radiation",
    "cloud_cover",
    "direct_radiation",
    "diffuse_radiation",
    "temperature_2m",
    "windspeed_10m",
  ].join(","));
  url.searchParams.set("forecast_days", "14");
  url.searchParams.set("timezone", "auto");

  const response = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Open-Meteo API error: ${response.status}`);

  const raw = await response.json() as Record<string, unknown>;
  const timezone = (raw.timezone as string) ?? "UTC";

  // ── Parse daily ─────────────────────────────────────────────────────────────
  const d = raw.daily as Record<string, (number | null)[]> | undefined;
  const dailyTimes: string[] = (d?.time as string[] | undefined) ?? [];
  const dailyGhi   = d?.shortwave_radiation_sum ?? [];
  const dailyCloud = d?.cloud_cover_mean ?? [];
  const dailyTMax  = d?.temperature_2m_max ?? [];
  const dailyTMin  = d?.temperature_2m_min ?? [];
  const dailyRain  = d?.precipitation_probability_max ?? [];
  const dailyWind  = d?.windspeed_10m_max ?? [];
  const dailyUV    = d?.uv_index_max ?? [];

  const daily: DailyWeather[] = dailyTimes.map((date, i) => {
    const ghi = dailyGhi[i] ?? 0;
    const cloud = dailyCloud[i] ?? 0;
    // Open-Meteo shortwave_radiation_sum is MJ/m²/day → PSH: 1 MJ/m² ≈ 0.2778 PSH
    const psh = Math.round((ghi ?? 0) * 0.2778 * 10) / 10;
    const dayNum = i + 1;
    const confidence: DailyWeather["confidence"] = dayNum <= 3 ? "high" : dayNum <= 7 ? "medium" : "low";

    let conditionLabel = "Unknown";
    let conditionColor = "#94a3b8";
    if (cloud < 20)  { conditionLabel = "Sunny";         conditionColor = "#22c55e"; }
    else if (cloud < 40) { conditionLabel = "Mostly Sunny";  conditionColor = "#84cc16"; }
    else if (cloud < 60) { conditionLabel = "Partly Cloudy"; conditionColor = "#eab308"; }
    else if (cloud < 80) { conditionLabel = "Mostly Cloudy"; conditionColor = "#f97316"; }
    else               { conditionLabel = "Overcast";     conditionColor = "#ef4444"; }

    return {
      date,
      tempMax: dailyTMax[i] != null ? Math.round(dailyTMax[i] as number) : null,
      tempMin: dailyTMin[i] != null ? Math.round(dailyTMin[i] as number) : null,
      rainChancePct: Math.round((dailyRain[i] ?? 0) as number),
      cloudCoverPct: Math.round(cloud as number),
      windSpeedKmh: Math.round((dailyWind[i] ?? 0) as number),
      uvIndex: Math.round(((dailyUV[i] ?? 0) as number) * 10) / 10,
      shortwaveRadiationMJ: ghi as number,
      estimatedPsh: psh,
      conditionLabel,
      conditionColor,
      confidence,
    };
  });

  // ── Parse hourly ─────────────────────────────────────────────────────────────
  const h = raw.hourly as Record<string, (number | null)[]> | undefined;
  const hourlyTimes       = (h?.time as string[] | undefined) ?? [];
  const hourlyRad         = h?.shortwave_radiation ?? [];
  const hourlyCloud       = h?.cloud_cover ?? [];
  const hourlyDirect      = h?.direct_radiation ?? [];
  const hourlyDiffuse     = h?.diffuse_radiation ?? [];
  const hourlyTemp        = h?.temperature_2m ?? [];
  const hourlyWind        = h?.windspeed_10m ?? [];

  const hourlyByDay: Record<string, HourlyWeather[]> = {};
  hourlyTimes.forEach((timeStr, i) => {
    const [datePart, timePart] = timeStr.split("T");
    const hour = parseInt(timePart?.split(":")[0] ?? "0", 10);
    if (!hourlyByDay[datePart]) hourlyByDay[datePart] = [];
    hourlyByDay[datePart].push({
      hour,
      shortwaveRadiationWm2: (hourlyRad[i] ?? 0) as number,
      cloudCoverPct: (hourlyCloud[i] ?? 0) as number,
      directRadiationWm2: (hourlyDirect[i] ?? 0) as number,
      diffuseRadiationWm2: (hourlyDiffuse[i] ?? 0) as number,
      temperatureC: hourlyTemp[i] as number | null,
      windSpeedKmh: (hourlyWind[i] ?? 0) as number,
    });
  });

  const result: WeatherForecast = { lat, lon, timezone, daily, hourlyByDay, fetchedAt: Date.now() };
  weatherCache.set(key, result);
  return result;
}

// ── Adapters ───────────────────────────────────────────────────────────────────

/**
 * Convert WeatherForecast to the SolarForecastResult shape used by
 * useRigSolarForecast and SolarForecastWidget.
 * Pass this to those consumers instead of having them fetch separately.
 */
export function toSolarForecastResult(forecast: WeatherForecast): SolarForecastResult {
  const daily = forecast.daily.map((d) => ({
    date: d.date,
    shortwaveRadiationSum: d.shortwaveRadiationMJ,
    estimatedPsh: d.estimatedPsh,
    estimatedYieldWh: 0, // filled by physics engine
    cloudCoverMean: d.cloudCoverPct,
    conditionLabel: d.conditionLabel,
    conditionColor: d.conditionColor,
    tempMax: d.tempMax,
    tempMin: d.tempMin,
    tempUnit: "°C" as const,
  }));

  const hourlyByDay: Record<string, import("@/lib/solarApi").HourlyForecast[]> = {};
  for (const [date, hours] of Object.entries(forecast.hourlyByDay)) {
    hourlyByDay[date] = hours.map((h) => ({
      hour: h.hour,
      shortwaveRadiation: h.shortwaveRadiationWm2,
      cloudCover: h.cloudCoverPct,
      directRadiation: h.directRadiationWm2,
      diffuseRadiation: h.diffuseRadiationWm2,
      temperature_2m: h.temperatureC,
    } as import("@/lib/solarApi").HourlyForecast));
  }

  return {
    lat: forecast.lat,
    lon: forecast.lon,
    timezone: forecast.timezone,
    daily,
    hourlyByDay,
    fetchedAt: forecast.fetchedAt,
  };
}

/**
 * Get a daily forecast for a specific date, or nearest available day.
 */
export function getDayForecast(forecast: WeatherForecast, dateStr: string): DailyWeather | null {
  return forecast.daily.find((d) => d.date === dateStr) ?? forecast.daily[0] ?? null;
}

/**
 * Get average conditions for a date range (useful for multi-day stop viability).
 */
export function getAverageConditions(
  forecast: WeatherForecast,
  startDate: string,
  nights: number,
): {
  avgCloudCoverPct: number;
  avgRainChancePct: number;
  avgTempMaxC: number | null;
  minConfidence: DailyWeather["confidence"];
  dailyForecasts: DailyWeather[];
} {
  const start = new Date(startDate);
  const relevant: DailyWeather[] = [];
  for (let i = 0; i < nights; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const dateStr = d.toISOString().split("T")[0];
    const day = forecast.daily.find((fd) => fd.date === dateStr);
    if (day) relevant.push(day);
  }

  if (relevant.length === 0) {
    return { avgCloudCoverPct: 0, avgRainChancePct: 0, avgTempMaxC: null, minConfidence: "low", dailyForecasts: [] };
  }

  const avgCloud = Math.round(relevant.reduce((s, d) => s + d.cloudCoverPct, 0) / relevant.length);
  const avgRain  = Math.round(relevant.reduce((s, d) => s + d.rainChancePct, 0) / relevant.length);
  const temps    = relevant.map((d) => d.tempMax).filter((t): t is number => t != null);
  const avgTemp  = temps.length > 0 ? Math.round(temps.reduce((a, b) => a + b, 0) / temps.length) : null;

  const confOrder = { high: 3, medium: 2, low: 1 } as const;
  const minConf = relevant.reduce<DailyWeather["confidence"]>(
    (min, d) => confOrder[d.confidence] < confOrder[min] ? d.confidence : min,
    "high",
  );

  return { avgCloudCoverPct: avgCloud, avgRainChancePct: avgRain, avgTempMaxC: avgTemp, minConfidence: minConf, dailyForecasts: relevant };
}