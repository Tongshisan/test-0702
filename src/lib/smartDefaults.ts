// smartDefaults.ts
import type { SystemType, VoltageNum, OffGridSystem, ExistingComponents, BatteryChemistry } from "@/lib/systemData";
import { SYSTEM_TYPE_META, generateId, defaultMeta } from "@/lib/systemData";
import { safeJsonParse } from "@/lib/storageSchemas";
import { SmartDefaultLoadsArraySchema } from "@/lib/storageSchemas";

const REGION_SUN_HOURS: Record<string, number> = {
  "queensland-tropical": 5.8,
  "western-australia":   5.5,
  outback:             6.2,
  "south-australia":     5.2,
  "coastal-nsw":         4.8,
  "temperate-south":     4.2,
  aotearoa:            4.0,
  "uk-moorland":         2.8,
  nordic:              3.0,
  mediterranean:       5.5,
  "pacific-nw":          3.5,
  "great-plains":        5.0,
  "eastern-seaboard":    4.2,
  "california-sw":       5.8,
  "rocky-mountain":      5.2,
  savanna:             6.0,
  highveld:            5.5,
  fynbos:              5.2,
  "tropical-monsoon":    5.0,
  "desert-oasis":        6.5,
  patagonia:           3.8,
  "andes-amazon":        4.5,
  "indian-subcontinent": 5.5,
  "east-asian":          4.5,
  "dark-forest":         3.5,
};

function getSunHours(paletteId: string | null): number {
  if (!paletteId) return 4.5;
  return REGION_SUN_HOURS[paletteId] ?? 4.5;
}

// ... existing code ...

interface TypeDefaults {
  voltage: VoltageNum;
  batteryAh: number;
  batteryQty: number;
  batteryChemistry: BatteryChemistry;
  panelWatts: number;
  panelQty: number;
  mpptAmps: number;
  dailyDcWh: number;
  dailyAcWh: number;
  hasAlternator: boolean;
  alternatorAmps: number;
  powerMode: "dc-only" | "ac-dc";
  confidenceNote: string;
}

export const TYPE_DEFAULTS: Record<SystemType, TypeDefaults> = {
  van: {
    voltage: 12, batteryAh: 100, batteryQty: 1, batteryChemistry: "lifepo4",
    panelWatts: 200, panelQty: 2, mpptAmps: 20, dailyDcWh: 350, dailyAcWh: 80,
    hasAlternator: true, alternatorAmps: 80, powerMode: "ac-dc",
    confidenceNote: "Typical 12V van build \u2014 100Ah LiFePO4, 2\u00d7100W solar, ~430Wh/day",
  },
  rv: {
    voltage: 12, batteryAh: 120, batteryQty: 1, batteryChemistry: "lifepo4",
    panelWatts: 200, panelQty: 2, mpptAmps: 20, dailyDcWh: 400, dailyAcWh: 200,
    hasAlternator: true, alternatorAmps: 80, powerMode: "ac-dc",
    confidenceNote: "Typical 12V caravan \u2014 120Ah LiFePO4, 2\u00d7100W solar, ~600Wh/day",
  },
  cabin: {
    voltage: 24, batteryAh: 200, batteryQty: 1, batteryChemistry: "lifepo4",
    panelWatts: 300, panelQty: 2, mpptAmps: 30, dailyDcWh: 600, dailyAcWh: 600,
    hasAlternator: false, alternatorAmps: 0, powerMode: "ac-dc",
    confidenceNote: "Typical 24V cabin \u2014 200Ah LiFePO4, 2\u00d7300W solar, ~1200Wh/day",
  },
  marine: {
    voltage: 12, batteryAh: 100, batteryQty: 1, batteryChemistry: "agm",
    panelWatts: 100, panelQty: 2, mpptAmps: 20, dailyDcWh: 350, dailyAcWh: 150,
    hasAlternator: true, alternatorAmps: 60, powerMode: "ac-dc",
    confidenceNote: "Typical 12V marine \u2014 100Ah AGM, 2\u00d7100W solar, ~500Wh/day",
  },
  ute: {
    voltage: 12, batteryAh: 100, batteryQty: 1, batteryChemistry: "lifepo4",
    panelWatts: 160, panelQty: 2, mpptAmps: 20, dailyDcWh: 150, dailyAcWh: 50,
    hasAlternator: true, alternatorAmps: 80, powerMode: "ac-dc",
    confidenceNote: "Typical 12V ute \u2014 100Ah LiFePO4, 2\u00d780W solar, ~200Wh/day",
  },
  shed: {
    voltage: 24, batteryAh: 200, batteryQty: 1, batteryChemistry: "lifepo4",
    panelWatts: 300, panelQty: 2, mpptAmps: 30, dailyDcWh: 400, dailyAcWh: 800,
    hasAlternator: false, alternatorAmps: 0, powerMode: "ac-dc",
    confidenceNote: "Typical 24V shed \u2014 200Ah LiFePO4, 2\u00d7300W solar, ~1200Wh/day",
  },
};

