/**
 * wattSolarSnapshot.ts — Pre-computed solar physics snapshot for Watt AI (v2)
 *
 * v2 adds:
 * - computeNetBatteryEnergy: charge efficiency + inverter overhead + cold battery limits
 * - Weather uncertainty bands (forecastLowWh / forecastHighWh / confidenceLevel)
 * - Per-array thermal breakdown (mount type, cell temp, derating)
 * - Dominant derating factors ranked by impact
 * - Blanket positioning intelligence (when portable array present)
 * - Post-sunset detection → auto-shift to tomorrow
 * - Load shedding options (shortfall scenarios)
 * - Multi-profile awareness
 * - Stale snapshot timestamp
 * - Panel positioner link for blanket users
 *
 * PURPOSE:
 * Claude should NEVER calculate or estimate solar production or SOC trajectory.
 * These numbers come from our per-array, per-hour physics engine. The AI's job
 * is to interpret and communicate — not reproduce them.
 */

import type { DailySolarSummary, HourlySolarSlot } from "@/hooks/useRigSolarForecast";
import type { OffGridSystem } from "@/lib/systemData";
import type { AtomicInventory } from "@/lib/atomicComponents";
import {
  getSystemBatteryUsableWh,
  getSystemChargeEfficiency,
  getSystemInverterEfficiency,
  getSystemBatteryChemistry,
  getSystemBatteryCapacityAh,
  getSystemHasSelfHeating,
} from "@/lib/solarRuntime";
import { computeNetBatteryEnergy } from "@/lib/solarEngine";

export interface WattHourlySlot {
  h: number;
  prodWh: number;
  clip: boolean;
  poa: number;
  cellTempC: number;
}

export interface WattActiveArrayInfo {
  name: string;
  watts: number;
  isPortable: boolean;
  mountType?: string;
  avgCellTempC?: number;
  tempDeratingPct?: number;
  note?: string;
}

export interface WattInactiveArrayInfo {
  name: string;
  watts: number;
  isPortable?: boolean;
}

export interface WattDeratingFactor {
  factor: string;
  impactPct: number;
  explanation: string;
}

export interface WattLoadSheddingOption {
  action: string;
  savedWh: number;
  newSocPct: number | null;
}

export interface WattBlanketPositioning {
  isRelevant: boolean;
  portableArrayName: string;
  portableArrayWatts: number;
  currentLossPct: number;
  /** Optimal tilt angle for current solar position */
  optimalTiltNow: number;
  /** Optimal azimuth for current solar position */
  optimalAzimuthNow: number;
  /** Total extra Wh if repositioned optimally for the day */
  totalPotentialGainWh: number;
  isWorthMoving: boolean;
  moveRecommendation: string;
  /** Link to panel positioner tool */
  panelPositionerUrl: string;
}

export interface WattSolarForecastSnapshot {
  hasData: boolean;
  date: string;
  /** Timestamp when this snapshot was computed (ms) */
  snapshotTimestamp: number;

  // ── Production (from physics engine) ──────────────────────────────────────
  todayWh: number;
  peakHour: number;
  peakW: number;
  sunriseHour: number | null;
  sunsetHour: number | null;
  sunHours: number;
  avgCellTempC: number;
  tempDeratingLossPct: number;
  cloudCoverMean: number;
  conditionLabel: string;

  // ── Uncertainty bounds (from cloud variance) ──────────────────────────────
  forecastLowWh: number;
  forecastHighWh: number;
  confidenceLevel: "high" | "medium" | "low";
  confidenceReason: string;

  // ── Net battery energy (real physics: MPPT → battery) ─────────────────────
  chargeEfficiency: number;
  inverterEfficiencyUsed: number | null;
  effectiveSolarWh: number;
  actualBatteryLoadWh: number;
  maxChargeRateW: number | null;
  coldLimitedSolarWh: number | null;
  batteryTempC: number | null;
  heaterConsumptionWh: number;
  /** Net Wh to battery after ALL losses: effectiveSolar - actualLoad - heater */
  netToBatteryWh: number;
  netEnergyNotes: string[];

