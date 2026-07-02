/**
 * rigAwareRecommendations.ts
 *
 * Rig-aware recommendation logic.
 *
 * Core principle: recommendations must respect the PHYSICAL rig, not just
 * the electrical math. A 200Ah battery recommendation is meaningless if it
 * doesn't fit under the seat, and a 600W solar recommendation is wasteful
 * if the roof is only 2m long.
 *
 * What this module handles:
 *   1. Battery topology — 1×200 vs 2×100 vs 4×50 with pros/cons
 *   2. Discharge coupling — inverter max draw determines battery C-rate need
 *   3. Vehicle-specific charger ecosystems — van gets DCC50S, 4WD gets BCDC
 *   4. Shade risk factors — parallel vs series, bypass diode quality
 *   5. Ecosystem nudging — suggest staying in brand ecosystem
 */

import type { AtomicInventory, AtomicBattery, AtomicInverter } from "./atomicComponents";
import { batteryBankMaxDischargeA, inverterDcDrawA, batteryTotalAh, batteryBankVoltage } from "./atomicComponents";

// ── Battery Topology ────────────────────────────────────────────────────

export interface BatteryTopologyOption {
  id: string;
  label: string;
  units: number;
  unitAh: number;
  unitVoltage: number;
  wiring: "parallel" | "series" | "series-parallel";
  seriesCount: number;
  parallelCount: number;
  totalAh: number;
  bankVoltage: number;
  /** Estimated max discharge for this topology (A) — assumes 1C per unit */
  estimatedMaxDischargeA: number;
  pros: string[];
  cons: string[];
  /** How well this fits common rig locations */
  fitmentScore: number; // 0-100
  fitmentNotes: string;
}

/**
 * Generate valid battery topology options for a target Ah at a given voltage.
 *
 * For 12V: all parallel (1×, 2×, 3×, 4×)
 * For 24V: series pairs of 12V, or single 24V units
 */
