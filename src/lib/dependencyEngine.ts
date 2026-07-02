/**
 * dependencyEngine.ts
 *
 * Ecosystem dependency validation for rig building.
 * Runs BEFORE a user adds a device to catch:
 * - Hard incompatibilities (not_compatible_with)
 * - Missing requirements (requires)
 * - Better alternatives (recommended_alternative_for)
 * - Dongle requirements (requires_dongle_for)
 * - Redundancy warnings (replaces)
 *
 * Also provides guided "build from scratch" suggestions:
 * what to add NEXT based on what's already in the rig.
 */

import { type AtomicInventory } from "@/lib/atomicComponents";
import { type ProductCapability } from "@/lib/productCapabilities";

// ── Dependency check result ───────────────────────────────────────────────
export interface DependencyIssue {
  type: "error" | "warn" | "info" | "success";
  icon: string;
  title: string;
  message: string;
  /** If set, show a "Try this instead" button */
  alternativeProductId?: string;
  alternativeName?: string;
  /** If set, show a "You need this first" link */
  requiredCapability?: ProductCapability;
}

// ── Build-from-scratch guidance ───────────────────────────────────────────
export interface BuildGuidanceStep {
  priority: number;
  capability: ProductCapability;
  title: string;
  description: string;
  isComplete: boolean;
  isBlocked: boolean;
  blockedReason?: string;
}

// ── Analyze what's in the rig and what's needed next ─────────────────────
export function getBuildGuidance(
  inventory: AtomicInventory,
  systemVoltage: number,
): BuildGuidanceStep[] {
  const hasBattery = inventory.batteries.length > 0;
  const hasSolar = inventory.solarArrays.length > 0;
  const hasController = inventory.chargeControllers.length > 0;
  const hasInverter = inventory.inverters.length > 0;
  const hasDcdc = inventory.dcdcChargers.length > 0;
  const hasShorePower = inventory.shorePower != null;
  const hasIntegrated = inventory.integratedSystems.length > 0;

  const steps: BuildGuidanceStep[] = [
    {
      priority: 1,
      capability: "battery_storage",
      title: "Power Storage",
      description: "Start here — everything else depends on your battery size and chemistry.",
      isComplete: hasBattery || hasIntegrated,
      isBlocked: false,
    },
    {
      priority: 2,
      capability: "solar_generation",
      title: "Solar panels",
      description: "Your primary charging source. Size to your daily usage.",
      isComplete: hasSolar,
      isBlocked: false,
    },
    {
      priority: 3,
      capability: "mppt_charging",
      title: "Charging Sources",
      description: "MPPT, DC-DC, dual chargers — everything that puts power into your battery.",
      isComplete: hasController || hasDcdc || hasIntegrated,
      isBlocked: !hasSolar && !hasDcdc && !hasIntegrated,
      blockedReason: "Add solar panels, a DC-DC charger, or an integrated system first.",
    },
    {
      priority: 4,
      capability: "ac_inversion",
      title: "Power Output",
      description: "Inverters and inverter-chargers — everything that delivers AC power to your loads.",
      isComplete: hasInverter || hasIntegrated,
      isBlocked: !hasBattery && !hasIntegrated,
      blockedReason: "Add a battery or integrated system first — an inverter needs power to draw from.",
    },
    {
      priority: 5,
      capability: "dc_dc_charging",
      title: "DC-DC charger",
      description: "Charges your battery from the vehicle alternator while driving.",
      isComplete: hasDcdc,
      isBlocked: !hasBattery,
      blockedReason: "Add a battery first.",
    },
    {
      priority: 6,
      capability: "ac_charging",
      title: "Shore power / AC charger",
      description: "Charges from 240V mains when parked at a powered site.",
      isComplete: hasShorePower,
      isBlocked: !hasBattery && !hasIntegrated,
      blockedReason: "Add a battery or integrated system first.",
    },
    {
      priority: 7,
      capability: "portable_power_station",
      title: "Integrated Systems",
      description: "Portable power stations (Jackery, Bluetti, EcoFlow) — self-contained battery + inverter + charging.",
      isComplete: hasIntegrated,
      isBlocked: false,
    },
  ];

  return steps.sort((a, b) => a.priority - b.priority);
}

