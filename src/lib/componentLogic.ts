/**
 * componentLogic.ts — Universal Component Behavior Engine
 *
 * Replaces dcc50sLogic.ts with a fully generic model covering ALL component types:
 * - Any dual-path charge controller (DCC50S, DCC30S, IP67, Redarc BCDC1225D, BCDC1250D, etc.)
 * - Any standalone MPPT controller (Victron SmartSolar, Renogy Rover, etc.)
 * - Inverter idle draw
 * - Battery BMS temperature cutoff
 *
 * The DCC50S is no longer a special case — it is just one instance of
 * ChargeControllerBehavior with dualPath populated.
 *
 * Logic source priority:
 * 1. userSettings on the AtomicChargeController (in-memory, from component_settings table)
 * 2. product_logic rows from Supabase (factory defaults for this product)
 * 3. Generic safe fallbacks (conservative defaults for unknown products)
 */

import type { AtomicChargeController, AtomicInverter, AtomicBattery } from "@/lib/atomicComponents";
import { getControllerCapabilities } from "@/lib/atomicComponents";

// ── Interfaces ────────────────────────────────────────────────────────────────

/**
 * Fully describes the runtime behavior of a charge controller.
 * This is the canonical input to the physics engine — NOT the AtomicChargeController itself.
 */
export interface ChargeControllerBehavior {
  controllerId: string;
  brand: string;
  model: string;
  /** Maximum battery charge current (A). Physics engine respects this as a hard cap. */
  maxChargeCurrentA: number;
  /** Minimum PV voltage required to be above battery voltage before MPPT starts tracking. */
  mpptStartupVoltageAboveBatteryV: number;
  /** MPPT tracking efficiency (0–1). Victron ~0.985, Renogy ~0.97, Generic ~0.95. */
  trackingEfficiency: number;
  /** Maximum PV open-circuit voltage (V). Used for Voc safety check. */
  maxPvVoltageV: number | null;
  /** Charge curve parameters (user-overrideable from device settings) */
  chargeCurve: {
    absorptionVoltageV: number;
    floatVoltageV: number;
    tailCurrentPct: number;
    rebulkVoltageOffsetV: number;
  };
  /**
   * Dual-path logic for DC-DC + MPPT combo units.
   * null for single-source MPPTs.
   */
  dualPath: DualPathConfig | null;
  /** Whether the alternator (DC-DC input) is currently available. */
  alternatorActive: boolean;
  /** Data confidence — affects Watt's wording when explaining results. */
  confidence: "verified" | "inferred" | "community_reported" | "generic_fallback";
}

export interface DualPathConfig {
  /** Max device output (A). Always clipped at this value. */
  maxOutputA: number;
  /**
   * Solar amps above which MPPT takes full control and DC-DC path DISABLES.
   * DCC50S: 25A, DCC30S: 15A, BCDC1250D: ~25A (inferred).
   */
  mpptOnlyThresholdA: number;
  /**
   * Fixed DC-DC contribution in combined mode.
   * DCC50S: 25A, DCC30S: 15A.
   */
  dcdcFixedOutputA: number;
  /**
   * Minimum MPPT solar amps before MPPT path shuts down in combined mode.
   * 0 = shutdown disabled. DCC50S default: 7A, DCC30S default: 3A.
   * User-configurable via component settings.
   */
  lowSolarShutdownA: number;
}

export interface ControllerOutputResult {
  /** Final charge current to battery (A). */
  outputA: number;
  /** Watts delivered to battery at system voltage. */
  outputW: number;
  /** Operating mode. */
  mode: "mppt_only" | "dcdc_only" | "combined" | "idle";
  /** Amps from MPPT path. */
  mpptA: number;
  /** Amps from DC-DC path. */
  dcdcA: number;
  /** Whether MPPT path is suppressed (dual-path shutdown or no PV). */
  mpptShutdown: boolean;
  /** Whether DC-DC path is disabled (strong solar or no alternator). */
  dcdcDisabled: boolean;
  /** Human-readable description for UI and Watt explanations. */
  modeLabel: string;
  reasoning: string;
}