  // ── Load & SOC ─────────────────────────────────────────────────────────────
  dailyLoadWh: number;
  dcLoadWh: number;
  acLoadWh: number;
  energyStatus: "surplus" | "balanced" | "shortfall" | null;
  currentSocPct: number | null;
  projectedEodSocPct: number | null;
  usableBatteryWh: number;
  socDeltaPct: number | null;
  socFromMonitoring: boolean;

  // ── Post-sunset detection ─────────────────────────────────────────────────
  isPostSunset: boolean;
  tomorrowSummary: { date: string; conditionLabel: string; totalWh: number; sunHours: number } | null;

  // ── Array deployment ──────────────────────────────────────────────────────
  activeArrays: WattActiveArrayInfo[];
  inactiveArrays: WattInactiveArrayInfo[];
  totalActiveWp: number;
  totalInstalledWp: number;

  // ── MPPT clipping ─────────────────────────────────────────────────────────
  mpptClippingActive: boolean;
  clippingHours: number;

  // ── Hourly profile ─────────────────────────────────────────────────────────
  hourly: WattHourlySlot[];

  // ── Dominant derating factors ─────────────────────────────────────────────
  dominantDeratingFactors: WattDeratingFactor[];

  // ── Blanket positioning intelligence ─────────────────────────────────────
  blanketPositioning: WattBlanketPositioning | null;

  // ── Load shedding options (if shortfall) ─────────────────────────────────
  loadSheddingOptions: WattLoadSheddingOption[];

  // ── 3-day outlook ─────────────────────────────────────────────────────────
  next3Days: Array<{
    date: string;
    conditionLabel: string;
    totalWh: number;
    cloudCoverMean: number;
    sunHours: number;
  }>;

  // ── Data quality flags ─────────────────────────────────────────────────────
  isPhysicsCalc: boolean;
  monitoringOverride: boolean;
  liveSolarW: number | null;
  liveReadingAgeMinutes: number | null;
}

/**
 * Compute cloud-cover variance to determine forecast confidence band.
 */
function computeForecastConfidence(
  hourlySlots: HourlySolarSlot[],
  todayWh: number,
): {
  low: number;
  high: number;
  level: "high" | "medium" | "low";
  reason: string;
} {
  const sunHourSlots = hourlySlots.filter((h) => h.sunUp && h.poa > 0);
  if (sunHourSlots.length < 2) {
    return { low: 0, high: 0, level: "low", reason: "Insufficient data for confidence estimate" };
  }

  const cloudValues = sunHourSlots.map((h) => {
    // Estimate cloud from POA deviation from clear-sky (higher POA = less cloud)
    // We use cell temp variance as a proxy since we have it per-slot
    return h.poa;
  });
  const mean = cloudValues.reduce((s, v) => s + v, 0) / cloudValues.length;
  const variance = cloudValues.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / cloudValues.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 1; // Coefficient of variation

  let level: "high" | "medium" | "low";
  let bandFactor: number;
  let reason: string;

  if (cv < 0.15) {
    level = "high";
    bandFactor = 0.10;
    reason = "Stable irradiance throughout the day (clear or consistently cloudy)";
  } else if (cv < 0.35) {
    level = "medium";
    bandFactor = 0.22;
    reason = "Variable irradiance — partly cloudy conditions";
  } else {
    level = "low";
    bandFactor = 0.40;
    reason = "Highly variable irradiance — scattered cloud cover";
  }

  return {
    low: Math.round(todayWh * (1 - bandFactor)),
    high: Math.round(todayWh * (1 + bandFactor)),
    level,
    reason,
  };
}

/**
 * Compute dominant derating factors from hourly slot data.
 */
