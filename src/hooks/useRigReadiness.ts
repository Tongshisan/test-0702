/**
 * useRigReadiness — Dual-mode hook
 *
 * Mode A (rig-hub):  useRigReadiness(system, locationProfile)
 *   → Returns lens-based readiness: build/location/loads/infrastructure scores,
 *     gaps, system snapshot, and total readiness level.
 *
 * Mode B (learn-hub): useRigReadiness(context, skillProfile, visitedCount, totalModules, visitedPages)
 *   → Returns user learning readiness: skill/learning/rig/regulation breakdown.
 *   Aliased as useBuildReadiness for backwards compatibility.
 */
import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { SYSTEM_TYPE_META, type OffGridSystem, type LocationProfile } from "@/lib/systemData";
import type { RigContext } from "@/hooks/useRigContext";
import type { SkillProfile } from "@/hooks/useSkillProfile";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import {
  getEffectiveComponents,
  systemHasDcdc,
  systemHasOrphanedSolarArrays,
  systemHasControllerWithoutArrays,
  systemHasBatteryWithoutChargeSources,
  systemHasMixedBatteryChemistries,
  systemHasSingleBattery,
  systemHasVocRisk,
  systemOrphanedArrayCount,
  systemOrphanedSolarW,
  systemHasLinkedSolar,
  systemInverterUndersizedForPeak,
  systemBatteryCRateExceeded,
  systemSolarUndersizedVsConsumption,
  systemBatteryAutonomyInsufficient,
  systemChargeControllerCurrentInsufficient,
  systemIncompleteCompletionItems,
  systemPanelTiltIsDefault,
  systemShadeRiskIsDefault,
  systemInverterChargerWithoutAcInput,
  systemLifepo4WithoutTempSensor,
  systemHasSolar,
  systemChargeSourceTypes,
  systemHasAnyChargeSource,
  systemBatteryMonitoringStatus,
  rigTypeExpectsSolar,
  rigTypeHasAlternator,
} from "@/lib/componentsBridge";
import type { AtomicInventory } from "@/lib/atomicComponents";

// ═══════════════════════════════════════════════════════════════════════════════
//  Mode B types — Learn / User Readiness
// ═══════════════════════════════════════════════════════════════════════════════

export interface RigReadinessResult {
  score: number;
  grade: "not-started" | "learning" | "building-knowledge" | "nearly-ready" | "ready";
  label: string;
  color: string;
  breakdown: ReadinessBreakdown;
  topImprovement: string | null;
}