export interface InverterBehavior {
  inverterId: string;
  brand: string;
  model: string;
  continuousW: number;
  /** No-load / idle draw (W). Added to daily load profile automatically. */
  idleDrawW: number;
  /** Load level below which inverter enters sleep mode (W). 0 = always on. */
  sleepModeThresholdW: number;
  /** Peak efficiency (0–1). */
  peakEfficiency: number;
  /** Whether power-save mode is enabled on this unit. */
  powerSaveModeEnabled: boolean;
}

export interface BatteryBmsBehavior {
  batteryId: string;
  chemistry: string;
  /** Min ambient temp (°C) for charging. Below this → charge = 0. */
  minChargeTempC: number;
  /** Max ambient temp (°C) for charging. */
  maxChargeTempC: number;
  /** Min ambient temp (°C) for discharge. */
  minDischargeTempC: number;
  /** Whether this battery has self-heating (so charging below 0°C is ok). */
  hasSelfHeating: boolean;
  /** Max safe charge current (A per unit). */
  maxChargeCurrentA: number;
}

// ── Generic fallbacks ─────────────────────────────────────────────────────────

const GENERIC_MPPT_BEHAVIOR: Omit<ChargeControllerBehavior, "controllerId" | "brand" | "model" | "maxChargeCurrentA" | "maxPvVoltageV"> = {
  mpptStartupVoltageAboveBatteryV: 5,
  trackingEfficiency: 0.95, // conservative
  chargeCurve: {
    absorptionVoltageV: 14.4,
    floatVoltageV: 13.6,
    tailCurrentPct: 2,
    rebulkVoltageOffsetV: 0.4,
  },
  dualPath: null,
  alternatorActive: false,
  confidence: "generic_fallback",
};

const GENERIC_LIFEPO4_BMS: Omit<BatteryBmsBehavior, "batteryId" | "chemistry" | "maxChargeCurrentA"> = {
  minChargeTempC: 0,
  maxChargeTempC: 45,
  minDischargeTempC: -20,
  hasSelfHeating: false,
};

// ── Behavior builders ─────────────────────────────────────────────────────────

/**
 * Build ChargeControllerBehavior from an AtomicChargeController.
 *
 * Priority:
 * 1. ctrl.userSettings (user-configured overrides from component_settings)
 * 2. productLogicRules (fetched from product_logic table, keyed by this product)
 * 3. Generic fallback
 */