export interface SmartDefaultLoad {
  name: string;
  watts: number;
  hoursPerDay: number;
  qty: number;
  category: string;
  isDc: boolean;
}

const TYPE_DEFAULT_LOADS: Record<SystemType, SmartDefaultLoad[]> = {
  van: [
    { name: "12V Compressor Fridge", watts: 45, hoursPerDay: 8, qty: 1, category: "Refrigeration", isDc: true },
    { name: "LED Lighting", watts: 15, hoursPerDay: 4, qty: 1, category: "Lighting", isDc: true },
    { name: "Phone Charging", watts: 10, hoursPerDay: 3, qty: 2, category: "Electronics", isDc: true },
    { name: "Laptop", watts: 45, hoursPerDay: 2, qty: 1, category: "Electronics", isDc: false },
    { name: "12V Fan", watts: 20, hoursPerDay: 6, qty: 1, category: "Climate", isDc: true },
    { name: "Water Pump", watts: 60, hoursPerDay: 0.5, qty: 1, category: "Water", isDc: true },
  ],
  rv: [
    { name: "12V Compressor Fridge", watts: 55, hoursPerDay: 8, qty: 1, category: "Refrigeration", isDc: true },
    { name: "LED Lighting", watts: 20, hoursPerDay: 5, qty: 1, category: "Lighting", isDc: true },
    { name: "Phone Charging", watts: 10, hoursPerDay: 3, qty: 2, category: "Electronics", isDc: true },
    { name: "TV / Entertainment", watts: 80, hoursPerDay: 2, qty: 1, category: "Entertainment", isDc: false },
    { name: "Laptop", watts: 45, hoursPerDay: 2, qty: 1, category: "Electronics", isDc: false },
    { name: "Water Pump", watts: 60, hoursPerDay: 0.5, qty: 1, category: "Water", isDc: true },
    { name: "12V Fan", watts: 25, hoursPerDay: 4, qty: 1, category: "Climate", isDc: true },
  ],
  cabin: [
    { name: "Fridge / Freezer", watts: 80, hoursPerDay: 8, qty: 1, category: "Refrigeration", isDc: false },
    { name: "LED Lighting", watts: 30, hoursPerDay: 5, qty: 1, category: "Lighting", isDc: true },
    { name: "Water Pump", watts: 250, hoursPerDay: 0.5, qty: 1, category: "Water", isDc: false },
    { name: "Laptop / Computer", watts: 60, hoursPerDay: 4, qty: 1, category: "Electronics", isDc: false },
    { name: "Phone Charging", watts: 10, hoursPerDay: 3, qty: 2, category: "Electronics", isDc: true },
    { name: "TV", watts: 80, hoursPerDay: 2, qty: 1, category: "Entertainment", isDc: false },
    { name: "Ceiling Fan", watts: 50, hoursPerDay: 6, qty: 1, category: "Climate", isDc: false },
    { name: "Misc Small Appliances", watts: 100, hoursPerDay: 1, qty: 1, category: "Appliances", isDc: false },
  ],
  marine: [
    { name: "12V Fridge", watts: 45, hoursPerDay: 8, qty: 1, category: "Refrigeration", isDc: true },
    { name: "Navigation Electronics", watts: 30, hoursPerDay: 6, qty: 1, category: "Navigation", isDc: true },
    { name: "VHF Radio", watts: 6, hoursPerDay: 8, qty: 1, category: "Navigation", isDc: true },
    { name: "LED Lighting", watts: 15, hoursPerDay: 4, qty: 1, category: "Lighting", isDc: true },
    { name: "Phone / Tablet Charging", watts: 10, hoursPerDay: 3, qty: 2, category: "Electronics", isDc: true },
    { name: "Laptop", watts: 45, hoursPerDay: 2, qty: 1, category: "Electronics", isDc: false },
    { name: "Bilge Pump", watts: 60, hoursPerDay: 0.25, qty: 1, category: "Safety", isDc: true },
  ],
  ute: [
    { name: "12V Fridge / Cooler", watts: 40, hoursPerDay: 6, qty: 1, category: "Refrigeration", isDc: true },
    { name: "LED Lighting", watts: 10, hoursPerDay: 3, qty: 1, category: "Lighting", isDc: true },
    { name: "Phone Charging", watts: 10, hoursPerDay: 3, qty: 2, category: "Electronics", isDc: true },
    { name: "Air Compressor", watts: 150, hoursPerDay: 0.25, qty: 1, category: "Tools", isDc: true },
  ],
  shed: [
    { name: "LED Workshop Lighting", watts: 60, hoursPerDay: 4, qty: 1, category: "Lighting", isDc: false },
    { name: "Power Tools (avg)", watts: 800, hoursPerDay: 1, qty: 1, category: "Tools", isDc: false },
    { name: "Battery Chargers", watts: 100, hoursPerDay: 2, qty: 1, category: "Electronics", isDc: false },
    { name: "Small Fridge", watts: 60, hoursPerDay: 8, qty: 1, category: "Refrigeration", isDc: false },
    { name: "Phone / Device Charging", watts: 10, hoursPerDay: 2, qty: 2, category: "Electronics", isDc: true },
  ],
};

