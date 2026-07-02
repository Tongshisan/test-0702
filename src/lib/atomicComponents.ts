/**
 * atomicComponents.ts
 *
 * Atomic component capture types for the rig wizard.
 *
 * Core principle: EVERY component entry represents a real physical item
 * the user owns. No "Recommended" placeholders. No calculator defaults.
 * If a user skips a category, it stays null — never silently filled.
 *
 * Charging topology is explicit: each charge controller declares what
 * sources feed into it (solar array IDs, alternator, shore power).
 */

import { type BatteryChemistry } from "@/lib/systemSchema";
import { DB_AVERAGE_INVERTER_EFFICIENCY } from "@/lib/inverterEfficiency";

// ── Panel technology ────────────────────────────────────────────────────
export type PanelTechnology = "perc" | "topcon" | "hjt" | "poly" | "thin-film" | "flexible" | "n-type";

export const PANEL_TEMP_COEFFICIENTS: Record<PanelTechnology, { pct: number; label: string }> = {
  perc:        { pct: 0.38, label: "Mono PERC (-0.38%/°C) — most common rigid panel" },
  "n-type":    { pct: 0.29, label: "N-Type Mono 16BB (-0.29%/°C) — e.g. Renogy ShadowFlux" },
  topcon:      { pct: 0.31, label: "TOPCon (-0.31%/°C) — newer, runs cooler" },
  hjt:         { pct: 0.26, label: "HJT Heterojunction (-0.26%/°C) — premium, least heat-sensitive" },
  poly:        { pct: 0.47, label: "Polycrystalline (-0.47%/°C) — older tech, runs hot" },
  "thin-film": { pct: 0.32, label: "Thin-film CdTe (-0.32%/°C)" },
  flexible:    { pct: 0.45, label: "Flexible/amorphous (-0.45%/°C) — runs hottest" },
};

// ── Shared ──────────────────────────────────────────────────────────────
export interface AtomicBase {
  id: string;
  brand: string;
  model: string;
  qty: number;
  /** Where this spec came from — locks manufacturer fields when "db" */
  source?: "db" | "manual";
  /** Original database values — for "reset to database" in config panels */
  dbSnapshot?: Record<string, unknown>;
}

// ── Battery ────────────────────────────────────────────────────────────
export interface AtomicBattery extends AtomicBase {
  category: "battery";
  nominalAh: number; // per-unit Ah
  chemistry: BatteryChemistry;
  nominalVoltage: number; // per-unit voltage
  wiring: "parallel" | "series" | "series-parallel";
  maxChargeA: number | null; // C-rate limit if known
  maxDischargeA: number | null; // max continuous discharge current per unit (A)
  seriesCount: number; // batteries in series (default 1)
  parallelCount: number; // strings in parallel (default 1)
  /** Where the battery is physically installed — drives cable derating assumptions */
  installLocation?: "free-air" | "bundled" | "conduit" | "engine-bay" | "insulation";
  /** Product SKU from the database — for display and monitoring import matching */
  sku?: string | null;
  /**
   * Depth of Discharge percentage (0–100) from the battery's actual spec sheet.
   * Read from products.dod_percent in the database.
   * When present, this value overrides the chemistry-based default.
   * LiFePO4 default: 95, AGM/Gel default: 50, Lead-acid default: 50.
   */
  dodPercent?: number | null;

  /** IDs of monitoring devices (shunts, battery monitors) linked to this battery */
  sourceMonitoringDeviceIds?: string[];

  /**
   * Monitoring connectivity from the product database.
   * Read from products.monitoring_connectivity at add time.
   * Used to show BT built-in badge on battery rows without a separate query.
   */
  monitoringConnectivity?: MonitoringConnectivity | null;

  // ── Port schema (physical terminals) ───────────────────────
  /** Physical port layout for this battery — used by wiring diagram */
  portSchema?: PortSchema;

  /**
   * BMS logic and thermal limits for this battery.
   * Used by physics engine to gate charging under temperature extremes.
   */
  bmsLogic?: {
    /** Minimum ambient temperature (°C) at which charging is allowed. Default -10°C. */
    minChargeTempC?: number | null;
    /** Maximum ambient temperature (°C) at which charging is allowed. Default 45°C. */
    maxChargeTempC?: number | null;
    /** Minimum ambient temperature (°C) at which discharge is allowed. Default -20°C. */
    minDischargeTempC?: number | null;
    /** Cell balance voltage (V). Cells balance above this voltage during charging. */
    balanceVoltageV?: number | null;
    /** Whether the battery has a self-heating element (for sub-zero charging). */
    hasSelfHeating?: boolean | null;
  } | null;
  /**
   * Monitoring device ID from the API (e.g. Renogy device ID, Victron device instance).
   * Set during monitoring import so live data can be linked directly without fuzzy matching.
   */
  monitoringDeviceId?: string | null;
}

/** Bank voltage = per-unit voltage × series count */
export function batteryBankVoltage(b: AtomicBattery): number {
  return b.nominalVoltage * (b.seriesCount ?? 1);
}

export function batteryTotalAh(b: AtomicBattery): number {
  return b.nominalAh * (b.parallelCount ?? 1);
}