export function buildControllerBehavior(
  ctrl: AtomicChargeController,
  systemVoltage: number,
  productLogicRules: ProductLogicRule[] = [],
  isDriving: boolean = false,
): ChargeControllerBehavior {
  const userSettings = ctrl.userSettings ?? {};

  // Helper to get a product_logic rule value, with user override priority
  const getParam = (logicType: string, paramKey: string, fallback: number): number => {
    // Check user settings first
    const userKey = camelToSnakeMap[paramKey] ?? paramKey;
    if (userSettings && typeof (userSettings as Record<string, unknown>)[toCamel(paramKey)] === "number") {
      return (userSettings as Record<string, number>)[toCamel(paramKey)] ?? fallback;
    }
    // Then product_logic
    const rule = productLogicRules.find((r) => r.logic_type === logicType && r.param_key === paramKey);
    if (rule?.param_value != null) return rule.param_value;
    return fallback;
  };

  const isDualPath = isDualPathController(ctrl);
  const confidence = productLogicRules.length > 0
    ? (productLogicRules[0].confidence as ChargeControllerBehavior["confidence"] ?? "inferred")
    : "generic_fallback";

  // Absorption/float voltage for 12V system (scale for 24V if needed)
  const voltageMultiplier = systemVoltage / 12;
  const absorptionV = (userSettings.absorptionVoltageV ?? getParam("charge_curve", "absorption_voltage_12v", 14.4)) * voltageMultiplier;
  const floatV = (userSettings.floatVoltageV ?? getParam("charge_curve", "float_voltage_12v", 13.6)) * voltageMultiplier;

  const maxChargeA = userSettings.maxChargeCurrentA ?? ctrl.maxChargeA;

  let dualPath: DualPathConfig | null = null;
  if (isDualPath) {
    const maxOutputA = getParam("dual_path", "max_charge_current_a", ctrl.maxChargeA);
    const mpptOnlyThresholdA = userSettings.mpptOnlyThresholdA ?? getParam("dual_path", "mppt_only_threshold_a", Math.floor(maxOutputA / 2));
    const dcdcFixedOutputA = getParam("dual_path", "dcdc_fixed_output_a", Math.floor(maxOutputA / 2));
    // lowSolarShutdownA: user setting > userSettings on ctrl > product_logic > device-type default
    const lowSolarShutdownA = userSettings.lowSolarShutdownA
      ?? ctrl.lowSolarShutdownA
      ?? getParam("dual_path", "low_solar_shutdown_a", 7);

    dualPath = {
      maxOutputA,
      mpptOnlyThresholdA,
      dcdcFixedOutputA,
      lowSolarShutdownA: Math.max(0, Math.min(10, lowSolarShutdownA)),
    };
  }

  return {
    controllerId: ctrl.id,
    brand: ctrl.brand,
    model: ctrl.model,
    maxChargeCurrentA: maxChargeA,
    mpptStartupVoltageAboveBatteryV: getParam("mppt_startup", "min_pv_voltage_above_battery_v", 5),
    trackingEfficiency: getParam("mppt_startup", "tracking_efficiency", 0.97),
    maxPvVoltageV: ctrl.maxPvVoltage,
    chargeCurve: {
      absorptionVoltageV: absorptionV,
      floatVoltageV: floatV,
      tailCurrentPct: getParam("charge_curve", "tail_current_pct", 2),
      rebulkVoltageOffsetV: getParam("charge_curve", "rebulk_voltage_offset_v", 0.4),
    },
    dualPath,
    alternatorActive: ctrl.sourceAlternator === true && isDriving,
    confidence,
  };
}

/**
 * Build InverterBehavior from an AtomicInverter.
 */
export function buildInverterBehavior(
  inv: AtomicInverter,
  productLogicRules: ProductLogicRule[] = [],
): InverterBehavior {
  const userSettings = inv.userSettings ?? {};

  const getParam = (logicType: string, paramKey: string, fallback: number): number => {
    const rule = productLogicRules.find((r) => r.logic_type === logicType && r.param_key === paramKey);
    if (rule?.param_value != null) return rule.param_value;
    return fallback;
  };

  // Idle draw: estimate from continuousW if not in product_logic
  // Typical idle: ~1–3% of continuousW for quality inverters
  const defaultIdleW = Math.round(inv.continuousW * 0.018); // ~1.8% - industry average
  const idleDrawW = userSettings.idleDrawW ?? getParam("inverter_idle", "idle_draw_w", defaultIdleW);

  return {
    inverterId: inv.id,
    brand: inv.brand,
    model: inv.model,
    continuousW: inv.continuousW,
    idleDrawW: Math.max(0, idleDrawW),
    sleepModeThresholdW: userSettings.sleepModeThresholdW ?? getParam("inverter_idle", "sleep_mode_threshold_w", 0),
    peakEfficiency: (userSettings.peakEfficiencyPct ?? getParam("inverter_idle", "peak_efficiency_pct", 92)) / 100,
    powerSaveModeEnabled: userSettings.powerSaveModeEnabled ?? false,
  };
}

/**
 * Build BatteryBmsBehavior from an AtomicBattery.
 */
