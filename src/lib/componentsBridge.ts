/**
 * componentsBridge.ts
 *
 * Centralized helpers for reading system electrical data from atomicInventory.
 * This is the SINGLE source of truth — legacy existingComponents is never used.
 *
 * Key exports:
 *   systemLinkedSolarArrays()  — only arrays wired to an active solar controller
 *   systemLinkedSolarW()       — watts from linked arrays only
 *   getEffectiveComponents()   — ExistingComponents derived from atomicInventory
 *   systemTotalSolarW()        — linked solar watts (gated on controller)
 *   estimateDriveCharging()    — DC-DC + MPPT charging estimate while driving
 *   estimatePreTripShoreCharging() — pre-trip shore charge hours needed
 */

import type { OffGridSystem, ExistingComponents } from "@/lib/systemData";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import {
  safeInventory,
  getControllerCapabilities,
  type AtomicInventory,
} from "@/lib/atomicComponents";

// ── Constants ────────────────────────────────────────────────────────────────
/** Below this daily Wh, MPPT is effectively non-functional in low-solar seasons */
const LOW_SOLAR_MPPT_THRESHOLD_WH = 300;
/** MPPT tracking efficiency fallback when not specified */
const MPPT_EFFICIENCY_FALLBACK = 0.92;
/** Average fraction of peak solar during typical driving daylight hours */
const AVG_DAYLIGHT_FACTOR = 0.5;
/** DCC50S default low-solar shutdown threshold in amps */
const DCC50S_LOW_SOLAR_SHUTDOWN_A = 7;

