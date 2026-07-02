/**
 * loadEngine.ts — Unified seasonal load resolution engine.
 *
 * SINGLE SOURCE OF TRUTH for resolving how many hours-per-day a load runs
 * in a given season. Both the Rig Dashboard and the New Rig Wizard use
 * the same precedence chain:
 *
 *   1. Seasonal override (saved in load_profiles.seasonal_overrides)
 *   2. Base hoursPerDay (load's own setting)
 *
 * May 2026: Removed steps 3 (seasonal hint) and 4 (seasonal defaults).
 * Loads are now either "year-round" (constant hours everywhere) or
 * "seasonal" (active only in their assigned seasons, zero otherwise).
 * No hidden ratios. No guessing. Just explicit user intent.
 */

import { type SeasonLocal } from "@/lib/seasonalDefaults";

// ── Minimal interface that all load-like objects must satisfy ──────────────

export interface SeasonalLoadResolvable {
  id: string;
  presetId?: string;
  label?: string;
  hoursPerDay: number;
  enabled?: boolean;
  loadClass?: "year-round" | "seasonal";
  activeSeasons?: string[];
  type?: string;
  standbyWatts?: number;
}

export interface SeasonalOverrideValue {
  enabled?: boolean;
  hoursPerDay?: number;
}

export type SeasonalOverridesMap = Record<string, SeasonalOverrideValue>;

// ── Core resolution function ──────────────────────────────────────────────

/**
 * Resolve effective hours-per-day for a load in a given season.
 *
 * Precedence:
 *  1. Serial override key `loadId-season` — if enabled=false → 0h.
 *     If hoursPerDay is set → use that.
 *  2. `load.hoursPerDay` — the load's base setting.
 */
export function resolveLoadHoursForSeason(
  load: SeasonalLoadResolvable,
  season: SeasonLocal,
  overrides: SeasonalOverridesMap,
): number {
  // Default to year-round for backward compatibility with old data
  const loadClass = load.loadClass ?? "year-round";

  // Year-round loads: always return base hours, ignore all seasonal overrides
  if (loadClass === "year-round") {
    return load.hoursPerDay;
  }

  // Seasonal loads: if not active in this season, return 0
  if (loadClass === "seasonal" && load.activeSeasons && !load.activeSeasons.includes(season)) {
    return 0;
  }

  // Check explicit seasonal override (user-configured, always wins for seasonal)
  const key = `${load.id}-${season}`;
  const ov = overrides[key];
  if (ov) {
    if (ov.enabled === false) return 0;
    if (ov.hoursPerDay !== undefined) return ov.hoursPerDay;
  }

  // Base hours — the load's own setting
  return load.hoursPerDay;
}

/**
 * Resolve effective hours-per-day for a load in standby mode.
 *
 * Standby is seasonless — it's a separate operating profile for when
 * the rig is parked unattended. Smart defaults: only 24h year-round loads
 * stay ON at normal hours; everything else (seasonal, non-24h year-round) defaults OFF.
 *
 * Precedence:
 *  1. Standby override — if enabled=false → 0h.
 *     If hoursPerDay is set → use that.
 *  2. Smart default: 24h year-round → base hours; everything else → 0.
 */
export function resolveStandbyLoadHours(
  load: SeasonalLoadResolvable,
  overrides: Record<string, { enabled: boolean; hoursPerDay?: number }>,
): number {
  const key = `${load.id}`;
  const ov = overrides?.[key];
  if (ov) {
    if (ov.enabled === false) return 0;
    if (ov.hoursPerDay !== undefined) return ov.hoursPerDay;
  }
  // Smart default: only 24h year-round loads stay ON; seasonal and non-24h year-round default OFF
  const loadClass = load.loadClass ?? "year-round";
  if (loadClass === "seasonal") return 0;
  if (load.hoursPerDay < 24) return 0;
  return load.hoursPerDay;
}