export function buildBatteryBmsBehavior(bat: AtomicBattery): BatteryBmsBehavior {
  const bms = bat.bmsLogic ?? {};
  const isLithium = bat.chemistry === "lifepo4" || bat.chemistry === "lithium-ion";

  return {
    batteryId: bat.id,
    chemistry: bat.chemistry,
    minChargeTempC: bms.minChargeTempC ?? (isLithium ? 0 : -20),
    maxChargeTempC: bms.maxChargeTempC ?? 45,
    minDischargeTempC: bms.minDischargeTempC ?? (isLithium ? -20 : -40),
    hasSelfHeating: bms.hasSelfHeating ?? false,
    maxChargeCurrentA: bat.maxChargeA ?? (bat.nominalAh * (isLithium ? 0.5 : 0.2)),
  };
}

// ── Core calculation: controller output ───────────────────────────────────────

/**
 * Calculate controller output for a given MPPT input.
 *
 * This replaces calculateDcc50sOutput() and handles ALL controller types:
 * - Single MPPT: simple clipping to maxChargeCurrentA
 * - Dual-path (DCC50S, DCC30S, BCDC): full dual-path logic
 */
export function calculateControllerOutput(
  pvAmps: number,
  behavior: ChargeControllerBehavior,
  systemVoltage: number,
): ControllerOutputResult {
  const pv = Math.max(0, pvAmps);
  const hasSolar = pv > 0;
  const hasAlternator = behavior.alternatorActive && behavior.dualPath !== null;

  // ── Single-source MPPT (no dual-path) ─────────────────────────────────────
  if (!behavior.dualPath) {
    if (!hasSolar) {
      return {
        outputA: 0, outputW: 0, mode: "idle",
        mpptA: 0, dcdcA: 0, mpptShutdown: false, dcdcDisabled: true,
        modeLabel: "Idle (no solar input)",
        reasoning: "No PV current — MPPT in standby",
      };
    }
    const outputA = Math.min(behavior.maxChargeCurrentA, pv * behavior.trackingEfficiency);
    return {
      outputA: Math.round(outputA * 10) / 10,
      outputW: Math.round(outputA * systemVoltage),
      mode: "mppt_only",
      mpptA: Math.round(outputA * 10) / 10,
      dcdcA: 0,
      mpptShutdown: false,
      dcdcDisabled: true,
      modeLabel: `MPPT: ${outputA.toFixed(1)}A`,
      reasoning: `${pv.toFixed(1)}A PV → ${outputA.toFixed(1)}A after ${Math.round(behavior.trackingEfficiency * 100)}% MPPT efficiency${outputA < pv ? ` (capped at ${behavior.maxChargeCurrentA}A)` : ""}`,
    };
  }

  // ── Dual-path logic ───────────────────────────────────────────────────────
  const dp = behavior.dualPath;

  // CASE 1: No solar, alternator active → pure DC-DC
  if (!hasSolar && hasAlternator) {
    const outputA = Math.min(dp.maxOutputA, dp.maxOutputA); // full output
    return {
      outputA, outputW: outputA * systemVoltage,
      mode: "dcdc_only", mpptA: 0, dcdcA: outputA,
      mpptShutdown: false, dcdcDisabled: false,
      modeLabel: `DC-DC only: ${outputA}A (alternator)`,
      reasoning: `No solar — full ${outputA}A from alternator via DC-DC path`,
    };
  }

  // CASE 2: Solar only, no alternator → pure MPPT
  if (hasSolar && !hasAlternator) {
    const outputA = Math.min(dp.maxOutputA, pv * behavior.trackingEfficiency);
    return {
      outputA: Math.round(outputA * 10) / 10,
      outputW: Math.round(outputA * systemVoltage),
      mode: "mppt_only", mpptA: Math.round(outputA * 10) / 10, dcdcA: 0,
      mpptShutdown: false, dcdcDisabled: true,
      modeLabel: `MPPT only: ${outputA.toFixed(1)}A`,
      reasoning: `No alternator — ${pv.toFixed(1)}A solar via MPPT${outputA < pv ? `, capped at ${dp.maxOutputA}A` : ""}`,
    };
  }

  // CASE 3: Both inputs present
  if (hasSolar && hasAlternator) {
    // 3a: Strong sun (PV ≥ mpptOnlyThreshold) → MPPT only, DC-DC disabled
    if (pv >= dp.mpptOnlyThresholdA) {
      const outputA = Math.min(dp.maxOutputA, pv * behavior.trackingEfficiency);
      return {
        outputA: Math.round(outputA * 10) / 10,
        outputW: Math.round(outputA * systemVoltage),
        mode: "mppt_only", mpptA: Math.round(outputA * 10) / 10, dcdcA: 0,
        mpptShutdown: false, dcdcDisabled: true,
        modeLabel: `MPPT dominant: ${outputA.toFixed(1)}A (DC-DC disabled)`,
        reasoning: `Solar ${pv.toFixed(1)}A ≥ ${dp.mpptOnlyThresholdA}A threshold — DC-DC path disabled`,
      };
    }

    // 3b: Weak/partial sun — combined mode with shutdown logic
    const shutdownEnabled = dp.lowSolarShutdownA > 0;
    const belowShutdown = shutdownEnabled && pv < dp.lowSolarShutdownA;

    if (belowShutdown) {
      return {
        outputA: dp.dcdcFixedOutputA,
        outputW: dp.dcdcFixedOutputA * systemVoltage,
        mode: "dcdc_only", mpptA: 0, dcdcA: dp.dcdcFixedOutputA,
        mpptShutdown: true, dcdcDisabled: false,
        modeLabel: `DC-DC only: ${dp.dcdcFixedOutputA}A (MPPT shutdown — solar ${pv.toFixed(1)}A < ${dp.lowSolarShutdownA}A)`,
        reasoning: `Solar ${pv.toFixed(1)}A below ${dp.lowSolarShutdownA}A shutdown threshold`,
      };
    }

    // Combined: DC-DC fixed + MPPT
    const rawCombined = dp.dcdcFixedOutputA + (pv * behavior.trackingEfficiency);
    const outputA = Math.min(dp.maxOutputA, rawCombined);
    const dcdcA = Math.min(dp.dcdcFixedOutputA, outputA);
    const mpptA = Math.max(0, outputA - dcdcA);

    return {
      outputA: Math.round(outputA * 10) / 10,
      outputW: Math.round(outputA * systemVoltage),
      mode: "combined",
      mpptA: Math.round(mpptA * 10) / 10,
      dcdcA: Math.round(dcdcA * 10) / 10,
      mpptShutdown: false, dcdcDisabled: false,
      modeLabel: `Combined: ${dcdcA.toFixed(1)}A DC + ${mpptA.toFixed(1)}A MPPT = ${outputA.toFixed(1)}A${rawCombined > dp.maxOutputA ? " (clipped)" : ""}`,
      reasoning: shutdownEnabled
        ? `Solar ${pv.toFixed(1)}A above ${dp.lowSolarShutdownA}A shutdown, below ${dp.mpptOnlyThresholdA}A threshold — ${dp.dcdcFixedOutputA}A DC + ${(pv * behavior.trackingEfficiency).toFixed(1)}A MPPT${rawCombined > dp.maxOutputA ? `, capped at ${dp.maxOutputA}A` : ""}`
        : `Low-solar shutdown disabled — ${dp.dcdcFixedOutputA}A DC + ${(pv * behavior.trackingEfficiency).toFixed(1)}A MPPT always combined`,
    };
  }

  // No inputs
  return {
    outputA: 0, outputW: 0, mode: "idle",
    mpptA: 0, dcdcA: 0, mpptShutdown: false, dcdcDisabled: false,
    modeLabel: "Idle",
    reasoning: "No inputs active",
  };
}

