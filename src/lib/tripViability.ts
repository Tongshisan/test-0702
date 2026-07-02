// ── Trip Viability Engine ────────────────────────────────────────────────────
// Calculates per-stop battery timeline using real system specs, solar data,
// driving distances, and weather forecasts.

import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import {
  getEffectiveSystemEfficiency,
  getSystemPanelWatts,
  getSystemBatteryUsableWh,
  getSystemDailyLoadWh,
  getDailyWhFromV2Loads,
  getAlternatorChargeWhPerHour,
} from "@/lib/solarRuntime";
import { CHEMISTRY_DOD } from "@/lib/solarEngine";

export interface TripStopViability {
  stopId: string;
  stopName: string;
  orderIndex: number;
  arriveDate: string | null;
  nights: number;
  lat: number | null;
  lng: number | null;
  avgSunHours: number | null;
  // Power calculations
  dailySolarYieldWh: number;
  dailyLoadWh: number;
  alternatorChargeWh: number; // from driving from previous stop
  // Battery state
  startingSocPct: number;
  endingSocPct: number;
  minSocPct: number; // lowest during stay
  // Status
  coveragePct: number;
  status: "surplus" | "comfortable" | "tight" | "critical" | "unknown";
  // Driving
  distanceFromPrevKm: number | null;
  drivingDurationMin: number | null;
  // Weather
  forecastCloudCover: number | null;
  forecastRainChance: number | null;
  // Warnings
  warnings: string[];
}

export interface TripViabilityResult {
  stops: TripStopViability[];
  overallViabilityPct: number; // 0-100
  worstStopName: string | null;
  worstStopSoc: number;
  totalDistanceKm: number;
  totalDrivingChargeWh: number;
  totalSolarYieldWh: number;
  totalLoadWh: number;
  // Summary
  summary: {
    surplusDays: number;
    comfortableDays: number;
    tightDays: number;
    criticalDays: number;
  };
  // Recommendations
  recommendations: ViabilityRecommendation[];
}

export interface ViabilityRecommendation {
  type: "add_panel" | "add_battery" | "add_dcdc" | "reduce_nights" | "add_charging_day" | "skip_stop" | "upgrade_efficiency";
  title: string;
  description: string;
  impactPct: number; // how much viability improves
  costEstimate: number | null; // AUD, null = free
  appliesToStopIndex: number | null;
}

// ── Constants ─────────────────────────────────────────────────────────────────

// NOTE: SYSTEM_EFFICIENCY = 0.80 has been removed.
// Use getEffectiveSystemEfficiency(system) for per-rig efficiency.
// The 0.80 default is still used as a fallback inside solarRuntime.ts if no data is available.

const ALTERNATOR_EFFICIENCY = 0.88; // DC-DC converter efficiency (upgraded from 0.50 which was wrong)
const DRIVING_SPEED_KMH = 80;

// ── Helpers ───────────────────────────────────────────────────────────────────

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getBatteryUsableWh(system: OffGridSystem): number {
  return getSystemBatteryUsableWh(system);
}

function getTotalPanelWatts(system: OffGridSystem): number {
  return getSystemPanelWatts(system);
}

function getDailyLoadWh(system: OffGridSystem, v2Loads?: Array<{ enabled: boolean; watts: number; hoursPerDay: number; dutyCycle: number; qty: number; isAc: boolean }>): number {
  if (v2Loads && v2Loads.length > 0) {
    const wh = getDailyWhFromV2Loads(v2Loads);
    if (wh > 0) return Math.round(wh);
  }
  return getSystemDailyLoadWh(system, system.id ?? null);
}

function getAlternatorChargeWh(drivingHours: number, system: OffGridSystem): number {
  // Check legacy alternator flag OR DCDC in atomic inventory (implies alternator)
  const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
  const hasDcdcAtomic = !!(ai?.dcdcChargers?.length ||
    ai?.chargeControllers?.some((c) => c.sourceAlternator === true));
  if (!system.alternator?.hasAlternator && !hasDcdcAtomic) return 0;
  const whPerHour = getAlternatorChargeWhPerHour(system);
  // Fallback to simple estimation if no DC-DC found
  if (whPerHour === 0) {
    const dcdc = system.existingComponents.dcdc;
    if (!dcdc) return 0;
    return Math.round(dcdc.outputA * system.voltage * drivingHours * ALTERNATOR_EFFICIENCY);
  }
  return Math.round(whPerHour * drivingHours);
}