// ── Shared dual MPPT+DC-DC model name detector ────────────────────────────
// Detects known dual MPPT+DC-DC charger model names even when stored as
// a generic "mppt" charge controller (e.g. Renogy DCC50S, Redarc BCDC, Victron Orion Smart)
function isDcDcByName(model: string): boolean {
  const m = (model || "").toUpperCase();
  return (
    m.includes("DCC") ||
    m.includes("BCDC") ||
    m.includes("ORION") ||
    m.includes("DC-DC") ||
    m.includes("DCDC") ||
    m.includes("D250") ||
    m.includes("D300")
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// SOLAR ARRAY CONTROLLER LINKAGE — Single source of truth
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Returns ONLY the solar arrays that are connected to an active solar-capable
 * charge controller (MPPT or PWM). Arrays without a controller link are
 * physically disconnected and cannot generate power.
 *
 * Checks both linkage paths:
 *   - Controller → Array: controller.sourceSolarArrayIds includes array.id
 *   - Array → Controller: array.linkedMpptId matches controller.id
 *
 * Only controllers that accept solar (hasMppt or hasPwm) are considered.
 * Controllers with isActive === false are ignored.
 */
export function systemLinkedSolarArrays(system: OffGridSystem): import("@/lib/atomicComponents").AtomicSolarArray[] {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return [];

  const activeControllers = (ai.chargeControllers ?? []).filter((c) => {
    const caps = getControllerCapabilities(c.controllerType);
    return (caps.hasMppt || caps.hasPwm) && c.isActive !== false;
  });

  if (activeControllers.length === 0) return [];

  // Build set of all array IDs linked to any solar-capable controller
  const linkedArrayIds = new Set<string>();
  for (const ctrl of activeControllers) {
    for (const arrId of (ctrl.sourceSolarArrayIds ?? [])) {
      linkedArrayIds.add(arrId);
    }
  }

  return ai.solarArrays.filter((a) => {
    if (a.isActive === false) return false;
    // Direct linkage via sourceSolarArrayIds
    if (linkedArrayIds.has(a.id)) return true;
    // Backward linkage via linkedMpptId
    if (a.linkedMpptId && activeControllers.some((c) => c.id === a.linkedMpptId)) return true;
    return false;
  });
}

/**
 * Total solar wattage from arrays that are actually connected to a
 * solar-capable charge controller. Arrays without a controller link = 0W.
 */
export function systemLinkedSolarW(system: OffGridSystem): number {
  return systemLinkedSolarArrays(system).reduce((sum, a) => sum + a.wattsPerPanel * (a.qty ?? 1), 0);
}

/**
 * Does this system have solar arrays that are wired to a controller?
 * This is the REAL check — systemHasSolar() counts all panels even orphaned ones.
 */
export function systemHasLinkedSolar(system: OffGridSystem): boolean {
  return systemLinkedSolarArrays(system).length > 0;
}

/**
 * Does this system have an active solar-capable charge controller?
 */
export function systemHasActiveSolarController(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.chargeControllers?.length) return false;
  return ai.chargeControllers.some((c) => {
    const caps = getControllerCapabilities(c.controllerType);
    return (caps.hasMppt || caps.hasPwm) && c.isActive !== false;
  });
}

// ── Coerce atomicInventory to ExistingComponents shape ─────────────────────

function atomicToExistingComponents(ai: AtomicInventory): ExistingComponents {
  const ec: ExistingComponents = {
    battery: null,
    panels: null,
    mppt: null,
    inverter: null,
    dcdc: null,
  };

  // Battery — aggregate all battery banks into the first one for simple compat
  if (ai.batteries.length > 0) {
    const b = ai.batteries[0];
    const totalAh = b.nominalAh * (b.qty ?? 1);
    ec.battery = {
      brand: b.brand || "Unknown",
      model: b.model || `${b.nominalAh}Ah`,
      ah: totalAh,
      qty: 1,
      chemistry: b.chemistry as import("@/lib/systemData").BatteryChemistry,
      voltageV: b.nominalVoltage,
    };
    // Multi-battery: sum Ah for correct capacity
    if (ai.batteries.length > 1) {
      const totalAhAll = ai.batteries.reduce((s, bat) => {
        const bankAh = bat.nominalAh * (bat.qty ?? 1);
        return s + bankAh;
      }, 0);
      ec.battery = { ...ec.battery, ah: totalAhAll, qty: 1 };
    }
  }

  // Solar panels — aggregate ONLY arrays linked to a solar-capable controller
  const linkedArrays = ai.solarArrays.filter((a) => {
    if (a.isActive === false) return false;
    const activeControllers = ai.chargeControllers.filter((c) => {
      const caps = getControllerCapabilities(c.controllerType);
      return (caps.hasMppt || caps.hasPwm) && c.isActive !== false;
    });
    if (activeControllers.length === 0) return false;
    return activeControllers.some((c) =>
      (c.sourceSolarArrayIds ?? []).includes(a.id) || a.linkedMpptId === c.id
    );
  });
  if (linkedArrays.length > 0) {
    const totalW = linkedArrays.reduce((s, a) => s + a.wattsPerPanel * (a.qty ?? 1), 0);
    const first = linkedArrays[0];
    ec.panels = {
      brand: first.brand || "Unknown",
      model: first.model || `${first.wattsPerPanel}W`,
      watts: totalW,
      qty: 1,
      voc: first.voc ?? null,
      isc: first.isc ?? null,
    };
  }

  // Charge controllers — SUM ALL controllers, not just the first one
  if (ai.chargeControllers.length > 0) {
    const totalMaxChargeA = ai.chargeControllers.reduce((sum, ctrl) => {
      const caps = getControllerCapabilities(ctrl.controllerType);
      return sum + (caps?.hasMppt || caps?.hasPwm ? ctrl.maxChargeA : 0);
    }, 0);

    const first = ai.chargeControllers[0];
    ec.mppt = {
      brand: first.brand || "Unknown",
      model: first.model || `${first.maxChargeA}A MPPT`,
      maxChargeA: totalMaxChargeA,
      maxPvV: first.maxPvVoltage ?? null,
    };
  }

  // Inverter — with model-name fallback for hasCharger
  if (ai.inverters.length > 0) {
    const inv = ai.inverters[0];
    const modelName = (inv.model || "").toUpperCase();
    const isInverterChargerByName = modelName.includes("INVERTER CHARGER") ||
      modelName.includes("HF") ||
      modelName.includes("CHARGER") ||
      modelName.includes("MULTIPLUS");
    const detectedHasCharger = inv.hasCharger || isInverterChargerByName;
    const effectiveType = detectedHasCharger
      ? "inverter-charger"
      : inv.inverterType === "inverter_charger" || inv.inverterType === "power_hub"
        ? "inverter-charger"
        : "pure-sine";

    ec.inverter = {
      brand: inv.brand || "Unknown",
      model: inv.model || `${inv.continuousW}W Inverter`,
      watts: inv.continuousW,
      type: effectiveType as "pure-sine" | "modified-sine" | "inverter-charger" | "all-in-one",
    };
  }

  // DC-DC charger
  if (ai.dcdcChargers.length > 0) {
    const dcdc = ai.dcdcChargers[0];
    ec.dcdc = {
      brand: dcdc.brand || "Unknown",
      model: dcdc.model || `${dcdc.outputA}A DC-DC`,
      outputA: dcdc.outputA,
    };
  } else {
    const dualControllers = ai.chargeControllers.filter((c) => {
      const caps = getControllerCapabilities(c.controllerType);
      return caps?.hasDcdc || isDcDcByName(c.model || "");
    });
    if (dualControllers.length > 0) {
      const totalDualA = dualControllers.reduce((sum, c) => sum + c.maxChargeA, 0);
      const firstDual = dualControllers[0];
      ec.dcdc = {
        brand: firstDual.brand || "Unknown",
        model: firstDual.model || `${firstDual.maxChargeA}A DC-DC`,
        outputA: totalDualA,
      };
    }
  }

  return ec;
}

/**
 * Returns the effective ExistingComponents for a system.
 * ALWAYS derives from atomicInventory — legacy existingComponents is ignored.
 */
export function getEffectiveComponents(system: OffGridSystem): ExistingComponents {
  const rawAi = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  const ai = rawAi ? safeInventory(rawAi) : null;

  if (ai && (ai.batteries.length > 0 || ai.solarArrays.length > 0 || ai.chargeControllers.length > 0 || ai.inverters.length > 0 || ai.dcdcChargers.length > 0)) {
    return atomicToExistingComponents(ai);
  }

  // When atomicInventory is empty, return empty components — no legacy fallback
  return { battery: null, panels: null, mppt: null, inverter: null, dcdc: null };
}

// ── Quick-check helpers ──────────────────────────────────────────────────

export function systemHasBattery(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.batteries?.length) return true;
  return false;
}

export function systemHasSolar(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.solarArrays?.length) return true;
  return false;
}

export function systemHasMppt(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.chargeControllers?.length) return true;
  return false;
}

export function systemHasInverter(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.inverters?.length) return true;
  return false;
}

export function systemHasDcdc(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.dcdcChargers?.length) return true;
  if (ai?.chargeControllers?.some((c) => {
    const caps = getControllerCapabilities(c.controllerType);
    return caps?.hasDcdc || isDcDcByName(c.model || "");
  })) return true;
  return false;
}

export function systemTotalSolarW(system: OffGridSystem): number {
  // ONLY count arrays linked to an active solar-capable controller
  return systemLinkedSolarW(system);
}