interface ReadinessBreakdown {
  skillAssessment: number;
  learnProgress: number;
  rigCompleteness: number;
  regulationAwareness: number;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  Mode A types — Rig Hub Readiness
// ═══════════════════════════════════════════════════════════════════════════════

export type GapSeverity = "critical" | "important" | "optimise";

export interface ReadinessGap {
  id: string;
  severity: GapSeverity;
  lens: "rig" | "build" | "location" | "loads" | "infrastructure" | "season";
  title: string;
  message: string;
  fixPath?: string;
  fixLabel?: string;
  metric?: string;
  actionType?: string;
  actionData?: { categoryId?: string; route?: string; query?: string; prefill?: string };
  scoreImpact?: number;
}

export interface TripSeasonBreakdown {
  season: string;
  label: string;
  icon: string;
  color: string;
  passes: boolean;
  tripDurationDays: number;
  solarCoverage: number | null;
  batteryAutonomyDays: number | null;
  failureReason: string | null;
}

export type HealthChecklistItem = {
  id: string;
  label: string;
  points: number;
  maxPoints: number;
  isComplete: boolean;
  severity: GapSeverity;
  unlocks: string;
};

export interface RigHubReadinessResult {
  totalScore: number;
  powerScore: number;
  powerLevelLabel: string;
  powerLevelColor: string;
  levelLabel: string;
  levelColor: string;
  grade: string;
  gradeLabel: string;
  gradeColor: string;
  checklistItems: HealthChecklistItem[];
  rigScore: LensScore;
  buildScore: LensScore;
  locationScore: LensScore;
  loadScore: LensScore;
  infrastructureScore: LensScore;
  seasonScore: LensScore;
  tripReadinessScore: LensScore;
  tripSeasonBreakdown: TripSeasonBreakdown[];
  gaps: ReadinessGap[];
  vehicleGaps: ReadinessGap[];
  criticalCount: number;
  importantCount: number;
  optimiseCount: number;
  systemSnapshot: SystemSnapshot;
}

interface LensScore {
  score: number;
  color: string;
  summary: string;
}

interface SystemSnapshot {
  totalAh: number | null;
  totalSolarW: number | null;
  dailyWh: number | null;
  peakAcW: number | null;
  autonomyDays: number | null;
  solarCoverage: number | null;
}

// ═══════════════════════════════════════════════════════════════════════════════
//  Helpers — Mode B (Learn)
// ═══════════════════════════════════════════════════════════════════════════════

function getGrade(score: number): RigReadinessResult["grade"] {
  if (score < 10) return "not-started";
  if (score < 35) return "learning";
  if (score < 60) return "building-knowledge";
  if (score < 80) return "nearly-ready";
  return "ready";
}

function getLabel(grade: RigReadinessResult["grade"]): string {
  const map: Record<RigReadinessResult["grade"], string> = {
    "not-started": "Not Started",
    "learning": "Learning",
    "building-knowledge": "Building Knowledge",
    "nearly-ready": "Nearly Ready",
    "ready": "Rig Ready",
  };
  return map[grade];
}

function getColor(grade: RigReadinessResult["grade"]): string {
  const map: Record<RigReadinessResult["grade"], string> = {
    "not-started": "var(--color-foreground-400)",
    "learning": "var(--color-danger)",
    "building-knowledge": "var(--color-warning)",
    "nearly-ready": "var(--color-success)",
    "ready": "var(--color-learn)",
  };
  return map[grade];
}

const EMPTY_SET = new Set<string>();
const EMPTY_SKILL_PROFILE = {} as SkillProfile;

// ═══════════════════════════════════════════════════════════════════════════════
//  Helpers — Mode A (Rig Hub)
// ═══════════════════════════════════════════════════════════════════════════════

export function scoreColor(score: number): string {
  if (score >= 80) return "var(--color-success)";
  if (score >= 50) return "var(--color-warning)";
  return "var(--color-danger)";
}

export function calculateRigHubReadiness(
  system: OffGridSystem,
  locationProfile: LocationProfile | null,
  loadsCount?: number,
): RigHubReadinessResult {
  const ec = getEffectiveComponents(system);

  const rawAi = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  const atomicArrays = rawAi?.solarArrays ?? [];
  const hasArrayMounting = atomicArrays.length > 0 && atomicArrays.some((arr) =>
    arr.tiltAngle != null || arr.azimuth != null || arr.mountType || arr.shadeLevel || arr.soilingLevel
  );
  const autoHasAlternator = system.alternator?.hasAlternator || systemHasDcdc(system);

  // ════════════════════════════════════════════════════════════════
  //  VEHICLE METADATA GAPS
  // ════════════════════════════════════════════════════════════════
  const vehicleGaps: ReadinessGap[] = [];

  const missingDims = [
    !system.vehicleLengthM && "length",
    !system.vehicleWidthM && "width",
    !system.vehicleHeightM && "height",
  ].filter(Boolean);
  if (missingDims.length > 0) {
    vehicleGaps.push({
      id: "no-dims", severity: "optimise", lens: "rig",
      title: `Missing ${missingDims.join(", ")}`,
      message: "Add vehicle dimensions for routing safety and panel clearance.",
      fixPath: "rig", fixLabel: "Add dimensions",
    });
  }

  if (!system.vehicleWeightKg) {
    vehicleGaps.push({
      id: "no-weight", severity: "optimise", lens: "rig",
      title: "No vehicle weight",
      message: "Add weight to track payload as you add components.",
      fixPath: "rig", fixLabel: "Add weight",
    });
  }

  if (!system.photoUrl) {
    vehicleGaps.push({
      id: "no-photo", severity: "optimise", lens: "rig",
      title: "No rig photo",
      message: "Add a photo to personalise your rig.",
      fixPath: "rig", fixLabel: "Add photo",
    });
  }

  if (!system.buildStatus) {
    vehicleGaps.push({
      id: "no-build-status", severity: "optimise", lens: "rig",
      title: "No build status", message: "Set your build status so we can tailor advice.", fixPath: "rig", fixLabel: "Set status",
    });
  }
  if (!system.primaryUse) {
    vehicleGaps.push({
      id: "no-primary-use", severity: "optimise", lens: "rig",
      title: "No primary use", message: "Set how you use your rig so we can optimise recommendations.", fixPath: "rig", fixLabel: "Set use",
    });
  }

  if (!autoHasAlternator && SYSTEM_TYPE_META[system.type]?.hasAlternator) {
    vehicleGaps.push({
      id: "no-alternator", severity: "optimise", lens: "rig",
      title: "No alternator info",
      message: "Add your alternator details for DC-DC charger sizing.",
      fixPath: "rig", fixLabel: "Add alternator",
    });
  }

  // ════════════════════════════════════════════════════════════════
  //  RIG SCORE
  // ════════════════════════════════════════════════════════════════
  const rigGaps: ReadinessGap[] = [];
  let rigScore = 0;

  const identityMissing: string[] = [];
  if (!system.vehicleMake) identityMissing.push("make");
  if (!system.vehicleModel) identityMissing.push("model");
  if (!system.vehicleYear) identityMissing.push("year");

  if (identityMissing.length > 0) {
    const isImportant = identityMissing.includes("make") || identityMissing.includes("model");
    rigGaps.push({
      id: "rig-identity-incomplete",
      severity: isImportant ? "important" : "optimise",
      lens: "rig",
      title: "Rig identity incomplete",
      message: `Missing: ${identityMissing.join(", ")}. We need your vehicle details to check compatibility and auto-populate factory specs.`,
      fixPath: "rig", fixLabel: "Add details",
    });
  }
  if (system.vehicleMake) rigScore += 25;
  if (system.vehicleModel) rigScore += 20;
  if (system.vehicleYear) rigScore += 10;

  if (autoHasAlternator) {
    rigScore += 20;
  }

  if (hasArrayMounting) {
    rigScore += 10 + 10 + 10 + 5;
  } else {
    const mountingMissing: string[] = [];
    if (!system.panelMountType) mountingMissing.push("mount type");
    if (system.panelTilt == null) mountingMissing.push("tilt angle");
    if (system.roofDirection == null) mountingMissing.push("roof direction");
    if (!system.shadeRisk) mountingMissing.push("shade risk");

    if (mountingMissing.length > 0) {
      const isImportant = mountingMissing.includes("mount type") || mountingMissing.includes("tilt angle") || mountingMissing.includes("roof direction");
      rigGaps.push({
        id: "solar-mounting-incomplete",
        severity: isImportant ? "important" : "optimise",
        lens: "rig",
        title: "Solar mounting incomplete",
        message: `Missing: ${mountingMissing.join(", ")}. Needed for accurate solar yield calculations.`,
        fixPath: "setup", fixLabel: "Configure mounting",
      });
    }
    if (system.panelMountType) rigScore += 10;
    if (system.panelTilt != null) rigScore += 10;
    if (system.roofDirection != null) rigScore += 10;
    if (system.shadeRisk) rigScore += 5;
  }

  rigScore = Math.min(100, rigScore);

  // ════════════════════════════════════════════════════════════════
  //  BUILD SCORE — rig-type-aware, context-driven
  //
  //  Key principles:
  //  1. Components not relevant to this rig type auto-score full points
  //  2. Only penalize what's actually needed
  //  3. Monitoring score checks BT vs shunt coverage per battery
  //  4. installDate and meta.status are REMOVED (meaningless fields)
  // ════════════════════════════════════════════════════════════════
  const buildGaps: ReadinessGap[] = [];

  let computedDcWh = 0;
  let computedAcWh = 0;
  let computedPeakAcW = 0;
  try {
    const lp = loadAllLoadProfiles().find((p) => p.setupId === system.id) ?? null;
    if (lp) {
      computedDcWh = lp.dcLoads?.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
      computedAcWh = lp.acLoads?.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
      computedPeakAcW = lp.acLoads?.filter((l) => l.enabled).reduce((s, l) => Math.max(s, (l.peakWatts ?? l.watts) * l.qty), 0) ?? 0;
    }
  } catch { /* ignore */ }
  const totalDailyWh = computedDcWh + computedAcWh;
  const solarWhEstimate = (ec.panels?.watts ?? 0) * (locationProfile?.avgSunHours ?? 4);

  const hasSolarInRig = systemHasSolar(system) || (ec.panels?.watts && ec.panels.watts > 0);
  const hasSolarLinked = systemHasLinkedSolar(system);
  const hasAcLoads = computedAcWh > 0;
  const rigNeedsAlternator = rigTypeHasAlternator(system) || autoHasAlternator;
  const batteryMonitoring = systemBatteryMonitoringStatus(system);

  let buildScore = 0;

  // ── Battery (25pts) ────────────────────────────────────────────
  if (!ec.battery) {
    buildGaps.push({
      id: "no-battery", severity: "critical", lens: "build",
      title: "No battery entered",
      message: "Add your battery to check sizing and compatibility.",
      actionType: "add_component", actionData: { categoryId: "power_storage" },
      scoreImpact: 25,
    });
  } else {
    buildScore += 20;

    if (!systemHasMixedBatteryChemistries(system)) {
      buildScore += 3;
    } else {
      buildGaps.push({
        id: "mixed-chemistry", severity: "important", lens: "build",
        title: "Mixed battery chemistries",
        message: "Your battery bank has different chemistries — this can cause charging conflicts and reduced lifespan.",
        fixPath: "rig-components", fixLabel: "Review batteries",
        scoreImpact: 3,
      });
    }

    if (!systemLifepo4WithoutTempSensor(system)) {
      buildScore += 2;
    } else {
      buildGaps.push({
        id: "lifepo4-no-temp", severity: "important", lens: "build",
        title: "LiFePO4 battery has no temperature sensor",
        message: "Lithium batteries need temperature monitoring for safe charging in cold weather.",
        actionType: "add_component", actionData: { categoryId: "power_storage" },
        scoreImpact: 2,
      });
    }

    if (!systemHasAnyChargeSource(system)) {
      buildGaps.push({
        id: "no-charge-source", severity: "critical", lens: "build",
        title: "Battery has no charge source",
        message: "Your battery can't recharge — add solar panels, a DC-DC charger, or an inverter-charger.",
        actionType: "add_component", actionData: { categoryId: "solar_charging" },
        scoreImpact: 10,
      });
    }

    if (systemHasSingleBattery(system)) {
      buildGaps.push({
        id: "single-battery", severity: "optimise", lens: "build",
        title: "Single battery — no redundancy",
        message: "You have only one battery unit. Consider adding a second for redundancy.",
        actionType: "add_component", actionData: { categoryId: "power_storage" },
        scoreImpact: 3,
      });
    }
  }

  // ── Solar Generation (0-20pts) — context-aware ──────────────────
  const hasOrphanedArrays = systemHasOrphanedSolarArrays(system);
  const orphanedCount = systemOrphanedArrayCount(system);
  const orphanedW = systemOrphanedSolarW(system);

  if (!hasSolarInRig) {
    buildScore += 20; // N/A — not penalized for lacking solar
  } else if (hasOrphanedArrays && !hasSolarLinked) {
    buildGaps.push({
      id: "orphaned-solar", severity: "critical", lens: "build",
      title: "Solar panels need a charge controller",
      message: `You have ${orphanedCount} solar array${orphanedCount > 1 ? "s" : ""} (${orphanedW}W total) but no charge controller is connected.`,
      actionType: "add_component", actionData: { categoryId: "solar_charging" },
      scoreImpact: 20,
    });
  } else if (!ec.panels && !hasSolarLinked) {
    buildScore += 5;
    buildGaps.push({
      id: "no-panels", severity: "important", lens: "build",
      title: "No solar panels configured",
      message: "Add your panels to check array sizing and MPPT compatibility.",
      actionType: "add_component", actionData: { categoryId: "power_generation" },
      scoreImpact: 15,
    });
  } else {
    buildScore += 20;

    if (systemHasVocRisk(system)) {
      buildScore = Math.max(0, buildScore - 10);
      buildGaps.push({
        id: "voc-risk", severity: "critical", lens: "build",
        title: "Solar voltage exceeds controller maximum",
        message: "Your panel array Voc × series exceeds the controller max PV input. This can destroy the controller.",
        fixPath: "rig-components", fixLabel: "Review solar wiring",
        scoreImpact: 10,
      });
    }

    if (totalDailyWh > 0 && solarWhEstimate < totalDailyWh && ec.panels?.watts) {
      buildGaps.push({
        id: "solar-undersized", severity: "important", lens: "build",
        title: "Solar array undersized for daily loads",
        message: `Your solar panels generate ~${Math.round(solarWhEstimate)}Wh/day but loads consume ${Math.round(totalDailyWh)}Wh/day.`,
        fixPath: "rig-components", fixLabel: "Add more panels",
        scoreImpact: 5,
      });
    }

    if (systemChargeControllerCurrentInsufficient(system)) {
      buildGaps.push({
        id: "mppt-current-low", severity: "important", lens: "build",
        title: "Charge controller may clip at peak solar",
        message: "Your array can produce more current than the controller is rated for.",
        fixPath: "rig-components", fixLabel: "Upgrade controller",
        scoreImpact: 5,
      });
    }

    if (systemPanelTiltIsDefault(system)) {
      buildGaps.push({
        id: "default-tilt", severity: "optimise", lens: "build",
        title: "Panel tilt is still at default (15°)",
        message: "Confirm your actual panel tilt for accurate solar yield estimates.",
        fixPath: "rig-components", fixLabel: "Set panel tilt",
        scoreImpact: 3,
      });
    }
    if (systemShadeRiskIsDefault(system)) {
      buildGaps.push({
        id: "default-shade", severity: "optimise", lens: "build",
        title: "Shade risk is still at default (medium)",
        message: "Confirm your actual shade risk for accurate solar estimates.",
        fixPath: "rig-components", fixLabel: "Set shade risk",
        scoreImpact: 3,
      });
    }
  }

  // ── Charge Controller (0-15pts) — context-aware ─────────────────
  if (!hasSolarInRig) {
    buildScore += 15; // N/A — no solar, no controller needed
  } else if (!ec.mppt && hasSolarLinked) {
    buildGaps.push({
      id: "no-mppt", severity: "important", lens: "build",
      title: "No charge controller linked",
      message: "Add a charge controller to connect your solar panels.",
      actionType: "add_component", actionData: { categoryId: "solar_charging" },
      scoreImpact: 15,
    });
  } else if (!ec.mppt) {
    buildScore += 5;
    buildGaps.push({
      id: "no-mppt", severity: "important", lens: "build",
      title: "No MPPT entered",
      message: "Add your charge controller to verify it handles your array.",
      actionType: "add_component", actionData: { categoryId: "solar_charging" },
      scoreImpact: 10,
    });
  } else {
    buildScore += 15;

    if (systemHasControllerWithoutArrays(system)) {
      buildScore = Math.max(0, buildScore - 5);
      buildGaps.push({
        id: "controller-no-arrays", severity: "important", lens: "build",
        title: "Charge controller has no solar panels connected",
        message: "Your charge controller is installed but no solar arrays are wired to it.",
        fixPath: "rig-components", fixLabel: "Link panels",
        scoreImpact: 5,
      });
    }
  }

  // ── Inverter (0-15pts) — AC-load-aware ─────────────────────────
  if (!hasAcLoads && !ec.inverter) {
    buildScore += 15; // N/A — no AC loads, no inverter needed
  } else if (hasAcLoads && !ec.inverter) {
    buildGaps.push({
      id: "ac-loads-no-inverter", severity: "critical", lens: "build",
      title: "AC loads have no inverter",
      message: `You have ${Math.round(computedAcWh)}Wh/day of AC loads but no inverter. These appliances can never run.`,
      actionType: "add_component", actionData: { categoryId: "power_conversion" },
      scoreImpact: 15,
    });
  } else if (!ec.inverter) {
    buildScore += 10;
    buildGaps.push({
      id: "no-inverter", severity: "optimise", lens: "build",
      title: "No inverter entered",
      message: "Add an inverter if you plan to run AC appliances.",
      actionType: "add_component", actionData: { categoryId: "power_conversion" },
      scoreImpact: 5,
    });
  } else {
    buildScore += 15;

    if (systemInverterUndersizedForPeak(system, computedPeakAcW)) {
      buildGaps.push({
        id: "inverter-undersized", severity: "important", lens: "build",
        title: "Inverter undersized for peak AC load",
        message: `Your inverter is ${ec.inverter.watts}W but peak AC load is ${computedPeakAcW}W.`,
        fixPath: "rig-components", fixLabel: "Review inverter",
        scoreImpact: 5,
      });
    }

    if (systemInverterChargerWithoutAcInput(system)) {
      buildGaps.push({
        id: "inverter-charger-no-ac", severity: "optimise", lens: "build",
        title: "Inverter-charger has no AC input configured",
        message: "Your inverter-charger can charge from shore power but no AC input is configured.",
        fixPath: "rig-components", fixLabel: "Configure AC input",
        scoreImpact: 3,
      });
    }
  }

  // ── DC-DC Charger (0-10pts) — alternator-aware ──────────────────
  if (!rigNeedsAlternator) {
    buildScore += 10; // N/A — non-vehicle rig
  } else if (!ec.dcdc) {
    buildGaps.push({
      id: "no-dcdc-vehicle", severity: "important", lens: "build",
      title: "No alternator charging for road trips",
      message: `${SYSTEM_TYPE_META[system.type]?.label ?? "Your rig"} can charge from the alternator while driving. Add a DC-DC charger.`,
      actionType: "add_component", actionData: { categoryId: "dc_charging" },
      scoreImpact: 10,
    });
  } else {
    buildScore += 10;
  }

  // ── Monitoring (10pts) — BT vs shunt coverage ──────────────────
  // Replaces old installDate (5pts) + additional 5pts contextual monitoring
  if (!ec.battery) {
    buildScore += 10; // N/A
  } else if (batteryMonitoring.allMonitored) {
    buildScore += 10;
  } else if (batteryMonitoring.hasBtBattery && batteryMonitoring.hasNonBtBattery && !batteryMonitoring.hasShunt) {
    buildScore += 5;
    buildGaps.push({
      id: "no-monitoring-nonbt", severity: "important", lens: "build",
      title: "Non-Bluetooth battery has no monitor",
      message: "Some batteries lack built-in Bluetooth. Add a shunt or monitor to track their SOC.",
      actionType: "add_component", actionData: { categoryId: "monitoring" },
      scoreImpact: 5,
    });
  } else {
    buildGaps.push({
      id: "no-monitoring", severity: "important", lens: "build",
      title: "No battery monitoring device",
      message: "Your batteries don't have Bluetooth and you have no shunt. You're flying blind on SOC.",
      actionType: "add_component", actionData: { categoryId: "monitoring" },
      scoreImpact: 10,
    });
  }

  // ── Core system bonus (5pts) ────────────────────────────────────
  if (ec.battery && systemHasAnyChargeSource(system)) {
    buildScore += 5;
  }

  // ── Post-building edge cases ────────────────────────────────────
  if (ec.battery && totalDailyWh > 0) {
    const peakW = Math.max(computedPeakAcW, computedDcWh / 5);
    const cRateCheck = systemBatteryCRateExceeded(system, peakW);
    if (cRateCheck.exceeded) {
      buildGaps.push({
        id: "c-rate-exceeded", severity: "important", lens: "build",
        title: `Battery C-rate limit exceeded (${cRateCheck.cRate.toFixed(1)}C vs ${cRateCheck.batteryCRating}C max)`,
        message: "Peak load draws more current than the battery is rated for. Add capacity or stagger loads.",
        fixPath: "rig-components", fixLabel: "Add battery capacity",
        scoreImpact: 5,
      });
    }
  }

  if (ec.battery && totalDailyWh > 0) {
    const autonomyCheck = systemBatteryAutonomyInsufficient(system, totalDailyWh);
    if (autonomyCheck.insufficient) {
      buildGaps.push({
        id: "low-autonomy", severity: "important", lens: "build",
        title: `Battery autonomy below target (${autonomyCheck.actualDays.toFixed(1)} vs ${autonomyCheck.targetDays} days)`,
        message: `Your battery supports only ${autonomyCheck.actualDays.toFixed(1)} days without charging.`,
        fixPath: "rig-components", fixLabel: "Add battery capacity",
        scoreImpact: 5,
      });
    }
  }

  const incompleteItems = systemIncompleteCompletionItems(system);
  if (incompleteItems.length > 0) {
    const itemLabels: Record<string, string> = {
      cable_runs: "cable runs", fuse_sizing: "fuse sizing",
      busbar: "busbar", grounding: "grounding", lvd: "low-voltage disconnect",
    };
    const missingLabels = incompleteItems.map((i) => itemLabels[i] || i).join(", ");
    buildGaps.push({
      id: "completion-gaps", severity: "important", lens: "build",
      title: `Incomplete wiring: ${missingLabels}`,
      message: "These safety-critical items are not yet completed.",
      fixPath: "project-hub", fixLabel: "Complete wiring",
      scoreImpact: 5,
    });
  }

  buildScore = Math.min(100, buildScore);

  // ════════════════════════════════════════════════════════════════
  //  LOCATION SCORE
  // ════════════════════════════════════════════════════════════════
  const locationGaps: ReadinessGap[] = [];
  let locationScore = 0;

  if (!locationProfile) {
    locationGaps.push({
      id: "no-location", severity: "critical", lens: "location",
      title: "No location profile",
      message: "Add a location to calculate solar hours, autonomy, and seasonal performance.",
      actionType: "add_location",
    });
  } else {
    locationScore += 50;
    if (locationProfile.avgSunHours) locationScore += 20;
    if (locationProfile.selectedSeasons?.length > 0) locationScore += 15;
    if (locationProfile.shadeRisk) locationScore += 15;
  }
  locationScore = Math.min(100, locationScore);

  // ════════════════════════════════════════════════════════════════
  //  LOAD SCORE — no artificial caps, rig-context-aware
  //  Rigs without inverters aren't penalized for lacking AC loads.
  //  Higher ceiling: 11+ loads = 100pts
  // ════════════════════════════════════════════════════════════════
  const loadGaps: ReadinessGap[] = [];
  let loadScore = 0;

  let totalLoads: number;
  let hasDcLoads = false;
  let hasAcLoadsDetected = false;
  if (loadsCount !== undefined && loadsCount !== null) {
    totalLoads = loadsCount;
  } else {
    const lp = loadAllLoadProfiles().find((p) => p.setupId === system.id) ?? null;
    const dcLoads = lp?.dcLoads?.filter((l) => l.enabled) ?? [];
    const acLoads = lp?.acLoads?.filter((l) => l.enabled) ?? [];
    totalLoads = dcLoads.length + acLoads.length;
    hasDcLoads = dcLoads.length > 0;
    hasAcLoadsDetected = acLoads.length > 0;
  }

  if (totalLoads === 0) {
    loadScore = 10;
    loadGaps.push({
      id: "no-loads", severity: "important", lens: "loads",
      title: "No loads added",
      message: "Add your daily appliances so we can size your battery and solar accurately.",
      fixPath: "loads", fixLabel: "Add loads",
    });
  } else if (totalLoads < 3) {
    loadScore = 30;
    loadGaps.push({
      id: "few-loads", severity: "optimise", lens: "loads",
      title: "Only a few loads tracked",
      message: `You have ${totalLoads} load${totalLoads > 1 ? "s" : ""} — most rigs have 5–10. Add more for accurate sizing.`,
      fixPath: "loads", fixLabel: "Add more loads",
    });
  } else if (totalLoads < 6) {
    loadScore = 60;
  } else if (totalLoads < 11) {
    loadScore = 85;
  } else {
    loadScore = 100;
  }

  // Diversity bonus: both DC and AC loads (only when we have the split data)
  if (hasDcLoads && hasAcLoadsDetected) {
    loadScore = Math.min(100, loadScore + 5);
  }

  // ════════════════════════════════════════════════════════════════
  //  INFRASTRUCTURE SCORE — redesigned to be 4-dimensional
  //
  //  Power Storage Quality (25pts) — battery health & consistency
  //  Charging Diversity (30pts) — how many ways to charge
  //  Power Conversion (25pts) — inverter/DC-DC appropriateness
  //  Distribution & Safety (20pts) — cables, fuses, busbar, grounding
  //
  //  This replaces the old flat pair-based scoring (battery+inverter=40,
  //  panels+mppt=30, voltage=20, active=10) with context-aware checks.
  // ════════════════════════════════════════════════════════════════
  const infraGaps: ReadinessGap[] = [];
  let infrastructureScore = 0;

  const chargeSourceTypes = systemChargeSourceTypes(system);
  const chargeSourceCount = chargeSourceTypes.size;

  // ── Power Storage Quality (25pts) ───────────────────────────────
  if (ec.battery) {
    infrastructureScore += 15; // battery present

    if (!systemHasMixedBatteryChemistries(system)) {
      infrastructureScore += 5; // consistent chemistry
    }

    if (!systemHasSingleBattery(system)) {
      infrastructureScore += 5; // redundancy
    }
  }

  // ── Charging Diversity (30pts) ──────────────────────────────────
  if (chargeSourceCount >= 1) {
    infrastructureScore += 15; // at least one charge source
    if (chargeSourceCount >= 2) {
      infrastructureScore += 10; // two different sources
      if (chargeSourceCount >= 3) {
        infrastructureScore += 5; // three sources — fully diversified
      }
    }
  } else if (ec.battery) {
    infraGaps.push({
      id: "no-charging-diversity", severity: "important", lens: "infrastructure",
      title: "No charging sources configured",
      message: "Add solar panels, a DC-DC charger, or shore power to keep your battery charged.",
      fixPath: "rig-components", fixLabel: "Add charging",
      scoreImpact: 30,
    });
  }

  // ── Power Conversion (25pts) ────────────────────────────────────
  // Inverter (15pts of the 25)
  if (!ec.inverter && !hasAcLoads) {
    infrastructureScore += 15; // N/A — no AC loads
  } else if (ec.inverter) {
    infrastructureScore += 10; // inverter present
    if (!systemInverterUndersizedForPeak(system, computedPeakAcW)) {
      infrastructureScore += 5; // appropriately sized
    }
  }

  // DC-DC (10pts of the 25)
  if (!rigNeedsAlternator) {
    infrastructureScore += 10; // N/A for non-vehicle rigs
  } else if (ec.dcdc) {
    infrastructureScore += 10;
  }

  // ── Distribution & Safety (20pts) ───────────────────────────────
  const buildStatus = (system as Record<string, unknown>).buildStatus as string | undefined;
  if (buildStatus === "built") {
    // Professionally installed — assume distribution is complete
    infrastructureScore += 20;
  } else {
    const distItems = systemIncompleteCompletionItems(system);
    const distCompleted = 5 - distItems.length;
    infrastructureScore += distCompleted * 4; // 4pts per completed item (max 20)

    if (distItems.length > 0 && distCompleted <= 2) {
      infraGaps.push({
        id: "distribution-incomplete", severity: "important", lens: "infrastructure",
        title: "Distribution partially configured",
        message: "Complete cable runs, fuse sizing, busbar, grounding, and LVD for a safe system.",
        fixPath: "project-hub", fixLabel: "Complete wiring",
        scoreImpact: distItems.length * 4,
      });
    }
  }

  infrastructureScore = Math.min(100, infrastructureScore);

  // ════════════════════════════════════════════════════════════════
  //  SEASON SCORE
  // ════════════════════════════════════════════════════════════════
  let seasonScore = 0;

  if (locationProfile && locationProfile.selectedSeasons?.length > 0) {
    seasonScore = Math.min(100, Math.round((locationProfile.selectedSeasons.length / 4) * 80 + 20));
    if (seasonScore < 60) {
      locationGaps.push({
        id: "few-seasons", severity: "optimise", lens: "location",
        title: "Few seasonal profiles",
        message: `You\'ve only configured ${locationProfile.selectedSeasons.length} season(s). Add all 4 for accurate year-round planning.`,
        fixPath: "setup", fixLabel: "Add seasons",
      });
    }
  } else {
    seasonScore = 0;
    if (locationProfile) {
      locationGaps.push({
        id: "no-seasons", severity: "important", lens: "location",
        title: "No seasonal profile",
        message: "Set which seasons you travel in so we can adjust solar and load predictions.",
        fixPath: "setup", fixLabel: "Set seasons",
      });
    }
  }

  // ════════════════════════════════════════════════════════════════
  //  TRIP READINESS SCORE — per-season trip viability
  //  Checks each active season for solar viability vs configured trip
  //  duration. Requires: solar panels, battery, loads, location profile.
  // ════════════════════════════════════════════════════════════════
  const tripBreakdown: TripSeasonBreakdown[] = [];
  let tripReadinessScore = 0;

  const SEASON_META: Record<string, { label: string; icon: string; color: string }> = {
    summer: { label: "Summer", icon: "ri-sun-line", color: "#c8860a" },
    autumn: { label: "Autumn", icon: "ri-leaf-line", color: "#a0522d" },
    winter: { label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96" },
    spring: { label: "Spring", icon: "ri-flower-line", color: "#6b8e5a" },
  };

  const hasBattery = !!ec.battery;
  const hasPanels = !!ec.panels;
  const hasLoads = totalDailyWh > 0;
  const activeSeasons = locationProfile?.selectedSeasons ?? [];

  if (hasBattery && hasPanels && hasLoads && activeSeasons.length > 0) {
    const panelW = totalSolarW ?? 0;
    const battUsableWh = (totalAh ?? 0) * (system.voltage ?? 12) * (ec.battery?.chemistry === "lifepo4" ? 0.9 : 0.5);

    for (const season of activeSeasons) {
      const meta = SEASON_META[season] ?? { label: season, icon: "ri-calendar-line", color: "#888" };

      // Trip duration for this season
      const tripDurationDays = locationProfile?.seasonalAutonomy?.[season]
        ?? locationProfile?.autonomyDays
        ?? 2;

      // PSH for this season — from ERA5 seasonalPsh or fall back to avgSunHours
      const seasonalPsh = (locationProfile as Record<string, unknown>)?.seasonalPsh as Record<string, number> | undefined;
      const psh = seasonalPsh?.[season]
        ?? (locationProfile?.avgSunHours ?? 4);

      // Daily solar yield at this location for this season
      const dailyYield = panelW * psh * 0.80;
      const solarCoverage = totalDailyWh > 0 ? dailyYield / totalDailyWh : null;
      const batteryAutonomyDays = totalDailyWh > 0 ? battUsableWh / totalDailyWh : null;

      const solarPasses = solarCoverage !== null && solarCoverage >= 0.85;
      const autonomyPasses = batteryAutonomyDays !== null && batteryAutonomyDays >= tripDurationDays;
      const passes = solarPasses && autonomyPasses;

      let failureReason: string | null = null;
      if (!passes) {
        if (!solarPasses && !autonomyPasses) {
          failureReason = `Needs ${Math.round((totalDailyWh - dailyYield) / totalDailyWh * 100)}% more solar + ${Math.max(0, Math.ceil((tripDurationDays - (batteryAutonomyDays ?? 0)) * totalDailyWh / (system.voltage ?? 12)))}Ah more battery`;
        } else if (!solarPasses) {
          failureReason = `Solar covers ${Math.round((solarCoverage ?? 0) * 100)}% — need ${Math.round((1 - (solarCoverage ?? 0)) * totalDailyWh)}Wh/day more`;
        } else {
          failureReason = `Battery lasts ${(batteryAutonomyDays ?? 0).toFixed(1)} days — need ${Math.ceil(tripDurationDays - (batteryAutonomyDays ?? 0))} more days`;
        }
      }

      tripBreakdown.push({
        season,
        label: meta.label,
        icon: meta.icon,
        color: meta.color,
        passes,
        tripDurationDays,
        solarCoverage: solarCoverage !== null ? Math.round(solarCoverage * 100) : null,
        batteryAutonomyDays: batteryAutonomyDays !== null ? Math.round(batteryAutonomyDays * 10) / 10 : null,
        failureReason,
      });
    }

    const passingCount = tripBreakdown.filter((s) => s.passes).length;
    if (activeSeasons.length === 0) {
      tripReadinessScore = 0;
    } else if (passingCount === activeSeasons.length) {
      tripReadinessScore = 100;
    } else if (passingCount >= 3) {
      tripReadinessScore = 75;
    } else if (passingCount >= 2) {
      tripReadinessScore = 50;
    } else if (passingCount >= 1) {
      tripReadinessScore = 25;
    } else {
      tripReadinessScore = 0;
    }
  }

  // ════════════════════════════════════════════════════════════════
  //  TOTALS
  // ════════════════════════════════════════════════════════════════
  const powerGaps = [...rigGaps, ...buildGaps, ...locationGaps, ...loadGaps, ...infraGaps];
  const allGaps = [...powerGaps, ...vehicleGaps];

  const criticalCount = powerGaps.filter((g) => g.severity === "critical").length;
  const importantCount = powerGaps.filter((g) => g.severity === "important").length;
  const optimiseCount = powerGaps.filter((g) => g.severity === "optimise").length;

  // Total score = average of 4 primary lenses (rig, components, location, loads)
  // Infrastructure and Season are supplementary lenses — shown in UI but excluded from total
  // to avoid confusing users when all primary lenses show 100 but total is lower.
  const totalScore = Math.round((rigScore + buildScore + locationScore + loadScore) / 4);
  const powerScore = Math.round((buildScore + locationScore + loadScore + infrastructureScore) / 4);

  let levelLabel: string;
  let levelColor: string;
  if (totalScore >= 90) { levelLabel = "Rig Ready"; levelColor = "var(--color-success)"; }
  else if (totalScore >= 70) { levelLabel = "Nearly Ready"; levelColor = "var(--color-warning)"; }
  else if (totalScore >= 40) { levelLabel = "Building Knowledge"; levelColor = "var(--color-danger)"; }
  else if (totalScore >= 15) { levelLabel = "Learning"; levelColor = "var(--color-secondary)"; }
  else { levelLabel = "Not Started"; levelColor = "var(--color-foreground-400)"; }

  let powerLevelLabel: string;
  let powerLevelColor: string;
  if (powerScore >= 90) { powerLevelLabel = "Power Ready"; powerLevelColor = "var(--color-success)"; }
  else if (powerScore >= 70) { powerLevelLabel = "Nearly Ready"; powerLevelColor = "var(--color-warning)"; }
  else if (powerScore >= 40) { powerLevelLabel = "Building"; powerLevelColor = "var(--color-danger)"; }
  else if (powerScore >= 15) { powerLevelLabel = "Learning"; powerLevelColor = "var(--color-secondary)"; }
  else { powerLevelLabel = "Not Started"; powerLevelColor = "var(--color-foreground-400)"; }

  let grade: string;
  let gradeLabel: string;
  let gradeColor: string;
  if (totalScore >= 86) { grade = "A+"; gradeColor = "var(--color-success)"; gradeLabel = "Fully loaded"; }
  else if (totalScore >= 61) { grade = "A"; gradeColor = "var(--color-success)"; gradeLabel = "Looking good"; }
  else if (totalScore >= 31) { grade = "B"; gradeColor = "var(--color-warning)"; gradeLabel = "Building out"; }
  else if (totalScore >= 11) { grade = "C"; gradeColor = "var(--color-secondary)"; gradeLabel = "Getting started"; }
  else { grade = "D"; gradeColor = "var(--color-danger)"; gradeLabel = "Just begun"; }

  const checklistItems: HealthChecklistItem[] = [
    { id: "rig_name", label: "Rig named", points: (system.name ? 5 : 0), maxPoints: 5, isComplete: !!system.name, severity: "optimise", unlocks: "Personalised dashboard" },
    { id: "rig_type", label: "Rig type set", points: (system.type ? 5 : 0), maxPoints: 5, isComplete: !!system.type, severity: "optimise", unlocks: "Rig-specific recommendations" },
    { id: "voltage", label: "Voltage confirmed", points: (system.voltage ? 10 : 0), maxPoints: 10, isComplete: !!system.voltage, severity: "critical", unlocks: "All calculations, compatibility checks" },
    { id: "battery", label: "Battery specs", points: (ec.battery ? 15 : 0), maxPoints: 15, isComplete: !!ec.battery, severity: "critical", unlocks: "Autonomy calculation, health monitoring" },
    { id: "solar", label: "Solar panels", points: (ec.panels ? 15 : 0), maxPoints: 15, isComplete: !!ec.panels, severity: "important", unlocks: "Generation estimates, trip viability" },
    { id: "mppt", label: "Charge controller", points: (ec.mppt ? 10 : 0), maxPoints: 10, isComplete: !!ec.mppt, severity: "important", unlocks: "Efficiency analysis, compatibility" },
    { id: "inverter", label: "Inverter", points: (ec.inverter ? 10 : 0), maxPoints: 10, isComplete: !!ec.inverter, severity: "optimise", unlocks: "AC load planning, inverter sizing" },
    { id: "location", label: "Location set", points: (locationProfile ? 10 : 0), maxPoints: 10, isComplete: !!locationProfile, severity: "critical", unlocks: "Solar forecasts, regional pricing" },
    { id: "loads", label: "Loads entered", points: (totalLoads >= 3 ? 15 : totalLoads > 0 ? 5 : 0), maxPoints: 15, isComplete: totalLoads >= 3, severity: "important", unlocks: "Energy balance, daily forecasts" },
    { id: "panel_pos", label: "Panel positioning", points: (locationProfile && (locationProfile.tilt !== 15 || locationProfile.shadeRisk !== "medium") ? 5 : 0), maxPoints: 5, isComplete: !!(locationProfile && (locationProfile.tilt !== 15 || locationProfile.shadeRisk !== "medium")), severity: "optimise", unlocks: "Precise solar estimates" },
  ];

  const totalAh = ec.battery ? ec.battery.ah * ec.battery.qty : null;
  const totalSolarW = ec.panels ? ec.panels.watts * ec.panels.qty : null;

  return {
    totalScore,
    powerScore,
    powerLevelLabel,
    powerLevelColor,
    levelLabel,
    levelColor,
    grade,
    gradeLabel,
    gradeColor,
    checklistItems,
    rigScore: {
      score: rigScore,
      color: scoreColor(rigScore),
      summary: rigScore >= 80 ? "Rig well documented" : rigScore >= 50 ? "Mostly described — some gaps" : "Add vehicle details",
    },
    buildScore: {
      score: buildScore,
      color: scoreColor(buildScore),
      summary: buildScore >= 80 ? "Components well-specified and clean" : buildScore >= 50 ? "Most components present — check linkages" : "Missing key components",
    },
    locationScore: {
      score: locationScore,
      color: scoreColor(locationScore),
      summary: locationScore >= 80 ? "Location configured" : locationScore >= 50 ? "Location partially set" : "Add a location profile",
    },
    loadScore: {
      score: loadScore,
      color: scoreColor(loadScore),
      summary: "Check Loads tab for detailed analysis",
    },
    infrastructureScore: {
      score: infrastructureScore,
      color: scoreColor(infrastructureScore),
      summary: infrastructureScore >= 80 ? "Infrastructure complete" : infrastructureScore >= 50 ? "Infrastructure partially complete" : "Add core components",
    },
    seasonScore: {
      score: seasonScore,
      color: scoreColor(seasonScore),
      summary: seasonScore >= 80 ? "Seasons well covered" : seasonScore >= 40 ? "Partial seasonal coverage" : "Add seasonal profiles",
    },
    tripReadinessScore: {
      score: tripReadinessScore,
      color: scoreColor(tripReadinessScore),
      summary: tripReadinessScore >= 100 ? "All seasons viable" : tripReadinessScore >= 75 ? "Most seasons viable" : tripReadinessScore >= 50 ? "Half of seasons viable" : tripReadinessScore >= 25 ? "Few seasons viable" : "No trip data yet — add location + loads",
    },
    tripSeasonBreakdown: tripBreakdown,
    gaps: powerGaps,
    vehicleGaps,
    criticalCount,
    importantCount,
    optimiseCount,
    systemSnapshot: {
      totalAh,
      totalSolarW,
      dailyWh: null,
      peakAcW: null,
      autonomyDays: locationProfile?.autonomyDays ?? system.autonomyDays ?? 2,
      solarCoverage: null,
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
//  Hook — Dual entry with overloads
// ═══════════════════════════════════════════════════════════════════════════════

export function useRigReadiness(
  context: RigContext,
  skillProfile?: SkillProfile,
  visitedCount?: number,
  totalModules?: number,
  visitedPages?: Set<string>
): RigReadinessResult;

export function useRigReadiness(
  system: OffGridSystem,
  locationProfile?: LocationProfile | null,
  loadsCount?: number
): RigHubReadinessResult;

export function useRigReadiness(
  arg1: RigContext | OffGridSystem,
  arg2?: SkillProfile | LocationProfile | null,
  arg3?: number,
  arg4?: number,
  arg5?: Set<string>
): RigReadinessResult | RigHubReadinessResult {
  const { user } = useAuth();
  const [persistedScore, setPersistedScore] = useState<number | null>(null);

  const isSystemMode = arg1 != null && typeof arg1 === "object" && "existingComponents" in arg1;

  const modeAResult = useMemo<RigHubReadinessResult | null>(() => {
    if (!isSystemMode) return null;
    const system = arg1 as OffGridSystem;
    const locationProfile = (arg2 as LocationProfile | null | undefined) ?? null;
    const loadsCount = (arg3 as number | undefined) ?? undefined;
    return calculateRigHubReadiness(system, locationProfile, loadsCount);
  }, [isSystemMode, arg1, arg2, arg3]);

  const modeBResult = useMemo<RigReadinessResult | null>(() => {
    if (isSystemMode) return null;
    const context = arg1 as RigContext;
    if (!context) return null;
    const safeSkillProfile = (arg2 as SkillProfile | undefined) ?? EMPTY_SKILL_PROFILE;
    const safeVisitedCount = arg3 ?? 0;
    const safeTotalModules = arg4 ?? 0;
    const safeVisitedPages = arg5 ?? EMPTY_SET;

    let skillPts = 0;
    let learnPts = 0;
    let rigPts = 0;
    let regPts = 0;

    if (safeSkillProfile.assessmentCompleted) {
      const levelMap: Record<string, number> = {
        beginner: 10, intermediate: 17, advanced: 22, expert: 25
      };
      skillPts = levelMap[safeSkillProfile.skillLevel] ?? 10;
    }

    if (safeTotalModules > 0) {
      const pct = safeVisitedCount / safeTotalModules;
      learnPts = Math.min(25, Math.round(pct * 25));
    }
    if (safeVisitedPages.has("/electrical-basics")) learnPts = Math.min(25, learnPts + 3);
    if (safeVisitedPages.has("/regulations")) learnPts = Math.min(25, learnPts + 2);

    const comps = context.components ?? [];
    if (context.hasSetup) rigPts += 8;
    if (comps.length >= 2) rigPts += 6;
    if (comps.length >= 4) rigPts += 4;
    if (context.systemVoltage) rigPts += 3;
    if (context.batteryChemistry) rigPts += 2;
    if (context.registrationRegion) rigPts += 2;
    rigPts = Math.min(25, rigPts);

    if (safeVisitedPages.has("/regulations")) regPts += 15;
    if (safeVisitedPages.has("/electrical-deep-dive")) regPts += 5;
    if (safeVisitedPages.has("/cable-checker")) regPts += 5;
    regPts = Math.min(25, regPts);

    const total = skillPts + learnPts + rigPts + regPts;
    const grade = getGrade(total);

    const breakdown = {
      skillAssessment: skillPts,
      learnProgress: learnPts,
      rigCompleteness: rigPts,
      regulationAwareness: regPts,
    };

    const minKey = (Object.entries(breakdown) as [keyof typeof breakdown, number][])
      .sort((a, b) => a[1] - b[1])[0][0];

    const improvementMap: Record<keyof typeof breakdown, string> = {
      skillAssessment: "Take the skill assessment to personalise your path",
      learnProgress: "Read Electrical 101 to build your knowledge base",
      rigCompleteness: "Complete your rig profile with components and voltage",
      regulationAwareness: "Check your region's regulations to avoid compliance issues",
    };

    return {
      score: total,
      grade,
      label: getLabel(grade),
      color: getColor(grade),
      breakdown,
      topImprovement: total < 80 ? improvementMap[minKey] : null,
    };
  }, [isSystemMode, arg1, arg2, arg3, arg4, arg5]);

  useEffect(() => {
    if (isSystemMode || !user || !modeBResult || persistedScore === modeBResult.score) return;
    setPersistedScore(modeBResult.score);
    supabase
      .from("user_skill_profiles")
      .upsert({
        user_id: user.id,
        rig_readiness_score: modeBResult.score,
        last_active_date: new Date().toISOString().split("T")[0],
      }, { onConflict: "user_id" })
      .then(() => {/* noop */});
  }, [isSystemMode, user, modeBResult, persistedScore]);

  if (isSystemMode) {
    return modeAResult as RigHubReadinessResult;
  }
  return modeBResult as RigReadinessResult;
}