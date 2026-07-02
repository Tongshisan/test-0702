/**
 * wiring/utils.ts
 * Pure helper functions for the wizard wiring diagram.
 */

import {
  type AtomicBattery,
  type AtomicSolarArray,
  type AtomicChargeController,
  type AtomicInverter,
  type AtomicDcDcCharger,
} from "@/lib/atomicComponents";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import { type ComponentType } from "./types";

export function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function fmtWh(wh: number): string {
  return wh >= 1000 ? `${(wh / 1000).toFixed(2)}kWh` : `${Math.round(wh)}Wh`;
}

export function fmtA(a: number): string {
  return `${Math.round(a)}A`;
}

/**
 * Select wire size from ampacity for wiring diagram display labels.
 * Uses conservative bundled/conduit ampacity values.
 *
 * Data sources (conservative bundled figures):
 * - AU/NZ: Tycab V90 tinned copper, AS/NZS derated (JASO × ~0.70)
 *   Source: https://www.tycab.com.au/products/battery-cable
 * - US: Ancor Marine Grade, ABYC E-11 engine compartment ratings
 *   Source: https://www.ancorproducts.com/wire-cable/
 *
 * NOTE: This function is used for diagram labels only.
 * Actual cable sizing with voltage drop is done in the rig wire guide.
 */
export function awgFromAmpacity(amps: number, isPv: boolean): string {
  // Conservative bundled ampacity values — Tycab AU / Ancor US cross-referenced
  // B&S sizes noted where AU product is the primary source
  const table: Array<{ label: string; mm2: number; amps: number }> = [
    { label: "16 AWG",      mm2: 1.5,  amps: 18  },
    { label: "14 AWG",      mm2: 2.5,  amps: 26  },
    { label: "12 AWG",      mm2: 4,    amps: 35  },
    { label: "10 AWG",      mm2: 6,    amps: 46  },
    { label: "8 B&S/AWG",   mm2: 8,    amps: 52  }, // AU: Tycab 8 B&S
    { label: "6 B&S/AWG",   mm2: 13.5, amps: 72  }, // AU: Tycab 6 B&S
    { label: "6 AWG",       mm2: 16,   amps: 82  },
    { label: "4 B&S",       mm2: 20,   amps: 94  }, // AU: Tycab 4 B&S
    { label: "4 AWG",       mm2: 25,   amps: 103 },
    { label: "2 B&S",       mm2: 32,   amps: 131 }, // AU: Tycab 2 B&S
    { label: "2 AWG",       mm2: 35,   amps: 140 },
    { label: "1/0 (0 B&S)", mm2: 50,   amps: 172 }, // AU: Tycab 0 B&S
    { label: "2/0 (00 B&S)",mm2: 65,   amps: 204 }, // AU: Tycab 00 B&S
    { label: "3/0",         mm2: 95,   amps: 234 }, // AU: Tycab 000 B&S
    { label: "4/0",         mm2: 120,  amps: 264 }, // US: Ancor engine compartment
  ];
  const derating = isPv ? 1.0 : 0.8;
  for (const row of table) {
    if (row.amps * derating >= amps) return `${row.mm2}mm² (${row.label})`;
  }
  return `${Math.ceil(amps / 2)}mm² (consult manufacturer)`;
}