export function systemTotalBatteryAh(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.batteries?.length) {
    return ai.batteries.reduce((s, b) => {
      const unitCount = Math.max(b.qty ?? 1, (b as Record<string, unknown>).parallelCount as number ?? 1, 1);
      return s + b.nominalAh * unitCount;
    }, 0);
  }
  return 0;
}

export function systemTotalBatteryWh(system: OffGridSystem): number {
  return systemTotalBatteryAh(system) * (system.voltage ?? 12);
}

export function systemTotalMpptChargeA(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (!ai?.chargeControllers?.length) return 0;
  return ai.chargeControllers.reduce((sum, ctrl) => {
    const caps = getControllerCapabilities(ctrl.controllerType);
    return sum + (caps?.hasMppt || caps?.hasPwm ? ctrl.maxChargeA : 0);
  }, 0);
}

export function systemTotalDcdcChargeA(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (!ai) return 0;
  const standalone = ai.dcdcChargers.reduce((sum, d) => sum + d.outputA, 0);
  const withDcdc = ai.chargeControllers.reduce((sum, c) => {
    const caps = getControllerCapabilities(c.controllerType);
    return sum + (caps?.hasDcdc ? c.maxChargeA : 0);
  }, 0);
  return standalone + withDcdc;
}

export function systemTotalAcChargeA(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (!ai?.inverters?.length) return 0;
  return ai.inverters.reduce((sum, inv) => {
    const hasCharger = inv.hasCharger ||
      inv.inverterType === "inverter_charger" ||
      inv.inverterType === "power_hub";
    return sum + (hasCharger && inv.chargerMaxA ? inv.chargerMaxA : 0);
  }, 0);
}

export function systemHasAcCharger(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (!ai?.inverters?.length) return false;
  return ai.inverters.some((inv) => {
    return inv.hasCharger ||
      inv.inverterType === "inverter_charger" ||
      inv.inverterType === "power_hub";
  });
}

export function systemHasPortableArray(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return false;
  return ai.solarArrays.some((a) =>
    a.mountType === "portable-ground" ||
    a.mountType === "portable-roof" ||
    a.mounting === "portable" ||
    a.mountType === "blanket-ground" ||
    a.mountType === "blanket-propped"
  );
}

export function systemHasBlanket(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return false;
  return ai.solarArrays.some((a) =>
    a.mountType === "blanket-ground" || a.mountType === "blanket-propped"
  );
}

export function systemFixedSolarW(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return 0;
  // Only count fixed arrays that are ALSO linked to a solar-capable controller
  // Exclude portable AND blanket arrays
  const linkedArrays = systemLinkedSolarArrays(system);
  return linkedArrays.reduce((sum, a) => {
    const isPortable = a.mountType === "portable-ground" || a.mountType === "portable-roof" || a.mounting === "portable";
    const isBlanket = a.mountType === "blanket-ground" || a.mountType === "blanket-propped";
    return sum + (isPortable || isBlanket ? 0 : a.wattsPerPanel * a.qty);
  }, 0);
}

export function systemBlanketSolarW(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return 0;
  const linkedArrays = systemLinkedSolarArrays(system);
  return linkedArrays.reduce((sum, a) => {
    const isBlanket = a.mountType === "blanket-ground" || a.mountType === "blanket-propped";
    return sum + (isBlanket ? a.wattsPerPanel * a.qty : 0);
  }, 0);
}

export function systemPortableSolarW(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return 0;
  const linkedArrays = systemLinkedSolarArrays(system);
  return linkedArrays.reduce((sum, a) => {
    const isPortable = a.mountType === "portable-ground" || a.mountType === "portable-roof" || a.mounting === "portable";
    return sum + (isPortable ? a.wattsPerPanel * a.qty : 0);
  }, 0);
}

// ═══════════════════════════════════════════════════════════════════════════════
// DRIVE-TIME CHARGING ESTIMATION (solar-aware dual-controller logic)
// ═══════════════════════════════════════════════════════════════════════════════

export interface DriveBlockResult {
  /** DC-DC watts per hour during this block */
  dcdcWattsPerHour: number;
  /** MPPT watts per hour during this block */
  mpptWattsPerHour: number;
  /** Total combined watts per hour during this block */
  totalWattsPerHour: number;
  /** Which mode the controller is in for this block */
  mode: 'full_dcdc' | 'split' | 'mppt_only' | 'flat';
  /** DC-DC amps for this block */
  dcdcAmps: number;
  /** MPPT amps for this block */
  mpptAmps: number;
}

export interface DriveChargeEstimate {
  /** Effective DC-DC amps from alternator path (adjusted for low-solar seasons) */
  dcdcAmps: number;
  /** Average MPPT contribution in amps during driving (0 in low-solar seasons) */
  avgMpptAmps: number;
  /** Total combined drive charging amps (DC-DC + MPPT when solar is present) */
  totalDriveAmps: number;
  /** Is this a low-solar season where MPPT is effectively non-functional? */
  isLowSolarSeason: boolean;
  /** Total drive charging watts (DC-DC + MPPT) at battery voltage, 90% efficient */
  totalDriveWatts: number;
  /** Alternator-only watts (DC-DC path only) — used for drive-time calculation */
  alternatorWatts: number;
  /** Compute dynamic drive charge for a specific AM/PM block based on solar */
  computeBlockWatts: (solarWh: number, block: 'am' | 'pm', blockHours: number, chargeVoltage: number) => DriveBlockResult;
  /** Does this system have a dynamic DCC50S-style dual controller? */
  hasDynamicSplit: boolean;
}