function getStatusFromSoc(soc: number): TripStopViability["status"] {
  if (soc >= 80) return "surplus";
  if (soc >= 50) return "comfortable";
  if (soc >= 20) return "tight";
  return "critical";
}

function getStatusColor(status: TripStopViability["status"]): string {
  switch (status) {
    case "surplus": return "#22c55e";
    case "comfortable": return "#38bdf8";
    case "tight": return "#eab308";
    case "critical": return "#f43f5e";
    case "unknown": return "#94a3b8";
  }
}

function getStatusLabel(status: TripStopViability["status"]): string {
  switch (status) {
    case "surplus": return "Surplus";
    case "comfortable": return "Comfortable";
    case "tight": return "Tight";
    case "critical": return "Critical";
    case "unknown": return "Unknown";
  }
}

// ── isActive filtering helpers ─────────────────────────────────────────────────
// Filter out inactive solar arrays and charge controllers from the system
// before performing viability calculations
import { type AtomicInventory } from "@/lib/atomicComponents";

function getActivePanelWatts(system: OffGridSystem): number {
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (ai?.solarArrays?.length) {
    const activeArrays = ai.solarArrays.filter((a) => a.isActive !== false);
    return activeArrays.reduce((sum, a) => sum + a.wattsPerPanel * a.qty, 0);
  }
  const panels = system.existingComponents.panels;
  return panels ? panels.watts * panels.qty : 0;
}

// ── Main Engine ───────────────────────────────────────────────────────────────

export interface ViabilityInputStop {
  id: string;
  location_name: string;
  order_index: number;
  lat: number | null;
  lng: number | null;
  arrive_date: string | null;
  nights: number | null;
  avg_sun_hours: number | null;
  distance_from_prev_km: number | null;
  driving_duration_min: number | null;
  weather_cloud_cover: number | null;
  weather_rain_chance: number | null;
  // NEW: per-day forecasts for accurate day-by-day simulation
  dailyCloudCover?: number[]; // one per day of stay
  dailyRainChance?: number[];
  forecastConfidence?: "high" | "medium" | "low";
}

/** Minimal V2 load shape for trip viability integration */
interface V2TripLoad {
  enabled: boolean;
  watts: number;
  hoursPerDay: number;
  dutyCycle: number;
  qty: number;
  isAc: boolean;
}