export function detectCategoryType(category: string, capabilities?: string[]): ComponentType | null {
  const c = category.toLowerCase();
  // Capability-first detection: dc_dc_charging devices are Charging, not a separate category
  if (capabilities) {
    if (capabilities.includes("dc_dc_charging") && !capabilities.includes("mppt_charging")) return "dcdc";
    if (capabilities.includes("mppt_charging")) return "mppt";
    if (capabilities.includes("ac_inversion")) return "inverter";
    if (capabilities.includes("battery_storage")) return "battery";
    if (capabilities.includes("solar_generation")) return "solar";
    if (capabilities.includes("portable_power_station") || capabilities.includes("integrated_system")) return "integrated";
    if (capabilities.includes("monitoring") || capabilities.includes("shunt")) return "monitoring";
  }
  // Fallback: category string
  if (c.includes("solar") || c.includes("panel")) return "solar";
  if (c.includes("battery")) return "battery";
  if (c.includes("mppt") || c.includes("charge_controller") || c.includes("controller")) return "mppt";
  if (c.includes("inverter")) return "inverter";
  if (c.includes("dcdc") || c.includes("dc-dc") || c.includes("dc_dc") || c.includes("dc dc")) return "dcdc";
  if (c.includes("shore") || c.includes("inlet")) return "shore";
  if (c.includes("monitor")) return "monitoring";
  return null;
}