export function generateTopologyOptions(
  targetAh: number,
  systemVoltage: number,
  chemistry: "lifepo4" | "agm" | "gel" | "lead-acid" = "lifepo4",
): BatteryTopologyOption[] {
  const options: BatteryTopologyOption[] = [];

  // Option 1: Single unit (if available in this voltage)
  // Most LiFePO4 come in 12V or 24V blocks
  if (systemVoltage === 12) {
    // 1× big battery
    options.push({
      id: "1x-single",
      label: `1× ${Math.round(targetAh)}Ah`,
      units: 1,
      unitAh: Math.round(targetAh),
      unitVoltage: 12,
      wiring: "parallel",
      seriesCount: 1,
      parallelCount: 1,
      totalAh: Math.round(targetAh),
      bankVoltage: 12,
      estimatedMaxDischargeA: Math.round(targetAh * 1.0),
      pros: ["Simplest wiring — one BMS, one set of cables", "No cell balancing issues between units", "Often cheaper per Ah than multiple smaller units"],
      cons: ["Single point of failure — if the BMS trips, whole bank goes down", "Large physical unit may not fit tight spaces", "Harder to lift/install (20–30kg for 200–300Ah)"],
      fitmentScore: 60,
      fitmentNotes: "One large block. Check height/width/depth against your battery box.",
    });

    // 2× parallel
    if (targetAh >= 100) {
      const unitAh = Math.round(targetAh / 2);
      options.push({
        id: "2x-parallel",
        label: `2× ${unitAh}Ah parallel`,
        units: 2,
        unitAh,
        unitVoltage: 12,
        wiring: "parallel",
        seriesCount: 1,
        parallelCount: 2,
        totalAh: unitAh * 2,
        bankVoltage: 12,
        estimatedMaxDischargeA: Math.round(unitAh * 2 * 1.0),
        pros: ["Two smaller units are easier to lift and position", "Can split across different locations (e.g. under two seats)", "Often cheaper per Ah than single large unit"],
        cons: [
          "NOT true redundancy — if one BMS trips, the other battery takes ALL load current, which may overload it",
          "Parallel batteries can circulate current between them if voltages differ even slightly",
          "MUST be identical brand, model, age, and capacity — mixing is dangerous",
          "Two BMS units = two monitoring points, more complexity",
        ],
        fitmentScore: 85,
        fitmentNotes: "Two slim units fit under seats, in side cavities, or split front/rear. But they must be IDENTICAL — same brand, model, purchase date.",
      });
    }

    // 3× parallel
    if (targetAh >= 150) {
      const unitAh = Math.round(targetAh / 3);
      if (unitAh >= 50) {
        options.push({
          id: "3x-parallel",
          label: `3× ${unitAh}Ah parallel`,
          units: 3,
          unitAh,
          unitVoltage: 12,
          wiring: "parallel",
          seriesCount: 1,
          parallelCount: 3,
          totalAh: unitAh * 3,
          bankVoltage: 12,
          estimatedMaxDischargeA: Math.round(unitAh * 3 * 1.0),
          pros: ["Three small units extremely flexible for fitment", "Individual units light enough to carry (<15kg each)"],
          cons: [
            "Busbar wiring more complex — every connection is a failure point",
            "Three BMS units to monitor",
            "Current imbalance risk increases with each additional parallel unit",
            "MUST all be identical — any mismatch causes circulating currents",
          ],
          fitmentScore: 75,
          fitmentNotes: "Three small blocks fit awkward spaces — under drawers, in wheel arches, etc. Only recommended if all units are identical.",
        });
      }
    }

    // 4× parallel
    if (targetAh >= 200) {
      const unitAh = Math.round(targetAh / 4);
      if (unitAh >= 50) {
        options.push({
          id: "4x-parallel",
          label: `4× ${unitAh}Ah parallel`,
          units: 4,
          unitAh,
          unitVoltage: 12,
          wiring: "parallel",
          seriesCount: 1,
          parallelCount: 4,
          totalAh: unitAh * 4,
          bankVoltage: 12,
          estimatedMaxDischargeA: Math.round(unitAh * 4 * 1.0),
          pros: ["Each unit very light and compact", "Can distribute weight across rig"],
          cons: [
            "Complex busbar required",
            "Four BMS units = significant monitoring overhead",
            "Current imbalance risk is highest with 4+ parallel units",
            "Many connection points to keep tight — every bolt matters",
            "MUST all be identical brand, model, age — no exceptions",
          ],
          fitmentScore: 50,
          fitmentNotes: "Good for boats/caravans with multiple storage bays. Avoid for vans with limited space. All units must be identical.",
        });
      }
    }
  }

  if (systemVoltage === 24) {
    // Option: 1× 24V unit
    options.push({
      id: "1x-24v",
      label: `1× ${Math.round(targetAh)}Ah 24V`,
      units: 1,
      unitAh: Math.round(targetAh),
      unitVoltage: 24,
      wiring: "parallel",
      seriesCount: 1,
      parallelCount: 1,
      totalAh: Math.round(targetAh),
      bankVoltage: 24,
      estimatedMaxDischargeA: Math.round(targetAh * 1.0),
      pros: ["Simplest 24V setup — no series wiring", "Native 24V means half the current of 12V for same power", "One BMS, one monitoring point"],
      cons: ["24V LiFePO4 blocks are less common and pricier", "Heavier single unit", "If BMS trips, whole system down"],
      fitmentScore: 55,
      fitmentNotes: "24V blocks are taller/wider than 12V. Verify your battery tray height.",
    });

    // Option: 2× 12V in series
    options.push({
      id: "2x-12v-series",
      label: `2× ${Math.round(targetAh)}Ah 12V in series`,
      units: 2,
      unitAh: Math.round(targetAh),
      unitVoltage: 12,
      wiring: "series",
      seriesCount: 2,
      parallelCount: 1,
      totalAh: Math.round(targetAh),
      bankVoltage: 24,
      estimatedMaxDischargeA: Math.round(targetAh * 1.0),
      pros: ["Uses common 12V batteries — more choice, better prices", "Half the current = thinner cables, less voltage drop", "If one battery fails, you can temporarily run on 12V"],
      cons: ["MUST be identical batteries (same brand, age, capacity)", "Series wiring — if one unit has weak cells, whole bank suffers", "No redundancy — one failure = 0V output"],
      fitmentScore: 80,
      fitmentNotes: "Two 12V units side-by-side is the most common 24V configuration.",
    });

    // Option: 2× 24V in parallel (if target is large)
    if (targetAh >= 100) {
      const unitAh = Math.round(targetAh / 2);
      options.push({
        id: "2x-24v-parallel",
        label: `2× ${unitAh}Ah 24V parallel`,
        units: 2,
        unitAh,
        unitVoltage: 24,
        wiring: "parallel",
        seriesCount: 1,
        parallelCount: 2,
        totalAh: unitAh * 2,
        bankVoltage: 24,
        estimatedMaxDischargeA: Math.round(unitAh * 2 * 1.0),
        pros: ["Redundancy at 24V — lose one, still have half capacity", "Each unit lighter than a single large 24V block"],
        cons: ["24V parallel requires careful BMS balancing", "Less common configuration — fewer setup guides"],
        fitmentScore: 65,
        fitmentNotes: "Good for large 24V systems. Check that both units have compatible BMS.",
      });
    }
  }

  // Sort by fitment score descending
  return options.sort((a, b) => b.fitmentScore - a.fitmentScore);
}

// ── Discharge Coupling ─────────────────────────────────────────────────

export interface DischargeRequirement {
  /** Max DC current the inverter(s) will draw from battery at full load (A) */
  inverterDrawA: number;
  /** Max DC current from all DC loads combined (A) */
  dcLoadDrawA: number;
  /** Total discharge required from battery bank (A) */
  totalRequiredA: number;
  /** What the current battery bank can deliver (A) — null if no battery */
  bankCanDeliverA: number | null;
  /** Shortfall — positive means battery can't handle it */
  shortfallA: number;
  /** Whether this is a critical issue */
  isCritical: boolean;
  /** Human explanation of the coupling */
  explanation: string;
}

/**
 * Calculate how much discharge the battery bank must handle.
 *
 * This is the KEY coupling: inverter wattage → DC amperage → battery requirement.
 * A 3000W inverter at 12V needs ~275A. A single 100Ah LiFePO4 can only do ~100A.
 * You need either 1× 300Ah+ or 3× 100Ah in parallel.
 */
