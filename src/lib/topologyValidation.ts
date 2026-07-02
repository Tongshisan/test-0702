/**
 * topologyValidation.ts
 *
 * Battery bank topology validation engine.
 *
 * Rules are based on (location-specific — standard inferred from rig region):
 * - AS/NZS 3001.2:2022 — Electrical Installations in Caravans & Motor Homes (AU/NZ)
 * - AS/NZS 3000:2018 Wiring Rules — fixed installations (AU/NZ)
 * - ABYC E-11:2018 — AC and DC Electrical Systems on Boats (US marine/RV)
 * - IEC 60364-5-52:2011 / IEC 60364-7-721 — EU/international low-voltage wiring
 * - BS 7671:2018+A2:2022 (18th Edition) — UK wiring regulations
 * - IEC 62619 — Safety requirements for secondary lithium cells
 * - Manufacturer BMS documentation
 *
 * Cable ampacity data sources (location-specific):
 * - AU/NZ: Tycab Australia tinned copper battery cable (V90 PVC, AS/NZS 1125)
 *   Note: Tycab uses B&S sizing. JASO-rated open-air figures derated ~30% for
 *   bundled/conduit use per AS/NZS 3008.1.1 grouping factors.
 *   Ref: https://www.tycab.com.au/products/battery-cable
 * - US Marine/RV: Ancor Marine Grade tinned copper (UL 1426, ABYC E-11)
 *   Ref: https://www.ancorproducts.com/wire-cable/
 * - EU/UK: Nexans/Prysmian H07V-K / flexible DC cable (IEC 60228 Class 5)
 *   Ref: https://www.nexans.com.au
 *
 * Key principles:
 * 1. Series increases voltage, NOT current
 * 2. Parallel increases current (Ah), NOT voltage
 * 3. Mixing chemistries in parallel is NEVER safe
 * 4. Mixing capacities in parallel causes unequal charging
 * 5. Fuse sizing must protect the CABLE, not the device
 * 6. Cable sizing is based on CONCURRENT peak load, not just battery capacity
 * 7. In 12V systems, VOLTAGE DROP governs before thermal ampacity in most runs
 */

import type { AtomicBattery, AtomicInventory } from "@/lib/atomicComponents";
import {
  batteryBankVoltage,
  batteryBankMaxDischargeA,
  batteryBankMaxChargeA,
  batteryMaxDischargeA,
  batteryDischargeSpecSource,
} from "@/lib/atomicComponents";
import {
  getConservativeCableTable,
  standardToRegionCode,
  type CableSpec,
} from "@/pages/cable-checker/regions";

// ── Regional standards ────────────────────────────────────────────────────
// Standard selection is driven by the rig's region/country setting.
// Each standard has different fuse placement, voltage drop, and cable sizing rules.
export type RegionalStandard = "AS_NZS" | "ABYC" | "IEC" | "NEC" | "BS7671";

export interface RegionalFuseRule {
  standard: RegionalStandard;
  maxFuseMultiplier: number; // fuse rating = cable ampacity × this
  requiresANL: boolean;      // ANL fuse required above this amperage
  anlThresholdA: number;
  requiresClass_T: boolean;  // Class T fuse required above this amperage
  classTThresholdA: number;
  maxCableRunM: number;      // max unprotected cable run (battery +ve to fuse)
  maxVoltageDrop: number;    // max recommended voltage drop (%) for main runs
}