export function batteryTotalWh(b: AtomicBattery): number {
  // LiFePO4 cells have a true nominal voltage of 3.2V/cell:
  // - "12V" LiFePO4 = 4S = 12.8V actual
  // - "24V" LiFePO4 = 8S = 25.6V actual
  // Marketing labels round down to 12V/24V but energy calcs must use real chemistry voltage.
  const isLifepo4 = (b.chemistry ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") === "lifepo4";
  const energyVoltagePerUnit = isLifepo4
    ? (b.nominalVoltage <= 15 ? 12.8 : 25.6)
    : b.nominalVoltage;
  // Bank energy: use chemistry-accurate voltage for energy, series for voltage scaling
  const bankEnergyVoltage = energyVoltagePerUnit * (b.seriesCount ?? 1);
  return bankEnergyVoltage * batteryTotalAh(b);
}

/** Resolve DoD fraction for a battery — uses spec sheet value if stored, falls back to chemistry default */
export function resolveBatteryDodFraction(b: AtomicBattery): number {
  // Explicit dod_percent from database takes priority over chemistry inference
  if (b.dodPercent != null && b.dodPercent > 0 && b.dodPercent <= 100) {
    return b.dodPercent / 100;
  }
  const isLifepo4 = (b.chemistry ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") === "lifepo4";
  if (isLifepo4) return 0.95;
  const chem = (b.chemistry ?? "").toLowerCase();
  if (chem === "agm" || chem === "gel" || chem === "lead-acid") return 0.50;
  return 0.90;
}

export function batteryUsableWh(b: AtomicBattery): number {
  return batteryTotalWh(b) * resolveBatteryDodFraction(b);
}

/** Per-unit usable Wh (for display showing per-unit vs total) */
export function batteryUsableWhPerUnit(b: AtomicBattery): number {
  const isLifepo4 = (b.chemistry ?? "").toLowerCase().replace(/[^a-z0-9]/g, "") === "lifepo4";
  const energyVoltagePerUnit = isLifepo4
    ? (b.nominalVoltage <= 15 ? 12.8 : 25.6)
    : b.nominalVoltage;
  return b.nominalAh * energyVoltagePerUnit * resolveBatteryDodFraction(b);
}

// ── Solar Panel / Array ────────────────────────────────────────────────
export interface AtomicSolarArray extends AtomicBase {
  category: "solar_array";
  wattsPerPanel: number;
  voc: number | null; // open-circuit voltage per panel
  isc: number | null; // short-circuit current per panel
  vmp: number | null; // voltage at max power per panel
  imp: number | null; // current at max power per panel
  mounting: "roof_fixed" | "tilt" | "portable" | "ground";
  name: string; // user label, e.g. "Roof panels", "Portable blanket"
  seriesCount: number; // panels in series
  parallelCount: number; // strings in parallel
  /** Product SKU from the database — for display and monitoring import matching */
  sku?: string | null;
  /** Mount tilt angle in degrees (0 = flat, 90 = vertical) */
  tiltAngle: number | null;
  /** Panel azimuth in degrees (0 = N, 90 = E, 180 = S, 270 = W, null = unknown) */
  azimuth: number | null;
  /** Shade susceptibility — drives series vs parallel recommendation */
  shadeRisk: "none" | "light" | "moderate" | "heavy";
  /** Which MPPT this array is linked to */
  linkedMpptId: string | null;
  /** Panel mount type — drives temperature derating estimate */
  mountType: "flush-bonded" | "flush-minimal-gap" | "standoff-brackets" | "tilt-rack" | "portable-ground" | "blanket-ground" | "blanket-propped" | "elevated-bimini" | null; // blanket-ground = solar blanket flat on ground (minimal airflow, high heat rise ~35°C)
  /** Dirt/soiling accumulation profile */
  soilingLevel?: "clean" | "average" | "dusty-red" | "coastal";
  /** Panel age / degradation profile */
  panelAge?: "new" | "seasoned" | "aged" | "very_old";
  /** Panel cell technology — drives temperature coefficient for derating */
  panelTechnology?: PanelTechnology;
  /**
   * Maximum series fuse rating from panel datasheet (A).
   * Used to validate per-string fusing. If 1.56 × Isc exceeds this value,
   * the parallel configuration cannot be safely fused — a hard error.
   * Typically 15A or 20A for residential panels.
   */
  maxSeriesFuseRating?: number | null;
  /**
   * Number of bypass diodes in the panel.
   * Standard = 3, half-cut = 6, high-shade-tolerance (e.g. ShadowFlux) = 28+.
   * More diodes = less panel area per bypass → proportionally less shade loss.
   * Defaults to 3 if not specified.
   */
  bypassDiodes?: number;
  /**
   * Whether this array is currently active and producing power.
   * false = packed away, dismounted, or otherwise not contributing.
   * Physics engine and diagram will EXCLUDE inactive arrays from calculations.
   * Defaults to true when not explicitly set.
   */
  isActive?: boolean;
  /**
   * Monitoring device ID from the API (e.g. Renogy device ID, Victron device instance).
   * Set during monitoring import so live data can be linked directly without fuzzy matching.
   */
  monitoringDeviceId?: string | null;
}

/** Map mount type to temperature derating profile */
export function mountTypeToTempRise(mountType: AtomicSolarArray["mountType"]): { riseC: number; label: string } {
  switch (mountType) {
    case "flush-bonded":     return { riseC: 50, label: "Bonded flush (no air gap)" };
    case "flush-minimal-gap": return { riseC: 40, label: "Flush mount, minimal gap" };
    case "standoff-brackets": return { riseC: 30, label: "Standoff brackets (~30mm gap)" };
    case "tilt-rack":        return { riseC: 20, label: "Tilt rack (~75mm gap)" };
    case "portable-ground":  return { riseC: 10, label: "Rigid portable / ground deploy" };
    case "blanket-ground":   return { riseC: 35, label: "Solar blanket — flat on ground" };
    case "blanket-propped":  return { riseC: 45, label: "Solar blanket — propped (hot!)" };
    case "elevated-bimini":  return { riseC: 25, label: "Elevated / bimini mount" };
    default:                  return { riseC: 35, label: "Default (moderate air gap)" };
  }
}

/** Estimate panel temperature based on mount type and ambient */
export function estimatePanelTempC(mountType: AtomicSolarArray["mountType"], ambientC: number): number {
  const { riseC } = mountTypeToTempRise(mountType);
  return ambientC + riseC;
}

/** Temperature coefficient for Vmp (typically -0.40 to -0.45 %/°C) */
export const TC_VMP_PER_C = 0.004;

/** Temperature coefficient for Voc (typically -0.28 to -0.35 %/°C) */
export const TC_VOC_PER_C = 0.003;

/** Calculate hot Vmp given panel temp above STC (25°C) */
export function hotVmpMultiplier(deltaC: number): number {
  return 1 - TC_VMP_PER_C * deltaC;
}

/** Calculate cold Voc multiplier given temp below STC (25°C) */
export function coldVocMultiplier(deltaC: number): number {
  return 1 + TC_VOC_PER_C * Math.abs(deltaC);
}

/**
 * Recommend solar panel tilt angle based on:
 * - Latitude (from location wizard)
 * - Season of primary travel (summer = shallower, winter = steeper)
 * - Mounting type (tilt mounts can adjust, fixed = latitude tilt)
 *
 * Rules of thumb:
 * - Fixed roof mount: tilt ≈ latitude
 * - Tilt mount: same latitude, but user can adjust ±15°
 * - Portable/ground: user sets manually, suggest latitude
 * - Winter only: latitude + 15°
 * - Summer only: latitude - 15°
 * - Year-round: latitude
 */
/** Earth's axial tilt in degrees — used for seasonal optimal tilt calculation */
const EARTH_AXIAL_TILT = 23.5;

export function recommendTiltAngle(
  latitude: number | null,
  mounting: AtomicSolarArray["mounting"],
  seasonProfile: "summer" | "winter" | "year_round" = "year_round",
): number | null {
  if (latitude == null) return null;
  const base = Math.abs(latitude);
  // Use Earth's actual axial tilt (23.5°), not the 15° rule-of-thumb
  if (seasonProfile === "summer") return Math.max(0, Math.round(base - EARTH_AXIAL_TILT));
  if (seasonProfile === "winter") return Math.min(90, Math.round(base + EARTH_AXIAL_TILT));
  return Math.round(base);
}

/**
 * Recommend panel azimuth (direction they face).
 * Northern hemisphere = 180° (south-facing)
 * Southern hemisphere = 0° (north-facing)
 */
export function recommendAzimuth(latitude: number | null): number | null {
  if (latitude == null) return null;
  return latitude >= 0 ? 180 : 0;
}

export function arrayTotalW(arr: AtomicSolarArray): number {
  return arr.wattsPerPanel * arr.qty;
}

// ── Charge Controller ────────────────────────────────────────────────────

/**
 * Function-based charge controller types.
 * Each type clearly states what the device DOES, not what source it connects to.
 */
export type ChargeControllerType =
  | "mppt"           // MPPT solar only
  | "mppt_dual"      // Dual MPPT (2 independent solar inputs)
  | "pwm"            // PWM solar only
  | "mppt_dcdc"      // MPPT + DC-DC (2-in-one: solar + vehicle)
  | "mppt_dcdc_ac"   // MPPT + DC-DC + AC charger (3-in-one: solar + vehicle + shore)
  | "mppt_ac"        // MPPT + AC charger (solar + shore)
  | "mppt_ac_inv"    // MPPT + AC charger + inverter (3-in-one: solar + shore + inverter)
  | "dcdc"           // DC-DC only (vehicle charging only)
  | "dcdc_ac"        // DC-DC + AC charger (vehicle + shore)
  | "ac_charger"     // AC charger only (standalone shore charger)
  | "power_hub"      // MPPT + DC-DC + AC + inverter (everything in one)
  | "other";

/**
 * Capabilities derived from controller type.
 * Used by topology builder and compatibility engine.
 */
export interface ControllerCapabilities {
  hasMppt: boolean;
  hasPwm: boolean;
  hasDcdc: boolean;
  hasAcCharger: boolean;
  hasInverter: boolean;
  hasDualMppt: boolean; // 2 independent MPPT inputs
}

export function getControllerCapabilities(type: ChargeControllerType): ControllerCapabilities {
  // Harden against null/undefined/invalid runtime values from Supabase
  if (!type || typeof type !== "string") {
    return { hasMppt: false, hasPwm: false, hasDcdc: false, hasAcCharger: false, hasInverter: false, hasDualMppt: false };
  }
  switch (type) {
    case "mppt":       return { hasMppt: true,  hasPwm: false, hasDcdc: false, hasAcCharger: false, hasInverter: false, hasDualMppt: false };
    case "mppt_dual":  return { hasMppt: true,  hasPwm: false, hasDcdc: false, hasAcCharger: false, hasInverter: false, hasDualMppt: true };
    case "pwm":        return { hasMppt: false, hasPwm: true,  hasDcdc: false, hasAcCharger: false, hasInverter: false, hasDualMppt: false };
    case "mppt_dcdc":  return { hasMppt: true,  hasPwm: false, hasDcdc: true,  hasAcCharger: false, hasInverter: false, hasDualMppt: false };
    case "dual_mppt_dcdc": return { hasMppt: true,  hasPwm: false, hasDcdc: true,  hasAcCharger: false, hasInverter: false, hasDualMppt: false };
    case "mppt_dcdc_ac": return { hasMppt: true, hasPwm: false, hasDcdc: true,  hasAcCharger: true,  hasInverter: false, hasDualMppt: false };
    case "mppt_ac":    return { hasMppt: true,  hasPwm: false, hasDcdc: false, hasAcCharger: true,  hasInverter: false, hasDualMppt: false };
    case "mppt_ac_inv": return { hasMppt: true, hasPwm: false, hasDcdc: false, hasAcCharger: true,  hasInverter: true,  hasDualMppt: false };
    case "dcdc":       return { hasMppt: false, hasPwm: false, hasDcdc: true,  hasAcCharger: false, hasInverter: false, hasDualMppt: false };
    case "dcdc_ac":    return { hasMppt: false, hasPwm: false, hasDcdc: true,  hasAcCharger: true,  hasInverter: false, hasDualMppt: false };
    case "ac_charger": return { hasMppt: false, hasPwm: false, hasDcdc: false, hasAcCharger: true,  hasInverter: false, hasDualMppt: false };
    case "power_hub":  return { hasMppt: true,  hasPwm: false, hasDcdc: true,  hasAcCharger: true,  hasInverter: true,  hasDualMppt: false };
    case "other":      return { hasMppt: false, hasPwm: false, hasDcdc: false, hasAcCharger: false, hasInverter: false, hasDualMppt: false };
    default:           return { hasMppt: false, hasPwm: false, hasDcdc: false, hasAcCharger: false, hasInverter: false, hasDualMppt: false };
  }
}

/** Check if a controller type accepts alternator input */
export function controllerAcceptsAlternator(type: ChargeControllerType): boolean {
  const caps = getControllerCapabilities(type);
  return caps.hasDcdc;
}

/** Check if a controller type accepts solar input */
export function controllerAcceptsSolar(type: ChargeControllerType): boolean {
  const caps = getControllerCapabilities(type);
  return caps.hasMppt || caps.hasPwm;
}

/** Check if a controller type accepts shore/AC input */
export function controllerAcceptsAc(type: ChargeControllerType): boolean {
  const caps = getControllerCapabilities(type);
  return caps.hasAcCharger;
}

export interface AtomicChargeController extends AtomicBase {
  category: "charge_controller";
  controllerType: ChargeControllerType;
  maxChargeA: number; // max battery charge current (total from all sources for dual chargers)
  /**
   * Whether the user has confirmed they have a BT dongle for this controller.
   * Used by the monitoring tile count to include this controller in "monitored" devices.
   */
  hasDongle?: boolean;
  /**
   * Whether this controller has built-in Bluetooth.
   * Set from product monitoring_connectivity.builtInBluetooth at add time.
   */
  hasBuiltInBluetooth?: boolean;
  /**
   * Whether the product supports a Bluetooth dongle/module add-on.
   * When hasDongle is false and btModuleSupported is true, show "BT module suggested" nudge.
   */
  btModuleSupported?: boolean;
  /**
   * For dual DC-DC + MPPT chargers (e.g. DCC50S, BCDC1250D):
   * Max charge current from the MPPT solar input only.
   * Used for solar array compatibility checks (Voc, Vmp, watt capacity).
   * The total output (maxChargeA) includes both DC-DC and MPPT combined.
   * null = single-function MPPT, use maxChargeA for all checks.
   */
  mpptOnlyChargeA?: number | null;
  maxPvVoltage: number | null; // max PV open-circuit voltage
  maxPvWatts: number | null; // max PV input watts (if spec'd)
  /** Product SKU from the database — for display and monitoring import matching */
  sku?: string | null;
  // Topology: what feeds INTO this controller
  sourceSolarArrayIds: string[]; // IDs of AtomicSolarArray that feed this
  sourceAlternator: boolean; // does alternator feed into this?
  /**
   * User-selected wiring topology for multi-array setups connected to this controller.
   * - "parallel": Arrays connected in parallel on one controller
   * - "series": Arrays connected in series on one controller
   * - "separate": Each array has its own controller (this controller handles one array)
   * - null: Not yet configured (wiring panel shows options)
   */
  arrayConnectionTopology?: "parallel" | "series" | "separate" | null;
  /**
   * Whether this controller is currently active and online.
   * false = unplugged, stored away, or otherwise not contributing.
   * When false, all linked solar arrays are also treated as inactive
   * for physics calculations regardless of their own isActive flag.
   * Defaults to true when not explicitly set.
   */
  isActive?: boolean;
  // Shore power NEVER feeds into a charge controller — it goes through
  // inverter/charger or standalone shore charger. This field is removed
  // to prevent architectural confusion.

  // ── Port schema (physical terminals) ───────────────────────
  /** Physical port layout for this controller — used by wiring diagram */
  portSchema?: PortSchema;

  // ── Dual-path MPPT + DC-DC specific fields ──────────────────
  /**
   * For dual-path MPPT + DC-DC units (DCC50S, DCC30S, IP67, BCDC):
   * Minimum solar amps before MPPT path shuts down in combined mode.
   * Range: 1–10A. 0 = shutdown disabled (always combine DC + MPPT).
   * Default: 7A (DCC50S factory default).
   */
  lowSolarShutdownA?: number | null;

  /**
   * Per-instance user-configurable settings (overrides product_logic defaults).
   * These are stored in component_settings table per system.
   */
  userSettings?: {
    /** User-set absorption voltage (V). Overrides product_logic default. */
    absorptionVoltageV?: number | null;
    /** User-set float voltage (V). Overrides product_logic default. */
    floatVoltageV?: number | null;
    /** User-capped max charge current (A). Must be ≤ device rating. */
    maxChargeCurrentA?: number | null;
    /** User-set low solar shutdown (A). For dual-path units. 0 = disabled. */
    lowSolarShutdownA?: number | null;
    /** User-set MPPT threshold (A). For dual-path units. */
    mpptOnlyThresholdA?: number | null;
    /** MPPT mode setting. */
    mpptMode?: "auto" | "battery_voltage" | "user" | null;
    /** Firmware version string if known (affects some logic differences). */
    firmwareVersion?: string | null;
  } | null;
  /**
   * Monitoring device ID from the API (e.g. Renogy device ID, Victron device instance).
   * Set during monitoring import so live data can be linked directly without fuzzy matching.
   */
  monitoringDeviceId?: string | null;
}

/** Given an array and a controller, check basic compatibility */
export function checkArrayControllerCompat(
  arr: AtomicSolarArray,
  ctrl: AtomicChargeController,
  systemVoltage: number,
): { ok: boolean; issue?: string; severity: "error" | "warn" } {
  // Voc check:
  // CRITICAL: Voc only multiplies by SERIES count, NOT total panel count.
  // In parallel wiring, Voc stays the same as a single panel — only current (Isc) adds up.
  // In series wiring, Voc multiplies by the number of panels in each series string.
  // Example: 3x panels in PARALLEL (1S3P) → string Voc = panel Voc × 1 (one panel per string)
  //          3x panels in SERIES (3S1P)  → string Voc = panel Voc × 3
  if (arr.voc != null && ctrl.maxPvVoltage != null) {
    const seriesCount = arr.seriesCount ?? 1; // use seriesCount, never qty
    const stringVoc = arr.voc * seriesCount;
    if (stringVoc > ctrl.maxPvVoltage) {
      const parallelNote = arr.parallelCount > 1
        ? ` (panels are in ${seriesCount}S${arr.parallelCount}P — Voc uses series count only, not total qty)`
        : "";
      return {
        ok: false,
        issue: `Panel Voc ${arr.voc}V × ${seriesCount} series = ${stringVoc.toFixed(1)}V exceeds controller max ${ctrl.maxPvVoltage}V${parallelNote}`,
        severity: "error",
      };
    }
  }

  // Wattage check
  const totalW = arrayTotalW(arr);
  if (ctrl.maxPvWatts != null && totalW > ctrl.maxPvWatts * 1.2) {
    return {
      ok: false,
      issue: `${totalW}W array exceeds controller rating (${ctrl.maxPvWatts}W) by >20%`,
      severity: "warn",
    };
  }

  // Current check: use REAL-WORLD derated output, not theoretical STC watts
  // An MPPT outputs: (array watts × real-world efficiency) / battery voltage
  // Real-world losses: roof mount (~25%), heat (~5%), dust/dirt (~10%) = ~35% total
  // So a 4×200W array (800W STC) actually delivers ~800W × 0.65 = 520W → at 12V = 43A
  // We use a conservative 0.70 combined derating factor (30% loss) for this check.
  // For dual DC-DC+MPPT chargers, use mpptOnlyChargeA for solar current check — the
  // total maxChargeA includes DC-DC contribution which doesn't limit the MPPT solar input.
  const mpptCapacityA = ctrl.mpptOnlyChargeA ?? ctrl.maxChargeA;
  if (arr.isc != null || totalW > 0) {
    const REAL_WORLD_DERATING = 0.70; // conservative combined: roof mount + heat + dust
    const realWorldOutputW = totalW * REAL_WORLD_DERATING;
    const maxRealWorldBatteryA = realWorldOutputW / systemVoltage;
    if (maxRealWorldBatteryA > mpptCapacityA * 1.1) {
      const stcA = Math.round(totalW / systemVoltage);
      const realA = Math.round(maxRealWorldBatteryA);
      return {
        ok: false,
        issue: `Array could deliver ~${realA}A real-world (${stcA}A STC × 0.7 install derating) into ${systemVoltage}V battery — MPPT input rated ${mpptCapacityA}A. Actual output varies with heat, roof tilt and dust.`,
        severity: "warn",
      };
    }
  }

  return { ok: true, severity: "warn" };
}

// ── Inverter ─────────────────────────────────────────────────────────────
export type InverterType =
  | "inverter"         // Pure inverter only
  | "inverter_charger" // Inverter + AC charger
  | "power_hub";       // Everything (MPPT + DC-DC + AC + inverter)

export interface AtomicInverter extends AtomicBase {
  category: "inverter";
  inverterType: InverterType;
  continuousW: number;
  surgeW: number | null;
  nominalVoltage: number;
  hasCharger: boolean; // true if inverter/charger combo
  chargerMaxA: number | null; // charger current if combo
  chargerMaxAcInputW: number | null; // AC input wattage for charging
  passthrough: boolean; // can shore power pass straight through?
  /** Product SKU from the database — for display and monitoring import matching */
  sku?: string | null;
  /**
   * Whether the user has confirmed they have a BT dongle for this inverter.
   * Used by the monitoring tile count to include this inverter in "monitored" devices.
   */
  hasDongle?: boolean;
  /**
   * Whether this inverter has built-in Bluetooth.
   */
  hasBuiltInBluetooth?: boolean;
  /**
   * Whether the product supports a Bluetooth dongle/module add-on.
   * When hasDongle is false and btModuleSupported is true, show "BT module suggested" nudge.
   */
  btModuleSupported?: boolean;
  /** True if this inverter/charger has a built-in solar MPPT */
  hasMppt?: boolean;
  /** Max PV voltage if inverter has built-in MPPT */
  maxPvVoltage?: number | null;
  /** Max PV watts if inverter has built-in MPPT */
  maxPvWatts?: number | null;
  /**
   * Whether this inverter is currently active/turned on.
   * false = physically turned off, standby, or disconnected.
   * When false, inverter output and passthrough are disabled.
   * Defaults to true when not explicitly set.
   */
  isActive?: boolean;

  // ── Port schema (physical terminals) ───────────────────────
  /** Physical port layout for this inverter — used by wiring diagram */
  portSchema?: PortSchema;

  /**
   * Per-instance user-configurable inverter settings.
   */
  userSettings?: {
    /** Idle / no-load power draw (W). Used in load profile calculation. */
    idleDrawW?: number | null;
    /** Power-save mode detection threshold (W). Inverter sleeps below this. */
    sleepModeThresholdW?: number | null;
    /** Whether power-save mode is enabled. */
    powerSaveModeEnabled?: boolean | null;
    /** User-measured peak efficiency (%). */
    peakEfficiencyPct?: number | null;
  } | null;
  /**
   * Monitoring device ID from the API (e.g. Renogy device ID, Victron device instance).
   * Set during monitoring import so live data can be linked directly without fuzzy matching.
   */
  monitoringDeviceId?: string | null;
}

/** Total AC charger output current from all inverter/chargers */
export function inventoryTotalAcChargeA(inv: AtomicInventory): number {
  return inv.inverters.reduce((sum, i) => sum + (i.hasCharger && i.chargerMaxA ? i.chargerMaxA : 0), 0);
}

/** Check if inverter has built-in solar MPPT capability */
export function inverterHasMppt(inv: AtomicInverter): boolean {
  return inv.hasMppt === true;
}

// ── DC-DC Charger (standalone, NOT dual charger) ────────────────────────
/** @deprecated DC-DC chargers are now charge_controller with "dcdc" type. Kept for migration. */
export interface AtomicDcDcCharger extends AtomicBase {
  category: "dcdc_charger";
  outputA: number;
  inputVoltageRange: [number, number] | null; // e.g. [12, 16] for 12V vehicle
  supportsSmartAlternator: boolean | null;
  /** @deprecated Use controllerType "dcdc" instead. */
  isDualMpptDcdc?: boolean;
  /** Product SKU from the database — for display and monitoring import matching */
  sku?: string | null;
  /**
   * Whether the user has confirmed they have a BT dongle for this device.
   * Used by the monitoring tile count to include this device in "monitored" devices.
   */
  hasDongle?: boolean;
  /**
   * Whether this device has built-in Bluetooth (e.g. IP67 50A).
   * Set from product monitoring_connectivity.builtInBluetooth at add time.
   */
  hasBuiltInBluetooth?: boolean;
  /**
   * Whether the product supports a Bluetooth dongle/module add-on.
   * Set from product monitoring_connectivity.bluetoothModule at add time.
   * When hasDongle is false and btModuleSupported is true, show "BT module suggested" nudge.
   */
  btModuleSupported?: boolean;
  // A standalone DC-DC is distinct from a dual charger (which is a charge_controller)
  /**
   * Monitoring device ID from the API (e.g. Renogy device ID, Victron device instance).
   * Set during monitoring import so live data can be linked directly without fuzzy matching.
   */
  monitoringDeviceId?: string | null;
}

// ── Generator ────────────────────────────────────────────────────────────
export interface AtomicGenerator extends AtomicBase {
  category: "generator";
  outputW: number;
  fuelType: "petrol" | "diesel" | "lpg";
  /** Whether this generator is currently available and active */
  isActive?: boolean;
}

// ── Shore Power ──────────────────────────────────────────────────────────
export interface AtomicShorePower {
  id: string;
  category: "shore_power";
  hasInlet: boolean;
  inletAmps: number;
  inletType: "15a_standard" | "30a_rv" | "50a_rv" | "10a_aus" | "other";
  chargerId: string | null; // which device does shore power feed? (inverter charger, or standalone charger)
  /**
   * Monitoring device ID from the API (e.g. Renogy device ID).
   * Links to the inverter/charger device that reports shore/grid charging data.
   * Set during monitoring import so the history fetcher can attribute shore charge correctly.
   */
  monitoringDeviceId?: string | null;
}

// ── Integrated System (portable power station, all-in-one) ───────────────
export type IntegratedSystemType = "portable_power_station" | "factory_integrated" | "other";

export interface AtomicIntegratedSystem extends AtomicBase {
  category: "integrated_system";
  systemType: IntegratedSystemType;
  internalBatteryWh: number;
  internalBatteryVoltage: number;
  internalInverterW: number;
  internalInverterSurgeW: number | null;
  hasAcCharging: boolean;
  acChargeMaxW: number | null;
  hasSolarInput: boolean;
  solarInputMaxW: number | null;
  solarInputVoltageRange: [number, number] | null;
  hasDcCharging: boolean;
  dcChargeMaxW: number | null;
  dcOutputs: {
    usbA: number;
    usbC: number;
    wireless: boolean;
    cig: number;
    anderson: boolean;
  };
}

// ── Monitoring Device ────────────────────────────────────────────────────
export type MonitoringDeviceType =
  | "battery_monitor"
  | "shunt"
  | "bms"
  | "mppt_monitor"
  | "inverter_monitor"
  | "system_monitor"
  | "other";

/**
 * Connectivity options for monitoring devices.
 * Product-level capability — tells the user if the device needs a dongle.
 */
export interface MonitoringConnectivity {
  builtInBluetooth: boolean;    // Has BT built-in (e.g., SmartShunt)
  bluetoothModule: boolean;     // Can add a BT dongle (e.g., BMV-712 + VE.Direct Smart)
  canBus: boolean;              // Has CANBus (e.g., Lynx Smart BMS)
  wired: boolean;               // Wired only (RS-485, VE.Direct)
  wifi: boolean;                // WiFi built-in (e.g., Cerbo GX)
  appCompatible: string[];      // Which apps it works with (e.g., ["victron_vrm", "bluetooth_victron"])
  /** Specific dongle/module model name required for Bluetooth (e.g. "VE.Direct Bluetooth Smart Dongle") */
  btModuleRequired?: string;
}

// ── Port Schema ─────────────────────────────────────────────────────────

export interface Port {
  id: string;
  label: string;
  group: string;
  direction?: "input" | "output" | "bidirectional";
}

export interface PortGroup {
  id: string;
  portIds: string[];
}

export interface PortSchema {
  positive: Port[];
  negative: Port[];
  /** Whether all negatives share a common physical terminal (e.g., DCC50S) */
  sharedNegative?: boolean;
  /** Port groups that share a physical terminal */
  portGroups?: PortGroup[];
}

export interface AtomicMonitoringDevice extends AtomicBase {
  category: "monitoring_device";
  deviceType: MonitoringDeviceType;
  /** What this device monitors */
  monitors: Array<"battery" | "solar" | "inverter" | "loads" | "temperature" | "all">;
  /** Does it have Bluetooth connectivity? */
  hasBluetooth: boolean;
  /** Does it have WiFi/LAN connectivity? */
  hasWifi: boolean;
  /** Does it have a display? */
  hasDisplay: boolean;
  /** Shunt rating in amps (if applicable) */
  shuntA: number | null;
  /** Product SKU from the database — for display and monitoring import matching */
  sku?: string | null;
  /** App/platform name for remote monitoring */
  appPlatform: string | null;
  /** Connectivity details for this device */
  connectivity?: MonitoringConnectivity;
  /** IDs of batteries this device monitors — bidirectional with AtomicBattery.sourceMonitoringDeviceIds */
  sourceBatteryIds?: string[];
  /**
   * Monitoring device ID from the API (e.g. Renogy device ID, Victron device instance).
   * Set during monitoring import so live data can be linked directly without fuzzy matching.
   */
  monitoringDeviceId?: string | null;
}

// ── Busbar ─────────────────────────────────────────────────────────────

export interface AtomicBusbar extends AtomicBase {
  category: "busbar";
  /** Number of positive terminals available */
  positivePorts: number;
  /** Number of negative terminals available */
  negativePorts: number;
  /** Max amps per individual terminal */
  maxAmpsPerPort: number;
  /** Total ampacity of the busbar */
  totalAmps: number;
  /** Physical port layout */
  portSchema?: PortSchema;
}

// ── Combiner Box ───────────────────────────────────────────────────────

export interface AtomicCombinerBox extends AtomicBase {
  category: "combiner_box";
  /** Number of solar string inputs (typically 2-4) */
  stringInputs: number;
  /** Whether each string has its own fuse/breaker */
  hasFuses: boolean;
  /** Max amps per string input */
  maxAmpsPerString: number;
  /** Output configuration: single combined output, or dual */
  outputType: "single" | "dual";
  /** Physical port layout */
  portSchema?: PortSchema;
}

// ── Aggregate Inventory ──────────────────────────────────────────────────
export interface AtomicInventory {
  batteries: AtomicBattery[];
  solarArrays: AtomicSolarArray[];
  chargeControllers: AtomicChargeController[];
  inverters: AtomicInverter[];
  dcdcChargers: AtomicDcDcCharger[];
  generators: AtomicGenerator[];
  shorePower: AtomicShorePower | null;
  integratedSystems: AtomicIntegratedSystem[];
  monitoringDevices: AtomicMonitoringDevice[];
  busbars: AtomicBusbar[];
  combinerBoxes: AtomicCombinerBox[];
}

export const EMPTY_INVENTORY: AtomicInventory = {
  batteries: [],
  solarArrays: [],
  chargeControllers: [],
  inverters: [],
  dcdcChargers: [],
  generators: [],
  shorePower: null,
  integratedSystems: [],
  monitoringDevices: [],
  busbars: [],
  combinerBoxes: [],
};

/**
 * Defensive helper: ensures an AtomicInventory object has ALL required array fields.
 * Prevents crashes when old DB rows or gearToAtomic() return incomplete objects.
 */
export function safeInventory(inv: Partial<AtomicInventory> | null | undefined): AtomicInventory {
  if (!inv) return { ...EMPTY_INVENTORY };
  return {
    batteries: (inv.batteries ?? []).filter(Boolean),
    solarArrays: (inv.solarArrays ?? []).filter(Boolean),
    chargeControllers: (inv.chargeControllers ?? []).filter(Boolean).map((c) => ({
    ...c,
    controllerType: (c.controllerType || "other") as ChargeControllerType,
  })),
    inverters: (inv.inverters ?? []).filter(Boolean),
    dcdcChargers: (inv.dcdcChargers ?? []).filter(Boolean),
    generators: (inv.generators ?? []).filter(Boolean),
    shorePower: inv.shorePower ?? null,
    integratedSystems: (inv.integratedSystems ?? []).filter(Boolean),
    monitoringDevices: (inv.monitoringDevices ?? []).filter(Boolean),
    busbars: (inv.busbars ?? []).filter(Boolean),
    combinerBoxes: (inv.combinerBoxes ?? []).filter(Boolean),
  };
}

// ── Legacy adapter: GearComponents → AtomicInventory ─────────────────────
// Used when migrating from the old single-slot GearComponents to the new
// multi-instance AtomicInventory.

export interface GearComponents {
  battery: { brand: string; model: string; ah: number; qty: number; chemistry: BatteryChemistry; voltageV: number } | null;
  panels: { brand: string; model: string; watts: number; qty: number } | null;
  mppt: { brand: string; model: string; maxChargeA: number; maxPvV: number | null } | null;
  inverter: { brand: string; model: string; watts: number; type: "pure-sine" | "modified-sine" | "inverter-charger" | "all-in-one" } | null;
  dcdc: { brand: string; model: string; outputA: number } | null;
}

export function gearToAtomic(gear: GearComponents): AtomicInventory {
  const inv: AtomicInventory = {
    batteries: [],
    solarArrays: [],
    chargeControllers: [],
    inverters: [],
    dcdcChargers: [],
    generators: [],
    shorePower: null,
    integratedSystems: [],
    monitoringDevices: [],
    busbars: [],
    combinerBoxes: [],
  };

  if (gear.battery) {
    inv.batteries.push({
      id: `bat-${Date.now()}`,
      brand: gear.battery.brand,
      model: gear.battery.model,
      qty: gear.battery.qty,
      category: "battery",
      nominalAh: gear.battery.ah,
      chemistry: gear.battery.chemistry,
      nominalVoltage: gear.battery.voltageV,
      wiring: "parallel",
      maxChargeA: null,
      maxDischargeA: null,
      seriesCount: 1,
      parallelCount: 1,
    });
  }

  if (gear.panels) {
    const arrId = `arr-${Date.now()}`;
    inv.solarArrays.push({
      id: arrId,
      brand: gear.panels.brand,
      model: gear.panels.model,
      qty: gear.panels.qty,
      category: "solar_array",
      wattsPerPanel: gear.panels.watts,
      voc: null,
      isc: null,
      vmp: null,
      imp: null,
      mounting: "roof_fixed",
      name: "Solar panels",
      seriesCount: 1,
      parallelCount: 1,
      shadeRisk: "light",
      linkedMpptId: null,
      mountType: null,
      panelTechnology: "perc",
    });

    if (gear.mppt) {
      inv.chargeControllers.push({
        id: `ctrl-${Date.now()}`,
        brand: gear.mppt.brand,
        model: gear.mppt.model,
        qty: 1,
        category: "charge_controller",
        controllerType: "mppt",
        maxChargeA: gear.mppt.maxChargeA,
        maxPvVoltage: gear.mppt.maxPvV,
        maxPvWatts: null,
        sourceSolarArrayIds: [arrId],
        sourceAlternator: false,
      });
    }
  }

  if (gear.inverter) {
    inv.inverters.push({
      id: `inv-${Date.now()}`,
      brand: gear.inverter.brand,
      model: gear.inverter.model,
      qty: 1,
      category: "inverter",
      inverterType: gear.inverter.type === "inverter-charger" ? "inverter_charger" : gear.inverter.type === "all-in-one" ? "power_hub" : "inverter",
      continuousW: gear.inverter.watts,
      surgeW: null,
      nominalVoltage: 12,
      hasCharger: gear.inverter.type === "inverter-charger" || gear.inverter.type === "all-in-one",
      chargerMaxA: null,
      chargerMaxAcInputW: null,
      passthrough: gear.inverter.type === "inverter-charger",
    });
  }

  if (gear.dcdc) {
    inv.dcdcChargers.push({
      id: `dcdc-${Date.now()}`,
      brand: gear.dcdc.brand,
      model: gear.dcdc.model,
      qty: 1,
      category: "dcdc_charger",
      outputA: gear.dcdc.outputA,
      inputVoltageRange: null,
      supportsSmartAlternator: null,
    });
  }

  return inv;
}

// ── Battery discharge / charge rate helpers ──────────────────────────
//
// CRITICAL DESIGN PRINCIPLE — NO HALLUCINATIONS:
// If the database has a real manufacturer spec (maxDischargeA / maxChargeA),
// we ALWAYS use that. The chemistry-based C-rate fallback is ONLY used when
// the database has no spec. This prevents showing "300A" for a battery whose
// BMS is actually limited to 200A.
//
// Example: Enerdrive B-TEC ULTRA 300Ah has a 200A BMS limit.
// Without this fix: 300Ah × 1.0C = 300A (WRONG — hallucinated)
// With this fix: DB says 200A → we show 200A (CORRECT)
//
// Chemistry-based C-rate multipliers — FALLBACK ONLY
export function chemistryMaxDischargeMultiplier(chem: BatteryChemistry): number {
  switch (chem) {
    case "lifepo4": return 1.0;   // 1C — but most BMS limit to 0.5–1C
    case "agm": return 0.3;       // 0.3C — AGM can't sustain high discharge
    case "gel": return 0.2;       // 0.2C — gel is even more conservative
    case "lead-acid": return 0.1; // 0.1C — flooded lead acid
    default: return 1.0;
  }
}

export function chemistryMaxChargeMultiplier(chem: BatteryChemistry): number {
  switch (chem) {
    case "lifepo4": return 0.5;   // 0.5C — standard LiFePO4 charge rate
    case "agm": return 0.2;       // 0.2C — AGM charge rate
    case "gel": return 0.15;      // 0.15C — gel is slower
    case "lead-acid": return 0.1; // 0.1C — flooded lead acid
    default: return 0.5;
  }
}

/**
 * Per-unit max safe continuous discharge current (A).
 * ALWAYS uses manufacturer DB spec if available.
 * Falls back to chemistry-based C-rate estimate ONLY if no DB spec.
 */
export function batteryMaxDischargeA(b: AtomicBattery): number {
  // DB spec takes absolute priority — no hallucinations
  if (b.maxDischargeA != null && b.maxDischargeA > 0) {
    return b.maxDischargeA;
  }
  // Chemistry fallback — clearly an estimate
  return Math.round(b.nominalAh * chemistryMaxDischargeMultiplier(b.chemistry));
}

/**
 * Per-unit max safe charge current (A).
 * ALWAYS uses manufacturer DB spec if available.
 * Falls back to chemistry-based C-rate estimate ONLY if no DB spec.
 */
export function batteryMaxChargeA(b: AtomicBattery): number {
  // DB spec takes absolute priority — no hallucinations
  if (b.maxChargeA != null && b.maxChargeA > 0) {
    return b.maxChargeA;
  }
  // Chemistry fallback — clearly an estimate
  return Math.round(b.nominalAh * chemistryMaxChargeMultiplier(b.chemistry));
}

/**
 * Total bank max discharge current (A).
 * TOPOLOGY RULE: Parallel strings multiply current. Series does NOT multiply current.
 * Formula: maxDischargeA_per_unit × parallelCount
 * (Series only multiplies voltage, not current)
 */
export function batteryBankMaxDischargeA(b: AtomicBattery): number {
  return batteryMaxDischargeA(b) * (b.parallelCount ?? 1);
}

/**
 * Total bank max charge current (A).
 * Same topology logic as discharge — parallel multiplies current, series does not.
 */
export function batteryBankMaxChargeA(b: AtomicBattery): number {
  return batteryMaxChargeA(b) * (b.parallelCount ?? 1);
}

/**
 * Returns whether the discharge spec is from the database (verified) or estimated.
 * Used to show "200A (verified)" vs "~300A (estimated)" in the UI.
 */
export function batteryDischargeSpecSource(b: AtomicBattery): "db" | "estimated" {
  return (b.maxDischargeA != null && b.maxDischargeA > 0) ? "db" : "estimated";
}

export function batteryChargeSpecSource(b: AtomicBattery): "db" | "estimated" {
  return (b.maxChargeA != null && b.maxChargeA > 0) ? "db" : "estimated";
}

// ── Inverter DC draw helper ──────────────────────────────────────────────
/**
 * Resolve the chemistry-correct nominal voltage for cable sizing and amp draw
 * calculations. LiFePO4 cells have a true nominal of 3.2V/cell:
 *   "12V" LiFePO4 = 4S = 12.8V actual
 *   "24V" LiFePO4 = 8S = 25.6V actual
 * Marketing labels round down, but electrical maths should use real voltage.
 * AGM/Gel/Lead-acid return their stored nominalVoltage as-is.
 */
export function getEffectiveNominalVoltage(
  batteries: AtomicBattery[],
  fallbackVoltage: number,
): number {
  if (batteries.length === 0) return fallbackVoltage;
  const b = batteries[0];
  const chem = (b.chemistry ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const isLithium = chem === "lifepo4" || chem === "lithiumion" || chem === "lithium";
  const perUnit = isLithium
    ? (b.nominalVoltage <= 15 ? 12.8 : b.nominalVoltage <= 30 ? 25.6 : b.nominalVoltage)
    : b.nominalVoltage;
  return perUnit * (b.seriesCount ?? 1);
}

/**
 * DC draw from battery at the given voltage, accounting for real inverter
 * efficiency. Prefers the inverter's stored peakEfficiencyPct from user
 * settings or product DB; falls back to the DB-wide average of 91.6%
 * (computed from 82 real inverter products).
 */
export function inverterDcDrawA(inv: AtomicInverter, systemVoltage: number): number {
  const efficiency = (inv.userSettings?.peakEfficiencyPct != null && inv.userSettings.peakEfficiencyPct > 0)
    ? inv.userSettings.peakEfficiencyPct / 100
    : DB_AVERAGE_INVERTER_EFFICIENCY;
  return Math.round((inv.continuousW / systemVoltage) / efficiency);
}

// ── Suggested inventory from sizing calculation ──────────────────────────
export function buildSuggestedInventory(
  sizing: { batteryAh: number; solarW: number; dailyWh: number; sunHours: number },
  voltage: number,
  hasAcLoads: boolean,
  maxAcWatts: number,
): AtomicInventory {
  const inv: AtomicInventory = {
    batteries: [],
    solarArrays: [],
    chargeControllers: [],
    inverters: [],
    dcdcChargers: [],
    generators: [],
    shorePower: null,
    integratedSystems: [],
  };

  // 1. Inverter FIRST (drives battery sizing)
  if (hasAcLoads && maxAcWatts > 0) {
    const inverterW = Math.max(1000, Math.ceil(maxAcWatts / 100) * 100);
    // If inverter is large at 12V, we should recommend 24V — but for now
    // we size inverter to the load and flag if 12V can't handle it
    inv.inverters.push({
      id: "suggested-inverter-1",
      brand: "Recommended",
      model: `${inverterW}W Pure Sine`,
      qty: 1,
      category: "inverter",
      inverterType: "inverter",
      continuousW: inverterW,
      surgeW: null,
      nominalVoltage: voltage,
      hasCharger: false,
      chargerMaxA: null,
      chargerMaxAcInputW: null,
      passthrough: false,
    });
  }

  // 2. Battery sized to BOTH dailyWh AND inverter draw
  let batteryAh = sizing.batteryAh;
  if (inv.inverters.length > 0) {
    const invW = inv.inverters[0].continuousW;
    const invDrawA = Math.round((invW / voltage) * 1.1);
    // Battery must handle at least the inverter draw for 1 hour
    const minAhForDraw = Math.ceil(invDrawA * 1.5); // 1.5h buffer
    batteryAh = Math.max(batteryAh, minAhForDraw);
  }

  if (batteryAh > 0) {
    inv.batteries.push({
      id: "suggested-battery-1",
      brand: "Recommended",
      model: `${batteryAh}Ah LiFePO4`,
      qty: 1,
      category: "battery",
      nominalAh: batteryAh,
      chemistry: "lifepo4",
      nominalVoltage: voltage,
      wiring: "parallel",
      maxChargeA: null,
      maxDischargeA: null,
      seriesCount: 1,
      parallelCount: 1,
    });
  }

  // 3. Solar arrays
  if (sizing.solarW > 0) {
    inv.solarArrays.push({
      id: "suggested-solar-1",
      brand: "Recommended",
      model: `${sizing.solarW}W Array`,
      qty: 1,
      category: "solar_array",
      wattsPerPanel: sizing.solarW,
      voc: null,
      isc: null,
      vmp: null,
      imp: null,
      mounting: "roof_fixed",
      name: "Solar panels",
      seriesCount: 1,
      parallelCount: 1,
      shadeRisk: "light",
      linkedMpptId: null,
      mountType: null,
      panelTechnology: "perc",
    });
  }

  // 4. Charge controller sized for solar array + battery C-rate
  if (sizing.solarW > 0) {
    const maxChargeA = Math.max(10, Math.ceil((sizing.solarW / voltage) * 1.25));
    // Also check against battery charge capability
    const batteryChargeLimit = inv.batteries.length > 0
      ? batteryBankMaxChargeA(inv.batteries[0])
      : Infinity;
    const controllerA = Math.min(maxChargeA, batteryChargeLimit > 0 ? Math.ceil(batteryChargeLimit * 1.1) : maxChargeA);

    inv.chargeControllers.push({
      id: "suggested-controller-1",
      brand: "Recommended",
      model: `${controllerA}A MPPT`,
      qty: 1,
      category: "charge_controller",
      controllerType: "mppt",
      maxChargeA: controllerA,
      maxPvVoltage: voltage * 2,
      maxPvWatts: sizing.solarW,
      sourceSolarArrayIds: ["suggested-solar-1"],
      sourceAlternator: false,
    });
  }

  return inv;
}

// ── Summaries ────────────────────────────────────────────────────────────
export function inventoryTotalBatteryAh(inv: AtomicInventory): number {
  return inv.batteries.reduce((sum, b) => sum + batteryTotalAh(b), 0);
}

export function inventoryTotalBatteryWh(inv: AtomicInventory): number {
  return inv.batteries.reduce((sum, b) => sum + batteryTotalWh(b), 0);
}

export function inventoryTotalUsableWh(inv: AtomicInventory): number {
  return inv.batteries.reduce((sum, b) => sum + batteryUsableWh(b), 0);
}

export function inventoryTotalSolarW(inv: AtomicInventory): number {
  return inv.solarArrays.reduce((sum, a) => sum + arrayTotalW(a), 0);
}

export function inventoryPeakInverterW(inv: AtomicInventory): number {
  return inv.inverters.reduce((max, i) => Math.max(max, i.continuousW), 0);
}

export function inventoryTotalChargeCurrent(inv: AtomicInventory): number {
  return inv.chargeControllers.reduce((sum, c) => sum + c.maxChargeA, 0);
}

// ── Validation ───────────────────────────────────────────────────────────
export type ValidationIssue = {
  id: string; // component id or synthetic
  category: string;
  message: string;
  severity: "error" | "warn" | "info";
};

export function validateInventory(
  inv: AtomicInventory,
  systemVoltage: number,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // ── Integrated systems validation (self-contained subsystems) ────────────
  for (const sys of inv.integratedSystems) {
    // Check internal inverter vs internal battery
    const safeDischargeW = sys.internalBatteryWh * 0.9; // 90% DoF for LiFePO4-like
    if (sys.internalInverterW > safeDischargeW) {
      issues.push({
        id: sys.id,
        category: "integrated_system",
        message: `${sys.brand} ${sys.model}: ${sys.internalInverterW}W inverter exceeds safe discharge of ${Math.round(safeDischargeW)}Wh internal battery — you'll trip the BMS on heavy loads`,
        severity: "error",
      });
    }
    // Check solar input sizing
    if (sys.hasSolarInput && sys.solarInputMaxW != null && sys.solarInputMaxW > 0) {
      const estSolarChargeA = Math.round((sys.solarInputMaxW / sys.internalBatteryVoltage) * 1.25);
      const internalBatteryAh = Math.round(sys.internalBatteryWh / sys.internalBatteryVoltage);
      const safeChargeA = internalBatteryAh * 0.5; // LiFePO4 0.5C
      if (estSolarChargeA > safeChargeA) {
        issues.push({
          id: `${sys.id}-solar`,
          category: "integrated_system",
          message: `${sys.brand} ${sys.model}: Solar input could push ~${estSolarChargeA}A but internal ${internalBatteryAh}Ah battery only safely accepts ${safeChargeA}A — solar will be limited by BMS`,
          severity: "warn",
        });
      }
    }
    // Info: self-contained note
    issues.push({
      id: `${sys.id}-note`,
      category: "integrated_system",
      message: `${sys.brand} ${sys.model} operates as a self-contained subsystem — does not charge or discharge your house battery bank`,
      severity: "info",
    });
  }

  // ── Hard blockers ──────────────────────────────────────────────────────

  // Voltage mismatch: batteries
  for (const bat of inv.batteries) {
    const bankVoltage = batteryBankVoltage(bat);
    if (bankVoltage !== systemVoltage && bankVoltage !== systemVoltage / 2 && bankVoltage !== systemVoltage * 2) {
      issues.push({
        id: bat.id,
        category: "battery",
        message: `${bat.brand} ${bat.model} bank voltage is ${bankVoltage}V (series × ${bat.seriesCount}) — doesn't match ${systemVoltage}V system`,
        severity: "error",
      });
    }
  }

  // Inverter DC draw vs battery max discharge
  if (inv.inverters.length > 0 && inv.batteries.length > 0) {
    const totalDcDrawA = inv.inverters.reduce((sum, inv) => sum + inverterDcDrawA(inv, systemVoltage), 0);
    const totalBankDischargeA = inv.batteries.reduce((sum, b) => sum + batteryBankMaxDischargeA(b), 0);
    if (totalDcDrawA > totalBankDischargeA) {
      const excess = totalDcDrawA - totalBankDischargeA;
      issues.push({
        id: "inv-battery-draw",
        category: "inverter",
        message: `Your inverter(s) draw ~${totalDcDrawA}A but battery bank handles ~${totalBankDischargeA}A max — you're ${excess}A short. Add more batteries or go 24V.`,
        severity: "error",
      });
    } else if (totalDcDrawA > totalBankDischargeA * 0.8) {
      issues.push({
        id: "inv-battery-close",
        category: "inverter",
        message: `Inverter draw ~${totalDcDrawA}A is close to battery bank max ${totalBankDischargeA}A — you have little headroom for other loads`,
        severity: "warn",
      });
    }
  }

  // Total charge current vs battery charge limit (includes AC charger from inverter/chargers)
  if (inv.batteries.length > 0 && (inv.chargeControllers.length > 0 || inv.dcdcChargers.length > 0 || inv.inverters.some((i) => i.hasCharger))) {
    const totalChargeA = inv.chargeControllers.reduce((sum, c) => sum + c.maxChargeA, 0)
      + inv.dcdcChargers.reduce((sum, d) => sum + d.outputA, 0)
      + inv.inverters.reduce((sum, i) => sum + (i.hasCharger && i.chargerMaxA ? i.chargerMaxA : 0), 0);
    const totalBankChargeA = inv.batteries.reduce((sum, b) => sum + batteryBankMaxChargeA(b), 0);
    if (totalChargeA > totalBankChargeA * 1.2) {
      issues.push({
        id: "charge-limit",
        category: "charge_controller",
        message: `All charge sources push ${totalChargeA}A (solar + DC-DC + AC charger) but your battery bank can safely accept ${totalBankChargeA}A — you're overcharging. Add more batteries or reduce charge rates.`,
        severity: "warn",
      });
    }
  }

  // Solar panel Vmp vs MPPT max PV voltage
  for (const ctrl of inv.chargeControllers) {
    for (const arrId of ctrl.sourceSolarArrayIds) {
      const arr = inv.solarArrays.find((a) => a.id === arrId);
      if (!arr) {
        issues.push({
          id: ctrl.id,
          category: "charge_controller",
          message: `Controller "${ctrl.brand} ${ctrl.model}" is linked to a solar array that no longer exists`,
          severity: "error",
        });
        continue;
      }
      const compat = checkArrayControllerCompat(arr, ctrl, systemVoltage);
      if (!compat.ok && compat.issue) {
        issues.push({
          id: `${ctrl.id}-${arr.id}`,
          category: "charge_controller",
          message: compat.issue,
          severity: compat.severity,
        });
      }
    }

    // Combo unit: multi-function controllers need at least one source
    const caps = getControllerCapabilities(ctrl.controllerType);
    const hasAnySource = ctrl.sourceSolarArrayIds.length > 0 || ctrl.sourceAlternator;
    if ((caps.hasMppt || caps.hasDcdc || caps.hasAcCharger) && !hasAnySource) {
      issues.push({
        id: ctrl.id,
        category: "charge_controller",
        message: `"${ctrl.brand} ${ctrl.model}" is a multi-function charger but no solar arrays or alternator are linked — it needs at least one charging source to do anything`,
        severity: "warn",
      });
    }
  }

  // Inverter/charger validation: if hasCharger, validate charger current against battery
  for (const inverter of inv.inverters) {
    if (inverter.hasCharger && inverter.chargerMaxA != null && inv.batteries.length > 0) {
      const totalBankChargeA = inv.batteries.reduce((sum, b) => sum + batteryBankMaxChargeA(b), 0);
      if (inverter.chargerMaxA > totalBankChargeA) {
        issues.push({
          id: `${inverter.id}-charger`,
          category: "inverter",
          message: `${inverter.brand} ${inverter.model} charger pushes ${inverter.chargerMaxA}A but battery bank only accepts ${totalBankChargeA}A — charger will be limited by BMS`,
          severity: "warn",
        });
      }
    }
  }

  // ── Soft warnings ────────────────────────────────────────────────────────

  if (inv.solarArrays.length > 0 && inv.chargeControllers.length === 0 && inv.inverters.filter((i) => i?.hasMppt).length === 0) {
    issues.push({
      id: "orphan-panels",
      category: "solar_array",
      message: `You have ${inv.solarArrays.length} solar array(s) but no charge controller or inverter with MPPT — panels can't charge the battery without one`,
      severity: "error",
    });
  }

  if (inv.batteries.length === 0 && (inv.chargeControllers.length > 0 || inv.dcdcChargers.length > 0 || inv.inverters.some((i) => i.hasCharger))) {
    issues.push({
      id: "no-battery",
      category: "battery",
      message: "You have charging sources but no battery entered — add your battery bank",
      severity: "error",
    });
  }

  const totalSolar = inventoryTotalSolarW(inv);
  // For undersized controller check, use mpptOnlyChargeA for dual chargers (solar compat check)
  const totalMpptCapacityA = inv.chargeControllers.reduce((sum, c) => sum + (c.mpptOnlyChargeA ?? c.maxChargeA), 0);
  const theoreticalMaxA = (totalSolar / systemVoltage) * 1.25;
  if (totalSolar > 0 && totalMpptCapacityA > 0 && theoreticalMaxA > totalMpptCapacityA * 1.5) {
    issues.push({
      id: "undersized-controllers",
      category: "charge_controller",
      message: `Your ${totalSolar}W solar could push ~${Math.round(theoreticalMaxA)}A at ${systemVoltage}V, but MPPT input(s) only handle ${totalMpptCapacityA}A total — you'll clip on peak sun`,
      severity: "warn",
    });
  }

  // Inverter voltage mismatch
  for (const inverter of inv.inverters) {
    if (inverter.nominalVoltage !== systemVoltage) {
      issues.push({
        id: inverter.id,
        category: "inverter",
        message: `${inverter.brand} ${inverter.model} is ${inverter.nominalVoltage}V — doesn't match ${systemVoltage}V system`,
        severity: "error",
      });
    }
  }

  // DC-DC output voltage mismatch
  for (const dcdc of inv.dcdcChargers) {
    if (systemVoltage === 12 && dcdc.outputA > 60) {
      issues.push({
        id: dcdc.id,
        category: "dcdc_charger",
        message: `${dcdc.brand} ${dcdc.model}: ${dcdc.outputA}A output is unusually high for a 12V DC-DC — verify this is a 12V model`,
        severity: "warn",
      });
    }
  }

  return issues;
}

// ── Display helpers ──────────────────────────────────────────────────────
export function formatInventorySummary(inv: AtomicInventory): string {
  const parts: string[] = [];
  if (inv.batteries.length > 0) {
    parts.push(`${inventoryTotalBatteryAh(inv)}Ah battery`);
  }
  if (inv.solarArrays.length > 0) {
    parts.push(`${inventoryTotalSolarW(inv)}W solar`);
  }
  if (inv.inverters.length > 0) {
    parts.push(`${inventoryPeakInverterW(inv)}W inverter peak`);
  }
  if (inv.chargeControllers.length > 0) {
    const types = new Set(inv.chargeControllers.map((c) => c.controllerType));
    const hasMultiFunction = Array.from(types).some((t) => {
      const caps = getControllerCapabilities(t);
      return (caps.hasMppt && caps.hasDcdc) || (caps.hasMppt && caps.hasAcCharger) || caps.hasInverter;
    });
    if (hasMultiFunction) {
      parts.push("multi-function charger");
    } else {
      parts.push(`${inv.chargeControllers.length} charge controller(s)`);
    }
  }
  if (inv.integratedSystems.length > 0) {
    parts.push(`${inv.integratedSystems.length} integrated system${inv.integratedSystems.length !== 1 ? "s" : ""}`);
  }
  if ((inv.monitoringDevices ?? []).length > 0) {
    const monDevs = inv.monitoringDevices ?? [];
    parts.push(`${monDevs.length} monitoring device${monDevs.length !== 1 ? "s" : ""}`);
  }
  return parts.join(" · ") || "No components logged yet";
}