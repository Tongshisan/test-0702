/**
 * compatibilityEngine.ts
 *
 * Client-side compatibility inference engine for off-grid systems.
 *
 * What it does:
 *  1. Maps monitoring preferences → required device capabilities
 *  2. Flags known bad combos (Renogy 500A shunt + app monitoring, etc.)
 *  3. Checks voltage compatibility
 *  4. Brand ecosystem compatibility
 *  5. Redundancy / overlapping device detection
 *
 * Used by AIComponentBuilder (before generating recommendations) and
 * HealthCheckCopilot (during system audit).
 */

import type { AtomicInventory, AtomicBattery, AtomicSolarArray, AtomicChargeController, AtomicInverter, AtomicDcdcCharger, AtomicMonitoringDevice } from "@/lib/atomicComponents";
import type { ProductCapability } from "@/lib/productCapabilities";

// ── Types ──────────────────────────────────────────────────────────────────

export type MonitoringPreference = "app_simple" | "app_networked" | "physical_display" | "none";
export type BudgetTier = "budget" | "mid" | "premium";

export interface CompatWarning {
  id: string;
  type: "error" | "warn" | "info";
  title: string;
  message: string;
  /** The device causing the issue (brand + model) */
  device: string;
  /** Suggestion for what to use instead */
  alternative?: string;
  /** Capability the device lacks */
  missingCapability?: ProductCapability;
  /** What the user should do */
  action: "replace" | "add_dongle" | "accept_risk" | "add_device" | "confirm";
}

export interface CompatReport {
  warnings: CompatWarning[];
  /** Products that are fundamentally incompatible */
  errors: CompatWarning[];
  /** Products that need attention but work */
  warnings_: CompatWarning[];
  /** Informational notes */
  notes: CompatWarning[];
  /** Summary for display */
  summary: string;
  /** Whether the system is buildable as-is */
  isBuildable: boolean;
}

// ── Capability → monitoring style mapping ─────────────────────────────────

/** Which capabilities satisfy each monitoring preference */
const MONITORING_REQUIRED_CAPABILITIES: Record<MonitoringPreference, ProductCapability[]> = {
  app_simple: ["bluetooth", "bluetooth_bms", "ve_direct", "wifi", "app_compatible"],
  app_networked: ["bluetooth", "bluetooth_bms", "bluetooth_gateway", "ve_bus", "can_bus", "wifi"],
  physical_display: ["monitoring", "shunt", "remote_panel"],
  none: [],
};

/** Capabilities that indicate a device CAN provide app-based monitoring */
const APP_MONITORING_CAPABILITIES: ProductCapability[] = [
  "bluetooth", "bluetooth_bms", "bluetooth_gateway",
  "ve_direct", "ve_bus", "can_bus", "wifi", "app_compatible",
];

// ── Known product-specific rules ──────────────────────────────────────────

interface KnownProductRule {
  /** Match by brand + model substring */
  brand: string;
  modelContains: string;
  /** What this product actually supports (override inferred capabilities) */
  actualCapabilities: ProductCapability[];
  /** Hard constraints this product imposes */
  constraints: string[];
  /** Human-readable note */
  note: string;
}