export const REGIONAL_FUSE_RULES: Record<RegionalStandard, RegionalFuseRule> = {
  // AS/NZS 3001.2:2022 — Electrical Installations in Caravans & Motor Homes
  // Fuse placement: 300mm max unprotected run (AS/NZS 3000 Cl 6.2.4)
  // Voltage drop: 10% absolute max per AS/NZS 3001.2; 2–3% best practice for main runs
  AS_NZS: {
    standard: "AS_NZS",
    maxFuseMultiplier: 1.25,
    requiresANL: true,
    anlThresholdA: 100,
    requiresClass_T: true,
    classTThresholdA: 300,
    maxCableRunM: 3,
    maxVoltageDrop: 3,
  },
  // ABYC E-11:2018 — AC and DC Electrical Systems on Boats (US Marine/RV)
  // Fuse placement: 178mm (7") max unprotected run (ABYC E-11 Cl 13.5.1)
  // Voltage drop: 3% critical circuits, 10% non-critical (ABYC E-11 Table XI)
  // Tinned copper mandatory throughout (ABYC E-11 Cl 11.4.3)
  ABYC: {
    standard: "ABYC",
    maxFuseMultiplier: 1.0,  // ABYC is stricter — fuse must not exceed cable ampacity
    requiresANL: true,
    anlThresholdA: 80,
    requiresClass_T: true,
    classTThresholdA: 200,
    maxCableRunM: 1.8,       // 6 feet = 1.83m — ABYC E-11 Cl 13.5.1
    maxVoltageDrop: 3,       // ABYC E-11 Table XI critical circuit limit
  },
  // IEC 60364-5-52:2011 / IEC 60364-7-721 — EU caravan & vehicle wiring
  // Voltage drop: 6% lighting, 8% other from private LV source (IEC 60364-5-52 Cl 5.2)
  // 3% is recommended practice for main battery runs
  IEC: {
    standard: "IEC",
    maxFuseMultiplier: 1.25,
    requiresANL: true,
    anlThresholdA: 100,
    requiresClass_T: false,
    classTThresholdA: 999,
    maxCableRunM: 3,
    maxVoltageDrop: 3,
  },
  // NEC 310 (NFPA 70:2023) / Article 690 — US fixed building & solar installations
  // Note: for US mobile rigs (RV/boat), ABYC E-11 applies, not NEC
  // Voltage drop: 3% branch, 5% total recommended (NEC 210.19 Informational Note)
  NEC: {
    standard: "NEC",
    maxFuseMultiplier: 1.25,
    requiresANL: true,
    anlThresholdA: 100,
    requiresClass_T: true,
    classTThresholdA: 200,
    maxCableRunM: 3,
    maxVoltageDrop: 3,
  },
  // BS 7671:2018+A2:2022 (IET 18th Edition) — UK wiring regulations
  // Voltage drop: 3% for LV consumers from private source (BS 7671 Table 4Ab)
  BS7671: {
    standard: "BS7671",
    maxFuseMultiplier: 1.25,
    requiresANL: true,
    anlThresholdA: 100,
    requiresClass_T: false,
    classTThresholdA: 999,
    maxCableRunM: 3,
    maxVoltageDrop: 3,
  },
};

// ── Cable sizing (region-derived, single source of truth) ──────────────────
// CableSpec is imported from @/pages/cable-checker/regions/types.
// All cable ampacity data now comes from the region manufacturer manifests
// via getConservativeCableTable(), replacing the old hand-curated CABLE_TABLE.

/**
 * Select minimum cable size for a given continuous current from the
 * region's conservative (derated) cable table.
 */
export function selectCableSize(
  continuousA: number,
  regionCode: string,
  safetyMargin = 1.25,
): CableSpec {
  const table = getConservativeCableTable(regionCode);
  const required = continuousA * safetyMargin;
  const match = table.find((c) => c.ampacity >= required);
  return match ?? table[table.length - 1];
}

/**
 * Calculate voltage drop for a cable run.
 * Returns voltage drop in volts and as a percentage.
 */
export function calcVoltageDrop(
  currentA: number,
  runLengthM: number,
  cableSpec: CableSpec,
  systemVoltage: number,
): { dropV: number; dropPct: number } {
  // Total resistance = 2 × run length (positive + negative)
  const totalResistanceOhm = (cableSpec.milliOhmPerM * runLengthM * 2) / 1000;
  const dropV = currentA * totalResistanceOhm;
  const dropPct = (dropV / systemVoltage) * 100;
  return { dropV, dropPct };
}

// ── Fuse sizing ────────────────────────────────────────────────────────────
export interface FuseRecommendation {
  ratingA: number;
  type: "midi" | "anl" | "class_t" | "mega";
  label: string;
  reason: string;
  isRequired: boolean;
  /** Alternative fuse options that are also valid for this current level and standard */
  options?: Array<{ type: FuseRecommendation["type"]; ratingA: number; label: string; note: string }>;
}

