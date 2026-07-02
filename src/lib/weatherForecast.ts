// ── 14-Day Weather Forecast Integration ─────────────────────────────────────
// Fetches daily forecasts from Open-Meteo and stores in trip_weather_cache.
// Updates viability calculations with real cloud cover per day.

import { supabase } from "@/lib/supabase";

export interface DailyForecast {
  date: string; // ISO date
  tempMax: number;
  tempMin: number;
  rainChance: number;
  cloudCover: number;
  windSpeed: number;
  uvIndex: number;
  solarHours: number; // estimated clear-sky hours
  confidence: "high" | "medium" | "low"; // days 1-3 = high, 4-7 = medium, 8-14 = low
}

export interface StopForecast {
  stopId: string;
  stopName: string;
  lat: number;
  lng: number;
  arriveDate: string;
  departDate: string;
  nights: number;
  dailyForecasts: DailyForecast[];
}

// ── Fetch 14-day forecast from Open-Meteo ───────────────────────────────────

export async function fetch14DayForecast(lat: number, lng: number): Promise<DailyForecast[] | null> {
  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.searchParams.set("latitude", lat.toFixed(4));
    url.searchParams.set("longitude", lng.toFixed(4));
    url.searchParams.set("daily", "temperature_2m_max,temperature_2m_min,precipitation_probability_max,cloudcover_mean,windspeed_10m_max,uv_index_max");
    url.searchParams.set("timezone", "auto");
    url.searchParams.set("forecast_days", "14");

    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const data = await res.json();
    const daily = data.daily;
    if (!daily) return null;

    const dates: string[] = daily.time ?? [];
    const tempsMax: number[] = daily.temperature_2m_max ?? [];
    const tempsMin: number[] = daily.temperature_2m_min ?? [];
    const rain: number[] = daily.precipitation_probability_max ?? [];
    const cloud: number[] = daily.cloudcover_mean ?? [];
    const wind: number[] = daily.windspeed_10m_max ?? [];
    const uv: number[] = daily.uv_index_max ?? [];

    return dates.map((date, i) => {
      const dayIndex = i + 1;
      const confidence: DailyForecast["confidence"] = dayIndex <= 3 ? "high" : dayIndex <= 7 ? "medium" : "low";
      // Estimate clear-sky solar hours from cloud cover
      // 0% cloud = 8h, 100% cloud = 2h (rough estimate)
      const solarHours = Math.round((8 - (cloud[i] / 100) * 6) * 10) / 10;

      return {
        date,
        tempMax: Math.round(tempsMax[i] ?? 0),
        tempMin: Math.round(tempsMin[i] ?? 0),
        rainChance: Math.round(rain[i] ?? 0),
        cloudCover: Math.round(cloud[i] ?? 0),
        windSpeed: Math.round(wind[i] ?? 0),
        uvIndex: Math.round((uv[i] ?? 0) * 10) / 10,
        solarHours,
        confidence,
      };
    });
  } catch {
    return null;
  }
}

// ── Store forecasts in trip_weather_cache ─────────────────────────────────────

export async function storeStopForecasts(tripId: string, stopForecasts: StopForecast[]): Promise<void> {
  const rows = stopForecasts.flatMap((sf) =>
    sf.dailyForecasts.map((df) => ({
      trip_id: tripId,
      stop_id: sf.stopId,
      forecast_date: df.date,
      temp_max: df.tempMax,
      temp_min: df.tempMin,
      rain_chance: df.rainChance,
      cloud_cover: df.cloudCover,
      wind_speed: df.windSpeed,
      uv_index: df.uvIndex,
      solar_hours: df.solarHours,
      confidence: df.confidence,
      created_at: new Date().toISOString(),
    }))
  );

  if (rows.length === 0) return;

  // Delete old forecasts for this trip first
  await supabase.from("trip_weather_cache").delete().eq("trip_id", tripId);

  // Insert new forecasts in batches
  const batchSize = 50;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    await supabase.from("trip_weather_cache").insert(batch);
  }
}

// ── Load cached forecasts ─────────────────────────────────────────────────────

export async function loadCachedForecasts(tripId: string): Promise<StopForecast[] | null> {
  const { data, error } = await supabase
    .from("trip_weather_cache")
    .select("*")
    .eq("trip_id", tripId)
    .order("forecast_date", { ascending: true });

  if (error || !data || data.length === 0) return null;

  // Group by stop_id
  const byStop: Record<string, StopForecast> = {};
  for (const row of data) {
    const stopId = row.stop_id as string;
    if (!byStop[stopId]) {
      byStop[stopId] = {
        stopId,
        stopName: "", // will be filled later
        lat: 0,
        lng: 0,
        arriveDate: "",
        departDate: "",
        nights: 0,
        dailyForecasts: [],
      };
    }
    byStop[stopId].dailyForecasts.push({
      date: row.forecast_date as string,
      tempMax: row.temp_max as number,
      tempMin: row.temp_min as number,
      rainChance: row.rain_chance as number,
      cloudCover: row.cloud_cover as number,
      windSpeed: row.wind_speed as number,
      uvIndex: row.uv_index as number,
      solarHours: row.solar_hours as number,
      confidence: row.confidence as DailyForecast["confidence"],
    });
  }

  return Object.values(byStop);
}