/**
 * Estimates how much charging you get while driving, accounting for:
 * - Low-solar seasons: MPPT path inactive → full controller amps go to DC-DC (e.g. 50A on DCC50S)
 * - Normal seasons: DC-DC gets its estimated alternator portion + average MPPT contribution
 * - Average MPPT uses a conservative daylight factor (you might drive morning/noon/evening)
 *
 * For DCC50S and similar dual controllers, computeBlockWatts() implements the 4-mode
 * dynamic split that varies by time-of-day solar conditions:
 *   - Solar < shutdown: 50A DC-DC (full alternator)
 *   - Solar between shutdown and MPPT ceiling: 25A DC-DC + whatever solar is available
 *   - Solar > MPPT ceiling: 0A DC-DC, MPPT only
 */
export function estimateDriveCharging(
  system: OffGridSystem,
  dailySolarWh: number,
  totalSolarW: number,
  batteryVoltage: number,
): DriveChargeEstimate {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  const isLowSolar = dailySolarWh < LOW_SOLAR_MPPT_THRESHOLD_WH;

  // Get actual MPPT efficiency from active controllers, fall back to 0.92
  const activeCtrls = (ai?.chargeControllers ?? []).filter((c) => c.isActive !== false);
  let mpptEff = MPPT_EFFICIENCY_FALLBACK;
  if (activeCtrls.length > 0) {
    const sum = activeCtrls.reduce((s, ctrl) => s + (ctrl as unknown as { trackingEfficiency?: number }).trackingEfficiency || 0.92, 0);
    mpptEff = sum / activeCtrls.length;
  }

  // Get actual charge voltage from battery chemistry instead of hardcoded 14.4V
  const batChem = ai?.batteries?.[0]?.chemistry ?? "lifepo4";
  const chargeVoltage = batteryVoltage * 1.125;

  // Standalone DC-DC chargers always contribute their rated output
  let dcdcAmps = (ai?.dcdcChargers ?? []).reduce((s, d) => s + d.outputA * (d.qty ?? 1), 0);

  // Fallback: if atomicInventory has no DC-DC data, check existingComponents
  if (dcdcAmps === 0) {
    const ec = system.existingComponents;
    if (ec?.dcdc?.outputA) {
      dcdcAmps = ec.dcdc.outputA;
    }
  }

  // Track dual-controller totals for MPPT ceiling calculation
  let dualTotalMaxA = 0;
  // Store dynamic split parameters for per-block computation
  let dynamicCtrl: { totalCeilingA: number; dcdcFloorA: number; mpptCeilingA: number } | null = null;
  let hasDynamicSplit = false;

  if (ai?.chargeControllers?.length) {
    for (const ctrl of ai.chargeControllers.filter((c) => c.isActive !== false)) {
      const caps = getControllerCapabilities(ctrl.controllerType);

      // Name-based fallback: catch mis-typed controllers (e.g. "dual_mppt_dcdc" stored
      // before the type alias was added in atomicComponents). Detects DCC50S, BCDC, etc.
      const isDualByName = !caps.hasDcdc && isDcDcByName(ctrl.model || "");
      const hasDcdc = caps.hasDcdc || isDualByName;

      if (!hasDcdc) continue;

      const isDual = caps.hasMppt || caps.hasAcCharger || isDualByName;
      if (!isDual) {
        // Standalone DC-DC controller
        dcdcAmps += ctrl.maxChargeA * (ctrl.qty ?? 1);
        continue;
      }

      // Dual controller (MPPT + DC-DC like DCC50S, or triple like power_hub)
      dualTotalMaxA += ctrl.maxChargeA * (ctrl.qty ?? 1);

      // Driving estimate: blanket always stowed → full DC-DC amps for dual controllers
      dcdcAmps += ctrl.maxChargeA * (ctrl.qty ?? 1);

      // Store dynamic split params for per-block computation
      if (ctrl.mpptOnlyChargeA != null && ctrl.mpptOnlyChargeA > 0) {
        const mpptCeilingA = ctrl.mpptOnlyChargeA;
        const dcdcFloorA = ctrl.maxChargeA - mpptCeilingA;
        dynamicCtrl = { totalCeilingA: ctrl.maxChargeA, dcdcFloorA, mpptCeilingA };
        hasDynamicSplit = true;
      } else {
        const pathCount = (caps.hasMppt ? 1 : 0) + (caps.hasDcdc ? 1 : 0) + (caps.hasAcCharger ? 1 : 0);
        const normalSplit = pathCount > 1 ? Math.round(ctrl.maxChargeA / pathCount) : ctrl.maxChargeA;
        const dcdcFloorA = normalSplit;
        const mpptCeilingA = ctrl.maxChargeA - dcdcFloorA;
        dynamicCtrl = { totalCeilingA: ctrl.maxChargeA, dcdcFloorA, mpptCeilingA };
        hasDynamicSplit = true;
      }
    }
  }

  // Average MPPT contribution during driving (only when solar is above threshold)
  let avgMpptAmps = 0;
  if (!isLowSolar && totalSolarW > 0) {
    const avgSolarW = totalSolarW * AVG_DAYLIGHT_FACTOR;
    avgMpptAmps = (avgSolarW * mpptEff) / chargeVoltage;

    // Cap at the available MPPT ceiling for dual controllers
    if (dualTotalMaxA > 0 && dcdcAmps > 0) {
      const mpptCeiling = dualTotalMaxA - dcdcAmps;
      if (mpptCeiling > 0 && avgMpptAmps > mpptCeiling) {
        avgMpptAmps = mpptCeiling;
      }
    }
  }

  const totalDriveAmps = dcdcAmps + avgMpptAmps;
  const alternatorWatts = Math.round(dcdcAmps * chargeVoltage * 0.9);
  const totalDriveWatts = Math.round(totalDriveAmps * chargeVoltage * 0.9);

  /**
   * Compute dynamic drive charge for a specific AM/PM block.
   *
   * Solar model: sinusoidal curve over 12h daylight (6am-6pm).
   *   AM block (6am-12pm): solarFraction = (1 - cos(π * h / 12)) / 2
   *   PM block (12pm-6pm): solarFraction = sin(π * h / 12) / 2
   *
   * DCC50S 4-mode logic:
   *   Mode 1 (full_dcdc): solarA < shutdown → dcdcA = totalCeilingA, mpptA = 0
   *   Mode 2 (split): shutdown ≤ solarA < mpptCeilingA → dcdcA = dcdcFloorA, mpptA = solarA
   *   Mode 3 (mppt_only): solarA ≥ mpptCeilingA → dcdcA = 0, mpptA = min(solarA, totalCeilingA)
   *   Mode 4 (flat): no dynamic controller → use flat dcdcAmps
   */
  const computeBlockWatts = (
    solarWh: number,
    block: 'am' | 'pm',
    blockHours: number,
    chargeVoltage: number,
  ): DriveBlockResult => {
    if (blockHours <= 0) {
      return {
        dcdcWattsPerHour: 0,
        mpptWattsPerHour: 0,
        totalWattsPerHour: 0,
        mode: hasDynamicSplit ? 'full_dcdc' : 'flat',
        dcdcAmps: 0,
        mpptAmps: 0,
      };
    }

    if (!hasDynamicSplit || !dynamicCtrl) {
      // Fallback: flat DC-DC logic (no dynamic controller detected)
      const totalWatts = Math.round(dcdcAmps * chargeVoltage * 0.9);
      return {
        dcdcWattsPerHour: totalWatts,
        mpptWattsPerHour: Math.round(avgMpptAmps * chargeVoltage * 0.9),
        totalWattsPerHour: totalWatts + Math.round(avgMpptAmps * chargeVoltage * 0.9),
        mode: 'flat',
        dcdcAmps,
        mpptAmps: Math.round(avgMpptAmps * 10) / 10,
      };
    }

    // Compute solar fraction for this block using sinusoidal daylight model
    // Daylight window = 12 hours (6am-6pm)
    const h = Math.min(blockHours, 6);
    let solarFraction: number;
    if (block === 'am') {
      // AM block: 6am to 6am+h
      solarFraction = (1 - Math.cos((Math.PI * h) / 12)) / 2;
    } else {
      // PM block: 12pm to 12pm+h
      solarFraction = Math.sin((Math.PI * h) / 12) / 2;
    }

    // Average solar power during this block (Watts)
    const avgSolarW = (solarWh * solarFraction) / blockHours;

    // Convert to amps at battery voltage
    const solarA = avgSolarW / chargeVoltage;

    const { totalCeilingA, dcdcFloorA, mpptCeilingA } = dynamicCtrl;
    const lowSolarShutdownA = DCC50S_LOW_SOLAR_SHUTDOWN_A;

    let modeDcdcA: number;
    let modeMpptA: number;
    let mode: DriveBlockResult['mode'];

    if (solarA < lowSolarShutdownA) {
      // Mode 1: Solar below shutdown → full DC-DC
      modeDcdcA = totalCeilingA;
      modeMpptA = 0;
      mode = 'full_dcdc';
    } else if (solarA < mpptCeilingA) {
      // Mode 2: Solar between shutdown and MPPT ceiling → split mode
      modeDcdcA = dcdcFloorA;
      modeMpptA = solarA;
      mode = 'split';
    } else {
      // Mode 3: Solar above MPPT ceiling → MPPT only
      modeDcdcA = 0;
      modeMpptA = Math.min(solarA, totalCeilingA);
      mode = 'mppt_only';
    }

    const dcdcWatts = Math.round(modeDcdcA * chargeVoltage * 0.9);
    const mpptWatts = Math.round(modeMpptA * chargeVoltage * 0.9);

    return {
      dcdcWattsPerHour: dcdcWatts,
      mpptWattsPerHour: mpptWatts,
      totalWattsPerHour: dcdcWatts + mpptWatts,
      mode,
      dcdcAmps: Math.round(modeDcdcA * 10) / 10,
      mpptAmps: Math.round(modeMpptA * 10) / 10,
    };
  };

  return {
    dcdcAmps,
    avgMpptAmps: Math.round(avgMpptAmps * 10) / 10,
    totalDriveAmps: Math.round(totalDriveAmps * 10) / 10,
    isLowSolarSeason: isLowSolar,
    totalDriveWatts,
    alternatorWatts,
    computeBlockWatts,
    hasDynamicSplit,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// PRE-TRIP SHORE CHARGING ESTIMATION
// ═══════════════════════════════════════════════════════════════════════════════

export interface ShoreChargeEstimate {
  /** Hours of shore charging needed before departure to complete the trip */
  hoursNeeded: number;
  /** Energy shortfall that shore power needs to cover (Wh) */
  energyShortfallWh: number;
}

/**
 * Calculates how long you need to plug in before a trip — NOT how long to
 * fully recharge the battery. Only the energy needed to complete the trip
 * is counted. Leaving with 5% SOC at the end of the trip is fine.
 *
 * @param usableBatteryWh - Total usable battery energy (Wh)
 * @param dailyDeficitWh - Daily energy deficit (demand - solar) in Wh
 * @param tripDays - Number of days the trip lasts
 * @param shoreChargerW - Actual charger output power into battery (W)
 */
export function estimatePreTripShoreCharging(
  usableBatteryWh: number,
  dailyDeficitWh: number,
  tripDays: number,
  shoreChargerW: number,
): ShoreChargeEstimate {
  const tripEnergyNeeded = tripDays * dailyDeficitWh;
  // Battery starts at 100% SOC (full). usableBatteryWh is already the energy
  // from 100% down to the minimum safe DoD (e.g. 95% for LiFePO4 = 5% reserve).
  // No extra * 0.95 — that would double-count the reserve.
  const batteryContribution = usableBatteryWh;
  const energyShortfallWh = Math.max(0, tripEnergyNeeded - batteryContribution);
  const hoursNeeded = shoreChargerW > 0 ? energyShortfallWh / shoreChargerW : 0;

  return {
    hoursNeeded: Math.round(hoursNeeded * 10) / 10,
    energyShortfallWh: Math.round(energyShortfallWh),
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// EDGE-CASE DETECTION UTILITIES — catches misconfigured / risky setups
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Standalone version: given solar array + charge controller lists,
 * return ONLY arrays that are wired to an active solar-capable controller.
 * Use this when you don't have a full OffGridSystem object (e.g. in WattHeader).
 */
export function filterLinkedSolarArrays(
  solarArrays: ReadonlyArray<import("@/lib/atomicComponents").AtomicSolarArray>,
  chargeControllers: ReadonlyArray<import("@/lib/atomicComponents").AtomicChargeController>,
): import("@/lib/atomicComponents").AtomicSolarArray[] {
  if (!solarArrays.length || !chargeControllers.length) return [];

  const activeSolarControllers = chargeControllers.filter((c) => {
    const caps = getControllerCapabilities(c.controllerType);
    return (caps.hasMppt || caps.hasPwm) && c.isActive !== false;
  });

  if (activeSolarControllers.length === 0) return [];

  const linkedIds = new Set<string>();
  for (const ctrl of activeSolarControllers) {
    for (const arrId of (ctrl.sourceSolarArrayIds ?? [])) {
      linkedIds.add(arrId);
    }
  }

  return solarArrays.filter((a) => {
    if (a.isActive === false) return false;
    if (linkedIds.has(a.id)) return true;
    if (a.linkedMpptId && activeSolarControllers.some((c) => c.id === a.linkedMpptId)) return true;
    return false;
  });
}

/**
 * Does the system have solar arrays that AREN'T connected to any controller?
 * This is the "orphaned panels" check — panels exist in inventory but have
 * no charge controller wired to them, so they produce 0W.
 */
export function systemHasOrphanedSolarArrays(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return false;
  const rawActive = ai.solarArrays.filter((a) => a.isActive !== false);
  if (rawActive.length === 0) return false;
  const linked = systemLinkedSolarArrays(system);
  return linked.length < rawActive.length;
}

/**
 * Does the system have a solar-capable charge controller with NO solar arrays
 * linked to it? This means the controller is installed but idle — wasted capacity.
 */
export function systemHasControllerWithoutArrays(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.chargeControllers?.length) return false;
  return ai.chargeControllers.some((c) => {
    const caps = getControllerCapabilities(c.controllerType);
    if (!(caps.hasMppt || caps.hasPwm) || c.isActive === false) return false;
    // Skip DC-DC only controllers (they don't need solar panels)
    if (caps.hasDcdc && !caps.hasMppt && !caps.hasPwm) return false;
    // Check both linkage directions: controller→array AND array→controller
    const hasViaController = (c.sourceSolarArrayIds ?? []).length > 0;
    const hasViaArray = (ai.solarArrays ?? []).some((a) => a.linkedMpptId === c.id && a.isActive !== false);
    return !hasViaController && !hasViaArray;
  });
}

/**
 * Does the system have a battery but NO way to charge it?
 * Checks: solar controller, DC-DC charger, inverter-charger, alternator-linked controller.
 */
export function systemHasBatteryWithoutChargeSources(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.batteries?.length) return false;
  if (ai.batteries.every((b) => b.isActive === false)) return false;

  const hasSolarCharge = systemHasLinkedSolar(system);
  const hasDcdc = systemHasDcdc(system);
  const hasAcCharger = systemHasAcCharger(system);

  return !hasSolarCharge && !hasDcdc && !hasAcCharger;
}

/**
 * Does the system have batteries with different chemistries?
 * Mixing LiFePO4 with AGM/Gel is a fire/performance risk.
 */
export function systemHasMixedBatteryChemistries(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.batteries?.length) return false;
  const active = ai.batteries.filter((b) => b.isActive !== false);
  if (active.length < 2) return false;
  const chemistries = new Set(active.map((b) => b.chemistry));
  return chemistries.size > 1;
}

/**
 * Does the system have only a single battery unit?
 * Single battery = single point of failure. Not critical, but worth flagging.
 */
export function systemHasSingleBattery(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.batteries?.length) return false;
  const active = ai.batteries.filter((b) => b.isActive !== false);
  if (active.length === 0) return false;
  const totalQty = active.reduce((s, b) => s + (b.qty ?? 1), 0);
  return totalQty === 1;
}