const KNOWN_PRODUCT_RULES: KnownProductRule[] = [
  {
    brand: "renogy",
    modelContains: "shunt 500",
    actualCapabilities: ["monitoring", "shunt"],
    constraints: ["NO_BLUETOOTH", "NO_APP"],
    note: "Renogy 500A Battery Monitor (RMS-DT) is wired display only — no Bluetooth, no app. For app monitoring use the Battery Shunt 300.",
  },
  {
    brand: "renogy",
    modelContains: "shunt 300",
    actualCapabilities: ["monitoring", "shunt", "bluetooth", "app_compatible"],
    constraints: [],
    note: "Renogy 300A SmartShunt has built-in Bluetooth for the Renogy DC Home app.",
  },
  {
    brand: "renogy",
    modelContains: "one core",
    actualCapabilities: ["monitoring", "monitoring_hub", "bluetooth", "bluetooth_gateway", "wifi"],
    constraints: ["REQUIRES_BT_DEVICES"],
    note: "Renogy One Core only monitors Bluetooth-enabled devices. Non-BT devices won't appear.",
  },
  {
    brand: "renogy",
    modelContains: "m1",
    actualCapabilities: ["monitoring", "monitoring_hub", "bluetooth", "bluetooth_gateway", "can_bus"],
    constraints: ["NO_SMART_SHUNT"],
    note: "Renogy M1 does not support the Smart Shunt. Use BT batteries with built-in BMS instead.",
  },
  {
    brand: "renogy",
    modelContains: "smart distribution",
    actualCapabilities: ["monitoring", "app_compatible", "bluetooth", "wifi"],
    constraints: [],
    note: "Renogy Smart Distribution Box is compatible with Renogy ONE Core and the Renogy DC Home app via Bluetooth/WiFi.",
  },
  {
    brand: "renogy",
    modelContains: "rshcb",
    actualCapabilities: ["monitoring", "app_compatible", "bluetooth", "wifi"],
    constraints: [],
    note: "Renogy Smart Distribution Box (RSHCB) supports the Renogy ONE Core and Renogy DC Home app.",
  },
  {
    brand: "victron",
    modelContains: "bmv-712",
    actualCapabilities: ["monitoring", "shunt", "ve_direct", "remote_panel"],
    constraints: [],
    note: "Victron BMV-712 has physical display + VE.Direct port. Add VE.Direct BT dongle for app monitoring.",
  },
  {
    brand: "victron",
    modelContains: "smartshunt",
    actualCapabilities: ["monitoring", "shunt", "bluetooth", "ve_direct", "app_compatible"],
    constraints: [],
    note: "Victron SmartShunt has built-in Bluetooth for VictronConnect app + VE.Direct for GX integration.",
  },
  {
    brand: "victron",
    modelContains: "bmv-702",
    actualCapabilities: ["monitoring", "shunt", "ve_direct", "remote_panel"],
    constraints: [],
    note: "Victron BMV-702 has physical display + VE.Direct. Add dongle for Bluetooth.",
  },
  {
    brand: "victron",
    modelContains: "cerbo",
    actualCapabilities: ["monitoring", "monitoring_hub", "bluetooth", "wifi", "ve_bus", "ve_direct", "can_bus"],
    constraints: ["VICTRON_ECOSYSTEM_ONLY"],
    note: "Cerbo GX connects Victron devices via VE.Bus/VE.Direct/CAN. Non-Victron devices need third-party integrations.",
  },
];

// ── Brand ecosystem compatibility ─────────────────────────────────────────

interface EcosystemRule {
  brands: string[];
  note: string;
  severity: "warn" | "info";
}

const ECOSYSTEM_RULES: EcosystemRule[] = [
  { brands: ["victron", "renogy"], note: "Victron and Renogy use different monitoring apps (VictronConnect vs Renogy DC Home). You'll need to check two apps for system status.", severity: "warn" },
  { brands: ["victron", "redarc"], note: "VictronConnect and RedVision are separate apps. Consider unifying under one ecosystem for simpler monitoring.", severity: "info" },
  { brands: ["renogy", "enerdrive"], note: "Renogy DC Home and Enerdrive ePRO apps are separate. Mixed monitoring means checking two apps.", severity: "warn" },
  { brands: ["victron", "enerdrive"], note: "Victron and Enerdrive use separate monitoring. VictronConnect vs ePRO — different dashboards.", severity: "info" },
];

// ── Brand → ecosystem app ─────────────────────────────────────────────────

const BRAND_APP: Record<string, string> = {
  "renogy": "Renogy DC Home",
  "victron": "VictronConnect / VRM",
  "redarc": "RedVision",
  "enerdrive": "ePRO",
  "kings": "Kings App",
  "ecoflow": "EcoFlow App",
  "bluetti": "Bluetti App",
};

// ── Helpers ───────────────────────────────────────────────────────────────

function brandKey(brand: string): string {
  return brand.toLowerCase().trim();
}

function matchesKnownRule(brand: string, model: string): KnownProductRule | null {
  const bk = brandKey(brand);
  const mk = model.toLowerCase();
  for (const rule of KNOWN_PRODUCT_RULES) {
    if (bk === rule.brand && mk.includes(rule.modelContains)) {
      return rule;
    }
  }
  return null;
}