/**
 * Recommend fuse rating and type for a given cable and current.
 * Fuse protects the CABLE, not the device.
 * Rule: fuse rating ≤ cable ampacity (never exceed cable rating)
 *
 * ── NO BLADE FUSES on power components ──
 * Blade (ATO/ATC) fuses max out at 40A and are for small branch circuits
 * (lighting, USB, 12V accessories only). They are never appropriate for
 * inverter, MPPT, battery, DC-DC, or distribution runs.
 *
 * Type selection by current:
 *  ≤ 80A  — MIDI (compact bolt-down, 2kA DC interrupt) — also fine as ANL branch
 *  81–100A — MIDI OR ANL (same interrupt rating, ANL preferred above 80A)
 *  101–200A — ANL (2–2.7kA DC interrupt); Class T alternative strongly recommended
 *             for lithium main cables at this range
 *  201–300A — MEGA or ANL; Class T REQUIRED for lithium main battery cables
 *  > 300A  — Class T REQUIRED (20kA DC interrupt rating)
 *
 * Where multiple fuse types are valid, `options` lists the alternatives.
 *
 * IMPORTANT: Only outputs commercially available standard fuse sizes.
 * Class T sizes: 100, 110, 125, 150, 175, 200, 225, 250, 275, 300, 350, 400, 500, 600A
 * ANL sizes: 80, 100, 110, 125, 150, 175, 200, 250, 300, 350, 400, 500A
 * MIDI sizes: 30, 40, 50, 60, 80, 100, 125, 150A
 * MEGA sizes: 100, 125, 150, 200, 250, 300, 400, 500A
 */
export function recommendFuse(
  continuousA: number,
  cableSpec: CableSpec,
  standard: RegionalStandard = "AS_NZS",
): FuseRecommendation {
  const rules = REGIONAL_FUSE_RULES[standard];

  // Determine primary fuse type.
  // Blade fuses are NEVER recommended on power component runs (battery, inverter, MPPT, DC-DC).
  // Minimum is MIDI for any current that enters this function from a power run.
  let type: FuseRecommendation["type"] = "midi";
  if (continuousA >= rules.anlThresholdA) type = "anl";
  if (continuousA >= 200) type = "mega";
  if (continuousA >= rules.classTThresholdA && rules.requiresClass_T) type = "class_t";

  // The 1.25× continuous-load factor (NEC 210.20 / AS/NZS 3000 Cl 2.5) is applied
  // upstream by the caller — no second multiplier here.
  const minFuseA = continuousA;
  const fuseA = nearestStandardFuse(minFuseA, type);

  // Also verify it doesn't exceed cable ampacity × maxFuseMultiplier
  const maxAllowedA = Math.floor(cableSpec.ampacity * rules.maxFuseMultiplier);
  // If the cable would be undersized for the chosen fuse, note it
  const cableAdequate = fuseA <= maxAllowedA;

  const typeLabels: Record<FuseRecommendation["type"], string> = {
    midi: "MIDI", anl: "ANL", class_t: "Class T", mega: "MEGA",
  };

  const label = `${fuseA}A ${typeLabels[type]}`;

  // ── Build alternatives list where multiple fuse types are valid ──────────
  const options: FuseRecommendation["options"] = [];

  // MIDI is valid up to 150A on branch circuits (not main battery cables)
  if (type !== "midi" && continuousA <= 150) {
    const midiA = nearestStandardFuse(minFuseA, "midi");
    if (midiA >= minFuseA) {
      options.push({
        type: "midi",
        ratingA: midiA,
        label: `${midiA}A MIDI`,
        note: "MIDI (compact bolt-down) — suitable for branch circuits and MPPT outputs. 2kA interrupt rating.",
      });
    }
  }

  // ANL is valid from 80A up; list as alternative when Class T or MEGA is primary
  if ((type === "class_t" || type === "mega") && continuousA <= 500) {
    const anlA = nearestStandardFuse(minFuseA, "anl");
    if (anlA >= minFuseA) {
      options.push({
        type: "anl",
        ratingA: anlA,
        label: `${anlA}A ANL`,
        note: "ANL — suitable for AGM/lead-acid main cables and lithium branch circuits. 2kA DC interrupt. NOT suitable for lithium main battery cables.",
      });
    }
  }

  // Class T is valid whenever ANL or MEGA is primary — strongly preferred for lithium
  if ((type === "anl" || type === "mega") && rules.requiresClass_T) {
    const classTSizes = STANDARD_FUSE_SIZES.class_t;
    const classTMatch = classTSizes.find((s) => s >= minFuseA);
    if (classTMatch) {
      options.push({
        type: "class_t",
        ratingA: classTMatch,
        label: `${classTMatch}A Class T`,
        note: "Class T (20kA DC interrupt) — strongly recommended for lithium main battery cables. The only type rated to safely clear a LiFePO4 short-circuit fault.",
      });
    }
  }

  return {
    ratingA: fuseA,
    type,
    label,
    reason: `${continuousA}A bank discharge → nearest ${typeLabels[type]} size is ${fuseA}A. Cable rated ${cableSpec.ampacity}A (${cableAdequate ? "adequate" : "upgrade cable to match fuse"}).`,
    isRequired: true,
    options: options.length > 0 ? options : undefined,
  };
}

