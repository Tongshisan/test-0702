/**
 * standbyDefaults.ts — Smart default generator for standby mode.
 *
 * When a user activates standby with no overrides configured yet,
 * this generates sensible defaults:
 *   - 24/7 year-round loads (fridge, router, NAS, BMS etc.) → ON at full wattage
 *   - AC loads with standbyWatts > 0 (TV, microwave, coffee machine, etc.) → ON at standby draw
 *   - Seasonal loads without standby → OFF
 *   - Inverter → OFF by default (saves ~480Wh/day)
 */

import type { SeasonalLoadResolvable } from "@/lib/loadEngine";

export interface StandbyDefaults {
  overrides: Record<string, { enabled: boolean; hoursPerDay?: number }>;
  inverterOff: boolean;
}

/** Extended interface — includes standbyWatts for AC phantom draw loads */
interface StandbyResolvable extends SeasonalLoadResolvable {
  type?: string;
  standbyWatts?: number;
}

/**
 * Generate standby defaults from a list of loads.
 * Always-on section: 24/7 year-round loads default ON at full hours.
 * Standby draw section: AC loads with standbyWatts > 0 default ON at standby consumption.
 * Everything else: OFF.
 * Inverter defaults to OFF for maximum power savings.
 */
export function generateStandbyDefaults(
  loads: StandbyResolvable[],
): StandbyDefaults {
  const overrides: Record<string, { enabled: boolean; hoursPerDay?: number }> = {};

  for (const load of loads) {
    const loadClass = load.loadClass ?? "year-round";
    const isAlwaysOn = loadClass === "year-round" && load.hoursPerDay >= 24;
    const hasStandbyDraw = load.type === "ac" && (load.standbyWatts ?? 0) > 0;

    if (isAlwaysOn) {
      // 24/7 year-round: ON at full hours
      overrides[load.id] = { enabled: true, hoursPerDay: load.hoursPerDay };
    } else if (hasStandbyDraw) {
      // AC phantom draw: ON at 24h (standby draw is continuous)
      overrides[load.id] = { enabled: true, hoursPerDay: 24 };
    } else {
      // Everything else: OFF
      overrides[load.id] = { enabled: false };
    }
  }

  return { overrides, inverterOff: true };
}