/** Get the effective capabilities for a device, applying known product overrides */
function getEffectiveCapabilities(
  brand: string,
  model: string,
  defaultCapabilities: ProductCapability[],
): ProductCapability[] {
  const rule = matchesKnownRule(brand, model);
  if (rule) return rule.actualCapabilities;
  return defaultCapabilities;
}

function hasAnyCap(caps: ProductCapability[], targets: ProductCapability[]): boolean {
  return targets.some((t) => caps.includes(t));
}

// ── Capability lookup from inventory items (best-effort) ──────────────────

function inferBatteryCapabilities(b: AtomicBattery): ProductCapability[] {
  const caps: ProductCapability[] = ["battery_storage"];
  if (b.chemistry === "lifepo4") caps.push("battery_management");

  // Brand-based inference for Bluetooth BMS
  const bk = brandKey(b.brand ?? "");
  const mk = (b.model ?? "").toLowerCase();

  if (bk === "renogy" && (mk.includes("smart") || mk.includes("bt") || mk.includes("bluetooth"))) {
    caps.push("bluetooth_bms", "bluetooth", "app_compatible");
  }
  if (bk === "victron" && mk.includes("smart")) {
    caps.push("bluetooth_bms", "bluetooth");
  }
  if (bk === "battle born" && mk.includes("heated")) {
    caps.push("heat_pads", "temperature_sensor");
  }

  return caps;
}

function inferSolarCapabilities(): ProductCapability[] {
  return ["solar_generation"];
}

function inferControllerCapabilities(c: AtomicChargeController): ProductCapability[] {
  const caps: ProductCapability[] = ["mppt_charging"];
  const bk = brandKey(c.brand ?? "");
  const mk = (c.model ?? "").toLowerCase();

  if (bk === "renogy" && mk.includes("rover")) {
    caps.push("rs485");
    if (mk.includes("elite")) caps.push("bluetooth", "app_compatible");
  }
  if (bk === "renogy" && mk.includes("dcc")) {
    caps.push("dc_dc_charging");
  }
  if (bk === "victron") {
    caps.push("ve_direct");
    if (mk.includes("smart")) caps.push("bluetooth", "app_compatible");
    if (mk.includes("mppt")) caps.push("mppt_charging");
  }
  if (bk === "redarc") {
    caps.push("can_bus");
  }

  return caps;
}

function inferInverterCapabilities(i: AtomicInverter): ProductCapability[] {
  const caps: ProductCapability[] = ["ac_inversion"];
  const bk = brandKey(i.brand ?? "");
  const mk = (i.model ?? "").toLowerCase();

  if (bk === "victron") {
    caps.push("ve_bus");
    if (mk.includes("multiplus")) {
      caps.push("ac_charging", "shore_passthrough", "power_assist");
      if (mk.includes("ii") || mk.includes("2")) caps.push("bluetooth", "app_compatible");
    }
  }

  return caps;
}

function inferDcdcCapabilities(d: AtomicDcdcCharger): ProductCapability[] {
  const caps: ProductCapability[] = ["dc_dc_charging"];
  const bk = brandKey(d.brand ?? "");
  const mk = (d.model ?? "").toLowerCase();

  if (bk === "renogy" && mk.includes("dcc")) {
    caps.push("mppt_charging", "smart_alternator_compatible");
  }
  if (bk === "redarc" && mk.includes("bcdc")) {
    caps.push("mppt_charging");
  }
  if (bk === "victron" && mk.includes("orion")) {
    caps.push("smart_alternator_compatible");
    if (mk.includes("smart")) caps.push("bluetooth", "app_compatible");
  }

  return caps;
}

function inferMonitorCapabilities(m: AtomicMonitoringDevice): ProductCapability[] {
  const bk = brandKey(m.brand ?? "");
  const mk = (m.model ?? "").toLowerCase();

  // Check known product rules first
  const rule = matchesKnownRule(m.brand ?? "", m.model ?? "");
  if (rule) return rule.actualCapabilities;

  // Default inference
  const caps: ProductCapability[] = ["monitoring", "shunt"];

  // Brand-based inference
  if (bk === "victron") {
    if (mk.includes("smartshunt")) {
      caps.push("bluetooth", "ve_direct", "app_compatible");
    } else if (mk.includes("bmv")) {
      caps.push("ve_direct", "remote_panel");
    }
  }
  if (bk === "renogy") {
    if (mk.includes("shunt") && (mk.includes("300") || mk.includes("smart"))) {
      caps.push("bluetooth", "app_compatible");
    }
    // 500 shunt: no bluetooth by default (covered by known rules)
    if (mk.includes("one core") || mk.includes("m1")) {
      caps.push("bluetooth_gateway", "wifi");
    }
  }

  return caps;
}

