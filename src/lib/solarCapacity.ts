/**
 * solarCapacity.ts — Rig-specific solar roof/space limits & alternative charging
 *
 * Real-world reality check: not every rig can fit the solar the math says you need.
 * This module caps recommendations and suggests alternative charging sources.
 */

import type { SystemType } from "@/lib/systemData";

export function computeSolarInstallW(dailyWh: number, sunHours: number, systemEfficiency: number): number {
  if (sunHours <= 0 || systemEfficiency <= 0) return 0;
  return Math.ceil(dailyWh / (sunHours * systemEfficiency));
}

/**
 * getAcOverhead — returns the AC overhead multiplier based on inverter efficiency.
 *
 * SINGLE SOURCE OF TRUTH for AC overhead across the entire app.
 * Watt, Rig Overview, Rig Loads Tab, and the New Rig Wizard all read from here.
 *
 * Default: 1.10 (10% overhead) — used when no inverter is known (new rig wizard).
 * When an inverter is known, pass its actual efficiency (0.85–0.98) to get the
 * real overhead multiplier.
 */
export function getAcOverhead(inverterEfficiencyDecimal?: number): number {
  if (inverterEfficiencyDecimal != null) {
    // Known inverter: use its actual efficiency
    const eff = Math.max(0.85, Math.min(0.98, inverterEfficiencyDecimal));
    return 1 / eff;
  }
  // Unknown inverter (wizard, no inverter logged yet): conservative 10% overhead
  return 1.10;
}

/**
 * computeTripAwareSolarW — sizes solar based on TRIP DURATION, not just daily load.
 *
 * KEY INSIGHT: battery autonomy ≠ solar sizing requirement.
 * - Short trips (tripDays <= autonomyDays + 1):
 *     Solar only needs to cover real-time daytime loads.
 *     User arrives full, leaves at 70-80% SoC, plugs in at home. That's fine.
 *     Solar is ~60% of full-time sizing.
 * - Medium trips (within 3 days of autonomy):
 *     Solar covers most daily loads. Battery handles overnight + cloudy days.
 *     Solar is ~85% of full-time sizing.
 * - Long trips / full-time:
 *     Solar must keep net-positive on average across the trip.
 *     Equivalent to the classic formula: dailyWh / (sunHours * efficiency).
 *
 * This drops solar recommendations by 15-40% for weekenders compared to the
 * old "size solar to fully recharge from empty every day" approach.
 */
export function computeTripAwareSolarW(
  dailyWh: number,
  batteryAh: number,
  voltage: number,
  sunHours: number,
  systemEfficiency: number,
  tripDays: number,
  autonomyDays: number,
): number {
  if (sunHours <= 0 || systemEfficiency <= 0) return 0;
  if (dailyWh <= 0) return 0;

  // Full-time baseline: cover 100% of dailyWh every sunny day
  const fullTimeW = dailyWh / (sunHours * systemEfficiency);

  if (tripDays <= autonomyDays + 1) {
    // Short trip (weekend / 2-3 days): solar covers ~60% of daily loads.
    // Battery handles the rest. You arrive full, leave at ~70% SoC, plug in.
    return Math.ceil(fullTimeW * 0.60);
  }

  if (tripDays <= autonomyDays + 4) {
    // Medium trip (week / 5-7 days): solar covers ~85% of daily loads.
    // Battery covers overnight gaps + cloudy days. You might arrive home at ~50%.
    return Math.ceil(fullTimeW * 0.85);
  }

  // Long trip / full-time: must stay net-positive on average.
  // Battery autonomy covers rainy-day buffers; solar covers the daily baseline.
  return Math.ceil(fullTimeW);
}

export function computeBatteryAh(
  dailyWh: number,
  autonomyDays: number,
  voltage: number,
  effectiveDod: number,
  batteryCapacityFactor: number = 1.0,
): number {
  if (voltage <= 0 || effectiveDod <= 0) return 0;
  return Math.ceil((dailyWh * autonomyDays * batteryCapacityFactor) / (voltage * effectiveDod));
}

