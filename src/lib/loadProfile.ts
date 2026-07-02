/**
 * loadProfile.ts — Unified Load Profile
 *
 * Single canonical load profile per rig.
 * Reads from saved Loads page profiles, falls back to smart estimate.
 *
 * BUG FIX: Inverter idle is NO LONGER double-counted here.
 * The "Inverter Standby" load preset is the canonical source of inverter idle.
 * solarEngine.ts handles inverter idle in the consumption path based on
 * the RigSnapshot's inverterOnHoursPerDay and inverter idleDrawW.
 */

import type { OffGridSystem } from "@/lib/systemData";

export interface HourlyLoad {
  hour: number;     // 0–23
  loadW: number;    // total load in watts this hour
}

export interface RigLoadProfile {
  dailyLoadWh: number;
  hourlyLoadW: number[];       // 24 values, one per hour
  peakLoadW: number;
  inverterIdleWh: number;      // parasitic draw from inverter idle (set by caller)
  source: "saved_profile" | "appliance_estimate" | "fallback";
  profileName: string | null;
}

const FALLBACK_DAILY_WH = 800;

/**
 * Get the canonical load profile for a rig.
 *
 * Priority:
 * 1. Active saved load profile from Loads page
 * 2. Smart estimate from atomic inventory appliances
 * 3. Conservative fallback (30% of usable battery Wh)
 *
 * NOTE: inverterIdleWh is set to 0 here — the solarEngine consumption path
 * handles inverter idle from the canonical "Inverter Standby" load preset.
 */
export async function getRigLoadProfile(
  system: OffGridSystem,
  systemId: string,
): Promise<RigLoadProfile> {
  // Try to load saved profiles
  try {
    const { loadAllLoadProfiles } = await import("@/pages/rig-hub/loads/data");
    const profiles = loadAllLoadProfiles();
    const active = profiles.find((p) => p.setupId === systemId) ?? profiles[0] ?? null;

    if (active) {
      const dcWh = active.dcLoads
        .filter((l) => l.enabled)
        .reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0);
      const acWh = active.acLoads
        .filter((l) => l.enabled)
        .reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0);
      const dailyWh = Math.round(dcWh + acWh);

      if (dailyWh > 0) {
        const hourly = buildHourlyFromLoads(active.dcLoads.concat(active.acLoads).filter((l) => l.enabled));

        return {
          dailyLoadWh: dailyWh,
          hourlyLoadW: hourly,
          peakLoadW: Math.max(...hourly),
          inverterIdleWh: 0,
          source: "saved_profile",
          profileName: active.name ?? null,
        };
      }
    }
  } catch { /* fall through */ }

  // Fallback: estimate from battery usable capacity
  const usableWh = getBatteryUsableWh(system);
  const estimate = usableWh > 0 ? Math.round(usableWh * 0.30) : FALLBACK_DAILY_WH;
  const flat = buildFlatHourlyLoad(estimate);

  return {
    dailyLoadWh: estimate,
    hourlyLoadW: flat,
    peakLoadW: estimate / 12,
    inverterIdleWh: 0,
    source: "fallback",
    profileName: null,
  };
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function getBatteryUsableWh(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as Record<string, unknown> | undefined;
  if (ai?.batteries && Array.isArray(ai.batteries) && ai.batteries.length > 0) {
    return (ai.batteries as Array<{ nominalAh: number; nominalVoltage: number; chemistry: string; parallelCount?: number }>).reduce((sum, b) => {
      const dod = b.chemistry === "lifepo4" ? 0.9 : 0.5;
      return sum + b.nominalAh * b.nominalVoltage * (b.parallelCount ?? 1) * dod;
    }, 0);
  }
  const bat = system.existingComponents?.battery;
  if (!bat) return 0;
  const dod = bat.chemistry === "lifepo4" ? 0.9 : 0.5;
  return bat.ah * bat.qty * system.voltage * dod;
}

function buildHourlyFromLoads(loads: Array<{ watts: number; hoursPerDay: number; qty: number; loadCycle: number | null }>): number[] {
  const hourly = new Array(24).fill(0);
  for (const load of loads) {
    const wPerHour = (load.loadCycle != null ? load.watts * load.loadCycle : load.watts) * load.qty;
    const hours = Math.min(Math.round(load.hoursPerDay), 16);
    for (let i = 0; i < hours; i++) {
      const h = (7 + i) % 24;
      hourly[h] += wPerHour;
    }
  }
  return hourly;
}

function buildFlatHourlyLoad(dailyWh: number): number[] {
  const wPerHour = dailyWh / 16;
  return Array.from({ length: 24 }, (_, h) => (h >= 7 && h < 23 ? wPerHour : 0));
}