export function calculateDischargeRequirement(
  inventory: AtomicInventory,
  systemVoltage: number,
  peakDcLoadWatts: number = 0,
): DischargeRequirement {
  const inverters = inventory.inverters;

  // Sum inverter DC draw
  const inverterDrawA = inverters.reduce(
    (sum, inv) => sum + inverterDcDrawA(inv, systemVoltage),
    0,
  );

  // DC loads directly from battery (not through inverter)
  const dcLoadDrawA = Math.round((peakDcLoadWatts / systemVoltage) * 1.05);

  const totalRequiredA = inverterDrawA + dcLoadDrawA;

  const bankCanDeliverA = inventory.batteries.length > 0
    ? inventory.batteries.reduce((sum, b) => sum + batteryBankMaxDischargeA(b), 0)
    : null;

  const shortfallA = bankCanDeliverA != null ? Math.max(0, totalRequiredA - bankCanDeliverA) : 0;
  const isCritical = shortfallA > 0;

  let explanation: string;
  if (inverters.length === 0) {
    explanation = `No inverter selected. DC loads only need ${dcLoadDrawA}A. Battery sizing is driven purely by capacity needs.`;
  } else if (bankCanDeliverA == null) {
    explanation = `Your ${inverters.map((i) => `${i.continuousW}W`).join(" + ")} inverter${inverters.length > 1 ? "s" : ""} will pull ~${inverterDrawA}A from the battery at full load. You haven't selected a battery yet.`;
  } else if (isCritical) {
    explanation = `Your inverter${inverters.length > 1 ? "s" : ""} draw ~${inverterDrawA}A + DC loads ${dcLoadDrawA}A = ${totalRequiredA}A total. Your battery bank handles ~${bankCanDeliverA}A. You're ${shortfallA}A short — the BMS will trip on heavy loads.`;
  } else {
    const headroom = bankCanDeliverA - totalRequiredA;
    explanation = `Your inverter${inverters.length > 1 ? "s" : ""} draw ~${inverterDrawA}A + DC loads ${dcLoadDrawA}A = ${totalRequiredA}A. Your bank handles ~${bankCanDeliverA}A — ${headroom}A headroom.`;
  }

  return {
    inverterDrawA,
    dcLoadDrawA,
    totalRequiredA,
    bankCanDeliverA,
    shortfallA,
    isCritical,
    explanation,
  };
}

/**
 * Recommend minimum battery Ah based on discharge requirement.
 *
 * If the user wants a 3000W inverter at 12V, they need 275A+ discharge.
 * At 1C LiFePO4, that's 275Ah minimum. The capacity recommendation
 * must be the MAX of (dailyWh-based) and (discharge-based).
 */
export function recommendBatteryAhForDischarge(
  dailyWhBasedAh: number,
  requiredDischargeA: number,
  chemistry: "lifepo4" | "agm" | "gel" | "lead-acid" = "lifepo4",
  topologyPreference: "single" | "parallel" | null = null,
): { minAh: number; drivenBy: "capacity" | "discharge"; note: string } {
  // C-rate: LiFePO4 ~1C, AGM ~0.3C, Gel ~0.2C, Lead ~0.1C
  const cRate = chemistry === "lifepo4" ? 1.0 : chemistry === "agm" ? 0.3 : chemistry === "gel" ? 0.2 : 0.1;

  // For parallel topologies, discharge adds across units
  // Single unit must handle all the current itself
  const dischargeMinAh = topologyPreference === "parallel"
    ? Math.ceil(requiredDischargeA / cRate / 2) * 2 // Two units share
    : Math.ceil(requiredDischargeA / cRate);

  const minAh = Math.max(dailyWhBasedAh, dischargeMinAh);
  const drivenBy = minAh === dischargeMinAh ? "discharge" : "capacity";

  const note = drivenBy === "discharge"
    ? `Sized for ${requiredDischargeA}A discharge at ${cRate}C — your inverter demands it`
    : `Sized for ${dailyWhBasedAh}Ah capacity — your daily loads drive this`;

  return { minAh, drivenBy, note };
}

// ── Vehicle-Specific Charger Recommendations ───────────────────────────

export interface ChargerModelRecommendation {
  brand: string;
  model: string;
  outputA: number;
  /** Why this model for this rig */
  why: string;
  /** Vehicle types this is ideal for */
  idealFor: string[];
  /** Key feature that matters */
  keyFeature: string;
  /** Approximate price tier */
  priceTier: "budget" | "mid" | "premium";
  /** Whether it supports smart alternators */
  smartAltCompatible: boolean;
  /** If true, this is a "safe default" when we don't know the vehicle */
  isDefault?: boolean;
}

/**
 * Vehicle-specific charger model recommendations.
 *
 * These are REAL products that exist in the Australian market.
 * The mapping is: systemType + brandAffinity + vehicleMake → specific model.
 *
 * Vehicle make is used to detect smart alternator likelihood and recommend
 * the right charger for that specific vehicle's alternator profile.
 */
