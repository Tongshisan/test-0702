// ── Health score utility for rig cards and sidebar ──
// Extracted to avoid circular imports and dynamic require() issues
//
// Redesigned to be rig-type-aware:
// - Components not relevant to a rig type don't penalize the score
// - Monitoring score accounts for BT vs shunt coverage
// - installDate and meta.status scoring REMOVED
// - Charging diversity rewarded

import {
  OffGridSystem,
  LocationProfile,
  checkCompatibility,
  EMPTY_COMPONENTS,
  SYSTEM_TYPE_META,
} from "@/lib/systemData";
import {
  getEffectiveComponents,
  systemHasMixedBatteryChemistries,
  systemHasVocRisk,
  systemLifepo4WithoutTempSensor,
  systemHasMonitoringDevice,
  systemHasAcCharger,
  systemIncompleteCompletionItems,
  systemInverterChargerWithoutAcInput,
  systemHasSolar,
  systemHasLinkedSolar,
  systemHasDcdc,
  systemChargeSourceTypes,
  systemHasAnyChargeSource,
  systemBatteryMonitoringStatus,
  rigTypeHasAlternator,
  systemHasSingleBattery,
} from "@/lib/componentsBridge";
import { loadAllLoadProfiles, type SavedLoadProfile } from "@/pages/rig-hub/loads/data";

export interface HealthScoreResult {
  score: number;
  grade: string;
  color: string;
  bg: string;
  statusText: string;
}

function getWorstSeasonPsh(system: OffGridSystem, locationProfile: LocationProfile | null): number | null {
  const seasonalPsh = (system as Record<string, unknown>).seasonal_psh as Record<string, number> | null | undefined;
  if (seasonalPsh && typeof seasonalPsh === "object") {
    const values = Object.values(seasonalPsh).filter((v) => typeof v === "number" && v > 0);
    if (values.length > 0) return Math.min(...values);
  }
  if (locationProfile?.avgSunHours != null && locationProfile.avgSunHours > 0) {
    return locationProfile.avgSunHours;
  }
  const sysAvgSun = (system as Record<string, unknown>).avg_sun_hours as number | null | undefined;
  if (sysAvgSun != null && sysAvgSun > 0) return sysAvgSun;
  return null;
}

function hasLifepo4(system: OffGridSystem): boolean {
  const ai = (system as Record<string, unknown>).atomicInventory as Record<string, unknown> | null | undefined;
  if (ai && Array.isArray(ai.batteries)) {
    return ai.batteries.some((b: Record<string, unknown>) => b.chemistry === "lifepo4");
  }
  const ec = system.existingComponents;
  return ec?.battery?.chemistry === "lifepo4";
}