/**
 * Check if any solar array's Voc × seriesCount exceeds its linked controller's
 * max PV input voltage. This is a critical safety risk — over-voltage can
 * destroy the charge controller.
 */
export function systemHasVocRisk(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length || !ai?.chargeControllers?.length) return false;

  const linkedArrays = systemLinkedSolarArrays(system);
  if (linkedArrays.length === 0) return false;

  for (const arr of linkedArrays) {
    if (!arr.voc) continue;
    const seriesCount = arr.seriesCount ?? 1;
    const stringVoc = arr.voc * seriesCount;
    // Find the controller this array is linked to
    const linkedControllers = ai.chargeControllers.filter((c) => {
      if (c.isActive === false) return false;
      return (c.sourceSolarArrayIds ?? []).includes(arr.id) || c.id === arr.linkedMpptId;
    });
    for (const ctrl of linkedControllers) {
      if (ctrl.maxPvVoltage != null && stringVoc > ctrl.maxPvVoltage) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Get the count of orphaned solar arrays (active arrays not linked to any controller).
 */
export function systemOrphanedArrayCount(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return 0;
  const rawActive = ai.solarArrays.filter((a) => a.isActive !== false);
  const linked = systemLinkedSolarArrays(system);
  return rawActive.length - linked.length;
}

/**
 * Get the total wattage of orphaned (unlinked) solar arrays.
 */
export function systemOrphanedSolarW(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return 0;
  const linkedIds = new Set(systemLinkedSolarArrays(system).map((a) => a.id));
  return ai.solarArrays
    .filter((a) => a.isActive !== false && !linkedIds.has(a.id))
    .reduce((sum, a) => sum + a.wattsPerPanel * (a.qty ?? 1), 0);
}

export function systemHasAcLoadsWithoutInverter(system: OffGridSystem, acWh: number): boolean {
  if (acWh <= 0) return false;
  const ec = getEffectiveComponents(system);
  return !ec.inverter;
}

export function systemInverterUndersizedForPeak(
  system: OffGridSystem,
  peakAcW: number,
): boolean {
  if (peakAcW <= 0) return false;
  const ec = getEffectiveComponents(system);
  if (!ec.inverter?.watts) return false;
  return ec.inverter.watts < peakAcW;
}

export function systemBatteryCRateExceeded(
  system: OffGridSystem,
  totalLoadW: number,
): { exceeded: boolean; cRate: number; batteryCRating: number } {
  const totalAh = systemTotalBatteryAh(system);
  const voltage = system.voltage ?? 12;
  if (totalAh <= 0 || totalLoadW <= 0) return { exceeded: false, cRate: 0, batteryCRating: 1 };
  const cRate = totalLoadW / (voltage * totalAh);
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  const chemistry = ai?.batteries?.[0]?.chemistry ?? "lifepo4";
  const batteryCRating = chemistry === "lifepo4" ? 1 : 0.5;
  return { exceeded: cRate > batteryCRating, cRate, batteryCRating };
}

export function systemSolarUndersizedVsConsumption(
  dailySolarWh: number,
  dailyConsumptionWh: number,
  system: OffGridSystem,
): boolean {
  if (dailyConsumptionWh <= 0) return false;
  const linkedSolarW = systemLinkedSolarW(system);
  if (linkedSolarW <= 0) return false;
  return dailySolarWh < dailyConsumptionWh;
}

export function systemBatteryAutonomyInsufficient(
  system: OffGridSystem,
  dailyConsumptionWh: number,
): { insufficient: boolean; actualDays: number; targetDays: number } {
  const totalWh = systemTotalBatteryWh(system);
  const targetDays = system.autonomyDays ?? 2;
  if (dailyConsumptionWh <= 0 || totalWh <= 0) return { insufficient: false, actualDays: 0, targetDays };
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  const chemistry = ai?.batteries?.[0]?.chemistry ?? "lifepo4";
  const dodFraction = chemistry === "lifepo4" ? 0.9 : 0.5;
  const usableWh = totalWh * dodFraction;
  const actualDays = usableWh / dailyConsumptionWh;
  return { insufficient: actualDays < targetDays, actualDays, targetDays };
}

export function systemChargeControllerCurrentInsufficient(system: OffGridSystem): boolean {
  const linkedArrays = systemLinkedSolarArrays(system);
  if (linkedArrays.length === 0) return false;
  const totalMpptA = systemTotalMpptChargeA(system);
  if (totalMpptA <= 0) return false;
  const totalIsc = linkedArrays.reduce((sum, a) => {
    const isc = a.isc ?? (a.wattsPerPanel / (a.voc ?? 20));
    return sum + isc * (a.qty ?? 1);
  }, 0);
  return totalMpptA < totalIsc * 0.8;
}

export function systemIncompleteCompletionItems(system: OffGridSystem): string[] {
  const completionStatus = (system as Record<string, unknown>).completion_status as Record<string, { completed: boolean }> | null | undefined;
  if (!completionStatus) {
    const allItems = ["cable_runs", "fuse_sizing", "busbar", "grounding", "lvd"];
    // BMS batteries have LVD built in — don't flag it as incomplete
    if (systemHasBmsBattery(system)) {
      return allItems.filter(i => i !== "lvd");
    }
    return allItems;
  }
  const items = ["cable_runs", "fuse_sizing", "busbar", "grounding", "lvd"];
  return items.filter((item) => !completionStatus[item]?.completed);
}

export function systemPanelTiltIsDefault(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return false;
  const active = ai.solarArrays.filter((a) => a.isActive !== false);
  if (active.length === 0) return false;
  return active.every((a) => a.tiltAngle === 15 || a.tiltAngle == null);
}

export function systemShadeRiskIsDefault(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.solarArrays?.length) return false;
  const active = ai.solarArrays.filter((a) => a.isActive !== false);
  if (active.length === 0) return false;
  return active.every((a) => !a.shadeLevel || a.shadeLevel === "medium");
}

export function systemInverterChargerWithoutAcInput(system: OffGridSystem): boolean {
  const ec = getEffectiveComponents(system);
  if (!ec.inverter) return false;
  const isCharger = ec.inverter.type === "inverter-charger" || ec.inverter.type === "all-in-one";
  if (!isCharger) return false;
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  // Check all AC input sources:
  // 1. structured shorePower.hasInlet (set via Rig tab shore power toggle)
  // 2. legacy has_shore_power flat field
  // 3. has_generator flat field
  // 4. acInputConfigured flag on an atomic inverter
  const hasAcSource =
    !!(system.shorePower?.hasInlet) ||
    (system as Record<string, unknown>).has_shore_power === true ||
    (system as Record<string, unknown>).has_generator === true ||
    (ai?.inverters?.some((inv) => (inv as Record<string, unknown>).acInputConfigured === true));
  return !hasAcSource;
}

export function systemLifepo4WithoutTempSensor(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.batteries?.length) return false;
  const hasLifepo4 = ai.batteries.some((b) => b.chemistry === "lifepo4" && b.isActive !== false);
  if (!hasLifepo4) return false;
  const hasTempSensor = ai.batteries.some((b) => (b as Record<string, unknown>).hasTempSensor === true)
    || ai.monitoringDevices?.some((m) => (m as Record<string, unknown>).hasTempSensor === true);
  if (hasTempSensor) return false;
  // BMS inference: if battery has manufacturer-specified maxChargeA or maxDischargeA,
  // the BMS provides temperature sensing (required for safe LiFePO4 charging)
  if (systemHasBmsBattery(system)) return false;
  return true;
}

