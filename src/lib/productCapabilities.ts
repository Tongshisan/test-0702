/**
 * productCapabilities.ts
 *
 * Core types for the capability-based product model.
 * Replaces the 70-column products table with a flexible capability + spec system.
 */

// ── Capability Taxonomy — what a device DOES ─────────────────────────────
export type ProductCapability =
  | "battery_storage"
  | "solar_generation"
  | "ac_inversion"
  | "mppt_charging"
  | "dc_dc_charging"
  | "ac_charging"
  | "shore_passthrough"
  | "power_assist"
  | "bluetooth"
  | "bluetooth_bms"
  | "bluetooth_gateway"
  | "battery_management"
  | "dual_battery_charging"
  | "smart_alternator_compatible"
  | "monitoring"
  | "monitoring_hub"
  | "shunt"
  | "accessory"
  | "app_compatible"
  | "ve_bus"
  | "ve_direct"
  | "can_bus"
  | "wifi"
  | "cig_socket"
  | "usb_a"
  | "usb_c"
  | "wireless_charging"
  | "remote_panel"
  | "generator_control"
  | "auto_start"
  | "transfer_switch"
  | "lvd"
  | "surge_protection"
  | "temperature_sensor"
  | "heat_pads"
  | "rj45"
  | "rs485"
  | "dry_contact"
  | "portable_power_station"
  | "integrated_system"
  | "ac_charger";

export const PRIMARY_CATEGORY_MAP: Record<string, ProductCapability[]> = {
  battery: ["battery_storage"],
  solar_panel: ["solar_generation"],
  inverter: ["ac_inversion"],
  mppt_charger: ["mppt_charging"],
  dc_dc_charger: ["dc_dc_charging"],
  monitoring: ["monitoring", "shunt"],
  accessory: ["accessory"],
  integrated_system: ["portable_power_station", "integrated_system"],
  power_station: ["portable_power_station"],
  ac_charger: ["ac_charging"],
};