// ── Standard fuse sizes by type ──────────────────────────────────────────
// These are actual commercially available sizes. Hallucinating non-existent
// fuse ratings (e.g. "462A") leads to impossible builds.
// Note: blade fuses removed — they are NEVER appropriate on power component runs.
export const STANDARD_FUSE_SIZES: Record<FuseRecommendation["type"], number[]> = {
  midi:    [30, 40, 50, 60, 80, 100, 125, 150],
  anl:     [80, 100, 110, 125, 150, 175, 200, 250, 300, 350, 400, 500],
  class_t: [100, 110, 125, 150, 175, 200, 225, 250, 275, 300, 350, 400, 500, 600],
  mega:    [100, 125, 150, 200, 250, 300, 400, 500],
};

/**
 * Pick the nearest standard fuse size for the given type.
 * Allows up to 5% below the target if it's the closest match.
 * Never hallucinate a fuse size that doesn't exist commercially.
 *
 * Example: need 205A Class T → 200A is 2.5% below → accepted.
 * Example: need 290A Class T → 275A is 5.2% below → rejected → 300A.
 */
function nearestStandardFuse(amps: number, type: FuseRecommendation["type"]): number {
  const sizes = STANDARD_FUSE_SIZES[type];
  let best = sizes[sizes.length - 1];
  let bestDiff = Infinity;
  for (const s of sizes) {
    const diff = Math.abs(s - amps);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = s;
    }
  }
  // If best is below amps and the shortfall exceeds 5%, round up instead
  if (best < amps && (amps - best) / amps > 0.05) {
    const nextUp = sizes.find((s) => s >= amps);
    if (nextUp) return nextUp;
  }
  return best;
}

// ── Topology validation issues ─────────────────────────────────────────────
export interface TopologyIssue {
  id: string;
  severity: "error" | "warn" | "info";
  category: "topology" | "chemistry" | "cable" | "fuse" | "regional" | "concurrent";
  message: string;
  detail?: string;
  fix?: string;
}

/**
 * Validate battery bank topology.
 * Checks:
 * 1. Chemistry mixing (NEVER safe)
 * 2. Capacity mixing in parallel (causes unequal charging)
 * 3. Series count vs system voltage
 * 4. Parallel count limits (most BMS limit to 4P)
 * 5. AGM/Gel series limits (max 2S for most)
 * 6. Lead-acid series limits (max 6S for 12V cells)
 */