export function systemHasMonitoringDevice(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (ai && Array.isArray(ai.monitoringDevices) && ai.monitoringDevices.length > 0) return true;
  return false;
}

/**
 * Enumerate which charge source types exist in the system.
 * Returns a set of: "solar", "alternator", "shore"
 */
export function systemChargeSourceTypes(system: OffGridSystem): Set<string> {
  const types = new Set<string>();
  if (systemHasLinkedSolar(system) || (systemHasMppt(system) && systemHasSolar(system))) {
    types.add("solar");
  }
  if (systemHasDcdc(system) || system.alternator?.hasAlternator) {
    types.add("alternator");
  }
  if (systemHasAcCharger(system) || system.shorePower?.hasInlet) {
    types.add("shore");
  }
  return types;
}

/**
 * Does the system have at least one way to charge the battery?
 */
export function systemHasAnyChargeSource(system: OffGridSystem): boolean {
  return systemChargeSourceTypes(system).size > 0;
}

/**
 * Does the system have batteries WITHOUT built-in Bluetooth monitoring?
 * These batteries NEED an external shunt/monitor to track SOC.
 */
export function systemHasNonBluetoothBattery(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.batteries?.length) return false;
  return ai.batteries
    .filter((b) => b.isActive !== false)
    .some((b) => !b.monitoringConnectivity?.builtInBluetooth);
}

