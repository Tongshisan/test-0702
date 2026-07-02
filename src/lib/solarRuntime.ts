/**
 * solarRuntime.ts — NOW DELEGATES TO solarEngine.ts
 *
 * Utility functions for extracting system data from OffGridSystem/AtomicInventory
 * remain here. Calculation functions now delegate to solarEngine.ts.
 *
 * @deprecated Import calculation functions directly from @/lib/solarEngine
 */

import type { OffGridSystem } from "@/lib/systemData";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { getControllerCapabilities } from "@/lib/atomicComponents";
import { calculateSimplifiedDailyYield as engineCalculateSimplifiedDailyYield } from "@/lib/solarEngine";

// Re-export constants from solarEngine
export { SYSTEM_EFFICIENCY_DEFAULTS } from "@/lib/solarEngine";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface SystemEfficiencyFactors {
  mpptEfficiency: number;
  wiringEfficiency: number;
  mismatchFactor: number;
  degradationFactor: number;
  soilingFactor: number;
  combined: number;
  notes: string[];
}

export interface SimplifiedDailyYield {
  yieldWh: number;
  systemEfficiency: number;
  psh: number;
  totalPanelW: number;
  cloudFactor: number;
  tempDerateFactor: number;
}

// ── System data extraction utilities (stay here — depend on system types) ──

export function getSystemPanelWatts(system: OffGridSystem | null): number {
  if (!system) return 0;
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  if (ai?.solarArrays?.length) {
    return ai.solarArrays.filter((a) => a.isActive !== false).reduce((sum, a) => sum + a.wattsPerPanel * a.qty, 0);
  }
  const panels = system.existingComponents?.panels;
  return panels ? panels.watts * panels.qty : 0;
}

export function getSystemBatteryUsableWh(system: OffGridSystem | null): number {
  if (!system) return 0;
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  if (ai?.batteries?.length) {
    return ai.batteries.reduce((sum, b) => {
      const dod = b.chemistry === "lifepo4" ? 0.90 : 0.50;
      return sum + b.nominalAh * b.nominalVoltage * (b.parallelCount ?? 1) * dod;
    }, 0);
  }
  const bat = system.existingComponents?.battery;
  if (!bat) return 0;
  const dod = bat.chemistry === "lifepo4" ? 0.90 : 0.50;
  return bat.ah * bat.qty * system.voltage * dod;
}

/**
 * V2 LoadInstance shape — minimal subset needed for daily Wh calc.
 * Full type lives in loadPlannerV2/types.ts but we keep this here to avoid
 * circular imports when solarRuntime is imported by tripViability.
 */
interface V2LoadInstance {
  enabled: boolean;
  watts: number;
  hoursPerDay: number;
  dutyCycle: number;
  qty: number;
  isAc: boolean;
}

/** Compute total daily Wh from a V2 load list (from LoadPlannerRig / wizard). */
export function getDailyWhFromV2Loads(loads: V2LoadInstance[]): number {
  const AC_OVERHEAD = 1.10;
  return loads
    .filter((l) => l.enabled)
    .reduce((sum, l) => {
      const overhead = l.isAc ? AC_OVERHEAD : 1;
      return sum + l.watts * l.hoursPerDay * l.dutyCycle * l.qty * overhead;
    }, 0);
}

export function getSystemDailyLoadWh(
  system: OffGridSystem | null,
  systemId: string | null,
  loadProfiles?: Array<{ setupId: string; dcLoads: Array<{ enabled: boolean; watts: number; loadCycle: number | null; hoursPerDay: number; qty: number }>; acLoads: Array<{ enabled: boolean; watts: number; loadCycle: number | null; hoursPerDay: number; qty: number }> }>,
  /** V2 LoadInstance array from LoadPlannerRig — takes priority if provided */
  v2Loads?: V2LoadInstance[],
): number {
  // V2 loads take highest priority — they are the most accurate source
  if (v2Loads && v2Loads.length > 0) {
    const wh = getDailyWhFromV2Loads(v2Loads);
    if (wh > 0) return Math.round(wh);
  }

  if (!system) return 800;
  if (loadProfiles && systemId) {
    const active = loadProfiles.find((p) => p.setupId === systemId) ?? loadProfiles[0];
    if (active) {
      const dc = active.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0);
      const ac = active.acLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0);
      const total = dc + ac;
      if (total > 0) return Math.round(total);
    }
  }
  const usableWh = getSystemBatteryUsableWh(system);
  return usableWh > 0 ? Math.round(usableWh * 0.30) : 800;
}

