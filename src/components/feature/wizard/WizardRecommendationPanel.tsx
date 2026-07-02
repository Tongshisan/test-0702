/**
 * WizardRecommendationPanel v3 — Rig-aware informational need cards.
 *
 * NEVER auto-adds generic products. Every addition goes through the real DB picker.
 *
 * NEW in v3:
 *   - Battery topology picker (1×200 vs 2×100 etc) with pros/cons
 *   - Discharge coupling: battery card shows inverter draw requirement
 *   - Vehicle-specific charger model recommendations
 *   - Shade risk awareness on solar card
 *   - Ecosystem nudging based on brand choices
 *   - Voltage recommendation based on inverter load
 */

import { useMemo, useState } from "react";
import {
  type AtomicInventory,
  batteryTotalAh,
  batteryBankVoltage,
  batteryUsableWh,
  inventoryTotalSolarW,
  inventoryPeakInverterW,
  batteryBankMaxDischargeA,
  inverterDcDrawA,
} from "@/lib/atomicComponents";
import {
  generateTopologyOptions,
  calculateDischargeRequirement,
  getVehicleChargerRecommendations,
  getEffectiveShadeRisk,
  generateEcosystemNudges,
  recommendSystemVoltage,
  type BatteryTopologyOption,
  type ChargerModelRecommendation,
} from "@/lib/rigAwareRecommendations";

export interface SizingContext {
  batteryAh: number;
  solarW: number;
  dailyWh: number;
  sunHours: number;
  maxDischargeA: number;
}

export type NeedCategory =
  | "battery"
  | "solar"
  | "charging"
  | "inverting"
  | "monitoring";

export interface NeedCard {
  category: NeedCategory;
  capability: string;
  icon: string;
  color: string;
  label: string;
  recommendedSize: string;
  recommendedSizeValue: number;
  unit: string;
  why: string;
  isRequired: boolean;
  compatNote: string;
  edgeCases: string[];
  /** Rig-aware extras */
  rigNote?: string;
  chargerRecs?: ChargerModelRecommendation[];
  shadeFactor?: { label: string; note: string };
}

interface WizardRecommendationPanelProps {
  sizingContext: SizingContext;
  voltage: number;
  hasAcLoads: boolean;
  maxAcW: number;
  hasAlternator: boolean;
  inventory: AtomicInventory;
  preferredBrands: string[];
  systemType: string;
  /** Vehicle make/model from VIN or vehicle search — used for charger recommendations */
  vehicleMake?: string | null;
  vehicleModel?: string | null;
  onBrowseCategory: (category: NeedCategory, capability: string, recommendedSizeValue: number, unit: string) => void;
  onSkipToManual: () => void;
  onVoltageChange?: (v: number) => void;
  /** Called when user selects a topology option — drives the browse button size target */
  onTopologySelected?: (topology: BatteryTopologyOption) => void;
}

// ── Standard battery Ah sizes (real products people can buy) ──────────────
const STANDARD_AH = [100, 120, 150, 200, 280, 300, 400, 500, 600];
function roundToStandardAh(ah: number): number {
  return STANDARD_AH.find((s) => s >= ah) ?? Math.ceil(ah / 50) * 50;
}

