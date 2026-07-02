/**
 * solarEngine.ts — Unified Solar Physics & Load Engine
 *
 * SINGLE SOURCE OF TRUTH for all solar generation, load consumption,
 * and autonomy calculations across the entire platform.
 *
 * Replaces:
 *   derating.ts        — computeDeratingFactors, computeArrayDerating
 *   solarDerating.ts   — getRealWorldDerating, computeSeasonAutonomy
 *   solarPhysics.ts    — calculateInstantYield, calculateDailyYield, computeNetBatteryEnergy
 *   solarRuntime.ts    — calculateSimplifiedDailyYield, getEffectiveSystemEfficiency
 *   powerModel.ts      — computeUnifiedPowerModel
 *   loadProfile.ts     — getRigLoadProfile (calculation engine)
 *
 * BUG FIXES embedded in this engine:
 *   1. Inverter efficiency NEVER applied to solar generation path (was -5% on all solar)
 *   2. Inverter idle counted ONCE from canonical source (was counted 3 different ways)
 *   3. Standby power from AC appliances activated (was completely ignored)
 *   4. Inverter efficiency curve replaces flat 92% (low-load efficiency is 82-85%)
 *   5. Single mount heat rise map (was 4 different maps across engines)
 *   6. Tech-specific temperature coefficients always used (was sometimes hardcoded 0.38)
 *   7. MPPT self-consumption tracked (~2-5W per controller)
 *   8. BMS parasitic draw tracked (~0.5-2W per battery)
 *   9. Azimuth loss now uses mount type instead of system type (portable/tilt panels
 *      correctly lose production when aimed away from the sun)
 */

// ═══════════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export type Season = "spring" | "summer" | "autumn" | "winter";

export type PanelTechnology = "perc" | "topcon" | "hjt" | "poly" | "thin-film" | "flexible" | "n-type";

export type BatteryChemistry = "lifepo4" | "agm" | "gel" | "lithium-ion" | "lead-acid";

export type SoilingProfile = "clean" | "average" | "dusty-red" | "coastal";

export type PanelAge = "new" | "seasoned" | "aged" | "very_old";

export type ShadeRisk = "none" | "light" | "moderate" | "heavy";

export interface SolarArraySnapshot {
  id: string;
  wattsPerPanel: number;
  qty: number;
  panelTechnology: PanelTechnology;
  mountType: string;
  tiltAngle: number | null;
  azimuth: number | null;
  shadeRisk: ShadeRisk | null;
  soilingLevel: SoilingProfile | null;
  panelAge: PanelAge | null;
  bypassDiodes: number;
  isActive: boolean;
  /** Portable panels only — whether the panel is currently deployed */
  deployed?: boolean;
}

export interface ChargeControllerSnapshot {
  id: string;
  maxChargeA: number;
  trackingEfficiency: number;
  mpptStartupV: number;
  maxPvVoltageV: number | null;
  selfConsumptionW: number;
  isActive: boolean;
}

export interface BatterySnapshot {
  id: string;
  nominalAh: number;
  nominalVoltage: number;
  chemistry: BatteryChemistry;
  parallelCount: number;
  bmsConsumptionW: number;
  maxChargeA: number | null;
  hasSelfHeating: boolean;
  isActive: boolean;
}

export interface InverterSnapshot {
  id: string;
  continuousW: number;
  idleDrawW: number;
  peakEfficiency: number;
  hasCharger: boolean;
  isActive: boolean;
}

export interface AcLoadSnapshot {
  id: string;
  name: string;
  watts: number;
  hoursPerDay: number;
  qty: number;
  standbyWatts: number;
  dutyCycle: number | null;
  enabled: boolean;
}

export interface DcLoadSnapshot {
  id: string;
  name: string;
  watts: number;
  hoursPerDay: number;
  qty: number;
  dutyCycle: number | null;
  enabled: boolean;
}

export interface LoadScheduleOverride {
  season: Season;
  loadId: string;
  hoursPerDay: number;
}

export interface RigSnapshot {
  systemId: string;
  systemType: string;
  voltage: number;
  latitude: number | null;
  longitude: number | null;
  elevationM: number | null;
  realTempMeanC: number | null;
  realColdTempC: number | null;
  selectedSeasons: Season[];
  autonomyDays: number | null;
  solarArrays: SolarArraySnapshot[];
  chargeControllers: ChargeControllerSnapshot[];
  batteries: BatterySnapshot[];
  inverters: InverterSnapshot[];
  acLoads: AcLoadSnapshot[];
  dcLoads: DcLoadSnapshot[];
  loadScheduleOverrides: LoadScheduleOverride[];
  inverterOnHoursPerDay: number;
  pshBySeason: Record<Season, number>;
}

export interface HourlySlot {
  hour: number;
  solarW: number;
  loadW: number;
  netW: number;
}

export interface DailyResult {
  solarWh: number;
  loadWh: number;
  netWh: number;
  coveragePercent: number;
}

export interface SeasonalResult {
  season: Season;
  solarWh: number;
  loadWh: number;
  netWh: number;
  coveragePercent: number;
  autonomyDays: number | null;
  psh: number;
  panelRetentionPct: number;
}

export interface SolarEngineResult {
  generation: {
    hourly: HourlySlot[];
    daily: DailyResult;
    seasonal: Record<Season, SeasonalResult>;
    totalPanelW: number;
    systemEfficiency: number;
    panelRetentionPct: number;
  };
  consumption: {
    hourly: HourlySlot[];
    daily: DailyResult;
    dcDemandWh: number;
    acActiveDemandWh: number;
    acStandbyWh: number;
    inverterIdleWh: number;
    inverterEfficiencyUsed: number;
    mpptSelfConsumptionWh: number;
    bmsParasiticWh: number;
    totalBatteryDrawWh: number;
  };
  autonomy: {
    worstSeason: Season;
    worstCoveragePercent: number;
    worstAutonomyDays: number | null;
    batteryUsableWh: number;
    batteryTotalWh: number;
    batteryChemistry: BatteryChemistry;
    requiresHeater: boolean;
  };
  breakdown: DeratingBreakdown;
}

export interface DeratingBreakdown {
  panelTech: PanelTechnology;
  tempCoeff: number;
  ambientC: number;
  panelTempC: number;
  heatRise: number;
  mountGapMm: number;
  mountLabel: string;
  tiltLoss: number;
  azimuthLoss: number;
  shadeLoss: number;
  soilingLoss: number;
  ageLoss: number;
  fixedFloor: number;
  inverterLoss: number;
  mpptLoss: number;
  cableLoss: number;
  batteryChargeLoss: number;
  panelTotalLossPct: number;
  panelRetainedPct: number;
  systemTotalLossPct: number;
  systemRetainedPct: number;
}

export interface SimplifiedYieldInput {
  totalPanelW: number;
  psh: number;
  panelTech?: PanelTechnology | null;
  ambientTempC?: number;
  cloudCoverPct?: number;
  mountType?: string;
  systemType?: string;
  mpptEfficiency?: number;
  wiringEfficiency?: number;
}