export function getVehicleChargerRecommendations(
  systemType: string,
  preferredBrands: string[],
  hasSmartAlternator: boolean = false,
  vehicleMake?: string,
  vehicleModel?: string,
): ChargerModelRecommendation[] {
  // Detect smart alternator from vehicle make if not explicitly set
  const smartAlt = hasSmartAlternator || detectSmartAlternatorFromVehicle(vehicleMake, vehicleModel);
  const recommendations: ChargerModelRecommendation[] = [];

  // ── Van / Campervan ──────────────────────────────────────────────────
  if (["van", "campervan", "motorhome"].includes(systemType)) {
    if (preferredBrands.some((b) => b.toLowerCase().includes("redarc"))) {
      recommendations.push({
        brand: "Redarc",
        model: "BCDC1225D",
        outputA: 25,
        why: "The BCDC1225D is the van standard — compact, ignition-triggered, and handles smart alternators natively. Fits under seats or in electrical bays.",
        idealFor: ["van", "campervan", "motorhome"],
        keyFeature: "Dual input (solar + alternator) — one box does both",
        priceTier: "premium",
        smartAltCompatible: true,
      });
    }
    if (preferredBrands.some((b) => b.toLowerCase().includes("victron"))) {
      recommendations.push({
        brand: "Victron",
        model: "Orion-Tr Smart 12|12-30",
        outputA: 30,
        why: "Victron's Orion-Tr Smart is Bluetooth-enabled, ignition-sense capable, and pairs perfectly with Victron batteries and MPPTs for a unified monitoring ecosystem.",
        idealFor: ["van", "campervan", "motorhome"],
        keyFeature: "Bluetooth + VE.Smart networking — one app sees everything",
        priceTier: "mid",
        smartAltCompatible: true,
      });
    }
    if (preferredBrands.some((b) => b.toLowerCase().includes("renogy"))) {
      recommendations.push({
        brand: "Renogy",
        model: "DCC50S",
        outputA: 50,
        why: "The DCC50S is a 12V 50A dual-input DC-DC with MPPT built-in. It's the popular budget choice for van builds — one device handles alternator + solar up to 400W.",
        idealFor: ["van", "campervan"],
        keyFeature: "Dual input DC-DC + MPPT in one unit — saves space and wiring",
        priceTier: "budget",
        smartAltCompatible: true,
      });
    }
    if (preferredBrands.some((b) => b.toLowerCase().includes("enerdrive"))) {
      recommendations.push({
        brand: "Enerdrive",
        model: "EN3DC40+",
        outputA: 40,
        why: "Enerdrive's 40A DC-DC is ignition-sense ready and works with their ePRO monitor for a unified Enerdrive ecosystem. Popular in premium van builds.",
        idealFor: ["van", "campervan", "motorhome"],
        keyFeature: "Ignition sense + temp compensation — protects your lithium in hot engine bays",
        priceTier: "premium",
        smartAltCompatible: true,
      });
    }
    if (preferredBrands.some((b) => b.toLowerCase().includes("bmpro"))) {
      recommendations.push({
        brand: "BMPRO",
        model: "BatteryCharge25",
        outputA: 25,
        why: "BMPRO's 25A unit is compact and designed for Australian caravan/campervan factory fitment. Simple, reliable, no frills.",
        idealFor: ["van", "campervan", "caravan"],
        keyFeature: "Compact, proven in OEM builds — works out of the box",
        priceTier: "mid",
        smartAltCompatible: false,
      });
    }
  }

  // ── 4WD / Ute ────────────────────────────────────────────────────────
  if (["4wd", "ute", "truck"].includes(systemType)) {
    if (preferredBrands.some((b) => b.toLowerCase().includes("redarc"))) {
      recommendations.push({
        brand: "Redarc",
        model: "BCDC1240D",
        outputA: 40,
        why: "The BCDC1240D is the 4WD workhorse. 40A output, dual input, and handles the roughest corrugated roads. Fits in engine bays or behind seats.",
        idealFor: ["4wd", "ute", "truck"],
        keyFeature: "40A output — fastest charging for large auxiliary batteries in 4WDs",
        priceTier: "premium",
        smartAltCompatible: true,
      });
    }
    if (preferredBrands.some((b) => b.toLowerCase().includes("projecta"))) {
      recommendations.push({
        brand: "Projecta",
        model: "IDC25",
        outputA: 25,
        why: "Projecta's IDC25 is the budget 4WD standard. 25A, solar input, and widely available at automotive stores across Australia.",
        idealFor: ["4wd", "ute", "truck"],
        keyFeature: "Solar + alternator input — great for canopy builds with a panel on top",
        priceTier: "budget",
        smartAltCompatible: true,
      });
    }
    if (preferredBrands.some((b) => b.toLowerCase().includes("victron"))) {
      recommendations.push({
        brand: "Victron",
        model: "Orion-Tr Smart 12|12-30",
        outputA: 30,
        why: "Victron's Orion-Tr is popular in high-end 4WD canopy builds where the user wants full Bluetooth monitoring of every charge source.",
        idealFor: ["4wd", "ute"],
        keyFeature: "Bluetooth monitoring + configurable charge profiles — tune for AGM or lithium",
        priceTier: "mid",
        smartAltCompatible: true,
      });
    }
  }

  // ── Caravan / Camper Trailer ──────────────────────────────────────────
  if (["caravan", "camper_trailer", "boat"].includes(systemType)) {
    if (preferredBrands.some((b) => b.toLowerCase().includes("projecta"))) {
      recommendations.push({
        brand: "Projecta",
        model: "IDC25",
        outputA: 25,
        why: "For towed rigs, the IDC25 is perfect — it takes alternator input from the tow vehicle via Anderson plug AND solar from the roof. Simple, proven, repairable anywhere.",
        idealFor: ["caravan", "camper_trailer", "boat"],
        keyFeature: "Anderson plug ready — standard on most tow vehicles",
        priceTier: "budget",
        smartAltCompatible: true,
      });
    }
    if (preferredBrands.some((b) => b.toLowerCase().includes("redarc"))) {
      recommendations.push({
        brand: "Redarc",
        model: "BCDC1225D",
        outputA: 25,
        why: "Redarc's BCDC1225D is factory-fit in many Australian caravans. Dual input handles both tow vehicle alternator and rooftop solar.",
        idealFor: ["caravan", "camper_trailer"],
        keyFeature: "Compact enough to fit in caravan A-frame or front boot electrical boxes",
        priceTier: "premium",
        smartAltCompatible: true,
      });
    }
    if (preferredBrands.some((b) => b.toLowerCase().includes("bmpro"))) {
      recommendations.push({
        brand: "BMPRO",
        model: "Trek3",
        outputA: 30,
        why: "BMPRO Trek3 is designed specifically for Australian caravans. Handles 12V from tow vehicle, solar, and 240V shore power in one compact unit.",
        idealFor: ["caravan", "camper_trailer"],
        keyFeature: "All-in-one: DC-DC + solar MPPT + 240V charger — one box replaces three",
        priceTier: "mid",
        smartAltCompatible: true,
      });
    }
  }

  // ── Boat / Marine ────────────────────────────────────────────────────
  if (["boat"].includes(systemType)) {
    if (preferredBrands.some((b) => b.toLowerCase().includes("enerdrive"))) {
      recommendations.push({
        brand: "Enerdrive",
        model: "EN3DC40+ Marine",
        outputA: 40,
        why: "Enerdrive's marine-rated DC-DC has conformal coating and salt-spray resistance. The 40A output handles house banks up to 400Ah.",
        idealFor: ["boat"],
        keyFeature: "Marine coating + ignition sense — built for engine bay environments",
        priceTier: "premium",
        smartAltCompatible: true,
      });
    }
  }

  // ── Generic fallback when no brand preference matches ─────────────────
  if (recommendations.length === 0) {
    recommendations.push({
      brand: "Redarc",
      model: "BCDC1225D",
      outputA: 25,
      why: "The BCDC1225D is the safest default for most rigs — dual input, smart alternator compatible, and widely serviced across Australia. If you don't have a brand preference, start here.",
      idealFor: ["van", "campervan", "4wd", "ute", "caravan", "camper_trailer"],
      keyFeature: "Dual input + smart alt — works on almost any modern vehicle",
      priceTier: "premium",
      smartAltCompatible: true,
      isDefault: true,
    });
    recommendations.push({
      brand: "Projecta",
      model: "IDC25",
      outputA: 25,
      why: "The IDC25 is the budget-friendly alternative — same dual-input capability at half the price. Slightly fewer features but rock-solid reliability.",
      idealFor: ["van", "4wd", "ute", "caravan", "camper_trailer"],
      keyFeature: "Dual input, widely available, easy to replace in remote areas",
      priceTier: "budget",
      smartAltCompatible: true,
      isDefault: true,
    });
  }

  return recommendations;
}