export interface SmartDefaults {
  system: OffGridSystem;
  loads: SmartDefaultLoad[];
  sunHours: number;
  confidenceNote: string;
  isSmartDefault: boolean;
}

export function getSmartDefaults(
  setupType: SystemType,
  paletteId: string | null,
  regionLabel: string | null,
  stage: string | null,
): SmartDefaults {
  const d = TYPE_DEFAULTS[setupType] ?? TYPE_DEFAULTS.van;
  const meta = SYSTEM_TYPE_META[setupType];
  const sunHours = getSunHours(paletteId);
  const now = new Date().toISOString();

  const existingComponents: ExistingComponents = {
    battery: {
      brand: "",
      model: "",
      ah: d.batteryAh,
      qty: d.batteryQty,
      chemistry: d.batteryChemistry,
      voltageV: d.voltage,
      meta: defaultMeta(),
    },
    panels: {
      brand: "",
      model: "",
      watts: d.panelWatts,
      qty: d.panelQty,
      voc: null,
      isc: null,
      meta: defaultMeta(),
    },
    mppt: {
      brand: "",
      model: "",
      maxChargeA: d.mpptAmps,
      maxPvV: null,
      meta: defaultMeta(),
    },
    inverter: null,
    dcdc: d.hasAlternator ? {
      brand: "",
      model: "",
      outputA: 20,
      meta: defaultMeta(),
    } : null,
  };

  const system: OffGridSystem = {
    id: generateId("sys"),
    name: regionLabel
      ? `My ${meta.label} \u00b7 ${regionLabel}`
      : `My ${meta.label}`,
    type: setupType,
    color: meta.color,
    voltage: d.voltage,
    powerMode: d.powerMode,
    vehicleMake: null,
    vehicleModel: null,
    vehicleYear: null,
    vehicleColor: null,
    alternator: d.hasAlternator ? {
      hasAlternator: true,
      alternatorAmps: d.alternatorAmps,
      alternatorType: "standard",
      engineType: "diesel",
    } : null,
    existingComponents,
    locationProfileIds: [],
    activeLocationProfileId: null,
    photoUrl: null,
    sortOrder: 0,
    buildStatus: null,
    primaryUse: null,
    locationHint: null,
    autonomyDays: 2,
    createdAt: now,
    updatedAt: now,
  };

  let stageNote = "";
  if (stage === "planning") stageNote = " \u2014 planning stage, edit to match your actual build";
  else if (stage === "mid-build") stageNote = " \u2014 update components as you buy them";
  else if (stage === "built") stageNote = " \u2014 update to match your actual installed equipment";

  return {
    system,
    loads: TYPE_DEFAULT_LOADS[setupType] ?? TYPE_DEFAULT_LOADS.van,
    sunHours,
    confidenceNote: d.confidenceNote + stageNote,
    isSmartDefault: true,
  };
}

export const SMART_DEFAULT_KEY = "offgrid_smart_default_system_id";

export function markAsSmartDefault(systemId: string): void {
  try { localStorage.setItem(SMART_DEFAULT_KEY, systemId); } catch { /* ignore */ }
}

export function isSmartDefaultSystem(systemId: string): boolean {
  try { return localStorage.getItem(SMART_DEFAULT_KEY) === systemId; } catch { return false; }
}

export function clearSmartDefaultFlag(systemId: string): void {
  try {
    if (localStorage.getItem(SMART_DEFAULT_KEY) === systemId) {
      localStorage.removeItem(SMART_DEFAULT_KEY);
    }
  } catch { /* ignore */ }
}

export function writeSmartDefaultLoads(systemId: string, loads: SmartDefaultLoad[]): void {
  try {
    const profilesKey = "offgrid_load_profiles";
    const existing = safeJsonParse(localStorage.getItem(profilesKey), SmartDefaultLoadsArraySchema, []);
    const profile = {
      id: `smart-${systemId}`,
      name: "Default Loads",
      dcLoads: loads.filter((l) => l.isDc).map((l) => ({
        id: `sd-${l.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
        name: l.name,
        category: l.category,
        watts: l.watts,
        hours: l.hoursPerDay,
        priority: "normal",
        qty: l.qty,
      })),
      acLoads: loads.filter((l) => !l.isDc).map((l) => ({
        id: `sd-${l.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}`,
        name: l.name,
        category: l.category,
        watts: l.watts,
        hours: l.hoursPerDay,
        priority: "normal",
        qty: l.qty,
      })),
      createdAt: new Date().toISOString(),
      systemId,
    };
    existing.push(profile);
    localStorage.setItem(profilesKey, JSON.stringify(existing));
  } catch { /* ignore */ }
}

export function clearSmartDefaultLoads(systemId: string): void {
  try {
    const profilesKey = "offgrid_load_profiles";
    const existing = safeJsonParse(localStorage.getItem(profilesKey), SmartDefaultLoadsArraySchema, []);
    const filtered = existing.filter((p) => p.systemId !== systemId);
    localStorage.setItem(profilesKey, JSON.stringify(filtered));
  } catch { /* ignore */ }
}