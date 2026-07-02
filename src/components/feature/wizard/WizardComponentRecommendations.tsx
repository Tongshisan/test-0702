/**
 * WizardComponentRecommendations
 *
 * Maps wizard sizing results to actual component shopping list.
 * Shows: how many batteries, what size inverter, how many panels,
 * what MPPT, cable sizes, etc. Each item links to the relevant tool.
 * 
 * v4: Rig-aware component recommendations with:
 *     - Alternator-aware DCDC sizing (not just battery-driven)
 *     - Battery physical fit warning for van/RTT builds
 *     - Inverter surge factor for inductive loads
 *     - Voltage-aware MPPT sizing (not arbitrary 10A per panel)
 *     - Definitive panel wiring config (no "or series/or parallel")
 *     - Confidence ranges, required vs recommended, portable solar, etc.
 */

import { useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import type { SystemType } from "@/lib/systemData";
import {
  checkSolarCapacity,
  getPanelConfigForRig,
  getPanelCheckerPrefill,
  getDcdcPrefill,
  calculateRealWorldSolarW,
  type AltChargingRec,
} from "@/lib/solarCapacity";
import { roundToNearestPracticalW } from "@/components/feature/wizard/loads/LoadDailyBreakdown";

interface WizardComponentRecommendationsProps {
  sizingResult: {
    batteryAh: number;
    solarW: number;
    dailyWh: number;
    sunHours: number;
  };
  voltage: number;
  systemType: string;
  selectedLoads: Set<string>;
  hasInverter: boolean;
  maxSingleLoadWatts: number;
  totalAcWatts: number;
  /** Region ID from wizard location step (e.g. "au-qld") */
  regionId?: string;
}

interface ComponentRec {
  id: string;
  category: string;
  icon: string;
  color: string;
  title: string;
  value: string;
  subtext: string;
  detail: string;
  linkTo: string;
  linkLabel: string;
  urgency: "required" | "recommended" | "optional";
  warning?: string;
}

// Common alternator reference ranges by rig type — used for initial DC-DC sizing only.
// These are typical installed sizes, not verified data. Users should confirm their actual alternator rating.
const ALTERNATOR_CAPACITY: Record<string, { typicalA: number; maxA: number; note: string }> = {
  van:            { typicalA: 120, maxA: 180, note: "Modern vans often have smart alternators that reduce output when battery is 'full'." },
  rv:             { typicalA: 160, maxA: 220, note: "RV alternators are beefy but also power chassis systems (lights, dash, etc)." },
  ute:            { typicalA: 80,  maxA: 120, note: "Common 4WD ute alternator sizes range from 80-120A. Confirm your actual alternator rating before sizing a DC-DC charger." },
  camper_trailer: { typicalA: 0,   maxA: 0,   note: "No alternator — tow vehicle only. DCDC draws from tow vehicle's system." },
  caravan:        { typicalA: 0,   maxA: 0,   note: "No alternator — tow vehicle only." },
  motorhome:      { typicalA: 160, maxA: 220, note: "Motorhome chassis alternator." },
  slide_on:       { typicalA: 80,  maxA: 120, note: "Truck chassis alternator." },
  rooftop_tent:   { typicalA: 80,  maxA: 120, note: "Vehicle alternator only. RTT blocks roof — solar is minimal." },
  truck_camper:   { typicalA: 120, maxA: 160, note: "Pickup truck alternator." },
  // Stationary — no alternator
  cabin:          { typicalA: 0, maxA: 0, note: "No vehicle alternator. Grid-tie or generator primary." },
  shed:           { typicalA: 0, maxA: 0, note: "No vehicle alternator." },
  marine:         { typicalA: 0, maxA: 0, note: "Engine alternator if present. Shore power primary for most." },
  skoolie:        { typicalA: 160, maxA: 240, note: "School bus chassis alternator — often very high capacity." },
  tiny_home:      { typicalA: 0, maxA: 0, note: "No vehicle alternator." },
  houseboat:      { typicalA: 0, maxA: 0, note: "Engine alternator if present. Shore power or generator primary." },
  narrowboat:     { typicalA: 0, maxA: 0, note: "Engine alternator if present. Shore power at moorings." },
};

// Physical space estimates by rig type — used for battery count warnings only.
// These are rough guides, not verified data. Users should measure their actual available space.
const BATTERY_FIT: Record<string, { maxAh: number; maxCount: number; note: string }> = {
  van:            { maxAh: 300, maxCount: 2, note: "Many van builds fit 1-2 batteries under the bed or in a rear cabinet. Measure your space before buying." },
  rv:             { maxAh: 300, maxCount: 4, note: "RVs have dedicated battery bays. 4×300Ah = 1200Ah possible." },
  cabin:          { maxAh: 300, maxCount: 8, note: "Cabins have unlimited space. Battery shed or utility room." },
  marine:         { maxAh: 300, maxCount: 4, note: "Battery boxes in engine room or bilge. Weight matters on boats." },
  shed:           { maxAh: 300, maxCount: 4, note: "Workshop shelf or wall mount. Space rarely the issue." },
  ute:            { maxAh: 200, maxCount: 2, note: "Canopy or tray space is tight. 2×200Ah = 400Ah max practical." },
  camper_trailer: { maxAh: 200, maxCount: 2, note: "Front box or interior cabinet. 2×200Ah typical." },
  caravan:        { maxAh: 200, maxCount: 3, note: "Front boot or under-bunk. 3×200Ah = 600Ah possible." },
  motorhome:      { maxAh: 300, maxCount: 4, note: "Dedicated battery compartment." },
  slide_on:       { maxAh: 200, maxCount: 2, note: "Compact slide-on unit. Space is at a premium." },
  rooftop_tent:   { maxAh: 100, maxCount: 1, note: "Minimal space. Often just one 100-120Ah battery in vehicle." },
  skoolie:        { maxAh: 300, maxCount: 6, note: "Underfloor or rear storage. Lots of space but weight matters." },
  tiny_home:      { maxAh: 300, maxCount: 4, note: "Underfloor or utility closet." },
  truck_camper:   { maxAh: 200, maxCount: 2, note: "Interior cabinet or exterior box." },
  houseboat:      { maxAh: 300, maxCount: 4, note: "Engine room or dedicated battery locker." },
  narrowboat:     { maxAh: 200, maxCount: 3, note: "Engine room or bow locker." },
};

// ── Inverter surge multiplier for inductive loads ────────────────────────
const INDUCTIVE_LOADS = new Set(["microwave", "kettle", "airfryer", "induction", "ac", "winch", "welder", "compressor", "grinder", "drill", "windlass", "watermaker", "diving"])

function getSurgeFactor(loadId: string): number {
  if (["microwave", "kettle", "toaster", "airfryer"].includes(loadId)) return 1.5;
  if (["ac", "induction", "compressor", "grinder", "drill"].includes(loadId)) return 2.5;
  if (["winch", "welder", "windlass", "diving"].includes(loadId)) return 3.0;
  return 1.2;
}

/* ── Rig Identity Strip ──────────────────────────────────────────────── */

function RigIdentityStrip({ systemType }: { systemType: string }) {
  const meta = SYSTEM_TYPE_META[systemType];
  const rigLabel = meta?.label?.split(" / ")[0] ?? "Rig";
  const rigColor = meta?.color ?? "var(--color-learn)";

  return (
    <div className="flex items-center gap-2 mb-4 px-1">
      <div
        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
        style={{ background: `${rigColor}15`, border: `2px solid ${rigColor}30` }}
      >
        <i className="ri-caravan-line text-sm" style={{ color: rigColor }} />
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Your {rigLabel}</span>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${rigColor}15`, color: rigColor }}>Components</span>
      </div>
    </div>
  );
}

export default function WizardComponentRecommendations({
  sizingResult,
  voltage,
  systemType,
  selectedLoads,
  hasInverter,
  maxSingleLoadWatts,
  totalAcWatts,
  regionId = "au",
}: WizardComponentRecommendationsProps) {
  const navigate = useNavigate();

  // ── Real-world solar capacity check ────────────────────────────────────
  const capacityCheck = checkSolarCapacity(systemType, sizingResult.solarW);
  const displaySolarW = capacityCheck.cappedSolarW;
  const panelConfig = getPanelConfigForRig(systemType, sizingResult.solarW);

  // ── Unified derating: theoretical vs real-world solar needed (uses region + rig type) ──
  // Uses calculateRealWorldSolarW with regional solar defaults (since no location profile
  // exists at wizard stage). This includes: roof mount, heat, dust, regional tilt/azimuth defaults.
  const solarResult = calculateRealWorldSolarW(
    sizingResult.solarW,    // theoreticalW = load-based sizing
    sizingResult.solarW,    // nameplateW = same at wizard stage (no installed panels yet)
    systemType as SystemType,
    regionId,
    null,                   // no location profile yet — use regional defaults
  );
  const theoreticalSolarW = sizingResult.solarW;
  const realWorldSolarW = roundToNearestPracticalW(solarResult.installRecommendW); // how much to INSTALL, rounded to configurable size
  const derate_loss_pct = solarResult.totalLossPct;

  // ── Round battery Ah to nearest real-world product size ─────────────────────
  // Nobody sells 388Ah. Round up to next standard available product size.
  const STANDARD_AH_SIZES = [100, 120, 150, 200, 280, 300, 400, 500, 600];
  const roundedBatteryAh = STANDARD_AH_SIZES.find((s) => s >= sizingResult.batteryAh) ?? Math.ceil(sizingResult.batteryAh / 50) * 50;

  // ── Confidence range calculation ───────────────────────────────────────────
  const batteryMin = Math.round(roundedBatteryAh * 0.9);
  const batteryMax = roundedBatteryAh;
  const solarMin = Math.round(displaySolarW * 0.9);
  const solarMax = Math.round(displaySolarW * 1.1);

  // ── Battery recommendation with physical fit check ─────────────────────
  const batteryFit = BATTERY_FIT[systemType] ?? { maxAh: 300, maxCount: 2, note: "" };
  const batteryRec = ((): { count: number; ahEach: number; type: string; fitWarning: string | null } => {
    const ah = roundedBatteryAh; // use rounded-to-standard-size value
    const maxTotalAh = batteryFit.maxAh * batteryFit.maxCount;
    
    // If math exceeds physical fit, warn but don't cap
    const exceedsFit = ah > maxTotalAh;
    
    if (voltage === 24) {
      if (ah <= 100) return { count: 1, ahEach: 100, type: "100Ah 24V LiFePO4", fitWarning: null };
      if (ah <= 200) return { count: 1, ahEach: 200, type: "200Ah 24V LiFePO4", fitWarning: null };
      if (ah <= 300) return { count: 2, ahEach: 200, type: "2×200Ah 24V LiFePO4", fitWarning: exceedsFit ? batteryFit.note : null };
      return { count: 2, ahEach: 300, type: "2×300Ah 24V LiFePO4", fitWarning: exceedsFit ? batteryFit.note : null };
    }
    // 12V
    if (ah <= 100) return { count: 1, ahEach: 100, type: "100Ah 12V LiFePO4", fitWarning: null };
    if (ah <= 200) return { count: 1, ahEach: 200, type: "200Ah 12V LiFePO4", fitWarning: null };
    if (ah <= 300) return { count: 1, ahEach: 300, type: "300Ah 12V LiFePO4", fitWarning: null };
    if (ah <= 400) return { count: 2, ahEach: 200, type: "2×200Ah 12V LiFePO4 parallel", fitWarning: exceedsFit ? batteryFit.note : null };
    return { count: 2, ahEach: 300, type: "2×300Ah 12V LiFePO4 parallel", fitWarning: exceedsFit ? batteryFit.note : null };
  })();

  // ── Inverter recommendation with SURGE FACTOR ────────────────────────────
  const inverterRec = ((): { watts: number; type: string; note: string; surgeWatts: number } | null => {
    if (!hasInverter) return null;
    
    // Find the highest surge among selected inductive loads
    let maxSurgeWatts = maxSingleLoadWatts;
    selectedLoads.forEach((loadId) => {
      if (INDUCTIVE_LOADS.has(loadId)) {
        // We need to find the actual wattage from the loads config
        // For now, use the maxSingleLoadWatts × surge factor as a safe upper bound
        maxSurgeWatts = Math.max(maxSurgeWatts, Math.round(maxSingleLoadWatts * getSurgeFactor(loadId)));
      }
    });
    
    // Use the higher of: continuous load × 1.2 OR peak surge
    const minW = Math.max(
      Math.ceil(maxSingleLoadWatts * 1.2 / 100) * 100,
      Math.ceil(maxSurgeWatts / 100) * 100
    );
    
    if (minW <= 1500) return { watts: 1500, type: "1500W pure sine", note: "Runs kettle, laptop, small appliances", surgeWatts: Math.round(1500 * 2) };
    if (minW <= 2000) return { watts: 2000, type: "2000W pure sine", note: "Runs microwave, induction, coffee machine", surgeWatts: Math.round(2000 * 2.5) };
    if (minW <= 3000) return { watts: 3000, type: "3000W pure sine", note: "Full household AC in a van or cabin", surgeWatts: Math.round(3000 * 2.5) };
    return { watts: 5000, type: "5000W pure sine", note: "Heavy-duty for cabins, skoolies, full off-grid", surgeWatts: Math.round(5000 * 3) };
  })();

  // ── MPPT recommendation — VOLTAGE AWARE ──────────────────────────────────
  const mpptRec = ((): { amps: number; note: string } => {
    // Calculate actual panel current: watts / panelVoltage
    // Typical panel Vmp: ~18V for 12V panels, ~36V for 24V panels
    const panelVmp = voltage === 24 ? 36 : 18;
    const panelCurrent = Math.ceil((panelConfig.wattsEach * panelConfig.count) / panelVmp);
    const needed = Math.ceil(panelCurrent * 1.25 / 5) * 5; // round up to nearest 5A with 25% margin
    
    if (needed <= 20) return { amps: 20, note: `Handles ${panelConfig.config} at ${voltage}V with margin` };
    if (needed <= 30) return { amps: 30, note: `Handles ${panelConfig.config} at ${voltage}V with margin` };
    if (needed <= 50) return { amps: 50, note: `Handles ${panelConfig.config} at ${voltage}V comfortably` };
    return { amps: 60, note: `Large array controller at ${voltage}V with room to grow` };
  })();

  // ── Cable recommendation — sized to ACTUAL peak load ───────────────────
  const cableRec = ((): { size: string; note: string } => {
    // Size to inverter surge peak, not arbitrary battery C/5
    const peakCurrent = inverterRec 
      ? Math.ceil(inverterRec.surgeWatts / voltage)
      : Math.ceil((sizingResult.batteryAh * voltage * 0.5) / voltage); // 0.5C discharge as fallback
    
    if (peakCurrent <= 50) return { size: "6 B&S / 4 AWG", note: `Main battery cables — rated for ${peakCurrent}A peak load` };
    if (peakCurrent <= 100) return { size: "2 B&S / 2 AWG", note: `Thick cables — rated for ${peakCurrent}A peak load` };
    if (peakCurrent <= 150) return { size: "1/0 B&S / 1/0 AWG", note: `Heavy-duty — rated for ${peakCurrent}A peak load` };
    return { size: "2/0 B&S / 2/0 AWG", note: `Very heavy-duty — rated for ${peakCurrent}A+ peak load` };
  })();

  // ── DC-DC / Alternator recommendation — 50% RULE ──────────────────────
  // Industry rule of thumb: largest DC-DC = ~50% of alternator rating,
  // leaving headroom for vehicle systems (ECU, lights, fans, etc).
  const dcdcRec = ((): { amps: number; note: string; isRequired: boolean; alternatorWarning: string | null } | null => {
    const vehicleTypes = ["van", "rv", "ute", "camper_trailer", "caravan", "motorhome", "slide_on", "truck_camper", "rooftop_tent", "skoolie"];
    if (!vehicleTypes.includes(systemType)) return null;

    const alt = ALTERNATOR_CAPACITY[systemType] ?? { typicalA: 100, maxA: 140, note: "" };
    const isRequired = ["ute", "rooftop_tent"].includes(systemType);

    // Largest practical DC-DC = floor(50% of alternator), capped at real product sizes
    const maxDcdcA = Math.floor(alt.typicalA * 0.5);
    const PRACTICAL_DCDC_SIZES = [20, 25, 30, 40, 50, 60];
    const recommendedA = PRACTICAL_DCDC_SIZES.filter((a) => a <= maxDcdcA).pop() ?? 20;

    const altWarning = maxDcdcA < 20
      ? `Your ${systemType}'s alternator is ~${alt.typicalA}A — very small. A ${recommendedA}A DC-DC is the largest safe option.`
      : `Your ${systemType} typically has a ~${alt.typicalA}A alternator. We've sized your DC-DC at 50% of that — ${recommendedA}A. Update your vehicle make, model, and year in Rig Hub for a precise alternator size.`;

    return {
      amps: recommendedA,
      note: `${recommendedA}A DC-DC charger — largest practical size for a ~${alt.typicalA}A alternator (50% rule). Charges your house battery while driving.`,
      isRequired,
      alternatorWarning: altWarning,
    };
  })();

  // ── Portable solar sizing ──────────────────────────────────────────────
  const portableSolarRec = ((): { watts: number; hoursNeeded: number; note: string } | null => {
    if (capacityCheck.fits) return null;
    const gapW = capacityCheck.overByW;
    const portableW = Math.min(400, Math.max(100, Math.ceil(gapW / 2 / 50) * 50));
    const hoursNeeded = Math.ceil((gapW * sizingResult.sunHours) / (portableW * 0.85)); // 85% for ground deploy
    return {
      watts: portableW,
      hoursNeeded,
      note: `${portableW}W portable, angled South, ~${hoursNeeded}h = covers your ${gapW}W gap on cloudy days`,
    };
  })();

  // ── Shore power charge time ────────────────────────────────────────────
  const shoreChargeRec = ((): { chargerAmps: number; hoursToFull: number; note: string } | null => {
    if (capacityCheck.fits) return null;
    const chargerAmps = sizingResult.batteryAh <= 200 ? 15 : sizingResult.batteryAh <= 400 ? 25 : 40;
    const chargeWatts = chargerAmps * voltage;
    const whNeeded = sizingResult.batteryAh * voltage * 0.5; // 50% to 100% = half capacity
    const hoursToFull = Math.ceil(whNeeded / chargeWatts);
    return {
      chargerAmps,
      hoursToFull,
      note: `${chargerAmps}A charger = full recharge in ~${hoursToFull} hours at a powered site`,
    };
  })();

  // ── Generator runtime ──────────────────────────────────────────────────
  const generatorRec = ((): { watts: number; hoursToRecharge: number; note: string } | null => {
    if (capacityCheck.overByPercent < 80) return null;
    const genW = sizingResult.batteryAh <= 200 ? 2000 : 3500;
    const whNeeded = sizingResult.batteryAh * voltage * 0.5;
    const hoursToRecharge = Math.ceil(whNeeded / (genW * 0.85)); // 85% charging efficiency
    return {
      watts: genW,
      hoursToRecharge,
      note: `${genW}W generator: ~${hoursToRecharge}h to recharge from 50% on a rainy week`,
    };
  })();

  // Build panel link with prefill
  const panelPrefill = getPanelCheckerPrefill(systemType, sizingResult.solarW, voltage);
  const panelLinkWithParams = `/panel-checker?${new URLSearchParams(panelPrefill).toString()}`;

  // ── Build WHY explanations driven by actual load selections ─────────────────
  // Battery "why" string: driven by autonomy days + usable Wh
  const batteryWhyText = (() => {
    const usableKwh = (sizingResult.batteryAh * voltage * 0.9 / 1000).toFixed(1);
    const autonomyDaysCalc = Math.max(1, Math.floor((sizingResult.batteryAh * voltage * 0.9) / Math.max(sizingResult.dailyWh, 1)));
    const highestLoadWatts = maxSingleLoadWatts;
    const maxDischargeA = highestLoadWatts > 0 ? Math.ceil(highestLoadWatts / voltage) : 0;
    const parts: string[] = [
      `Your ${sizingResult.batteryAh}Ah bank gives you ${usableKwh}kWh of usable energy — enough for ${autonomyDaysCalc} day${autonomyDaysCalc !== 1 ? "s" : ""} without any sun.`,
    ];
    if (hasInverter) {
      parts.push(`Your biggest AC load (${maxSingleLoadWatts}W) needs at least ${maxDischargeA}A peak discharge. LiFePO4 handles this without voltage sag.`);
    }
    if (batteryRec.count > 1) {
      parts.push(`${batteryRec.count} batteries wired in parallel keeps the ${voltage}V rail stable under peak load.`);
    }
    return parts.join(" ");
  })();

  // Solar "why" string: explains the two-number system
  const solarWhyText = capacityCheck.fits
    ? `Your ${sizingResult.dailyWh >= 1000 ? (sizingResult.dailyWh / 1000).toFixed(1) + "kWh" : sizingResult.dailyWh + "Wh"} daily load needs ${theoreticalSolarW}W in perfect lab conditions (STC). In the real world—with heat, dust, and flat-roof mounting—you lose ~${derate_loss_pct}% of rated output, so you should install at least ${realWorldSolarW}W of panel to actually cover it.`
    : `The math says you need ${theoreticalSolarW}W (STC) — real-world with losses: ${realWorldSolarW}W — but your ${systemType}\'s roof can only fit ${displaySolarW}W. See alternative charging below to bridge the ${capacityCheck.overByW}W gap.`;

  // Build the recommendations array
  const recommendations: ComponentRec[] = [
    {
      id: "battery",
      category: "Battery Bank",
      icon: "ri-battery-line",
      color: "var(--color-learn)",
      title: batteryRec.type,
      value: `${batteryMin}-${batteryMax}Ah range`,
      subtext: `${batteryRec.count} × ${batteryRec.ahEach}Ah LiFePO4 · ${voltage}V system`,
      detail: batteryWhyText,
      linkTo: "/battery-bank",
      linkLabel: "Size your battery bank",
      urgency: "required",
      warning: batteryRec.fitWarning ?? undefined,
    },
    {
      id: "panels",
      category: "Solar Array",
      icon: "ri-sun-line",
      color: "var(--color-build)",
      title: panelConfig.config,
      value: `${solarMin}-${solarMax}W range`,
      subtext: `${panelConfig.count} panels · ${panelConfig.wattsEach}W each · ${sizingResult.sunHours}h sun/day`,
      detail: solarWhyText,
      linkTo: panelLinkWithParams,
      linkLabel: "Check panel config",
      urgency: "required",
    },
    {
      id: "mppt",
      category: "MPPT Charge Controller",
      icon: "ri-flashlight-line",
      color: "#c8860a",
      title: `${mpptRec.amps}A MPPT`,
      value: `${mpptRec.amps}A`,
      subtext: "Maximum Power Point Tracking charger",
      detail: `${mpptRec.note}. MPPT is 20-30% more efficient than PWM. Essential for ${voltage}V systems with ${panelConfig.count}+ panels.`,
      linkTo: "/mppt-sizer",
      linkLabel: "Size your MPPT",
      urgency: "required",
    },
    ...(inverterRec
      ? [
          {
            id: "inverter",
            category: "Inverter",
            icon: "ri-plug-line",
            color: "#5a7a96",
            title: inverterRec.type,
            value: `${inverterRec.watts}W`,
            subtext: `Pure sine wave · ${inverterRec.surgeWatts}W surge capacity`,
            detail: `${inverterRec.note}. Your biggest single load is ${maxSingleLoadWatts}W. We add surge headroom for inductive loads (microwaves, compressors, motors). Pure sine wave protects sensitive electronics.`,
            linkTo: "/inverter-sizer",
            linkLabel: "Size your inverter",
            urgency: "required" as const,
          },
        ]
      : []),
    {
      id: "cables",
      category: "Cables & Fuses",
      icon: "ri-git-branch-line",
      color: "#8b6914",
      title: cableRec.size,
      value: "Cabling kit",
      subtext: "Battery cables, solar cable, fuses, isolators",
      detail: `${cableRec.note}. Undersized cables waste power as heat and are a fire risk. Use the cable checker to verify every run in your ${systemType}.`,
      linkTo: "/cable-checker",
      linkLabel: "Check your cables",
      urgency: "required",
    },
    ...(dcdcRec
      ? [
          {
            id: "dcdc",
            category: "DC-DC Charger",
            icon: "ri-car-line",
            color: "#6b8e5a",
            title: `${dcdcRec.amps}A DC-DC`,
            value: `${dcdcRec.amps}A`,
            subtext: "Charges from vehicle alternator while driving",
            detail: `${dcdcRec.note}.${dcdcRec.isRequired ? " REQUIRED for your rig type — you can't fit enough solar alone." : ""} ${dcdcRec.alternatorWarning ?? "Essential for vehicle-mounted builds. Charges your house battery from the alternator while driving — often faster than solar on cloudy days."}`,
            linkTo: `/dcdc-sizer?${new URLSearchParams(getDcdcPrefill(sizingResult.batteryAh, voltage)).toString()}`,
            linkLabel: "Size your DC-DC",
            urgency: dcdcRec.isRequired ? ("required" as const) : ("recommended" as const),
            warning: dcdcRec.alternatorWarning ?? undefined,
          },
        ]
      : []),
  ];

  const requiredCount = recommendations.filter((r) => r.urgency === "required").length;

  // ── Collapsed state per card ──────────────────────────────────────────
  const [expandedCards, setExpandedCards] = useState<Set<string>>(new Set());
  const toggleCard = (id: string) => setExpandedCards((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  // ── Real product lookups from DB ──────────────────────────────────────
  const [realProducts, setRealProducts] = useState<Record<string, { brand: string; model_name: string; id: string; image_url: string | null }[]>>({});
  useEffect(() => {
    const catMap: Record<string, { category: string; voltageFilter?: number }> = {
      battery: { category: "battery", voltageFilter: voltage },
      panels: { category: "solar_panel" },
      mppt: { category: "mppt_charger" },
      inverter: { category: "inverter", voltageFilter: voltage },
      dcdc: { category: "dc_dc_charger" },
    };
    const fetchAll = async () => {
      const result: typeof realProducts = {};
      for (const [recId, opts] of Object.entries(catMap)) {
        let query = supabase
          .from("products")
          .select("id, brand, model_name, image_url")
          .eq("category", opts.category)
          .eq("status", "approved");
        if (opts.voltageFilter) {
          query = query.eq("voltage_v", opts.voltageFilter);
        }
        const { data } = await query.limit(3);
        if (data && data.length > 0) result[recId] = data as { brand: string; model_name: string; id: string }[];
      }
      setRealProducts(result);
    };
    fetchAll();
  }, [voltage]);

  // ── Upgrade path phasing text ──────────────────────────────────────────
  const upgradePhaseText: Record<string, string> = {
    battery: batteryRec.count > 1
      ? `Phase 1: Start with 1×${batteryRec.ahEach}Ah and add the 2nd battery later — parallel lithium adds are simple.`
      : "",
    panels: panelConfig.count > 2
      ? `Phase 1: Start with ${Math.ceil(panelConfig.count / 2)}×${panelConfig.wattsEach}W now. The MPPT can handle the full array when you add more panels.`
      : "",
    dcdc: "",
    mppt: "",
    inverter: "",
    cables: "",
  };

  // ── Category completion ─────────────────────────────────────────────
  const completionGroups = [
    { label: "Power", done: 1, total: 1 },
    { label: "Charging", done: recommendations.filter((r) => ["mppt", "dcdc"].includes(r.id)).length, total: 2 },
    { label: "Conversion", done: hasInverter ? 1 : 0, total: hasInverter ? 1 : 0 },
    { label: "Safety", done: 0, total: 1 },
  ].filter((g) => g.total > 0);

  return (
    <div className="mb-5">
      {/* Rig identity strip */}
      <RigIdentityStrip systemType={systemType} />

      {/* Title */}
      <div className="mb-4">
        <h2 className="text-lg md:text-xl font-black mb-1" style={{ color: "var(--color-ink)" }}>What you&apos;ll need</h2>
        <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          {requiredCount} core components to build this system. Tap any card to expand details.
        </p>
      </div>

      {/* Category completion bar */}
      {completionGroups.length > 0 && (
        <div className="flex items-center gap-3 mb-4 flex-wrap">
          {completionGroups.map((g) => (
            <div key={g.label} className="flex items-center gap-1.5">
              <div className="flex gap-0.5">
                {Array.from({ length: g.total }).map((_, i) => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full"
                    style={{ background: i < g.done ? "var(--color-learn)" : "var(--color-border)" }}
                  />
                ))}
              </div>
              <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{g.label}</span>
            </div>
          ))}
        </div>
      )}

    <div
      className="rounded-2xl overflow-hidden"
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
      }}
    >

      {/* Solar capacity warning banner */}
      {!capacityCheck.fits && (
        <div
          className="mx-4 md:mx-5 mb-3 mt-3 rounded-xl p-3"
          style={{
            background: "color-mix(in srgb, var(--color-build) 6%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-build) 20%, var(--color-surface))",
          }}
        >
          <div className="flex items-start gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-build) 15%, var(--color-surface))" }}>
              <i className="ri-information-line text-sm" style={{ color: "var(--color-build)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-build)" }}>
                Solar capped at {displaySolarW}W — your {systemType} has a {capacityCheck.cappedSolarW}W physical limit
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                The math says you need {sizingResult.solarW}W, but most {systemType}s can&apos;t fit more than {capacityCheck.cappedSolarW}W on the roof.
                {" "}{capacityCheck.capReason}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Daily energy target + solar option card */}
      <div className="mx-4 md:mx-5 mb-4 mt-3 rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-build) 18%, var(--color-surface))" }}>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 15%, var(--color-surface))" }}>
            <i className="ri-flashlight-line text-xs" style={{ color: "var(--color-build)" }} />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-build)" }}>Daily energy target &amp; solar option</span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg p-2.5" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>⚡ Daily energy need</p>
            <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{sizingResult.dailyWh >= 1000 ? `${(sizingResult.dailyWh / 1000).toFixed(1)}kWh` : `${Math.round(sizingResult.dailyWh)}Wh`}</p>
            <p className="text-[9px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>What you need to produce or deliver each day, from any source</p>
          </div>
          <div className="rounded-lg p-2.5" style={{ background: "color-mix(in srgb, var(--color-build) 6%, var(--color-card))", border: "1px solid color-mix(in srgb, var(--color-build) 25%, var(--color-border))" }}>
            <p className="text-[9px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-build)" }}>🔆 If using solar</p>
            <p className="text-lg font-black" style={{ color: "var(--color-build)" }}>{realWorldSolarW}<span className="text-sm font-bold ml-0.5">W</span></p>
            <p className="text-[9px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>Install this much panel — after ~{derate_loss_pct}% heat/dust/mount losses</p>
          </div>
        </div>
        {!capacityCheck.fits && (
          <p className="text-[10px] mt-2 font-semibold" style={{ color: "var(--color-ink-muted)" }}>
            <i className="ri-information-line mr-1" />
            Can&apos;t fit that much on your roof? DC-DC + shore power can cover the gap — see alternatives below.
          </p>
        )}
      </div>

      {/* Component cards — collapsed by default */}
      <div className="px-4 md:px-5 pb-5 space-y-2">
        {recommendations.map((rec) => {
          const isExpanded = expandedCards.has(rec.id);
          const phaseText = upgradePhaseText[rec.id];
          const matchedProducts = realProducts[rec.id] ?? [];

          return (
            <div
              key={rec.id}
              className="rounded-xl border transition-all duration-200"
              style={{
                background: "var(--color-card)",
                borderColor: rec.warning ? "color-mix(in srgb, #f97316 30%, var(--color-border))" : "var(--color-border)",
              }}
            >
              {/* Collapsed header — always visible */}
              <button
                className="w-full flex items-center gap-3 p-3 md:p-4 text-left cursor-pointer"
                onClick={() => toggleCard(rec.id)}
              >
                <div
                  className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: `${rec.color}12` }}
                >
                  <i className={`${rec.icon} text-sm`} style={{ color: rec.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: rec.color }}>
                      {rec.category}
                    </span>
                    <span
                      className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                      style={{
                        background: rec.urgency === "required"
                          ? "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))"
                          : "color-mix(in srgb, #f97316 10%, var(--color-surface))",
                        color: rec.urgency === "required" ? "var(--color-learn)" : "var(--color-warning)",
                      }}
                    >
                      {rec.urgency}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{rec.title}</p>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md flex-shrink-0" style={{ background: `${rec.color}12`, color: rec.color }}>
                      {rec.value}
                    </span>
                  </div>
                </div>
                <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0`} style={{ color: "var(--color-ink-faint)" }} />
              </button>

              {/* Expanded detail */}
              {isExpanded && (
                <div className="px-3 md:px-4 pb-3 md:pb-4 pt-0 space-y-3 border-t" style={{ borderColor: "var(--color-border-light)" }}>
                  <p className="text-[11px] leading-relaxed pt-2" style={{ color: "var(--color-ink-muted)" }}>
                    {rec.detail}
                  </p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{rec.subtext}</p>

                  {/* Warning */}
                  {rec.warning && (
                    <div className="rounded-lg p-2 flex items-start gap-2" style={{ background: "color-mix(in srgb, #f97316 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, #f97316 15%, var(--color-surface))" }}>
                      <i className="ri-error-warning-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-warning)" }}>{rec.warning}</p>
                    </div>
                  )}

                  {/* Upgrade phase */}
                  {phaseText && (
                    <div className="rounded-lg p-2.5 flex items-start gap-2" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))" }}>
                      <i className="ri-map-pin-range-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
                      <p className="text-[10px] leading-relaxed font-semibold" style={{ color: "var(--color-learn)" }}>{phaseText}</p>
                    </div>
                  )}

                  {/* Real products from DB */}
                  {matchedProducts.length > 0 && (
                    <div>
                      <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>Real products in our database</p>
                      <div className="flex flex-wrap gap-2">
                        {matchedProducts.map((p) => (
                          <button
                            key={p.id}
                            onClick={() => navigate(`/components?q=${encodeURIComponent(p.brand + " " + p.model_name)}`)}
                            className="group flex items-center gap-2 text-[10px] font-semibold px-2.5 py-1.5 rounded-lg cursor-pointer transition-all hover:opacity-80 whitespace-nowrap"
                            style={{ background: `${rec.color}10`, color: rec.color, border: `1px solid ${rec.color}25` }}
                          >
                            {p.image_url && (
                              <img src={p.image_url} alt="" className="w-5 h-5 object-contain rounded flex-shrink-0" loading="lazy" />
                            )}
                            <span>{p.brand} {p.model_name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Action link */}
                  <button
                    onClick={() => navigate(rec.linkTo)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer transition-all hover:opacity-70 whitespace-nowrap"
                    style={{ color: rec.color }}
                  >
                    <i className="ri-external-link-line text-[10px]" />
                    {rec.linkLabel}
                  </button>
                </div>
              )}
            </div>
          );
        })}

        {/* Alternative charging sources — shown only when solar is actually capped */}
        {!capacityCheck.fits && capacityCheck.altCharging.length > 0 && (
          <div
            className="rounded-xl p-3 md:p-4"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
            }}
          >
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}>
                <i className="ri-charging-pile-line text-sm" style={{ color: "var(--color-learn)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Bridge the solar gap</p>
                <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>Your roof can&apos;t fit enough solar. Add these to stay powered:</p>
              </div>
            </div>
            <div className="space-y-2.5">
              {capacityCheck.altCharging.map((alt: AltChargingRec) => (
                <div key={alt.source} className="flex items-start gap-3 rounded-lg p-2.5" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${alt.color}12` }}>
                    <i className={`${alt.icon} text-sm`} style={{ color: alt.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{alt.source}</p>
                    <p className="text-[11px] mb-0.5" style={{ color: "var(--color-ink-muted)" }}>{alt.description}</p>
                    <p className="text-[10px] font-medium" style={{ color: alt.color }}>
                      <i className="ri-check-line text-[10px] mr-1" />{alt.benefit}
                    </p>
                  </div>
                </div>
              ))}
              {portableSolarRec && (
                <div className="flex items-start gap-3 rounded-lg p-2.5" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#f9731612" }}>
                    <i className="ri-sun-line text-sm" style={{ color: "var(--color-warning)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Portable Solar (Sized)</p>
                    <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{portableSolarRec.note}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}


      </div>
    </div>
    </div>
  );
}