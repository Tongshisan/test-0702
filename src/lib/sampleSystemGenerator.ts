/**
 * sampleSystemGenerator.ts
 *
 * Generates a rich, realistic sample system for new/guest users based on
 * their onboarding answers (build type + stage). The sample is intentionally
 * imperfect — battery undersized, MPPT missing, loads not fully optimised —
 * so the dashboard health score fires alerts and the "fix it" journey is
 * immediately obvious. This is the best activation hook we have.
 *
 * Creates:
 *   - 1 OffGridSystem with vehicle info, components (some missing/wrong)
 *   - 2 LocationProfiles: detected region + "Travelling / Remote"
 */

import {
  OffGridSystem,
  LocationProfile,
  generateId,
  setActiveSystemId,
  upsertSystem,
  upsertLocationProfile,
  SYSTEM_TYPE_META,
} from "@/lib/systemData";
import { getSavedLocaleOverride } from "@/lib/themeLocale";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ─────────────────────────────────────────────────────────────────────
export type BuildTypeId = "campervan" | "caravan" | "boat" | "cabin" | "ute" | "tiny-home";
export type StageId = "planning" | "mid-build" | "built";

interface GeneratedSample {
  system: OffGridSystem;
  locations: LocationProfile[];
}

// ── Vehicle presets per build type ────────────────────────────────────────────
const VEHICLE_PRESETS: Record<BuildTypeId, { make: string; model: string; year: string } | null> = {
  campervan:  { make: "Mercedes-Benz", model: "Sprinter 316", year: "2021" },
  caravan:    { make: "Jayco",         model: "Silverline 21.65-3",    year: "2020" },
  boat:       { make: "Bénéteau",      model: "Oceanis 38.1",          year: "2019" },
  cabin:      null,
  ute:        { make: "Toyota",        model: "HiLux SR5",             year: "2022" },
  "tiny-home":null,
};

// ── System name presets per build type ────────────────────────────────────────
const SYSTEM_NAMES: Record<BuildTypeId, string> = {
  campervan:  "Sprinter Van Build",
  caravan:    "Jayco Touring Rig",
  boat:       "Oceanis 38 Cruiser",
  cabin:      "Off-Grid Cabin",
  ute:        "HiLux Canopy Rig",
  "tiny-home":"Tiny Home Build",
};

// ── System type mapping ───────────────────────────────────────────────────────
import type { SystemType, VoltageNum } from "@/lib/systemData";

const BUILD_TYPE_TO_SYSTEM_TYPE: Record<BuildTypeId, SystemType> = {
  campervan:  "van",
  caravan:    "rv",
  boat:       "marine",
  cabin:      "cabin",
  ute:        "ute",
  "tiny-home":"cabin",
};

const BUILD_TYPE_TO_VOLTAGE: Record<BuildTypeId, VoltageNum> = {
  campervan:  12,
  caravan:    12,
  boat:       12,
  cabin:      24,
  ute:        12,
  "tiny-home":24,
};

const BUILD_TYPE_TO_COLOR: Record<BuildTypeId, string> = {
  campervan:  "#f97316",
  caravan:    "#eab308",
  boat:       "#38bdf8",
  cabin:      "#22c55e",
  ute:        "#dc2626",
  "tiny-home":"#22c55e",
};

// ── Location presets by region ────────────────────────────────────────────────
interface LocationPreset {
  name: string;
  locationName: string;
  lat: number;
  lon: number;
  country: string;
  avgSunHours: number;
}