// ── Inverter load calculation ─────────────────────────────────────────────────

/**
 * Calculate the parasitic load added by an inverter to the daily load profile.
 * Returns the ADDITIONAL load (Wh/day) from idle draw.
 */
export function calculateInverterParasiticWh(
  behavior: InverterBehavior,
  hoursInverterOn: number = 4, // typical hours inverter is active per day
): number {
  if (behavior.idleDrawW <= 0) return 0;
  const idleHours = Math.max(0, 24 - hoursInverterOn); // inverter at idle rest of day
  return Math.round(behavior.idleDrawW * idleHours + behavior.idleDrawW * hoursInverterOn);
}

// ── BMS temperature gating ────────────────────────────────────────────────────

/**
 * Apply BMS temperature limits to a charge value.
 * Returns 0 if charging is blocked by temperature, otherwise returns the input charge.
 */
export function applyBmsLimits(
  chargeWh: number,
  behavior: BatteryBmsBehavior,
  ambientTempC: number,
): { adjustedWh: number; blocked: boolean; reason: string | null } {
  if (behavior.hasSelfHeating) {
    // Self-heating battery handles sub-zero charging internally
    return { adjustedWh: chargeWh, blocked: false, reason: null };
  }

  if (ambientTempC < behavior.minChargeTempC) {
    return {
      adjustedWh: 0,
      blocked: true,
      reason: `Charging blocked: ambient ${ambientTempC}°C < ${behavior.minChargeTempC}°C BMS minimum. Battery needs a heater.`,
    };
  }

  if (ambientTempC > behavior.maxChargeTempC) {
    return {
      adjustedWh: 0,
      blocked: true,
      reason: `Charging blocked: ambient ${ambientTempC}°C > ${behavior.maxChargeTempC}°C BMS maximum. Battery too hot.`,
    };
  }

  return { adjustedWh: chargeWh, blocked: false, reason: null };
}