// ── Main engine ────────────────────────────────────────────────────────────

export interface CompatCheckInput {
  /** The user's monitoring preference */
  monitoringPreference: MonitoringPreference;
  /** Current inventory */
  inventory: AtomicInventory;
  /** System voltage */
  systemVoltage: number;
  /** User's brand preference for new purchases */
  brandPreference?: string;
  /** Budget tier */
  budgetTier?: BudgetTier;
  /** Whether the rig is drivable (affects alternator expectations) */
  isDrivable?: boolean;
}

/**
 * Run a full compatibility check against the current inventory and preferences.
 */
export function runCompatibilityCheck(input: CompatCheckInput): CompatReport {
  const warnings: CompatWarning[] = [];
  let warnIdCounter = 0;

  const nextId = (type: string) => `${type}-${++warnIdCounter}`;

  const { monitoringPreference, inventory, systemVoltage, brandPreference } = input;
  const prefCaps = MONITORING_REQUIRED_CAPABILITIES[monitoringPreference];

  // ── 1. Check every monitoring device against monitoring preference ──
  if (monitoringPreference !== "none" && inventory.monitoringDevices) {
    for (const m of inventory.monitoringDevices) {
      const caps = inferMonitorCapabilities(m);
      const rule = matchesKnownRule(m.brand ?? "", m.model ?? "");
      const deviceName = `${m.brand ?? "Unknown"} ${m.model ?? "monitor"}`;

      // Check hard constraints from known rules
      if (rule) {
        if (rule.constraints.includes("NO_APP") && (monitoringPreference === "app_simple" || monitoringPreference === "app_networked")) {
          warnings.push({
            id: nextId("no-app"),
            type: "error",
            title: `${deviceName} can't do app monitoring`,
            message: rule.note,
            device: deviceName,
            alternative: "Renogy Battery Shunt 300 / Victron SmartShunt / BMV-712 + BT dongle",
            action: "replace",
          });
          continue;
        }

        if (rule.constraints.includes("NO_BLUETOOTH") && monitoringPreference !== "physical_display" && monitoringPreference !== "none") {
          warnings.push({
            id: nextId("no-bt"),
            type: "error",
            title: `${deviceName} has no Bluetooth`,
            message: rule.note,
            device: deviceName,
            missingCapability: "bluetooth",
            alternative: "Battery Shunt 300 (Renogy) or Victron SmartShunt for app monitoring, or BMV-712 for physical display",
            action: "replace",
          });
          continue;
        }
      }

      // Check if device satisfies the monitoring preference
      if (prefCaps.length > 0 && !hasAnyCap(caps, prefCaps)) {
        const missingList = prefCaps.filter((c) => !caps.includes(c));
        warnings.push({
          id: nextId("missing-cap"),
          type: "warn",
          title: `${deviceName} may not support ${monitoringPreference.replace("_", " ")}`,
          message: `This device lacks: ${missingList.map((c) => c.replace("_", " ")).join(", ")}. ${rule?.note ?? ""}`,
          device: deviceName,
          missingCapability: missingList[0],
          action: missingList.includes("bluetooth") ? "add_dongle" : "replace",
        });
      }
    }
  }

  // ── 2. If user wants app monitoring but has NO monitoring device at all ──
  if (monitoringPreference !== "none" && (!inventory.monitoringDevices || inventory.monitoringDevices.length === 0)) {
    warnings.push({
      id: nextId("no-monitor"),
      type: "info",
      title: "No monitoring device configured",
      message: `You selected "${monitoringPreference.replace("_", " ")}" monitoring but haven't added a shunt or battery monitor yet.`,
      device: "N/A",
      action: "add_device",
    });
  }

  // ── 3. Check every device for app monitoring compatibility ──
  if (monitoringPreference === "app_simple" || monitoringPreference === "app_networked") {
    const allDevices: Array<{ name: string; brand: string; caps: ProductCapability[] }> = [];

    // Batteries
    for (const b of inventory.batteries) {
      const caps = inferBatteryCapabilities(b);
      allDevices.push({ name: `${b.brand ?? ""} ${b.model ?? "battery"}`, brand: b.brand ?? "", caps });
    }
    // Controllers
    for (const c of inventory.chargeControllers) {
      const caps = inferControllerCapabilities(c);
      allDevices.push({ name: `${c.brand ?? ""} ${c.model ?? "controller"}`, brand: c.brand ?? "", caps });
    }
    // Inverters
    for (const i of inventory.inverters) {
      const caps = inferInverterCapabilities(i);
      allDevices.push({ name: `${i.brand ?? ""} ${i.model ?? "inverter"}`, brand: i.brand ?? "", caps });
    }
    // DC-DC chargers
    for (const d of inventory.dcdcChargers) {
      const caps = inferDcdcCapabilities(d);
      allDevices.push({ name: `${d.brand ?? ""} ${d.model ?? "DC-DC"}`, brand: d.brand ?? "", caps });
    }

    // Only warn if user wants APP monitoring but has non-BT/non-connected devices
    // AND there's no monitoring hub to bridge them
    const hasHub = (inventory.monitoringDevices ?? []).some((m) => {
      const mk = (m.model ?? "").toLowerCase();
      const bk = brandKey(m.brand ?? "");
      return (bk === "renogy" && (mk.includes("one core") || mk.includes("m1"))) ||
             (bk === "victron" && (mk.includes("cerbo") || mk.includes("venus")));
    });

    if (!hasHub) {
      for (const d of allDevices) {
        if (!hasAnyCap(d.caps, APP_MONITORING_CAPABILITIES)) {
          warnings.push({
            id: nextId("device-no-app"),
            type: "info",
            title: `${d.name} isn't app-compatible`,
            message: `This device has no Bluetooth or network connectivity — it won't appear in your monitoring app.`,
            device: d.name,
            missingCapability: "bluetooth",
            action: "add_dongle",
          });
        }
      }
    }
  }

  // ── 4. Brand ecosystem warnings ──
  const brandsInInventory = new Set<string>();
  for (const b of inventory.batteries) if (b.brand) brandsInInventory.add(brandKey(b.brand));
  for (const s of inventory.solarArrays) if (s.brand) brandsInInventory.add(brandKey(s.brand));
  for (const c of inventory.chargeControllers) if (c.brand) brandsInInventory.add(brandKey(c.brand));
  for (const i of inventory.inverters) if (i.brand) brandsInInventory.add(brandKey(i.brand));
  for (const d of inventory.dcdcChargers) if (d.brand) brandsInInventory.add(brandKey(d.brand));
  for (const m of (inventory.monitoringDevices ?? [])) if (m.brand) brandsInInventory.add(brandKey(m.brand));

  // Also consider the brand preference if buying new
  if (brandPreference && brandPreference !== "mixed" && brandPreference !== "no_preference") {
    brandsInInventory.add(brandKey(brandPreference));
  }

  const brandArray = [...brandsInInventory];
  for (const rule of ECOSYSTEM_RULES) {
    const matchingBrands = rule.brands.filter((b) => brandsInInventory.has(b));
    if (matchingBrands.length >= 2) {
      warnings.push({
        id: nextId("mixed-ecosystem"),
        type: rule.severity,
        title: `Mixed monitoring ecosystem: ${matchingBrands.map((b) => b.charAt(0).toUpperCase() + b.slice(1)).join(" + ")}`,
        message: rule.note,
        device: matchingBrands.join(", "),
        action: "accept_risk",
      });
    }
  }

  // ── 5. Voltage compatibility checks ──
  for (const b of inventory.batteries) {
    if (b.nominalVoltage && b.nominalVoltage !== systemVoltage) {
      warnings.push({
        id: nextId("voltage-batt"),
        type: "error",
        title: `Voltage mismatch: ${b.brand ?? ""} battery is ${b.nominalVoltage}V but system is ${systemVoltage}V`,
        message: `A ${b.nominalVoltage}V battery cannot be used in a ${systemVoltage}V system without reconfiguration.`,
        device: `${b.brand ?? "Unknown"} ${b.model ?? "battery"}`,
        action: "replace",
      });
    }
  }

  // ── 6. Critical power path checks ──
  const hasBattery = inventory.batteries.length > 0;
  const hasSolar = inventory.solarArrays.length > 0;
  const hasController = inventory.chargeControllers.length > 0;
  const hasInverter = inventory.inverters.length > 0;
  const hasCharging = hasController || inventory.dcdcChargers.length > 0;

  if (hasSolar && !hasCharging) {
    warnings.push({
      id: nextId("solar-no-controller"),
      type: "warn",
      title: "Solar panels need a charge controller",
      message: "You have solar panels but no MPPT or DC-DC charger to regulate charging. Add a charge controller to complete the circuit.",
      device: "Solar array",
      action: "add_device",
    });
  }

  if (hasInverter && !hasBattery) {
    warnings.push({
      id: nextId("inverter-no-battery"),
      type: "error",
      title: "Inverter needs a battery",
      message: "An inverter draws from your battery bank. Add batteries first.",
      device: "Inverter",
      action: "add_device",
    });
  }

  if (hasController && !hasBattery) {
    warnings.push({
      id: nextId("controller-no-battery"),
      type: "error",
      title: "Charge controller needs a battery",
      message: "A charge controller needs a battery to charge. Add your battery bank first.",
      device: "Charge controller",
      action: "add_device",
    });
  }

  // ── Classify and build report ──
  const errors = warnings.filter((w) => w.type === "error");
  const warns = warnings.filter((w) => w.type === "warn");
  const notes = warnings.filter((w) => w.type === "info");
  const isBuildable = errors.length === 0;

  // Summary
  let summary = "";
  if (errors.length > 0) {
    summary = `${errors.length} critical incompatibilit${errors.length === 1 ? "y" : "ies"} found — system won't work as configured.`;
  } else if (warns.length > 0) {
    summary = `${warns.length} warning${warns.length === 1 ? "" : "s"} — system will work but has compatibility trade-offs.`;
  } else if (notes.length > 0) {
    summary = `System is compatible. ${notes.length} note${notes.length === 1 ? "" : "s"} for optimisation.`;
  } else {
    summary = "All clear — no compatibility issues detected.";
  }

  return {
    warnings,
    errors,
    warnings_: warns,
    notes,
    summary,
    isBuildable,
  };
}