export function makeNeedCards(
  sizing: SizingContext,
  voltage: number,
  hasAcLoads: boolean,
  maxAcW: number,
  hasAlternator: boolean,
  inventory: AtomicInventory,
  systemType: string,
  preferredBrands: string[],
  vehicleMake?: string | null,
  vehicleModel?: string | null,
): NeedCard[] {
  const cards: NeedCard[] = [];

  // ── Discharge requirement (couples inverter → battery) ───────────
  const dischargeReq = calculateDischargeRequirement(inventory, voltage, maxAcW);
  const inverterExists = inventory.inverters.length > 0;
  const inverterDrawA = dischargeReq.inverterDrawA;

  // ── Battery ────────────────────────────────────────────────────────
  // Battery Ah must satisfy BOTH daily capacity AND discharge rate.
  // Round up to nearest standard real-world product size.
  const capacityDrivenAh = roundToStandardAh(sizing.batteryAh);
  const dischargeDrivenAh = Math.ceil(inverterDrawA / 1.0); // 1C LiFePO4
  const batteryAh = Math.max(capacityDrivenAh, dischargeDrivenAh);

  const hasBattery = inventory.batteries.length > 0;
  const currentBankDischargeA = hasBattery
    ? inventory.batteries.reduce((sum, b) => sum + batteryBankMaxDischargeA(b), 0)
    : null;

  let batteryEdgeCases: string[] = [];
  if (batteryAh >= 200) {
    batteryEdgeCases.push(
      "A battery bank this size really should have a monitor / shunt. You cannot manage what you cannot measure.",
    );
  }
  if (inverterExists && currentBankDischargeA != null && inverterDrawA > currentBankDischargeA) {
    batteryEdgeCases.push(
      `Your inverter pulls ~${inverterDrawA}A but your battery only handles ~${currentBankDischargeA}A. The BMS will trip on heavy loads. You need more capacity or a higher discharge battery.`,
    );
  }
  if (!inverterExists && hasAcLoads && maxAcW > 0) {
    batteryEdgeCases.push(
      `Once you pick an inverter, your battery must handle ~${dischargeDrivenAh}A discharge. Make sure whatever you choose has enough C-rate headroom.`,
    );
  }

  let batteryRigNote: string | undefined;
  if (dischargeDrivenAh > capacityDrivenAh) {
    batteryRigNote = `Your ${maxAcW}W inverter needs ${dischargeDrivenAh}A discharge capability. That's the driver here — your daily loads only need ${capacityDrivenAh}Ah capacity.`;
  } else if (hasAcLoads && maxAcW > 0) {
    batteryRigNote = `Sized for ${capacityDrivenAh}Ah daily capacity. Your ${maxAcW}W inverter will pull ~${inverterDrawA}A — this battery handles it with headroom.`;
  }

  // Format battery recommendation as topology (e.g. "2×200Ah" or "1×400Ah")
  const batteryTopoLabel = (() => {
    // Common single-unit sizes used in the real world
    const commonSizes = [100, 120, 150, 200, 280, 300, 400];
    // Find the largest common size that evenly fits
    for (const unitAh of [...commonSizes].reverse()) {
      if (batteryAh >= unitAh) {
        const count = Math.ceil(batteryAh / unitAh);
        if (count <= 4) return `${count}×${unitAh}Ah`;
      }
    }
    return `${batteryAh}Ah`;
  })();

  cards.push({
    category: "battery",
    capability: "battery_storage",
    icon: "ri-battery-2-charge-line",
    color: "var(--color-learn)",
    label: "Battery bank",
    recommendedSize: `${batteryTopoLabel} LiFePO4`,
    recommendedSizeValue: batteryAh,
    unit: "Ah",
    why:
      sizing.dailyWh >= 1000
        ? `${(sizing.dailyWh / 1000).toFixed(1)}kWh daily × ${Math.ceil(sizing.dailyWh * 2 / (voltage * 0.9) / sizing.batteryAh)} days autonomy ÷ ${voltage}V ÷ 90% DoD`
        : `${Math.round(sizing.dailyWh)}Wh daily × 2 days autonomy ÷ ${voltage}V ÷ 90% DoD`,
    isRequired: true,
    compatNote:
      "Parallel batteries MUST be identical brand, model, age, and capacity. Different BMS cutoffs cause one battery to be overcharged while the other undercharges. Even batteries from the same brand but different production batches can have slightly different cell voltages, causing circulating currents between them.",
    edgeCases: batteryEdgeCases,
    rigNote: batteryRigNote,
  });

  // ── Solar ──────────────────────────────────────────────────────────
  const solarW = sizing.solarW;
  const hasSolar = inventory.solarArrays.length > 0;
  const shadeRisk = getEffectiveShadeRisk(inventory);

  let solarRigNote: string | undefined;
  let solarEdgeCases: string[] = [];

  if (shadeRisk.level !== "none") {
    solarRigNote = `Shade risk: ${shadeRisk.label}. ${shadeRisk.wiringRecommendation}`;
    solarEdgeCases.push(shadeRisk.mpptRecommendation);
    solarEdgeCases.push(shadeRisk.bypassDiodeNote);
  }

  // If user has panels but no controller, flag it
  if (hasSolar && inventory.chargeControllers.length === 0 && inventory.inverters.filter((i) => i.hasMppt).length === 0) {
    solarEdgeCases.push("You have solar panels but no charge controller — they can't charge anything without one.");
  }

  cards.push({
    category: "solar",
    capability: "solar_generation",
    icon: "ri-sun-line",
    color: "var(--color-build)",
    label: "Solar panels",
    recommendedSize: `${solarW}W`,
    recommendedSizeValue: solarW,
    unit: "W",
    why:
      sizing.dailyWh >= 1000
        ? `${(sizing.dailyWh / 1000).toFixed(1)}kWh daily ÷ ${sizing.sunHours}h peak sun ÷ 80% efficiency`
        : `${Math.round(sizing.dailyWh)}Wh daily ÷ ${sizing.sunHours}h peak sun ÷ 80% efficiency`,
    isRequired: true,
    compatNote:
      "Different panel brands in the same array are fine ONLY if their open-circuit voltage (Voc) and max-power voltage (Vmp) are within ~5% of each other. The MPPT controller sees the combined voltage string — a mismatch can push the string outside the MPPT's voltage window.",
    edgeCases: solarEdgeCases,
    shadeFactor: shadeRisk.level !== "none"
      ? { label: shadeRisk.label, note: `Expect ~${Math.round(shadeRisk.yieldMultiplier * 100)}% of rated yield in real conditions` }
      : undefined,
  });

  // ── Charging (MPPT) ────────────────────────────────────────────────
  // REAL DATA MPPT SIZING — use actual panel Isc and Voc from inventory
  // If user has panels in inventory, size based on real specs. Otherwise fall back to conservative estimate.
  const realPanelSpecs = inventory.solarArrays.length > 0;
  let mpptA: number;
  let mpptWhy: string;
  let mpptEdgeCases: string[] = [];
  let mpptOversizeNote: string | undefined;

  if (realPanelSpecs && inventory.solarArrays.some((a) => a.isc != null)) {
    // Use real panel data
    const totalIsc = inventory.solarArrays.reduce((sum, arr) => {
      if (arr.isc == null) return sum;
      const stringIsc = arr.isc; // Isc does NOT add in series, only in parallel
      const totalStringIsc = stringIsc * arr.parallelCount;
      return sum + totalStringIsc;
    }, 0);
    // NEC safety factor: 1.25× Isc for continuous duty
    mpptA = Math.max(20, Math.ceil(totalIsc * 1.25));
    mpptWhy = `${totalIsc.toFixed(1)}A total short-circuit current × 1.25 NEC safety factor = ${mpptA}A${shadeRisk.level !== "none" ? ` (shade risk buffer included)` : ""}`;

    // Voc check for cold weather
    const coldestVoc = inventory.solarArrays.reduce((max, arr) => {
      if (arr.voc == null) return max;
      const seriesVoc = arr.voc * arr.seriesCount;
      // Cold temp multiplier: +0.3% per °C below 25°C (conservative for frost mornings)
      const coldMultiplier = 1 + 0.003 * 35; // assume 35°C below STC = -10°C morning
      return Math.max(max, seriesVoc * coldMultiplier);
    }, 0);
    if (coldestVoc > 0) {
      mpptEdgeCases.push(
        `Coldest morning Voc: ~${coldestVoc.toFixed(1)}V (panels at -10°C). Make sure your MPPT's max PV voltage is higher than this — many controllers fry if array Voc exceeds their limit.`,
      );
    }

    // Oversizing explanation
    const totalPanelW = inventoryTotalSolarW(inventory);
    const theoreticalMaxBatteryA = Math.round((totalPanelW / voltage) * 1.25);
    if (theoreticalMaxBatteryA > mpptA * 1.2) {
      mpptOversizeNote = `Your ${totalPanelW}W panels could theoretically push ~${theoreticalMaxBatteryA}A, but real output is rarely above 75% of rated. A ${mpptA}A MPPT is appropriate and allows some oversizing without clipping issues.`;
    }
  } else {
    // Fallback: no real panel data — use conservative W-based estimate
    const conservativeA = Math.max(20, Math.ceil((solarW / voltage) * 1.25));
    mpptA = conservativeA;
    mpptWhy = `${solarW}W ÷ ${voltage}V × 1.25 safety factor = ${conservativeA}A (conservative estimate — no panel Isc data)`;
    mpptEdgeCases.push(
      "This is a rough estimate because we don't have your panel's actual Isc (short-circuit current) spec. Once you add your panels, we'll recalculate using real data.",
    );
  }

  const roundedMpptA = [20, 30, 40, 50, 60, 80, 100].find((a) => a >= mpptA) ?? 100;

  // Adjust MPPT for shade risk — not by bumping amps, but by noting strategy
  if (shadeRisk.level === "heavy") {
    mpptEdgeCases.push(
      "Heavy shade means panels rarely hit rated output — oversizing the array by 30-50% is common and safe. The MPPT will just clip at max current on rare full-sun moments.",
    );
  }

  cards.push({
    category: "charging",
    capability: "mppt_charging",
    icon: "ri-cpu-line",
    color: "var(--color-success)",
    label: "MPPT solar controller",
    recommendedSize: `${roundedMpptA}A`,
    recommendedSizeValue: roundedMpptA,
    unit: "A",
    why: mpptWhy,
    isRequired: true,
    compatNote:
      "MPPT controllers don't care about panel brand — only voltage and current. The critical check: your array's open-circuit voltage (Voc) at coldest temperature must stay BELOW the controller's max PV voltage. Check the spec sheet — this is non-negotiable.",
    edgeCases: mpptEdgeCases,
    rigNote: mpptOversizeNote,
  });

  // ── DC-DC charger (if alternator) ─────────────────────────────────
  if (hasAlternator) {
    const dcdcA = voltage === 12 ? 40 : 25;
    const hasDcdc = inventory.dcdcChargers.length > 0;

    // Get vehicle-specific charger recommendations — use vehicle make/model if available
    const chargerRecs = getVehicleChargerRecommendations(systemType, preferredBrands, false, vehicleMake ?? undefined, vehicleModel ?? undefined);

    let dcdcEdgeCases: string[] = [];
    if (["van", "campervan", "4wd", "ute"].includes(systemType)) {
      dcdcEdgeCases.push(
        "Modern vehicles (especially vans and 4WDs) almost certainly have smart alternators. A basic DC-DC will see voltage spikes and shut down. Make sure your charger has smart-alternator compatibility.",
      );
    }
    if (["caravan", "camper_trailer"].includes(systemType)) {
      dcdcEdgeCases.push(
        "For towed rigs, your DC-DC charges from the tow vehicle via Anderson plug while driving. Solar is your primary charge source when parked — size DC-DC for driving hours only.",
      );
    }

    cards.push({
      category: "charging",
      capability: "dc_dc_charging",
      icon: "ri-car-line",
      color: "#7a5c3c",
      label: "DC-DC alternator charger",
      recommendedSize: `${dcdcA}A`,
      recommendedSizeValue: dcdcA,
      unit: "A",
      why: `Charges from your vehicle alternator while driving. ${dcdcA}A is standard for a ${voltage}V ${systemType} system.`,
      isRequired: false,
      compatNote:
        "DC-DC chargers are brand-agnostic on the output side — they just push current into your battery bank. The input side needs to match your vehicle's alternator type (smart vs conventional).",
      edgeCases: dcdcEdgeCases,
      chargerRecs,
    });
  }

  // ── Inverter (if AC loads) ───────────────────────────────────────
  if (hasAcLoads && maxAcW > 0) {
    const invW = Math.max(1000, Math.ceil(maxAcW / 100) * 100);
    const rawRoundedInvW = [1000, 1500, 2000, 2500, 3000].find((w) => w >= invW) ?? 3000;
    // On a 12V system, cap recommendation at 3000W — all major manufacturers make
    // 3000W 12V inverters (Victron Phoenix 3000, Renogy 3000, AIMS etc).
    // Above 3000W on 12V you need 95mm² cable and still lose efficiency vs 24V.
    const roundedInvW = voltage === 12 ? Math.min(rawRoundedInvW, 3000) : rawRoundedInvW;
    const hasInverter = inventory.inverters.length > 0;

    // Voltage recommendation
    const voltageRec = recommendSystemVoltage(roundedInvW, solarW, voltage as 12 | 24);

    let inverterEdgeCases: string[] = [];
    if (voltage === 12 && roundedInvW >= 2000) {
      const drawA = Math.round((roundedInvW / 12) * 1.1);
      inverterEdgeCases.push(
        `At 12V, a ${roundedInvW}W inverter pulls ~${drawA}A from the battery — that\u2019s serious current requiring very thick cables. ${voltageRec.recommendedVoltage === 24 ? "Strongly consider switching to 24V — halves cable current and heat losses." : "Make sure your battery bank AND cabling can handle it."}`,
      );
    }
    if (rawRoundedInvW > 3000 && voltage === 12) {
      inverterEdgeCases.push(
        `Your loads want a ${rawRoundedInvW}W inverter but 12V systems get very inefficient above 3000W. Switch to 24V: same loads, half the current, smaller cables, less heat, better efficiency.`,
      );
    }
    if (voltageRec.strength === "strong" && voltage !== voltageRec.recommendedVoltage) {
      inverterEdgeCases.push(
        `Strong recommendation: ${voltageRec.recommendedVoltage}V is much better for a ${roundedInvW}W system. ${voltageRec.reasoning}`,
      );
    }

    cards.push({
      category: "inverting",
      capability: "ac_inversion",
      icon: "ri-flashlight-line",
      color: "var(--color-warning)",
      label: "Pure sine inverter",
      recommendedSize: `${roundedInvW}W`,
      recommendedSizeValue: roundedInvW,
      unit: "W",
      why: `Your biggest AC load is ${maxAcW}W. Inverter should be at least that, rounded up for headroom.`,
      isRequired: true,
      compatNote:
        "Inverter brand does not need to match battery brand. The only requirement is that the inverter's nominal DC voltage matches your battery bank voltage (e.g. 12V inverter on a 12V bank).",
      edgeCases: inverterEdgeCases,
      rigNote: voltageRec.strength !== "suggestion"
        ? `${voltageRec.recommendedVoltage}V recommended for this inverter size. ${voltageRec.reasoning}`
        : undefined,
    });
  }

  // ── Battery monitor / shunt ──────────────────────────────────────
  const hasMonitor = (inventory.monitoringDevices ?? []).length > 0;
  const anyBattery = inventory.batteries.length > 0;
  const bankTotalAh = anyBattery
    ? inventory.batteries.reduce((s, b) => s + batteryTotalAh(b), 0)
    : batteryAh;
  const shuntSize = bankTotalAh >= 200 ? 500 : 200;

  // If user has multiple brands, nudge toward a unified monitor
  const brandsInInventory = new Set([
    ...inventory.batteries.map((b) => b.brand),
    ...inventory.chargeControllers.map((c) => c.brand),
    ...inventory.inverters.map((i) => i.brand),
  ]).size;

  cards.push({
    category: "monitoring",
    capability: "monitoring",
    icon: "ri-dashboard-line",
    color: "#6366f1",
    label: "Battery monitor / shunt",
    recommendedSize: `${shuntSize}A shunt`,
    recommendedSizeValue: shuntSize,
    unit: "A shunt",
    why: `Tracks state of charge accurately. Essential for a ${bankTotalAh}Ah bank — you cannot manage what you cannot measure.`,
    isRequired: false,
    compatNote:
      "Battery monitors are completely brand-agnostic — they measure current flowing through a shunt, regardless of what battery is connected. Victron BMV-712 works with any brand of LiFePO4, AGM, or lead-acid.",
    edgeCases: [
      "If your battery already has a built-in Bluetooth BMS (e.g. some Ampere Time / Epoch models), you may already have SOC via the app. A dedicated shunt is still more accurate for coulomb counting.",
      ...(brandsInInventory >= 3
        ? [`You have ${brandsInInventory} different brands — a unified monitor like Victron SmartShunt or BMV-712 can track everything regardless of brand.`]
        : []),
    ],
  });

  return cards;
}