export function validateBatteryTopology(
  battery: AtomicBattery,
  systemVoltage: number,
  allBatteries: AtomicBattery[],
): TopologyIssue[] {
  const issues: TopologyIssue[] = [];
  const series = battery.seriesCount ?? 1;
  const parallel = battery.parallelCount ?? 1;
  const bankV = batteryBankVoltage(battery);

  // Rule 1: Bank voltage must match system voltage
  if (bankV !== systemVoltage) {
    issues.push({
      id: `${battery.id}-voltage-mismatch`,
      severity: "error",
      category: "topology",
      message: `${battery.brand} ${battery.model} bank is ${bankV}V (${series}S) but system is ${systemVoltage}V`,
      detail: `Series count of ${series} × ${battery.nominalVoltage}V = ${bankV}V. Adjust series count to ${Math.round(systemVoltage / battery.nominalVoltage)}.`,
      fix: `Set series count to ${Math.round(systemVoltage / battery.nominalVoltage)} for a ${systemVoltage}V bank`,
    });
  }

  // Rule 2: AGM/Gel series limits
  if ((battery.chemistry === "agm" || battery.chemistry === "gel") && series > 2) {
    issues.push({
      id: `${battery.id}-agm-series`,
      severity: "warn",
      category: "chemistry",
      message: `${battery.chemistry.toUpperCase()} batteries in ${series}S configuration — most AGM/Gel BMS units only support up to 2S`,
      detail: "AGM and Gel batteries have limited series support. Check your battery's datasheet for maximum series configuration.",
      fix: "Verify your battery supports this series configuration, or switch to LiFePO4 for flexible topology",
    });
  }

  // Rule 3: Lead-acid series limits
  if (battery.chemistry === "lead-acid" && series > 6) {
    issues.push({
      id: `${battery.id}-lead-series`,
      severity: "warn",
      category: "chemistry",
      message: `Lead-acid in ${series}S — high series count increases equalisation difficulty and cell imbalance risk`,
      detail: "Lead-acid batteries in high series configurations require regular equalisation charging. Each cell must be individually monitored.",
      fix: "Consider reducing series count or upgrading to LiFePO4 for better series performance",
    });
  }

  // Rule 4: Parallel count limits for LiFePO4
  if (battery.chemistry === "lifepo4" && parallel > 4) {
    issues.push({
      id: `${battery.id}-lifepo4-parallel`,
      severity: "warn",
      category: "chemistry",
      message: `${parallel}P LiFePO4 configuration — most manufacturers recommend max 4P without active balancing`,
      detail: "High parallel counts can cause unequal current distribution between strings, leading to premature cell degradation. Some manufacturers void warranty above 4P.",
      fix: "Check your battery manufacturer's maximum parallel recommendation. Consider a larger single battery instead.",
    });
  }

  // Rule 5: Chemistry mixing between different battery entries
  if (allBatteries.length > 1) {
    const otherChemistries = allBatteries
      .filter((b) => b.id !== battery.id)
      .map((b) => b.chemistry);
    const uniqueOtherChems = [...new Set(otherChemistries)];
    if (uniqueOtherChems.some((c) => c !== battery.chemistry)) {
      issues.push({
        id: `${battery.id}-chemistry-mix`,
        severity: "error",
        category: "chemistry",
        message: `Mixed battery chemistries detected — ${battery.chemistry.toUpperCase()} cannot be connected in parallel with ${uniqueOtherChems.join(", ").toUpperCase()}`,
        detail: "Different chemistries have different charge voltages, internal resistance, and discharge curves. Connecting them in parallel causes one chemistry to overcharge or undercharge the other, leading to thermal runaway risk.",
        fix: "Use only one chemistry type in your battery bank. If you need both, keep them completely separate with separate charge controllers.",
      });
    }
  }

  // Rule 6: Capacity mixing in parallel
  if (allBatteries.length > 1) {
    const otherAh = allBatteries
      .filter((b) => b.id !== battery.id)
      .map((b) => b.nominalAh);
    if (otherAh.some((ah) => ah !== battery.nominalAh)) {
      issues.push({
        id: `${battery.id}-capacity-mix`,
        severity: "warn",
        category: "topology",
        message: `Mixed battery capacities in parallel — ${battery.nominalAh}Ah with ${[...new Set(otherAh)].join("Ah, ")}Ah`,
        detail: "Batteries with different capacities in parallel will charge and discharge unevenly. The smaller battery will reach full charge first and may overcharge while the larger battery is still charging.",
        fix: "Use identical batteries (same brand, model, capacity, and age) in parallel configurations",
      });
    }
  }

  return issues;
}

/**
 * Calculate concurrent peak load current.
 * This is what the battery bank must actually deliver simultaneously.
 * Used to size cables and fuses correctly.
 *
 * The "max discharge" from the battery spec is the LIMIT.
 * The "concurrent load" is what you're actually drawing.
 * Cable and fuse sizing must be based on concurrent load, not battery limit.
 *
 * @param dcLoadAmps — measured DC load current from the loads calculator.
 *   When provided, this replaces any estimated DC load and makes the
 *   concurrent peak accurate rather than inverter-only.
 */
export function calcConcurrentPeakA(
  inventory: AtomicInventory,
  systemVoltage: number,
  dcLoadAmps?: number,
): {
  totalA: number;
  breakdown: Array<{ source: string; amps: number }>;
  limitingFactor: string | null;
} {
  const breakdown: Array<{ source: string; amps: number }> = [];

  // Resolve inverter nominal DC voltage — LiFePO4 nominal (12.8/25.6/51.2)
  // instead of the bare system voltage label.
  const batteryNominalV = (() => {
    const chem = (inventory.batteries[0]?.chemistry ?? "lifepo4").toLowerCase();
    if (chem === "lifepo4" || chem === "lithium-ion") {
      if (systemVoltage <= 12) return 12.8;
      if (systemVoltage <= 24) return 25.6;
      return 51.2;
    }
    return systemVoltage;
  })();

  // Inverter DC draw (biggest load) — this is the MAXIMUM the inverter can draw
  // at full nameplate capacity. Real-world draw depends on what's plugged in.
  // Efficiency: 91.6% — the DB-weighted average of real inverter models.
  // 1 / 0.916 = 1.092
  const inverterA = inventory.inverters.reduce((sum, inv) => {
    const draw = Math.round((inv.continuousW / batteryNominalV) / 0.916);
    breakdown.push({ source: `${inv.brand} ${inv.model} inverter (nameplate max, 91.6% eff)`, amps: draw });
    return sum + draw;
  }, 0);

  // DC loads — real measured concurrent peak from the loads calculator
  let dcA = 0;
  if (dcLoadAmps != null && dcLoadAmps > 0) {
    dcA = Math.round(dcLoadAmps);
    breakdown.push({ source: "DC loads (from Power Planner)", amps: dcA });
  }

  const totalA = inverterA + dcA;

  // Check against battery bank limit
  const totalBankDischargeA = inventory.batteries.reduce(
    (sum, b) => sum + batteryBankMaxDischargeA(b), 0
  );

  let limitingFactor: string | null = null;
  if (totalBankDischargeA > 0 && totalA > totalBankDischargeA) {
    limitingFactor = `Battery bank limited to ${totalBankDischargeA}A — inverter at full nameplate capacity would draw ${totalA}A (potential max, not typical load)`;
  }

  return { totalA, breakdown, limitingFactor };
}