export interface SolarCapacityLimit {
  /** Absolute maximum practical solar for this rig type (watts) */
  maxSolarW: number;
  /** Recommended max before warning (watts) */
  recommendedMaxSolarW: number;
  /** How many panels of typical size physically fit */
  typicalPanelCount: number;
  /** Typical panel wattage for this rig type */
  typicalPanelW: number;
  /** Physical constraint description for UX */
  constraintReason: string;
  /** Is this a stationary build (no alternator)? */
  isStationary: boolean;
}

export interface AltChargingRec {
  source: string;
  icon: string;
  color: string;
  typicalWatts: number;
  description: string;
  benefit: string;
  linkTo: string;
  whenRecommended: "always" | "gap-fill" | "backup";
}

// ── Solar capacity limits by rig type ────────────────────────────────────
// These are real-world practical limits, not theoretical maximums.
// Sources: vanlife community data, manufacturer specs, installer experience.

export const SOLAR_CAPACITY_LIMITS: Record<string, SolarCapacityLimit> = {
  van: {
    maxSolarW: 600,
    recommendedMaxSolarW: 400,
    typicalPanelCount: 2,
    typicalPanelW: 200,
    constraintReason: "Most van roofs fit 2× panels. Roof racks, vents, and AC units reduce space.",
    isStationary: false,
  },
  rv: {
    maxSolarW: 1200,
    recommendedMaxSolarW: 800,
    typicalPanelCount: 4,
    typicalPanelW: 200,
    constraintReason: "Large RV roofs can fit 4× panels, but satellite domes and vents take space.",
    isStationary: false,
  },
  cabin: {
    maxSolarW: 5000,
    recommendedMaxSolarW: 3000,
    typicalPanelCount: 10,
    typicalPanelW: 300,
    constraintReason: "Cabins have ground-mount or large roof options. Space is rarely the constraint.",
    isStationary: true,
  },
  marine: {
    maxSolarW: 800,
    recommendedMaxSolarW: 500,
    typicalPanelCount: 3,
    typicalPanelW: 175,
    constraintReason: "Boat decks and arches limit panel area. Biminis and davits add partial coverage.",
    isStationary: false,
  },
  shed: {
    maxSolarW: 3000,
    recommendedMaxSolarW: 2000,
    typicalPanelCount: 8,
    typicalPanelW: 250,
    constraintReason: "Shed roofs vary. Ground-mount frames or nearby arrays are common alternatives.",
    isStationary: true,
  },
  ute: {
    maxSolarW: 300,
    recommendedMaxSolarW: 200,
    typicalPanelCount: 1,
    typicalPanelW: 200,
    constraintReason: "Canopy or roof rack fits 1× panel max. Tray space is for gear, not solar.",
    isStationary: false,
  },
  camper_trailer: {
    maxSolarW: 600,
    recommendedMaxSolarW: 400,
    typicalPanelCount: 2,
    typicalPanelW: 200,
    constraintReason: "Roof space competes with hatches, air vents, and sometimes a second bed area.",
    isStationary: false,
  },
  caravan: {
    maxSolarW: 800,
    recommendedMaxSolarW: 600,
    typicalPanelCount: 3,
    typicalPanelW: 200,
    constraintReason: "Caravan roofs fit 2-3 panels. Hatches and TV antenna reduce usable area.",
    isStationary: false,
  },
  motorhome: {
    maxSolarW: 1200,
    recommendedMaxSolarW: 800,
    typicalPanelCount: 4,
    typicalPanelW: 200,
    constraintReason: "Large motorhome roof, but AC units and vents consume significant space.",
    isStationary: false,
  },
  slide_on: {
    maxSolarW: 400,
    recommendedMaxSolarW: 300,
    typicalPanelCount: 2,
    typicalPanelW: 175,
    constraintReason: "Compact camper body. Roof hatches and small footprint limit panel area.",
    isStationary: false,
  },
  rooftop_tent: {
    maxSolarW: 200,
    recommendedMaxSolarW: 150,
    typicalPanelCount: 1,
    typicalPanelW: 150,
    constraintReason: "Roof tent base blocks most of the roof. Portable ground panel is more practical.",
    isStationary: false,
  },
  skoolie: {
    maxSolarW: 1600,
    recommendedMaxSolarW: 1200,
    typicalPanelCount: 6,
    typicalPanelW: 200,
    constraintReason: "Flat bus roof fits many panels, but emergency hatches and fans reduce area.",
    isStationary: false,
  },
  tiny_home: {
    maxSolarW: 3000,
    recommendedMaxSolarW: 2000,
    typicalPanelCount: 8,
    typicalPanelW: 250,
    constraintReason: "Roof area depends on design. Ground-mount trellises are popular additions.",
    isStationary: true,
  },
  truck_camper: {
    maxSolarW: 400,
    recommendedMaxSolarW: 300,
    typicalPanelCount: 2,
    typicalPanelW: 175,
    constraintReason: "Small roof over the cab. Vents and hatches dominate limited space.",
    isStationary: false,
  },
  houseboat: {
    maxSolarW: 1500,
    recommendedMaxSolarW: 1000,
    typicalPanelCount: 6,
    typicalPanelW: 175,
    constraintReason: "Roof and rail space available, but shading from superstructure is common.",
    isStationary: false,
  },
  narrowboat: {
    maxSolarW: 600,
    recommendedMaxSolarW: 400,
    typicalPanelCount: 3,
    typicalPanelW: 175,
    constraintReason: "Long but narrow roof. Cruise edges and tree shading are constant issues.",
    isStationary: false,
  },
};