export function getHealthScore(
  system: OffGridSystem,
  locationProfile: LocationProfile | null,
  injectedLoadProfile?: SavedLoadProfile | null
): HealthScoreResult {
  try {
    const lp = injectedLoadProfile
      ?? loadAllLoadProfiles().find((p) => p.setupId === system.id)
      ?? null;
    const dcWh = lp?.dcLoads?.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
    const acWh = lp?.acLoads?.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
    const peakAcW = lp?.acLoads?.filter((l) => l.enabled).reduce((s, l) => Math.max(s, (l.peakWatts ?? l.watts) * l.qty), 0) ?? 0;

    const ec = getEffectiveComponents(system);
    const bridgedSystem = { ...system, existingComponents: ec };

    const worstPsh = getWorstSeasonPsh(system, locationProfile);
    const scoringLocationProfile = worstPsh != null && locationProfile
      ? { ...locationProfile, avgSunHours: worstPsh }
      : locationProfile;

    const compat = checkCompatibility(bridgedSystem, scoringLocationProfile, dcWh, acWh, peakAcW);
    const statusScore = { ok: 20, marginal: 10, undersized: 0, unknown: 5 };

    // Rig-type context
    const hasSolarInRig = systemHasSolar(system) || (ec.panels?.watts && ec.panels.watts > 0);
    const hasAcLoads = acWh > 0;
    const rigNeedsAlternator = rigTypeHasAlternator(system) ||
      !!(system.alternator?.hasAlternator) ||
      systemHasDcdc(system);
    const batteryMonitoring = systemBatteryMonitoringStatus(system);
    const chargeSourceCount = systemChargeSourceTypes(system).size;

    // ── Component scores (context-aware) ──────────────────────────

    // 1. Battery (20 pts)
    let batteryScore = statusScore[compat.battery.status];
    if (systemHasMixedBatteryChemistries(system)) {
      batteryScore = Math.max(0, batteryScore - 5);
    }
    if (systemLifepo4WithoutTempSensor(system)) {
      batteryScore = Math.max(0, batteryScore - 2);
    }

    // 2. Solar generation (20 pts) — N/A if rig has no solar
    let solarScore: number;
    if (!hasSolarInRig) {
      solarScore = 20; // N/A — not penalized
    } else {
      solarScore = statusScore[compat.panels.status];
      if (systemHasVocRisk(system)) {
        solarScore = Math.max(0, solarScore - 10);
      }
    }

    // 3. Inverter (15 pts) — N/A if no AC loads
    let inverterScore: number;
    if (!hasAcLoads && !ec.inverter) {
      inverterScore = 15; // N/A
    } else {
      inverterScore = compat.inverter.status === "ok" ? 15
        : compat.inverter.status === "marginal" ? 10
        : compat.inverter.status === "undersized" ? 0
        : 5;
      if (acWh > 0 && !ec.inverter) {
        inverterScore = 0;
      }
    }

    // 4. AC Charging (10 pts) — N/A if no inverter-charger needed
    const hasAcCharging = ec.inverter?.type === "inverter-charger" || ec.inverter?.type === "all-in-one";
    let acChargingScore: number;
    if (!hasAcCharging && chargeSourceCount >= 1) {
      acChargingScore = 10; // N/A — already has other charge sources
    } else if (hasAcCharging) {
      acChargingScore = systemInverterChargerWithoutAcInput(system) ? 5 : 10;
    } else {
      acChargingScore = 0; // no AC charging and no other charge sources
    }

    // 5. DC-DC (10 pts) — N/A for non-vehicle rigs
    let dcdcScore: number;
    if (!rigNeedsAlternator) {
      dcdcScore = 10; // N/A
    } else {
      const hasDcdc = !!ec.dcdc;
      const hasAlternator = !!(system.alternator?.hasAlternator) || systemHasDcdc(system);
      dcdcScore = hasDcdc && hasAlternator ? 10
        : hasDcdc && !hasAlternator ? 5
        : !hasDcdc && hasAlternator ? 0
        : 5;
    }

    // 6. Distribution (5 pts) — cables, fuses, busbar, grounding
    let distributionScore: number;
    let safetyScore: number;
    const buildStatus = (system as Record<string, unknown>).buildStatus as string | undefined;

    if (buildStatus === "built") {
      // Professionally installed — assume distribution and safety are complete
      distributionScore = 5;
      safetyScore = 5;
    } else {
      const incompleteItems = systemIncompleteCompletionItems(system);
      const distributionItems = ["cable_runs", "fuse_sizing", "busbar", "grounding"];
      const distributionCompleted = distributionItems.filter((item) => !incompleteItems.includes(item)).length;
      distributionScore = distributionCompleted >= 4 ? 5
        : distributionCompleted >= 2 ? 3
        : distributionCompleted >= 1 ? 1
        : 0;

      const hasLvd = !incompleteItems.includes("lvd");
      safetyScore = hasLvd ? 5 : 0;
    }

    // 7. Monitoring (5 pts) — BT vs shunt coverage
    let monitoringScore: number;
    if (!ec.battery) {
      monitoringScore = 5; // N/A
    } else if (batteryMonitoring.allMonitored) {
      monitoringScore = 5;
    } else {
      const isLifepo4 = hasLifepo4(system);
      monitoringScore = isLifepo4 ? 2 : 0;
    }

    // 8. Safety (5 pts) — LVD — scored above in section 6 (life-stage aware)

    // 9. Bonus — charging diversity + location (10 pts)
    let bonusScore = 0;
    if (locationProfile) bonusScore += 3;
    if ((dcWh + acWh) > 0) bonusScore += 3;
    if (chargeSourceCount >= 2) bonusScore += 2;
    if (chargeSourceCount >= 3) bonusScore += 2;

    // ── Total ─────────────────────────────────────────────────────
    const totalPoints = 20 + 20 + 15 + 10 + 10 + 5 + 5 + 5 + 10; // = 100
    const rawScore = batteryScore + solarScore + inverterScore + acChargingScore + dcdcScore + distributionScore + monitoringScore + safetyScore + bonusScore;
    const score = Math.min(100, Math.round((rawScore / totalPoints) * 100));

    const grade = score >= 90 ? "A" : score >= 70 ? "B" : score >= 50 ? "C" : score >= 30 ? "D" : "F";
    const color = score >= 90 ? "var(--color-success)" : score >= 70 ? "var(--color-warning)" : score >= 50 ? "var(--color-build)" : "var(--color-danger)";
    const bg = score >= 90
      ? "color-mix(in srgb, var(--color-success) 10%, transparent)"
      : score >= 70
        ? "color-mix(in srgb, var(--color-warning) 10%, transparent)"
        : score >= 50
          ? "color-mix(in srgb, var(--color-build) 10%, transparent)"
          : "color-mix(in srgb, var(--color-danger) 10%, transparent)";
    const statusText = score >= 90 ? "System healthy" : score >= 70 ? "Review recommended" : score >= 50 ? "Could use attention" : "Needs work";
    return { score, grade, color, bg, statusText };
  } catch {
    return { score: 0, grade: "F", color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 10%, transparent)", statusText: "Needs work" };
  }
}