// ── Controller mode chip (for UI display) ─────────────────────────────────────

export function getControllerModeChip(result: ControllerOutputResult): {
  label: string;
  color: string;
  icon: string;
} {
  switch (result.mode) {
    case "mppt_only":
      return { label: "MPPT", color: "#22c55e", icon: "ri-sun-line" };
    case "dcdc_only":
      return { label: "DC-DC", color: "#f97316", icon: "ri-car-line" };
    case "combined":
      return { label: "Combined", color: "#c8860a", icon: "ri-flashlight-line" };
    case "idle":
      return { label: "Idle", color: "#94a3b8", icon: "ri-pause-circle-line" };
  }
}

// ── Product logic rule type (mirrors DB row) ──────────────────────────────────

export interface ProductLogicRule {
  id: string;
  product_id: string;
  logic_type: string;
  param_key: string;
  param_value: number | null;
  param_text: string | null;
  is_factory_default: boolean;
  firmware_version: string | null;
  source: string;
  confidence: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function isDualPathController(ctrl: AtomicChargeController): boolean {
  // Use capability-based detection — no string matching
  const caps = getControllerCapabilities(ctrl.controllerType);
  if (caps.hasMppt && caps.hasDcdc) return true;
  // Model name fallback for legacy/unknown type data only
  const model = (ctrl.model ?? "").toUpperCase();
  return (
    model.includes("DCC") ||
    model.includes("BCDC") ||
    model.includes("IP67") ||
    model.includes("DC-DC+MPPT") ||
    model.includes("D250")
  );
}

/** Map product_logic param_key snake_case to userSettings camelCase */
const camelToSnakeMap: Record<string, string> = {
  "absorption_voltage_12v": "absorptionVoltageV",
  "float_voltage_12v": "floatVoltageV",
  "low_solar_shutdown_a": "lowSolarShutdownA",
  "mppt_only_threshold_a": "mpptOnlyThresholdA",
};

function toCamel(snake: string): string {
  return snake.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());
}

// ── Async product logic loader ─────────────────────────────────────────────────

/**
 * Load product logic rules for a given product UUID from Supabase.
 * Returns an empty array if the product has no rules (unknown product).
 *
 * Results are cached in memory to avoid repeated DB round-trips.
 */
const productLogicCache = new Map<string, ProductLogicRule[]>();