// ── Alternative charging sources ───────────────────────────────────────────
// Ordered by how strongly we recommend them as solar gap-fillers.

export const ALT_CHARGING_SOURCES: AltChargingRec[] = [
  {
    source: "DC-DC Charger",
    icon: "ri-car-line",
    color: "#6b8e5a",
    typicalWatts: 600,
    description: "Charges your house battery from the alternator while driving. Often faster than solar on cloudy days.",
    benefit: "1-2 hours driving = full day of solar",
    linkTo: "/dcdc-sizer",
    whenRecommended: "gap-fill",
  },
  {
    source: "Portable Solar",
    icon: "ri-sun-line",
    color: "#f97316",
    typicalWatts: 200,
    description: "Ground-deploy panels you set up at camp. Angle them perfectly — 30% more output than roof-mounted.",
    benefit: "No roof space needed. Tilt for max sun.",
    linkTo: "/panel-checker",
    whenRecommended: "gap-fill",
  },
  {
    source: "Shore Power",
    icon: "ri-plug-line",
    color: "#5a7a96",
    typicalWatts: 2400,
    description: "Plug in at powered campsites. Charges your battery via a built-in charger or inverter-charger.",
    benefit: "Overnight at powered site = 100% charge",
    linkTo: "/inverter-sizer",
    whenRecommended: "backup",
  },
  {
    source: "Generator",
    icon: "ri-oil-line",
    color: "#8b6914",
    typicalWatts: 2000,
    description: "Petrol or diesel generator for cloudy-week backup. Heavy, loud, but reliable when nothing else works.",
    benefit: "Rainy week? Generator keeps you going.",
    linkTo: "/inverter-sizer",
    whenRecommended: "backup",
  },
];

// ── Get capacity for a rig type ──────────────────────────────────────────
export function getSolarCapacity(type: SystemType): SolarCapacityLimit {
  return SOLAR_CAPACITY_LIMITS[type] ?? SOLAR_CAPACITY_LIMITS.van;
}

// ── Check if recommendation exceeds capacity ─────────────────────────────
export interface CapacityCheck {
  fits: boolean;
  overByW: number;
  overByPercent: number;
  cappedSolarW: number;
  capReason: string;
  altCharging: AltChargingRec[];
}

export function checkSolarCapacity(
  type: SystemType,
  recommendedSolarW: number,
): CapacityCheck {
  const cap = getSolarCapacity(type);
  const fits = recommendedSolarW <= cap.maxSolarW;
  const overByW = Math.max(0, recommendedSolarW - cap.maxSolarW);
  const overByPercent = fits ? 0 : Math.round((overByW / cap.maxSolarW) * 100);
  const cappedSolarW = Math.min(recommendedSolarW, cap.maxSolarW);

  // Determine which alt charging to recommend
  const altCharging: AltChargingRec[] = [];

  if (!fits) {
    // Always suggest DC-DC for vehicle builds
    if (!cap.isStationary) {
      altCharging.push(ALT_CHARGING_SOURCES[0]); // DC-DC
    }

    // Always suggest portable solar if we're over capacity
    altCharging.push(ALT_CHARGING_SOURCES[1]); // Portable solar

    // For significant gaps (>50% over), suggest shore power
    if (overByPercent > 50) {
      altCharging.push(ALT_CHARGING_SOURCES[2]); // Shore power
    }

    // For massive gaps (>100% over), suggest generator
    if (overByPercent > 100) {
      altCharging.push(ALT_CHARGING_SOURCES[3]); // Generator
    }
  }

  return {
    fits,
    overByW,
    overByPercent,
    cappedSolarW,
    capReason: cap.constraintReason,
    altCharging,
  };
}