// ── Shade Risk ──────────────────────────────────────────────────────────

export interface ShadeRiskFactor {
  level: "none" | "light" | "moderate" | "heavy";
  label: string;
  /** Recommendation for panel wiring topology */
  wiringRecommendation: string;
  /** Should user prefer panels with good bypass diodes? */
  bypassDiodeNote: string;
  /** Should user consider multiple smaller MPPTs? */
  mpptRecommendation: string;
  /** Effect on daily yield estimate (multiplier) */
  yieldMultiplier: number;
}

export const SHADE_RISK_FACTORS: Record<string, ShadeRiskFactor> = {
  none: {
    level: "none",
    label: "No shade",
    wiringRecommendation: "Series strings are fine — panels see full sun simultaneously",
    bypassDiodeNote: "Standard bypass diodes sufficient",
    mpptRecommendation: "One MPPT can handle the whole array efficiently",
    yieldMultiplier: 1.0,
  },
  light: {
    level: "light",
    label: "Light shade (occasional trees)",
    wiringRecommendation: "Series-parallel mix — if one panel in a string gets shaded, bypass diodes help, but the whole string still drops",
    bypassDiodeNote: "Ensure panels have quality bypass diodes — cheap panels may lack them",
    mpptRecommendation: "One MPPT is fine for arrays under 400W. Consider dual MPPTs above 600W.",
    yieldMultiplier: 0.85,
  },
  moderate: {
    level: "moderate",
    label: "Moderate shade (camping under trees)",
    wiringRecommendation: "Parallel-leaning configuration — shade on one panel doesn't kill the whole string. More cable, but better yield.",
    bypassDiodeNote: "Bypass diodes are critical — verify your panels have them before buying",
    mpptRecommendation: "Multiple smaller MPPTs (e.g. 2× 30A rather than 1× 60A) handle partial shade much better",
    yieldMultiplier: 0.65,
  },
  heavy: {
    level: "heavy",
    label: "Heavy shade (dense forest, city parking)",
    wiringRecommendation: "Heavily parallel or individual panel MPPTs — every panel needs to operate independently. Consider portable panels you can move into sun.",
    bypassDiodeNote: "Individual panel optimizers or MPPT-per-panel (e.g. SolarEdge-style) would be ideal, though expensive for mobile setups",
    mpptRecommendation: "Portable ground-deploy panels may outperform fixed roof panels in heavy shade. Consider 1 fixed + 1 portable with separate MPPTs.",
    yieldMultiplier: 0.45,
  },
};