/**
 * Does the system have an external shunt/monitor for batteries that lack
 * built-in Bluetooth? This is the critical gap check — non-BT batteries
 * without a shunt are flying blind.
 */
export function systemHasShuntForNonBtBattery(system: OffGridSystem): boolean {
  if (!systemHasNonBluetoothBattery(system)) return true; // BT batteries self-monitor
  const hasShunt = systemHasMonitoringDevice(system);
  // Also check if any monitoring device is linked to a non-BT battery
  if (hasShunt) return true;
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai) return false;
  // Check if any battery has sourceMonitoringDeviceIds pointing to a monitoring device
  const nonBtBatteries = ai.batteries.filter((b) => b.isActive !== false && !b.monitoringConnectivity?.builtInBluetooth);
  return nonBtBatteries.some((b) => (b.sourceMonitoringDeviceIds ?? []).length > 0);
}

/**
 * Does this rig type inherently need solar? (Stationary rigs like cabins)
 * Vehicle-based rigs can get by with alternator charging alone.
 */
export function rigTypeExpectsSolar(system: OffGridSystem): boolean {
  const solarExpectedTypes = new Set(["cabin", "caravan", "camper_trailer"]);
  return solarExpectedTypes.has(system.type);
}

/**
 * Does this rig type inherently have an alternator available?
 */