export function resultToAtomic(
  result: ComponentResult,
  systemVoltage: number,
): {
  type: ComponentType;
  data: AtomicBattery | AtomicSolarArray | AtomicChargeController | AtomicInverter | AtomicDcDcCharger;
} | null {
  const type = detectCategoryType(result.category, result.capabilities as string[]);
  if (!type) return null;

  switch (type) {
    case "battery": {
      const nominalVoltage = result.voltage_v ?? systemVoltage;
      const seriesCount = result.seriesCount ?? (nominalVoltage >= systemVoltage ? 1 : Math.ceil(systemVoltage / nominalVoltage));
      const parallelCount = result.parallelCount ?? 1;
      const qty = result.userQty ?? 1;
      const mcBat = result.monitoringConnectivity ?? (result.monitoring_connectivity as import("@/lib/atomicComponents").MonitoringConnectivity | null | undefined);
      const bat: AtomicBattery = {
        id: uid("bat"),
        brand: result.brand,
        model: result.model_name,
        sku: result.sku ?? null,
        qty,
        category: "battery",
        nominalAh: result.capacity_ah ?? 100,
        chemistry: (result.chemistry ?? "lifepo4") as AtomicBattery["chemistry"],
        nominalVoltage,
        wiring: (result.wiring as AtomicBattery["wiring"]) ?? (seriesCount > 1 ? "series" : "parallel"),
        maxChargeA: result.max_charge_current_a ?? null,
        maxDischargeA: result.max_discharge_current_a ?? null,
        seriesCount,
        parallelCount,
        monitoringConnectivity: mcBat ?? null,
        source: "db",
        dbSnapshot: {
          nominalAh: result.capacity_ah ?? 100,
          nominalVoltage,
          chemistry: result.chemistry ?? "lifepo4",
          maxChargeA: result.max_charge_current_a ?? null,
          maxDischargeA: result.max_discharge_current_a ?? null,
        },
      };
      return { type, data: bat };
    }
    case "solar": {
      const isShadowFlux = result.model_name.toLowerCase().includes("shadowflux");
      const knownWatts = isShadowFlux ? 200 : (result.watt_peak_wp ?? result.continuous_watts ?? 200);
      const knownVoc = isShadowFlux ? 36.5 : (result.voc_v ?? null);
      const knownIsc = isShadowFlux ? 6.86 : (result.isc_a ?? null);
      const knownVmp = isShadowFlux ? 31.3 : (result.vmp_v ?? null);
      const knownImp = isShadowFlux ? 6.38 : (result.imp_a ?? null);
      const arr: AtomicSolarArray = {
        id: uid("arr"),
        brand: result.brand,
        model: result.model_name,
        sku: result.sku ?? null,
        qty: result.userQty ?? 1,
        category: "solar_array",
        wattsPerPanel: knownWatts,
        voc: knownVoc,
        isc: knownIsc,
        vmp: knownVmp,
        imp: knownImp,
        mounting: (result.mounting as AtomicSolarArray["mounting"]) ?? "roof_fixed",
        name: `${result.brand} ${result.model_name}`,
        seriesCount: result.seriesCount ?? 1,
        parallelCount: result.parallelCount ?? 1,
        tiltAngle: result.tiltAngle ?? null,
        azimuth: result.azimuth ?? null,
        shadeRisk: "light",
        linkedMpptId: (result as Record<string, unknown>).linkedMpptId as string ?? null,
        mountType: null,
        source: "db",
        dbSnapshot: {
          wattsPerPanel: knownWatts,
          voc: knownVoc,
          isc: knownIsc,
          vmp: knownVmp,
          imp: knownImp,
          cellType: detectCellType(result.model_name),
        },
      };
      return { type, data: arr };
    }
    case "mppt": {
      // Dual DC-DC + MPPT chargers (e.g. DCC50S): total output_current_a = combined output,
      // mppt_charge_current_a = MPPT-only input capacity.
      // Use output_current_a as maxChargeA (what goes INTO the battery),
      // and store mppt_charge_current_a as mpptOnlyChargeA (for solar compat checks).
      const isDualDcDcMppt = !!(result.capabilities?.includes("mppt_charging") && result.capabilities?.includes("dc_dc_charging"));
      const totalOutputA = isDualDcDcMppt && result.output_current_a
        ? result.output_current_a
        : (result.mppt_charge_current_a ?? 30);
      const mpptOnlyA = isDualDcDcMppt && result.mppt_charge_current_a
        ? result.mppt_charge_current_a
        : null;
      const mc = result.monitoringConnectivity ?? (result.monitoring_connectivity as import("@/lib/atomicComponents").MonitoringConnectivity | null | undefined);
      const ctrl: AtomicChargeController = {
        id: uid("ctrl"),
        brand: result.brand,
        model: result.model_name,
        sku: result.sku ?? null,
        qty: 1,
        category: "charge_controller",
        controllerType: isDualDcDcMppt ? "mppt_dcdc" : "mppt",
        maxChargeA: totalOutputA,
        mpptOnlyChargeA: mpptOnlyA,
        maxPvVoltage: result.max_pv_voltage_v ?? null,
        maxPvWatts: result.max_pv_input_watts ?? null,
        sourceSolarArrayIds: (result as Record<string, unknown>).sourceSolarArrayIds as string[] ?? [],
        sourceAlternator: isDualDcDcMppt,
        hasDongle: (() => { const v = (result as Record<string, unknown>).hasDongle; return typeof v === "boolean" ? v : false; })(),
        hasBuiltInBluetooth: mc?.builtInBluetooth ?? false,
        btModuleSupported: mc?.bluetoothModule ?? false,
        source: "db",
        dbSnapshot: {
          maxChargeA: totalOutputA,
          mpptOnlyChargeA: mpptOnlyA,
          maxPvVoltage: result.max_pv_voltage_v ?? null,
          maxPvWatts: result.max_pv_input_watts ?? null,
        },
      };
      return { type, data: ctrl };
    }
    case "inverter": {
      const mcInv = result.monitoringConnectivity ?? (result.monitoring_connectivity as import("@/lib/atomicComponents").MonitoringConnectivity | null | undefined);
      const hasDongleInv = (result as Record<string, unknown>).hasDongle;
      const inv: AtomicInverter = {
        id: uid("inv"),
        brand: result.brand,
        model: result.model_name,
        sku: result.sku ?? null,
        qty: result.userQty ?? 1,
        category: "inverter",
        // Map DB inverter type to new InverterType values
      inverterType: (result.capabilities?.includes("ac_charging") ? "inverter_charger" : "inverter") as AtomicInverter["inverterType"],
        continuousW: result.continuous_watts ?? 2000,
        surgeW: result.peak_watts ?? null,
        nominalVoltage: result.voltage_v ?? systemVoltage,
        hasCharger: result.capabilities?.includes("ac_charging") ?? false,
        chargerMaxA: result.max_charge_current_a ?? null,
        chargerMaxAcInputW: null,
        passthrough: false,
        hasDongle: typeof hasDongleInv === "boolean" ? hasDongleInv : false,
        hasBuiltInBluetooth: mcInv?.builtInBluetooth ?? false,
        btModuleSupported: mcInv?.bluetoothModule ?? false,
        source: "db",
        dbSnapshot: {
          continuousW: result.continuous_watts ?? 2000,
          surgeW: result.peak_watts ?? null,
          nominalVoltage: result.voltage_v ?? systemVoltage,
        },
      };
      return { type, data: inv };
    }
    case "dcdc": {
      // Detect dual-input DC-DC+MPPT chargers (e.g. Renogy DCC50S, Redarc BCDC1250D)
      const isDualMpptDcdc = !!(result.capabilities?.includes("mppt_charging") && result.capabilities?.includes("dc_dc_charging"));
      const mcDcdc = result.monitoringConnectivity ?? (result.monitoring_connectivity as import("@/lib/atomicComponents").MonitoringConnectivity | null | undefined);
      const dcdc: AtomicDcDcCharger = {
        id: uid("dcdc"),
        brand: result.brand,
        model: result.model_name,
        sku: result.sku ?? null,
        qty: 1,
        category: "dcdc_charger",
        outputA: result.output_current_a ?? 40,
        inputVoltageRange: null,
        supportsSmartAlternator: result.smart_alternator_compatible ?? null,
        isDualMpptDcdc,
        hasDongle: (result as Record<string, unknown>).hasDongle as boolean ?? false,
        hasBuiltInBluetooth: mcDcdc?.builtInBluetooth ?? false,
        btModuleSupported: mcDcdc?.bluetoothModule ?? false,
        source: "db",
        dbSnapshot: {
          outputA: result.output_current_a ?? 40,
          supportsSmartAlternator: result.smart_alternator_compatible ?? null,
        },
      };
      return { type, data: dcdc };
    }
    case "monitoring": {
      const isShunt = result.capabilities?.includes("shunt") || false;
      const sourceBatteryIds = (result as Record<string, unknown>).sourceBatteryIds as string[] ?? [];
      const monitoring: import("@/lib/atomicComponents").AtomicMonitoringDevice = {
        id: uid("mon"),
        brand: result.brand,
        model: result.model_name,
        sku: result.sku ?? null,
        qty: result.userQty ?? 1,
        category: "monitoring_device",
        deviceType: isShunt ? "shunt" : "battery_monitor",
        monitors: ["battery", "all"],
        hasBluetooth: result.capabilities?.includes("bluetooth") ?? false,
        hasWifi: result.capabilities?.includes("wifi") ?? false,
        hasDisplay: result.capabilities?.includes("display") ?? false,
        shuntA: result.output_current_a ?? null,
        appPlatform: result.brand ?? null,
        connectivity: result.monitoringConnectivity ?? (result.monitoring_connectivity as import("@/lib/atomicComponents").MonitoringConnectivity | null) ?? undefined,
        sourceBatteryIds: sourceBatteryIds.length > 0 ? sourceBatteryIds : undefined,
        source: "db",
      };
      return { type, data: monitoring };
    }
    case "shore":
      return null;
    default:
      return null;
  }
}

function detectCellType(model: string): string | null {
  const m = model.toLowerCase();
  if (m.includes("shadowflux") || m.includes("n-type") || m.includes("n type")) return "n-type-mono-16bb";
  if (m.includes("hjt") || m.includes("heterojunction")) return "mono-hjt";
  if (m.includes("topcon")) return "mono-topcon";
  if (m.includes("bifacial")) return "bifacial";
  if (m.includes("flexible") || m.includes("thin film") || m.includes("etfe") || m.includes("foldable")) return "flexible";
  if (m.includes("poly") || m.includes("multicrystalline")) return "poly";
  if (m.includes("perc") || m.includes("monocrystalline") || m.includes("mono")) return "mono-perc";
  return null;
}