const REGION_TO_LOCATION: Record<string, LocationPreset> = {
  "Queensland":         { name: "Brisbane Base",      locationName: "Brisbane, QLD",      lat: -27.47,  lon: 153.03, country: "AU", avgSunHours: 5.5 },
  "New South Wales":    { name: "Sydney Base",         locationName: "Sydney, NSW",         lat: -33.87,  lon: 151.21, country: "AU", avgSunHours: 5.1 },
  "Victoria":           { name: "Melbourne Base",      locationName: "Melbourne, VIC",      lat: -37.81,  lon: 144.96, country: "AU", avgSunHours: 4.8 },
  "Western Australia":  { name: "Perth Base",          locationName: "Perth, WA",           lat: -31.95,  lon: 115.86, country: "AU", avgSunHours: 6.2 },
  "South Australia":    { name: "Adelaide Base",       locationName: "Adelaide, SA",        lat: -34.93,  lon: 138.60, country: "AU", avgSunHours: 5.8 },
  "Northern Territory": { name: "Darwin Base",         locationName: "Darwin, NT",          lat: -12.46,  lon: 130.85, country: "AU", avgSunHours: 6.8 },
  "Tasmania":           { name: "Hobart Base",         locationName: "Hobart, TAS",         lat: -42.88,  lon: 147.33, country: "AU", avgSunHours: 4.2 },
  "New Zealand":        { name: "Auckland Base",       locationName: "Auckland, NZ",        lat: -36.85,  lon: 174.76, country: "NZ", avgSunHours: 4.9 },
  "United Kingdom":     { name: "UK Base",             locationName: "Bristol, UK",         lat: 51.45,   lon: -2.59,  country: "UK", avgSunHours: 3.4 },
  "Spain":              { name: "Madrid Base",         locationName: "Madrid, Spain",       lat: 40.42,   lon: -3.70,  country: "EU", avgSunHours: 5.9 },
  "California":         { name: "LA Base",             locationName: "Los Angeles, CA",     lat: 34.05,   lon: -118.24,country: "US", avgSunHours: 5.8 },
  "Pacific Northwest":  { name: "Seattle Base",        locationName: "Seattle, WA",         lat: 47.61,   lon: -122.33,country: "US", avgSunHours: 3.8 },
};

const DEFAULT_LOCATION: LocationPreset = {
  name: "Sydney Base",
  locationName: "Sydney, NSW",
  lat: -33.87,
  lon: 151.21,
  country: "AU",
  avgSunHours: 5.1,
};

const TRAVELLING_LOCATION: LocationPreset = {
  name: "Travelling / Remote",
  locationName: "Remote Australia",
  lat: -25.00,
  lon: 133.00,
  country: "AU",
  avgSunHours: 5.8,
};

function detectBaseLocation(): LocationPreset {
  try {
    const saved = getSavedLocaleOverride();
    if (saved?.regionLabel) {
      const match = REGION_TO_LOCATION[saved.regionLabel];
      if (match) return match;
    }
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
    if (tz.includes("Brisbane"))    return REGION_TO_LOCATION["Queensland"]!;
    if (tz.includes("Sydney"))      return REGION_TO_LOCATION["New South Wales"]!;
    if (tz.includes("Melbourne"))   return REGION_TO_LOCATION["Victoria"]!;
    if (tz.includes("Perth"))       return REGION_TO_LOCATION["Western Australia"]!;
    if (tz.includes("Adelaide"))    return REGION_TO_LOCATION["South Australia"]!;
    if (tz.includes("Darwin"))      return REGION_TO_LOCATION["Northern Territory"]!;
    if (tz.includes("Hobart"))      return REGION_TO_LOCATION["Tasmania"]!;
    if (tz.includes("Auckland"))    return REGION_TO_LOCATION["New Zealand"]!;
    if (tz.includes("London"))      return REGION_TO_LOCATION["United Kingdom"]!;
  } catch { /* ignore */ }
  return DEFAULT_LOCATION;
}

// ── Component presets (intentionally imperfect for health score drama) ────────
interface ComponentConfig {
  battery: OffGridSystem["existingComponents"]["battery"];
  panels: OffGridSystem["existingComponents"]["panels"];
  inverter: OffGridSystem["existingComponents"]["inverter"];
  mppt: OffGridSystem["existingComponents"]["mppt"];
  dcdc: OffGridSystem["existingComponents"]["dcdc"];
}

