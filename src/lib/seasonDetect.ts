/**
 * Season auto-detection based on date + hemisphere
 * Returns the current season for a given latitude
 */

export type SeasonKey = "summer" | "autumn" | "winter" | "spring";

const SEASON_NAMES: Record<SeasonKey, string> = {
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
  spring: "Spring",
};

/**
 * Get current season for a given latitude
 * Northern hemisphere: Dec-Feb = winter, Mar-May = spring, Jun-Aug = summer, Sep-Nov = autumn
 * Southern hemisphere: reversed
 */
export function getCurrentSeason(lat: number): SeasonKey {
  const month = new Date().getMonth(); // 0-11
  const isNorthern = lat >= 0;

  if (isNorthern) {
    if (month <= 1 || month === 11) return "winter";
    if (month >= 2 && month <= 4) return "spring";
    if (month >= 5 && month <= 7) return "summer";
    return "autumn";
  }

  // Southern hemisphere — reversed
  if (month <= 1 || month === 11) return "summer";
  if (month >= 2 && month <= 4) return "autumn";
  if (month >= 5 && month <= 7) return "winter";
  return "spring";
}

/**
 * Hemisphere-aware current season — defaults to Northern when lat is unknown
 * Used when the user's selected region is known but their local device location is irrelevant.
 */
export function getCurrentSeasonForHemisphere(latitude: number | null): SeasonKey {
  const month = new Date().getMonth(); // 0-11

  // Northern hemisphere (default when lat unknown)
  if (latitude == null || latitude >= 0) {
    if (month <= 1 || month === 11) return "winter";
    if (month >= 2 && month <= 4) return "spring";
    if (month >= 5 && month <= 7) return "summer";
    return "autumn";
  }

  // Southern hemisphere
  if (month <= 1 || month === 11) return "summer";
  if (month >= 2 && month <= 4) return "autumn";
  if (month >= 5 && month <= 7) return "winter";
  return "spring";
}

export function getSeasonName(season: SeasonKey): string {
  return SEASON_NAMES[season];
}

/**
 * Get a weather-aware tagline for a build based on season and location
 */
export function getWeatherMirrorTagline(
  baseTagline: string,
  season: SeasonKey,
  locationName: string,
  avgSunHours: number,
): string {
  const isLowSun = avgSunHours < 3.5;
  const isHighSun = avgSunHours > 5.0;

  if (season === "winter" && isLowSun) {
    return `${baseTagline} — built for grey ${locationName.split(",")[0]} winters`;
  }
  if (season === "summer" && isHighSun) {
    return `${baseTagline} — soaking up the ${locationName.split(",")[0]} summer sun`;
  }
  if (season === "autumn") {
    return `${baseTagline} — perfect for crisp autumn getaways`;
  }
  if (season === "spring") {
    return `${baseTagline} — ready for spring adventures`;
  }
  return baseTagline;
}