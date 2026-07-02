/**
 * portSchema.ts
 *
 * Physical port schemas for every component type.
 * Defines which terminals exist on each device, including shared/common negatives.
 * Used by the wiring diagram and physical graph builder to show correct terminals.
 */

import type { PortSchema, ChargeControllerType, InverterType } from "@/lib/atomicComponents";

// ── Charge Controller Port Schemas ──────────────────────────────────────

export const MPPT_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "pv_pos", label: "PV+", group: "pv", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" },
  ],
  negative: [
    { id: "pv_neg", label: "PV-", group: "pv", direction: "input" },
    { id: "batt_neg", label: "BATT-", group: "batt", direction: "output" },
  ],
};

export const MPPT_DUAL_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "pv1_pos", label: "PV1+", group: "pv1", direction: "input" },
    { id: "pv2_pos", label: "PV2+", group: "pv2", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" },
  ],
  negative: [
    { id: "pv1_neg", label: "PV1-", group: "pv1", direction: "input" },
    { id: "pv2_neg", label: "PV2-", group: "pv2", direction: "input" },
    { id: "batt_neg", label: "BATT-", group: "batt", direction: "output" },
  ],
};

export const PWM_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "pv_pos", label: "PV+", group: "pv", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" },
  ],
  negative: [
    { id: "pv_neg", label: "PV-", group: "pv", direction: "input" },
    { id: "batt_neg", label: "BATT-", group: "batt", direction: "output" },
  ],
};

/** DCC50S, DCC30S — common negative for all inputs */
export const MPPT_DCDC_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "pv_pos", label: "PV+", group: "pv", direction: "input" },
    { id: "alt_pos", label: "ALT+", group: "alt", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" },
  ],
  negative: [
    { id: "common_neg", label: "NEG", group: "batt", direction: "output" },
  ],
  sharedNegative: true,
  portGroups: [
    { id: "common_neg", portIds: ["common_neg"] },
  ],
};

/** Manager30 — MPPT + DC-DC + AC charger */
export const MPPT_DCDC_AC_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "pv_pos", label: "PV+", group: "pv", direction: "input" },
    { id: "alt_pos", label: "ALT+", group: "alt", direction: "input" },
    { id: "ac_in", label: "AC IN", group: "ac_in", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" },
  ],
  negative: [
    { id: "common_neg", label: "NEG", group: "batt", direction: "output" },
  ],
  sharedNegative: true,
  portGroups: [
    { id: "common_neg", portIds: ["common_neg"] },
  ],
};

/** MPPT + AC charger (no DC-DC) */
export const MPPT_AC_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "pv_pos", label: "PV+", group: "pv", direction: "input" },
    { id: "ac_in", label: "AC IN", group: "ac_in", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" },
  ],
  negative: [
    { id: "pv_neg", label: "PV-", group: "pv", direction: "input" },
    { id: "batt_neg", label: "BATT-", group: "batt", direction: "output" },
  ],
};

/** MPPT + AC charger + inverter (3-in-1: Victron MultiPlus with MPPT) */
export const MPPT_AC_INV_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "pv_pos", label: "PV+", group: "pv", direction: "input" },
    { id: "ac_in", label: "AC IN", group: "ac_in", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "bidirectional" },
    { id: "ac_out", label: "AC OUT", group: "ac_out", direction: "output" },
  ],
  negative: [
    { id: "pv_neg", label: "PV-", group: "pv", direction: "input" },
    { id: "batt_neg", label: "BATT-", group: "batt", direction: "bidirectional" },
    { id: "ac_out_neutral", label: "AC OUT N", group: "ac_out", direction: "output" },
  ],
};

/** DC-DC only (standalone alternator charger) */
export const DCDC_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "alt_pos", label: "ALT+", group: "alt", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" },
  ],
  negative: [
    { id: "alt_neg", label: "ALT-", group: "alt", direction: "input" },
    { id: "batt_neg", label: "BATT-", group: "batt", direction: "output" },
  ],
};

/** DC-DC + AC charger (vehicle + shore) */
export const DCDC_AC_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "alt_pos", label: "ALT+", group: "alt", direction: "input" },
    { id: "ac_in", label: "AC IN", group: "ac_in", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" },
  ],
  negative: [
    { id: "alt_neg", label: "ALT-", group: "alt", direction: "input" },
    { id: "batt_neg", label: "BATT-", group: "batt", direction: "output" },
  ],
};

/** Standalone AC charger */
export const AC_CHARGER_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "ac_in", label: "AC IN", group: "ac_in", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "output" },
  ],
  negative: [
    { id: "batt_neg", label: "BATT-", group: "batt", direction: "output" },
  ],
};

/** Power hub — everything in one */
export const POWER_HUB_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "pv_pos", label: "PV+", group: "pv", direction: "input" },
    { id: "alt_pos", label: "ALT+", group: "alt", direction: "input" },
    { id: "ac_in", label: "AC IN", group: "ac_in", direction: "input" },
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "bidirectional" },
    { id: "ac_out", label: "AC OUT", group: "ac_out", direction: "output" },
  ],
  negative: [
    { id: "common_neg", label: "NEG", group: "batt", direction: "bidirectional" },
  ],
  sharedNegative: true,
  portGroups: [
    { id: "common_neg", portIds: ["common_neg"] },
  ],
};

// ── Inverter Port Schemas ───────────────────────────────────────────────