function buildComponents(buildType: BuildTypeId, stage: StageId): ComponentConfig {
  const voltage = BUILD_TYPE_TO_VOLTAGE[buildType];

  // "planning" stage = fewer components set up (they're still figuring it out)
  // "mid-build" = most components present but battery undersized
  // "built" = full system but with a sizing mismatch to trigger health alerts

  if (stage === "planning") {
    // Very early — just a basic battery, no panels or MPPT yet
    return {
      battery: buildType === "cabin" || buildType === "tiny-home"
        ? { brand: "Pylontech", model: "US2000C", ah: 100, qty: 1, chemistry: "lifepo4", voltageV: voltage }
        : { brand: "Enerdrive", model: "eLITHIUM 100Ah", ah: 100, qty: 1, chemistry: "lifepo4", voltageV: voltage },
      panels: null,  // intentionally missing — health score will flag this
      inverter: null,
      mppt: null,    // intentionally missing — health score will flag this
      dcdc: (buildType === "ute" || buildType === "campervan") ? { brand: "Redarc", model: "BCDC1225D", outputA: 25 } : null,
    };
  }

  if (stage === "mid-build") {
    // Has panels + battery but MPPT is undersized and inverter is wrong type
    const batteryAh = buildType === "cabin" || buildType === "tiny-home" ? 200 : 120;
    return {
      battery: { brand: "Victron Energy", model: `SmartLithium ${batteryAh}Ah`, ah: batteryAh, qty: 1, chemistry: "lifepo4", voltageV: voltage },
      panels: buildType === "cabin" || buildType === "tiny-home"
        ? { brand: "Canadian Solar", model: "400W HiKu", watts: 400, qty: 2, voc: 48.7, isc: 10.1 }
        : { brand: "Victron", model: "175W Blue Solar", watts: 175, qty: 2, voc: 28.3, isc: 7.5 },
      inverter: { brand: "Giandel", model: "1200W Modified Sine", watts: 1200, type: "modified-sine" }, // flagged as wrong type
      mppt: buildType === "cabin" || buildType === "tiny-home"
        ? { brand: "Victron", model: "SmartSolar 100/20", maxChargeA: 20, maxPvV: 100 }  // slightly undersized for 800W array
        : { brand: "Victron", model: "SmartSolar 75/15", maxChargeA: 15, maxPvV: 75 },   // undersized
      dcdc: (buildType === "ute" || buildType === "campervan") ? { brand: "Redarc", model: "BCDC1225D", outputA: 25 } : null,
    };
  }

  // "built" — full system but battery undersized for their load profile
  const batteryAh = buildType === "cabin" || buildType === "tiny-home" ? 200 : 100;  // undersized
  const panelW = buildType === "cabin" || buildType === "tiny-home" ? 400 : 200;
  const panelQty = buildType === "cabin" || buildType === "tiny-home" ? 3 : 2;

  return {
    battery: { brand: "Enerdrive", model: `eLITHIUM ${batteryAh}Ah`, ah: batteryAh, qty: 1, chemistry: "lifepo4", voltageV: voltage },
    panels: { brand: "Victron", model: `${panelW}W Blue Solar`, watts: panelW, qty: panelQty, voc: panelW > 300 ? 48.7 : 28.3, isc: panelW > 300 ? 10.1 : 7.5 },
    inverter: { brand: "Victron", model: "Phoenix 12/1200", watts: 1200, type: "pure-sine" },
    mppt: buildType === "cabin" || buildType === "tiny-home"
      ? { brand: "Victron", model: "SmartSolar 150/45", maxChargeA: 45, maxPvV: 150 }
      : { brand: "Victron", model: "SmartSolar 100/30", maxChargeA: 30, maxPvV: 100 },
    dcdc: (buildType === "ute" || buildType === "campervan") ? { brand: "Victron", model: "Orion-Tr Smart 12/12-30A", outputA: 30 } : null,
  };
}

// ── Watt onboarding data type ────────────────────────────────────────────────
export interface WattOnboardingData {
  name: string;
  type: OffGridSystem["type"];
  region: {
    label: string;
    sunHours: number;
    lat: number;
    lon: number;
    country: string;
  };
  loads: Array<{
    id: string;
    label: string;
    watts: number;
    hours: number;
    isAc: boolean;
  }>;
  sizing: {
    dailyWh: number;
    batteryAh: number;
    solarW: number;
    systemVoltage: number;
    sunHours: number;
  };
}

