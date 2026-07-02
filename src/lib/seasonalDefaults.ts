/**
 * seasonalDefaults.ts — Season type shared across the app.
 *
 * Previously contained SEASONAL_HINTS, matchSeasonalHint(), and
 * computeDefaultSeasonalOverrides() — all removed May 2026 in favour of
 * a simple loadClass ("year-round" | "seasonal") model where the user
 * or wizard explicitly tags each load instead of guessing usage patterns.
 */

export type SeasonLocal = "spring" | "summer" | "autumn" | "winter";