/**
 * Quick check: will this monitoring preference work with this device?
 * Used by the AIComponentBuilder before generating.
 */
export function checkMonitoringCompatibility(
  monitoringPreference: MonitoringPreference,
  deviceBrand: string,
  deviceModel: string,
  deviceCapabilities: ProductCapability[],
): { compatible: boolean; warning: string | null; alternative: string | null } {
  // Apply known product rule overrides
  const rule = matchesKnownRule(deviceBrand, deviceModel);
  const effectiveCaps = rule ? rule.actualCapabilities : deviceCapabilities;

  // No monitoring = everything is compatible
  if (monitoringPreference === "none") {
    return { compatible: true, warning: null, alternative: null };
  }

  // Hard blocking: known products with NO_APP or NO_BLUETOOTH constraints
  if (rule && rule.constraints.includes("NO_APP") && (monitoringPreference === "app_simple" || monitoringPreference === "app_networked")) {
    return {
      compatible: false,
      warning: `${deviceBrand} ${deviceModel} has no app connectivity.`,
      alternative: "Battery Shunt 300 (Renogy) or Victron SmartShunt for app monitoring",
    };
  }

  if (rule && rule.constraints.includes("NO_BLUETOOTH") && monitoringPreference !== "physical_display") {
    return {
      compatible: false,
      warning: `${deviceBrand} ${deviceModel} has no Bluetooth — physical display only.`,
      alternative: "Use with physical_display monitoring preference, or upgrade to SmartShunt / BMV-712 + dongle",
    };
  }

  // Check capability match
  const requiredCaps = MONITORING_REQUIRED_CAPABILITIES[monitoringPreference];
  if (requiredCaps.length > 0 && !hasAnyCap(effectiveCaps, requiredCaps)) {
    return {
      compatible: false,
      warning: `${deviceBrand} ${deviceModel} lacks required connectivity for ${monitoringPreference.replace("_", " ")}.`,
      alternative: "Add a Bluetooth dongle or choose a different monitoring device",
    };
  }

  return { compatible: true, warning: null, alternative: null };
}