// ── Get forecast for a specific date range ────────────────────────────────────

export function getForecastForDateRange(
  forecasts: DailyForecast[],
  startDate: string,
  endDate: string
): { avgCloudCover: number; avgRainChance: number; minConfidence: DailyForecast["confidence"] } {
  const start = new Date(startDate);
  const end = new Date(endDate);

  const relevant = forecasts.filter((f) => {
    const d = new Date(f.date);
    return d >= start && d <= end;
  });

  if (relevant.length === 0) {
    return { avgCloudCover: 0, avgRainChance: 0, minConfidence: "low" };
  }

  const avgCloud = Math.round(relevant.reduce((a, f) => a + f.cloudCover, 0) / relevant.length);
  const avgRain = Math.round(relevant.reduce((a, f) => a + f.rainChance, 0) / relevant.length);

  // Minimum confidence = worst confidence in range
  const confidenceOrder = { high: 3, medium: 2, low: 1 };
  const minConf = relevant.reduce((min, f) =>
    confidenceOrder[f.confidence] < confidenceOrder[min] ? f.confidence : min,
    "high" as DailyForecast["confidence"]
  );

  return { avgCloudCover: avgCloud, avgRainChance: avgRain, minConfidence: minConf };
}

// ── Smart weather alert generator ───────────────────────────────────────────

export interface SmartAlert {
  type: string;
  severity: "info" | "warning" | "critical";
  message: string;
  stopName: string;
  date: string;
  action: string; // what to do about it
}

export function generateSmartAlerts(
  stopForecasts: StopForecast[],
  viabilityResult: { stops: { stopName: string; minSocPct: number; coveragePct: number }[] }
): SmartAlert[] {
  const alerts: SmartAlert[] = [];

  for (const sf of stopForecasts) {
    const viStop = viabilityResult.stops.find((s) => s.stopName === sf.stopName);
    if (!viStop) continue;

    for (const day of sf.dailyForecasts) {
      // Critical: battery will be low AND bad weather
      if (viStop.minSocPct < 30 && day.cloudCover > 60) {
        alerts.push({
          type: "low_battery_weather",
          severity: "critical",
          message: `${sf.stopName} on ${formatShortDate(day.date)}: Battery drops to ${viStop.minSocPct}% with ${day.cloudCover}% cloud cover.`,
          stopName: sf.stopName,
          date: day.date,
          action: "Add a charging day before this stop or reduce nights here.",
        });
      }

      // Warning: heavy rain
      if (day.rainChance > 70) {
        alerts.push({
          type: "heavy_rain",
          severity: "warning",
          message: `${sf.stopName} on ${formatShortDate(day.date)}: ${day.rainChance}% chance of rain.`,
          stopName: sf.stopName,
          date: day.date,
          action: "Expect reduced solar. Plan indoor activities or backup charging.",
        });
      }

      // Warning: extreme heat
      if (day.tempMax > 38) {
        alerts.push({
          type: "extreme_heat",
          severity: "warning",
          message: `${sf.stopName} on ${formatShortDate(day.date)}: Extreme heat ${day.tempMax}°C.`,
          stopName: sf.stopName,
          date: day.date,
          action: "Check battery temps. LiFePO4 performs best under 45°C.",
        });
      }

      // Info: low UV / weak sun
      if (day.uvIndex < 2 && day.cloudCover < 50) {
        alerts.push({
          type: "weak_sun",
          severity: "info",
          message: `${sf.stopName} on ${formatShortDate(day.date)}: Low UV index (${day.uvIndex}).`,
          stopName: sf.stopName,
          date: day.date,
          action: "Solar will be weaker than usual even with clear skies.",
        });
      }
    }
  }

  // Sort by severity then date
  const severityOrder = { critical: 3, warning: 2, info: 1 };
  return alerts.sort((a, b) => {
    const sevDiff = severityOrder[b.severity] - severityOrder[a.severity];
    if (sevDiff !== 0) return sevDiff;
    return new Date(a.date).getTime() - new Date(b.date).getTime();
  });
}

function formatShortDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en", { day: "numeric", month: "short" });
}