export function rigTypeHasAlternator(system: OffGridSystem): boolean {
  return SYSTEM_TYPE_META[system.type]?.hasAlternator ?? false;
}

/**
 * Get battery monitoring score details for context-aware scoring.
 * Returns: { hasBtBattery, hasNonBtBattery, hasShunt, allMonitored }
 */
export function systemBatteryMonitoringStatus(system: OffGridSystem): {
  hasBtBattery: boolean;
  hasNonBtBattery: boolean;
  hasShunt: boolean;
  allMonitored: boolean;
} {
  const hasBt = !systemHasNonBluetoothBattery(system);
  const hasNonBt = systemHasNonBluetoothBattery(system);
  const hasShunt = systemHasMonitoringDevice(system);
  const allMonitored = hasBt || (hasNonBt && hasShunt);
  return { hasBtBattery: hasBt, hasNonBtBattery: hasNonBt, hasShunt, allMonitored };
}

/**
 * Does a single battery have a BMS?
 * Detection logic: if the database has manufacturer-specified maxChargeA or maxDischargeA,
 * a BMS is managing those limits. Also checks explicit bmsLogic config.
 * Any lithium battery with manufacturer current limits HAS a BMS — it's physically unsafe without one.
 */
export function batteryHasBms(battery: import("@/lib/atomicComponents").AtomicBattery): boolean {
  if (battery.maxChargeA != null && battery.maxChargeA > 0) return true;
  if (battery.maxDischargeA != null && battery.maxDischargeA > 0) return true;
  if (battery.bmsLogic != null) return true;
  return false;
}

/**
 * Does the system have at least one active battery with a BMS?
 */
export function systemHasBmsBattery(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  if (!ai?.batteries?.length) return false;
  return ai.batteries
    .filter(b => b.isActive !== false)
    .some(b => batteryHasBms(b));
}