// ── Real-world panel configuration for a rig ───────────────────────────────
export interface PanelConfig {
  count: number;
  wattsEach: number;
  config: string;
  note: string;
}

export function getPanelConfigForRig(
  type: SystemType,
  targetSolarW: number,
): PanelConfig {
  const cap = getSolarCapacity(type);
  const target = Math.min(targetSolarW, cap.maxSolarW);

  // Use the rig's typical panel size
  const w = cap.typicalPanelW;
  const count = Math.max(1, Math.ceil(target / w));

  // String config suggestions
  let config = `${count}×${w}W`;
  if (count === 2) config = "2× in parallel (12V) or series (24V)";
  if (count >= 3) config = `${count}×${w}W — mixed series/parallel for ${target >= 600 ? "24V" : "12V"}`;

  const note = target < targetSolarW
    ? `Capped at ${cap.maxSolarW}W — your ${type} can't fit more on the roof`
    : `Fits comfortably within ${type} roof space`;

  return { count, wattsEach: w, config, note };
}

// ── Prefill params for tool deep-links ───────────────────────────────────
export function getPanelCheckerPrefill(
  type: SystemType,
  targetSolarW: number,
  voltage: number,
): Record<string, string> {
  const cap = getSolarCapacity(type);
  const config = getPanelConfigForRig(type, targetSolarW);
  return {
    targetW: String(Math.min(targetSolarW, cap.maxSolarW)),
    panelW: String(config.wattsEach),
    panelCount: String(config.count),
    voltage: String(voltage),
    rigType: type,
  };
}

export function getDcdcPrefill(
  batteryAh: number,
  voltage: number,
): Record<string, string> {
  return {
    batteryAh: String(batteryAh),
    voltage: String(voltage),
    intent: "house-battery-charging",
  };
}

// ── Real-world derating factors (Legacy — kept for type compatibility) ──────────────────────────
// NOTE: getDeratingForRig() used static guesses and has been superseded by computeDeratingFactors()
// from src/lib/derating.ts which uses actual user inputs (mount type, ERA5 temp, tilt, azimuth,
// shade risk, season). New code should use computeDeratingFactors() directly.
export interface DeratingFactors {
  roofMountFactor: number;
  tiltMountFactor: number;
  groundDeployFactor: number;
  latitudeFactor: number;
  temperatureFactor: number;
  dirtyPanelFactor: number;
}

export const DEFAULT_DERATING: DeratingFactors = {
  roofMountFactor: 0.75,      // Flat roof = 25% loss vs optimal tilt
  tiltMountFactor: 0.85,        // Adjustable tilt = 15% loss
  groundDeployFactor: 0.90,     // Can angle perfectly = 10% loss
  latitudeFactor: 1.0,          // Adjusted per region
  temperatureFactor: 0.95,      // Hot panels = 5% loss
  dirtyPanelFactor: 0.90,       // Dust/birds = 10% loss
};

/** @deprecated Use computeDeratingFactors() from src/lib/derating.ts instead — it uses actual user inputs */
export function getDeratingForRig(type: SystemType): DeratingFactors {
  const base = { ...DEFAULT_DERATING };

  // Stationary builds often have tilt mounts or ground deploy
  if (["cabin", "shed", "tiny_home"].includes(type)) {
    base.roofMountFactor = 0.85;
    base.groundDeployFactor = 0.95;
  }

  // Marine builds have shade and salt
  if (type === "marine" || type === "houseboat" || type === "narrowboat") {
    base.roofMountFactor = 0.70;
    base.dirtyPanelFactor = 0.85;
  }

  return base;
}