export function calculateTripViability(
  stops: ViabilityInputStop[],
  system: OffGridSystem | null,
  startingSocPct: number = 100,
  efficiencyFactor: number = 1.0,
  /** V2 loads — wired from LoadPlannerRig to provide accurate daily load Wh */
  v2Loads?: V2TripLoad[],
): TripViabilityResult {
  if (!system || stops.length === 0) {
    return {
      stops: [],
      overallViabilityPct: 0,
      worstStopName: null,
      worstStopSoc: 0,
      totalDistanceKm: 0,
      totalDrivingChargeWh: 0,
      totalSolarYieldWh: 0,
      totalLoadWh: 0,
      summary: { surplusDays: 0, comfortableDays: 0, tightDays: 0, criticalDays: 0 },
      recommendations: [],
    };
  }

  const batteryUsableWh = getBatteryUsableWh(system);
  // Use only ACTIVE arrays — inactive arrays (packed away, stowed) don't contribute
  const totalPanelWatts = getActivePanelWatts(system);
  const dailyLoadWh = getDailyLoadWh(system);

  const resultStops: TripStopViability[] = [];
  let currentSocPct = startingSocPct;
  let totalDist = 0;
  let totalDrivingCharge = 0;
  let totalSolar = 0;
  let totalLoad = 0;

  const summary = { surplusDays: 0, comfortableDays: 0, tightDays: 0, criticalDays: 0 };

  for (let i = 0; i < stops.length; i++) {
    const stop = stops[i];
    const nights = stop.nights ?? 1;
    const psh = stop.avg_sun_hours ?? 5;

    // Alternator charge from driving to this stop
    const drivingHours = stop.driving_duration_min ? stop.driving_duration_min / 60 : 0;
    const alternatorCharge = getAlternatorChargeWh(drivingHours, system);

    // Get system efficiency once per system (not per stop — same hardware)
    const sysEff = getEffectiveSystemEfficiency(system);
    const baseSystemEfficiency = sysEff.combined * efficiencyFactor;

    // Use per-day cloud cover if available, else fallback to single value
    const dailyCloud = stop.dailyCloudCover && stop.dailyCloudCover.length >= nights
      ? stop.dailyCloudCover.slice(0, nights)
      : Array(nights).fill(stop.weather_cloud_cover ?? 0);

    // Starting SoC in Wh
    let socWh = (currentSocPct / 100) * batteryUsableWh;

    // Add alternator charge from driving to get here
    socWh += alternatorCharge;
    socWh = Math.min(socWh, batteryUsableWh); // cap at 100%

    // Track minimum SoC during stay
    let minSocWh = socWh;

    // Simulate each day at this stop with its own weather
    for (let day = 0; day < nights; day++) {
      const cloudCover = dailyCloud[day] ?? 0;
      const cloudFactor = Math.max(0.2, 1 - (cloudCover / 100) * 0.6);
      const dailySolarYield = Math.round(totalPanelWatts * psh * baseSystemEfficiency * cloudFactor);
      const netWhPerDay = dailySolarYield - dailyLoadWh;

      socWh += netWhPerDay;
      if (socWh < 0) socWh = 0;
      if (socWh > batteryUsableWh) socWh = batteryUsableWh;
      if (socWh < minSocWh) minSocWh = socWh;
    }

    const endingSocPct = batteryUsableWh > 0 ? Math.round((socWh / batteryUsableWh) * 100) : 0;
    const minSocPct = batteryUsableWh > 0 ? Math.round((minSocWh / batteryUsableWh) * 100) : 0;
    const startingSocForThisStop = currentSocPct;

    // Average coverage across the stay
    const avgCloudCover = dailyCloud.reduce((a, b) => a + b, 0) / dailyCloud.length;
    const avgCloudFactor = Math.max(0.2, 1 - (avgCloudCover / 100) * 0.6);
    const avgDailySolarYield = Math.round(totalPanelWatts * psh * baseSystemEfficiency * avgCloudFactor);
    const coveragePct = dailyLoadWh > 0 ? Math.round((avgDailySolarYield / dailyLoadWh) * 100) : 0;

    const status = getStatusFromSoc(minSocPct);
    if (status === "surplus") summary.surplusDays++;
    else if (status === "comfortable") summary.comfortableDays++;
    else if (status === "tight") summary.tightDays++;
    else if (status === "critical") summary.criticalDays++;

    // Warnings
    const warnings: string[] = [];
    if (minSocPct < 20) warnings.push(`Battery drops to ${minSocPct}% — plan backup charging`);
    if (avgCloudCover > 70) warnings.push(`Heavy cloud cover (${Math.round(avgCloudCover)}%) — solar reduced by ${Math.round((1 - avgCloudFactor) * 100)}%`);
    if (stop.weather_rain_chance && stop.weather_rain_chance > 60) warnings.push(`${stop.weather_rain_chance}% chance of rain`);
    if (coveragePct < 60) warnings.push(`Only ${coveragePct}% solar coverage — consider shorter stay`);

    resultStops.push({
      stopId: stop.id,
      stopName: stop.location_name,
      orderIndex: stop.order_index,
      arriveDate: stop.arrive_date,
      nights,
      lat: stop.lat,
      lng: stop.lng,
      avgSunHours: psh,
      dailySolarYieldWh: avgDailySolarYield,
      dailyLoadWh,
      alternatorChargeWh: alternatorCharge,
      startingSocPct: startingSocForThisStop,
      endingSocPct,
      minSocPct,
      coveragePct,
      status,
      distanceFromPrevKm: stop.distance_from_prev_km,
      drivingDurationMin: stop.driving_duration_min,
      forecastCloudCover: stop.weather_cloud_cover,
      forecastRainChance: stop.weather_rain_chance,
      warnings,
    });

    // Update totals
    totalDist += stop.distance_from_prev_km ?? 0;
    totalDrivingCharge += alternatorCharge;
    totalSolar += avgDailySolarYield * nights;
    totalLoad += dailyLoadWh * nights;

    // Set starting SoC for next stop
    currentSocPct = endingSocPct;
  }

  // Overall viability = weighted average of minimum SoC across stops
  // Critical stops weight more heavily
  const weights = resultStops.map((s) => {
    if (s.status === "critical") return 0.5;
    if (s.status === "tight") return 0.75;
    if (s.status === "comfortable") return 1.0;
    return 1.25;
  });
  const weightedSum = resultStops.reduce((sum, s, i) => sum + s.minSocPct * weights[i], 0);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const overallViabilityPct = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) / 100 : 0;

  // Find worst stop
  const worstStop = resultStops.reduce((w, s) => (s.minSocPct < w.minSocPct ? s : w), resultStops[0]);

  // Generate recommendations
  const recommendations = generateRecommendations(resultStops, system, batteryUsableWh, totalPanelWatts, dailyLoadWh);

  return {
    stops: resultStops,
    overallViabilityPct,
    worstStopName: worstStop?.stopName ?? null,
    worstStopSoc: worstStop?.minSocPct ?? 0,
    totalDistanceKm: Math.round(totalDist),
    totalDrivingChargeWh: totalDrivingCharge,
    totalSolarYieldWh: totalSolar,
    totalLoadWh: totalLoad,
    summary,
    recommendations,
  };
}