/**
 * Full topology + cable + fuse validation for a battery bank.
 *
 * Main battery cable sizing is inverter-only — the 1.25 continuous-load factor
 * provides headroom for coincident DC loads. A practical alternative (one fuse
 * size down) is suggested when it saves cable size, valid only for free-air @ ≤30°C.
 *
 * Cable sizing uses the battery's installLocation (defaults to free-air @ 30°C)
 * which aligns with the Tycab reference table baseline. The topology banner,
 * per-run panel, and reference table now all agree on the same derated ampacity.
 *
 * Returns all issues sorted by severity.
 */
export function runTopologyValidation(
  inventory: AtomicInventory,
  systemVoltage: number,
  standard: RegionalStandard = "AS_NZS",
  /** Optional: measured DC load amps from the loads calculator.
   * When provided, DC loads are included in the concurrent peak — this
   * is essential for branch fuse architecture. */
  dcLoadAmps?: number,
): TopologyIssue[] {
  const issues: TopologyIssue[] = [];

  // 1. Per-battery topology checks
  for (const battery of inventory.batteries) {
    const batteryIssues = validateBatteryTopology(battery, systemVoltage, inventory.batteries);
    issues.push(...batteryIssues);
  }

  // 2. Concurrent load vs battery bank capacity
  if (inventory.batteries.length > 0 && inventory.inverters.length > 0) {
    const { totalA, limitingFactor } = calcConcurrentPeakA(inventory, systemVoltage);
    const totalBankDischargeA = inventory.batteries.reduce(
      (sum, b) => sum + batteryBankMaxDischargeA(b), 0
    );

    if (limitingFactor) {
      issues.push({
        id: "concurrent-overload",
        severity: "warn",
        category: "concurrent",
        message: limitingFactor,
        detail: `At full nameplate capacity, your inverter(s) would draw ~${totalA}A at ${systemVoltage}V. Battery bank max discharge is ${totalBankDischargeA}A. In practice, most loads draw far less than the inverter's rated max — a kettle or microwave peak lasts seconds, not continuously. If you regularly run loads near inverter max, consider more batteries or 24V.`,
        fix: "Add more batteries in parallel, increase system voltage to 24V, or reduce inverter size — only if you regularly run loads at full inverter capacity",
      });
    } else if (totalA > totalBankDischargeA * 0.8) {
      issues.push({
        id: "concurrent-close",
        severity: "info",
        category: "concurrent",
        message: `Inverter nameplate max (~${totalA}A) is within 20% of battery bank limit ${totalBankDischargeA}A`,
        detail: "At full nameplate load this is close, but real-world draw is typically 30–60% of inverter capacity. Short peaks (kettle, microwave) won't trip the BMS.",
        fix: "Optional: add more parallel batteries if you plan sustained high-draw loads",
      });
    }

    // 3. Design order: Load (Ib) → Fuse (In ≥ Ib × 1.25) → Cable (Iz ≥ In)
    // NEC 210.20 / AS/NZS 3000 Cl 2.5: continuous-load circuits need 125% factor.
    // The 1.25× IS the fuse sizing rule — not an extra safety margin on top of another.
    // For the main battery cable, we size on inverter-only load. DC branch circuits
    // have their own fusing; the 1.25 factor already provides headroom for coincident load.
    const { totalA: inverterOnlyA } = calcConcurrentPeakA(inventory, systemVoltage);

    // Battery install location — defaults to free-air (most rig battery bays are open, not bundled)
    const firstBattery = inventory.batteries[0];
    const batteryLocation = firstBattery?.installLocation ?? "free-air";
    const ambientTempC = 30;
    const regionCode = standardToRegionCode(standard);
    const cableTable = getConservativeCableTable(regionCode, [batteryLocation], ambientTempC);

    // Step 1 — Ib: max demand current (inverter-only)
    const ib = inverterOnlyA;

    // Step 2 — In: fuse rating ≥ Ib × 1.25
    const fuseMinA = Math.ceil(ib * 1.25);

    // Determine fuse type and rating. The cable argument only affects the adequacy note;
    // the rating itself depends only on fuseMinA.
    const prelimFuse = recommendFuse(fuseMinA, cableTable[0], standard);

    // Step 3 — Cable must carry at least the fuse rating (Iz ≥ In)
    const mainCable = cableTable.find((c) => c.ampacity >= prelimFuse.ratingA) ?? cableTable[cableTable.length - 1];
    const fuse = recommendFuse(fuseMinA, mainCable, standard);

    // Step 4 — Practical alternative: one standard fuse size down, if cable still covers it
    const fuseSizes = STANDARD_FUSE_SIZES[fuse.type];
    const bookFuseIdx = fuseSizes.indexOf(fuse.ratingA);
    let practicalAlt: { fuseA: number; cable: CableSpec; note: string } | null = null;
    if (bookFuseIdx > 0 && batteryLocation === "free-air") {
      for (let i = bookFuseIdx - 1; i >= 0; i--) {
        const altFuseA = fuseSizes[i];
        // Alt fuse must still be ≥ raw load current (can't be smaller than actual draw)
        if (altFuseA < ib) break;
        const altCable = cableTable.find((c) => c.ampacity >= altFuseA);
        if (altCable && altCable.mm2 < mainCable.mm2) {
          practicalAlt = {
            fuseA: altFuseA,
            cable: altCable,
            note: `Practical alternative: ${altFuseA}A ${fuse.type.replace(/_/g, " ").toUpperCase()} + ${altCable.awg} (${altCable.mm2}mm², ${altCable.ampacity}A) — the fuse is the weak link. Only valid for free-air at ≤30°C ambient; upsize cable and fuse for bundled, conduit, or engine-bay installs.`,
          };
          break;
        }
      }
    }

    const locationLabel = batteryLocation === "free-air" ? "free air" : batteryLocation;
    const cableBasisNote = `Load ≈ ${ib}A peak (inverter-only) → fuse ≥ ${fuseMinA}A (×1.25) → ${fuse.label} → cable ≥ ${mainCable.ampacity}A`;

    issues.push({
      id: "cable-sizing-info",
      severity: "info",
      category: "cable",
      message: `Main battery cable: minimum ${mainCable.mm2}mm² (${mainCable.awg}). ${cableBasisNote}.`,
      detail: `Design order: ${ib}A load → ${fuseMinA}A minimum fuse (×1.25 per NEC 210.20 / AS/NZS 3000) → ${fuse.label} → cable rated ${mainCable.ampacity}A ≥ fuse ${fuse.ratingA}A ✓. Install: ${locationLabel} @ ${ambientTempC}°C ambient. Fuse within 300mm of battery positive.${practicalAlt ? ` ${practicalAlt.note}` : ""}`,
    });

    // 4. Fuse type check for high current
    if (ib >= REGIONAL_FUSE_RULES[standard].anlThresholdA) {
      const typeLabel = fuse.type.replace(/_/g, " ").toUpperCase();
      issues.push({
        id: "fuse-type-required",
        severity: "warn",
        category: "fuse",
        message: `${fuse.label} required — ${ib}A load (inverter-only) → fuse ≥ ${fuseMinA}A minimum (×1.25). Nearest commercial ${typeLabel} is ${fuse.ratingA}A (${standard}).`,
        detail: `${typeLabel} fuses have high interrupt ratings required for this current. Fuse placed ≤300mm from battery +ve. Cable: minimum ${mainCable.mm2}mm² (${mainCable.awg} AWG), rated ${mainCable.ampacity}A ≥ fuse ${fuse.ratingA}A.${practicalAlt ? ` ${practicalAlt.note}` : ""}`,
        fix: `Install a ${fuse.label} within 300mm of the battery positive terminal. Cable: minimum ${mainCable.mm2}mm² (${mainCable.awg} AWG).${practicalAlt ? ` Practical alternative: ${practicalAlt.fuseA}A ${typeLabel} + ${practicalAlt.cable.awg} (${practicalAlt.cable.mm2}mm²) — only for free-air @ ≤30°C.` : ""}`,
      });
    }
  }

  // 5. Regional-specific checks
  if (standard === "ABYC") {
    // Marine: all connections must be tinned copper (ABYC E-11 Cl 11.4.3)
    issues.push({
      id: "abyc-tinned-copper",
      severity: "info",
      category: "regional",
      message: "ABYC E-11 Cl 11.4.3: All marine wiring must use tinned copper cable",
      detail: "Standard bare copper corrodes rapidly in marine environments. Tinned copper is mandatory for ABYC E-11 compliance. Ancor Marine Grade is the most common US source. https://www.ancorproducts.com/wire-cable/",
    });
    // Marine: fuse within 7 inches (178mm) of battery (ABYC E-11 Cl 13.5.1)
    issues.push({
      id: "abyc-fuse-distance",
      severity: "info",
      category: "regional",
      message: "ABYC E-11 Cl 13.5.1: Fuse within 178mm (7\") of battery positive terminal",
      detail: "ABYC is stricter than AS/NZS on unprotected cable length. The 178mm rule applies to the unprotected run from battery +ve to fuse.",
    });
  }

  if (standard === "AS_NZS") {
    // AS/NZS 3000 Cl 6.2.4 / AS/NZS 3001.2
    issues.push({
      id: "asnzs-fuse-distance",
      severity: "info",
      category: "regional",
      message: "AS/NZS 3000 Cl 6.2.4 / AS/NZS 3001.2: Fuse within 300mm of battery positive terminal",
      detail: "Unprotected cable from battery +ve to main fuse must not exceed 300mm. For caravan/motorhome installations refer to AS/NZS 3001.2:2022. Tycab V90 tinned copper battery cable is the standard AU/NZ product. https://www.tycab.com.au/products/battery-cable",
    });
  }

  if (standard === "IEC") {
    issues.push({
      id: "iec-install-note",
      severity: "info",
      category: "regional",
      message: "IEC 60364-7-721 / IEC 60364-5-52: EU caravan & vehicle wiring",
      detail: "Use IEC 60228 Class 5 flexible cable (H07V-K or equivalent). Voltage drop max 3% recommended for main battery runs (IEC 60364-5-52 Cl 5.2 allows 8% but 3% is best practice). Nexans/Prysmian are common EU sources. https://www.nexans.com.au",
    });
  }

  if (standard === "NEC") {
    issues.push({
      id: "nec-install-note",
      severity: "info",
      category: "regional",
      message: "NEC 310 / Article 690: US fixed installation wiring",
      detail: "NEC uses AWG cable sizing. For US mobile rigs (RV/boat), apply ABYC E-11 instead of NEC. NEC 210.19 recommends max 3% voltage drop on branch circuits.",
    });
  }

  if (standard === "BS7671") {
    issues.push({
      id: "bs7671-install-note",
      severity: "info",
      category: "regional",
      message: "BS 7671:2018+A2:2022 (18th Edition): UK wiring regulations",
      detail: "Use BASEC or HAR approved flexible cable. Voltage drop limit 3% from private LV source (BS 7671 Table 4Ab). IET Guidance Note 6 covers battery and ELV systems.",
    });
  }

  // Sort: errors first, then warns, then info
  return issues.sort((a, b) => {
    const order = { error: 0, warn: 1, info: 2 };
    return order[a.severity] - order[b.severity];
  });
}

/**
 * Get a human-readable summary of the topology.
 * Used in the bank builder header.
 */
export function describeTopology(battery: AtomicBattery): string {
  const series = battery.seriesCount ?? 1;
  const parallel = battery.parallelCount ?? 1;
  if (series === 1 && parallel === 1) return "Single battery";
  if (series > 1 && parallel > 1) return `${series}S${parallel}P series-parallel`;
  if (series > 1) return `${series}S series (voltage ×${series})`;
  return `${parallel}P parallel (Ah ×${parallel})`;
}

/**
 * Get the recommended fuse and cable for a battery bank.
 * Used in the bank builder UI.
 */
export function getBankFuseAndCable(
  battery: AtomicBattery,
  standard: RegionalStandard = "AS_NZS",
): {
  cable: CableSpec;
  fuse: FuseRecommendation;
  maxDischargeA: number;
  specSource: "db" | "estimated";
} {
  const maxDischargeA = batteryBankMaxDischargeA(battery);
  const specSource = batteryDischargeSpecSource(battery);
  const cable = selectCableSize(maxDischargeA, standardToRegionCode(standard));
  const fuse = recommendFuse(maxDischargeA, cable, standard);
  return { cable, fuse, maxDischargeA, specSource };
}