// ── Regional default solar configuration (for wizard when no location profile yet) ────────────
// Encodes typical roof tilt, azimuth, and shade risk for a rig type in a given region.
// Southern hemisphere: optimal azimuth = north-facing = 0°/360°
// Northern hemisphere: optimal azimuth = south-facing = 180°

export interface RegionalSolarDefaults {
  tilt: number;         // typical panel tilt in degrees
  azimuth: number;      // typical panel azimuth (compass degrees, 0=N, 90=E, 180=S, 270=W)
  shadeRisk: "low" | "medium" | "high";
  isNorthernHemisphere: boolean;
}

/** Returns regional default solar orientation for a rig type + region.
 *  Used by the wizard when no location profile has been set up yet.
 *  For cabins/stationary builds, assumes tilted north/south-facing (better setup).
 *  For mobile builds, assumes flat roof (van, caravan, etc). */
export function getRegionalSolarDefaults(regionId: string, type: SystemType): RegionalSolarDefaults {
  // Determine hemisphere from region prefix
  const lower = regionId.toLowerCase();
  const isSouthernHemisphere = [
    "au", "nz", "za", "za-wc", "za-kzn", "za-gp", "za-ec",
    "au-vic", "au-nsw", "au-qld", "au-wa", "au-sa", "au-nt", "au-tas", "au-act",
    "nz-ni", "nz-si",
  ].some((prefix) => lower.startsWith(prefix));

  const isNorthernHemisphere = !isSouthernHemisphere;

  // Optimal azimuth: face the equator
  // SH = face north = 0° (or 360°)
  // NH = face south = 180°
  const optimalAzimuth = isSouthernHemisphere ? 0 : 180;

  // Optimal tilt ≈ latitude in degrees
  // AU: ~25-37° → assume 30° for tilted, 5° for flat
  // NZ: ~36-46° → assume 40° for tilted, 5° for flat
  // ZA: ~25-34° → assume 30° for tilted, 5° for flat
  // UK/EU: ~50-60° → assume 55° for tilted, 5° for flat
  // US: ~30-50° → assume 40° for tilted, 5° for flat
  // CA: ~43-60° → assume 50° for tilted, 5° for flat

  const optimalTiltByRegion: Record<string, number> = {
    "au": 30, "nz": 40, "za": 30,
    "us": 40, "ca": 50,
    "uk": 55, "eu": 50,
  };
  const countryCode = lower.split("-")[0];
  const optimalTilt = optimalTiltByRegion[countryCode] ?? 35;

  // Mobile rigs (vans, caravans, trucks, etc) have flat roofs → minimal tilt, suboptimal azimuth
  const mobileTypes = new Set<SystemType>(["van", "rv", "truck", "caravan", "camper_trailer", "rooftop_tent", "skoolie", "marine"]);
  const isFlat = mobileTypes.has(type);

  return {
    tilt: isFlat ? 5 : optimalTilt,
    azimuth: isFlat ? (optimalAzimuth + 5) : optimalAzimuth, // slight variation for flat roofs parked randomly
    shadeRisk: "low", // most open-air van/cabin builds have low shade unless specified
    isNorthernHemisphere,
  };
}

// ── Hemisphere-aware azimuth loss ─────────────────────────────────────────────
/** Computes azimuth loss as a fraction (0-1, where 0 = no loss, 1 = 100% loss).
 *  Hemisphere-aware: SH optimal = north-facing (0°/360°), NH optimal = south-facing (180°).
 *  Fixed from the previous hardcoded 180° bug that penalised north-facing Australian roofs. */
export function computeAzimuthLossFraction(azimuth: number, isNorthernHemisphere: boolean): number {
  // Optimal azimuth for each hemisphere
  const optimal = isNorthernHemisphere ? 180 : 0;
  // Deviation = shortest angular distance on a circle
  let deviation = Math.abs(azimuth - optimal);
  if (deviation > 180) deviation = 360 - deviation; // wrap around 360°
  // Loss curve: approx 0% at 0°, 2% at 15°, 7% at 30°, 12% at 45°, 18% at 60°, 25% at 90°
  if (deviation <= 15) return 0.02;
  if (deviation <= 30) return 0.07;
  if (deviation <= 45) return 0.12;
  if (deviation <= 60) return 0.18;
  return 0.25;
}