/**
 * Get shade risk recommendation based on solar array configs.
 * If arrays have shadeRisk set, use the worst one.
 */
export function getEffectiveShadeRisk(inventory: AtomicInventory): ShadeRiskFactor {
  if (inventory.solarArrays.length === 0) return SHADE_RISK_FACTORS.none;

  const levels = inventory.solarArrays.map((a) => a.shadeRisk);
  if (levels.includes("heavy")) return SHADE_RISK_FACTORS.heavy;
  if (levels.includes("moderate")) return SHADE_RISK_FACTORS.moderate;
  if (levels.includes("light")) return SHADE_RISK_FACTORS.light;
  return SHADE_RISK_FACTORS.none;
}

// ── Ecosystem Nudging ───────────────────────────────────────────────────

export interface EcosystemNudge {
  message: string;
  brand: string;
  /** What capability the nudge is about */
  capability: string;
  /** How strong the nudge is */
  strength: "suggestion" | "recommendation" | "strong";
  /** Icon for the nudge */
  icon: string;
}

/**
 * Generate ecosystem nudges based on what brands the user has already picked.
 *
 * If user has 2+ Victron products, suggest Victron for the next category.
 * If user has mixed brands, suggest ecosystem benefits.
 */
export function generateEcosystemNudges(inventory: AtomicInventory): EcosystemNudge[] {
  const nudges: EcosystemNudge[] = [];

  // Collect brand counts
  const brandCounts: Record<string, number> = {};
  const addBrand = (brand: string) => {
    if (!brand || brand === "Unknown" || brand === "Recommended") return;
    brandCounts[brand] = (brandCounts[brand] ?? 0) + 1;
  };

  inventory.batteries.forEach((b) => addBrand(b.brand));
  inventory.solarArrays.forEach((a) => addBrand(a.brand));
  inventory.chargeControllers.forEach((c) => addBrand(c.brand));
  inventory.inverters.forEach((i) => addBrand(i.brand));
  inventory.dcdcChargers.forEach((d) => addBrand(d.brand));

  // Find dominant brand
  const entries = Object.entries(brandCounts).sort((a, b) => b[1] - a[1]);
  const [dominantBrand, dominantCount] = entries[0] ?? [null, 0];

  if (!dominantBrand || dominantCount < 2) return nudges;

  const brandLower = dominantBrand.toLowerCase();

  // Victron ecosystem nudges
  if (brandLower.includes("victron")) {
    if (inventory.chargeControllers.length === 0 && inventory.solarArrays.length > 0) {
      nudges.push({
        message: `You've got ${dominantCount} Victron products. A Victron SmartSolar MPPT would give you one-app monitoring for solar + battery — no extra hardware needed.`,
        brand: dominantBrand,
        capability: "mppt_charging",
        strength: "recommendation",
        icon: "ri-bluetooth-line",
      });
    }
    if (inventory.monitoringDevices.length === 0 && inventory.batteries.length > 0) {
      nudges.push({
        message: `A Victron BMV-712 or SmartShunt would complete your Victron ecosystem — battery, solar, and monitoring all in the VictronConnect app.`,
        brand: dominantBrand,
        capability: "monitoring",
        strength: "suggestion",
        icon: "ri-dashboard-line",
      });
    }
    if (inventory.dcdcChargers.length === 0 && inventory.inverters.length === 0) {
      nudges.push({
        message: `Victron's Orion-Tr Smart DC-DC would integrate seamlessly with your existing Victron gear — same app, same charge profiles.`,
        brand: dominantBrand,
        capability: "dc_dc_charging",
        strength: "suggestion",
        icon: "ri-car-line",
      });
    }
  }

  // Redarc ecosystem nudges
  if (brandLower.includes("redarc")) {
    if (inventory.dcdcChargers.length === 0) {
      nudges.push({
        message: `Redarc's BCDC range pairs with their battery management system for a fully integrated charging solution. One brand, one support channel.`,
        brand: dominantBrand,
        capability: "dc_dc_charging",
        strength: "recommendation",
        icon: "ri-car-line",
      });
    }
  }

  // Enerdrive ecosystem nudges
  if (brandLower.includes("enerdrive")) {
    if (inventory.monitoringDevices.length === 0 && inventory.batteries.length > 0) {
      nudges.push({
        message: `Enerdrive's ePRO monitor is designed specifically for their B-TEC batteries — you get accurate SOC, cell balancing status, and temp readings in one display.`,
        brand: dominantBrand,
        capability: "monitoring",
        strength: "recommendation",
        icon: "ri-dashboard-line",
      });
    }
  }

  // Renogy ecosystem nudges
  if (brandLower.includes("renogy")) {
    if (inventory.chargeControllers.length === 0 && inventory.solarArrays.length > 0) {
      nudges.push({
        message: `Renogy's Rover MPPT series works natively with their app. If you already have Renogy panels, the Rover will auto-detect panel specs for easier setup.`,
        brand: dominantBrand,
        capability: "mppt_charging",
        strength: "suggestion",
        icon: "ri-cpu-line",
      });
    }
  }

  // Mixed-brand nudge
  const uniqueBrands = Object.keys(brandCounts).length;
  if (uniqueBrands >= 3) {
    nudges.push({
      message: `You've got ${uniqueBrands} different brands so far. That's totally fine electrically — but you'll use ${uniqueBrands} different apps for monitoring. Consider consolidating for convenience.`,
      brand: "Mixed",
      capability: "monitoring",
      strength: "suggestion",
      icon: "ri-apps-line",
    });
  }

  return nudges;
}