function computeDominantDerating(
  hourlySlots: HourlySolarSlot[],
  avgCellTempC: number,
): WattDeratingFactor[] {
  const sunSlots = hourlySlots.filter((h) => h.sunUp && h.productionWh > 0);
  if (sunSlots.length === 0) return [];

  const factors: WattDeratingFactor[] = [];

  // Temperature derating
  const avgTempLoss = sunSlots.reduce((s, h) => s + (h.tempLossPct ?? 0), 0) / sunSlots.length;
  if (avgTempLoss > 1.5) {
    factors.push({
      factor: "panel temperature",
      impactPct: Math.round(avgTempLoss * 10) / 10,
      explanation: `Cell temp avg ${avgCellTempC}°C vs 25°C STC — ${avgCellTempC > 45 ? "hot panels" : "warm panels"}`,
    });
  } else if (avgCellTempC < 25) {
    factors.push({
      factor: "cool panel bonus",
      impactPct: -Math.round(avgTempLoss * 10) / 10,
      explanation: `Cold panels below STC (${avgCellTempC}°C) — producing above rated output`,
    });
  }

  // Soiling loss
  const avgSoiling = sunSlots.reduce((s, h) => s + (h.soilingLossPct ?? 0), 0) / sunSlots.length;
  if (avgSoiling > 1.5) {
    factors.push({
      factor: "soiling / dust",
      impactPct: Math.round(avgSoiling * 10) / 10,
      explanation: "Panel surface dirt reducing output",
    });
  }

  // Degradation
  const avgDeg = sunSlots.reduce((s, h) => s + (h.degradationLossPct ?? 0), 0) / sunSlots.length;
  if (avgDeg > 0.5) {
    factors.push({
      factor: "panel aging",
      impactPct: Math.round(avgDeg * 10) / 10,
      explanation: "Natural panel degradation over time",
    });
  }

  // Sort by absolute impact, descending
  return factors.sort((a, b) => Math.abs(b.impactPct) - Math.abs(a.impactPct));
}

/**
 * Compute blanket positioning intelligence from sun position data.
 * Only relevant if there's an inactive portable array.
 */
function computeBlanketPositioning(
  lat: number,
  inactivePortableArrays: WattInactiveArrayInfo[],
  hourlySlots: HourlySolarSlot[],
): WattBlanketPositioning | null {
  if (inactivePortableArrays.length === 0) return null;

  const portable = inactivePortableArrays.find((a) => a.isPortable !== false);
  if (!portable) return null;

  const sunSlots = hourlySlots.filter((h) => h.sunUp && h.sunElevation > 5);
  if (sunSlots.length === 0) return null;

  // Find current sun position (nearest hour)
  const currentHour = new Date().getHours();
  const currentSlot = sunSlots.find((h) => h.hour === currentHour)
    ?? sunSlots.find((h) => h.hour === currentHour - 1)
    ?? sunSlots[Math.floor(sunSlots.length / 2)];

  // Optimal tilt = 90 - sun elevation (perpendicular to sun rays)
  const optimalTiltNow = currentSlot
    ? Math.max(0, Math.min(90, 90 - currentSlot.sunElevation))
    : Math.abs(lat);

  // Optimal azimuth = sun azimuth
  const optimalAzimuthNow = currentSlot?.sunAzimuth ?? (lat >= 0 ? 180 : 0);

  // Estimate gain from flat (0° tilt) vs optimal
  // Flat panel gets ~cos(sunElevation) fraction of optimal POA for direct beam
  const flatLossFraction = sunSlots.reduce((sum, h) => {
    const optimalPoa = h.poa;
    const flatPoa = optimalPoa * Math.sin(h.sunElevation * Math.PI / 180);
    return sum + (optimalPoa > 0 ? (optimalPoa - flatPoa) / optimalPoa : 0);
  }, 0) / sunSlots.length;

  const currentLossPct = Math.round(flatLossFraction * 100);

  // Estimate Wh gain if fully deployed and optimally tilted
  const portableWp = portable.watts;
  const peakSunHours = sunSlots.reduce((s, h) => s + (h.productionWh > 0 ? 1 : 0), 0);
  // rough: ~70% of flat-mount production
  const flatWh = portableWp * (peakSunHours / 1000) * 0.70 * 0.85;
  const optimalWh = portableWp * (peakSunHours / 1000) * 0.92 * 0.97;
  const totalPotentialGainWh = Math.round(Math.max(0, optimalWh - flatWh));

  const isWorthMoving = totalPotentialGainWh > 80;

  const compassLabel = (az: number): string => {
    const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW", "N"];
    return dirs[Math.round(az / 45) % 8];
  };

  const moveRecommendation = isWorthMoving
    ? `Deploy ${portable.name} and tilt ${Math.round(optimalTiltNow)}° facing ${compassLabel(optimalAzimuthNow)} — gain ~${totalPotentialGainWh}Wh`
    : `Deploying ${portable.name} today would only add ~${totalPotentialGainWh}Wh — may not be worth setting up`;

  return {
    isRelevant: true,
    portableArrayName: portable.name,
    portableArrayWatts: portable.watts,
    currentLossPct,
    optimalTiltNow: Math.round(optimalTiltNow),
    optimalAzimuthNow: Math.round(optimalAzimuthNow),
    totalPotentialGainWh,
    isWorthMoving,
    moveRecommendation,
    panelPositionerUrl: "/panel-positioner",
  };
}