export async function loadProductLogic(productId: string | null | undefined): Promise<ProductLogicRule[]> {
  if (!productId) return [];
  const cached = productLogicCache.get(productId);
  if (cached) return cached;

  try {
    const { supabase } = await import("@/lib/supabase");
    const { data, error } = await supabase
      .from("product_logic")
      .select("*")
      .eq("product_id", productId)
      .eq("is_factory_default", true);

    if (error || !data) return [];
    productLogicCache.set(productId, data as ProductLogicRule[]);
    return data as ProductLogicRule[];
  } catch {
    return [];
  }
}

/**
 * Load component-level user overrides from component_settings table.
 * Merges into ProductLogicRule format for unified handling.
 */
const componentSettingsCache = new Map<string, ProductLogicRule[]>();

export async function loadComponentSettings(systemId: string, componentId: string): Promise<ProductLogicRule[]> {
  const cacheKey = `${systemId}:${componentId}`;
  const cached = componentSettingsCache.get(cacheKey);
  if (cached) return cached;

  try {
    const { supabase } = await import("@/lib/supabase");
    const { data, error } = await supabase
      .from("component_settings")
      .select("*")
      .eq("system_id", systemId)
      .eq("component_id", componentId);

    if (error || !data) return [];
    // Convert component_settings rows to ProductLogicRule shape
    const rules = (data as Array<{
      id: string;
      system_id: string;
      component_id: string;
      component_category: string;
      param_key: string;
      param_value: number | null;
      param_text: string | null;
      reason: string | null;
    }>).map((row) => ({
      id: row.id,
      product_id: row.component_id,
      logic_type: "user_override",
      param_key: row.param_key,
      param_value: row.param_value,
      param_text: row.param_text,
      is_factory_default: false,
      firmware_version: null,
      source: "user_settings",
      confidence: "user_changed",
    }));

    componentSettingsCache.set(cacheKey, rules);
    return rules;
  } catch {
    return [];
  }
}

/** Invalidate component settings cache (call after saving new settings). */
export function invalidateComponentSettingsCache(systemId: string, componentId?: string): void {
  if (componentId) {
    componentSettingsCache.delete(`${systemId}:${componentId}`);
  } else {
    for (const key of componentSettingsCache.keys()) {
      if (key.startsWith(`${systemId}:`)) componentSettingsCache.delete(key);
    }
  }
}

/** Invalidate product logic cache (call after admin updates product_logic). */
export function invalidateProductLogicCache(productId?: string): void {
  if (productId) {
    productLogicCache.delete(productId);
  } else {
    productLogicCache.clear();
  }
}

// ── Re-export DCC50S compatibility aliases (for any code still using the old names) ──
// These call into the new generic engine so behavior is identical.

/** @deprecated Use calculateControllerOutput() with a ChargeControllerBehavior instead. */
export function calculateDcc50sOutput(
  pvAmps: number,
  config: {
    maxChargeA: number;
    mpptOnlyThresholdA: number;
    lowSolarShutdownA: number;
    alternatorActive: boolean;
    solarActive: boolean;
  },
  systemVoltage: number,
): ControllerOutputResult {
  const behavior: ChargeControllerBehavior = {
    controllerId: "dcc50s-compat",
    brand: "Renogy",
    model: "DCC50S",
    maxChargeCurrentA: config.maxChargeA,
    mpptStartupVoltageAboveBatteryV: 5,
    trackingEfficiency: 0.97,
    maxPvVoltageV: null,
    chargeCurve: { absorptionVoltageV: 14.4, floatVoltageV: 13.6, tailCurrentPct: 2, rebulkVoltageOffsetV: 0.4 },
    dualPath: {
      maxOutputA: config.maxChargeA,
      mpptOnlyThresholdA: config.mpptOnlyThresholdA,
      dcdcFixedOutputA: Math.floor(config.maxChargeA / 2),
      lowSolarShutdownA: config.lowSolarShutdownA,
    },
    alternatorActive: config.alternatorActive,
    confidence: "verified",
  };
  const pvInput = config.solarActive ? pvAmps : 0;
  return calculateControllerOutput(pvInput, behavior, systemVoltage);
}