// ── System Voltage Recommendation ───────────────────────────────────────

export interface VoltageRecommendation {
  recommendedVoltage: 12 | 24;
  /** Why this voltage is recommended */
  reasoning: string;
  /** What changes if user picks the other voltage */
  otherVoltageNote: string;
  /** Inverter wattage threshold that triggered this */
  triggeredByWattage: number;
  /** Is this a strong recommendation or just a suggestion? */
  strength: "suggestion" | "recommendation" | "strong";
}

/**
 * Recommend system voltage based on peak inverter load and solar size.
 *
 * Rule of thumb:
 *   - Under 1500W inverter + under 400W solar → 12V is fine
 *   - 1500–2500W inverter or 400–800W solar → 24V suggested
 *   - Over 2500W inverter or over 800W solar → 24V strongly recommended
 */
export function recommendSystemVoltage(
  peakInverterW: number,
  totalSolarW: number,
  currentVoltage: 12 | 24,
): VoltageRecommendation {
  const peakDraw12V = Math.round((peakInverterW / 12) * 1.1);
  const peakDraw24V = Math.round((peakInverterW / 24) * 1.1);

  if (peakInverterW >= 2500 || totalSolarW >= 800) {
    return {
      recommendedVoltage: 24,
      reasoning: `Your ${peakInverterW}W inverter pulls ~${peakDraw12V}A at 12V — that's massive current requiring 70mm² cable. At 24V it's ~${peakDraw24V}A, halving cable size and voltage drop.`,
      otherVoltageNote: `12V would work but cable costs and installation difficulty increase significantly. Many ${peakInverterW >= 3000 ? "3000W+" : "large"} inverters don't even come in 12V.`,
      triggeredByWattage: peakInverterW,
      strength: "strong",
    };
  }

  if (peakInverterW >= 1500 || totalSolarW >= 400) {
    return {
      recommendedVoltage: 24,
      reasoning: `Your ${peakInverterW}W inverter draws ~${peakDraw12V}A at 12V. That's thick cable (35–50mm²). 24V halves this to ~${peakDraw24V}A, making wiring easier and cheaper.`,
      otherVoltageNote: `12V is still workable here, but you'll spend more on copper and struggle to find 12V inverters above 2000W.`,
      triggeredByWattage: peakInverterW,
      strength: "recommendation",
    };
  }

  // Small system — 12V is fine
  return {
    recommendedVoltage: 12,
    reasoning: `Your ${peakInverterW}W inverter only draws ~${peakDraw12V}A at 12V — easily handled with standard 16mm² cable. 12V is simpler, cheaper, and parts are everywhere.`,
    otherVoltageNote: `24V would work too, but adds complexity (series batteries, 24V accessories) for minimal benefit at this power level.`,
    triggeredByWattage: peakInverterW,
    strength: "suggestion",
  };
}

// ── Battery Location Fitment (simplified) ──────────────────────────────

export type BatteryLocation = "under_seat" | "rear_drawer" | "garage_bay" | "engine_bay" | "front_boot" | "roof_cavity" | "custom";

export interface LocationFitment {
  location: BatteryLocation;
  label: string;
  /** Typical dimensions available (mm) */
  typicalDims: { w: number; h: number; d: number };
  /** Weight limit approximate (kg) */
  weightLimitKg: number;
  /** Ventilation quality */
  ventilation: "good" | "moderate" | "poor";
  /** Temperature risk */
  tempRisk: "low" | "moderate" | "high";
  /** Notes for battery selection */
  notes: string;
}

export const BATTERY_LOCATION_FITMENT: Record<BatteryLocation, LocationFitment> = {
  under_seat: {
    location: "under_seat",
    label: "Under seat",
    typicalDims: { w: 400, h: 250, d: 300 },
    weightLimitKg: 35,
    ventilation: "poor",
    tempRisk: "high",
    notes: "Low height is the constraint. Look for slim-profile batteries (under 200mm tall). Poor ventilation means batteries run hot — LiFePO4 BMS may cut out above 60°C.",
  },
  rear_drawer: {
    location: "rear_drawer",
    label: "Rear drawer system",
    typicalDims: { w: 500, h: 350, d: 400 },
    weightLimitKg: 50,
    ventilation: "moderate",
    tempRisk: "moderate",
    notes: "Good all-around space. Standard 12V 100–200Ah batteries fit easily. Drawer weight capacity varies — check your slide rating.",
  },
  garage_bay: {
    location: "garage_bay",
    label: "Garage / storage bay",
    typicalDims: { w: 600, h: 400, d: 500 },
    weightLimitKg: 60,
    ventilation: "good",
    tempRisk: "low",
    notes: "Best location for large banks. Good ventilation, easy cable routing. Most battery sizes fit here. Watch total weight on GVM.",
  },
  engine_bay: {
    location: "engine_bay",
    label: "Engine bay",
    typicalDims: { w: 350, h: 200, d: 250 },
    weightLimitKg: 25,
    ventilation: "good",
    tempRisk: "high",
    notes: "EXTREME heat risk. LiFePO4 BMS typically cuts at 60–65°C. Engine bays exceed this. AGM or lead-acid may be better here despite worse specs. Must be sealed battery (no venting).",
  },
  front_boot: {
    location: "front_boot",
    label: "Front boot (caravan)",
    typicalDims: { w: 500, h: 400, d: 400 },
    weightLimitKg: 45,
    ventilation: "moderate",
    tempRisk: "moderate",
    notes: "Common in caravans. Check A-frame weight capacity. Good for 200–300Ah banks. Keep terminals protected from road grime.",
  },
  roof_cavity: {
    location: "roof_cavity",
    label: "Roof cavity",
    typicalDims: { w: 300, h: 150, d: 400 },
    weightLimitKg: 15,
    ventilation: "good",
    tempRisk: "low",
    notes: "Very rare, very limited. Only small batteries (under 50Ah) fit. Usually for auxiliary monitoring batteries, not house banks.",
  },
  custom: {
    location: "custom",
    label: "Custom location",
    typicalDims: { w: 0, h: 0, d: 0 },
    weightLimitKg: 100,
    ventilation: "good",
    tempRisk: "low",
    notes: "Measure your space carefully: width × height × depth. Leave 20mm clearance around the battery for airflow. Check that the floor can support the weight.",
  },
};