export const CAPABILITY_LABELS: Record<ProductCapability, { label: string; icon: string; color: string }> = {
  battery_storage: { label: "Power Storage", icon: "ri-battery-2-charge-line", color: "var(--color-success)" },
  solar_generation: { label: "Solar", icon: "ri-sun-line", color: "var(--color-warning)" },
  ac_inversion: { label: "Power Output", icon: "ri-flashlight-line", color: "var(--color-warning)" },
  mppt_charging: { label: "Charging", icon: "ri-cpu-line", color: "var(--color-success)" },
  dc_dc_charging: { label: "Alternator charging", icon: "ri-car-line", color: "var(--color-ink-muted)" },
  ac_charging: { label: "AC Charging", icon: "ri-plug-2-line", color: "var(--color-success)" },
  shore_passthrough: { label: "Shore Pass", icon: "ri-arrow-left-right-line", color: "var(--color-ink-muted)" },
  power_assist: { label: "PowerAssist", icon: "ri-flashlight-fill", color: "var(--color-warning)" },
  bluetooth: { label: "Bluetooth", icon: "ri-bluetooth-line", color: "var(--color-primary)" },
  bluetooth_bms: { label: "BT BMS", icon: "ri-bluetooth-line", color: "var(--color-primary)" },
  bluetooth_gateway: { label: "BT Gateway", icon: "ri-bluetooth-line", color: "var(--color-primary)" },
  battery_management: { label: "BMS", icon: "ri-shield-check-line", color: "var(--color-success)" },
  dual_battery_charging: { label: "Dual Batt", icon: "ri-battery-2-charge-line", color: "var(--color-success)" },
  smart_alternator_compatible: { label: "Smart Alt", icon: "ri-car-line", color: "var(--color-ink-muted)" },
  monitoring: { label: "Monitor", icon: "ri-dashboard-line", color: "var(--color-learn)" },
  monitoring_hub: { label: "Hub", icon: "ri-server-line", color: "var(--color-learn)" },
  shunt: { label: "Shunt", icon: "ri-flashlight-line", color: "var(--color-warning)" },
  accessory: { label: "Accessory", icon: "ri-puzzle-line", color: "var(--color-ink-muted)" },
  app_compatible: { label: "App", icon: "ri-smartphone-line", color: "var(--color-primary)" },
  ve_bus: { label: "VE.Bus", icon: "ri-exchange-line", color: "var(--color-primary)" },
  ve_direct: { label: "VE.Direct", icon: "ri-exchange-line", color: "var(--color-primary)" },
  can_bus: { label: "CAN Bus", icon: "ri-exchange-line", color: "var(--color-primary)" },
  wifi: { label: "WiFi", icon: "ri-wifi-line", color: "var(--color-primary)" },
  cig_socket: { label: "12V Socket", icon: "ri-plug-line", color: "var(--color-ink-muted)" },
  usb_a: { label: "USB-A", icon: "ri-usb-line", color: "var(--color-ink-muted)" },
  usb_c: { label: "USB-C", icon: "ri-usb-line", color: "var(--color-ink-muted)" },
  wireless_charging: { label: "Wireless", icon: "ri-wireless-charging-line", color: "var(--color-ink-muted)" },
  remote_panel: { label: "Remote", icon: "ri-remote-control-line", color: "var(--color-ink-muted)" },
  generator_control: { label: "Gen Control", icon: "ri-settings-3-line", color: "var(--color-ink-muted)" },
  auto_start: { label: "Auto-start", icon: "ri-play-circle-line", color: "var(--color-ink-muted)" },
  transfer_switch: { label: "Transfer", icon: "ri-arrow-left-right-line", color: "var(--color-ink-muted)" },
  lvd: { label: "LVD", icon: "ri-shield-check-line", color: "var(--color-success)" },
  surge_protection: { label: "Surge", icon: "ri-shield-check-line", color: "var(--color-success)" },
  temperature_sensor: { label: "Temp", icon: "ri-thermometer-line", color: "var(--color-warning)" },
  heat_pads: { label: "Heat", icon: "ri-fire-line", color: "var(--color-warning)" },
  rj45: { label: "RJ45", icon: "ri-usb-line", color: "var(--color-ink-muted)" },
  rs485: { label: "RS485", icon: "ri-usb-line", color: "var(--color-ink-muted)" },
  dry_contact: { label: "Dry Contact", icon: "ri-switch-line", color: "var(--color-ink-muted)" },
  portable_power_station: { label: "Power Station", icon: "ri-function-line", color: "var(--color-warning)" },
  integrated_system: { label: "All-in-One", icon: "ri-function-line", color: "var(--color-warning)" },
  ac_charger: { label: "AC Charger", icon: "ri-plug-2-line", color: "var(--color-success)" },
};

// ── Product with capabilities (unified search result) ────────────────────
export interface ProductSpec {
  spec_key: string;
  spec_value: number | null;
  spec_text: string | null;
  unit: string | null;
}

export interface ProductWithCapabilities {
  id: string;
  brand: string;
  model_name: string;
  slug?: string;
  category: string;
  tier: string;
  price_aud: number | null;
  image_url: string | null;
  capabilities: ProductCapability[];
  specs: ProductSpec[];
  discontinued: boolean;
}

// ── Connection direction ────────────────────────────────────────────────────
export type ConnectionDirection = "a_to_b" | "b_to_a" | "bidirectional";

// ── Connection types (with your requested recommended_alternative_for) ───
export type ProductConnectionType =
  | "requires"
  | "compatible_with"
  | "replaces"
  | "not_compatible_with"
  | "requires_dongle_for"
  | "recommended_alternative_for";