export function getAlternatorChargeWhPerHour(system: OffGridSystem | null): number {
  if (!system?.alternator?.hasAlternator) return 0;
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  if (ai?.chargeControllers?.length) {
    const dcdc = ai.chargeControllers.find((c) => {
      const caps = getControllerCapabilities(c.controllerType);
      return caps.hasDcdc || c.sourceAlternator === true;
    });
    if (dcdc) {
      return Math.round(dcdc.maxChargeA * (system.voltage ?? 12) * 0.88);
    }
  }
  const dcdc = system.existingComponents?.dcdc;
  if (!dcdc) return 0;
  return Math.round(dcdc.outputA * (system.voltage ?? 12) * 0.88);
}

export function getSystemChargeEfficiency(system: OffGridSystem | null): number {
  if (!system) return 0.85;
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  if (ai?.batteries?.length) {
    const chem = ai.batteries[0].chemistry?.toLowerCase() ?? "lifepo4";
    return CHARGE_EFF[chem] ?? 0.85;
  }
  const bat = system.existingComponents?.battery;
  if (bat?.chemistry) return CHARGE_EFF[bat.chemistry.toLowerCase()] ?? 0.85;
  return 0.85;
}

const CHARGE_EFF: Record<string, number> = { lifepo4: 0.99, agm: 0.85, gel: 0.88, "lead-acid": 0.80, flooded: 0.80, lithium: 0.99 };

export function getSystemInverterEfficiency(system: OffGridSystem | null): number | null {
  if (!system) return null;
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  if (ai?.inverters?.length && ai.inverters[0].continuousW > 0) return 0.916;
  const inv = system.existingComponents?.inverter;
  if (inv?.watts && inv.watts > 0) return 0.916;
  return null;
}

export function getSystemBatteryChemistry(system: OffGridSystem | null): string {
  if (!system) return "lifepo4";
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  if (ai?.batteries?.length) return ai.batteries[0].chemistry?.toLowerCase() ?? "lifepo4";
  const bat = system.existingComponents?.battery;
  return bat?.chemistry?.toLowerCase() ?? "lifepo4";
}

export function getSystemBatteryCapacityAh(system: OffGridSystem | null): number {
  if (!system) return 0;
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  if (ai?.batteries?.length) return ai.batteries.reduce((sum, b) => sum + b.nominalAh * (b.parallelCount ?? 1), 0);
  const bat = system.existingComponents?.battery;
  return bat ? bat.ah * bat.qty : 0;
}

export function getSystemHasSelfHeating(system: OffGridSystem | null): boolean {
  if (!system) return false;
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
  if (ai?.batteries?.length) {
    const b = ai.batteries[0];
    const modelStr = ((b.model ?? "") + (b.brand ?? "")).toLowerCase();
    return modelStr.includes("heat") || modelStr.includes("low temp") || modelStr.includes("self-heat");
  }
  return false;
}

// ── Delegated to solarEngine ─────────────────────────────────────────────────

export function getEffectiveSystemEfficiency(system: OffGridSystem | null): SystemEfficiencyFactors {
  // Pull actual MPPT efficiency from system controllers if available
  let mpptEff = 0.97;
  let wiringEff = 0.98;
  const mismatchF = 0.98;
  const degF = 0.995;
  const soilF = 0.96;

  if (system) {
    const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | undefined;
    if (ai?.chargeControllers?.length) {
      const active = ai.chargeControllers.filter((c) => c.isActive !== false);
      if (active.length > 0) {
        // Controllers from DB may have trackingEfficiency; use average if available
        const tracked = active.filter((c) => (c as unknown as { trackingEfficiency?: number }).trackingEfficiency != null);
        if (tracked.length > 0) {
          mpptEff = tracked.reduce((s, c) => s + ((c as unknown as { trackingEfficiency: number }).trackingEfficiency), 0) / tracked.length;
        }
      }
    }
  }

  return {
    mpptEfficiency: mpptEff,
    wiringEfficiency: wiringEff,
    mismatchFactor: mismatchF,
    degradationFactor: degF,
    soilingFactor: soilF,
    combined: mpptEff * wiringEff * mismatchF * degF * soilF,
    notes: ["Computed from system component data where available"],
  };
}

export const calculateSimplifiedDailyYield = engineCalculateSimplifiedDailyYield;