export function getFoundItemLabel(
  category: NeedCategory,
  inventory: AtomicInventory,
): string | null {
  switch (category) {
    case "battery":
      if (inventory.batteries.length === 0) return null;
      const first = inventory.batteries[0];
      return `${first.brand} ${first.model} · ${batteryBankVoltage(first)}V · ${batteryTotalAh(first)}Ah`;
    case "solar":
      if (inventory.solarArrays.length === 0) return null;
      return `${inventory.solarArrays.map((a) => `${a.brand} ${a.model}`).join(", ")} · ${inventoryTotalSolarW(inventory)}W total`;
    case "charging": {
      const mppts = inventory.chargeControllers;
      const dcdcs = inventory.dcdcChargers;
      if (mppts.length === 0 && dcdcs.length === 0) return null;
      const parts: string[] = [];
      if (mppts.length > 0)
        parts.push(`${mppts.map((c) => `${c.brand} ${c.model}`).join(", ")} · ${mppts.reduce((s, c) => s + c.maxChargeA, 0)}A solar ctrl`);
      if (dcdcs.length > 0)
        parts.push(`${dcdcs.map((d) => `${d.brand} ${d.model}`).join(", ")} · ${dcdcs.reduce((s, d) => s + d.outputA, 0)}A DC-DC`);
      return parts.join(" + ");
    }
    case "inverting":
      if (inventory.inverters.length === 0) return null;
      return `${inventory.inverters.map((i) => `${i.brand} ${i.model}`).join(", ")} · ${inventoryPeakInverterW(inventory)}W peak`;
    case "monitoring":
      if ((inventory.monitoringDevices ?? []).length === 0) return null;
      return (inventory.monitoringDevices ?? []).map((d) => `${d.brand} ${d.model}`).join(", ");
    default:
      return null;
  }
}