// ── Tilt loss ─────────────────────────────────────────────────────────────────
/** Computes tilt loss as a fraction (0-1). Optimal tilt ≈ latitude. */
export function computeTiltLossFraction(tilt: number, optimalTilt: number): number {
  const deviation = Math.abs(tilt - optimalTilt);
  if (deviation <= 10) return 0.02;
  if (deviation <= 20) return 0.05;
  if (deviation <= 35) return 0.10;
  return 0.15;
}

// ── Shade loss ────────────────────────────────────────────────────────────────
export function computeShadeLossFraction(shadeRisk: string): number {
  switch (shadeRisk) {
    case "low":       return 0.02;
    case "medium":    return 0.08;
    case "high":      return 0.15;
    case "very-high": return 0.22;
    default:          return 0.05;
  }
}

// ── Unified real-world solar calculation ──────────────────────────────────────

export interface RealWorldSolarResult {
  /** Raw nameplate watts on the panel sticker */
  nameplateW: number;
  /** Theoretical STC watts (what sizing math says you need under ideal conditions) */
  theoreticalW: number;
  /** Real-world expected output after ALL losses */
  realWorldW: number;
  /** Install recommendation: how much panel to physically buy to cover realWorldW */
  installRecommendW: number;
  /** Individual factor breakdown */
  factors: {
    roofMount: number;    // e.g. 0.75 = 25% loss for flat roof
    temperature: number;  // e.g. 0.95 = 5% loss from heat
    dirtyPanel: number;   // e.g. 0.90 = 10% loss from dust/birds
    tilt: number;         // e.g. 0.95 = 5% loss from non-optimal tilt
    azimuth: number;      // e.g. 0.93 = 7% loss from non-optimal orientation
    shade: number;        // e.g. 0.92 = 8% loss from shade
    combined: number;     // multiplicative total
  };
  /** Human-readable % loss */
  totalLossPct: number;
  /** Whether location profile data was used (vs regional defaults) */
  usedLocationProfile: boolean;
}

export interface LocationProfileLike {
  lat?: number | null;
  tilt?: number | null;
  roofDirection?: number | null;
  shadeRisk?: string | null;
  selectedSeasons?: string[];
}

/** Unified function: calculates nameplate → real-world solar watts.
 *
 *  Now uses computeDeratingFactors() from derating.ts (Pipeline C) — the single
 *  source of truth that uses actual user inputs: mount type, ERA5 climate temps,
 *  tilt angle, azimuth, shade risk, and season profile.
 *
 *  Priority for inputs:
 *  1. If locationProfile with tilt/azimuth/shade is provided → use actual values
 *  2. Else: derive reasonable defaults from regionId + systemType
 *
 *  nameplateW: the watts actually installed (panel sticker value)
 *  theoreticalW: the watts required by load-based sizing math (STC conditions)
 *
 *  Returns both the derated output from installed panels AND how much to install
 *  to cover the theoretical requirement after all losses.
 */
