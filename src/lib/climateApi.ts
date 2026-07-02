/**
 * Open-Meteo Climate / Historical Weather API
 * Fetches long-term monthly temperature averages (ERA5) for any lat/lon.
 * No API key required. Used for panel temperature derating.
 */

export interface MonthlyTemp {
  month: number;
  monthName: string;
  maxC: number;
  minC: number;
  meanC: number; // average of daily max + min
}

export interface ClimateProfile {
  monthly: MonthlyTemp[];
  annualMeanC: number;
  lat: number;
  lon: number;
  elevation: number;
  fetchedAt: number;
}

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const cache = new Map<string, ClimateProfile>();

function cacheKey(lat: number, lon: number): string {
  const rLat = Math.round(lat * 2) / 2;
  const rLon = Math.round(lon * 2) / 2;
  return `climate-${rLat},${rLon}`;
}

/**
 * Fetch monthly average temperature from Open-Meteo Climate API (ERA5)
 * Returns average daily max/min per month.
 */
export async function fetchClimateProfile(
  lat: number,
  lon: number,
): Promise<ClimateProfile> {
  const key = cacheKey(lat, lon);
  const cached = cache.get(key);
  if (cached && Date.now() - cached.fetchedAt < 3600_000) return cached;

  const url = new URL("https://archive-api.open-meteo.com/v1/archive");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set("start_date", "2000-01-01");
  url.searchParams.set("end_date", "2020-12-31");
  url.searchParams.set("models", "era5_seamless");
  url.searchParams.set("daily", "temperature_2m_max,temperature_2m_min");
  url.searchParams.set("timezone", "auto");

  const response = await fetch(url.toString());
  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`Open-Meteo climate API error: ${response.status} — ${text}`);
  }
  const data = await response.json();

  const times: string[] = data.daily?.time ?? [];
  const maxTemps: number[] = data.daily?.temperature_2m_max ?? [];
  const minTemps: number[] = data.daily?.temperature_2m_min ?? [];
  const elevation = data.elevation ?? 0;

  const monthMaxSums: number[] = new Array(12).fill(0);
  const monthMinSums: number[] = new Array(12).fill(0);
  const monthCounts: number[] = new Array(12).fill(0);

  times.forEach((dateStr, i) => {
    const maxT = maxTemps[i];
    const minT = minTemps[i];
    if (maxT == null || minT == null || isNaN(maxT) || isNaN(minT)) return;
    const month = new Date(dateStr).getMonth();
    monthMaxSums[month] += maxT;
    monthMinSums[month] += minT;
    monthCounts[month]++;
  });

  const monthly: MonthlyTemp[] = monthMaxSums.map((maxSum, i) => {
    const count = monthCounts[i];
    const avgMax = count > 0 ? maxSum / count : 0;
    const avgMin = count > 0 ? monthMinSums[i] / count : 0;
    return {
      month: i + 1,
      monthName: MONTH_NAMES[i],
      maxC: Math.round(avgMax * 10) / 10,
      minC: Math.round(avgMin * 10) / 10,
      meanC: Math.round(((avgMax + avgMin) / 2) * 10) / 10,
    };
  });

  const annualMeanC = Math.round(
    (monthly.reduce((s, m) => s + m.meanC, 0) / 12) * 10
  ) / 10;

  const profile: ClimateProfile = {
    monthly,
    annualMeanC,
    lat,
    lon,
    elevation,
    fetchedAt: Date.now(),
  };

  cache.set(key, profile);
  return profile;
}

// ── Season helpers ────────────────────────────────────────────────────────────

const SEASON_MONTHS_NH: Record<string, number[]> = {
  summer: [6, 7, 8],
  autumn: [9, 10, 11],
  winter: [12, 1, 2],
  spring: [3, 4, 5],
};

const SEASON_MONTHS_SH: Record<string, number[]> = {
  summer: [12, 1, 2],
  autumn: [3, 4, 5],
  winter: [6, 7, 8],
  spring: [9, 10, 11],
};

/**
 * Get the hottest month mean temp within selected seasons
 * Used for worst-case panel temperature derating.
 */
export function getHottestMonthInSeasons(
  profile: ClimateProfile,
  selectedSeasons: string[],
): { meanC: number; maxC: number; monthName: string; month: number } | null {
  if (selectedSeasons.length === 0 || profile.monthly.length === 0) return null;

  const seasonMonths = profile.lat >= 0 ? SEASON_MONTHS_NH : SEASON_MONTHS_SH;
  let hottest: { meanC: number; maxC: number; monthName: string; month: number } | null = null;

  for (const season of selectedSeasons) {
    const months = seasonMonths[season] ?? [];
    for (const m of months) {
      const monthData = profile.monthly.find((md) => md.month === m);
      if (!monthData) continue;
      if (hottest === null || monthData.meanC > hottest.meanC) {
        hottest = {
          meanC: monthData.meanC,
          maxC: monthData.maxC,
          monthName: monthData.monthName,
          month: m,
        };
      }
    }
  }

  return hottest;
}

/**
 * Get monthly temp for a given month (1-12)
 */
export function getMonthlyTemp(profile: ClimateProfile, month: number): MonthlyTemp | null {
  return profile.monthly.find((m) => m.month === month) ?? null;
}

/**
 * Get average temp across selected seasons
 */
export function getSeasonMeanTemp(profile: ClimateProfile, season: string): number | null {
  const seasonMonths = profile.lat >= 0 ? SEASON_MONTHS_NH : SEASON_MONTHS_SH;
  const months = seasonMonths[season] ?? [];
  let sum = 0;
  let count = 0;
  for (const m of months) {
    const data = profile.monthly.find((md) => md.month === m);
    if (data) { sum += data.meanC; count++; }
  }
  return count > 0 ? Math.round((sum / count) * 10) / 10 : null;
}