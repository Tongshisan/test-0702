/**
 * parasiticDraw.ts — System overhead estimation
 *
 * Estimates daily parasitic/system overhead draw (Wh/day) from hardware.
 * These are real but invisible loads: inverter idle, MPPT self-consumption,
 * BMS circuitry, monitoring devices, etc.
 *
 * Used by the Overview dashboard to show total consumption, not just
 * configured loads, so autonomy calculations reflect reality.
 */

import type { OffGridSystem } from "@/lib/systemData";
import type { AtomicInventory } from "@/lib/atomicComponents";

export interface ParasiticBreakdown {
  inverterIdleWh: number;
  mpptSelfConsumptionWh: number;
  bmsCircuitryWh: number;
  monitoringWh: number;
  totalWh: number;
  details: string[];
}

/** Detect if system has an inverter (atomic or legacy) */
function hasInverter(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.inverters?.length) return true;
  return !!system.existingComponents?.inverter;
}

/** Detect if system has a charge controller (MPPT or PWM) */
function hasChargeController(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.chargeControllers?.length) return true;
  return !!system.existingComponents?.mppt;
}

/** Detect if system has a battery */
function hasBattery(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.batteries?.length) return true;
  return !!system.existingComponents?.battery;
}

/** Get battery chemistry */
function getBatteryChemistry(system: OffGridSystem): string | null {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.batteries?.length) {
    return (ai.batteries[0].chemistry ?? null) as string | null;
  }
  const bat = system.existingComponents?.battery as Record<string, unknown> | null;
  return (bat?.chemistry as string) ?? null;
}

/** Detect monitoring devices */
function hasMonitoring(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  return (ai?.monitoringDevices?.length ?? 0) > 0;
}

/**
 * Compute daily parasitic/system overhead draw in Wh.
 *
 * These are continuous background draws that consume power 24/7:
 * - Inverter idle: ~20W (varies 12-35W depending on size)
 * - MPPT self-consumption: ~3W
 * - BMS circuitry: ~2W (LiFePO4/Lithium only; lead-acid has no BMS)
 * - Monitoring devices: ~1.5W (shunts, displays, Bluetooth modules)
 *
 * @param inverterOff — when true, inverter idle draw is zeroed (standby mode with inverter off)
 */
export function computeParasiticDraw(system: OffGridSystem, inverterOff?: boolean): ParasiticBreakdown {
  const hasInv = hasInverter(system);
  const hasMppt = hasChargeController(system);
  const hasBat = hasBattery(system);
  const chemistry = getBatteryChemistry(system);
  const hasMon = hasMonitoring(system);

  // Inverter idle: ~20W continuous for a typical 1000-3000W inverter
  // When inverterOff is true (standby mode), zero it out
  const inverterIdleW = (hasInv && !inverterOff) ? 20 : 0;
  const inverterIdleWh = Math.round(inverterIdleW * 24);

  // MPPT self-consumption: charge controller electronics ~3W
  const mpptSelfConsumptionW = hasMppt ? 3 : 0;
  const mpptSelfConsumptionWh = Math.round(mpptSelfConsumptionW * 24);

  // BMS circuitry: LiFePO4/Lithium BMS draws ~2W, lead-acid has none
  const hasBms = hasBat && (
    !chemistry ||
    chemistry.toLowerCase().includes("lifepo4") ||
    chemistry.toLowerCase().includes("lithium")
  );
  const bmsCircuitryW = hasBms ? 2 : 0;
  const bmsCircuitryWh = Math.round(bmsCircuitryW * 24);

  // Monitoring: shunt, display, Bluetooth modules ~1.5W
  const monitoringW = hasMon ? 1.5 : 0;
  const monitoringWh = Math.round(monitoringW * 24);

  const totalWh = inverterIdleWh + mpptSelfConsumptionWh + bmsCircuitryWh + monitoringWh;

  const details: string[] = [];
  if (inverterIdleWh > 0) details.push(`Inverter: ${inverterIdleW}W × 24h = ${inverterIdleWh}Wh`);
  if (mpptSelfConsumptionWh > 0) details.push(`MPPT: ${mpptSelfConsumptionW}W × 24h = ${mpptSelfConsumptionWh}Wh`);
  if (bmsCircuitryWh > 0) details.push(`BMS: ${bmsCircuitryW}W × 24h = ${bmsCircuitryWh}Wh`);
  if (monitoringWh > 0) details.push(`Monitoring: ${monitoringWh}Wh`);

  return {
    inverterIdleWh,
    mpptSelfConsumptionWh,
    bmsCircuitryWh,
    monitoringWh,
    totalWh,
    details,
  };
}

/**
 * Quick estimate: just the total parasitic Wh/day from system metadata.
 * Used when full OffGridSystem isn't available.
 */
export function estimateParasiticTotal(hasInverter: boolean, hasMppt: boolean, isLithium: boolean): number {
  let total = 0;
  if (hasInverter) total += 20 * 24;   // 480Wh
  if (hasMppt) total += 3 * 24;         // 72Wh
  if (isLithium) total += 2 * 24;       // 48Wh
  return total;                          // Typical: 600Wh
}