export interface ProductConnection {
  id: string;
  product_a_id: string;
  product_b_id: string;
  connection_type: ProductConnectionType;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export const CONNECTION_LABELS: Record<ProductConnectionType, { label: string; icon: string; severity: "error" | "warn" | "info" | "success" }> = {
  requires: { label: "Requires", icon: "ri-link", severity: "info" },
  compatible_with: { label: "Works with", icon: "ri-check-double-line", severity: "success" },
  replaces: { label: "Replaces", icon: "ri-arrow-right-line", severity: "info" },
  not_compatible_with: { label: "Not compatible", icon: "ri-forbid-line", severity: "error" },
  requires_dongle_for: { label: "Needs dongle", icon: "ri-usb-line", severity: "warn" },
  recommended_alternative_for: { label: "Try instead", icon: "ri-lightbulb-line", severity: "warn" },
};

// ── Ecosystem compatibility check result ───────────────────────────────────
export interface EcosystemWarning {
  type: ProductConnectionType;
  targetProduct: { id: string; brand: string; model_name: string };
  message: string;
  severity: "error" | "warn" | "info" | "success";
}

// ── Capability badge display helpers ─────────────────────────────────────
export function getCapabilityBadges(
  capabilities: ProductCapability[],
  specs: ProductSpec[],
): Array<{ cap: ProductCapability; label: string; icon: string; color: string; detail?: string }> {
  const result: Array<{ cap: ProductCapability; label: string; icon: string; color: string; detail?: string }> = [];

  // Feature-only capabilities are product traits, not core functions — skip them from badges
  // so cards show what the device DOES, not every feature it has.
  const SKIP_BADGE_CAPS = new Set<ProductCapability>([
    "shore_passthrough",
    "power_assist",
    "bluetooth",
    "bluetooth_bms",
    "bluetooth_gateway",
    "app_compatible",
    "wifi",
    "ve_bus",
    "ve_direct",
    "can_bus",
    "cig_socket",
    "usb_a",
    "usb_c",
    "wireless_charging",
    "remote_panel",
    "generator_control",
    "auto_start",
    "transfer_switch",
    "lvd",
    "surge_protection",
    "temperature_sensor",
    "heat_pads",
    "rj45",
    "rs485",
    "dry_contact",
    "battery_management",
    "dual_battery_charging",
    "smart_alternator_compatible",
    "monitoring_hub",
    "accessory",
  ]);

  // Detect dual-function charger (e.g. Renogy DCC50S — MPPT solar + DC-DC in one unit)
  // Show it as a single "Dual MPPT + DC-DC" badge instead of two separate ones
  const hasMppt = capabilities.includes("mppt_charging");
  const hasDcDc = capabilities.includes("dc_dc_charging");
  const dualCharger = hasMppt && hasDcDc;

  for (const cap of capabilities) {
    if (SKIP_BADGE_CAPS.has(cap)) continue;

    const meta = CAPABILITY_LABELS[cap];
    if (!meta) continue;

    // Skip mppt_charging and dc_dc_charging individually if it's a dual charger —
    // we'll add the combined badge below
    if (dualCharger && (cap === "mppt_charging" || cap === "dc_dc_charging")) continue;

    let detail: string | undefined;

    // Add spec detail for power devices
    if (cap === "battery_storage") {
      const ah = specs.find((s) => s.spec_key === "capacity_ah")?.spec_value;
      if (ah) detail = `${ah}Ah`;
    }
    if (cap === "ac_inversion") {
      const w = specs.find((s) => s.spec_key === "continuous_watts")?.spec_value;
      if (w) detail = `${w}W`;
    }
    if (cap === "ac_charging") {
      // Inverter-charger / all-in-one: show the charger output amps prominently
      const chargeA = specs.find((s) => s.spec_key === "charger_current")?.spec_value
        ?? specs.find((s) => s.spec_key === "max_charge_current")?.spec_value
        ?? specs.find((s) => s.spec_key === "mppt_charge_current")?.spec_value;
      if (chargeA) detail = `${chargeA}A`;
    }
    if (cap === "mppt_charging") {
      const a = specs.find((s) => s.spec_key === "mppt_charge_current")?.spec_value;
      if (a) detail = `${a}A`;
    }
    if (cap === "dc_dc_charging") {
      const a = specs.find((s) => s.spec_key === "output_current")?.spec_value;
      if (a) detail = `${a}A`;
    }
    if (cap === "solar_generation") {
      const w = specs.find((s) => s.spec_key === "watt_peak")?.spec_value;
      if (w) detail = `${w}W`;
    }

    result.push({ cap, label: meta.label, icon: meta.icon, color: meta.color, detail });
  }

  // Add combined dual charger badge at the start (highest priority)
  if (dualCharger) {
    const mpptA = specs.find((s) => s.spec_key === "mppt_charge_current")?.spec_value;
    const dcDcA = specs.find((s) => s.spec_key === "output_current")?.spec_value;
    const detail = mpptA || dcDcA ? `${mpptA ?? dcDcA}A` : undefined;
    result.unshift({
      cap: "mppt_charging",
      label: "Dual MPPT + DC-DC",
      icon: "ri-charging-pile-2-line",
      color: "var(--color-success)",
      detail,
    });
  }

  return result;
}

// ── Search: extract primary capability for grouping ───────────────────────
export function getPrimaryCapability(caps: ProductCapability[]): ProductCapability | null {
  const priority = [
    "battery_storage",
    "ac_inversion",
    "mppt_charging",
    "dc_dc_charging",
    "solar_generation",
    "monitoring",
    "shunt",
    "accessory",
  ];
  for (const p of priority) {
    if (caps.includes(p)) return p;
  }
  return caps[0] ?? null;
}

// ── Search: filter capabilities by type ──────────────────────────────────
export function hasAnyCapability(
  capabilities: ProductCapability[],
  targets: ProductCapability[],
): boolean {
  return targets.some((t) => capabilities.includes(t));
}

export function hasAllCapabilities(
  capabilities: ProductCapability[],
  targets: ProductCapability[],
): boolean {
  return targets.every((t) => capabilities.includes(t));
}

// ── Ecosystem compatibility engine ───────────────────────────────────────
export function checkEcosystemCompatibility(
  product: ProductWithCapabilities,
  inventoryProducts: ProductWithCapabilities[],
): EcosystemWarning[] {
  const warnings: EcosystemWarning[] = [];

  // Note: This is a client-side check using known patterns.
  // Full graph queries go to the search-products edge function.

  // Rule: Renogy One Core requires bluetooth devices
  if (product.brand.toLowerCase() === "renogy" && product.model_name.toLowerCase().includes("one core")) {
    const nonBtDevices = inventoryProducts.filter(
      (p) => !p.capabilities.includes("bluetooth") && !p.capabilities.includes("bluetooth_bms"),
    );
    for (const other of nonBtDevices) {
      warnings.push({
        type: "requires",
        targetProduct: { id: other.id, brand: other.brand, model_name: other.model_name },
        message: `Renogy One Core only supports Bluetooth-enabled devices. ${other.brand} ${other.model_name} lacks Bluetooth — it won't appear in the app.`,
        severity: "warn",
      });
    }
  }

  // Rule: Victron VE.Bus needs VE.Bus compatible
  if (product.capabilities.includes("ve_bus")) {
    const nonVeBus = inventoryProducts.filter(
      (p) => !p.capabilities.includes("ve_bus") && !p.capabilities.includes("ve_direct") && !p.capabilities.includes("can_bus"),
    );
    for (const other of nonVeBus) {
      if (other.capabilities.includes("battery_storage") || other.capabilities.includes("ac_inversion")) {
        warnings.push({
          type: "compatible_with",
          targetProduct: { id: other.id, brand: other.brand, model_name: other.model_name },
          message: `VE.Bus device — works best with other VE.Bus, VE.Direct, or CAN Bus devices for full monitoring integration.`,
          severity: "info",
        });
      }
    }
  }

  // Rule: Multi-function device capability hints
  const hybridCount = [
    "battery_storage",
    "ac_inversion",
    "mppt_charging",
    "dc_dc_charging",
    "ac_charging",
  ].filter((c) => product.capabilities.includes(c as ProductCapability)).length;

  if (hybridCount >= 3) {
    warnings.push({
      type: "compatible_with",
      targetProduct: { id: product.id, brand: product.brand, model_name: product.model_name },
      message: `All-in-one device — simplifies wiring but limits modularity. If one part fails, the whole unit is affected.`,
      severity: "info",
    });
  }

  return warnings;
}

// ── Helper: get key spec value ─────────────────────────────────────────────
export function getSpecValue(specs: ProductSpec[], key: string): number | null {
  return specs.find((s) => s.spec_key === key)?.spec_value ?? null;
}

export function getSpecText(specs: ProductSpec[], key: string): string | null {
  return specs.find((s) => s.spec_key === key)?.spec_text ?? null;
}