/**
 * Score how well a topology option fits a given location.
 */
export function scoreTopologyForLocation(
  topology: BatteryTopologyOption,
  location: BatteryLocation,
): { score: number; notes: string } {
  const fitment = BATTERY_LOCATION_FITMENT[location];

  // If custom, we can't score well
  if (location === "custom") {
    return { score: 50, notes: "Custom location — measure carefully and check weight limits." };
  }

  let score = topology.fitmentScore;
  let notes = topology.fitmentNotes;

  // Weight check
  const estTotalWeight = topology.units * estimateBatteryWeightKg(topology.unitAh);
  if (estTotalWeight > fitment.weightLimitKg) {
    score -= 30;
    notes += ` Too heavy — ${estTotalWeight}kg exceeds ${fitment.weightLimitKg}kg limit for ${fitment.label}.`;
  }

  // Temperature risk for LiFePO4 in engine bay
  if (location === "engine_bay") {
    score -= 40;
    notes += " Engine bay heat is dangerous for LiFePO4. Consider AGM if this is your only option.";
  }

  // Under seat height constraint
  if (location === "under_seat" && topology.units > 1) {
    score -= 10;
    notes += " Multiple units under a seat may not stack well. Single slim profile preferred.";
  }

  return { score: Math.max(0, score), notes };
}

/** Rough battery weight estimate (kg) — LiFePO4 is ~5kg per 50Ah */
function estimateBatteryWeightKg(ah: number): number {
  return Math.round((ah / 50) * 5.5);
}

// ── Smart Alternator Detection ──────────────────────────────────────────

/**
 * Detect smart alternator likelihood from vehicle make/model.
 * These are known smart-alternator vehicles in the Australian market.
 */
export function detectSmartAlternatorFromVehicle(
  make?: string,
  model?: string,
): boolean {
  if (!make) return false;
  const makeLower = make.toLowerCase();
  const modelLower = (model ?? "").toLowerCase();

  // VW Transporter T6/T6.1 — definitely smart alternator
  if (makeLower.includes("volkswagen") || makeLower.includes("vw")) return true;
  // Mercedes Sprinter post-2018 — smart alternator
  if (makeLower.includes("mercedes") || makeLower.includes("sprinter")) return true;
  // Ford Transit post-2014 — smart alternator
  if (makeLower.includes("ford") && modelLower.includes("transit")) return true;
  // Ford Ranger post-2022 — smart alternator
  if (makeLower.includes("ford") && modelLower.includes("ranger")) return true;
  // Toyota HiLux post-2015 — smart alternator
  if (makeLower.includes("toyota") && (modelLower.includes("hilux") || modelLower.includes("hi-lux"))) return true;
  // Toyota HiAce post-2019 — smart alternator
  if (makeLower.includes("toyota") && modelLower.includes("hiace")) return true;
  // Isuzu D-Max post-2020 — smart alternator
  if (makeLower.includes("isuzu")) return true;
  // Mitsubishi Triton post-2015 — smart alternator
  if (makeLower.includes("mitsubishi")) return true;
  // Fiat Ducato post-2014 — smart alternator
  if (makeLower.includes("fiat")) return true;
  // Renault Master post-2014 — smart alternator
  if (makeLower.includes("renault")) return true;
  // Peugeot/Citroen post-2014 — smart alternator
  if (makeLower.includes("peugeot") || makeLower.includes("citro")) return true;

  return false;
}

/**
 * Guess whether a vehicle likely has a smart alternator based on system type.
 * This is a heuristic — not perfect, but directionally useful.
 */
export function likelyHasSmartAlternator(systemType: string): boolean {
  // Modern vans almost certainly have smart alternators
  if (["van", "campervan"].includes(systemType)) return true;
  // Modern 4WDs often do too
  if (["4wd", "ute"].includes(systemType)) return true;
  // Trucks and motorhomes — mixed, but leaning yes for newer models
  if (["truck", "motorhome"].includes(systemType)) return true;
  // Caravans and camper trailers are TOWED — no alternator of their own
  if (["caravan", "camper_trailer"].includes(systemType)) return false;
  // Boats — marine alternators, usually standard (not smart in the automotive sense)
  if (["boat"].includes(systemType)) return false;
  return false;
}