export const INVERTER_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "dc_pos", label: "DC+", group: "dc", direction: "input" },
    { id: "ac_out", label: "AC OUT", group: "ac_out", direction: "output" },
  ],
  negative: [
    { id: "dc_neg", label: "DC-", group: "dc", direction: "input" },
    { id: "ac_out_neutral", label: "AC OUT N", group: "ac_out", direction: "output" },
  ],
};

export const INVERTER_CHARGER_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "dc_pos", label: "DC+", group: "dc", direction: "bidirectional" },
    { id: "ac_in", label: "AC IN", group: "ac_in", direction: "input" },
    { id: "ac_out", label: "AC OUT", group: "ac_out", direction: "output" },
  ],
  negative: [
    { id: "dc_neg", label: "DC-", group: "dc", direction: "bidirectional" },
    { id: "ac_in_neutral", label: "AC IN N", group: "ac_in", direction: "input" },
    { id: "ac_out_neutral", label: "AC OUT N", group: "ac_out", direction: "output" },
  ],
};

// ── Battery Port Schema ─────────────────────────────────────────────────

export const BATTERY_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "batt_pos", label: "BATT+", group: "batt", direction: "bidirectional" },
  ],
  negative: [
    { id: "batt_neg", label: "BATT-", group: "batt", direction: "bidirectional" },
  ],
};

// ── Busbar Port Schema ──────────────────────────────────────────────────

export const BUSBAR_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "batt_pos", label: "From Battery", group: "battery", direction: "input" },
    { id: "dist_1", label: "Dist 1", group: "dist", direction: "output" },
    { id: "dist_2", label: "Dist 2", group: "dist", direction: "output" },
    { id: "dist_3", label: "Dist 3", group: "dist", direction: "output" },
    { id: "dist_4", label: "Dist 4", group: "dist", direction: "output" },
    { id: "dist_5", label: "Dist 5", group: "dist", direction: "output" },
    { id: "dist_6", label: "Dist 6", group: "dist", direction: "output" },
  ],
  negative: [
    { id: "batt_neg", label: "From Battery", group: "battery", direction: "input" },
    { id: "dist_1", label: "Dist 1", group: "dist", direction: "output" },
    { id: "dist_2", label: "Dist 2", group: "dist", direction: "output" },
    { id: "dist_3", label: "Dist 3", group: "dist", direction: "output" },
    { id: "dist_4", label: "Dist 4", group: "dist", direction: "output" },
    { id: "dist_5", label: "Dist 5", group: "dist", direction: "output" },
    { id: "dist_6", label: "Dist 6", group: "dist", direction: "output" },
  ],
};

// ── Combiner Box Port Schema ────────────────────────────────────────────

export const COMBINER_PORT_SCHEMA: PortSchema = {
  positive: [
    { id: "string_1_pos", label: "String 1+", group: "in", direction: "input" },
    { id: "string_2_pos", label: "String 2+", group: "in", direction: "input" },
    { id: "string_3_pos", label: "String 3+", group: "in", direction: "input" },
    { id: "string_4_pos", label: "String 4+", group: "in", direction: "input" },
    { id: "combined_pos", label: "Combined+", group: "out", direction: "output" },
  ],
  negative: [
    { id: "common_neg", label: "NEG", group: "batt", direction: "output" },
  ],
  sharedNegative: true,
  portGroups: [
    { id: "common_neg", portIds: ["common_neg"] },
  ],
};

// ── Port Schema Lookup ──────────────────────────────────────────────────

/**
 * Get the canonical port schema for a charge controller type.
 * Returns the default schema — products can override with their own port_spec.
 */
export function getChargeControllerPortSchema(type: ChargeControllerType): PortSchema {
  switch (type) {
    case "mppt": return MPPT_PORT_SCHEMA;
    case "mppt_dual": return MPPT_DUAL_PORT_SCHEMA;
    case "pwm": return PWM_PORT_SCHEMA;
    case "mppt_dcdc": return MPPT_DCDC_PORT_SCHEMA;
    case "mppt_dcdc_ac": return MPPT_DCDC_AC_PORT_SCHEMA;
    case "mppt_ac": return MPPT_AC_PORT_SCHEMA;
    case "mppt_ac_inv": return MPPT_AC_INV_PORT_SCHEMA;
    case "dcdc": return DCDC_PORT_SCHEMA;
    case "dcdc_ac": return DCDC_AC_PORT_SCHEMA;
    case "ac_charger": return AC_CHARGER_PORT_SCHEMA;
    case "power_hub": return POWER_HUB_PORT_SCHEMA;
    case "other": return MPPT_PORT_SCHEMA;
  }
}

/**
 * Get the canonical port schema for an inverter type.
 */
export function getInverterPortSchema(type: InverterType): PortSchema {
  switch (type) {
    case "inverter": return INVERTER_PORT_SCHEMA;
    case "inverter_charger": return INVERTER_CHARGER_PORT_SCHEMA;
    case "power_hub": return POWER_HUB_PORT_SCHEMA;
  }
}

/**
 * Get the canonical port schema for a battery.
 */
export function getBatteryPortSchema(): PortSchema {
  return BATTERY_PORT_SCHEMA;
}

/**
 * Get the canonical port schema for a busbar.
 */
export function getBusbarPortSchema(): PortSchema {
  return BUSBAR_PORT_SCHEMA;
}

/**
 * Get the canonical port schema for a combiner box.
 */
export function getCombinerPortSchema(): PortSchema {
  return COMBINER_PORT_SCHEMA;
}