// ── Generate preview system from Watt onboarding data ───────────────────────
export function generatePreviewFromWattData(wattData: WattOnboardingData): GeneratedSample {
  const now = new Date().toISOString();
  const systemId = generateId("sys");
  const meta = SYSTEM_TYPE_META[wattData.type] ?? SYSTEM_TYPE_META.van;
  const voltage = (wattData.sizing.systemVoltage) as OffGridSystem["voltage"];

  // Intentionally rich but imperfect — shows the value of fixing gaps
  const batteryQty = wattData.sizing.batteryAh > 200 ? 2 : 1;
  const panelW = Math.min(400, Math.ceil(wattData.sizing.solarW / 2));
  const panelQty = Math.max(2, Math.ceil(wattData.sizing.solarW / panelW));

  // MPPT slightly undersized to trigger health alerts
  const mpptMaxA = Math.ceil(wattData.sizing.solarW / voltage * 0.85); // intentionally 85% of needed
  const mpptModel = mpptMaxA <= 20 ? "SmartSolar 75/15" : mpptMaxA <= 30 ? "SmartSolar 100/30" : "SmartSolar 150/45";
  const mpptMaxV = mpptMaxA <= 20 ? 75 : mpptMaxA <= 30 ? 100 : 150;

  // Inverter: present but modest — they'll want to upgrade
  const inverterW = Math.max(1000, Math.ceil(wattData.sizing.dailyWh / 24 * 2));

  const system: OffGridSystem = {
    id: systemId,
    name: wattData.name,
    type: wattData.type,
    color: meta.color,
    voltage,
    powerMode: "ac-dc",
    vehicleMake: wattData.type === "van" ? "Mercedes-Benz" : wattData.type === "ute" ? "Toyota" : null,
    vehicleModel: wattData.type === "van" ? "Sprinter" : wattData.type === "ute" ? "HiLux" : null,
    vehicleYear: "2021",
    vehicleColor: null,
    alternator: (wattData.type === "van" || wattData.type === "ute" || wattData.type === "rv")
      ? { hasAlternator: true, alternatorAmps: 100, alternatorType: "standard", engineType: "diesel" }
      : null,
    existingComponents: {
      battery: {
        brand: "Victron Energy",
        model: `SmartLithium ${wattData.sizing.batteryAh}Ah`,
        ah: wattData.sizing.batteryAh,
        qty: batteryQty,
        chemistry: "lifepo4",
        voltageV: voltage,
      },
      panels: {
        brand: "Canadian Solar",
        model: `${panelW}W HiKu`,
        watts: panelW,
        qty: panelQty,
        voc: panelW > 300 ? 48.7 : 28.3,
        isc: panelW > 300 ? 10.1 : 7.5,
      },
      inverter: {
        brand: "Victron",
        model: `Phoenix ${voltage}/${inverterW}`,
        watts: inverterW,
        type: "pure-sine",
      },
      mppt: {
        brand: "Victron",
        model: mpptModel,
        maxChargeA: mpptMaxA,
        maxPvV: mpptMaxV,
      },
      dcdc: (wattData.type === "van" || wattData.type === "ute")
        ? { brand: "Redarc", model: "BCDC1225D", outputA: 25 }
        : null,
    },
    locationProfileIds: [],
    activeLocationProfileId: null,
    photoUrl: null,
    sortOrder: 0,
    buildStatus: "planning",
    primaryUse: "weekend",
    locationHint: wattData.region.label,
    autonomyDays: 2,
    createdAt: now,
    updatedAt: now,
  };

  // Location profile
  const locId = generateId("loc");
  const location: LocationProfile = {
    id: locId,
    systemId,
    name: "Home Base",
    locationName: wattData.region.label,
    lat: wattData.region.lat || null,
    lon: wattData.region.lon || null,
    country: wattData.region.country,
    selectedSeasons: ["summer", "autumn", "winter", "spring"],
    avgSunHours: wattData.region.sunHours,
    tilt: 15,
    roofDirection: 0,
    shadeRisk: "medium",
    selectedMount: "roof_fixed",
    selectedCharging: ["solar"],
    installationZones: [],
    autonomyDays: 2,
    createdAt: now,
    updatedAt: now,
  };

  // Travelling location for mobile builds
  const locations: LocationProfile[] = [location];
  const travellingTypes: OffGridSystem["type"][] = ["van", "rv", "marine", "ute"];
  if (travellingTypes.includes(wattData.type)) {
    const loc2Id = generateId("loc");
    const travellingLoc: LocationProfile = {
      id: loc2Id,
      systemId,
      name: "Travelling / Remote",
      locationName: "Remote",
      lat: -25.0,
      lon: 133.0,
      country: wattData.region.country,
      selectedSeasons: ["summer", "winter"],
      avgSunHours: Math.min(6.8, wattData.region.sunHours + 0.5),
      tilt: 0,
      roofDirection: 0,
      shadeRisk: "low",
      selectedMount: "roof_fixed",
      selectedCharging: ["solar"],
      installationZones: [],
      autonomyDays: 3,
      createdAt: now,
      updatedAt: now,
    };
    locations.push(travellingLoc);
  }

  system.locationProfileIds = locations.map((l) => l.id);
  system.activeLocationProfileId = locations[0]?.id ?? null;

  return { system, locations };
}

