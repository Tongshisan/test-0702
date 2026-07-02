/**
 * Open-Meteo Solar API integration
 *
 * Primary source: Open-Meteo Climate API (ERA5 reanalysis)
 * - No API key required, no rate limits
 * - Returns long-term monthly averages of global tilted irradiance (GTI)
 * - Covers the entire globe — works for any country
 *
 * Secondary source: Open-Meteo Forecast API
 * - No API key required, free
 * - Returns day-by-day solar radiation forecasts up to 16 days ahead
 * - Hourly shortwave_radiation for time-of-day analysis
 *
 * Formula: Peak Sun Hours (PSH) = GTI (Wh/m²/day) / 1000
 * This gives us kWh/kWp/day which is what we need for solar sizing.
 */

import { safeParseJson } from "@/lib/safeStorage";
import { safeParseOpenMeteoArchive, safeParseOpenMeteoForecast, getDefaultDailyData, getDefaultHourlyData } from "@/lib/apiSchemas";

export interface MonthlyGTI {
  month: number;       // 1–12
  monthName: string;
  gtiWh: number;       // Wh/m²/day (global tilted irradiance)
  psh: number;         // Peak Sun Hours = gtiWh / 1000
}

export interface SolarProfile {
  monthly: MonthlyGTI[];
  annualAvgPsh: number;
  lat: number;
  lon: number;
  tilt: number;
  azimuth: number;
  isNorthernHemisphere: boolean;
  fetchedAt: number;
}

// ── Forecast types ────────────────────────────────────────────────────────────

export interface DailyForecast {
  date: string;                    // YYYY-MM-DD
  shortwaveRadiationSum: number;   // Wh/m²/day (GHI)
  estimatedPsh: number;            // Peak Sun Hours (adjusted for tilt)
  estimatedYieldWh: number;        // Estimated yield in Wh (needs panel data)
  cloudCoverMean: number;          // 0–100%
  conditionLabel: string;          // "Sunny", "Partly Cloudy", etc.
  conditionColor: string;          // traffic light colour
  tempMax: number | null;          // °C (or °F for US locale)
  tempMin: number | null;          // °C (or °F for US locale)
  tempUnit: "°C" | "°F";          // unit for display
}

export interface HourlyForecast {
  hour: number;                    // 0–23
  shortwaveRadiation: number;      // W/m²
  cloudCover: number;              // 0–100%
  directRadiation?: number;        // W/m² (DNI from Open-Meteo)
  diffuseRadiation?: number;       // W/m² (DHI from Open-Meteo)
}

export interface SolarForecastResult {
  lat: number;
  lon: number;
  timezone: string;
  daily: DailyForecast[];
  hourlyByDay: Record<string, HourlyForecast[]>; // keyed by YYYY-MM-DD
  fetchedAt: number;
}

export interface PortablePanelAdvice {
  date: string;
  bestStartHour: number;           // Best window start (0–23)
  bestEndHour: number;             // Best window end (0–23)
  bestAzimuthDeg: number;          // Compass direction to face panels (0=N, 90=E, 180=S, 270=W)
  bestAzimuthLabel: string;        // "South", "South-East", etc.
  peakSunAzimuth: number;          // Sun azimuth at peak irradiance hour
  estimatedYieldWh: number;        // If following advice
  estimatedYieldWithoutWh: number; // If left flat/default
  parkingAdvice: string | null;    // For tiltable setups (boats/RVs)
}

// Season → month ranges (Northern Hemisphere)
const SEASON_MONTHS_NH: Record<string, number[]> = {
  summer: [6, 7, 8],
  autumn: [9, 10, 11],
  winter: [12, 1, 2],
  spring: [3, 4, 5],
};

// Season → month ranges (Southern Hemisphere — flipped)
const SEASON_MONTHS_SH: Record<string, number[]> = {
  summer: [12, 1, 2],
  autumn: [3, 4, 5],
  winter: [6, 7, 8],
  spring: [9, 10, 11],
};

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

// Simple in-memory cache keyed by rounded params
const cache = new Map<string, SolarProfile>();
const forecastCache = new Map<string, SolarForecastResult>();