/**
 * Get recommended monitoring alternatives for a given preference.
 */
export function getMonitoringAlternatives(preference: MonitoringPreference, voltage: number): string[] {
  switch (preference) {
    case "app_simple":
      return voltage === 12
        ? ["Victron SmartShunt 500A", "Renogy Battery Shunt 300", "Victron BMV-712 + VE.Direct BT dongle"]
        : ["Victron SmartShunt 500A", "Victron BMV-712 + VE.Direct BT dongle"];
    case "app_networked":
      return ["Victron SmartShunt + Cerbo GX", "Renogy One Core + BT devices", "Redarc RedVision Manager30"];
    case "physical_display":
      return ["Victron BMV-712", "Renogy 500A Battery Monitor (RMS-DT)", "Victron BMV-702"];
    case "none":
      return [];
    default:
      return [];
  }
}

/**
 * Get the monitoring app names for brands in the system.
 * Only includes brands for components that actually have Bluetooth / app connectivity.
 * Also only includes brands if any component of that brand has BT / dongle / BT module.
 */
export function getMonitoringApps(inventory: AtomicInventory): string[] {
  const brands = new Set<string>();

  // Monitoring devices always count — they are explicitly monitoring hardware
  for (const m of (inventory.monitoringDevices ?? [])) {
    if (m.brand) brands.add(brandKey(m.brand));
  }

  // Batteries: only count if BMS has Bluetooth (hasBuiltInBluetooth or BT inferred by model)
  for (const b of inventory.batteries) {
    if (!b.brand) continue;
    const bk = brandKey(b.brand);
    const mk = (b.model ?? "").toLowerCase();
    const hasBt =
      (b as Record<string, unknown>).hasBuiltInBluetooth === true ||
      (b as Record<string, unknown>).hasBluetooth === true ||
      mk.includes("smart") || mk.includes("bt") || mk.includes("bluetooth");
    if (hasBt) brands.add(bk);
  }

  // Charge controllers: only if BT built-in or dongle confirmed
  for (const c of inventory.chargeControllers) {
    if (!c.brand) continue;
    const hasBt = c.hasBuiltInBluetooth === true || c.hasDongle === true;
    if (hasBt) brands.add(brandKey(c.brand));
  }

  // Inverters: only if BT built-in or dongle confirmed
  for (const inv of inventory.inverters) {
    if (!inv.brand) continue;
    const hasBt = (inv as Record<string, unknown>).hasBuiltInBluetooth === true ||
      (inv as Record<string, unknown>).hasDongle === true;
    if (hasBt) brands.add(brandKey(inv.brand));
  }

  // DC-DC chargers: only if BT built-in
  for (const d of inventory.dcdcChargers) {
    if (!d.brand) continue;
    const hasBt = d.hasBuiltInBluetooth === true || d.hasDongle === true;
    if (hasBt) brands.add(brandKey(d.brand));
  }

  const apps: string[] = [];
  for (const b of brands) {
    const app = BRAND_APP[b];
    if (app && !apps.includes(app)) apps.push(app);
  }
  return apps;
}

/**
 * Summarise the compatibility situation for display in the AIComponentBuilder.
 */
export function getCompatSummaryForDisplay(report: CompatReport): {
  color: string;
  icon: string;
  headline: string;
  badge?: string;
} {
  if (report.errors.length > 0) {
    return {
      color: "var(--color-danger)",
      icon: "ri-error-warning-line",
      headline: report.summary,
      badge: `${report.errors.length} critical`,
    };
  }
  if (report.warnings_.length > 0) {
    return {
      color: "var(--color-warning)",
      icon: "ri-alert-line",
      headline: report.summary,
      badge: `${report.warnings_.length} warning${report.warnings_.length > 1 ? "s" : ""}`,
    };
  }
  return {
    color: "var(--color-success)",
    icon: "ri-check-double-line",
    headline: report.summary,
  };
}