export function calculateRealWorldSolarW(
  theoreticalW: number,
  nameplateW: number,
  systemType: SystemType,
  regionId: string,
  locationProfile?: LocationProfileLike | null,
): RealWorldSolarResult {
  // Resolve location-specific inputs or fall back to regional defaults
  const regionDefaults = getRegionalSolarDefaults(regionId, systemType);
  const usedLocationProfile = !!(locationProfile && (
    locationProfile.tilt != null ||
    locationProfile.roofDirection != null ||
    locationProfile.shadeRisk
  ));

  const resolvedTilt: number = usedLocationProfile && locationProfile!.tilt != null
    ? locationProfile!.tilt
    : regionDefaults.tilt;

  const resolvedAzimuth: number = usedLocationProfile && locationProfile!.roofDirection != null
    ? locationProfile!.roofDirection as number
    : regionDefaults.azimuth;

  const resolvedShade: string = (usedLocationProfile && locationProfile!.shadeRisk)
    ? locationProfile!.shadeRisk
    : regionDefaults.shadeRisk;

  const resolvedLat: number | null = (usedLocationProfile && locationProfile!.lat != null)
    ? locationProfile!.lat
    : null;

  // Map the mount type from systemType for Pipeline C
  const mountTypeMap: Record<string, string> = {
    van: "bracket",
    rv: "flush-roof",
    caravan: "flush-roof",
    cabin: "tilt-rack",
    shed: "tilt-rack",
    marine: "bimini",
    houseboat: "bimini",
    narrowboat: "bimini",
    ute: "portable",
    truck_camper: "bracket",
    camper_trailer: "flush-roof",
    motorhome: "flush-roof",
    skoolie: "flush-roof",
    rooftop_tent: "portable",
    tiny_home: "tilt-rack",
    slide_on: "bracket",
  };
  const resolvedMount = mountTypeMap[systemType] ?? "bracket";

  // Pipeline C: computeDeratingFactors with actual inputs
  // (lazy import to avoid circular deps — resolved at call time)
  // We compute the derating inline here using the same logic as derating.ts
  // to avoid a circular import (solarCapacity ← derating ← solarCapacity).
  // ── Temperature loss from mount type ──────────────────────────────
  const mountTempRise: Record<string, number> = {
    "flush-roof": 40, "bimini": 45, "flush-bonded": 50, "bracket": 30,
    "tilt-rack": 20, "elevated": 15, "portable": 10, "awning-portable": 10,
    "ground-fixed": 8, "ground-tracking": 8,
  };
  const ambientC = 35; // conservative design temp
  const heatRise = mountTempRise[resolvedMount] ?? 30;
  const panelTempC = ambientC + heatRise;
  const tempLossRaw = Math.max(0, (panelTempC - 25) * 0.004); // 0.4%/°C Pmpp temp coefficient

  // ── Tilt loss ───────────────────────────────────────────────────────
  const optimalTilt = resolvedLat != null ? Math.abs(resolvedLat) : (regionDefaults.isNorthernHemisphere ? 40 : 30);
  const tiltDev = Math.abs(resolvedTilt - optimalTilt);
  const tiltLossRaw = tiltDev <= 10 ? 0.02 : tiltDev <= 20 ? 0.05 : tiltDev <= 35 ? 0.10 : 0.15;

  // ── Azimuth loss ────────────────────────────────────────────────────
  // Mobile rigs can park facing any direction. Flat panels (tilt <= 5) have no azimuth sensitivity.
  const mobileRigs = new Set(["van", "ute", "truck_camper", "rooftop_tent", "skoolie", "marine", "houseboat", "narrowboat", "rv", "caravan", "motorhome", "camper_trailer"]);
  const azimuthLossRaw = (mobileRigs.has(systemType) || resolvedTilt <= 5) ? 0 : computeAzimuthLossFraction(resolvedAzimuth, regionDefaults.isNorthernHemisphere);

  // ── Shade loss ──────────────────────────────────────────────────────
  const shadeLossRaw = computeShadeLossFraction(resolvedShade);

  // ── Fixed floor (dust, wiring resistance, aging) ────────────────────
  const FIXED_FLOOR = 0.05;

  // ── Combined retention using additive loss model ────────────────────
  const totalLossDecimal = Math.min(
    tempLossRaw + tiltLossRaw + azimuthLossRaw + shadeLossRaw + FIXED_FLOOR,
    0.70 // cap at 70% loss maximum
  );
  const combined = 1 - totalLossDecimal;
  const totalLossPct = Math.round(totalLossDecimal * 100);

  // Derated output from installed nameplate watts
  const realWorldW = Math.round(nameplateW * combined);

  // How much to install to cover the theoretical requirement after all losses
  const installRecommendW = Math.ceil(theoreticalW / combined / 10) * 10;

  return {
    nameplateW,
    theoreticalW,
    realWorldW,
    installRecommendW,
    factors: {
      roofMount: 1 - tempLossRaw,
      temperature: 1 - tempLossRaw,
      dirtyPanel: 1 - FIXED_FLOOR,
      tilt: 1 - tiltLossRaw,
      azimuth: 1 - azimuthLossRaw,
      shade: 1 - shadeLossRaw,
      combined,
    },
    totalLossPct,
    usedLocationProfile,
  };
}