export interface SimplifiedYieldResult {
  yieldWh: number;
  systemEfficiency: number;
  psh: number;
  totalPanelW: number;
  cloudFactor: number;
  tempDerateFactor: number;
  notes: string[];
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════════

export const FIXED_FLOOR_BUFFER_PERCENT = 2;
const EARTH_AXIAL_TILT = 23.5;

export const PANEL_TEMP_COEFFICIENTS: Record<PanelTechnology, number> = {
  perc: 0.38,
  topcon: 0.31,
  hjt: 0.26,
  poly: 0.47,
  "thin-film": 0.32,
  flexible: 0.45,
  "n-type": 0.29,
};

export const CHEMISTRY_DOD: Record<BatteryChemistry, { dodPct: number; label: string }> = {
  lifepo4: { dodPct: 95, label: "LiFePO4 (95% usable)" },
  "lithium-ion": { dodPct: 90, label: "Li-ion NMC (90% usable)" },
  agm: { dodPct: 50, label: "AGM (50% usable)" },
  gel: { dodPct: 50, label: "Gel (50% usable)" },
  "lead-acid": { dodPct: 30, label: "Flooded lead-acid (30% usable)" },
};

const CHARGE_EFFICIENCY: Record<string, number> = {
  lifepo4: 0.99,
  "lithium-ion": 0.97,
  lithium: 0.99,
  agm: 0.85,
  gel: 0.88,
  "lead-acid": 0.80,
  flooded: 0.80,
};

const SOILING_LOSS_MAP: Record<SoilingProfile, number> = {
  clean: 2,
  average: 6,
  "dusty-red": 12,
  coastal: 9,
};

const AGE_LOSS_MAP: Record<PanelAge, number> = {
  new: 0,
  seasoned: 3,
  aged: 8,
  very_old: 15,
};

// ── Mount types that are physically flat and direction-independent ────────────
// These are bonded or flush-mounted to a surface where the panel cannot be aimed.
// For these mount types, azimuth has no effect regardless of tilt angle.
const FLAT_MOUNT_TYPES = new Set([
  "flush-bonded",
  "flush-roof",
  "flush-minimal-gap",
  "flexible",
  "windscreen",
  "blanket-ground",
  "blanket-propped",
]);

// ── Unified mount heat rise map (single source, replaces 4 different versions) ──
const MOUNT_CONFIGS: Record<string, { gapMm: number; label: string }> = {
  "flush-bonded": { gapMm: 0, label: "Bonded flush mount (no air gap)" },
  "flush-roof": { gapMm: 0, label: "Flush roof mount (no air gap)" },
  "flush-minimal-gap": { gapMm: 15, label: "Flush with small gap" },
  "flexible": { gapMm: 0, label: "Flexible panels (bonded, no gap)" },
  "bracket": { gapMm: 30, label: "Bracket mount (~30mm gap)" },
  "standoff-brackets": { gapMm: 30, label: "Standoff brackets (~30mm gap)" },
  "deck-fixed": { gapMm: 30, label: "Deck-fixed mount (~30mm gap)" },
  "bimini": { gapMm: 50, label: "Bimini/arch mount (~50mm gap)" },
  "stern-arch": { gapMm: 50, label: "Stern arch mount (~50mm gap)" },
  "tilt-rack": { gapMm: 75, label: "Tilt rack (~75mm gap)" },
  "roof-fixed": { gapMm: 75, label: "Fixed roof mount (~75mm gap)" },
  "elevated": { gapMm: 100, label: "Elevated mount (~100mm gap)" },
  "elevated-bimini": { gapMm: 100, label: "Elevated / bimini mount" },
  "portable": { gapMm: 150, label: "Portable / freestanding" },
  "awning-portable": { gapMm: 150, label: "Awning-mounted portable" },
  "portable-ground": { gapMm: 150, label: "Rigid portable / ground deploy" },
  "blanket-ground": { gapMm: 5, label: "Solar blanket — flat on ground (minimal airflow)" },
  "blanket-propped": { gapMm: 3, label: "Solar blanket — propped against windscreen (very hot!)" },
  "ground-fixed": { gapMm: 200, label: "Ground mount (excellent airflow)" },
  "ground-tracking": { gapMm: 200, label: "Ground tracking mount" },
  "wall-mounted": { gapMm: 60, label: "Wall-mounted" },
  "windscreen": { gapMm: 5, label: "Windscreen mounted (hot!)" },
};

const MOBILE_RIG_TYPES = new Set(["van", "ute", "marine", "rv", "caravan", "motorhome", "camper_trailer", "slide_on"]);

// ── Inverter efficiency curve (load% → efficiency) ────────────────────────────
const INVERTER_EFFICIENCY_CURVE: Array<{ loadPct: number; efficiency: number }> = [
  { loadPct: 3, efficiency: 0.82 },
  { loadPct: 10, efficiency: 0.85 },
  { loadPct: 25, efficiency: 0.90 },
  { loadPct: 33, efficiency: 0.92 },
  { loadPct: 50, efficiency: 0.93 },
  { loadPct: 75, efficiency: 0.91 },
  { loadPct: 100, efficiency: 0.90 },
];

// ═══════════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════════

function estimateAmbientTemp(
  latitude: number | null,
  season: Season,
  realTempMeanC: number | null,
): number {
  if (realTempMeanC != null && realTempMeanC > -50 && realTempMeanC < 60) {
    if (season === "summer") return realTempMeanC + 8;
    if (season === "winter") return realTempMeanC - 12;
    if (season === "autumn") return realTempMeanC - 4;
    if (season === "spring") return realTempMeanC + 2;
    return realTempMeanC;
  }
  const absLat = latitude != null ? Math.abs(latitude) : 35;
  if (absLat < 15) return season === "summer" ? 32 : season === "winter" ? 28 : 30;
  if (absLat < 30) return season === "summer" ? 30 : season === "winter" ? 15 : season === "autumn" ? 22 : season === "spring" ? 25 : 22;
  if (absLat < 45) return season === "summer" ? 28 : season === "winter" ? 8 : season === "autumn" ? 16 : season === "spring" ? 20 : 18;
  if (absLat < 55) return season === "summer" ? 22 : season === "winter" ? 2 : season === "autumn" ? 12 : season === "spring" ? 14 : 12;
  if (absLat < 65) return season === "summer" ? 18 : season === "winter" ? -12 : season === "autumn" ? 5 : season === "spring" ? 10 : 3;
  return season === "summer" ? 12 : season === "winter" ? -25 : season === "autumn" ? -5 : season === "spring" ? -3 : -8;
}

function seasonalIrradianceFraction(psh: number, latitude: number | null): number {
  const summerRef = latitudeBasedSummerPsh(latitude);
  return Math.min(1.0, Math.max(0.2, psh / summerRef));
}

function latitudeBasedSummerPsh(latitude: number | null): number {
  const absLat = latitude != null ? Math.abs(latitude) : 35;
  if (absLat < 15) return 5.5;
  if (absLat < 30) return 6.0;
  if (absLat < 45) return 6.5;
  if (absLat < 55) return 7.0;
  if (absLat < 65) return 8.0;
  return 10.0;
}

function seasonalHeatRise(gapMm: number, irradianceFraction: number): number {
  let baseRise: number;
  if (gapMm <= 0) baseRise = 45;
  else if (gapMm >= 200) baseRise = 8;
  else baseRise = Math.round(45 - (gapMm / 200) * (45 - 8));
  return Math.round(baseRise * Math.max(0.3, irradianceFraction));
}

function getMountInfo(mountType: string | null | undefined, systemType: string, irradFraction: number): { gapMm: number; heatRise: number; label: string } {
  const defaultMounts: Record<string, string> = { van: "bracket", rv: "flush-roof", cabin: "roof-fixed", marine: "bimini", shed: "bracket", ute: "bracket", caravan: "bracket", motorhome: "flush-roof", camper_trailer: "bracket", slide_on: "bracket" };
  const key = mountType ?? defaultMounts[systemType] ?? "bracket";
  const info = MOUNT_CONFIGS[key] ?? MOUNT_CONFIGS["bracket"];
  return { gapMm: info.gapMm, heatRise: seasonalHeatRise(info.gapMm, irradFraction), label: info.label };
}

export function getInverterEfficiency(loadPercent: number): number {
  const curve = INVERTER_EFFICIENCY_CURVE;
  if (loadPercent <= curve[0].loadPct) return curve[0].efficiency;
  if (loadPercent >= curve[curve.length - 1].loadPct) return curve[curve.length - 1].efficiency;

  for (let i = 0; i < curve.length - 1; i++) {
    const lo = curve[i];
    const hi = curve[i + 1];
    if (loadPercent >= lo.loadPct && loadPercent <= hi.loadPct) {
      const t = (loadPercent - lo.loadPct) / (hi.loadPct - lo.loadPct);
      return lo.efficiency + t * (hi.efficiency - lo.efficiency);
    }
  }
  return 0.90;
}

export function getChargeEfficiency(chemistry: string): number {
  return CHARGE_EFFICIENCY[chemistry.toLowerCase()] ?? 0.85;
}

// ═══════════════════════════════════════════════════════════════════════════════
// GENERATION PATH — DC only, NO inverter
// ═══════════════════════════════════════════════════════════════════════════════

function computeArrayGeneration(
  arr: SolarArraySnapshot,
  context: {
    ambientC: number;
    psh: number;
    latitude: number | null;
    systemType: string;
    season: Season;
  },
): {
  totalW: number;
  panelTempC: number;
  tempLoss: number;
  tiltLoss: number;
  azimuthLoss: number;
  shadeLoss: number;
  soilingLoss: number;
  ageLoss: number;
  panelTotalLossPct: number;
  panelRetainedPct: number;
  panelOutputKwh: number;
  mountGapMm: number;
  mountLabel: string;
  heatRise: number;
} {
  const totalW = arr.wattsPerPanel * arr.qty;
  const techCoeff = PANEL_TEMP_COEFFICIENTS[arr.panelTechnology];

  const irradFraction = seasonalIrradianceFraction(context.psh, context.latitude);
  const mountInfo = getMountInfo(arr.mountType, context.systemType, irradFraction);
  const panelTempC = context.ambientC + mountInfo.heatRise;

  // Temp loss (can be negative = gain when panels are cold)
  const tempLoss = parseFloat(((panelTempC - 25) * techCoeff).toFixed(1));

  // Tilt loss
  const absLat = context.latitude != null ? Math.abs(context.latitude) : 35;
  let optimalTilt: number;
  if (context.season === "winter") optimalTilt = Math.min(70, absLat + EARTH_AXIAL_TILT);
  else if (context.season === "summer") optimalTilt = Math.max(5, absLat - EARTH_AXIAL_TILT);
  else optimalTilt = absLat;

  const effectiveTilt = arr.tiltAngle ?? 0;
  const tiltDeviation = Math.abs(effectiveTilt - optimalTilt);
  const tiltLoss = Math.min(40, Math.round((1 - Math.cos((tiltDeviation * Math.PI) / 180)) * 100 * 0.85));

  // Azimuth loss — CONTINUOUS COSINE CURVE (not coarse buckets):
  // Only skip azimuth when:
  //   1. Panel is flat (tilt <= 5°) — flat panels don't care about direction
  //   2. Mount type is physically flat (flush-bonded, flush-roof, flexible, windscreen)
  //      — these are bonded to a surface and cannot be aimed
  // For all other mount types (portable, tilt-rack, bracket, ground, etc.)
  // azimuth matters when the panel is tilted.
  // Uses a continuous cosine-based curve: loss ramps smoothly from 0% at 0°
  // deviation to ~30% at 90° (capped). Every degree change produces a different
  // result — no more identical values for 65° vs 90°.
  const isFlatMount = FLAT_MOUNT_TYPES.has(arr.mountType ?? "");
  let azimuthLoss = 0;
  if (effectiveTilt <= 5 || isFlatMount) {
    azimuthLoss = 0;
  } else if (arr.azimuth == null) {
    azimuthLoss = 5;
  } else {
    const isSouthern = context.latitude != null && context.latitude < 0;
    const optimal = isSouthern ? 0 : 180;
    const rawDev = Math.abs(arr.azimuth - optimal);
    const deviation = Math.min(rawDev, 360 - rawDev);
    azimuthLoss = Math.min(30, Math.round((1 - Math.cos((deviation * Math.PI) / 180)) * 100 * 0.45));
  }

  // Shade loss with bypass diode model
  const shadeMap: Record<string, number> = { none: 0, light: 2, moderate: 8, heavy: 15 };
  const shadeBase = shadeMap[arr.shadeRisk ?? "light"] ?? 5;
  const bypassMultiplier = Math.max(0.08, Math.min(1.0, 3 / Math.max(1, arr.bypassDiodes)));
  const shadeLoss = Math.round(shadeBase * bypassMultiplier);

  // Soiling — normalise to valid SoilingProfile key
  const SOILING_NORM: Record<string, SoilingProfile> = {
    none: "clean", low: "clean", clean: "clean",
    light: "average", medium: "average", moderate: "average",
    high: "dusty-red", heavy: "dusty-red", "dusty-red": "dusty-red",
    coastal: "coastal", average: "average",
  };
  const normSoiling: SoilingProfile = SOILING_NORM[((arr.soilingLevel as string) ?? "average").toLowerCase()] ?? "average";
  const soilingLoss = SOILING_LOSS_MAP[normSoiling];

  // Age
  const ageLoss = AGE_LOSS_MAP[arr.panelAge ?? "new"];

  // Panel-level retention (multiplicative, no cap)
  const panelRetention =
    (1 - tiltLoss / 100) *
    (1 - azimuthLoss / 100) *
    (1 - shadeLoss / 100) *
    (1 - Math.max(0, tempLoss) / 100) *
    (1 - soilingLoss / 100) *
    (1 - ageLoss / 100) *
    (1 - FIXED_FLOOR_BUFFER_PERCENT / 100);

  const panelTotalLossPct = Math.round((1 - panelRetention) * 100);
  const panelRetainedPct = Math.max(0, panelRetention);
  const panelOutputKwh = (totalW * context.psh * panelRetainedPct) / 1000;

  return {
    totalW,
    panelTempC,
    tempLoss,
    tiltLoss,
    azimuthLoss,
    shadeLoss,
    soilingLoss,
    ageLoss,
    panelTotalLossPct,
    panelRetainedPct,
    panelOutputKwh,
    mountGapMm: mountInfo.gapMm,
    mountLabel: mountInfo.label,
    heatRise: mountInfo.heatRise,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// CONSUMPTION PATH — all DC draw from battery
// ═══════════════════════════════════════════════════════════════════════════════

interface ConsumptionResult {
  dcDemandWh: number;
  acActiveDemandWh: number;
  acStandbyWh: number;
  inverterIdleWh: number;
  inverterEfficiencyUsed: number;
  mpptSelfConsumptionWh: number;
  bmsParasiticWh: number;
  totalBatteryDrawWh: number;
  hourlyLoadW: number[];
  peakLoadW: number;
  avgInverterLoadPct: number;
}

function computeConsumption(
  snapshot: RigSnapshot,
  season: Season,
): ConsumptionResult {
  const overrides = new Map<string, number>();
  for (const o of snapshot.loadScheduleOverrides) {
    if (o.season === season) overrides.set(o.loadId, o.hoursPerDay);
  }

  // ── DC loads ──
  let dcDemandWh = 0;
  for (const load of snapshot.dcLoads) {
    if (!load.enabled) continue;
    const hours = overrides.get(load.id) ?? load.hoursPerDay;
    const effectiveW = load.dutyCycle != null ? load.watts * load.dutyCycle : load.watts;
    dcDemandWh += effectiveW * hours * load.qty;
  }

  // ── AC active loads (with inverter efficiency curve) ──
  let acActiveDemandWh = 0;
  let acActiveDcDrawWh = 0;
  let totalAcWatts = 0;
  let acLoadCount = 0;
  for (const load of snapshot.acLoads) {
    if (!load.enabled) continue;
    const hours = overrides.get(load.id) ?? load.hoursPerDay;
    const effectiveW = load.dutyCycle != null ? load.watts * load.dutyCycle : load.watts;
    const loadWh = effectiveW * hours * load.qty;
    acActiveDemandWh += loadWh;
    acLoadCount++;
    if (effectiveW > 0) totalAcWatts += effectiveW * load.qty;

    // Apply inverter efficiency per-load based on load curve
    const invRating = snapshot.inverters.reduce((s, i) => s + (i.isActive ? i.continuousW : 0), 0);
    const loadPct = invRating > 0 ? ((effectiveW / invRating) * 100) : 50;
    const invEff = getInverterEfficiency(loadPct);
    acActiveDcDrawWh += loadWh / invEff;
  }

  // ── AC standby power (only when inverter is ON) ──
  let acStandbyWh = 0;
  const standbySum = snapshot.acLoads.reduce((s, l) => s + (l.enabled ? l.standbyWatts * l.qty : 0), 0);
  if (standbySum > 0 && snapshot.inverterOnHoursPerDay > 0) {
    const lowLoadEff = getInverterEfficiency(3); // standby is very low load
    acStandbyWh = (standbySum / lowLoadEff) * snapshot.inverterOnHoursPerDay;
  }

  // ── Inverter idle (counted ONCE from canonical source) ──
  let inverterIdleWh = 0;
  let inverterEfficiencyUsed = 0.92;
  if (snapshot.inverters.length > 0) {
    const activeInverters = snapshot.inverters.filter((i) => i.isActive);
    inverterEfficiencyUsed = activeInverters.length > 0
      ? activeInverters.reduce((s, i) => s + i.peakEfficiency, 0) / activeInverters.length
      : 0.92;
    for (const inv of activeInverters) {
      inverterIdleWh += inv.idleDrawW * snapshot.inverterOnHoursPerDay;
    }
  }

  const avgInverterLoadPct = snapshot.inverters.reduce((s, i) => s + i.continuousW, 0) > 0
    ? (totalAcWatts / snapshot.inverters.reduce((s, i) => s + i.continuousW, 0)) * 100
    : 0;

  // ── MPPT self-consumption (always draws from battery) ──
  let mpptSelfConsumptionWh = 0;
  for (const ctrl of snapshot.chargeControllers) {
    if (ctrl.isActive) mpptSelfConsumptionWh += ctrl.selfConsumptionW * 24;
  }

  // ── BMS parasitic draw ──
  let bmsParasiticWh = 0;
  for (const bat of snapshot.batteries) {
    if (bat.isActive) bmsParasiticWh += bat.bmsConsumptionW * bat.parallelCount * 24;
  }

  const totalBatteryDrawWh = Math.round(dcDemandWh + acActiveDcDrawWh + acStandbyWh + inverterIdleWh + mpptSelfConsumptionWh + bmsParasiticWh);

  // ── Hourly load profile ──
  const hourlyLoadW = new Array(24).fill(0);
  const avgLoadW = totalBatteryDrawWh / 24;
  // Spread across waking hours (6am-10pm) with higher concentration at morning/evening
  for (let h = 0; h < 24; h++) {
    if (h >= 6 && h <= 21) {
      const peakFactor = h >= 7 && h <= 9 ? 1.3 : h >= 18 && h <= 20 ? 1.2 : 0.8;
      hourlyLoadW[h] = Math.round(avgLoadW * peakFactor);
    } else {
      hourlyLoadW[h] = Math.round(avgLoadW * 0.2);
    }
  }

  return {
    dcDemandWh: Math.round(dcDemandWh),
    acActiveDemandWh: Math.round(acActiveDemandWh),
    acStandbyWh: Math.round(acStandbyWh),
    inverterIdleWh: Math.round(inverterIdleWh),
    inverterEfficiencyUsed,
    mpptSelfConsumptionWh: Math.round(mpptSelfConsumptionWh),
    bmsParasiticWh: Math.round(bmsParasiticWh),
    totalBatteryDrawWh,
    hourlyLoadW,
    peakLoadW: Math.max(...hourlyLoadW),
    avgInverterLoadPct,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN ENGINE
// ═══════════════════════════════════════════════════════════════════════════════

export function computeSolarEngine(
  snapshot: RigSnapshot,
  targetSeason?: Season,
): SolarEngineResult {
  const seasons: Season[] = targetSeason
    ? [targetSeason]
    : snapshot.selectedSeasons.length > 0
      ? snapshot.selectedSeasons
      : ["summer", "autumn", "winter", "spring"];

  const activeArrays = snapshot.solarArrays.filter((a) => a.isActive);
  const totalPanelW = activeArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);

  const firstArray = activeArrays[0];
  const panelTech = firstArray?.panelTechnology ?? "perc";
  const techCoeff = PANEL_TEMP_COEFFICIENTS[panelTech];

  const seasonResults: Record<Season, SeasonalResult> = {} as Record<Season, SeasonalResult>;
  let worstSeason: Season = "winter";
  let worstCoverage = Infinity;

  for (const season of seasons) {
    const psh = (snapshot.pshBySeason[season] ?? 5.0) * polarPshAdjustment(snapshot.latitude, season);
    const ambientC = estimateAmbientTemp(snapshot.latitude, season, snapshot.realTempMeanC);

    // ── Generation ──
    let totalSolarKwh = 0;
    let weightedRetention = 0;
    let totalWForRetention = 0;
    let firstArrayGen: ReturnType<typeof computeArrayGeneration> | null = null;

    for (const arr of activeArrays) {
      const gen = computeArrayGeneration(arr, {
        ambientC,
        psh,
        latitude: snapshot.latitude,
        systemType: snapshot.systemType,
        season,
      });
      totalSolarKwh += gen.panelOutputKwh;
      weightedRetention += gen.panelRetainedPct * gen.totalW;
      totalWForRetention += gen.totalW;
      if (!firstArrayGen) firstArrayGen = gen;
    }
    if (!firstArrayGen && activeArrays.length > 0) {
      firstArrayGen = computeArrayGeneration(activeArrays[0], { ambientC, psh, latitude: snapshot.latitude, systemType: snapshot.systemType, season });
    }

    const panelRetentionPct = totalWForRetention > 0 ? weightedRetention / totalWForRetention : 0.95;

    // System efficiency: MPPT + cable + battery charge (NO inverter in solar path)
    const activeControllers = snapshot.chargeControllers.filter((c) => c.isActive);
    const avgMpptEff = activeControllers.length > 0
      ? activeControllers.reduce((s, c) => s + c.trackingEfficiency, 0) / activeControllers.length
      : 0.97;
    const cableEff = 0.99;
    const batChem = snapshot.batteries[0]?.chemistry ?? "lifepo4";
    const chargeEff = getChargeEfficiency(batChem);
    const systemEff = avgMpptEff * cableEff * chargeEff;

    const solarToBatteryWh = Math.round(totalSolarKwh * 1000 * systemEff);

    // ── Consumption ──
    const consumption = computeConsumption(snapshot, season);

    // ── Net ──
    const netWh = solarToBatteryWh - consumption.totalBatteryDrawWh;
    const coveragePercent = consumption.totalBatteryDrawWh > 0
      ? Math.round((solarToBatteryWh / consumption.totalBatteryDrawWh) * 100)
      : 100;

    // ── Autonomy ──
    const batteryTotalWh = snapshot.batteries.reduce((s, b) =>
      s + b.nominalAh * b.nominalVoltage * b.parallelCount, 0);
    const dodPct = CHEMISTRY_DOD[batChem as BatteryChemistry]?.dodPct ?? 95;
    const usableWh = Math.round(batteryTotalWh * dodPct / 100);

    // Cold battery derating
    let coldFactor = 1.0;
    if (snapshot.realColdTempC != null && snapshot.realColdTempC < 15) {
      if (snapshot.realColdTempC < 0) coldFactor = 0.55;
      else if (snapshot.realColdTempC < 5) coldFactor = 0.75;
      else if (snapshot.realColdTempC < 10) coldFactor = 0.85;
      else coldFactor = 0.92;
    }
    const usableWhWithCold = Math.round(usableWh * coldFactor);

    let autonomyDays: number | null = null;
    if (consumption.totalBatteryDrawWh > 0) {
      const drainPerDay = Math.max(0, consumption.totalBatteryDrawWh - Math.min(solarToBatteryWh, consumption.totalBatteryDrawWh));
      autonomyDays = drainPerDay > 0 ? parseFloat((usableWhWithCold / drainPerDay).toFixed(1)) : null;
    }

    seasonResults[season] = {
      season,
      solarWh: solarToBatteryWh,
      loadWh: consumption.totalBatteryDrawWh,
      netWh,
      coveragePercent,
      autonomyDays,
      psh,
      panelRetentionPct: Math.round(panelRetentionPct * 100),
    };

    if (coveragePercent < worstCoverage) {
      worstCoverage = coveragePercent;
      worstSeason = season;
    }
  }

  // ── Hourly profiles (use worst season or first season) ──
  const primarySeason = targetSeason ?? worstSeason;
  const primaryResult = seasonResults[primarySeason];
  const psh = snapshot.pshBySeason[primarySeason] ?? 5.0;
  const ambientC = estimateAmbientTemp(snapshot.latitude, primarySeason, snapshot.realTempMeanC);

  // Compute system efficiency for primary season (for hourly profiles)
  const activeCtrls = snapshot.chargeControllers.filter((c) => c.isActive);
  const avgMpptEff2 = activeCtrls.length > 0
    ? activeCtrls.reduce((s, c) => s + c.trackingEfficiency, 0) / activeCtrls.length
    : 0.97;
  const primaryBatChem = snapshot.batteries[0]?.chemistry ?? "lifepo4";
  const primaryChargeEff = getChargeEfficiency(primaryBatChem);
  const systemEff = avgMpptEff2 * 0.99 * primaryChargeEff;

  // Solar hourly profile
  const generationHourly: HourlySlot[] = [];
  const solarKwh = (primaryResult?.solarWh ?? 0) / 1000;
  const sunHours = Math.min(14, psh * 1.3);
  const solarPeakW = sunHours > 0 ? (totalPanelW * (activeArrays[0] ? computeArrayGeneration(activeArrays[0], { ambientC, psh, latitude: snapshot.latitude, systemType: snapshot.systemType, season: primarySeason }).panelRetainedPct : 0.95) * systemEff) : 0;

  for (let h = 0; h < 24; h++) {
    let solarW = 0;
    if (h >= 6 && h <= (6 + Math.ceil(sunHours))) {
      const progress = (h - 6) / sunHours;
      solarW = Math.round(solarPeakW * Math.sin(progress * Math.PI));
    }
    generationHourly.push({ hour: h, solarW, loadW: 0, netW: solarW });
  }

  // Consumption hourly profile
  const consumption = computeConsumption(snapshot, primarySeason);
  const consumptionHourly: HourlySlot[] = consumption.hourlyLoadW.map((loadW, h) => ({
    hour: h,
    solarW: 0,
    loadW,
    netW: -loadW,
  }));

  // ── Breakdown ──
  const firstGen = activeArrays[0]
    ? computeArrayGeneration(activeArrays[0], { ambientC, psh, latitude: snapshot.latitude, systemType: snapshot.systemType, season: primarySeason })
    : null;

  const breakdown: DeratingBreakdown = {
    panelTech,
    tempCoeff: techCoeff,
    ambientC,
    panelTempC: Math.round(ambientC + (firstGen?.heatRise ?? 25)),
    heatRise: firstGen?.heatRise ?? 25,
    mountGapMm: firstGen?.mountGapMm ?? 30,
    mountLabel: firstGen?.mountLabel ?? "Unknown",
    tiltLoss: firstGen?.tiltLoss ?? 0,
    azimuthLoss: firstGen?.azimuthLoss ?? 0,
    shadeLoss: firstGen?.shadeLoss ?? 0,
    soilingLoss: firstGen?.soilingLoss ?? 6,
    ageLoss: firstGen?.ageLoss ?? 0,
    fixedFloor: FIXED_FLOOR_BUFFER_PERCENT,
    inverterLoss: Math.round((1 - consumption.inverterEfficiencyUsed) * 100),
    mpptLoss: Math.round((1 - (snapshot.chargeControllers.filter((c) => c.isActive).reduce((s, c) => s + c.trackingEfficiency, 0) / Math.max(1, snapshot.chargeControllers.filter((c) => c.isActive).length) || 0.97)) * 100),
    cableLoss: 1,
    batteryChargeLoss: Math.round((1 - getChargeEfficiency(snapshot.batteries[0]?.chemistry ?? "lifepo4")) * 100),
    panelTotalLossPct: firstGen?.panelTotalLossPct ?? 0,
    panelRetainedPct: firstGen?.panelRetainedPct ?? 0.95,
    systemTotalLossPct: Math.round((1 - (firstGen?.panelRetainedPct ?? 0.95) * systemEff) * 100),
    systemRetainedPct: Math.round((firstGen?.panelRetainedPct ?? 0.95) * systemEff * 100) / 100,
  };

  // ── Battery autonomy ──
  const batChem = snapshot.batteries[0]?.chemistry ?? "lifepo4";
  const batteryTotalWh = snapshot.batteries.reduce((s, b) =>
    s + b.nominalAh * b.nominalVoltage * b.parallelCount, 0);
  const dodPct = CHEMISTRY_DOD[batChem as BatteryChemistry]?.dodPct ?? 95;
  const batteryUsableWh = Math.round(batteryTotalWh * dodPct / 100);
  const requiresHeater = snapshot.realColdTempC != null && snapshot.realColdTempC < 0 && !snapshot.batteries.some((b) => b.hasSelfHeating);

  return {
    generation: {
      hourly: generationHourly,
      daily: {
        solarWh: primaryResult?.solarWh ?? 0,
        loadWh: primaryResult?.loadWh ?? 0,
        netWh: primaryResult?.netWh ?? 0,
        coveragePercent: primaryResult?.coveragePercent ?? 0,
      },
      seasonal: seasonResults,
      totalPanelW,
      systemEfficiency: systemEff,
      panelRetentionPct: primaryResult?.panelRetentionPct ?? 95,
    },
    consumption: {
      hourly: consumptionHourly,
      daily: {
        solarWh: 0,
        loadWh: consumption.totalBatteryDrawWh,
        netWh: -consumption.totalBatteryDrawWh,
        coveragePercent: 0,
      },
      dcDemandWh: consumption.dcDemandWh,
      acActiveDemandWh: consumption.acActiveDemandWh,
      acStandbyWh: consumption.acStandbyWh,
      inverterIdleWh: consumption.inverterIdleWh,
      inverterEfficiencyUsed: consumption.inverterEfficiencyUsed,
      mpptSelfConsumptionWh: consumption.mpptSelfConsumptionWh,
      bmsParasiticWh: consumption.bmsParasiticWh,
      totalBatteryDrawWh: consumption.totalBatteryDrawWh,
    },
    autonomy: {
      worstSeason,
      worstCoveragePercent: seasonResults[worstSeason]?.coveragePercent ?? 0,
      worstAutonomyDays: seasonResults[worstSeason]?.autonomyDays ?? null,
      batteryUsableWh,
      batteryTotalWh,
      batteryChemistry: batChem as BatteryChemistry,
      requiresHeater,
    },
    breakdown,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// SIMPLIFIED YIELD (quick estimate — no per-hour weather needed)
// ═══════════════════════════════════════════════════════════════════════════════

export function calculateSimplifiedYield(input: SimplifiedYieldInput): SimplifiedYieldResult {
  const notes: string[] = [];
  const totalPanelW = input.totalPanelW;
  const psh = Math.max(0, input.psh);

  // Cloud factor
  const cloudFactor = Math.max(0.2, 1 - ((input.cloudCoverPct ?? 0) / 100) * 0.6);
  if ((input.cloudCoverPct ?? 0) > 0) {
    notes.push(`Cloud cover ${input.cloudCoverPct}% → ${Math.round(cloudFactor * 100)}% irradiance factor`);
  }

  // Temperature derating
  let tempDerateFactor = 1.0;
  const ambientTempC = input.ambientTempC ?? 25;
  const panelTech = input.panelTechnology ?? "perc";
  const techCoeff = PANEL_TEMP_COEFFICIENTS[panelTech];

  if (ambientTempC > 25) {
    const cellTemp = ambientTempC + 20;
    tempDerateFactor = Math.max(0.75, 1 - (techCoeff / 100) * (cellTemp - 25));
    notes.push(`Hot panels: ${cellTemp}°C → ${Math.round(tempDerateFactor * 100)}% temp derating (${panelTech} ${techCoeff}%/°C)`);
  } else if (ambientTempC < 15) {
    tempDerateFactor = Math.min(1.05, 1 + 0.002 * (25 - ambientTempC));
    notes.push(`Cool panels: ${ambientTempC}°C → ${Math.round(tempDerateFactor * 100)}% efficiency`);
  }

  // System efficiency
  const mpptEff = input.mpptEfficiency ?? 0.97;
  const wiringEff = input.wiringEfficiency ?? 0.98;
  const systemEff = mpptEff * wiringEff;
  notes.push(`System efficiency: MPPT ${Math.round(mpptEff * 100)}% × wiring ${Math.round(wiringEff * 100)}% = ${Math.round(systemEff * 100)}%`);

  const yieldWh = Math.round(totalPanelW * psh * systemEff * cloudFactor * tempDerateFactor);

  return {
    yieldWh,
    systemEfficiency: systemEff,
    psh,
    totalPanelW,
    cloudFactor,
    tempDerateFactor,
    notes,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// computeArrayDerating — Full derating analysis for a single array
// Used by SolarArrayConfigPanel, SolarRealityCard, etc.
// ═══════════════════════════════════════════════════════════════════════════════

export interface ArrayDeratingContext {
  systemType: string;
  latitude: number | null;
  avgSunHours: number | null;
  selectedSeasons?: string[];
  seasonScenario?: "year-round" | "summer" | "winter" | "autumn" | "spring";
  realTempMeanC?: number | null;
  elevationM?: number | null;
  inverterEfficiency?: number;
  cableRunMeters?: number;
  systemVoltage?: number;
  /** When true, avgSunHours is already season-specific (e.g., from ERA5 data).
   *  Skip the synthetic seasonal PSH derivation (bp*0.45 for winter, bp*1.3 for summer).
   *  Use avgSunHours directly as the PSH for all calculations. */
  pshIsSeasonal?: boolean;
}

export interface ArrayDeratingResult {
  panelTempC: number; tempLoss: number; tempCoeff: number;
  tiltLoss: number; azimuthLoss: number; shadeLoss: number;
  soilingLoss: number; ageLoss: number; fixedFloor: number;
  inverterLoss: number; mpptLoss: number; cableLoss: number; batteryChargeLoss: number;
  totalLossPct: number; retainedPct: number;
  panelTotalLossPct: number; panelRetainedPct: number;
  instantPeakW: number; realisticKwh: number; bestCaseKwh: number; worstCaseKwh: number;
  /** Raw zero-loss max: nameplate watts × PSH with NO derating — for gauge baselines */
  theoreticalMaxKwh: number;
  summerKwh: number; winterKwh: number; psh: number; summerPsh: number; winterPsh: number;
  seasonalRealisticKwh: { yearRound: number; summer: number; winter: number };
  breakdown: Array<{ label: string; val: number; color: string; note: string }>;
  notes: { ambientC: number; seasonProfile: string; optimalTilt: number; effectiveTilt: number; isMobile: boolean; panelTechLabel: string; heatRise: number; cableGauge: string | null };
}

const RIG_MOUNT_DEFAULTS: Record<string, string> = {
  van: "bracket", rv: "flush-roof", cabin: "roof-fixed", marine: "bimini",
  shed: "bracket", ute: "bracket", caravan: "bracket", motorhome: "flush-roof",
  camper_trailer: "bracket", slide_on: "bracket",
};

function internalHeatRise(gapMm: number, irradFrac: number): number {
  let base: number;
  if (gapMm <= 0) base = 45; else if (gapMm >= 200) base = 8;
  else base = Math.round(45 - (gapMm / 200) * 37);
  return Math.round(base * Math.max(0.3, irradFrac));
}

function _summerPsh(lat: number | null): number {
  const a = lat != null ? Math.abs(lat) : 35;
  if (a < 15) return 5.5; if (a < 30) return 6.0; if (a < 45) return 6.5;
  if (a < 55) return 7.0; if (a < 65) return 8.0; return 10.0;
}

export function computeArrayDerating(
  array: {
    wattsPerPanel: number; qty: number; voc: number | null; vmp: number | null;
    isc: number | null; imp: number | null; seriesCount: number; parallelCount: number;
    panelTechnology?: PanelTechnology | null; mountType?: string | null;
    tiltAngle?: number | null; azimuth?: number | null; shadeRisk?: string | null;
    soilingLevel?: string | null; panelAge?: string | null; bypassDiodes?: number;
  },
  ctx: ArrayDeratingContext,
): ArrayDeratingResult {
  const tw = array.wattsPerPanel * array.qty;
  const tech: PanelTechnology = (array.panelTechnology as PanelTechnology) ?? "perc";
  const tc = PANEL_TEMP_COEFFICIENTS[tech];
  const tl = `${tech.toUpperCase()} (${tc}%/°C)`;
  const hasW = (ctx.selectedSeasons ?? []).includes("winter");
  const hasS = (ctx.selectedSeasons ?? []).includes("summer");
  const sp = ctx.seasonScenario ?? ((hasW && !hasS) ? "winter" : (hasS && !hasW) ? "summer" : "year-round");
  const sk = (sp === "year-round" || sp === "year_round") ? "summer" : (sp as Season);
  const amb = estimateAmbientTemp(ctx.latitude, sk, ctx.realTempMeanC ?? null);
  const bp = (ctx.avgSunHours != null && isFinite(ctx.avgSunHours) && ctx.avgSunHours > 0) ? ctx.avgSunHours : 5.0;
  const sr = _summerPsh(ctx.latitude);
  const ps = ctx.pshIsSeasonal ? bp : sp === "summer" ? Math.min(sr + 0.5, bp * 1.3) : sp === "winter" ? Math.max(1.5, bp * 0.45) : (sp === "autumn" || sp === "spring") ? Math.max(2.0, bp * 0.7) : bp;
  const smp = ctx.pshIsSeasonal ? bp : Math.min(sr + 0.5, bp * 1.3);
  const wnp = ctx.pshIsSeasonal ? bp : Math.max(1.5, bp * 0.45);
  const ir = Math.min(1.0, Math.max(0.2, ps / Math.max(sr, 1)));
  const mk = array.mountType ?? RIG_MOUNT_DEFAULTS[ctx.systemType] ?? "bracket";
  const mi = MOUNT_CONFIGS[mk] ?? MOUNT_CONFIGS["bracket"];
  const hr = internalHeatRise(mi.gapMm, ir);
  const ptc = amb + hr;
  const tmp = parseFloat(((ptc - 25) * tc).toFixed(1));
  const al = ctx.latitude != null ? Math.abs(ctx.latitude) : 35;
  let ot: number;
  if (sp === "winter") ot = Math.min(70, al + EARTH_AXIAL_TILT);
  else if (sp === "summer") ot = Math.max(5, al - EARTH_AXIAL_TILT);
  else ot = al;
  const et = array.tiltAngle ?? 0;
  const td = Math.abs(et - ot);
  const tiltL = Math.min(40, Math.round((1 - Math.cos((td * Math.PI) / 180)) * 100 * 0.85));

  // Azimuth loss — CONTINUOUS COSINE CURVE (not coarse buckets):
  // Only skip azimuth when:
  //   1. Panel is flat (tilt <= 5°) — flat panels don't care about direction
  //   2. Mount type is physically flat (flush-bonded, flush-roof, flexible, windscreen)
  //      — these are bonded to a surface and cannot be aimed
  // For all other mount types (portable, tilt-rack, bracket, ground, etc.)
  // azimuth matters when the panel is tilted.
  const isFlatMount = FLAT_MOUNT_TYPES.has(mk);
  let azL = 0;
  if (et <= 5 || isFlatMount) azL = 0;
  else if (array.azimuth == null) azL = 5;
  else { const isS = ctx.latitude != null && ctx.latitude < 0; const opt = isS ? 0 : 180; const rd = Math.abs(array.azimuth - opt); const dev = Math.min(rd, 360 - rd); azL = Math.min(30, Math.round((1 - Math.cos((dev * Math.PI) / 180)) * 100 * 0.45)); }

  const sb = shadeLossUnified(array.shadeRisk).loss;
  const bd = array.bypassDiodes ?? 3;
  const sm = Math.max(0.08, Math.min(1.0, 3 / Math.max(1, bd)));
  const shL = Math.round(sb * sm);
  // Normalise soiling level: map UI values ("moderate", "medium", "heavy", etc.) to valid SoilingProfile keys
  const SOILING_NORMALISE: Record<string, SoilingProfile> = {
    none: "clean",
    low: "clean",
    clean: "clean",
    light: "average",
    medium: "average",
    moderate: "average",
    high: "dusty-red",
    heavy: "dusty-red",
    "dusty-red": "dusty-red",
    coastal: "coastal",
    average: "average",
  };
  const normSoiling: SoilingProfile = SOILING_NORMALISE[(array.soilingLevel ?? "average").toLowerCase()] ?? "average";
  const soL = SOILING_LOSS_MAP[normSoiling];
  const agKey = (array.panelAge as PanelAge) ?? "new";
  const agL = AGE_LOSS_MAP[agKey] ?? 0;
  const pr = (1 - tiltL / 100) * (1 - azL / 100) * (1 - shL / 100) * (1 - Math.max(0, tmp) / 100) * (1 - soL / 100) * (1 - agL / 100) * (1 - FIXED_FLOOR_BUFFER_PERCENT / 100);
  const ptl = Math.round((1 - pr) * 100);
  const prp = Math.max(0, pr);
  const ie = ctx.inverterEfficiency ?? 0.95;
  const ilp = Math.round((1 - ie) * 100);
  const mlp = 2; const bcl = 1; let clp = 1; let cg: string | null = null;
  if (ctx.systemVoltage && ctx.cableRunMeters) { const pa = (array.isc ?? 0) * (array.parallelCount ?? 1); if (pa > 0) { const dr = estimateWiringDrop(ctx.systemVoltage, pa, ctx.cableRunMeters); clp = dr.dropPercent; cg = dr.cableGauge; } }
  const sr2 = prp * ie * (1 - mlp / 100) * (1 - clp / 100) * (1 - bcl / 100);
  const tlp = Math.round((1 - sr2) * 100); const rp = Math.max(0, sr2);
  const ipw = Math.round(tw * prp);
  const se = ie * (1 - mlp / 100) * (1 - clp / 100) * (1 - bcl / 100);
  const pok = (tw * ps * prp) / 1000;
  const rk = pok * se; const wk = (tw * wnp * prp * se) / 1000;
  const yrr = (tw * bp * prp * se) / 1000; const smr = (tw * smp * prp * se) / 1000; const wnr = (tw * wnp * prp * se) / 1000;
  // Theoretical zero-loss max: panel nameplate × PSH, no derating at all — for gauge baselines
  const theoreticalMaxKwh = (tw * ps) / 1000;

  const glc = (v: number, tp: string) => {
    if (tp === "temp") return v > 20 ? "var(--color-danger)" : v > 10 ? "var(--color-warning)" : "var(--color-success)";
    if (tp === "tilt") return v > 15 ? "var(--color-danger)" : v > 8 ? "var(--color-warning)" : "var(--color-success)";
    if (tp === "shade") return v > 10 ? "var(--color-danger)" : v > 5 ? "var(--color-warning)" : "var(--color-success)";
    if (tp === "system") return v > 10 ? "var(--color-warning)" : "var(--color-success)";
    return "var(--color-ink-muted)";
  };
  return {
    panelTempC: ptc, tempLoss: Math.max(0, tmp), tempCoeff: tc, tiltLoss: tiltL, azimuthLoss: azL, shadeLoss: shL, soilingLoss: soL, ageLoss: agL,
    fixedFloor: FIXED_FLOOR_BUFFER_PERCENT, inverterLoss: ilp, mpptLoss: mlp, cableLoss: clp, batteryChargeLoss: bcl,
    totalLossPct: tlp, retainedPct: rp, panelTotalLossPct: ptl, panelRetainedPct: prp, instantPeakW: ipw,
    realisticKwh: rk, bestCaseKwh: pok, worstCaseKwh: wk,
    theoreticalMaxKwh,
    summerKwh: (tw * smp * prp) / 1000, winterKwh: (tw * wnp * prp) / 1000,
    psh: ps, summerPsh: smp, winterPsh: wnp,
    seasonalRealisticKwh: { yearRound: yrr, summer: smr, winter: wnr },
    breakdown: [
      { label: "Tilt deviation", val: tiltL, color: glc(tiltL, "tilt"), note: `${et}° vs optimal ${Math.round(ot)}°` },
      { label: "Azimuth", val: azL, color: glc(azL, "tilt"), note: array.azimuth != null ? `Facing ${array.azimuth}°` : isFlatMount ? "Flat mount" : "Unknown" },
      { label: "Shade", val: shL, color: glc(shL, "shade"), note: bd > 3 ? `${array.shadeRisk ?? "light"} · ${bd} diodes → ${Math.round(sm * 100)}%` : `${array.shadeRisk ?? "light"}` },
      { label: "Temperature", val: Math.max(0, Math.round(tmp)), color: glc(Math.max(0, Math.round(tmp)), "temp"), note: `${Math.round(ptc)}°C (${tl})` },
      { label: "Soiling", val: soL, color: glc(soL, "shade"), note: `${array.soilingLevel ?? "average"}` },
      { label: "Panel age", val: agL, color: glc(agL, "shade"), note: `${array.panelAge ?? "new"}` },
      { label: "Fixed uncertainty", val: FIXED_FLOOR_BUFFER_PERCENT, color: "var(--color-ink-faint)", note: "Mismatch, degradation" },
      { label: "Inverter (AC only)", val: ilp, color: glc(ilp, "system"), note: `${Math.round(ie * 100)}% — DC loads unaffected` },
      { label: "MPPT + wiring", val: mlp + clp, color: glc(mlp + clp, "system"), note: `MPPT ${mlp}% + cable ${clp}%` },
      { label: "Battery round-trip", val: bcl, color: glc(bcl, "system"), note: "LiFePO4 1%" },
    ],
    notes: { ambientC: amb, seasonProfile: sp, optimalTilt: Math.round(ot), effectiveTilt: et, isMobile: MOBILE_RIG_TYPES.has(ctx.systemType), panelTechLabel: tl, heatRise: hr, cableGauge: cg },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// RE-EXPORT LEGACY COMPATIBILITY TYPES
// ═══════════════════════════════════════════════════════════════════════════════

export type { SolarArraySnapshot as SolarArray, ChargeControllerSnapshot as ChargeController, BatterySnapshot as Battery, InverterSnapshot as Inverter, AcLoadSnapshot as AcLoad, DcLoadSnapshot as DcLoad, LoadScheduleOverride, HourlySlot, DailyResult, SeasonalResult, DeratingBreakdown as Breakdown };









// ═══════════════════════════════════════════════════════════════════════════════
// LEGACY COMPATIBILITY: getShoreVoltage
// ═══════════════════════════════════════════════════════════════════════════════

export function getShoreVoltage(country: string | null): number {
  if (!country) return 240;
  const c = country.toLowerCase().trim();
  const v120Countries = new Set([
    "united states", "usa", "us", "canada", "ca", "mexico", "mx",
    "japan", "jp", "taiwan", "tw", "costa rica", "cr", "honduras", "hn",
    "guatemala", "gt", "el salvador", "sv", "nicaragua", "ni", "panama", "pa",
  ]);
  return v120Countries.has(c) ? 120 : 240;
}

export { estimateAmbientTemp as estimateSeasonalAmbientC };

// ═══════════════════════════════════════════════════════════════════════════════
// LEGACY COMPATIBILITY: MOUNT_LABELS re-export
// ═══════════════════════════════════════════════════════════════════════════════

export const MOUNT_LABELS: Record<string, { label: string; canTilt: boolean; portableNote?: string }> = {};
for (const [key, val] of Object.entries(MOUNT_CONFIGS)) {
  MOUNT_LABELS[key] = {
    label: val.label,
    canTilt: ["tilt-rack", "portable-ground", "elevated-bimini", "wall-mounted", "portable", "ground-fixed", "ground-tracking"].includes(key),
    portableNote: key === "portable-ground" || key === "portable" ? "portable" : key === "windscreen" ? "windscreen" : undefined,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// UTILITY: Build RigSnapshot from system data (for consumers to use easily)
// ═══════════════════════════════════════════════════════════════════════════════

export function buildRigSnapshot(params: {
  systemId: string;
  systemType: string;
  voltage: number;
  latitude: number | null;
  longitude?: number | null;
  elevationM?: number | null;
  realTempMeanC?: number | null;
  realColdTempC?: number | null;
  selectedSeasons?: Season[];
  autonomyDays?: number | null;
  solarArrays?: SolarArraySnapshot[];
  chargeControllers?: ChargeControllerSnapshot[];
  batteries?: BatterySnapshot[];
  inverters?: InverterSnapshot[];
  acLoads?: AcLoadSnapshot[];
  dcLoads?: DcLoadSnapshot[];
  loadScheduleOverrides?: LoadScheduleOverride[];
  inverterOnHoursPerDay?: number;
  pshBySeason?: Partial<Record<Season, number>>;
}): RigSnapshot {
  return {
    systemId: params.systemId,
    systemType: params.systemType,
    voltage: params.voltage,
    latitude: params.latitude,
    longitude: params.longitude ?? null,
    elevationM: params.elevationM ?? null,
    realTempMeanC: params.realTempMeanC ?? null,
    realColdTempC: params.realColdTempC ?? null,
    selectedSeasons: params.selectedSeasons ?? ["summer", "winter"],
    autonomyDays: params.autonomyDays ?? null,
    solarArrays: params.solarArrays ?? [],
    chargeControllers: params.chargeControllers ?? [],
    batteries: params.batteries ?? [],
    inverters: params.inverters ?? [],
    acLoads: params.acLoads ?? [],
    dcLoads: params.dcLoads ?? [],
    loadScheduleOverrides: params.loadScheduleOverrides ?? [],
    inverterOnHoursPerDay: params.inverterOnHoursPerDay ?? 0,
    pshBySeason: {
      summer: params.pshBySeason?.summer ?? 5.5,
      autumn: params.pshBySeason?.autumn ?? 4.0,
      winter: params.pshBySeason?.winter ?? 2.5,
      spring: params.pshBySeason?.spring ?? 4.5,
    },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// LEGACY COMPATIBILITY: Additional exports from deleted engines
// ═══════════════════════════════════════════════════════════════════════════════

// From derating.ts — constants & types
export const AGE_LOSSES: Record<PanelAge, { lossPercent: number; label: string }> = {
  new: { lossPercent: 0, label: "New (<1 yr) — factory fresh" },
  seasoned: { lossPercent: 3, label: "Seasoned (1–3 yr) — early LID" },
  aged: { lossPercent: 8, label: "Aged (3–5 yr) — noticeable fade" },
  very_old: { lossPercent: 15, label: "Very old (>5 yr) — significant degradation" },
};

export const SOILING_LOSSES: Record<SoilingProfile, { lossPercent: number; label: string }> = {
  clean: { lossPercent: 2, label: "Clean / washed regularly (2%)" },
  average: { lossPercent: 6, label: "Average road dust (6%)" },
  "dusty-red": { lossPercent: 12, label: "Red dirt / heavy soiling (12%)" },
  coastal: { lossPercent: 9, label: "Coastal salt accumulation (9%)" },
};

export interface WiringDropResult {
  dropPercent: number;
  recommendation: string;
  voltageAtLoad: number;
  cableGauge: string;
}

export function estimateWiringDrop(voltage: number, totalPeakAmps: number, cableRunMeters: number = 3): WiringDropResult {
  const avgAmps = totalPeakAmps * 0.5;
  const resistancePerMeter = voltage === 12 ? 0.00108 : 0.00078;
  const totalResistance = resistancePerMeter * cableRunMeters;
  const voltageDrop = avgAmps * totalResistance;
  const dropPercent = Math.min(8, Math.round((voltageDrop / voltage) * 100 * 10) / 10);
  const voltageAtLoad = Math.round((voltage - voltageDrop) * 10) / 10;
  let cableGauge: string;
  let recommendation: string;
  if (voltage === 12) {
    if (totalPeakAmps > 150) { cableGauge = "70mm² minimum"; recommendation = "At this current on 12V, use 70mm² cable and keep battery-to-inverter runs under 0.5m."; }
    else if (totalPeakAmps > 100) { cableGauge = "50mm²"; recommendation = "50mm² cable for this load on 12V. Minimise cable run length."; }
    else { cableGauge = "35mm²"; recommendation = "35mm² is adequate. Keep terminal connections torqued correctly."; }
  } else {
    if (totalPeakAmps > 100) { cableGauge = "50mm²"; recommendation = "50mm² cable recommended at this power level on 24V."; }
    else { cableGauge = "25–35mm²"; recommendation = "25–35mm² adequate on 24V — much more practical than the 12V equivalent."; }
  }
  return { dropPercent, recommendation, voltageAtLoad, cableGauge };
}

export function shadeLossUnified(shadeRisk: string | null | undefined): { loss: number; severity: "good" | "warn" | "bad" } {
  switch (shadeRisk) {
    case "none": return { loss: 0, severity: "good" };
    case "light": return { loss: 2, severity: "good" };
    case "moderate": return { loss: 8, severity: "warn" };
    case "heavy": return { loss: 15, severity: "bad" };
    case "low": return { loss: 2, severity: "good" };
    case "medium": return { loss: 8, severity: "warn" };
    case "high": return { loss: 15, severity: "warn" };
    case "very-high": return { loss: 22, severity: "bad" };
    default: return { loss: 5, severity: "warn" };
  }
}



// From solarRuntime.ts — system-level utilities
export const SYSTEM_EFFICIENCY_DEFAULTS = {
  WITH_MPPT: 0.92,
  DUAL_PATH: 0.88,
  GENERIC: 0.80,
  CONSERVATIVE: 0.75,
} as const;





// ═══════════════════════════════════════════════════════════════════════════════
// EDGE CASES & ACCURACY BOOSTS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Charge taper factor at high SOC.
 * Above ~95% SOC, LiFePO4 batteries enter absorption/constant-voltage phase
 * and charge acceptance drops dramatically. This reduces effective solar
 * capture in the final charging stage.
 *
 * Returns a multiplier on solar Wh that can actually be absorbed.
 */
export function chargeTaperFactor(socPercent: number, chemistry: string): number {
  const c = chemistry.toLowerCase();
  if (c.includes("lifepo4") || c.includes("lithium")) {
    if (socPercent >= 99) return 0.05;  // trickle only
    if (socPercent >= 97) return 0.20;  // absorption tail
    if (socPercent >= 95) return 0.50;  // entering absorption
    if (socPercent >= 90) return 0.85;  // approaching absorption
    return 1.0;  // bulk charge — full acceptance
  }
  // Lead-acid has gentler taper
  if (socPercent >= 95) return 0.40;
  if (socPercent >= 85) return 0.70;
  return 1.0;
}

/**
 * Self-heating battery energy cost.
 * Batteries with internal heaters (e.g., LiTime self-heating, Battle Born)
 * consume ~50W to warm cells above 0°C before accepting charge.
 * In sub-zero conditions, this can run for 30-60 minutes before charging starts.
 *
 * @param ambientTempC - actual battery compartment temperature
 * @param hasSelfHeating - whether battery has self-heating capability
 * @returns Wh consumed by heater before charging can begin
 */
export function selfHeatingEnergyCost(ambientTempC: number, hasSelfHeating: boolean): number {
  if (!hasSelfHeating) return 0;
  if (ambientTempC >= 5) return 0;  // warm enough, no heating needed
  if (ambientTempC >= 0) return 15;  // brief warm-up (~15Wh)
  if (ambientTempC >= -10) return 40;  // moderate warm-up (~40Wh)
  if (ambientTempC >= -20) return 75;  // significant warm-up
  return 120;  // extreme cold — heater runs ~2.5h at 50W
}

/**
 * Polar latitude PSH adjustment.
 * Standard PSH models assume normal day/night cycles. Above ~65° latitude:
 * - Summer: 24h daylight → effective PSH is higher than standard models
 * - Winter: zero sun → PSH approaches 0
 *
 * Returns adjusted PSH multiplier.
 */
export function polarPshAdjustment(latitude: number | null, season: Season): number {
  if (latitude == null) return 1.0;
  const absLat = Math.abs(latitude);
  if (absLat < 60) return 1.0;  // below Arctic/Antarctic circle

  if (season === "summer") {
    // 24h sun above ~67° — panels produce dawn/dusk power around the clock
    if (absLat >= 70) return 1.25;  // near-continuous production
    if (absLat >= 65) return 1.15;  // extended twilight production
    return 1.05;
  }
  if (season === "winter") {
    // Zero sun above ~67° — no solar at all
    if (absLat >= 70) return 0.05;  // essentially no solar
    if (absLat >= 65) return 0.15;  // minimal twilight
    return 0.35;
  }
  // Spring/autumn: rapid transition
  if (absLat >= 70) return season === "spring" ? 0.7 : 0.6;
  if (absLat >= 65) return season === "spring" ? 0.85 : 0.75;
  return 1.0;
}

// ═══════════════════════════════════════════════════════════════════════════════
// PERFORMANCE: LRU cache for computeSolarEngine results
// ═══════════════════════════════════════════════════════════════════════════════

const ENGINE_CACHE_MAX = 100;
const engineCache = new Map<string, { result: SolarEngineResult; timestamp: number }>();

function snapshotCacheKey(snapshot: RigSnapshot, season?: Season): string {
  // Fast hash: combine systemId + season + array/load counts + voltage + psh values
  const parts = [
    snapshot.systemId,
    season ?? "all",
    snapshot.voltage,
    snapshot.solarArrays.length,
    snapshot.batteries.length,
    snapshot.acLoads.length,
    snapshot.dcLoads.length,
    snapshot.inverterOnHoursPerDay,
    snapshot.pshBySeason.summer.toFixed(2),
    snapshot.pshBySeason.winter.toFixed(2),
    snapshot.latitude?.toFixed(2) ?? "null",
    snapshot.realTempMeanC?.toFixed(1) ?? "null",
  ];
  return parts.join("|");
}

function cacheGet(key: string): SolarEngineResult | null {
  const entry = engineCache.get(key);
  if (!entry) return null;
  // Cache valid for 5 minutes (in case location/seasonal data updates)
  if (Date.now() - entry.timestamp > 300_000) {
    engineCache.delete(key);
    return null;
  }
  return entry.result;
}

function cacheSet(key: string, result: SolarEngineResult): void {
  engineCache.set(key, { result, timestamp: Date.now() });
  // LRU eviction: delete oldest when over limit
  if (engineCache.size > ENGINE_CACHE_MAX) {
    let oldestKey = "";
    let oldestTime = Infinity;
    for (const [k, v] of engineCache) {
      if (v.timestamp < oldestTime) {
        oldestTime = v.timestamp;
        oldestKey = k;
      }
    }
    if (oldestKey) engineCache.delete(oldestKey);
  }
}

/**
 * Cached version of computeSolarEngine.
 * Results are memoized for 5 minutes per snapshot+season combination.
 * LRU eviction keeps cache under 100 entries.
 */
export function computeSolarEngineCached(
  snapshot: RigSnapshot,
  targetSeason?: Season,
): SolarEngineResult {
  const key = snapshotCacheKey(snapshot, targetSeason);
  const cached = cacheGet(key);
  if (cached) return cached;

  const result = computeSolarEngine(snapshot, targetSeason);
  cacheSet(key, result);
  return result;
}

// ═══════════════════════════════════════════════════════════════════════════════
// computeMultiArrayTopology — Shared wiring topology analysis for 2+ arrays
// Used by SolarArrayWiringPanel, SolarRealityCard, SolarGapAnalysis, etc.
// Takes arrays + context, returns mismatch analysis for all 3 topologies per season
// ═══════════════════════════════════════════════════════════════════════════════

export interface TopologyArraySpec {
  stcVmp: number;
  stcImp: number;
  stcPmax: number;
  stcVoc: number;
  panelTechnology: PanelTechnology | undefined;
  mountType: string | undefined;
}

export interface TopologyOption {
  type: "parallel" | "series" | "separate";
  combinedVmp: number;
  combinedImp: number;
  combinedPower: number;
  lossPct: number;
  controllerCount: number;
  dailyWh: number;
}

export interface SeasonalTopologyResult {
  season: Season;
  parallel: TopologyOption;
  series: TopologyOption;
  separate: TopologyOption;
  bestOption: "parallel" | "series" | "separate";
  bestLossPct: number;
  ambientC: number;
  psh: number;
  /** Temperature-adjusted Vmp for array A (for display) */
  aVmp: number;
  /** Temperature-adjusted Vmp for array B (for display) */
  bVmp: number;
  /** Temperature-adjusted Imp for array A (for display) */
  aImp: number;
  /** Temperature-adjusted Imp for array B (for display) */
  bImp: number;
  /** Temperature-adjusted Pmax for array A (for display) */
  aPmax: number;
  /** Temperature-adjusted Pmax for array B (for display) */
  bPmax: number;
}

const TOPO_MOUNT_HEAT: Record<string, number> = {
  "flush-bonded": 45, "flush-minimal-gap": 35, "standoff-brackets": 25,
  "tilt-rack": 18, "portable-ground": 10, "elevated-bimini": 20,
};

function topoMountGap(mountType: string | undefined): number {
  const key = mountType ?? "standoff-brackets";
  const info = MOUNT_CONFIGS[key] ?? MOUNT_CONFIGS["standoff-brackets"];
  return info.gapMm;
}

function topoSummerPsh(lat: number | null): number {
  const a = lat != null ? Math.abs(lat) : 35;
  if (a < 15) return 5.5; if (a < 30) return 6.0; if (a < 45) return 6.5;
  if (a < 55) return 7.0; if (a < 65) return 8.0; return 10.0;
}

function topoSeasonPsh(season: Season, latitude: number | null, avgSunHours: number | null): number {
  const bp = avgSunHours != null && isFinite(avgSunHours) && avgSunHours > 0 ? avgSunHours : 5.0;
  const sr = topoSummerPsh(latitude);
  if (season === "summer") return Math.min(sr + 0.5, bp * 1.3);
  if (season === "winter") return Math.max(1.5, bp * 0.45);
  if (season === "autumn" || season === "spring") return Math.max(2.0, bp * 0.7);
  return bp;
}

function topoAdjustedVmp(stcVmp: number, tech: PanelTechnology | undefined, ambientC: number, mountType: string | undefined, psh: number, latitude: number | null): number {
  const gapMm = topoMountGap(mountType);
  const sr = topoSummerPsh(latitude);
  const irradFrac = Math.min(1.0, Math.max(0.2, psh / Math.max(sr, 1)));
  const heatRise = internalHeatRise(gapMm, irradFrac);
  const panelTemp = ambientC + heatRise;
  const coeff = PANEL_TEMP_COEFFICIENTS[tech ?? "perc"];
  return stcVmp * (1 - (coeff / 100) * (panelTemp - 25));
}

/**
 * Compute the best wiring topology for two arrays across all seasons.
 * Uses season-adjusted Vmp (temperature affects panel voltage) and season-specific PSH.
 * Returns per-season results so consumers can show seasonal variation.
 * Daily Wh is computed using the season-specific PSH so summer always shows higher
 * production than winter (more sun hours outweigh the heat-driven Vmp drop).
 *
 * @param a - First array's STC specs
 * @param b - Second array's STC specs
 * @param latitude - For ambient temperature estimation
 * @param selectedSeasons - User's travelling seasons (defaults to all 4)
 * @param avgSunHours - Base peak sun hours for the location (optional, defaults to 5.0)
 */
export function computeMultiArrayTopology(
  a: TopologyArraySpec,
  b: TopologyArraySpec,
  latitude: number | null,
  selectedSeasons: Season[] = ["summer", "autumn", "winter", "spring"],
  avgSunHours: number | null = null,
): SeasonalTopologyResult[] {
  const ALL_SEASONS: Season[] = ["summer", "autumn", "winter", "spring"];
  const results: SeasonalTopologyResult[] = [];

  for (const season of ALL_SEASONS) {
    // Estimate ambient for this season using the same model as everywhere else
    const amb = estimateAmbientTemp(latitude, season, null);

    // Season-specific PSH
    const psh = topoSeasonPsh(season, latitude, avgSunHours);

    // Temp-adjusted Vmp using season-aware heat rise (irradiance-scaled)
    // Imp changes negligibly with temperature
    const aVmp = topoAdjustedVmp(a.stcVmp, a.panelTechnology, amb, a.mountType, psh, latitude);
    const bVmp = topoAdjustedVmp(b.stcVmp, b.panelTechnology, amb, b.mountType, psh, latitude);
    const aImp = a.stcImp;
    const bImp = b.stcImp;
    const aPmax = aVmp * aImp;
    const bPmax = bVmp * bImp;
    const pSeparate = aPmax + bPmax;

    // Parallel: MPPT locks at lower Vmp
    const parVmp = Math.min(aVmp, bVmp);
    const parImp = aImp + bImp;
    const vmpDiffPct = Math.abs(aVmp - bVmp) / Math.min(aVmp, bVmp) * 100;
    let parLossPct: number;
    if (vmpDiffPct < 3) parLossPct = 0;
    else if (vmpDiffPct < 10) parLossPct = vmpDiffPct * 0.12;
    else if (vmpDiffPct < 20) parLossPct = 1.2 + (vmpDiffPct - 10) * 0.4;
    else parLossPct = 5.2 + (vmpDiffPct - 20) * 0.6;
    const parPower = pSeparate * (1 - parLossPct / 100);
    const parDailyWh = parPower * psh;

    // Series: current limited to lower Imp
    const serVmp = aVmp + bVmp;
    const serImp = Math.min(aImp, bImp);
    const serPower = serVmp * serImp;
    const serLossPct = ((pSeparate - serPower) / pSeparate) * 100;
    const serDailyWh = serPower * psh;

    // Best single-controller
    const bestSingle = parLossPct <= serLossPct ? "parallel" : "series";
    const bestLoss = Math.min(parLossPct, serLossPct);

    results.push({
      season,
      parallel: { type: "parallel", combinedVmp: parVmp, combinedImp: parImp, combinedPower: parPower, lossPct: parLossPct, controllerCount: 1, dailyWh: parDailyWh },
      series: { type: "series", combinedVmp: serVmp, combinedImp: serImp, combinedPower: serPower, lossPct: serLossPct, controllerCount: 1, dailyWh: serDailyWh },
      separate: { type: "separate", combinedVmp: 0, combinedImp: 0, combinedPower: pSeparate, lossPct: 0, controllerCount: 2, dailyWh: pSeparate * psh },
      bestOption: bestSingle as "parallel" | "series" | "separate",
      bestLossPct: bestLoss,
      ambientC: amb,
      psh,
      aVmp,
      bVmp,
      aImp,
      bImp,
      aPmax,
      bPmax,
    });
  }

  return results;
}

// Also export internalHeatRise for consumers that need season-aware heat rise
export { computeSolarEngine as computeUnifiedSolar };

export { calculateSimplifiedYield as calculateSimplifiedDailyYield };
// Replaces the old function that created fake hardware. Now uses real physics.
// ═══════════════════════════════════════════════════════════════════════════════

export interface DeratingFactor {
  id: string;
  icon: string;
  label: string;
  detail: string;
  lossPercent: number | null;
  isGain?: boolean;
  severity: "good" | "warn" | "bad";
  relevantSteps: number[];
  tip: string;
  isFixedFloor?: boolean;
}

export interface DeratingResult {
  factors: DeratingFactor[];
  totalSolarLossPercent: number;
  solarOversizeMultiplier: number;
  batteryMaxCRate: number;
  batteryChemistry: BatteryChemistry;
  batteryDodPct: number;
  solarBreakdown: {
    tiltLoss: number | null;
    shadeLoss: number | null;
    azimuthLoss: number | null;
    tempLoss: number | null;
    soilingLoss: number;
    fixedFloor: number;
    panelTech: PanelTechnology;
    tempCoeff: number;
    ambientC: number;
    panelTempC: number;
  };
  batteryCapacityFactor: number;
  coldAmbientC: number | null;
  requiresBatteryHeater: boolean;
}

interface SetupInputCompat {
  system_type: string;
  voltage: number;
  avg_sun_hours: number | null;
  selected_seasons: string[];
  autonomy_days: number | null;
  mount_type?: string | null;
  tilt_angle?: number | null;
  roof_direction?: number | null;
  shade_risk?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  real_temp_mean_c?: number | null;
  real_cold_temp_c?: number | null;
  elevation_m?: number | null;
  panel_technology?: PanelTechnology | null;
  soiling_profile?: SoilingProfile | null;
  panel_age?: PanelAge | null;
  battery_chemistry?: BatteryChemistry | null;
  has_ac_loads?: boolean;
  peak_load_amps?: number | null;
  cable_run_meters?: number | null;
}

export function computeDeratingFactors(setup: SetupInputCompat): DeratingResult {
  const voltage = setup.voltage ?? 12;
  const seasonScenario = (setup.selected_seasons ?? []).includes("winter") && !(setup.selected_seasons ?? []).includes("summer")
    ? "winter" : (setup.selected_seasons ?? []).includes("summer") ? "summer" : "year-round";

  const derating = computeArrayDerating(
    {
      wattsPerPanel: 100,
      qty: 1,
      voc: null,
      vmp: null,
      isc: null,
      imp: null,
      seriesCount: 1,
      parallelCount: 1,
      panelTechnology: setup.panel_technology ?? "perc",
      mountType: setup.mount_type ?? "bracket",
      tiltAngle: setup.tilt_angle ?? null,
      azimuth: setup.roof_direction ?? null,
      shadeRisk: setup.shade_risk ?? "light",
      soilingLevel: setup.soiling_profile ?? "average",
      panelAge: setup.panel_age ?? "new",
      bypassDiodes: 3,
    },
    {
      systemType: setup.system_type,
      latitude: setup.latitude ?? null,
      avgSunHours: setup.avg_sun_hours ?? null,
      seasonScenario,
      realTempMeanC: setup.real_temp_mean_c ?? null,
      systemVoltage: voltage,
    },
  );

  const batteryChem = setup.battery_chemistry ?? "lifepo4";
  const dodPct = CHEMISTRY_DOD[batteryChem]?.dodPct ?? 95;

  const factors: DeratingFactor[] = [
    {
      id: "panel-temp",
      icon: derating.tempLoss <= 0 ? "ri-temp-cold-line" : "ri-temp-hot-line",
      label: derating.tempLoss <= 0 ? "Panel temperature (cold gain)" : "Panel temperature",
      detail: `${derating.notes.optimalTilt}°C ambient + heat rise → panel ~${Math.round(derating.panelTempC)}°C`,
      lossPercent: Math.round(Math.max(0, derating.tempLoss)),
      isGain: derating.tempLoss <= 0,
      severity: Math.abs(derating.tempLoss) < 10 ? "good" : Math.abs(derating.tempLoss) < 20 ? "warn" : "bad",
      relevantSteps: [4],
      tip: derating.panelTempC > 45 ? "Consider raising panels for better airflow." : "Good panel temperature range.",
    },
    {
      id: "tilt",
      icon: "ri-arrow-up-line",
      label: "Panel tilt angle",
      detail: `${setup.tilt_angle ?? 0}° tilt → ~${derating.tiltLoss}% yield loss`,
      lossPercent: derating.tiltLoss,
      severity: derating.tiltLoss <= 5 ? "good" : derating.tiltLoss <= 15 ? "warn" : "bad",
      relevantSteps: [4],
      tip: derating.tiltLoss > 10 ? "Tilting brackets can recover 15-25% in winter." : "Tilt angle is close to optimal.",
    },
    {
      id: "shade",
      icon: "ri-cloud-line",
      label: "Shade risk",
      detail: `${setup.shade_risk ?? "light"} risk → ~${derating.shadeLoss}% loss`,
      lossPercent: derating.shadeLoss,
      severity: derating.shadeLoss <= 5 ? "good" : derating.shadeLoss <= 10 ? "warn" : "bad",
      relevantSteps: [4],
      tip: derating.shadeLoss > 8 ? "Use half-cut panels and per-string MPPT for better shade tolerance." : "Standard MPPT is fine.",
    },
    {
      id: "fixed-floor",
      icon: "ri-shield-check-line",
      label: "Fixed safety margin",
      detail: `${FIXED_FLOOR_BUFFER_PERCENT}% for connectors, mismatch, aging`,
      lossPercent: FIXED_FLOOR_BUFFER_PERCENT,
      severity: "good",
      relevantSteps: [4],
      isFixedFloor: true,
      tip: "Covers connector resistance, minor mismatch, degradation buffer.",
    },
  ];

  const totalRetention = derating.panelRetainedPct;
  const oversizeMultiplier = totalRetention > 0.1 ? 1 / totalRetention : 10;

  return {
    factors,
    totalSolarLossPercent: derating.panelTotalLossPct,
    solarOversizeMultiplier: Math.ceil(oversizeMultiplier * 20) / 20,
    batteryMaxCRate: 1.0,
    batteryChemistry: batteryChem,
    batteryDodPct: dodPct,
    solarBreakdown: {
      tiltLoss: derating.tiltLoss,
      shadeLoss: derating.shadeLoss,
      azimuthLoss: derating.azimuthLoss,
      tempLoss: Math.round(Math.max(0, derating.tempLoss)),
      soilingLoss: derating.soilingLoss,
      fixedFloor: FIXED_FLOOR_BUFFER_PERCENT,
      panelTech: (setup.panel_technology ?? "perc") as PanelTechnology,
      tempCoeff: derating.tempCoeff,
      ambientC: derating.notes.ambientC,
      panelTempC: Math.round(derating.panelTempC),
    },
    batteryCapacityFactor: 1.0,
    coldAmbientC: setup.real_cold_temp_c ?? null,
    requiresBatteryHeater: false,
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// MERGED FROM solarPhysics.ts — Single-source solar astronomy + physics
// ═══════════════════════════════════════════════════════════════════════════════

// ── Types ───────────────────────────────────────────────────────────────────

export interface SolarPanelProduct {
  id: string;
  brand: string;
  modelName: string;
  wattPeakWp: number;
  vocV: number | null;
  vmpV: number | null;
  iscA: number | null;
  impA: number | null;
  efficiencyPercent: number | null;
  dimensionsMm: string | null;
  panelType: string | null;
  tempCoefficient: number;
  vocTempCoefficient?: number;
}

export interface MpptProduct {
  id: string;
  brand: string;
  modelName: string;
  maxPvVoltageV: number | null;
  mpptChargeCurrentA: number | null;
  batteryVoltageRange: string | null;
  efficiencyPercent?: number | null;
}

export interface BatteryProduct {
  id: string;
  brand: string;
  modelName: string;
  capacityAh: number;
  voltage: number;
  chemistry: string;
  type: string | null;
  bmsIncluded: boolean | null;
  weightKg: number | null;
  maxChargeCurrentA: number | null;
  cycleLife: string | null;
}

export type WiringMode = "parallel" | "series" | "series_parallel";

export interface WiringConfig {
  mode: WiringMode;
  seriesPerString: number;
  stringsInParallel: number;
}

export interface InstantYieldInput {
  lat: number;
  lon: number;
  panelWatts: number;
  panelQty: number;
  wiring: WiringConfig;
  tilt: number;
  azimuth: number;
  voc: number;
  vmp: number;
  isc: number;
  tempCoeff: number;
  vocTempCoeff: number;
  mpptMaxVoltage: number;
  mpptMaxCurrent: number;
  mpptEfficiency: number;
  systemVoltage: number;
  ghi: number;
  dni: number;
  dhi: number;
  ambientTemp: number;
  windSpeed?: number;
  mountType: string;
  wiringLoss: number;
  mismatchLoss: number;
  degradationLoss: number;
  albedo: number;
}

export interface InstantYieldResult {
  sunElevation: number;
  sunAzimuth: number;
  sunUp: boolean;
  poa: number;
  cellTemp: number;
  deratingFactor: number;
  powerPerPanel: number;
  totalPower: number;
  clippedPower: number;
  isClipping: boolean;
  current: number;
  vocCold: number;
  vocSafe: boolean;
  forecastLabel: string;
  iamFactor: number;
  windCoolingFactor: number;
  mountThermalFactor: number;
  lowIrradianceFactor: number;
}

export interface HourlyYield {
  hour: number;
  poa: number;
  cellTemp: number;
  derating: number;
  panelPower: number;
  systemPower: number;
  clippedPower: number;
  isClipping: boolean;
  productionWh: number;
  productionAh: number;
  sunElevation: number;
  sunAzimuth: number;
  sunUp: boolean;
  forecastLabel: string;
  iamFactor: number;
}

export interface DailyYieldResult {
  date: string;
  totalWh: number;
  totalAh: number;
  peakW: number;
  peakHour: number;
  sunHours: number;
  avgCellTemp: number;
  hourly: HourlyYield[];
  conditionLabel: string;
  conditionColor: string;
  cloudCoverMean: number;
}

export interface NetBatteryEnergyInput {
  productionWh: number;
  batteryChemistry: string;
  inverterEfficiency: number | null;
  acLoadWh: number;
  dcLoadWh: number;
  batteryTempC: number | null;
  batteryCapacityAh: number;
  systemVoltage: number;
  hasSelfHeating: boolean;
}

export interface NetBatteryEnergyResult {
  chargeEfficiency: number;
  effectiveSolarWh: number;
  inverterEfficiency: number | null;
  actualBatteryLoadWh: number;
  maxChargeRateW: number | null;
  coldLimitedSolarWh: number | null;
  heaterConsumptionWh: number;
  netToBatteryWh: number;
  notes: string[];
}

export interface ConsumptionTranslation {
  label: string;
  icon: string;
  value: string;
  detail: string;
}

// ── Constants ───────────────────────────────────────────────────────────────

export const NOCT = 45;
export const STANDARD_TEST_TEMP = 25;
export const TEMP_COEFF_DEFAULT = -0.004;
export const VOC_TEMP_COEFF_DEFAULT = -0.003;
export const MPPT_EFFICIENCY_DEFAULT = 0.97;

// Mount-type thermal factors (multiplier on standard temperature rise)
const MOUNT_THERMAL_FACTOR: Record<string, number> = {
  roof_fixed: 1.35,
  roof_tilting: 1.15,
  portable: 1.0,
  flexible: 1.5,
  ground_deploy: 0.85,
};

// Surface albedo values
const ALBEDO_VALUES: Record<string, number> = {
  grass: 0.20,
  sand: 0.35,
  snow: 0.80,
  concrete: 0.30,
  water: 0.10,
  red_dirt: 0.25,
  asphalt: 0.12,
  vegetation: 0.18,
};

export function getAlbedo(surfaceType: string): number {
  return ALBEDO_VALUES[surfaceType] ?? 0.20;
}

export function getMountThermalFactor(mountType: string): number {
  return MOUNT_THERMAL_FACTOR[mountType] ?? 1.0;
}

// ── Wiring helpers ──────────────────────────────────────────────────────────

export function getStringVoc(panelVoc: number, wiring: WiringConfig): number {
  return panelVoc * wiring.seriesPerString;
}
export function getStringVmp(panelVmp: number, wiring: WiringConfig): number {
  return panelVmp * wiring.seriesPerString;
}
export function getStringIsc(panelIsc: number, wiring: WiringConfig): number {
  return panelIsc * wiring.stringsInParallel;
}
export function getStringImp(panelImp: number, wiring: WiringConfig): number {
  return panelImp * wiring.stringsInParallel;
}
export function getTotalWatts(panelWatts: number, qty: number): number {
  return panelWatts * qty;
}

export function buildWiringConfig(mode: WiringMode, qty: number): WiringConfig {
  if (mode === "series") return { mode, seriesPerString: qty, stringsInParallel: 1 };
  if (mode === "parallel") return { mode, seriesPerString: 1, stringsInParallel: qty };
  const series = Math.min(2, Math.max(1, qty));
  const strings = Math.ceil(qty / series);
  return { mode, seriesPerString: series, stringsInParallel: strings };
}

export function describeWiring(wiring: WiringConfig, qty: number): string {
  if (wiring.mode === "series") return `${wiring.seriesPerString}S (all in series)`;
  if (wiring.mode === "parallel") return `${wiring.stringsInParallel}P (all parallel)`;
  return `${wiring.seriesPerString}S${wiring.stringsInParallel}P (${qty} panels)`;
}

// ── Astronomical helpers ──────────────────────────────────────────────────

function toRad(deg: number): number { return (deg * Math.PI) / 180; }
function toDeg(rad: number): number { return (rad * 180) / Math.PI; }

function getDayOfYear(date: Date): number {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.floor((date.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export function calcSunPosition(lat: number, lon: number, date: Date, localHour?: number): { elevation: number; azimuth: number } {
  const dayOfYear = getDayOfYear(date);
  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));
  const B = toRad((360 / 365) * (dayOfYear - 81));
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const hour = (localHour !== undefined ? localHour : date.getHours()) + date.getMinutes() / 60;
  const timezoneOffsetHours = Math.round(lon / 15);
  const solarNoonHour = 12 - (lon / 15) - eot / 60 + timezoneOffsetHours;
  const hourAngle = 15 * (hour - solarNoonHour);
  const latRad = toRad(lat), decRad = toRad(declination), haRad = toRad(hourAngle);
  const sinEl = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  const elevation = toDeg(Math.asin(Math.max(-1, Math.min(1, sinEl))));
  if (elevation <= 0) return { elevation, azimuth: lat >= 0 ? 180 : 0 };
  const cosAz = (Math.sin(decRad) - Math.sin(latRad) * Math.sin(toRad(elevation))) / (Math.cos(latRad) * Math.cos(toRad(elevation)));
  let azimuth = toDeg(Math.acos(Math.max(-1, Math.min(1, cosAz))));
  if (hourAngle > 0) azimuth = 360 - azimuth;
  return { elevation, azimuth };
}

// ── Incidence Angle Modifier (IAM) ────────────────────────────────────────

export function calcIAM(incidenceAngleDeg: number): number {
  if (incidenceAngleDeg >= 90) return 0;
  if (incidenceAngleDeg <= 0) return 1;
  const thetaRad = toRad(incidenceAngleDeg);
  const b0 = -0.05;
  const iam = 1 + b0 * (1 / Math.max(Math.cos(thetaRad), 0.01) - 1);
  return Math.max(0.65, Math.min(1, iam));
}

// ── Wind cooling factor ──────────────────────────────────────────────────

export function calcWindCoolingFactor(windSpeedKmh: number): number {
  return Math.max(0.7, 1 - 0.15 * Math.min(1, windSpeedKmh / 20));
}

// ── Low irradiance non-linearity ──────────────────────────────────────────

export function calcLowIrradianceFactor(poa: number): number {
  if (poa >= 200) return 1;
  return 1 - 0.08 * Math.max(0, 1 - poa / 200);
}

// ── POA irradiance (Hay-Davies simplified with IAM and albedo) ─────────────

export function calcPOA(
  ghi: number, dni: number, dhi: number, zenith: number,
  tilt: number, sunAzimuth: number, panelAzimuth: number, albedo: number,
): number {
  if (zenith >= 90) return 0;
  const zRad = toRad(zenith), tRad = toRad(tilt);
  const saRad = toRad(sunAzimuth), paRad = toRad(panelAzimuth);
  const cosTheta = Math.cos(zRad) * Math.cos(tRad) + Math.sin(zRad) * Math.sin(tRad) * Math.cos(saRad - paRad);
  const cosZenith = Math.max(0.087, Math.cos(zRad));
  const Rb = Math.max(0, cosTheta) / cosZenith;
  const Rd = (1 + Math.cos(tRad)) / 2;
  const Rr = (1 - Math.cos(tRad)) / 2 * albedo;
  const iam = calcIAM(Math.abs(toDeg(Math.acos(Math.max(-1, Math.min(1, cosTheta))))));
  return dni * Rb * iam + dhi * Rd + ghi * Rr;
}

// ── DNI / DHI extraction ──────────────────────────────────────────────────

export function extractDniDhi(ghi: number, dni: number, sunElevation: number): { dni: number; dhi: number } {
  if (sunElevation <= 0 || ghi <= 0) return { dni: 0, dhi: 0 };
  const sinEl = Math.sin(toRad(sunElevation));
  const horizontalDirect = dni * sinEl;
  const dhi = Math.max(0, ghi - horizontalDirect);
  return { dni, dhi };
}

// ── Forecast label generator ──────────────────────────────────────────────

function buildForecastLabel(sunUp: boolean, poa: number, cloudCover: number, cellTemp: number, isClipping: boolean): string {
  if (!sunUp || poa <= 0) return "No sun — below horizon, zero output";
  if (isClipping) {
    return poa >= 800 ? "Peak irradiance — array output exceeds MPPT capacity, clipping active"
      : "Good irradiance — array output exceeds MPPT capacity, clipping active";
  }
  let base = poa >= 800 ? "High irradiance — near peak output potential"
    : poa >= 500 ? "Moderate irradiance — solid output"
    : poa >= 250 ? "Low irradiance — reduced output"
    : poa > 0 ? "Very low irradiance — minimal output"
    : "No direct irradiance";
  const sky = cloudCover > 80 ? "heavy cloud cover" : cloudCover > 60 ? "mostly cloudy"
    : cloudCover > 40 ? "partly cloudy" : cloudCover > 15 ? "light cloud or haze" : "clear sky";
  let temp = "";
  if (poa < 250) {
    temp = cellTemp > 55 ? " — hot panels compound the weak light"
      : cellTemp > 45 ? " — warm panels add further drag" : "";
  } else if (cellTemp > 55) temp = " — hot panels, efficiency significantly reduced";
  else if (cellTemp > 45) temp = " — warm panels, some efficiency loss";
  else if (cellTemp > 30) temp = " — mild temperatures, near-optimal efficiency";
  else temp = " — cool panels, above-rated efficiency";
  return `${base} · ${sky}${temp}`;
}

// ── Instant yield calculation ───────────────────────────────────────────────

export function calculateInstantYield(input: InstantYieldInput, cloudCover = 0): InstantYieldResult {
  const now = new Date();
  const { elevation, azimuth: sunAz } = calcSunPosition(input.lat, input.lon, now);
  const zenith = 90 - elevation;
  const sunUp = elevation > 0;
  let poa = 0, cellTemp = input.ambientTemp, derating = 1, panelPower = 0, systemPower = 0, clippedPower = 0, isClipping = false, current = 0;
  let iamFactor = 1, windCoolingFactor = 1, mountThermalFactor = 1, lowIrradianceFactor = 1;

  if (sunUp && input.ghi > 0) {
    let dni: number, dhi: number;
    if (input.dni > 0 || input.dhi > 0) { dni = input.dni || 0; dhi = input.dhi || 0; }
    else { const extracted = extractDniDhi(input.ghi, input.dni, elevation); dni = extracted.dni; dhi = extracted.dhi; }
    poa = calcPOA(input.ghi, dni, dhi, zenith, input.tilt, sunAz, input.azimuth, input.albedo);

    const zRad = toRad(zenith), tRad = toRad(input.tilt), saRad = toRad(sunAz), paRad = toRad(input.azimuth);
    const cosTheta = Math.cos(zRad) * Math.cos(tRad) + Math.sin(zRad) * Math.sin(tRad) * Math.cos(saRad - paRad);
    iamFactor = calcIAM(Math.abs(toDeg(Math.acos(Math.max(-1, Math.min(1, cosTheta))))));
    mountThermalFactor = getMountThermalFactor(input.mountType);
    windCoolingFactor = calcWindCoolingFactor(input.windSpeed || 0);
    cellTemp = input.ambientTemp + (NOCT - 20) / 800 * poa * mountThermalFactor * windCoolingFactor;
    derating = 1 + input.tempCoeff * (cellTemp - STANDARD_TEST_TEMP);
    derating = Math.max(0.5, derating);
    lowIrradianceFactor = calcLowIrradianceFactor(poa);
    panelPower = input.panelWatts * (poa / 1000) * derating * lowIrradianceFactor;
    const systemEff = input.mpptEfficiency * (1 - input.wiringLoss) * (1 - input.mismatchLoss) * (1 - input.degradationLoss);
    systemPower = panelPower * input.panelQty * systemEff;
    const mpptMaxW = input.mpptMaxCurrent * input.systemVoltage;
    if (mpptMaxW > 0 && systemPower > mpptMaxW) { clippedPower = mpptMaxW; isClipping = true; }
    else { clippedPower = systemPower; }
    current = input.systemVoltage > 0 ? clippedPower / input.systemVoltage : 0;
  }

  const coldestTemp = input.ambientTemp < 0 ? input.ambientTemp : 0;
  const stringVoc = getStringVoc(input.voc, input.wiring);
  const vocCold = stringVoc * (1 + input.vocTempCoeff * (coldestTemp - 25));
  const vocSafe = vocCold < input.mpptMaxVoltage;
  const forecastLabel = buildForecastLabel(sunUp, poa, cloudCover, cellTemp, isClipping);

  return {
    sunElevation: Math.round(elevation * 10) / 10, sunAzimuth: Math.round(sunAz * 10) / 10, sunUp,
    poa: Math.round(poa * 10) / 10, cellTemp: Math.round(cellTemp * 10) / 10,
    deratingFactor: Math.round(derating * 1000) / 1000, powerPerPanel: Math.round(panelPower),
    totalPower: Math.round(systemPower), clippedPower: Math.round(clippedPower), isClipping,
    current: Math.round(current * 10) / 10, vocCold: Math.round(vocCold * 10) / 10, vocSafe,
    forecastLabel, iamFactor: Math.round(iamFactor * 1000) / 1000,
    windCoolingFactor: Math.round(windCoolingFactor * 1000) / 1000,
    mountThermalFactor: Math.round(mountThermalFactor * 1000) / 1000,
    lowIrradianceFactor: Math.round(lowIrradianceFactor * 1000) / 1000,
  };
}

// ── Daily yield from hourly forecast data ─────────────────────────────────

interface HourlyForecastLike {
  hour: number;
  shortwaveRadiation: number;
  cloudCover: number;
  direct_radiation?: number;
  diffuse_radiation?: number;
  directRadiation?: number;
  diffuseRadiation?: number;
  temperature_2m?: number | null;
}

function noonUtcDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1, 12, 0, 0));
}

export function calculateDailyYield(
  dateStr: string, hourlyData: HourlyForecastLike[], lat: number, lon: number,
  panelWatts: number, panelQty: number, wiring: WiringConfig, tilt: number, azimuth: number,
  tempCoeff: number, vocTempCoeff: number, mpptMaxCurrent: number, systemVoltage: number,
  shadeRisk: string, soilingProfile: string, mountType: string,
  wiringLoss: number, mismatchLoss: number, degradationLoss: number, albedo: number, mpptEfficiency: number,
): DailyYieldResult {
  const soilingLoss = soilingLossFromProfile(soilingProfile);
  const shadeLoss = shadeLossFromRisk(shadeRisk);
  const mpptMaxW = mpptMaxCurrent * systemVoltage;
  const mountThermalFactor = getMountThermalFactor(mountType);
  const hourly: HourlyYield[] = [];
  let dayTotalWh = 0, dayTotalAh = 0, peakW = 0, peakHour = 0, sunHours = 0, totalCellTemp = 0, cellTempCount = 0;
  const noonDate = noonUtcDate(dateStr);

  for (const h of hourlyData) {
    const { elevation, azimuth: sunAz } = calcSunPosition(lat, lon, noonDate, h.hour);
    const zenith = 90 - elevation, sunUp = elevation > 0;
    const ghi = h.shortwaveRadiation ?? 0;
    const directRad = h.direct_radiation ?? h.directRadiation ?? 0;
    const diffuseRad = h.diffuse_radiation ?? h.diffuseRadiation ?? 0;
    let dni: number, dhi: number;
    if (directRad > 0 && diffuseRad > 0) { dni = directRad; dhi = diffuseRad; }
    else if (directRad > 0) { const extracted = extractDniDhi(ghi, directRad, elevation); dni = extracted.dni; dhi = extracted.dhi; }
    else { dni = 0; dhi = ghi; }

    let poa = 0, cellTemp = 20, derating = 1, panelPower = 0, systemPower = 0, clippedPower = 0, isClipping = false, wh = 0, ah = 0, iamFactor = 1;

    if (sunUp && ghi > 0) {
      poa = calcPOA(ghi, dni, dhi, zenith, tilt, sunAz, azimuth, albedo);
      const zRad = toRad(zenith), tRad = toRad(tilt), saRad = toRad(sunAz), paRad = toRad(azimuth);
      const cosTheta = Math.cos(zRad) * Math.cos(tRad) + Math.sin(zRad) * Math.sin(tRad) * Math.cos(saRad - paRad);
      iamFactor = calcIAM(Math.abs(toDeg(Math.acos(Math.max(-1, Math.min(1, cosTheta))))));
      const windCoolingFactor = calcWindCoolingFactor(10);
      const ambient = h.temperature_2m ?? 25;
      cellTemp = ambient + (NOCT - 20) / 800 * poa * mountThermalFactor * windCoolingFactor;
      derating = 1 + tempCoeff * (cellTemp - STANDARD_TEST_TEMP);
      derating = Math.max(0.5, derating);
      const lowIrradianceFactor = calcLowIrradianceFactor(poa);
      panelPower = panelWatts * (poa / 1000) * derating * lowIrradianceFactor;
      const systemEff = mpptEfficiency * (1 - wiringLoss) * (1 - mismatchLoss) * (1 - degradationLoss) * (1 - soilingLoss) * (1 - shadeLoss);
      systemPower = panelPower * panelQty * systemEff;
      if (mpptMaxW > 0 && systemPower > mpptMaxW) { clippedPower = mpptMaxW; isClipping = true; }
      else { clippedPower = systemPower; }
      wh = clippedPower; ah = systemVoltage > 0 ? wh / systemVoltage : 0;
      if (poa > 0) sunHours += 1;
      totalCellTemp += cellTemp; cellTempCount++;
    }
    if (systemPower > peakW) { peakW = systemPower; peakHour = h.hour; }
    dayTotalWh += wh; dayTotalAh += ah;
    const fLabel = buildForecastLabel(sunUp, poa, h.cloudCover ?? 0, cellTemp, isClipping);
    hourly.push({
      hour: h.hour, poa: Math.round(poa * 10) / 10, cellTemp: Math.round(cellTemp * 10) / 10,
      derating: Math.round(derating * 1000) / 1000, panelPower: Math.round(panelPower),
      systemPower: Math.round(systemPower), clippedPower: Math.round(clippedPower), isClipping,
      productionWh: Math.round(wh), productionAh: Math.round(ah * 10) / 10,
      sunElevation: Math.round(elevation * 10) / 10, sunAzimuth: Math.round(sunAz * 10) / 10,
      sunUp, forecastLabel: fLabel, iamFactor: Math.round(iamFactor * 1000) / 1000,
    });
  }

  const avgCellTemp = cellTempCount > 0 ? totalCellTemp / cellTempCount : 20;
  const avgCloud = hourlyData.reduce((s, h) => s + (h.cloudCover ?? 50), 0) / hourlyData.length;
  let conditionLabel = "Unknown", conditionColor = "#94a3b8";
  if (avgCloud < 20) { conditionLabel = "Sunny"; conditionColor = "#22c55e"; }
  else if (avgCloud < 40) { conditionLabel = "Mostly Sunny"; conditionColor = "#84cc16"; }
  else if (avgCloud < 60) { conditionLabel = "Partly Cloudy"; conditionColor = "#eab308"; }
  else if (avgCloud < 80) { conditionLabel = "Mostly Cloudy"; conditionColor = "#f97316"; }
  else { conditionLabel = "Overcast"; conditionColor = "#ef4444"; }

  return {
    date: dateStr, totalWh: Math.round(dayTotalWh), totalAh: Math.round(dayTotalAh * 10) / 10,
    peakW: Math.round(peakW), peakHour, sunHours: Math.round(sunHours * 10) / 10,
    avgCellTemp: Math.round(avgCellTemp * 10) / 10, hourly, conditionLabel, conditionColor,
    cloudCoverMean: Math.round(avgCloud),
  };
}

function soilingLossFromProfile(profile: string): number {
  switch (profile) { case "clean": return 0.02; case "average": return 0.06; case "dusty-red": return 0.12; case "coastal": return 0.09; default: return 0.06; }
}
function shadeLossFromRisk(risk: string): number {
  switch (risk) { case "low": return 0.02; case "medium": return 0.08; case "high": return 0.15; case "very-high": return 0.22; default: return 0.05; }
}

// ── Net battery energy calculation ─────────────────────────────────────────

export function computeNetBatteryEnergy(input: NetBatteryEnergyInput): NetBatteryEnergyResult {
  const notes: string[] = [];
  const chemistry = input.batteryChemistry.toLowerCase();
  const chargeEff = getChargeEfficiency(chemistry);
  const effectiveSolarWh = input.productionWh * chargeEff;
  notes.push(`${chemistry.toUpperCase()} charge efficiency: ${Math.round(chargeEff * 100)}% → ${Math.round(effectiveSolarWh)}Wh effective`);

  let actualBatteryLoadWh = input.dcLoadWh;
  let usedInverterEff: number | null = null;
  if (input.acLoadWh > 0 && input.inverterEfficiency != null && input.inverterEfficiency > 0) {
    usedInverterEff = input.inverterEfficiency;
    actualBatteryLoadWh += input.acLoadWh / usedInverterEff;
    notes.push(`Inverter efficiency: ${Math.round(usedInverterEff * 100)}% → AC loads cost ${Math.round(input.acLoadWh / usedInverterEff)}Wh from battery`);
  } else if (input.acLoadWh > 0) {
    usedInverterEff = 0.90;
    actualBatteryLoadWh += input.acLoadWh / 0.90;
    notes.push("Inverter efficiency unknown — using conservative 90%");
  }

  let maxChargeRateW: number | null = null, coldLimitedSolarWh: number | null = null, heaterConsumptionWh = 0;
  if (input.batteryTempC !== null) {
    const temp = input.batteryTempC;
    const batteryWh = input.batteryCapacityAh * input.systemVoltage;
    let maxCRate: number;
    if (chemistry === "lifepo4" || chemistry === "lithium") {
      if (temp >= 15) maxCRate = 1.0; else if (temp >= 10) maxCRate = 0.5;
      else if (temp >= 5) maxCRate = 0.2; else if (temp >= 0) maxCRate = 0.1; else maxCRate = 0;
    } else if (chemistry === "agm" || chemistry === "gel") {
      if (temp >= 15) maxCRate = 0.3; else if (temp >= 5) maxCRate = 0.2;
      else if (temp >= 0) maxCRate = 0.1; else maxCRate = 0.05;
    } else {
      if (temp >= 15) maxCRate = 0.2; else if (temp >= 5) maxCRate = 0.15;
      else if (temp >= 0) maxCRate = 0.1; else maxCRate = 0.05;
    }
    maxChargeRateW = maxCRate * batteryWh;
    const sunHours = effectiveSolarWh / Math.max(input.productionWh, 1);
    const maxSolarWh = maxChargeRateW * sunHours * 24;
    if (effectiveSolarWh > maxSolarWh) {
      coldLimitedSolarWh = maxSolarWh;
      notes.push(`Battery cold-limited: ${temp}°C → max ${maxCRate}C charge. ${Math.round(effectiveSolarWh - maxSolarWh)}Wh wasted.`);
    } else {
      coldLimitedSolarWh = effectiveSolarWh;
      notes.push(`Battery temp ${temp}°C → max ${maxCRate}C charge. Not limiting.`);
    }
    if (input.hasSelfHeating && temp < 5) { heaterConsumptionWh = 25; notes.push(`Self-heating: ~${heaterConsumptionWh}Wh to warm battery.`); }
  }

  const finalSolarWh = coldLimitedSolarWh ?? effectiveSolarWh;
  const netToBatteryWh = finalSolarWh - actualBatteryLoadWh - heaterConsumptionWh;
  return {
    chargeEfficiency: chargeEff, effectiveSolarWh: Math.round(effectiveSolarWh),
    inverterEfficiency: usedInverterEff, actualBatteryLoadWh: Math.round(actualBatteryLoadWh),
    maxChargeRateW: maxChargeRateW ? Math.round(maxChargeRateW) : null,
    coldLimitedSolarWh: coldLimitedSolarWh ? Math.round(coldLimitedSolarWh) : null,
    heaterConsumptionWh: Math.round(heaterConsumptionWh),
    netToBatteryWh: Math.round(netToBatteryWh), notes,
  };
}

// ── Consumption translations ──────────────────────────────────────────────

export function translateYieldToConsumption(dailyWh: number): ConsumptionTranslation[] {
  if (dailyWh <= 0) return [];
  return [
    { label: "Fridge runtime", icon: "ri-fridge-line", value: `${Math.round(dailyWh / 40)}h`, detail: "60L compressor fridge @ 40W average" },
    { label: "Heater nights", icon: "ri-fire-line", value: `${Math.round((dailyWh / 240) * 10) / 10}`, detail: "Diesel heater @ 30W, 8h/night" },
    { label: "Phone charges", icon: "ri-smartphone-line", value: `${Math.round(dailyWh / 15)}`, detail: "~15Wh per full charge" },
    { label: "Laptop runtime", icon: "ri-computer-line", value: `${Math.round(dailyWh / 60)}h`, detail: "Laptop @ 60W average" },
    { label: "LED light hours", icon: "ri-lightbulb-line", value: `${Math.round(dailyWh / 10)}h`, detail: "10W LED light" },
  ];
}

export function translateYieldToBatteryCharge(
  dailyWh: number, batteryAh: number, batteryQty: number, voltage: number, chemistry: string,
): { chargePercent: number; chargeHours: number; label: string } {
  const usableDod = chemistry === "lifepo4" ? 0.9 : chemistry === "agm" || chemistry === "gel" ? 0.5 : 0.3;
  const totalAh = batteryAh * batteryQty;
  const batteryWh = totalAh * voltage * usableDod;
  const chargeEff = getChargeEfficiency(chemistry);
  const effectiveWh = dailyWh * chargeEff;
  const chargePercent = batteryWh > 0 ? Math.round((effectiveWh / batteryWh) * 100) : 0;
  const chargeHours = batteryWh > 0 ? Math.round((batteryWh / Math.max(effectiveWh, 1)) * 10) / 10 : 0;
  return {
    chargePercent: Math.min(chargePercent, 100), chargeHours,
    label: chargePercent >= 100 ? `Fully charges your ${totalAh}Ah ${chemistry.toUpperCase()} bank from 10% to 100%`
      : chargePercent >= 50 ? `Charges your ${totalAh}Ah ${chemistry.toUpperCase()} bank by ${chargePercent}%`
      : `Only ${chargePercent}% of your ${totalAh}Ah ${chemistry.toUpperCase()} bank — you'll need more solar or driving`,
  };
}