// ── Pre-add validation: check before adding a device ─────────────────────
export function validateBeforeAdd(
  newItemCapabilities: ProductCapability[],
  newItemBrand: string,
  newItemModel: string,
  inventory: AtomicInventory,
  systemVoltage: number,
): DependencyIssue[] {
  const issues: DependencyIssue[] = [];

  const hasBattery = inventory.batteries.length > 0;
  const hasSolar = inventory.solarArrays.length > 0;
  const hasController = inventory.chargeControllers.length > 0;
  const hasInverter = inventory.inverters.length > 0;

  // ── Inverter without battery ──────────────────────────────────────────
  if (newItemCapabilities.includes("ac_inversion") && !hasBattery) {
    issues.push({
      type: "warn",
      icon: "ri-alert-line",
      title: "No battery yet",
      message: "An inverter needs a battery to draw from. Add your battery bank first so we can check if it can handle the inverter's draw.",
    });
  }

  // ── Charge controller without solar ──────────────────────────────────
  if (newItemCapabilities.includes("mppt_charging") && !hasSolar && !newItemCapabilities.includes("dc_dc_charging")) {
    issues.push({
      type: "info",
      icon: "ri-information-line",
      title: "No solar panels yet",
      message: "You're adding a charge controller but haven't added solar panels yet. That's fine — just remember to link them once you add panels.",
    });
  }

  // ── DC-DC without battery ─────────────────────────────────────────────
  if (newItemCapabilities.includes("dc_dc_charging") && !hasBattery) {
    issues.push({
      type: "info",
      icon: "ri-information-line",
      title: "No battery yet",
      message: "A DC-DC charger needs a battery to charge. Add your battery bank to complete the circuit.",
    });
  }

  // ── Inverter DC draw check ────────────────────────────────────────────
  if (newItemCapabilities.includes("ac_inversion") && hasBattery) {
    const totalBankDischargeA = inventory.batteries.reduce((sum, b) => {
      const perUnit = Math.round(b.nominalAh * (b.chemistry === "lifepo4" ? 1.0 : b.chemistry === "agm" ? 0.3 : 0.2));
      return sum + perUnit * b.qty;
    }, 0);

    if (totalBankDischargeA < 100) {
      issues.push({
        type: "warn",
        icon: "ri-alert-line",
        title: "Small battery bank",
        message: `Your battery bank handles ~${totalBankDischargeA}A max discharge. A large inverter may exceed this. Check your battery specs before running heavy loads.`,
      });
    }
  }

  // ── Monitoring hub without bluetooth devices ──────────────────────────
  if (newItemCapabilities.includes("monitoring_hub") || newItemCapabilities.includes("bluetooth_gateway")) {
    const hasBluetoothDevices = inventory.batteries.some((b) => {
      // We can't check capabilities here without the full product data
      // This is a hint-level check
      return b.brand.toLowerCase().includes("renogy") || b.brand.toLowerCase().includes("victron");
    });

    if (!hasBluetoothDevices) {
      issues.push({
        type: "info",
        icon: "ri-information-line",
        title: "Monitoring hub",
        message: "Monitoring hubs like Renogy One Core only work with Bluetooth-enabled devices. Make sure your batteries and chargers have Bluetooth.",
      });
    }
  }

  return issues;
}

// ── Ecosystem-specific rules (client-side, no DB needed) ─────────────────
export function getEcosystemGuidance(
  brand: string,
  model: string,
  inventory: AtomicInventory,
): DependencyIssue[] {
  const issues: DependencyIssue[] = [];
  const brandLower = brand.toLowerCase();
  const modelLower = model.toLowerCase();

  // ── Renogy One Core rules ─────────────────────────────────────────────
  if (brandLower === "renogy" && modelLower.includes("one core")) {
    issues.push({
      type: "info",
      icon: "ri-information-line",
      title: "Renogy One Core — Bluetooth only",
      message: "One Core only monitors Bluetooth-enabled devices. Non-BT batteries, MPPTs, and chargers won't appear in the app.",
    });

    // Check if they have a Smart Shunt — One Core makes it redundant
    const hasSmartShunt = inventory.batteries.some((b) =>
      b.brand.toLowerCase().includes("renogy") && b.model.toLowerCase().includes("shunt")
    );
    if (hasSmartShunt) {
      issues.push({
        type: "warn",
        icon: "ri-lightbulb-line",
        title: "Smart Shunt may be redundant",
        message: "If your batteries have built-in BMS monitoring, One Core can read them directly — you may not need a separate Smart Shunt.",
      });
    }
  }

  // ── Renogy M1 rules ───────────────────────────────────────────────────
  if (brandLower === "renogy" && modelLower.includes("m1")) {
    issues.push({
      type: "warn",
      icon: "ri-alert-line",
      title: "Renogy M1 — Smart Shunt not supported",
      message: "The Renogy M1 does not support the Smart Shunt. If you need battery monitoring, use a BT battery with built-in BMS, or the Renogy One Core instead.",
    });
  }

  // ── Victron VRM ecosystem ─────────────────────────────────────────────
  if (brandLower === "victron" && (modelLower.includes("cerbo") || modelLower.includes("venus"))) {
    issues.push({
      type: "info",
      icon: "ri-information-line",
      title: "Victron GX device",
      message: "Cerbo GX / Venus GX connects to VE.Bus, VE.Direct, and CAN Bus devices. Non-Victron devices may need a third-party integration.",
    });
  }

  return issues;
}

// ── Format guidance for display ───────────────────────────────────────────
export function getNextStepSuggestion(
  inventory: AtomicInventory,
  systemVoltage: number,
): { title: string; description: string; capability: ProductCapability } | null {
  const steps = getBuildGuidance(inventory, systemVoltage);
  const nextIncomplete = steps.find((s) => !s.isComplete && !s.isBlocked);
  if (!nextIncomplete) return null;

  return {
    title: nextIncomplete.title,
    description: nextIncomplete.description,
    capability: nextIncomplete.capability,
  };
}