/**
 * Build a structured solar physics snapshot for injection into Watt's context.
 */
export function buildWattSolarSnapshot(
  todaySummary: DailySolarSummary | null,
  todayHourly: HourlySolarSlot[],
  next3Days: DailySolarSummary[],
  dailyLoadWh: number,
  dcLoadWh: number,
  acLoadWh: number,
  system: OffGridSystem | null,
  latestSoc: number | null,
  socFromMonitoring: boolean,
  batteryTempC: number | null,
  liveSolarW: number | null,
  liveReadingAgeMinutes: number | null,
  lat: number,
): WattSolarForecastSnapshot {
  const snapshotTimestamp = Date.now();

  // ── No solar data available ───────────────────────────────────────────────
  if (!todaySummary || !system) {
    return {
      hasData: false,
      date: new Date().toISOString().split("T")[0],
      snapshotTimestamp,
      todayWh: 0,
      peakHour: 0,
      peakW: 0,
      sunriseHour: null,
      sunsetHour: null,
      sunHours: 0,
      avgCellTempC: 0,
      tempDeratingLossPct: 0,
      cloudCoverMean: 0,
      conditionLabel: "Unknown",
      forecastLowWh: 0,
      forecastHighWh: 0,
      confidenceLevel: "low",
      confidenceReason: "No solar data available",
      chargeEfficiency: 0.85,
      inverterEfficiencyUsed: null,
      effectiveSolarWh: 0,
      actualBatteryLoadWh: dailyLoadWh,
      maxChargeRateW: null,
      coldLimitedSolarWh: null,
      batteryTempC,
      heaterConsumptionWh: 0,
      netToBatteryWh: -dailyLoadWh,
      netEnergyNotes: [],
      dailyLoadWh,
      dcLoadWh,
      acLoadWh,
      energyStatus: dailyLoadWh > 0 ? "shortfall" : null,
      currentSocPct: latestSoc,
      projectedEodSocPct: null,
      usableBatteryWh: getSystemBatteryUsableWh(system),
      socDeltaPct: null,
      socFromMonitoring,
      isPostSunset: false,
      tomorrowSummary: null,
      activeArrays: [],
      inactiveArrays: [],
      totalActiveWp: 0,
      totalInstalledWp: 0,
      mpptClippingActive: false,
      clippingHours: 0,
      hourly: [],
      dominantDeratingFactors: [],
      blanketPositioning: null,
      loadSheddingOptions: [],
      next3Days: [],
      isPhysicsCalc: false,
      monitoringOverride: false,
      liveSolarW,
      liveReadingAgeMinutes,
    };
  }

  // ── Extract arrays from atomicInventory ──────────────────────────────────
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  const activeArrays: WattActiveArrayInfo[] = [];
  const inactiveArrays: WattInactiveArrayInfo[] = [];

  if (ai?.solarArrays) {
    for (const arr of ai.solarArrays) {
      const w = arr.wattsPerPanel * arr.qty;
      const isPortable = arr.mountType === "portable-ground" || arr.mountType === "blanket-ground" || arr.mountType === "blanket-propped" || arr.mountType === null;
      if (arr.isActive !== false) {
        activeArrays.push({
          name: arr.name || `${arr.qty}× ${arr.wattsPerPanel}W`,
          watts: w,
          isPortable,
          mountType: arr.mountType ?? "unknown",
        });
      } else {
        inactiveArrays.push({
          name: arr.name || `${arr.qty}× ${arr.wattsPerPanel}W`,
          watts: w,
          isPortable,
        });
      }
    }
  } else {
    const panels = system.existingComponents?.panels;
    if (panels?.watts && panels.watts > 0) {
      activeArrays.push({ name: `${panels.qty}× ${panels.watts}W`, watts: panels.watts * panels.qty, isPortable: false });
    }
  }

  const totalActiveWp = activeArrays.reduce((s, a) => s + a.watts, 0);
  const totalInstalledWp = totalActiveWp + inactiveArrays.reduce((s, a) => s + a.watts, 0);

  // ── Net battery energy calculation (real physics chain) ──────────────────
  const chemistry = getSystemBatteryChemistry(system);
  const chargeEfficiency = getSystemChargeEfficiency(system);
  const inverterEfficiency = getSystemInverterEfficiency(system);
  const batteryCapacityAh = getSystemBatteryCapacityAh(system);
  const hasSelfHeating = getSystemHasSelfHeating(system);
  const usableBatteryWh = getSystemBatteryUsableWh(system);
  const voltage = system.voltage ?? 12;

  const netEnergyResult = computeNetBatteryEnergy({
    productionWh: todaySummary.totalWh,
    batteryChemistry: chemistry,
    inverterEfficiency,
    acLoadWh,
    dcLoadWh,
    batteryTempC,
    batteryCapacityAh,
    systemVoltage: voltage,
    hasSelfHeating,
  });

  // ── SOC trajectory (using net battery energy) ─────────────────────────────
  let projectedEodSocPct: number | null = null;
  let socDeltaPct: number | null = null;

  if (latestSoc !== null && usableBatteryWh > 0) {
    const currentUsableWh = (latestSoc / 100) * usableBatteryWh;
    const currentHour = new Date().getHours();
    const remainingHours = Math.max(1, 24 - currentHour);
    const remainingFraction = remainingHours / 24;
    const netWhRemaining = netEnergyResult.netToBatteryWh * remainingFraction;
    const projectedUsableWh = Math.max(0, Math.min(usableBatteryWh, currentUsableWh + netWhRemaining));
    projectedEodSocPct = Math.round((projectedUsableWh / usableBatteryWh) * 100);
    socDeltaPct = projectedEodSocPct - Math.round(latestSoc);
  }

  // ── Energy status ─────────────────────────────────────────────────────────
  let energyStatus: WattSolarForecastSnapshot["energyStatus"] = null;
  if (dailyLoadWh > 0) {
    const ratio = netEnergyResult.effectiveSolarWh / netEnergyResult.actualBatteryLoadWh;
    energyStatus = ratio >= 1.2 ? "surplus" : ratio >= 0.85 ? "balanced" : "shortfall";
  }

  // ── Post-sunset detection ─────────────────────────────────────────────────
  const currentHour = new Date().getHours();
  const sunsetHour = todaySummary.sunsetHour;
  const isPostSunset = sunsetHour !== null && currentHour > sunsetHour + 1;
  const tomorrowSummary = next3Days[1]
    ? { date: next3Days[1].date, conditionLabel: next3Days[1].conditionLabel, totalWh: next3Days[1].totalWh, sunHours: next3Days[1].sunHours }
    : null;

  // ── Forecast confidence bands ─────────────────────────────────────────────
  const confidence = computeForecastConfidence(todayHourly, todaySummary.totalWh);

  // ── Dominant derating factors ─────────────────────────────────────────────
  const dominantDeratingFactors = computeDominantDerating(todayHourly, todaySummary.avgCellTemp);

  // ── MPPT clipping ─────────────────────────────────────────────────────────
  const clippingHours = todayHourly.filter((h) => h.mpptClipping).length;
  const mpptClippingActive = clippingHours > 0;

  // ── Blanket positioning ───────────────────────────────────────────────────
  const inactivePortables = inactiveArrays.filter((a) => a.isPortable !== false);
  const blanketPositioning = computeBlanketPositioning(lat, inactivePortables, todayHourly);

  // ── Load shedding options ─────────────────────────────────────────────────
  const loadSheddingOptions: WattLoadSheddingOption[] = [];
  if (energyStatus === "shortfall" && dailyLoadWh > 0 && latestSoc !== null && usableBatteryWh > 0) {
    const shortfallWh = Math.abs(netEnergyResult.netToBatteryWh);
    if (shortfallWh > 50) {
      // Generic options when we don't have detailed load breakdown
      loadSheddingOptions.push({
        action: "Reduce AC loads by 50% (largest energy consumers)",
        savedWh: Math.round(acLoadWh * 0.5),
        newSocPct: (() => {
          const savedNet = netEnergyResult.netToBatteryWh + acLoadWh * 0.5 / (inverterEfficiency ?? 0.9);
          const newWh = (latestSoc / 100) * usableBatteryWh + savedNet * ((24 - currentHour) / 24);
          return Math.round(Math.max(0, Math.min(100, (newWh / usableBatteryWh) * 100)));
        })(),
      });
    }
  }

  // ── Hourly profile ────────────────────────────────────────────────────────
  const hourly: WattHourlySlot[] = todayHourly
    .filter((h) => h.sunUp && h.productionWh > 0)
    .map((h) => ({
      h: h.hour,
      prodWh: Math.round(h.productionWh),
      clip: h.mpptClipping,
      poa: Math.round(h.poa),
      cellTempC: Math.round(h.cellTemp * 10) / 10,
    }));

  // ── 3-day outlook ─────────────────────────────────────────────────────────
  const next3DaysSummary = next3Days.slice(0, 3).map((d) => ({
    date: d.date,
    conditionLabel: d.conditionLabel,
    totalWh: d.totalWh,
    cloudCoverMean: d.cloudCoverMean,
    sunHours: d.sunHours,
  }));

  // ── Monitoring override flag ──────────────────────────────────────────────
  const monitoringOverride = liveSolarW !== null && liveReadingAgeMinutes !== null && liveReadingAgeMinutes < 15;

  return {
    hasData: true,
    date: todaySummary.date,
    snapshotTimestamp,
    todayWh: todaySummary.totalWh,
    peakHour: todaySummary.peakHour,
    peakW: todaySummary.peakW,
    sunriseHour: todaySummary.sunriseHour,
    sunsetHour: todaySummary.sunsetHour,
    sunHours: todaySummary.sunHours,
    avgCellTempC: todaySummary.avgCellTemp,
    tempDeratingLossPct: todaySummary.tempDeratingLossPct,
    cloudCoverMean: todaySummary.cloudCoverMean,
    conditionLabel: todaySummary.conditionLabel,
    forecastLowWh: confidence.low,
    forecastHighWh: confidence.high,
    confidenceLevel: confidence.level,
    confidenceReason: confidence.reason,
    chargeEfficiency,
    inverterEfficiencyUsed: inverterEfficiency,
    effectiveSolarWh: netEnergyResult.effectiveSolarWh,
    actualBatteryLoadWh: netEnergyResult.actualBatteryLoadWh,
    maxChargeRateW: netEnergyResult.maxChargeRateW,
    coldLimitedSolarWh: netEnergyResult.coldLimitedSolarWh,
    batteryTempC,
    heaterConsumptionWh: netEnergyResult.heaterConsumptionWh,
    netToBatteryWh: netEnergyResult.netToBatteryWh,
    netEnergyNotes: netEnergyResult.notes,
    dailyLoadWh,
    dcLoadWh,
    acLoadWh,
    energyStatus,
    currentSocPct: latestSoc,
    projectedEodSocPct,
    usableBatteryWh: Math.round(usableBatteryWh),
    socDeltaPct,
    socFromMonitoring,
    isPostSunset,
    tomorrowSummary,
    activeArrays,
    inactiveArrays,
    totalActiveWp,
    totalInstalledWp,
    mpptClippingActive,
    clippingHours,
    hourly,
    dominantDeratingFactors,
    blanketPositioning,
    loadSheddingOptions,
    next3Days: next3DaysSummary,
    isPhysicsCalc: true,
    monitoringOverride,
    liveSolarW,
    liveReadingAgeMinutes,
  };
}