// ── Main generator ────────────────────────────────────────────────────────────
export function generateRichSample(buildType: BuildTypeId, stage: StageId): GeneratedSample {
  const now = new Date().toISOString();
  const systemId = generateId("sys");
  const vehicle = VEHICLE_PRESETS[buildType];
  const systemType = BUILD_TYPE_TO_SYSTEM_TYPE[buildType];
  const voltage = BUILD_TYPE_TO_VOLTAGE[buildType];
  const color = BUILD_TYPE_TO_COLOR[buildType];
  const components = buildComponents(buildType, stage);

  const buildStatus = stage === "planning" ? "planning" : stage === "mid-build" ? "building" : "built";

  const system: OffGridSystem = {
    id: systemId,
    name: SYSTEM_NAMES[buildType],
    type: systemType,
    color,
    voltage,
    powerMode: "ac-dc",
    vehicleMake: vehicle?.make ?? null,
    vehicleModel: vehicle?.model ?? null,
    vehicleYear: vehicle?.year ?? null,
    vehicleColor: null,
    alternator: (buildType === "ute" || buildType === "campervan" || buildType === "caravan")
      ? { hasAlternator: true, alternatorAmps: 100, alternatorType: "standard", engineType: "diesel" }
      : null,
    existingComponents: {
      battery: components.battery,
      panels: components.panels,
      inverter: components.inverter,
      mppt: components.mppt,
      dcdc: components.dcdc,
    },
    locationProfileIds: [],
    activeLocationProfileId: null,
    photoUrl: null,
    sortOrder: 0,
    buildStatus,
    primaryUse: buildType === "ute" ? "touring" : buildType === "cabin" || buildType === "tiny-home" ? "fulltime" : "weekend",
    locationHint: null,
    autonomyDays: 2,
    createdAt: now,
    updatedAt: now,
  };

  // Location 1: Detected home base
  const baseLocationPreset = detectBaseLocation();
  const loc1Id = generateId("loc");
  const location1: LocationProfile = {
    id: loc1Id,
    systemId,
    name: baseLocationPreset.name,
    locationName: baseLocationPreset.locationName,
    lat: baseLocationPreset.lat,
    lon: baseLocationPreset.lon,
    country: baseLocationPreset.country,
    selectedSeasons: ["summer", "autumn", "winter", "spring"],
    avgSunHours: baseLocationPreset.avgSunHours,
    tilt: 15,
    roofDirection: 0,
    shadeRisk: "medium",
    selectedMount: "roof_fixed",
    selectedCharging: components.panels ? ["solar"] : [],
    installationZones: [],
    autonomyDays: 2,
    createdAt: now,
    updatedAt: now,
  };

  // Location 2: Travelling / Remote (only for mobile build types)
  const locations: LocationProfile[] = [location1];
  const travellingTypes: BuildTypeId[] = ["campervan", "caravan", "boat", "ute"];
  if (travellingTypes.includes(buildType)) {
    const loc2Id = generateId("loc");
    const location2: LocationProfile = {
      id: loc2Id,
      systemId,
      name: TRAVELLING_LOCATION.name,
      locationName: TRAVELLING_LOCATION.locationName,
      lat: TRAVELLING_LOCATION.lat,
      lon: TRAVELLING_LOCATION.lon,
      country: TRAVELLING_LOCATION.country,
      selectedSeasons: ["summer", "winter"],
      avgSunHours: TRAVELLING_LOCATION.avgSunHours,
      tilt: 0,
      roofDirection: 0,
      shadeRisk: "low",
      selectedMount: "roof_fixed",
      selectedCharging: components.panels ? ["solar"] : [],
      installationZones: [],
      autonomyDays: 3,
      createdAt: now,
      updatedAt: now,
    };
    locations.push(location2);
  }

  // Update system with location refs
  system.locationProfileIds = locations.map((l) => l.id);
  system.activeLocationProfileId = locations[0]?.id ?? null;

  return { system, locations };
}

/**
 * Persist the generated sample to localStorage (and Supabase if logged in).
 * Immediately sets it as the active system so My Systems opens it right away.
 */
export function persistRichSample(sample: GeneratedSample): void {
  upsertSystem(sample.system);
  setActiveSystemId(sample.system.id);
  for (const loc of sample.locations) {
    upsertLocationProfile(loc);
  }
  // Update system location refs in localStorage
  const updatedSystem = { ...sample.system };
  upsertSystem(updatedSystem);
}

/** Check if a rich sample already exists (to avoid creating duplicates on re-visit) */
export function hasSampleSystem(): boolean {
  const raw = localStorage.getItem("offgrid_systems_v2");
  const systems = safeParseJson(raw, [] as { name?: string }[]);
  return systems.length > 0;
}

/** Mark that a sample was generated this session so we don't regenerate */
const SAMPLE_GENERATED_KEY = "offgrid_sample_generated_v1";
export function markSampleGenerated(): void {
  try { sessionStorage.setItem(SAMPLE_GENERATED_KEY, "1"); } catch { /* ignore */ }
}
export function wasSampleGenerated(): boolean {
  try { return sessionStorage.getItem(SAMPLE_GENERATED_KEY) === "1"; } catch { return false; }
}