// ── Recommendation Engine ─────────────────────────────────────────────────────

function generateRecommendations(
  stops: TripStopViability[],
  system: OffGridSystem,
  batteryUsableWh: number,
  totalPanelWatts: number, // already filtered for active arrays
  dailyLoadWh: number
): ViabilityRecommendation[] {
  const recs: ViabilityRecommendation[] = [];
  const sysEff = getEffectiveSystemEfficiency(system).combined;

  // Find the tightest stop
  const criticalStops = stops.filter((s) => s.status === "critical" || s.status === "tight");
  if (criticalStops.length === 0) return recs;

  const worstStop = criticalStops.reduce((w, s) => (s.minSocPct < w.minSocPct ? s : w));
  const worstIdx = stops.findIndex((s) => s.stopId === worstStop.stopId);

  // Calculate what each upgrade would do
  const currentPsh = worstStop.avgSunHours ?? 5;
  const currentYield = worstStop.dailySolarYieldWh;
  const shortfall = Math.max(0, dailyLoadWh - currentYield);

  // 1. Add portable panel
  if (shortfall > 0) {
    const panelWattsNeeded = Math.ceil(shortfall / (currentPsh * sysEff));
    const commonSizes = [100, 150, 200];
    const bestSize = commonSizes.find((s) => s >= panelWattsNeeded) ?? 200;
    const newYield = (totalPanelWatts + bestSize) * currentPsh * sysEff;
    const newCoverage = Math.round((newYield / dailyLoadWh) * 100);
    const impact = Math.max(0, newCoverage - worstStop.coveragePct);

    recs.push({
      type: "add_panel",
      title: `Add a ${bestSize}W portable panel`,
      description: `Increases solar at ${worstStop.stopName} from ${worstStop.coveragePct}% to ${newCoverage}% coverage. Folds out when parked.`,
      impactPct: impact,
      costEstimate: bestSize === 100 ? 180 : bestSize === 150 ? 250 : 320,
      appliesToStopIndex: worstIdx,
    });
  }

  // 2. Add DC-DC charger (if no alternator charging)
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  const hasDcdcAtomic = !!(ai?.dcdcChargers?.length || ai?.chargeControllers?.some((c) => c.sourceAlternator === true));
  if (!system.existingComponents.dcdc && !hasDcdcAtomic && system.alternator?.hasAlternator) {
    const drivingHours = worstStop.drivingDurationMin ? worstStop.drivingDurationMin / 60 : 2;
    const potentialCharge = 40 * system.voltage * drivingHours * ALTERNATOR_EFFICIENCY; // 40A DC-DC
    const impact = batteryUsableWh > 0 ? Math.round((potentialCharge / batteryUsableWh) * 100) : 0;

    recs.push({
      type: "add_dcdc",
      title: "Add a DC-DC charger",
      description: `Captures ${Math.round(potentialCharge)}Wh from driving to ${worstStop.stopName} — charges while you drive.`,
      impactPct: impact,
      costEstimate: 220,
      appliesToStopIndex: worstIdx,
    });
  }

  // 3. Reduce nights at worst stop
  if (worstStop.nights > 1) {
    const savedLoad = dailyLoadWh;
    const impact = batteryUsableWh > 0 ? Math.round((savedLoad / batteryUsableWh) * 100) : 0;

    recs.push({
      type: "reduce_nights",
      title: `Stay 1 less night at ${worstStop.stopName}`,
      description: `Saves ${Math.round(savedLoad)}Wh of consumption. Free fix.`,
      impactPct: impact,
      costEstimate: null,
      appliesToStopIndex: worstIdx,
    });
  }

  // 4. Add charging day before worst stop
  if (worstIdx > 0) {
    const prevStop = stops[worstIdx - 1];
    if (prevStop.avgSunHours && prevStop.avgSunHours > currentPsh) {
      const extraSolar = (prevStop.avgSunHours - currentPsh) * totalPanelWatts * sysEff;
      const impact = batteryUsableWh > 0 ? Math.round((extraSolar / batteryUsableWh) * 100) : 0;

      recs.push({
        type: "add_charging_day",
        title: `Add a charging day at ${prevStop.stopName}`,
        description: `${prevStop.stopName} has ${prevStop.avgSunHours}h sun vs ${currentPsh}h at ${worstStop.stopName}. Extra day there charges you up.`,
        impactPct: impact,
        costEstimate: null,
        appliesToStopIndex: worstIdx - 1,
      });
    }
  }

  // 5. Upgrade battery (if autonomy is the issue)
  const minSocAcrossTrip = Math.min(...stops.map((s) => s.minSocPct));
  if (minSocAcrossTrip < 30) {
    // Read battery info from atomicInventory first, fall back to existingComponents
    let currentAh = 100;
    let batteryChem = "lifepo4";
    if (ai?.batteries?.length) {
      currentAh = ai.batteries.reduce((s, b) => s + b.nominalAh * (b.parallelCount ?? 1), 0);
      batteryChem = (ai.batteries[0]?.chemistry ?? "lifepo4").toLowerCase();
    } else if (system.existingComponents.battery) {
      currentAh = system.existingComponents.battery.ah * system.existingComponents.battery.qty;
      batteryChem = (system.existingComponents.battery.chemistry ?? "lifepo4").toLowerCase();
    }
    const dodPct = CHEMISTRY_DOD[batteryChem as keyof typeof CHEMISTRY_DOD]?.dodPct ?? 95;
    const newAh = currentAh + 100;
    const newUsableWh = newAh * system.voltage * (dodPct / 100);
    const extraWh = newUsableWh - batteryUsableWh;
    const impact = batteryUsableWh > 0 ? Math.round((extraWh / batteryUsableWh) * 100) : 0;

    recs.push({
      type: "add_battery",
      title: `Upgrade to ${newAh}Ah battery`,
      description: `Adds ${Math.round(extraWh)}Wh of usable capacity — extends autonomy across the whole trip.`,
      impactPct: impact,
      costEstimate: null, // no hardcoded prices — actual cost depends on market
      appliesToStopIndex: null,
    });
  }

  // Sort by impact/cost ratio (best bang for buck first)
  return recs
    .sort((a, b) => {
      const aValue = a.costEstimate ? a.impactPct / a.costEstimate : a.impactPct * 100;
      const bValue = b.costEstimate ? b.impactPct / b.costEstimate : b.impactPct * 100;
      return bValue - aValue;
    })
    .slice(0, 4);
}

export { getStatusColor, getStatusLabel, haversineKm, getBatteryUsableWh, getTotalPanelWatts, getDailyLoadWh };