/**
 * Format the snapshot as a compact context string for the system prompt.
 */
export function formatSnapshotForContext(snap: WattSolarForecastSnapshot): string {
  if (!snap.hasData) {
    return snap.totalActiveWp === 0
      ? "SOLAR: No panels configured or no location set — solar forecast unavailable."
      : "SOLAR: Location not set — cannot calculate solar forecast.";
  }

  const lines: string[] = [];
  lines.push("╔══ SOLAR PHYSICS SNAPSHOT v2 (pre-computed, DO NOT recalculate) ══╗");

  // Array deployment state
  const activeLabel = snap.activeArrays.map((a) => `${a.name} [${a.watts}W${a.mountType ? ` ${a.mountType}` : ""}]`).join(", ");
  const inactiveLabel = snap.inactiveArrays.length > 0
    ? snap.inactiveArrays.map((a) => `${a.name} [${a.watts}W]`).join(", ")
    : null;

  lines.push(`DEPLOYED: ${activeLabel} = ${snap.totalActiveWp}W active`);
  if (inactiveLabel) {
    lines.push(`PACKED AWAY (zero contribution): ${inactiveLabel}`);
  }

  // Today's production with confidence band
  const timeCtx = snap.isPostSunset ? "final today" : "projected today";
  const confLabel = snap.confidenceLevel === "high" ? "±10%" : snap.confidenceLevel === "medium" ? "±22%" : "±40%";
  lines.push(`TODAY'S SOLAR (${timeCtx}): ${snap.todayWh}Wh [range: ${snap.forecastLowWh}–${snap.forecastHighWh}Wh, ${snap.confidenceLevel} confidence ${confLabel}]`);
  lines.push(`  ${snap.confidenceReason}`);
  lines.push(`  Peak: ${snap.peakW}W at ${snap.peakHour < 12 ? snap.peakHour + "am" : snap.peakHour === 12 ? "12pm" : (snap.peakHour - 12) + "pm"}`);
  lines.push(`  Sun hours: ${snap.sunHours}h · Avg cell temp: ${snap.avgCellTempC}°C · ${snap.conditionLabel} · ${snap.cloudCoverMean}% cloud`);

  if (snap.mpptClippingActive) {
    lines.push(`  MPPT clipping: ${snap.clippingHours}h today (array watts exceed controller limit)`);
  }

  // Net battery energy chain
  lines.push(`NET BATTERY ENERGY (full chain: MPPT → chemistry → inverter → cold → battery):`);
  lines.push(`  MPPT output: ${snap.todayWh}Wh`);
  lines.push(`  × ${Math.round(snap.chargeEfficiency * 100)}% charge efficiency (${getChemLabel(snap.chargeEfficiency)}) = ${snap.effectiveSolarWh}Wh into battery`);
  if (snap.coldLimitedSolarWh !== null && snap.maxChargeRateW !== null) {
    const isColdLimiting = snap.coldLimitedSolarWh < snap.effectiveSolarWh;
    lines.push(`  Cold battery ${snap.batteryTempC !== null ? `(${snap.batteryTempC}°C)` : ""}: max charge ${snap.maxChargeRateW}W → ${isColdLimiting ? `LIMITED to ${snap.coldLimitedSolarWh}Wh (losing ${snap.effectiveSolarWh - snap.coldLimitedSolarWh}Wh)` : "not limiting"}`);
  }
  if (snap.heaterConsumptionWh > 0) {
    lines.push(`  Battery heater: −${snap.heaterConsumptionWh}Wh (warming battery before charging)`);
  }
  lines.push(`  Load: ${snap.dailyLoadWh}Wh (${snap.dcLoadWh}Wh DC + ${snap.acLoadWh}Wh AC at ${snap.inverterEfficiencyUsed ? Math.round(snap.inverterEfficiencyUsed * 100) + "% inverter eff" : "no inverter"})`);
  lines.push(`  Actual battery load: ${snap.actualBatteryLoadWh}Wh`);
  const netSign = snap.netToBatteryWh >= 0 ? "+" : "";
  lines.push(`  NET TO BATTERY: ${netSign}${snap.netToBatteryWh}Wh (${snap.energyStatus ?? "unknown"})`);

  // SOC trajectory
  if (snap.currentSocPct !== null && snap.usableBatteryWh > 0) {
    const socSource = snap.socFromMonitoring ? "live monitoring" : "manual check-in";
    lines.push(`BATTERY: ${snap.currentSocPct}% now (${socSource}) · ${snap.usableBatteryWh}Wh usable`);
    if (snap.projectedEodSocPct !== null) {
      const delta = snap.socDeltaPct ?? 0;
      const deltaStr = delta >= 0 ? `+${delta}%` : `${delta}%`;
      lines.push(`  → End-of-day SOC: ${snap.projectedEodSocPct}% (${deltaStr})`);
    }
  }

  // Post-sunset
  if (snap.isPostSunset && snap.tomorrowSummary) {
    lines.push(`POST-SUNSET: Sun has set for today. TOMORROW: ${snap.tomorrowSummary.conditionLabel} → ~${snap.tomorrowSummary.totalWh}Wh · ${snap.tomorrowSummary.sunHours}h sun`);
  }

  // Monitoring override
  if (snap.monitoringOverride && snap.liveSolarW !== null) {
    lines.push(`LIVE MONITORING: ${snap.liveSolarW}W actual solar right now (${snap.liveReadingAgeMinutes}min old)`);
  }

  // Dominant derating factors
  if (snap.dominantDeratingFactors.length > 0) {
    lines.push(`DERATING FACTORS (ranked by impact):`);
    for (const f of snap.dominantDeratingFactors.slice(0, 3)) {
      const sign = f.impactPct < 0 ? "+" : "-";
      lines.push(`  ${sign}${Math.abs(f.impactPct)}% ${f.factor}: ${f.explanation}`);
    }
  }

  // Blanket positioning intelligence
  if (snap.blanketPositioning?.isRelevant) {
    const bp = snap.blanketPositioning;
    lines.push(`PORTABLE ARRAY DEPLOYED OPPORTUNITY:`);
    lines.push(`  "${bp.portableArrayName}" (${bp.portableArrayWatts}W) is inactive (packed away)`);
    lines.push(`  ${bp.moveRecommendation}`);
    if (bp.isWorthMoving) {
      lines.push(`  Optimal now: tilt ${bp.optimalTiltNow}°, face azimuth ${bp.optimalAzimuthNow}°`);
      lines.push(`  Panel positioner tool: ${bp.panelPositionerUrl} — compass + tilt guidance for exact positioning`);
    }
  }

  // Load shedding
  if (snap.loadSheddingOptions.length > 0 && snap.energyStatus === "shortfall") {
    lines.push(`LOAD SHEDDING OPTIONS (you're ${Math.abs(snap.netToBatteryWh)}Wh short):`);
    for (const opt of snap.loadSheddingOptions.slice(0, 2)) {
      lines.push(`  • ${opt.action} → saves ${opt.savedWh}Wh → SOC ~${opt.newSocPct ?? "?"}%`);
    }
  }

  // 3-day outlook
  if (snap.next3Days.length > 0) {
    lines.push(`3-DAY OUTLOOK:`);
    for (const d of snap.next3Days) {
      const dateStr = new Date(d.date + "T12:00:00").toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" });
      lines.push(`  ${dateStr}: ${d.conditionLabel} · ${d.totalWh}Wh · ${d.sunHours}h sun`);
    }
  }

  // Hourly (compact)
  if (snap.hourly.length > 0) {
    const hourlyStr = snap.hourly.map((h) => {
      const hLabel = h.h < 12 ? `${h.h}am` : h.h === 12 ? "12pm" : `${h.h - 12}pm`;
      return `${hLabel}:${h.prodWh}Wh${h.clip ? "⚡" : ""}`;
    }).join(" ");
    lines.push(`HOURLY: ${hourlyStr}`);
  }

  lines.push("╚══ USE THESE NUMBERS VERBATIM — no estimation, no recalculation ══╝");
  lines.push("");
  lines.push("CRITICAL RULES:");
  lines.push("1. Use netToBatteryWh (not todayWh) for SOC impact — it includes charge efficiency + inverter overhead + cold limits");
  lines.push("2. If confidenceLevel = low: use range '0.8–1.9kWh' not single number");
  lines.push("3. If blanketPositioning.isWorthMoving = true: PROACTIVELY suggest it and link to /panel-positioner");
  lines.push("4. If isPostSunset = true: answer with tomorrowSummary, not today");
  lines.push("5. If energyStatus = shortfall: mention load shedding options");
  lines.push("6. If dominantDeratingFactors exist: explain top 2 when user asks 'why so low?'");
  lines.push("7. NEVER invent values — if data is missing say so");

  return lines.join("\n");
}

function getChemLabel(chargeEff: number): string {
  if (chargeEff >= 0.99) return "LiFePO4";
  if (chargeEff >= 0.88) return "Gel";
  if (chargeEff >= 0.85) return "AGM";
  return "Lead-acid";
}