// Dedupe concurrent fetches for the same key
const fetchInProgress = new Map<string, Promise<SolarProfile>>();

function cacheKey(lat: number, lon: number, tilt: number, azimuth: number): string {
  const rLat = Math.round(lat * 2) / 2;
  const rLon = Math.round(lon * 2) / 2;
  const rTilt = Math.round(tilt / 5) * 5;
  const rAz = Math.round(azimuth / 10) * 10;
  return `${rLat},${rLon},${rTilt},${rAz}`;
}

function forecastCacheKey(lat: number, lon: number): string {
  const rLat = Math.round(lat * 10) / 10;
  const rLon = Math.round(lon * 10) / 10;
  // v3 — bumped to bust old cache missing direct_radiation/diffuse_radiation hourly data
  return `forecast-v3-${rLat},${rLon}`;
}

/**
 * Compute a rolling 5-year date range ending yesterday.
 * Uses the most recent available data for climate-relevant averages.
 */
function getRecent5YearRange(): { startDate: string; endDate: string; label: string } {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);

  const startDate = new Date(yesterday);
  startDate.setFullYear(startDate.getFullYear() - 5);

  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  const startStr = fmt(startDate);
  const endStr = fmt(yesterday);

  return {
    startDate: startStr,
    endDate: endStr,
    label: `${startStr} – ${endStr}`,
  };
}

/**
 * Fetch monthly average GTI from Open-Meteo Climate API (ERA5)
 * Uses the most recent 5 years of data for climate-relevant averages.
 * Dedupes concurrent fetches for identical params.
 */
export async function fetchSolarProfile(
  lat: number,
  lon: number,
  tiltDeg: number,
  azimuthDeg: number,
): Promise<SolarProfile> {
  // IMPORTANT: We ALWAYS fetch flat/horizontal (GHI) PSH regardless of tiltDeg/azimuthDeg.
  // The tilt and azimuth corrections are applied by computeArrayDerating() in solarEngine.ts.
  // Passing tilt/azimuth here would cause double-derating:
  //   fetchSolarProfile applies GTI correction → computeArrayDerating applies it AGAIN
  // By always fetching GHI we ensure a single, physics-correct derating chain.
  const flatTilt = 0;
  const flatAzimuth = 180; // south-facing flat = standard GHI reference
  const key = cacheKey(lat, lon, flatTilt, flatAzimuth);

  const cached = cache.get(key);
  if (cached && Date.now() - cached.fetchedAt < 3600_000) return cached;

  const inProgress = fetchInProgress.get(key);
  if (inProgress) return inProgress;

  const promise = doFetchSolarProfile(lat, lon, flatTilt, flatAzimuth, key);
  fetchInProgress.set(key, promise);

  promise.finally(() => {
    fetchInProgress.delete(key);
  });

  return promise;
}