export function categoryIsSatisfied(
  category: NeedCategory,
  inventory: AtomicInventory,
  hasAcLoads: boolean,
  hasAlternator: boolean,
): boolean {
  switch (category) {
    case "battery":
      return inventory.batteries.length > 0;
    case "solar":
      return inventory.solarArrays.length > 0;
    case "charging":
      return inventory.chargeControllers.length > 0 || inventory.dcdcChargers.length > 0;
    case "inverting":
      return !hasAcLoads || inventory.inverters.length > 0;
    case "monitoring":
      return true; // optional
    default:
      return false;
  }
}

export default function WizardRecommendationPanel({
  sizingContext,
  voltage,
  hasAcLoads,
  maxAcW,
  hasAlternator,
  inventory,
  preferredBrands,
  systemType,
  vehicleMake,
  vehicleModel,
  onBrowseCategory,
  onSkipToManual,
  onVoltageChange,
  onTopologySelected,
}: WizardRecommendationPanelProps) {
  const [selectedTopologyId, setSelectedTopologyId] = useState<string | null>(null);

  const cards = makeNeedCards(
    sizingContext,
    voltage,
    hasAcLoads,
    maxAcW,
    hasAlternator,
    inventory,
    systemType,
    preferredBrands,
  );

  const satisfiedCount = cards.filter((c) =>
    categoryIsSatisfied(c.category, inventory, hasAcLoads, hasAlternator),
  ).length;

  const requiredTotal = cards.filter((c) => c.isRequired).length;

  const brandLabel = useMemo(() => {
    if (preferredBrands.length === 0) return "";
    if (preferredBrands.length <= 2)
      return ` from ${preferredBrands.join(" + ")}`;
    return ` from ${preferredBrands[0]} + ${preferredBrands.length - 1} more`;
  }, [preferredBrands]);

  // Ecosystem nudges
  const ecosystemNudges = useMemo(() => generateEcosystemNudges(inventory), [inventory]);

  // Voltage recommendation
  const voltageRec = useMemo(() => {
    if (!hasAcLoads || maxAcW === 0) return null;
    return recommendSystemVoltage(maxAcW, sizingContext.solarW, voltage as 12 | 24);
  }, [hasAcLoads, maxAcW, sizingContext.solarW, voltage]);

  // Topology options for battery card
  const topologyOptions = useMemo(() => {
    const batteryCard = cards.find((c) => c.category === "battery");
    if (!batteryCard) return [];
    return generateTopologyOptions(batteryCard.recommendedSizeValue, voltage);
  }, [cards, voltage]);

  // Discharge requirement display
  const dischargeReq = useMemo(() =>
    calculateDischargeRequirement(inventory, voltage, maxAcW),
  [inventory, voltage, maxAcW]);

  return (
    <div className="space-y-4">
      {/* Voltage recommendation banner (if strong) */}
      {voltageRec && voltageRec.strength !== "suggestion" && voltageRec.recommendedVoltage !== voltage && (
        <div
          className="rounded-xl border p-3.5"
          style={{
            background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
            borderColor: "color-mix(in srgb, var(--color-warning) 25%, var(--color-border))",
          }}
        >
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" }}>
              <i className="ri-flashlight-line text-sm" style={{ color: "var(--color-warning)" }} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>
                Consider {voltageRec.recommendedVoltage}V for this system
              </p>
              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {voltageRec.reasoning}
              </p>
              {onVoltageChange && (
                <button
                  onClick={() => onVoltageChange(voltageRec.recommendedVoltage)}
                  className="mt-2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                  style={{ background: "var(--color-warning)", color: "white" }}
                >
                  <i className="ri-exchange-line" />
                  Switch to {voltageRec.recommendedVoltage}V
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Ecosystem nudges */}
      {ecosystemNudges.length > 0 && (
        <div className="space-y-2">
          {ecosystemNudges.slice(0, 2).map((nudge, idx) => (
            <div
              key={idx}
              className="rounded-xl border p-3"
              style={{
                background: "color-mix(in srgb, var(--color-build) 6%, var(--color-surface))",
                borderColor: "color-mix(in srgb, var(--color-build) 20%, var(--color-border))",
              }}
            >
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))" }}>
                  <i className={`${nudge.icon} text-[11px]`} style={{ color: "var(--color-build)" }} />
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  {nudge.message}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Header */}
      <div
        className="rounded-2xl p-4"
        style={{
          background:
            "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))",
          border:
            "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))",
        }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{
              background:
                "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
            }}
          >
            <i
              className="ri-magic-line text-sm"
              style={{ color: "var(--color-learn)" }}
            />
          </div>
          <div className="flex-1">
            <p
              className="text-sm font-bold mb-1"
              style={{ color: "var(--color-learn)" }}
            >
              Your recommended system
            </p>
            <div
              className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]"
              style={{ color: "var(--color-ink-muted)" }}
            >
              <span>
                <strong style={{ color: "var(--color-ink)" }}>
                  {sizingContext.batteryAh}Ah
                </strong>{" "}
                battery
              </span>
              <span>
                <strong style={{ color: "var(--color-ink)" }}>
                  {sizingContext.solarW}W
                </strong>{" "}
                solar
              </span>
              <span>
                <strong style={{ color: "var(--color-ink)" }}>
                  {sizingContext.sunHours}h
                </strong>{" "}
                peak sun
              </span>
              <span>
                <strong style={{ color: "var(--color-ink)" }}>
                  {sizingContext.dailyWh >= 1000
                    ? `${(sizingContext.dailyWh / 1000).toFixed(1)}kWh`
                    : `${Math.round(sizingContext.dailyWh)}Wh`}
                </strong>{" "}
                daily
              </span>
              {hasAcLoads && (
                <span>
                  <strong style={{ color: "var(--color-ink)" }}>
                    {maxAcW}W
                  </strong>{" "}
                  peak AC
                </span>
              )}
            </div>
            {dischargeReq.inverterDrawA > 0 && (
              <p className="text-[10px] mt-1.5" style={{ color: "var(--color-warning)" }}>
                <i className="ri-error-warning-line mr-0.5" />
                Inverter discharge: ~{dischargeReq.inverterDrawA}A required from battery
                {dischargeReq.isCritical && " — SHORTFALL DETECTED"}
              </p>
            )}
            <p
              className="text-[10px] mt-1.5"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-information-line mr-0.5" />
              Cables and fuses are sized in the Wire Guide once you know your run lengths and install method. The correct standard is applied automatically based on your rig&apos;s region (AU/NZ: Tycab V90 per AS/NZS 3001.2 · US: Ancor Marine per ABYC E-11 · EU/UK: IEC/BS 7671).
            </p>
          </div>
        </div>
      </div>

      {/* Need cards */}
      <div className="space-y-3">
        {cards.map((card) => {
          const satisfied = categoryIsSatisfied(
            card.category,
            inventory,
            hasAcLoads,
            hasAlternator,
          );
          const foundLabel = getFoundItemLabel(card.category, inventory);

          return (
            <div
              key={`${card.category}-${card.label}`}
              className="rounded-xl border overflow-hidden"
              style={{
                background: satisfied
                  ? "color-mix(in srgb, var(--color-success) 4%, var(--color-card))"
                  : "var(--color-card)",
                borderColor: satisfied
                  ? "color-mix(in srgb, var(--color-success) 25%, var(--color-border))"
                  : "var(--color-border)",
              }}
            >
              <div className="px-4 py-3.5">
                <div className="flex items-start gap-3">
                  <div
                    className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
                    style={{
                      background: satisfied
                        ? "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))"
                        : `color-mix(in srgb, ${card.color} 12%, var(--color-surface))`,
                    }}
                  >
                    <i
                      className={`${card.icon} text-sm`}
                      style={{
                        color: satisfied ? "var(--color-success)" : card.color,
                      }}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p
                        className="text-xs font-bold"
                        style={{ color: "var(--color-ink)" }}
                      >
                        {card.label}
                      </p>
                      {card.isRequired && !satisfied && (
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{
                            background:
                              "color-mix(in srgb, var(--color-danger) 8%, var(--color-surface))",
                            color: "var(--color-danger)",
                          }}
                        >
                          Required
                        </span>
                      )}
                      {satisfied && (
                        <span
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{
                            background:
                              "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))",
                            color: "var(--color-success)",
                          }}
                        >
                          <i className="ri-check-line mr-0.5" />
                          Found
                        </span>
                      )}
                    </div>

                    {/* Size + why */}
                    {!satisfied ? (
                      <>
                        <p
                          className="text-sm font-black mt-1"
                          style={{ color: card.color }}
                        >
                          {card.recommendedSize}
                        </p>
                        <p
                          className="text-[10px] mt-0.5"
                          style={{ color: "var(--color-ink-faint)" }}
                        >
                          {card.why}
                        </p>
                      </>
                    ) : (
                      <p
                        className="text-[11px] font-semibold mt-1"
                        style={{ color: "var(--color-ink-muted)" }}
                      >
                        {foundLabel}
                      </p>
                    )}

                    {/* Rig note */}
                    {card.rigNote && (
                      <div
                        className="rounded-lg p-2.5 mt-2.5"
                        style={{
                          background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))",
                          border: "1px solid color-mix(in srgb, var(--color-build) 12%, var(--color-border))",
                        }}
                      >
                        <div className="flex items-start gap-2">
                          <i
                            className="ri-ruler-line text-[10px] mt-0.5 flex-shrink-0"
                            style={{ color: "var(--color-build)" }}
                          />
                          <p
                            className="text-[10px] leading-relaxed"
                            style={{ color: "var(--color-ink-muted)" }}
                          >
                            {card.rigNote}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Shade factor */}
                    {card.shadeFactor && (
                      <div
                        className="rounded-lg p-2.5 mt-2"
                        style={{
                          background: "color-mix(in srgb, #f59e0b 5%, var(--color-surface))",
                          border: "1px solid color-mix(in srgb, #f59e0b 12%, var(--color-border))",
                        }}
                      >
                        <div className="flex items-start gap-2">
                          <i
                            className="ri-cloud-line text-[10px] mt-0.5 flex-shrink-0"
                            style={{ color: "var(--color-warning)" }}
                          />
                          <div>
                            <p className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>
                              {card.shadeFactor.label}
                            </p>
                            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                              {card.shadeFactor.note}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Charger recommendations for DC-DC card */}
                    {card.chargerRecs && card.chargerRecs.length > 0 && !satisfied && (
                      <div className="mt-3 space-y-2">
                        <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
                          Popular for {systemType}s
                        </p>
                        {card.chargerRecs.slice(0, 2).map((rec) => (
                          <div
                            key={`${rec.brand}-${rec.model}`}
                            className="rounded-lg p-2.5 border"
                            style={{
                              background: rec.isDefault
                                ? "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))"
                                : "var(--color-surface-alt)",
                              borderColor: rec.isDefault
                                ? "color-mix(in srgb, var(--color-learn) 15%, var(--color-border))"
                                : "var(--color-border)",
                            }}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                                {rec.brand} {rec.model}
                              </span>
                              <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: rec.priceTier === "budget" ? "#22c55e15" : rec.priceTier === "premium" ? "#a855f715" : "#f59e0b15", color: rec.priceTier === "budget" ? "var(--color-success)" : rec.priceTier === "premium" ? "#a855f7" : "#f59e0b" }}>
                                {rec.priceTier}
                              </span>
                              {rec.smartAltCompatible && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "#0891b215", color: "#0891b2" }}>
                                  Smart Alt
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] mt-1 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                              {rec.why}
                            </p>
                            <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                              <i className="ri-star-line mr-0.5" />
                              {rec.keyFeature}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Battery topology picker */}
                    {card.category === "battery" && !satisfied && topologyOptions.length > 0 && (
                      <div className="mt-3">
                        <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>
                          How to build your {card.recommendedSizeValue}Ah bank
                        </p>
                        <div className="space-y-2">
                          {topologyOptions.slice(0, 3).map((topo) => {
                            const isSelected = selectedTopologyId === topo.id;
                            return (
                              <button
                                key={topo.id}
                                onClick={() => {
                                  const newId = isSelected ? null : topo.id;
                                  setSelectedTopologyId(newId);
                                  if (!isSelected) onTopologySelected?.(topo);
                                }}
                                className="w-full text-left rounded-xl border p-3 cursor-pointer transition-all"
                                style={{
                                  background: isSelected
                                    ? "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))"
                                    : "var(--color-surface-alt)",
                                  borderColor: isSelected
                                    ? "color-mix(in srgb, var(--color-learn) 35%, var(--color-border))"
                                    : "var(--color-border)",
                                }}
                              >
                                <div className="flex items-center gap-2">
                                  <div
                                    className="w-5 h-5 flex items-center justify-center rounded-full border flex-shrink-0"
                                    style={{
                                      borderColor: isSelected ? "var(--color-learn)" : "var(--color-border)",
                                      background: isSelected ? "var(--color-learn)" : "transparent",
                                    }}
                                  >
                                    {isSelected && <i className="ri-check-line text-[10px] text-white" />}
                                  </div>
                                  <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                                    {topo.label}
                                  </span>
                                  <span className="text-[9px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>
                                    ~{Math.round(topo.units * (topo.unitAh / 50) * 5.5)}kg total
                                  </span>
                                </div>
                                <div className="ml-7 mt-1.5 space-y-1">
                                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                                    <span>{topo.totalAh}Ah total</span>
                                    <span>{topo.bankVoltage}V</span>
                                    <span>~{topo.estimatedMaxDischargeA}A max discharge</span>
                                  </div>
                                  {isSelected && (
                                    <>
                                      <div className="flex flex-wrap gap-1 mt-1">
                                        {topo.pros.slice(0, 2).map((pro, i) => (
                                          <span key={`pro-${i}`} className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))", color: "var(--color-success)" }}>
                                            <i className="ri-add-line mr-0.5" />{pro}
                                          </span>
                                        ))}
                                      </div>
                                      <div className="flex flex-wrap gap-1 mt-1">
                                        {topo.cons.slice(0, 2).map((con, i) => (
                                          <span key={`con-${i}`} className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)" }}>
                                            <i className="ri-subtract-line mr-0.5" />{con}
                                          </span>
                                        ))}
                                      </div>
                                      <p className="text-[9px] mt-1 italic" style={{ color: "var(--color-ink-faint)" }}>
                                        <i className="ri-ruler-line mr-0.5" />
                                        {topo.fitmentNotes}
                                      </p>
                                    </>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Compatibility note */}
                    <div
                      className="rounded-lg p-2.5 mt-2.5"
                      style={{
                        background:
                          "color-mix(in srgb, var(--color-learn) 4%, var(--color-surface))",
                        border:
                          "1px solid color-mix(in srgb, var(--color-learn) 12%, var(--color-border))",
                      }}
                    >
                      <div className="flex items-start gap-2">
                        <i
                          className="ri-shield-check-line text-[10px] mt-0.5 flex-shrink-0"
                          style={{ color: "var(--color-learn)" }}
                        />
                        <p
                          className="text-[10px] leading-relaxed"
                          style={{ color: "var(--color-ink-muted)" }}
                        >
                          {card.compatNote}
                        </p>
                      </div>
                    </div>

                    {/* Edge cases */}
                    {card.edgeCases.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {card.edgeCases.map((edge, idx) => (
                          <div
                            key={idx}
                            className="flex items-start gap-2"
                          >
                            <i
                              className="ri-error-warning-line text-[10px] mt-0.5 flex-shrink-0"
                              style={{ color: "var(--color-warning)" }}
                            />
                            <p
                              className="text-[10px] leading-relaxed"
                              style={{ color: "var(--color-warning)" }}
                            >
                              {edge}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Browse button */}
                    {!satisfied && (() => {
                      // For battery card, if a topology is selected, browse for the unit size
                      const selectedTopo = card.category === "battery" && selectedTopologyId
                        ? topologyOptions.find((t) => t.id === selectedTopologyId)
                        : null;
                      const browseValue = selectedTopo ? selectedTopo.unitAh : card.recommendedSizeValue;
                      const browseLabel = selectedTopo
                        ? `${selectedTopo.units}x ${selectedTopo.unitAh}Ah`
                        : card.recommendedSize;
                      return (
                        <button
                          onClick={() =>
                            onBrowseCategory(card.category, card.capability, browseValue, card.unit)
                          }
                          className="mt-3 flex items-center gap-2 px-4 py-2.5 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                          style={{ background: card.color }}
                        >
                          <i className="ri-search-line" />
                          Browse {browseLabel} {card.label.toLowerCase()}
                          {brandLabel}
                          <i className="ri-arrow-right-line ml-auto" />
                        </button>
                      );
                    })()}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Progress summary */}
      <div
        className="rounded-xl border p-3 flex items-center gap-3"
        style={{
          background: "var(--color-surface-alt)",
          borderColor: "var(--color-border)",
        }}
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{
            background:
              satisfiedCount >= requiredTotal
                ? "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))"
                : "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
          }}
        >
          <i
            className={`${satisfiedCount >= requiredTotal ? "ri-check-double-line" : "ri-list-check"} text-sm`}
            style={{
              color:
                satisfiedCount >= requiredTotal
                  ? "var(--color-success)"
                  : "var(--color-learn)",
            }}
          />
        </div>
        <div className="flex-1">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            {satisfiedCount >= requiredTotal
              ? "All required components found"
              : `${satisfiedCount} of ${requiredTotal} required components added`}
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            {satisfiedCount >= requiredTotal
              ? "You can continue to the wire guide, or keep browsing for optional gear."
              : "Tap any card above to browse real products from the database."}
          </p>
        </div>
        {satisfiedCount < requiredTotal && (
          <span
            className="text-[10px] font-bold px-2 py-1 rounded-full flex-shrink-0"
            style={{
              background:
                "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))",
              color: "var(--color-learn)",
            }}
          >
            {requiredTotal - satisfiedCount} needed
          </span>
        )}
      </div>

      {/* Skip to manual */}
      <div className="flex items-center gap-3 pt-1">
        <button
          onClick={onSkipToManual}
          className="flex items-center gap-1.5 px-4 py-3 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
          style={{
            borderColor: "var(--color-border)",
            color: "var(--color-ink-muted)",
          }}
        >
          <i className="ri-search-line" />
          Search manually
        </button>
      </div>
    </div>
  );
}