async function doFetchSolarProfile(
  lat: number,
  lon: number,
  tiltDeg: number,
  azimuthDeg: number,
  key: string,
): Promise<SolarProfile> {
  // tiltDeg and azimuthDeg are always 0/180 (flat horizontal GHI fetch).
  // We keep them as params for the SolarProfile metadata but don't use them for correction.

  const { startDate, endDate, label } = getRecent5YearRange();

  const url = new URL("https://archive-api.open-meteo.com/v1/archive");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set("start_date", startDate);
  url.searchParams.set("end_date", endDate);
  url.searchParams.set("models", "era5_seamless");
  url.searchParams.set("daily", "shortwave_radiation_sum");
  url.searchParams.set("timezone", "auto");

  const response = await fetch(url.toString());
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Open-Meteo archive API error: ${response.status} — ${text}`);
  }
  const rawData = await response.json();

  // Validate API response shape before using
  const validated = safeParseOpenMeteoArchive(rawData);
  const data = validated.success ? validated.data : { daily: getDefaultDailyData() };
  if (!validated.success) {
    console.warn("[solarApi] fetchSolarProfile: unexpected API shape", validated.error.flatten());
  }

  const times: string[] = data.daily?.time ?? [];
  const ghiMj: number[] = data.daily?.shortwave_radiation_sum?.map((v) => v ?? 0) ?? [];

  const monthSums: number[] = new Array(12).fill(0);
  const monthCounts: number[] = new Array(12).fill(0);

  times.forEach((dateStr, i) => {
    const val = ghiMj[i];
    if (val == null || isNaN(val)) return;
    const month = new Date(dateStr).getMonth();
    monthSums[month] += val;
    monthCounts[month]++;
  });

  const isNH = lat >= 0;
  // NOTE: We always fetch raw GHI (horizontal surface) — NO tilt/azimuth correction here.
  // All physical derating (tilt loss, azimuth loss, temperature loss, etc.) is applied
  // exclusively by computeArrayDerating() in solarEngine.ts to prevent double-derating.
  // PSH here = how many hours of 1000 W/m² equivalent hit a flat horizontal surface.

  // Archive API returns shortwave_radiation_sum in MJ/m²/day.
  // 1 MJ/m² = 277.78 Wh/m².
  const MJ_TO_WH = 277.78;

  const monthly: MonthlyGTI[] = monthSums.map((sum, i) => {
    const count = monthCounts[i];
    const avgGhiMj = count > 0 ? sum / count : 0;
    const avgGhiWh = avgGhiMj * MJ_TO_WH;
    // Raw GHI Wh/m²/day → PSH (no tilt correction — applied by physics engine)
    const gtiWh = Math.round(avgGhiWh);
    return {
      month: i + 1,
      monthName: MONTH_NAMES[i],
      gtiWh,
      psh: Math.round((gtiWh / 1000) * 10) / 10,
    };
  });

  const annualAvgPsh = Math.round(
    (monthly.reduce((s, m) => s + m.psh, 0) / 12) * 10,
  ) / 10;

  const profile: SolarProfile = {
    monthly,
    annualAvgPsh,
    lat,
    lon,
    tilt: tiltDeg,
    azimuth: azimuthDeg,
    isNorthernHemisphere: isNH,
    fetchedAt: Date.now(),
  };

  cache.set(key, profile);
  return profile;
}

/**
 * Fetch 14-day solar forecast from Open-Meteo Forecast API
 * Returns daily totals + hourly breakdown for portable panel advice
 */
export async function fetchSolarForecast(
  lat: number,
  lon: number,
  tiltDeg: number = 0,
  azimuthDeg: number = 180,
): Promise<SolarForecastResult> {
  const key = forecastCacheKey(lat, lon);
  const cached = forecastCache.get(key);
  // Cache for 1 hour
  if (cached && Date.now() - cached.fetchedAt < 3600_000) return cached;

  // Detect locale for temperature unit — only US/Liberia/Myanmar use °F
  // Check localStorage override first (user system preferences)
  let tempPref: string = "auto";
  try {
    const stored = localStorage.getItem("offgrid_unit_prefs");
    if (stored) tempPref = safeParseJson(stored, { temperature: "auto" } as { temperature: string }).temperature ?? "auto";
  } catch { /* noop */ }

  let useFahrenheit = false;
  if (tempPref === "fahrenheit") {
    useFahrenheit = true;
  } else if (tempPref === "celsius") {
    useFahrenheit = false;
  } else {
    // auto — detect from browser locale
    const userLocale = navigator.language ?? "en-AU";
    useFahrenheit = userLocale === "en-US";
  }
  const temperatureUnit = useFahrenheit ? "fahrenheit" : "celsius";
  const tempUnitLabel: "°C" | "°F" = useFahrenheit ? "°F" : "°C";

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set("daily", "shortwave_radiation_sum,cloud_cover_mean,temperature_2m_max,temperature_2m_min");
  url.searchParams.set("hourly", "shortwave_radiation,cloud_cover,direct_radiation,diffuse_radiation,windspeed_10m");
  url.searchParams.set("forecast_days", "14");
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("temperature_unit", temperatureUnit);

  const response = await fetch(url.toString());
  if (!response.ok) throw new Error(`Open-Meteo forecast API error: ${response.status}`);
  const rawForecast = await response.json();

  // Validate forecast API response shape
  const validatedForecast = safeParseOpenMeteoForecast(rawForecast);
  const data = validatedForecast.success ? validatedForecast.data : { daily: getDefaultDailyData(), hourly: getDefaultHourlyData() };
  if (!validatedForecast.success) {
    console.warn("[solarApi] fetchSolarForecast: unexpected API shape", validatedForecast.error.flatten());
  }

  const timezone: string = (rawForecast as Record<string, unknown>).timezone as string ?? "UTC";

  // ── Parse daily data ──────────────────────────────────────────────────────
  const dailyTimes: string[] = data.daily?.time ?? [];
  const dailyGhi: number[] = data.daily?.shortwave_radiation_sum?.map((v) => v ?? 0) ?? [];
  const dailyCloud: number[] = (data.daily as Record<string, unknown>)?.cloud_cover_mean as number[] ?? [];
  const dailyTempMax: (number | null)[] = data.daily?.temperature_2m_max ?? [];
  const dailyTempMin: (number | null)[] = data.daily?.temperature_2m_min ?? [];

  // Tilt correction factor for this setup
  let omAzimuth = azimuthDeg - 180;
  if (omAzimuth < -180) omAzimuth += 360;
  if (omAzimuth > 180) omAzimuth -= 360;
  const tiltFactor = computeTiltFactor(lat, tiltDeg, omAzimuth);

  const daily: DailyForecast[] = dailyTimes.map((date, i) => {
    const ghi = dailyGhi[i] ?? 0;
    const cloud = dailyCloud[i] ?? 0;
    // Open-Meteo shortwave_radiation_sum is in MJ/m²/day
    // Convert to PSH: 1 MJ/m² = 0.2778 kWh/m² = 0.2778 peak sun hours
    const psh = Math.round(ghi * 0.2778 * tiltFactor * 10) / 10;
    const rawMax = dailyTempMax[i] ?? null;
    const rawMin = dailyTempMin[i] ?? null;

    let conditionLabel: string;
    let conditionColor: string;
    if (cloud < 20) { conditionLabel = "Sunny"; conditionColor = "#22c55e"; }
    else if (cloud < 40) { conditionLabel = "Mostly Sunny"; conditionColor = "#84cc16"; }
    else if (cloud < 60) { conditionLabel = "Partly Cloudy"; conditionColor = "#eab308"; }
    else if (cloud < 80) { conditionLabel = "Mostly Cloudy"; conditionColor = "#f97316"; }
    else { conditionLabel = "Overcast"; conditionColor = "#ef4444"; }

    return {
      date,
      shortwaveRadiationSum: ghi,
      estimatedPsh: psh,
      estimatedYieldWh: 0, // filled in by caller with panel data
      cloudCoverMean: cloud,
      conditionLabel,
      conditionColor,
      tempMax: rawMax !== null ? Math.round(rawMax) : null,
      tempMin: rawMin !== null ? Math.round(rawMin) : null,
      tempUnit: tempUnitLabel,
    };
  });

  // ── Parse hourly data ─────────────────────────────────────────────────────
  const hourlyTimes: string[] = data.hourly?.time ?? [];
  const hourlyRad: number[] = data.hourly?.shortwave_radiation?.map((v) => v ?? 0) ?? [];
  const hourlyCloud: number[] = data.hourly?.cloud_cover?.map((v) => v ?? 0) ?? [];
  const hourlyDirect: number[] = data.hourly?.direct_radiation?.map((v) => v ?? 0) ?? [];
  const hourlyDiffuse: number[] = data.hourly?.diffuse_radiation?.map((v) => v ?? 0) ?? [];
  const hourlyWind: number[] = data.hourly?.windspeed_10m?.map((v) => v ?? 0) ?? [];

  const hourlyByDay: Record<string, HourlyForecast[]> = {};
  hourlyTimes.forEach((timeStr, i) => {
    const [datePart, timePart] = timeStr.split("T");
    const hour = parseInt(timePart?.split(":")[0] ?? "0", 10);
    if (!hourlyByDay[datePart]) hourlyByDay[datePart] = [];
    hourlyByDay[datePart].push({
      hour,
      shortwaveRadiation: hourlyRad[i] ?? 0,
      cloudCover: hourlyCloud[i] ?? 0,
      directRadiation: hourlyDirect[i] ?? 0,
      diffuseRadiation: hourlyDiffuse[i] ?? 0,
    });
  });

  const result: SolarForecastResult = {
    lat, lon, timezone, daily, hourlyByDay, fetchedAt: Date.now(),
  };

  forecastCache.set(key, result);
  return result;
}

/**
 * Calculate portable panel advice for a given day
 * Finds the best 3-4 hour window and optimal facing direction
 */
export function calcPortablePanelAdvice(
  date: string,
  hourlyData: HourlyForecast[],
  lat: number,
  lon: number,
  panelWatts: number,
  panelQty: number,
  windowHours: number = 4,
): PortablePanelAdvice {
  const totalWp = panelWatts * panelQty;

  // Find best consecutive window of `windowHours` hours
  let bestWindowStart = 6;
  let bestWindowEnergy = 0;

  for (let start = 5; start <= 20 - windowHours; start++) {
    const windowEnergy = hourlyData
      .filter((h) => h.hour >= start && h.hour < start + windowHours)
      .reduce((sum, h) => sum + h.shortwaveRadiation, 0);
    if (windowEnergy > bestWindowEnergy) {
      bestWindowEnergy = windowEnergy;
      bestWindowStart = start;
    }
  }

  const bestWindowEnd = bestWindowStart + windowHours;

  // Find peak irradiance hour within best window
  const windowHourData = hourlyData.filter(
    (h) => h.hour >= bestWindowStart && h.hour < bestWindowEnd,
  );
  const peakHour = windowHourData.reduce(
    (best, h) => (h.shortwaveRadiation > best.shortwaveRadiation ? h : best),
    windowHourData[0] ?? { hour: 12, shortwaveRadiation: 0, cloudCover: 0 },
  );

  // Calculate sun azimuth at peak hour
  const peakSunAzimuth = calcSunAzimuth(lat, lon, date, peakHour.hour);

  // Best panel facing = towards the sun at peak hour
  const bestAzimuthDeg = peakSunAzimuth;
  const bestAzimuthLabel = azimuthToCompass(bestAzimuthDeg);

  // Estimate yield if following advice (panels facing sun during best window)
  // Use 0.92 (realistic MPPT + wiring) instead of 0.80 flat value
  const portableEfficiency = 0.92; // MPPT + wiring for portable setups
  const estimatedYieldWh = Math.round(
    windowHourData.reduce((sum, h) => {
      // At optimal facing, capture ~90% of available radiation
      return sum + (h.shortwaveRadiation / 1000) * totalWp * portableEfficiency * 0.9;
    }, 0),
  );

  // Estimate yield without advice (flat/south-facing all day)
  const estimatedYieldWithoutWh = Math.round(
    hourlyData.reduce((sum, h) => {
      // Flat panels capture ~60% of peak
      return sum + (h.shortwaveRadiation / 1000) * totalWp * portableEfficiency * 0.6;
    }, 0),
  );

  // Parking advice for tiltable setups
  // Best parking direction = perpendicular to sun at solar noon
  const noonAzimuth = calcSunAzimuth(lat, lon, date, 12);
  const parkingAzimuth = (noonAzimuth + 90) % 360;
  const parkingLabel = azimuthToCompass(parkingAzimuth);
  const parkingAdvice = `Park facing ${azimuthToCompass(noonAzimuth)} to maximise roof panel yield — or face ${parkingLabel} if you can tilt panels toward the sun`;

  return {
    date,
    bestStartHour: bestWindowStart,
    bestEndHour: bestWindowEnd,
    bestAzimuthDeg,
    bestAzimuthLabel,
    peakSunAzimuth,
    estimatedYieldWh,
    estimatedYieldWithoutWh,
    parkingAdvice,
  };
}

/**
 * Calculate sun azimuth at a given location, date, and hour (local time)
 * Returns degrees from North (0=N, 90=E, 180=S, 270=W)
 * Uses simplified solar geometry (accurate to ~2°)
 */
export function calcSunAzimuth(lat: number, lon: number, dateStr: string, hour: number): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, (month || 1) - 1, day || 1, 12, 0, 0));
  const dayOfYear = getDayOfYear(date);

  // Solar declination (degrees)
  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));

  // Hour angle (degrees) — solar noon = 0, morning = negative
  // Approximate equation of time correction
  const B = toRad((360 / 365) * (dayOfYear - 81));
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); // minutes

  // Align solar noon to the location's local clock time using longitude-derived timezone
  const timezoneOffsetHours = Math.round(lon / 15);
  const solarNoonHour = 12 - (lon / 15) - eot / 60 + timezoneOffsetHours;
  const hourAngle = 15 * (hour - solarNoonHour);

  const latRad = toRad(lat);
  const decRad = toRad(declination);
  const haRad = toRad(hourAngle);

  // Solar elevation
  const sinElevation = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  const elevation = toDeg(Math.asin(Math.max(-1, Math.min(1, sinElevation))));

  if (elevation < 0) {
    // Sun below horizon — return south (NH) or north (SH) as default
    return lat >= 0 ? 180 : 0;
  }

  // Solar azimuth (from North, clockwise)
  const cosAzimuth = (Math.sin(decRad) - Math.sin(latRad) * sinElevation) /
    (Math.cos(latRad) * Math.cos(toRad(elevation)));
  let azimuth = toDeg(Math.acos(Math.max(-1, Math.min(1, cosAzimuth))));

  // Adjust for afternoon (hour angle > 0 means afternoon)
  if (hourAngle > 0) azimuth = 360 - azimuth;

  return Math.round(azimuth);
}

/**
 * Calculate sun elevation at a given location, date, and hour
 */
export function calcSunElevation(lat: number, lon: number, dateStr: string, hour: number): number {
  const [year, month, day] = dateStr.split("-").map(Number);
  const date = new Date(Date.UTC(year, (month || 1) - 1, day || 1, 12, 0, 0));
  const dayOfYear = getDayOfYear(date);
  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));
  const B = toRad((360 / 365) * (dayOfYear - 81));
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);

  // Align solar noon to the location's local clock time using longitude-derived timezone
  const timezoneOffsetHours = Math.round(lon / 15);
  const solarNoonHour = 12 - (lon / 15) - eot / 60 + timezoneOffsetHours;
  const hourAngle = 15 * (hour - solarNoonHour);

  const latRad = toRad(lat);
  const decRad = toRad(declination);
  const haRad = toRad(hourAngle);
  const sinElevation = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  return Math.round(toDeg(Math.asin(Math.max(-1, Math.min(1, sinElevation)))));
}

/**
 * Convert azimuth degrees to compass label
 */
export function azimuthToCompass(deg: number): string {
  const d = ((deg % 360) + 360) % 360;
  if (d < 22.5 || d >= 337.5) return "North";
  if (d < 67.5) return "North-East";
  if (d < 112.5) return "East";
  if (d < 157.5) return "South-East";
  if (d < 202.5) return "South";
  if (d < 247.5) return "South-West";
  if (d < 292.5) return "West";
  return "North-West";
}

/**
 * Get the optimal parking direction for a vehicle with roof panels
 * to maximise solar yield for a given day
 */
export function calcOptimalParkingDirection(
  lat: number,
  lon: number,
  dateStr: string,
): { facingDeg: number; facingLabel: string; explanation: string } {
  // Optimal: panels face the sun at solar noon
  // For a vehicle, the roof panels face the direction the vehicle is parked
  // So we want the vehicle's side to face the sun (panels on roof face up, but tilt matters)
  // For flat roof panels: park so the sun is as high as possible = doesn't matter for azimuth
  // For tilted panels: park so panels face the sun's azimuth at noon
  const noonAzimuth = calcSunAzimuth(lat, lon, dateStr, 12);
  const noonElevation = calcSunElevation(lat, lon, dateStr, 12);

  // Vehicle should be parked so roof panels face the sun
  // i.e., the front/back of vehicle aligns with sun's azimuth
  const facingDeg = noonAzimuth;
  const facingLabel = azimuthToCompass(facingDeg);

  const explanation = noonElevation > 45
    ? `Sun is high today (${noonElevation}° at noon) — flat roof panels will perform well regardless of parking direction`
    : `Sun is low today (${noonElevation}° at noon) — park facing ${facingLabel} to maximise panel exposure`;

  return { facingDeg, facingLabel, explanation };
}

/**
 * Determine panel type from mount selection
 * Covers all mount IDs used in setup/data.ts across all setup types
 */
export type PanelMountType = "roof_fixed" | "roof_tilt" | "portable" | "flexible" | "ground" | "marine_moveable" | "unknown";

export function getMountType(selectedMount: string | null | undefined): PanelMountType {
  if (!selectedMount) return "unknown";
  const m = selectedMount.toLowerCase();
  // Portable / foldable / blanket
  if (m.includes("portable") || m.includes("foldable") || m.includes("blanket") || m.includes("awning")) return "portable";
  // Flexible panels (marine curved surfaces)
  if (m.includes("flexible") || m.includes("flex")) return "flexible";
  // Tilting roof rack — user can adjust angle
  if (m.includes("tilt") && !m.includes("ground")) return "roof_tilt";
  // Marine mounts on moveable platforms (bimini, stern arch) — can reposition vessel
  if (m.includes("bimini") || m.includes("stern") || m.includes("arch")) return "marine_moveable";
  // Ground-mounted (fixed or tracking)
  if (m.includes("ground")) return "ground";
  // Everything else is roof-fixed (flush-roof, canopy-flat, deck-fixed, roof-fixed, tray-rack, etc.)
  return "roof_fixed";
}

/**
 * Check if a mount type supports parking/anchoring direction advice
 * Based on mount type — NOT system type. The mount tells us directly.
 * - roof_tilt: user can tilt panels toward sun
 * - marine_moveable: user can reposition vessel/anchor
 * - portable/flexible: user deploys and orients manually
 */
export function mountSupportsDirectionAdvice(mountType: PanelMountType): boolean {
  return ["roof_tilt", "marine_moveable", "portable", "flexible"].includes(mountType);
}

/**
 * Check if a system type supports parking direction advice
 * (i.e., the vehicle can be repositioned) — used as fallback when mount is unknown
 */
export function isTiltableSystem(systemType: string): boolean {
  return ["marine", "rv", "van", "ute"].includes(systemType);
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function toRad(deg: number): number { return (deg * Math.PI) / 180; }
function toDeg(rad: number): number { return (rad * 180) / Math.PI; }

function getDayOfYear(date: Date): number {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const diff = date.getTime() - start.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24)) + 1;
}

/**
 * Compute a tilt correction factor (GTI/GHI ratio)
 */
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

/**
 * Get the worst-case PSH within the user's selected seasons.
 */
export function getWorstMonthInSeasons(
  profile: SolarProfile,
  selectedSeasons: string[],
): { psh: number; monthName: string; month: number; season: string } | null {
  if (selectedSeasons.length === 0 || profile.monthly.length === 0) return null;

  const seasonMonths = profile.isNorthernHemisphere ? SEASON_MONTHS_NH : SEASON_MONTHS_SH;

  let worst: { psh: number; monthName: string; month: number; season: string } | null = null;

  for (const season of selectedSeasons) {
    const months = seasonMonths[season] ?? [];
    for (const m of months) {
      const monthData = profile.monthly.find((md) => md.month === m);
      if (!monthData) continue;
      if (worst === null || monthData.psh < worst.psh) {
        worst = {
          psh: monthData.psh,
          monthName: monthData.monthName,
          month: m,
          season,
        };
      }
    }
  }

  return worst;
}

export function getSeasonMonthRange(season: string, isNH: boolean): string {
  const map = isNH ? SEASON_MONTHS_NH : SEASON_MONTHS_SH;
  const months = map[season] ?? [];
  return months.map((m) => MONTH_NAMES[m - 1]).join("–");
}

export function getSeasonMonths(season: string, isNH: boolean): number[] {
  const map = isNH ? SEASON_MONTHS_NH : SEASON_MONTHS_SH;
  return map[season] ?? [];
}

/**
 * Get the human-readable date range label for the current ERA5 fetch.
 * Used for display in the UI.
 */
export function getSolarProfileDateRange(): string {
  return getRecent5YearRange().label;
}