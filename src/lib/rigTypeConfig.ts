/**
 * Regional build type configuration
 * Shows region-relevant build types first, with appropriate descriptions.
 * This directly unlocks the addressable market — camper trailers, rooftop tents,
 * skoolies, truck campers, houseboats, narrowboats.
 */

import { SystemType } from "@/lib/systemData";
import { type SeasonKey } from "@/lib/seasonDetect";

export interface RegionalRigType {
  id: SystemType;
  label: string;
  icon: string;
  color: string;
  desc: string;
  regions: string[];        // ISO country codes where this type is popular
  priority: number;       // Higher = shown first for matching regions
  isLocal?: boolean; // set by getRigTypesForRegion when region-matched
}

// ── Full build type catalog — 9 distinct rig types with regional labels ──
export const ALL_RIG_TYPES: RegionalRigType[] = [
  { id: "van", label: "Van / Campervan", icon: "ri-car-line", color: "var(--color-build)", desc: "Weekend trips to full-time van life", regions: ["US", "EU", "UK", "AU", "NZ", "ZA", "CA"], priority: 115 },
  { id: "rv", label: "Motorhome / RV", icon: "ri-caravan-line", color: "var(--color-build)", desc: "Self-propelled with alternator charging and shore power", regions: ["US", "EU", "UK", "AU", "NZ", "ZA", "CA"], priority: 110 },
  { id: "caravan", label: "Caravan / Travel Trailer", icon: "ri-caravan-line", color: "var(--color-build)", desc: "Towed rig with solar and site power, no alternator", regions: ["US", "EU", "UK", "AU", "NZ", "ZA", "CA"], priority: 108 },
  { id: "truck", label: "4WD / Truck Camper", icon: "ri-truck-line", color: "var(--color-build)", desc: "Pickup trucks, utes, slide-on campers and tray-back builds", regions: ["AU", "US", "ZA", "CA"], priority: 105 },
  { id: "camper_trailer", label: "Camper Trailer", icon: "ri-tent-line", color: "var(--color-travel)", desc: "Lightweight towed camper for off-road overlanding", regions: ["US", "AU", "NZ", "ZA", "CA", "EU", "UK"], priority: 100 },
  { id: "rooftop_tent", label: "Rooftop Tent Rig", icon: "ri-tent-line", color: "var(--color-travel)", desc: "RTT on 4WD, SUV or overland vehicle", regions: ["US", "AU", "ZA", "CA", "EU", "UK", "NZ"], priority: 88 },
  { id: "cabin", label: "Off-Grid Building", icon: "ri-home-3-line", color: "var(--color-learn)", desc: "Cabins, sheds, tiny homes and workshops", regions: ["US", "EU", "UK", "AU", "NZ", "ZA", "CA"], priority: 90 },
  { id: "marine", label: "Boat / Watercraft", icon: "ri-ship-line", color: "var(--color-travel)", desc: "Yachts, houseboats, narrowboats and cruisers", regions: ["US", "EU", "UK", "AU", "NZ", "ZA", "CA"], priority: 80 },
  { id: "skoolie", label: "Skoolie / Bus", icon: "ri-bus-2-line", color: "var(--color-community)", desc: "School bus or coach conversion", regions: ["US", "EU", "UK", "AU", "CA"], priority: 60 },
];

// ── Regional label & description overrides ─────────────────────────────
export const REGIONAL_RIG_LABELS: Record<string, Record<string, string>> = {
  van: {
    US: "Van / Campervan", CA: "Van / Campervan", UK: "Campervan", AU: "Campervan", NZ: "Campervan", ZA: "Campervan", EU: "Campervan",
  },
  rv: {
    US: "Motorhome / RV", CA: "Motorhome / RV", UK: "Motorhome", AU: "Motorhome", NZ: "Motorhome", ZA: "Motorhome", EU: "Motorhome",
  },
  caravan: {
    US: "Travel Trailer / Fifth Wheel", CA: "Travel Trailer / Fifth Wheel", UK: "Caravan / Tourer", AU: "Caravan", NZ: "Caravan", ZA: "Caravan", EU: "Caravan / Trailer",
  },
  truck: {
    US: "Truck Camper / 4WD", CA: "Truck Camper / 4WD", AU: "Ute / 4WD / Tray-back", NZ: "Ute / 4WD", ZA: "Bakkie / 4WD",
  },
  camper_trailer: {
    US: "Camper Trailer / Pop-up", CA: "Camper Trailer / Pop-up", AU: "Camper Trailer", NZ: "Camper Trailer", ZA: "Camper Trailer", EU: "Camping Trailer", UK: "Camping Trailer",
  },
  rooftop_tent: {
    US: "Rooftop Tent Rig", CA: "Rooftop Tent Rig", UK: "Rooftop Tent", AU: "Rooftop Tent", NZ: "Rooftop Tent", ZA: "Rooftop Tent", EU: "Rooftop Tent",
  },
  cabin: {
    US: "Off-Grid Cabin / Tiny Home", CA: "Off-Grid Cabin / Tiny Home", UK: "Off-Grid Cabin / Shed", AU: "Off-Grid Cabin / Shed", NZ: "Off-Grid Cabin / Shed", ZA: "Off-Grid Cabin", EU: "Off-Grid Cabin",
  },
  marine: {
    US: "Boat / Marine", CA: "Boat / Marine", UK: "Boat / Narrowboat", AU: "Boat / Marine", NZ: "Boat / Marine", ZA: "Boat / Marine", EU: "Boat / Yacht",
  },
  skoolie: {
    US: "Skoolie / Bus", CA: "Skoolie / Bus", UK: "Bus Conversion", AU: "Bus Conversion", NZ: "Bus Conversion", ZA: "Bus Conversion", EU: "Bus Conversion",
  },
};

export const REGIONAL_RIG_DESCRIPTIONS: Record<string, Record<string, string>> = {
  rv: {
    default: "Self-propelled motorhomes and RVs with engine alternator charging",
    US: "Self-propelled motorhomes with alternator charging and shore power",
    CA: "Self-propelled motorhomes with alternator charging and shore power",
    UK: "Motorhomes with engine charging and on-site hookup",
    AU: "Motorhomes with alternator charging and 240V hookup",
    EU: "Self-propelled motorhomes with engine charging",
  },
  caravan: {
    default: "Towed caravans and travel trailers with solar and site power",
    US: "Towed travel trailers and fifth wheels — solar and site power, no alternator",
    CA: "Towed travel trailers and fifth wheels — solar and site power",
    UK: "Caravans and tourers — towed with solar and mains hookup",
    AU: "Caravans — towed rigs with solar and 240V site power",
    EU: "Caravans and trailers — towed with solar and mains hookup",
  },
  camper_trailer: {
    default: "Lightweight towed camper for off-road overlanding",
    US: "Lightweight pop-up or off-road camper trailer — pure 12V solar, no mains",
    CA: "Lightweight pop-up or off-road camper trailer — pure 12V solar",
    AU: "Off-road camper trailer — compact but capable for remote touring",
    NZ: "Off-road camper trailer — compact but capable for remote touring",
    ZA: "Off-road camper trailer — compact but capable for remote touring",
  },
  truck: {
    default: "Pickup trucks, utes and slide-on campers",
    US: "Pickup trucks with camper shells or slide-ons — alternator + solar",
    CA: "Pickup trucks with camper shells or slide-ons — alternator + solar",
    AU: "Utes and tray-back campers — alternator charging + solar",
    NZ: "Utes and tray-back campers — alternator charging + solar",
    ZA: "Bakkies and canopy campers — alternator charging + solar",
  },
  cabin: {
    default: "Cabins, sheds, tiny homes and workshops",
    US: "Off-grid cabins and tiny homes — 24V solar + generator backup",
    CA: "Off-grid cabins and tiny homes — 24V solar + generator backup",
    UK: "Off-grid cabins and sheds — 24V solar + mains backup",
    AU: "Off-grid cabins and sheds — 24V solar + generator backup",
  },
};
function getBrowserLocaleCountry(): string {
  try {
    const lang = navigator.language || "en-AU";
    const parts = lang.split("-");
    return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : "";
  } catch {
    return "";
  }
}

function detectRegion(): string {
  const country = getBrowserLocaleCountry();
  // Map to our region buckets
  const auNz = new Set(["AU", "NZ"]);
  const za = new Set(["ZA"]);
  const ukEu = new Set(["GB", "IE", "FR", "DE", "ES", "IT", "NL", "BE", "AT", "CH", "PT", "DK", "SE", "NO", "FI", "PL", "CZ", "SK", "HU", "SI", "HR", "LT", "LV", "EE", "BG", "RO", "GR", "MT", "CY", "LU"]);
  const usCa = new Set(["US", "CA"]);

  if (auNz.has(country)) return "AU";
  if (za.has(country)) return "ZA";
  if (ukEu.has(country)) return "UK";
  if (usCa.has(country)) return "US";
  return "";
}

// ── Get build types for a given region — region-first, then global ────────
export function getRigTypesForRegion(region?: string): RegionalRigType[] {
  const detected = region ?? detectRegion();

  // Types that match the user's region get higher effective priority
  const scored = ALL_RIG_TYPES.map((bt) => {
    const isLocal = bt.regions.includes(detected);
    const effectivePriority = isLocal ? bt.priority + 1000 : bt.priority;
    return { ...bt, _effectivePriority: effectivePriority, _isLocal: isLocal };
  });

  // Sort by effective priority descending
  scored.sort((a, b) => b._effectivePriority - a._effectivePriority);

  // Apply regional label/description overrides
  return scored.map((s) => {
    const regionalLabel = REGIONAL_RIG_LABELS[s.id]?.[detected];
    const regionalDesc = REGIONAL_RIG_DESCRIPTIONS[s.id]?.[detected] ?? REGIONAL_RIG_DESCRIPTIONS[s.id]?.default;
    return {
      id: s.id,
      label: regionalLabel ?? s.label,
      icon: s.icon,
      color: s.color,
      desc: regionalDesc ?? s.desc,
      regions: s.regions,
      priority: s.priority,
      isLocal: s._isLocal,
    };
  });
}

// ── Get a single build type by ID ────────────────────────────────────────
export function getRigType(id: SystemType): RegionalRigType | undefined {
  return ALL_RIG_TYPES.find((bt) => bt.id === id);
}

export const DEFAULT_LOADS_BY_TYPE: Record<string, string[]> = {
  // van: fridge + lights + phone + fan — universals. No heater (many use gas or nothing).
  van:            ["fridge", "lights", "phone", "fan"],
  // rv: fridge + lights + pump + fan — universals. Heater optional.
  rv:             ["fridge", "lights", "pump", "fan"],
  // caravan: same as RV profile
  caravan:        ["fridge", "lights", "pump", "fan"],
  // truck: fridge + lights + phone — bare minimum. No heater default.
  truck:          ["fridge", "lights", "phone"],
  // camper trailer: lights + phone + fridge
  camper_trailer: ["lights", "phone", "fridge"],
  // rooftop tent: lights + phone + fan
  rooftop_tent:   ["lights", "phone", "fan"],
  // cabin: fridge + lights + router + pump
  cabin:          ["fridge", "lights", "router", "pump"],
  // marine: fridge + nav + lights + vhf (safety essentials only)
  marine:         ["fridge", "nav", "lights", "vhf"],
  // skoolie: fridge + lights + pump + fan
  skoolie:        ["fridge", "lights", "pump", "fan"],
};

// ── Default AC loads pre-selection (most common comfort appliances) ─────
export const AC_DEFAULTS_BY_TYPE: Record<string, string[]> = {
  van:          ["microwave", "toaster", "coffee"],
  rv:           ["microwave", "kettle", "coffee", "toaster"],
  caravan:      ["microwave", "kettle", "coffee", "toaster"],
  truck:        ["coffee", "toaster"],
  camper_trailer: ["microwave", "coffee", "toaster"],
  rooftop_tent: ["coffee", "toaster", "microwave"],
  cabin:        ["microwave", "kettle", "coffee", "toaster", "induction"],
  marine:       ["coffee", "microwave"],
  skoolie:      ["microwave", "kettle", "coffee", "toaster", "induction"],
};

// ── Dynamic loads per build type ─────────────────────────────────────────
export type LoadTier = "essential" | "comfort" | "luxury";

export interface QuickLoad {
  id: string;
  label: string;
  icon: string;
  watts: number;
  hours: number;
  /** Quantity — how many of this appliance. Defaults to 1. Drives daily Wh:
   *  watts × hours × dutyCycle × qty × acOverhead.
   *  Wizard presets bake qty into the watts field (e.g. 15W already covers 3 LED strips).
   *  Saved LoadItems may have per-unit watts with qty > 1 (e.g. 5W × qty 4 = 20W). */
  qty?: number;
  isAc: boolean;
  /** Tier: essential = must-have, comfort = nice-to-have, power = high-draw luxury */
  tier: LoadTier;
  /** Duty cycle 0-1 for intermittent loads (fridge cycles, pump runs, etc). 
   *  Effective Wh = watts × hours × dutyCycle. If omitted, defaults to 1.
   */
  dutyCycle?: number;
  /** Human-readable note about why the hours/duty are realistic */
  realityNote?: string;
  /** Seasonal hour overrides — if a season is not present, falls back to `hours`.
   *  Used by the wizard to compute worst-case dailyWh across selected seasons. */
  seasonalHours?: Partial<Record<SeasonKey, number>>;
  /** Standby / phantom draw when the appliance is "off" but still connected (AC loads only).
   *  If an inverter is present, its standby wattage is rolled up to include the sum of all
   *  connected AC appliance standby draws. */
  standbyWatts?: number;
  /** Startup surge multiplier — the inrush current when the appliance first turns on.
   *  Applied to peak load calculation for inverter sizing. e.g. fridge compressor = 5× running watts. */
  startupSurgeMultiplier?: number;
}

export const QUICK_LOADS_BY_TYPE: Record<string, QuickLoad[]> = {
  van: [
    { id: "fridge", label: "Fridge", icon: "ri-fridge-line", watts: 60, hours: 24, isAc: false, tier: "essential", dutyCycle: 0.4, startupSurgeMultiplier: 5, realityNote: "Compressor runs ~40% of the time in a 40L van fridge (cycling on/off). Every van build overestimates this by 60% if they assume 24h run.", seasonalHours: { summer: 24, autumn: 24, winter: 24, spring: 24 } },
    { id: "lights", label: "LED Lights", icon: "ri-lightbulb-line", watts: 15, hours: 5, isAc: false, tier: "essential", realityNote: "5h avg — shorter in summer, longer in winter. 15W covers 3-4 LED strips.", seasonalHours: { summer: 3, autumn: 5, winter: 7, spring: 5 } },
    { id: "phone", label: "Phone Charger", icon: "ri-smartphone-line", watts: 10, hours: 2, isAc: false, tier: "essential", realityNote: "Modern phones charge in 1-2h. Most people top up, not full-cycle." },
    { id: "pump", label: "Water Pump", icon: "ri-drop-line", watts: 40, hours: 0.2, isAc: false, tier: "comfort", dutyCycle: 0.8, startupSurgeMultiplier: 3, realityNote: "Realistic van use: 3 bursts per day (morning washup, lunch rinse, evening dishes) = ~12 mins total. Add a pump variant to switch between sink-only and shower rigs.", seasonalHours: { summer: 0.27, autumn: 0.2, winter: 0.17, spring: 0.2 } },
    { id: "fan", label: "Ventilation Fan", icon: "ri-temp-cold-line", watts: 25, hours: 8, isAc: false, tier: "essential", realityNote: "Summer: daytime cooling 10-12h. Autumn/winter: 1-1.5h evening condensation purge when heater runs — not 6h. 8h is summer average.", seasonalHours: { summer: 12, autumn: 1.5, winter: 1, spring: 6 } },
    { id: "hotwater", label: "Water Heater", icon: "ri-drop-line", watts: 10, hours: 0.5, isAc: false, tier: "comfort", dutyCycle: 1, realityNote: "Truma Combi, Suburban or Dometic gas water heater. Only ~10W DC for ignition board and exhaust fan. Heat comes from LPG \u2014 not your battery." },
    { id: "heater", label: "Diesel Heater", icon: "ri-fire-line", watts: 30, hours: 6, isAc: false, tier: "comfort", realityNote: "Victorian autumn: 9-12°C nights — runs 6pm-11pm + 5am-8am = ~8h. Winter runs longer (10h). Summer/spring: not needed.", seasonalHours: { summer: 0, autumn: 8, winter: 10, spring: 0 } },
    { id: "router", label: "Mobile Router / Hotspot", icon: "ri-wifi-line", watts: 15, hours: 10, isAc: false, tier: "comfort", realityNote: "Mobile 4G/5G router, hotspot or Starlink. Select a model to dial in the wattage. Most van travellers don't run it 24/7.", seasonalHours: { summer: 10, autumn: 10, winter: 10, spring: 10 } },
    { id: "laptop", label: "Laptop", icon: "ri-computer-line", watts: 50, hours: 4, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "50W DC adapter draw. Many vanlifers work remotely — 4h is conservative.", seasonalHours: { summer: 3, autumn: 4, winter: 5, spring: 4 } },
    { id: "tv", label: "TV / Monitor", icon: "ri-tv-line", watts: 60, hours: 3, isAc: true, tier: "comfort", standbyWatts: 5, realityNote: "Small LED TV for movie nights. 3h typical — more on rainy days.", seasonalHours: { summer: 2, autumn: 3, winter: 4, spring: 3 } },
    { id: "coffee", label: "Coffee Machine", icon: "ri-cup-line", watts: 1000, hours: 0.17, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "Default: drip coffee maker — 1000W for 10 mins per pot = 0.17h. Switch to Nespresso variant for 1 min/shot, or Espresso for 5-6 mins. All need inverter." },
    { id: "microwave", label: "Microwave", icon: "ri-restaurant-line", watts: 1300, hours: 0.08, isAc: true, tier: "comfort", standbyWatts: 3, startupSurgeMultiplier: 3, realityNote: "CRITICAL: 900W is the cooking OUTPUT, ~1300W is the actual battery draw. 1 reheat at 5 mins = 0.08h. Size your inverter for 1300W, not 900W." },
    { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", watts: 1200, hours: 0.12, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "1L 1200W kettle boils in ~3.5 mins. 2 boils/day (morning + afternoon) = ~7 mins total. Select 12V kettle variant (~40 min/boil at 150W) to skip the inverter." },
    { id: "toaster", label: "Toaster", icon: "ri-restaurant-2-line", watts: 700, hours: 0.08, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "700W toaster: one breakfast round takes ~5 mins = 0.08h. Camping toaster variant uses stovetop only (0W electric)." },
    { id: "airfryer", label: "Air Fryer", icon: "ri-oil-line", watts: 1500, hours: 0.3, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "2-3L air fryer: 18 mins for chips, 25 for chicken. 0.3h = one meal. Needs a beefy inverter." },
    { id: "ac", label: "Air Con", icon: "ri-temp-cold-line", watts: 1500, hours: 2, isAc: true, tier: "luxury", dutyCycle: 0.5, startupSurgeMultiplier: 3, standbyWatts: 3, realityNote: "CRITICAL: Rooftop van AC is 1200-1800W. It cycles ~50% of the time. We show avg wattage (750W) not peak.", seasonalHours: { summer: 4, autumn: 0, winter: 0, spring: 0 } },
  ],
  rv: [
    { id: "fridge", label: "Fridge", icon: "ri-fridge-line", watts: 70, hours: 24, isAc: false, tier: "essential", dutyCycle: 0.42, realityNote: "60L+ fridge in a larger RV. Bigger volume = longer compressor runs. ~42% duty cycle." },
    { id: "lights", label: "LED Lights", icon: "ri-lightbulb-line", watts: 25, hours: 5, isAc: false, tier: "essential", realityNote: "More lights in an RV — living area, kitchen, bedroom, bathroom. 25W × 5h = realistic.", seasonalHours: { summer: 3, autumn: 5, winter: 7, spring: 4 } },
    { id: "pump", label: "Water Pump", icon: "ri-drop-line", watts: 40, hours: 0.25, isAc: false, tier: "essential", dutyCycle: 0.8, realityNote: "RV has shower + sink. ~15 min total run time with pump cycling on/off." },
    { id: "fan", label: "Ventilation Fan", icon: "ri-temp-cold-line", watts: 25, hours: 8, isAc: false, tier: "essential", realityNote: "Summer: daytime cooling 10-12h. Autumn/winter: 1-1.5h evening condensation purge when heater runs — not 6h. 8h is the year-round average.", seasonalHours: { summer: 12, autumn: 1.5, winter: 1, spring: 8 } },
    { id: "inverter", label: "Inverter Standby", icon: "ri-flashlight-line", watts: 20, hours: 24, isAc: false, tier: "essential", realityNote: "Larger inverter = higher standby. 2000W+ inverters often draw 20-30W idle." },
    { id: "router", label: "Mobile Router / Hotspot", icon: "ri-wifi-line", watts: 15, hours: 16, isAc: false, tier: "comfort", realityNote: "Mobile 4G/5G router, hotspot or Starlink. Select a model to change wattage. Add it if you run it most of the day.", seasonalHours: { summer: 16, autumn: 16, winter: 16, spring: 16 } },
    { id: "heater", label: "Diesel / Gas Heater", icon: "ri-fire-line", watts: 30, hours: 6, isAc: false, tier: "comfort", realityNote: "Seasonal: 0h summer/spring, 10h winter. Autumn Victorian nights 9-12°C — runs 6pm-11pm + 5am-8am = ~8h. Only include if you have one installed.", seasonalHours: { summer: 0, autumn: 8, winter: 10, spring: 0 } },
    { id: "hotwater", label: "Water Heater", icon: "ri-drop-line", watts: 10, hours: 1, isAc: false, tier: "comfort", realityNote: "RV gas water heater (Suburban SW6DE, Dometic, Truma). ~10W DC for control and fan. Hot water from LPG. Electric element is 1200W+ if you switch modes." },
    { id: "phone", label: "Phone Charger", icon: "ri-smartphone-line", watts: 10, hours: 2, isAc: false, tier: "comfort", realityNote: "Phones and tablets charge fast. 2h covers multiple devices." },
    { id: "coffee", label: "Coffee Machine", icon: "ri-cup-line", watts: 1000, hours: 0.17, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "1 pot of drip coffee: ~1000W for 10 mins = 0.17h. Select Nespresso for a 25-second shot instead. Both need an inverter." },
    { id: "laptop", label: "Laptop", icon: "ri-computer-line", watts: 50, hours: 4, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "50W DC adapter draw. Many RVers work remotely — 4h is conservative.", seasonalHours: { summer: 3, autumn: 4, winter: 5, spring: 4 } },
    { id: "tv", label: "TV / Monitor", icon: "ri-tv-line", watts: 80, hours: 3, isAc: true, tier: "comfort", standbyWatts: 5, realityNote: "32\" LED TV ~80-100W. Evening movie or news — 3h typical.", seasonalHours: { summer: 2, autumn: 3, winter: 4, spring: 3 } },
    { id: "microwave", label: "Microwave", icon: "ri-restaurant-line", watts: 1300, hours: 0.08, isAc: true, tier: "comfort", standbyWatts: 3, realityNote: "CRITICAL: 900W output = ~1300W battery draw. 1 reheat at 5 mins = 0.08h. Never size inverter for output wattage." },
    { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", watts: 1200, hours: 0.15, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "1.2L 1200W kettle boils in ~3.5-5 mins. 2 boils/day (morning + afternoon) = 0.15h." },
    { id: "toaster", label: "Toaster", icon: "ri-restaurant-2-line", watts: 800, hours: 0.13, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "800W 2-slice toaster: one breakfast round takes ~4-5 mins. 0.13h = 8 mins = 1-2 rounds." },
    { id: "airfryer", label: "Air Fryer", icon: "ri-oil-line", watts: 1500, hours: 0.3, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "3-4L air fryer for 2 people. 18-25 mins per meal = 0.3h." },
    { id: "ac", label: "Air Con", icon: "ri-temp-cold-line", watts: 1500, hours: 2, isAc: true, tier: "luxury", dutyCycle: 0.5, standbyWatts: 3, realityNote: "CRITICAL: Rooftop RV AC is 1200-1800W. It cycles ~50% of the time — compressor on/off. We show avg wattage (750W) not peak.", seasonalHours: { summer: 4, autumn: 0, winter: 0, spring: 0 } },
    { id: "washing", label: "Washing Machine", icon: "ri-t-shirt-line", watts: 400, hours: 1, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "Small RV washer. Cold wash only. 1h cycle. Popular in full-time RVs." },
    { id: "induction", label: "Induction Cooktop", icon: "ri-restaurant-line", watts: 1800, hours: 0.25, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "Single induction burner replaces gas cooktop. Needs 2000W+ inverter. Growing trend in RVs." },
  ],
  cabin: [
    { id: "fridge", label: "Fridge", icon: "ri-fridge-line", watts: 90, hours: 24, isAc: false, tier: "essential", dutyCycle: 0.45, realityNote: "150L+ household fridge. Larger volume, frequent door opening = ~45% duty." },
    { id: "lights", label: "LED Lights", icon: "ri-lightbulb-line", watts: 40, hours: 6, isAc: false, tier: "essential", realityNote: "Whole-cabin lighting: kitchen, living, bedroom, bathroom. 6h avg (longer in winter).", seasonalHours: { summer: 4, autumn: 6, winter: 8, spring: 5 } },
    { id: "pump", label: "Water Pump", icon: "ri-drop-line", watts: 60, hours: 0.2, isAc: false, tier: "essential", dutyCycle: 0.7, realityNote: "Cabin has shower, toilet, kitchen sink. Pump runs when pressure drops. ~12 mins total daily runtime." },
    { id: "router", label: "Router / WiFi", icon: "ri-wifi-line", watts: 15, hours: 24, isAc: false, tier: "comfort", realityNote: "Cabin WiFi router, hotspot or Starlink. Select a model to change wattage. Most off-grid cabins run it 24/7.", seasonalHours: { summer: 24, autumn: 24, winter: 24, spring: 24 } },
    { id: "heater", label: "Diesel / Gas Heater", icon: "ri-fire-line", watts: 30, hours: 8, isAc: false, tier: "comfort", realityNote: "Seasonal: 0h summer, 12h winter. Cabin heating runs longer than a van — bigger space to heat.", seasonalHours: { summer: 0, autumn: 6, winter: 12, spring: 0 } },
    { id: "fan", label: "Ventilation Fan", icon: "ri-temp-cold-line", watts: 40, hours: 6, isAc: false, tier: "comfort", realityNote: "Ceiling fans or exhaust fans. 6h summer, 1h winter.", seasonalHours: { summer: 10, autumn: 4, winter: 1, spring: 5 } },
    { id: "phone", label: "Phone Charger", icon: "ri-smartphone-line", watts: 10, hours: 2, isAc: false, tier: "comfort", realityNote: "Phones charge fast. 2h = multiple devices." },
    { id: "tv", label: "TV / Monitor", icon: "ri-tv-line", watts: 100, hours: 3, isAc: true, tier: "comfort", standbyWatts: 5, realityNote: "40\" LED TV. Evening viewing 3-4h.", seasonalHours: { summer: 2, autumn: 3, winter: 5, spring: 3 } },
    { id: "laptop", label: "Laptop", icon: "ri-computer-line", watts: 50, hours: 5, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "Remote work from cabin: 5h realistic. Often 8h+ for full-time.", seasonalHours: { summer: 4, autumn: 5, winter: 6, spring: 5 } },
    { id: "tools", label: "Power Tools", icon: "ri-tools-line", watts: 800, hours: 0.5, isAc: true, tier: "comfort", realityNote: "Workshop use is intermittent. 0.5h = 30 mins of actual tool runtime." },
    { id: "coffee", label: "Coffee Machine", icon: "ri-cup-line", watts: 1000, hours: 0.33, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "Cabin household: 2-3 brews/day × 10 mins = 0.33h. Needs inverter." },
    { id: "microwave", label: "Microwave", icon: "ri-restaurant-line", watts: 1300, hours: 0.17, isAc: true, tier: "comfort", standbyWatts: 3, realityNote: "CRITICAL: 900W output = ~1300W input. 2 reheats/day at 5 mins = 0.17h for household." },
    { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", watts: 1200, hours: 0.2, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "1.7L kettle: 3-4 boils/day family use = ~12-14 mins = 0.2h." },
    { id: "toaster", label: "Toaster", icon: "ri-restaurant-2-line", watts: 800, hours: 0.17, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "800W toaster: family breakfast = 2 rounds × 5 mins = 0.17h." },
    { id: "airfryer", label: "Air Fryer", icon: "ri-oil-line", watts: 1500, hours: 0.33, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "5L family air fryer: one meal cook = 20 mins = 0.33h." },
    { id: "washing", label: "Washing Machine", icon: "ri-t-shirt-line", watts: 500, hours: 1, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "Small front-loader: 300W wash, 1500W heat. Avg 500W over 1h cycle. Cold wash = half." },
    { id: "induction", label: "Induction Cooktop", icon: "ri-restaurant-line", watts: 1800, hours: 0.25, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "Single induction burner. 15 mins boil. Needs 2000W+ inverter. Popular cabin upgrade from gas." },
    { id: "hotwater", label: "Hot Water", icon: "ri-drop-line", watts: 1200, hours: 2, isAc: true, tier: "luxury", dutyCycle: 0.25, standbyWatts: 1, realityNote: "Electric hot water is power-hungry. Consider gas for off-grid. 2h = one tank heat cycle. Element cycles on/off to maintain temp (~25% duty once hot)." },
    { id: "ac", label: "Air Con", icon: "ri-temp-cold-line", watts: 1500, hours: 3, isAc: true, tier: "luxury", standbyWatts: 3, realityNote: "Mini-split or window unit. 1500W is realistic for a small cabin.", seasonalHours: { summer: 6, autumn: 0, winter: 0, spring: 1 } },
  ],
  marine: [
    { id: "fridge", label: "Fridge", icon: "ri-fridge-line", watts: 60, hours: 24, isAc: false, tier: "essential", dutyCycle: 0.45, realityNote: "Marine fridge: similar to van but salt air makes seals work harder. ~45% duty." },
    { id: "nav", label: "Navigation", icon: "ri-compass-3-line", watts: 30, hours: 8, isAc: false, tier: "essential", realityNote: "GPS + chart plotter + AIS. ~30W combined. 8h while underway." },
    { id: "lights", label: "LED Lights", icon: "ri-lightbulb-line", watts: 25, hours: 8, isAc: false, tier: "essential", realityNote: "Navigation lights + cabin lights. 8h covers evening to dawn." },
    { id: "vhf", label: "VHF Radio", icon: "ri-radio-line", watts: 25, hours: 24, isAc: false, tier: "essential", dutyCycle: 0.12, realityNote: "CRITICAL FIX: VHF draws 25W only when TRANSMITTING. Receive is ~3W. Realistic: 3W × 24h + 25W × 0.1h = ~75Wh. Old value was 200Wh — inflated by 2.7×." },
    { id: "bilge", label: "Bilge Pump", icon: "ri-water-flash-line", watts: 60, hours: 0.1, isAc: false, tier: "essential", dutyCycle: 0.3, realityNote: "CRITICAL FIX: Bilge pump is automatic. In calm weather: 0-2 cycles/day (2 mins). In heavy weather: 10+ cycles. We use 0.1h × 30% = realistic baseline. Old value was 60Wh — inflated 20×." },
    { id: "heater", label: "Diesel / Cabin Heater", icon: "ri-fire-line", watts: 30, hours: 6, isAc: false, tier: "comfort", realityNote: "Marine cabin heater: 30W fan draw. Cold passages = 10h+. Seasonal: 0h summer/spring.", seasonalHours: { summer: 0, autumn: 4, winter: 10, spring: 0 } },
    { id: "router", label: "Marine Router / WiFi", icon: "ri-wifi-line", watts: 15, hours: 12, isAc: false, tier: "comfort", realityNote: "Marine 4G/WiFi router or Starlink Roam. Select a model to change wattage. 12h = daytime use at anchor." },
    { id: "pump", label: "Water Pump", icon: "ri-drop-line", watts: 40, hours: 0.15, isAc: false, tier: "comfort", dutyCycle: 0.7, realityNote: "Galley and head pump. Intermittent use. ~9 mins total per day." },
    { id: "autopilot", label: "Autopilot", icon: "ri-steering-2-line", watts: 50, hours: 12, isAc: false, tier: "comfort", realityNote: "Autopilot draw varies 30-80W depending on sea state. 50W × 12h = moderate conditions." },
    { id: "inverter", label: "Inverter Standby", icon: "ri-flashlight-line", watts: 15, hours: 24, isAc: false, tier: "comfort", realityNote: "Only added when AC loads selected. Marine inverters often run 24/7 for convenience." },
    { id: "tv", label: "TV / Monitor", icon: "ri-tv-line", watts: 80, hours: 3, isAc: true, tier: "comfort", standbyWatts: 5, realityNote: "32\" LED TV at anchor. 3h evening viewing." },
    { id: "laptop", label: "Laptop", icon: "ri-computer-line", watts: 50, hours: 3, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "Navigation planning, weather forecasts, email. 3h at anchor." },
    { id: "fan", label: "Ventilation Fan", icon: "ri-temp-cold-line", watts: 25, hours: 6, isAc: false, tier: "comfort", realityNote: "Cabin ventilation at anchor. 6h summer, 1h winter.", seasonalHours: { summer: 8, autumn: 4, winter: 1, spring: 4 } },
    { id: "coffee", label: "Coffee Machine", icon: "ri-cup-line", watts: 1000, hours: 0.2, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "Morning ritual — drip machine ~1000W for 10 mins. Needs inverter." },
    { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", watts: 1200, hours: 0.15, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "Same as other builds. 0.15h = 9 mins for 2 cups." },
    { id: "microwave", label: "Microwave", icon: "ri-restaurant-line", watts: 1300, hours: 0.15, isAc: true, tier: "comfort", standbyWatts: 3, realityNote: "Same safety fix: 900W output = 1300W input." },
    { id: "watermaker", label: "Watermaker", icon: "ri-drop-line", watts: 400, hours: 2, isAc: true, tier: "luxury", standbyWatts: 1, realityNote: "Small 12V watermaker: 400W. Runs 2h to fill tanks. Offshore: daily. Coastal: every few days." },
    { id: "windlass", label: "Anchor Windlass", icon: "ri-anchor-line", watts: 1500, hours: 0.05, isAc: true, tier: "luxury", realityNote: "Windlass draws 1000-2000W but only runs 2-3 mins per anchor operation. 0.05h = 3 mins." },
    { id: "washing", label: "Washing Machine", icon: "ri-t-shirt-line", watts: 400, hours: 1, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "Small marine washer. Cold wash only. 1h cycle." },
  ],
  truck: [
    { id: "fridge", label: "Fridge", icon: "ri-fridge-line", watts: 50, hours: 24, isAc: false, tier: "essential", dutyCycle: 0.38, realityNote: "Canopy fridge: 30-50L. Smaller = less duty. Hot canopy = higher duty. 38% is the sweet spot." },
    { id: "lights", label: "LED Lights", icon: "ri-lightbulb-line", watts: 20, hours: 5, isAc: false, tier: "essential", realityNote: "Camp lights + work lights. 20W = 4-5 LED bars." },
    { id: "phone", label: "Phone Charger", icon: "ri-smartphone-line", watts: 10, hours: 2, isAc: false, tier: "essential", realityNote: "Same as van: modern phones charge fast." },
    { id: "uhf", label: "UHF Radio", icon: "ri-radio-line", watts: 25, hours: 8, isAc: false, tier: "essential", dutyCycle: 0.15, realityNote: "CRITICAL FIX: UHF draws 25W transmit, ~5W receive. Convoy chatter: mostly receive. 5W × 8h + 25W × 0.1h = ~43Wh." },
    { id: "heater", label: "Diesel Heater", icon: "ri-fire-line", watts: 30, hours: 6, isAc: false, tier: "comfort", realityNote: "Seasonal: 0h summer/spring, 10h winter. 30W fan draw. Add only if you actually have one installed.", seasonalHours: { summer: 0, autumn: 4, winter: 10, spring: 0 } },
    { id: "router", label: "Mobile Router / Hotspot", icon: "ri-wifi-line", watts: 15, hours: 8, isAc: false, tier: "comfort", realityNote: "Mobile hotspot, router or Starlink. Select a model to change wattage. 8h = workday + evening use." },
    { id: "inverter", label: "Inverter Standby", icon: "ri-flashlight-line", watts: 15, hours: 24, isAc: false, tier: "essential", realityNote: "Only added when AC loads selected. Small inverter = low standby." },
    { id: "laptop", label: "Laptop", icon: "ri-computer-line", watts: 50, hours: 3, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "Field laptop use: 3h realistic for remote work or mapping." },
    { id: "tv", label: "TV / Monitor", icon: "ri-tv-line", watts: 60, hours: 2, isAc: true, tier: "comfort", standbyWatts: 5, realityNote: "Small LED TV at camp. 2h typical for evening news or a movie." },
    { id: "fan", label: "Ventilation Fan", icon: "ri-temp-cold-line", watts: 25, hours: 6, isAc: false, tier: "comfort", realityNote: "Canopy ventilation: 6h in summer, 1h in winter.", seasonalHours: { summer: 10, autumn: 4, winter: 1, spring: 5 } },
    { id: "coffee", label: "Coffee Machine", icon: "ri-cup-line", watts: 1000, hours: 0.17, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "1 pot of drip coffee at camp: ~1000W for 10 mins = 0.17h. Needs inverter." },
    { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", watts: 1200, hours: 0.15, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "1200W kettle: 2 brews/day = ~7-9 mins = 0.15h. Select 12V variant to skip inverter." },
    { id: "toaster", label: "Toaster", icon: "ri-restaurant-2-line", watts: 700, hours: 0.13, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "700W 2-slice toaster: one breakfast round ~5 mins = 0.13h." },
    { id: "microwave", label: "Microwave", icon: "ri-restaurant-line", watts: 1300, hours: 0.08, isAc: true, tier: "comfort", standbyWatts: 3, realityNote: "CRITICAL: ~1300W battery draw for 900W output. 1 reheat at 5 mins = 0.08h." },
    { id: "airfryer", label: "Air Fryer", icon: "ri-oil-line", watts: 1500, hours: 0.3, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "2-3L mini air fryer for camp cooking. 18 mins per meal." },
    { id: "compressor", label: "Air Compressor", icon: "ri-windy-line", watts: 800, hours: 0.2, isAc: true, tier: "luxury", realityNote: "12V compressor for tyres: 300-800W. 0.2h = 12 mins for 4 tyres." },
    { id: "winch", label: "Winch", icon: "ri-anchor-line", watts: 5000, hours: 0.03, isAc: true, tier: "luxury", realityNote: "CRITICAL FIX: Winch draws 4000-6000W under load. 0.03h = 2 mins recovery time." },
    { id: "nav", label: "GPS / Navigation", icon: "ri-compass-3-line", watts: 15, hours: 6, isAc: false, tier: "comfort", realityNote: "Dedicated GPS or tablet nav. 6h while driving remote tracks." },
    { id: "speaker", label: "Bluetooth Speaker", icon: "ri-sound-module-line", watts: 10, hours: 4, isAc: false, tier: "comfort", realityNote: "Camp tunes. 10W realistic for a decent portable speaker." },
    { id: "air_pump", label: "Air Pump", icon: "ri-windy-line", watts: 60, hours: 0.15, isAc: false, tier: "comfort", realityNote: "Mattress / inflatable pump. 0.15h = setup + pack down." },
  ],
  rooftop_tent: [
    { id: "lights", label: "LED Lights", icon: "ri-lightbulb-line", watts: 15, hours: 4, isAc: false, tier: "essential", realityNote: "Camp lights: 4h evening use." },
    { id: "phone", label: "Phone Charger", icon: "ri-smartphone-line", watts: 10, hours: 2, isAc: false, tier: "essential", realityNote: "Same fast-charge." },
    { id: "fan", label: "Ventilation Fan", icon: "ri-temp-cold-line", watts: 20, hours: 6, isAc: false, tier: "essential", realityNote: "RTT needs ventilation. 6h summer, 2h winter.", seasonalHours: { summer: 8, autumn: 5, winter: 2, spring: 5 } },
    { id: "fridge", label: "Portable Fridge", icon: "ri-fridge-line", watts: 40, hours: 24, isAc: false, tier: "essential", dutyCycle: 0.35, realityNote: "20-30L portable fridge (Engel/Dometic). Very small = 35% duty. But hot car = higher." },
    { id: "air_pump", label: "Air Pump", icon: "ri-windy-line", watts: 60, hours: 0.15, isAc: false, tier: "essential", realityNote: "Mattress pump: 60W. 0.15h = 9 mins setup + pack down." },
    { id: "speaker", label: "Bluetooth Speaker", icon: "ri-sound-module-line", watts: 10, hours: 4, isAc: false, tier: "essential", realityNote: "CRITICAL FIX: Bluetooth speaker draws 5-15W. 10W realistic. 4h = evening tunes." },
    { id: "heater", label: "Diesel Heater", icon: "ri-fire-line", watts: 30, hours: 6, isAc: false, tier: "comfort", realityNote: "Seasonal: 0h summer/spring, 10h winter. RTT gets cold but in summer/spring a heater is irrelevant.", seasonalHours: { summer: 0, autumn: 4, winter: 10, spring: 0 } },
    { id: "router", label: "Mobile Router / Hotspot", icon: "ri-wifi-line", watts: 15, hours: 8, isAc: false, tier: "comfort", realityNote: "Mobile hotspot, router or Starlink. Select a model to change wattage. 8h = workday or evening streaming." },
    { id: "inverter", label: "Inverter Standby", icon: "ri-flashlight-line", watts: 10, hours: 12, isAc: false, tier: "essential", realityNote: "Only added when AC loads selected. Small inverter = low standby." },
    { id: "laptop", label: "Laptop", icon: "ri-computer-line", watts: 50, hours: 2, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "Light use: planning routes, checking weather." },
    { id: "camera", label: "Camera Gear", icon: "ri-camera-line", watts: 15, hours: 2, isAc: false, tier: "comfort", realityNote: "Battery charger for camera/drone. 15W × 2h = one battery." },
    { id: "tv", label: "TV / Monitor", icon: "ri-tv-line", watts: 60, hours: 2, isAc: true, tier: "comfort", standbyWatts: 5, realityNote: "Small LED TV for rainy days. 2h typical." },
    { id: "coffee", label: "Coffee Machine", icon: "ri-cup-line", watts: 1000, hours: 0.17, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "1 pot drip coffee: ~1000W for 10 mins = 0.17h. Needs inverter. Most RTT users prefer a 12V percolator or gas stove." },
    { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", watts: 1200, hours: 0.15, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "1200W kettle: 2 brews/day = ~7-9 mins = 0.15h. Most RTT users use gas for hot water." },
    { id: "toaster", label: "Toaster", icon: "ri-restaurant-2-line", watts: 700, hours: 0.13, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "700W toaster: one breakfast round ~5 mins = 0.13h." },
    { id: "microwave", label: "Microwave", icon: "ri-restaurant-line", watts: 1300, hours: 0.08, isAc: true, tier: "comfort", standbyWatts: 3, realityNote: "Quick reheat only: ~1300W battery draw. 1 use at 5 mins = 0.08h. Needs inverter." },
    { id: "airfryer", label: "Air Fryer", icon: "ri-oil-line", watts: 1500, hours: 0.25, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "2-3L mini air fryer for camp cooking. 15 mins per meal." },
  ],
  skoolie: [
    { id: "fridge", label: "Fridge", icon: "ri-fridge-line", watts: 80, hours: 24, isAc: false, tier: "essential", dutyCycle: 0.45, realityNote: "150L+ household fridge in a bus. ~45% duty." },
    { id: "lights", label: "LED Lights", icon: "ri-lightbulb-line", watts: 40, hours: 5, isAc: false, tier: "essential", realityNote: "Long bus = lots of lights. 40W × 5h.", seasonalHours: { summer: 3, autumn: 5, winter: 7, spring: 4 } },
    { id: "pump", label: "Water Pump", icon: "ri-drop-line", watts: 40, hours: 0.15, isAc: false, tier: "essential", dutyCycle: 0.8, realityNote: "Shower + sink. ~9 mins total per day." },
    { id: "heater", label: "Diesel / Gas Heater", icon: "ri-fire-line", watts: 30, hours: 6, isAc: false, tier: "comfort", realityNote: "Seasonal: 0h summer/spring, 10h winter. Large bus may need 2 heaters.", seasonalHours: { summer: 0, autumn: 4, winter: 10, spring: 0 } },
    { id: "fan", label: "Ventilation Fan", icon: "ri-temp-cold-line", watts: 40, hours: 6, isAc: false, tier: "essential", realityNote: "Bus needs airflow. 6h avg, 10h summer.", seasonalHours: { summer: 10, autumn: 5, winter: 2, spring: 6 } },
    { id: "inverter", label: "Inverter Standby", icon: "ri-flashlight-line", watts: 25, hours: 24, isAc: false, tier: "essential", realityNote: "Only added when AC loads selected. Large inverter = higher standby." },
    { id: "router", label: "Router / WiFi", icon: "ri-wifi-line", watts: 15, hours: 24, isAc: false, tier: "comfort", realityNote: "Always-on WiFi, router or Starlink in a bus. Select a model to change wattage. Add it if you run it 24/7.", seasonalHours: { summer: 24, autumn: 24, winter: 24, spring: 24 } },
    { id: "phone", label: "Phone Charger", icon: "ri-smartphone-line", watts: 10, hours: 2, isAc: false, tier: "essential", realityNote: "Multiple phones in a household bus. 2h covers all devices." },
    { id: "laptop", label: "Laptop", icon: "ri-computer-line", watts: 50, hours: 6, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "Remote work in a skoolie: 6h is realistic." },
    { id: "tv", label: "TV / Monitor", icon: "ri-tv-line", watts: 100, hours: 3, isAc: true, tier: "comfort", standbyWatts: 5, realityNote: "40\" TV. 3h evening." },
    { id: "coffee", label: "Coffee Machine", icon: "ri-cup-line", watts: 1000, hours: 0.33, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "2-3 brews/day for household: 10 mins per pot × 2 = 0.33h. Needs inverter." },
    { id: "microwave", label: "Microwave", icon: "ri-restaurant-line", watts: 1300, hours: 0.12, isAc: true, tier: "comfort", standbyWatts: 3, realityNote: "CRITICAL: 900W output = ~1300W input. 2 reheats at 5 mins each = 0.17h for household use." },
    { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", watts: 1200, hours: 0.2, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "1200W kettle: 3 boils/day household = ~12 mins = 0.2h." },
    { id: "toaster", label: "Toaster", icon: "ri-restaurant-2-line", watts: 800, hours: 0.17, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "800W toaster: breakfast for family = 2 rounds × 5 mins = 0.17h." },
    { id: "airfryer", label: "Air Fryer", icon: "ri-oil-line", watts: 1500, hours: 0.33, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "5L family air fryer: one meal cook = 20 mins = 0.33h." },
    { id: "ac", label: "Mini Split AC", icon: "ri-temp-cold-line", watts: 900, hours: 3, isAc: true, tier: "luxury", dutyCycle: 0.5, standbyWatts: 3, realityNote: "Mini-split cycles ~50%. 900W peak, ~450W avg. 3h = afternoon cooling.", seasonalHours: { summer: 5, autumn: 0, winter: 0, spring: 1 } },
    { id: "hotwater", label: "Hot Water", icon: "ri-drop-line", watts: 1200, hours: 1.5, isAc: true, tier: "luxury", standbyWatts: 1, realityNote: "Electric hot water: 1.5h = one tank heat. Consider gas." },
    { id: "washing", label: "Washing Machine", icon: "ri-t-shirt-line", watts: 500, hours: 1, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "Small front-loader. Cold wash = 300W, hot = 1500W. Avg 500W over 1h." },
    { id: "induction", label: "Induction Cooktop", icon: "ri-restaurant-line", watts: 1800, hours: 0.25, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "Single induction burner. 15 mins boil. Needs 2000W+ inverter." },
  ],
  caravan: [
    { id: "fridge", label: "Fridge", icon: "ri-fridge-line", watts: 70, hours: 24, isAc: false, tier: "essential", dutyCycle: 0.42, realityNote: "60L+ fridge in a caravan. Bigger volume = longer compressor runs. ~42% duty cycle." },
    { id: "lights", label: "LED Lights", icon: "ri-lightbulb-line", watts: 25, hours: 5, isAc: false, tier: "essential", realityNote: "More lights in a caravan — living area, kitchen, bedroom. 25W × 5h = realistic.", seasonalHours: { summer: 3, autumn: 5, winter: 7, spring: 4 } },
    { id: "pump", label: "Water Pump", icon: "ri-drop-line", watts: 40, hours: 0.15, isAc: false, tier: "essential", dutyCycle: 0.8, realityNote: "Caravan has shower + sink. ~0.15h (9 mins) total run time with 80% duty (pump cycles on/off)." },
    { id: "fan", label: "Ventilation Fan", icon: "ri-temp-cold-line", watts: 25, hours: 8, isAc: false, tier: "essential", realityNote: "Summer: daytime cooling 10-12h. Autumn/winter: 1-1.5h evening condensation purge when heater runs — not 6h. 8h is the year-round average.", seasonalHours: { summer: 12, autumn: 1.5, winter: 1, spring: 8 } },
    { id: "inverter", label: "Inverter Standby", icon: "ri-flashlight-line", watts: 20, hours: 24, isAc: false, tier: "essential", realityNote: "Larger inverter = higher standby. 2000W+ inverters often draw 20-30W idle." },
    { id: "router", label: "Mobile Router / Hotspot", icon: "ri-wifi-line", watts: 15, hours: 16, isAc: false, tier: "comfort", realityNote: "Mobile 4G/5G router, hotspot or Starlink. Select a model to change wattage. Add it if you run it most of the day.", seasonalHours: { summer: 16, autumn: 16, winter: 16, spring: 16 } },
    { id: "heater", label: "Diesel / Gas Heater", icon: "ri-fire-line", watts: 30, hours: 6, isAc: false, tier: "comfort", realityNote: "Seasonal: 0h summer/spring, 10h winter. Autumn Victorian nights 9-12°C — runs 6pm-11pm + 5am-8am = ~8h. Only include if you have one installed.", seasonalHours: { summer: 0, autumn: 8, winter: 10, spring: 0 } },
    { id: "hotwater", label: "Water Heater", icon: "ri-drop-line", watts: 10, hours: 1, isAc: false, tier: "comfort", realityNote: "Caravan gas water heater — same as RV. ~10W DC draw, heat from LPG. Most caravanners run on gas for off-grid independence." },
    { id: "phone", label: "Phone Charger", icon: "ri-smartphone-line", watts: 10, hours: 2, isAc: false, tier: "comfort", realityNote: "Phones and tablets. 2h covers multiple devices." },
    { id: "coffee", label: "Coffee Machine", icon: "ri-cup-line", watts: 1000, hours: 0.17, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "1 pot of drip coffee: ~1000W for 10 mins = 0.17h. Select Nespresso for a 25-second shot instead. Both need an inverter." },
    { id: "laptop", label: "Laptop", icon: "ri-computer-line", watts: 50, hours: 4, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "50W DC adapter draw. Many caravanners work remotely — 4h is conservative.", seasonalHours: { summer: 3, autumn: 4, winter: 5, spring: 4 } },
    { id: "tv", label: "TV / Monitor", icon: "ri-tv-line", watts: 80, hours: 3, isAc: true, tier: "comfort", standbyWatts: 5, realityNote: "32\" LED TV ~80-100W. Evening movie or news — 3h typical.", seasonalHours: { summer: 2, autumn: 3, winter: 4, spring: 3 } },
    { id: "microwave", label: "Microwave", icon: "ri-restaurant-line", watts: 1300, hours: 0.08, isAc: true, tier: "comfort", standbyWatts: 3, realityNote: "CRITICAL: 900W output = ~1300W battery draw. 1 reheat at 5 mins = 0.08h. Never size inverter for output wattage." },
    { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", watts: 1200, hours: 0.15, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "1.2L 1200W kettle: 2 boils/day (morning + afternoon) = ~7-9 mins = 0.15h." },
    { id: "toaster", label: "Toaster", icon: "ri-restaurant-2-line", watts: 800, hours: 0.13, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "800W 2-slice toaster: one breakfast round ~5 mins = 0.13h." },
    { id: "airfryer", label: "Air Fryer", icon: "ri-oil-line", watts: 1500, hours: 0.3, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "3-4L air fryer for 2 people. 18-25 mins per meal = 0.3h." },
    { id: "ac", label: "Air Con", icon: "ri-temp-cold-line", watts: 1500, hours: 2, isAc: true, tier: "luxury", dutyCycle: 0.5, standbyWatts: 3, realityNote: "CRITICAL: Rooftop caravan AC is 1200-1800W. It cycles ~50% of the time — compressor on/off. We show avg wattage (750W) not peak.", seasonalHours: { summer: 4, autumn: 0, winter: 0, spring: 0 } },
    { id: "washing", label: "Washing Machine", icon: "ri-t-shirt-line", watts: 400, hours: 1, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "Small caravan washer. Cold wash only. 1h cycle. Popular in full-time caravans." },
    { id: "induction", label: "Induction Cooktop", icon: "ri-restaurant-line", watts: 1800, hours: 0.25, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "Single induction burner replaces gas cooktop. Needs 2000W+ inverter. Growing trend in caravans." },
  ],
  camper_trailer: [
    { id: "lights", label: "LED Lights", icon: "ri-lightbulb-line", watts: 15, hours: 4, isAc: false, tier: "essential", realityNote: "Camp lights: 4h evening use." },
    { id: "phone", label: "Phone Charger", icon: "ri-smartphone-line", watts: 10, hours: 2, isAc: false, tier: "essential", realityNote: "Same fast-charge." },
    { id: "fan", label: "Ventilation Fan", icon: "ri-temp-cold-line", watts: 20, hours: 6, isAc: false, tier: "essential", realityNote: "RTT needs ventilation. 6h summer, 2h winter.", seasonalHours: { summer: 8, autumn: 5, winter: 2, spring: 5 } },
    { id: "fridge", label: "Portable Fridge", icon: "ri-fridge-line", watts: 40, hours: 24, isAc: false, tier: "essential", dutyCycle: 0.35, realityNote: "20-30L portable fridge (Engel/Dometic). Very small = 35% duty. But hot car = higher." },
    { id: "air_pump", label: "Air Pump", icon: "ri-windy-line", watts: 60, hours: 0.15, isAc: false, tier: "essential", realityNote: "Mattress pump: 60W. 0.15h = 9 mins setup + pack down." },
    { id: "speaker", label: "Bluetooth Speaker", icon: "ri-sound-module-line", watts: 10, hours: 4, isAc: false, tier: "essential", realityNote: "CRITICAL FIX: Bluetooth speaker draws 5-15W. 10W realistic. 4h = evening tunes." },
    { id: "heater", label: "Diesel Heater", icon: "ri-fire-line", watts: 30, hours: 6, isAc: false, tier: "comfort", realityNote: "Seasonal: 0h summer/spring, 10h winter. Add only if you have one installed — camper trailers often use gas instead.", seasonalHours: { summer: 0, autumn: 4, winter: 10, spring: 0 } },
    { id: "router", label: "Mobile Router / Hotspot", icon: "ri-wifi-line", watts: 15, hours: 10, isAc: false, tier: "comfort", realityNote: "Mobile hotspot, router or Starlink. Select a model to change wattage. Not running 24/7 in a camper trailer.", seasonalHours: { summer: 10, autumn: 10, winter: 10, spring: 10 } },
    { id: "hotwater", label: "Water Heater", icon: "ri-drop-line", watts: 10, hours: 0.5, isAc: false, tier: "comfort", realityNote: "Truma/Suburban/Camplux instant gas — only ~10W DC for ignition and control board. Hot water comes from LPG, not your battery." },
    { id: "laptop", label: "Laptop", icon: "ri-computer-line", watts: 50, hours: 2, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "Light use: planning routes, checking weather." },
    { id: "camera", label: "Camera Gear", icon: "ri-camera-line", watts: 15, hours: 2, isAc: false, tier: "comfort", realityNote: "Battery charger for camera/drone. 15W × 2h = one battery." },
    { id: "tv", label: "TV / Monitor", icon: "ri-tv-line", watts: 60, hours: 2, isAc: true, tier: "comfort", standbyWatts: 5, realityNote: "Small LED TV for rainy days at camp. 2h typical." },
    { id: "coffee", label: "Coffee Machine", icon: "ri-cup-line", watts: 1000, hours: 0.17, isAc: true, tier: "comfort", standbyWatts: 2, realityNote: "1 pot drip coffee: ~1000W for 10 mins = 0.17h. Needs inverter. Most camper trailer users prefer gas or a 12V percolator." },
    { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", watts: 1200, hours: 0.15, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "1200W kettle: 2 brews/day = ~7-9 mins = 0.15h. Select 12V variant to avoid inverter." },
    { id: "toaster", label: "Toaster", icon: "ri-restaurant-2-line", watts: 700, hours: 0.13, isAc: true, tier: "comfort", standbyWatts: 1, realityNote: "700W toaster: one breakfast round ~5 mins = 0.13h." },
    { id: "microwave", label: "Microwave", icon: "ri-restaurant-line", watts: 1300, hours: 0.08, isAc: true, tier: "comfort", standbyWatts: 3, realityNote: "Quick reheat only: ~1300W battery draw. 1 use at 5 mins = 0.08h. Needs inverter." },
    { id: "airfryer", label: "Air Fryer", icon: "ri-oil-line", watts: 1500, hours: 0.25, isAc: true, tier: "luxury", standbyWatts: 2, realityNote: "2-3L mini air fryer for camp cooking. 15 mins per meal." },
    { id: "compressor", label: "Air Compressor", icon: "ri-windy-line", watts: 800, hours: 0.2, isAc: true, tier: "luxury", realityNote: "12V compressor for tyres and air mattresses. 0.2h = 12 mins." },
    { id: "water_pump", label: "Water Pump", icon: "ri-drop-line", watts: 35, hours: 0.3, isAc: false, tier: "comfort", dutyCycle: 0.7, realityNote: "Small sink-only pump. ~0.3h total runtime per day." },
  ],
};

// ── Voltage logic per type ───────────────────────────────────────────────
export function getSystemVoltage(type: SystemType): 12 | 24 {
  // Fixed-location, higher-demand builds default to 24V
  if (["cabin", "skoolie"].includes(type)) return 24;
  // Everything else defaults to 12V (vehicle-mounted, simpler)
  return 12;
}

// ── Location phrasing per type ───────────────────────────────────────────
export function getLocationPrompt(type: SystemType): string {
  const stationary = ["cabin"];
  return stationary.includes(type) ? "live" : "travel";
}

// ── Wizard mode definitions — inclusive of all visitor intents ──────────────
export type WizardMode = "build" | "upgrade" | "travel" | "help";

export interface ModeConfig {
  id: WizardMode;
  label: string;
  icon: string;
  color: string;
  desc: string;
  cta: string;
  image: string;
  /** Why we need your rig info for this path */
  contextBanner: string;
  /** What we'll do with the info */
  contextDetail: string;
}

export const WIZARD_MODES: ModeConfig[] = [
  {
    id: "build",
    label: "Build New",
    icon: "ri-hammer-line",
    color: "var(--color-build)",
    desc: "Start from scratch with a full power system sized for your rig, region, and travel style.",
    cta: "Continue",
    image: "https://readdy.ai/api/search-image?query=warm%20atmospheric%20editorial%20photograph%20of%20hands%20working%20on%20solar%20panel%20installation%20inside%20a%20camper%20van%20conversion%20workspace%2C%20golden%20afternoon%20light%20streaming%20through%20rear%20windows%2C%20lithium%20batteries%20and%20copper%20wiring%20visible%20on%20wooden%20workbench%2C%20earthy%20natural%20tones%20with%20warm%20amber%20highlights%2C%20documentary%20photography%20style%2C%20shallow%20depth%20of%20field%2C%20muted%20sophisticated%20color%20palette&width=800&height=450&seq=tryit-build-1&orientation=landscape",
    contextBanner: "Every build starts with your rig profile",
    contextDetail: "Solar panels and batteries aren't one-size-fits-all. We need to know what you're powering, where you travel, and when — so the math actually matches your real life.",
  },
  {
    id: "upgrade",
    label: "Upgrade",
    icon: "ri-arrow-up-circle-line",
    color: "var(--color-upgrade)",
    desc: "Add panels, swap to lithium, or boost your existing system — but only after we know what you have.",
    cta: "Continue",
    image: "https://readdy.ai/api/search-image?query=atmospheric%20editorial%20photograph%20of%20a%20person%20upgrading%20solar%20panels%20on%20a%20camper%20van%20roof%20at%20golden%20hour%20sunset%2C%20warm%20light%20casting%20long%20shadows%20across%20the%20roof%20rack%2C%20outdoor%20adventure%20setting%20with%20soft%20mountain%20backdrop%2C%20earthy%20warm%20tones%2C%20documentary%20photography%20style%2C%20cinematic%20wide%20composition%2C%20muted%20sophisticated%20color%20palette&width=800&height=450&seq=tryit-upgrade-1&orientation=landscape",
    contextBanner: "Upgrades only work if we know your starting point",
    contextDetail: "We can't tell you whether to add a panel or a battery without knowing your current setup. Your rig profile is the baseline every upgrade decision is built on.",
  },
  {
    id: "travel",
    label: "Plan a Trip",
    icon: "ri-route-line",
    color: "var(--color-travel)",
    desc: "Check if your rig can handle your next destination — but we need to know what you're working with first.",
    cta: "Continue",
    image: "https://readdy.ai/api/search-image?query=cinematic%20aerial%20editorial%20photograph%20of%20a%20camper%20van%20parked%20beside%20a%20pristine%20alpine%20lake%20at%20golden%20hour%2C%20dramatic%20mountain%20landscape%20reflected%20in%20still%20water%2C%20warm%20sunset%20tones%20with%20amber%20and%20sage%20green%2C%20adventure%20travel%20photography%2C%20atmospheric%20and%20inspiring%2C%20muted%20sophisticated%20color%20palette&width=800&height=450&seq=tryit-travel-1&orientation=landscape",
    contextBanner: "Trip planning starts with your rig's capabilities",
    contextDetail: "We can't forecast whether you'll make it through the desert without knowing your battery size, solar output, and daily loads. Your rig profile powers every trip calculation.",
  },
  {
    id: "help",
    label: "Get Help",
    icon: "ri-questionnaire-line",
    color: "var(--color-help)",
    desc: "Troubleshoot a problem or ask Watt a question — but accurate answers need your setup details first.",
    cta: "Continue",
    image: "https://readdy.ai/api/search-image?query=warm%20intimate%20editorial%20photograph%20of%20a%20person%20examining%20electrical%20wiring%20inside%20a%20cozy%20camper%20van%20interior%2C%20soft%20diffused%20natural%20light%20from%20side%20window%2C%20organized%20workspace%20with%20solar%20charge%20controller%20and%20lithium%20battery%20visible%2C%20helpful%20focused%20problem-solving%20mood%2C%20earthy%20natural%20tones%2C%20documentary%20photography%20style%2C%20muted%20sophisticated%20color%20palette&width=800&height=450&seq=tryit-help-1&orientation=landscape",
    contextBanner: "Troubleshooting without your rig details is guesswork",
    contextDetail: "Watt can only diagnose accurately when it knows your components, loads, and region. Your rig profile turns generic advice into targeted fixes that actually solve your problem.",
  },
];

// ── Region images for cinematic location step ────────────────────────────
export interface RegionImage {
  id: string;
  image: string;
}

export const REGION_IMAGES: Record<string, string> = {
  // Australia — each prompt names an unmistakable landmark so the generator cannot fall back to generic red desert
  "au-nsw": "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20iconic%20Three%20Sisters%20sandstone%20rock%20formation%20in%20the%20Blue%20Mountains%20New%20South%20Wales%20Australia%20at%20golden%20hour%2C%20dramatic%20layered%20cliffs%20above%20Jamison%20Valley%20filled%20with%20native%20eucalyptus%20forest%2C%20warm%20light%20catching%20the%20ochre%20rock%20face%20with%20mist%20rising%20from%20the%20valley%20floor%2C%20unmistakably%20Blue%20Mountains%20scenery%20with%20no%20ocean%20beach%20or%20coastline%20visible%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20warm%20sandstone%20ochre%20deep%20eucalyptus%20blue-green%20and%20golden%20light&width=600&height=400&seq=region-au-nsw-v201&orientation=landscape",
  "au-vic": "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20towering%20limestone%20sea%20stacks%20known%20as%20the%20Twelve%20Apostles%20along%20the%20Great%20Ocean%20Road%20Victoria%20Australia%20at%20golden%20hour%2C%20dramatic%20coastal%20cliffs%20with%20turquoise%20Southern%20Ocean%20waves%20crashing%20below%2C%20native%20coastal%20vegetation%20on%20the%20cliff%20tops%2C%20warm%20afternoon%20light%20illuminating%20the%20pale%20limestone%2C%20unmistakably%20Victorian%20coastal%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20pale%20limestone%20cream%20deep%20ocean%20teal%20and%20warm%20amber%20light&width=600&height=400&seq=region-au-vic-v201&orientation=landscape",
  "au-qld": "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20pristine%20white%20silica%20sand%20beach%20and%20swirling%20turquoise%20waters%20of%20Whitehaven%20Beach%20in%20the%20Whitsunday%20Islands%20Queensland%20Australia%20at%20midday%2C%20lush%20tropical%20rainforest%20headland%20meeting%20the%20Coral%20Sea%2C%20small%20sailing%20vessel%20anchored%20offshore%2C%20unmistakably%20Queensland%20tropical%20paradise%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20brilliant%20white%20sand%20vivid%20turquoise%20water%20and%20deep%20tropical%20green&width=600&height=400&seq=region-au-qld-v201&orientation=landscape",
  "au-wa": "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20otherworldly%20limestone%20pinnacle%20spires%20rising%20from%20pale%20yellow%20desert%20sand%20in%20Nambung%20National%20Park%20Western%20Australia%20at%20golden%20hour%2C%20thousands%20of%20weathered%20stone%20formations%20casting%20long%20shadows%20across%20the%20stark%20landscape%2C%20low%20scrub%20vegetation%20between%20the%20pillars%2C%20deep%20blue%20sky%20above%20the%20ancient%20desert%2C%20unmistakably%20the%20Pinnacles%20of%20Western%20Australia%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20pale%20limestone%20grey%20golden%20desert%20sand%20and%20deep%20cobalt%20sky&width=600&height=400&seq=region-au-wa-v201&orientation=landscape",
  "au-sa": "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20serene%20saltwater%20lagoons%20and%20wetlands%20of%20Coorong%20National%20Park%20South%20Australia%20at%20golden%20hour%2C%20calm%20reflective%20water%20channels%20winding%20through%20native%20samphire%20flats%20and%20coastal%20dunes%2C%20pink%20and%20white%20migratory%20birds%20wading%20in%20the%20shallow%20water%2C%20sand%20dunes%20meeting%20the%20Southern%20Ocean%20in%20the%20distance%2C%20unmistakably%20South%20Australian%20coastal%20wilderness%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20lagoon%20silver%20reflective%20water%20pale%20gold%20sand%20dune%20and%20soft%20coastal%20sage%20green&width=600&height=400&seq=region-au-sa-v201&orientation=landscape",
  "au-nt": "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20massive%20red%20sandstone%20monolith%20of%20Uluru%20in%20the%20Northern%20Territory%20Australia%20at%20dawn%20sunrise%2C%20warm%20golden%20light%20illuminating%20the%20sheer%20rock%20face%20while%20the%20surrounding%20red%20sand%20desert%20remains%20in%20cool%20shadow%2C%20scattered%20desert%20oak%20trees%20and%20spinifex%20grass%20in%20the%20foreground%2C%20deep%20blue%20morning%20sky%20with%20soft%20pink%20clouds%2C%20unmistakably%20Uluru%20in%20the%20Red%20Centre%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnt%20orange%20red%20rock%20ochre%20desert%20sand%20and%20cool%20dawn%20blue%20sky&width=600&height=400&seq=region-au-nt-v201&orientation=landscape",
  "au-act": "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20Canberra%20region%20Australian%20Capital%20Territory%20at%20golden%20hour%2C%20rolling%20golden%20grass%20paddocks%20with%20scattered%20eucalyptus%20trees%20in%20the%20foreground%2C%20the%20iconic%20Telstra%20Tower%20visible%20on%20Black%20Mountain%2C%20the%20Brindabella%20Ranges%20forming%20a%20dramatic%20backdrop%20under%20a%20clear%20blue%20sky%2C%20distinctly%20Australian%20bush%20capital%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20dry%20golden%20grass%20deep%20eucalyptus%20green%20and%20mountain%20blue%20haze&width=600&height=400&seq=region-au-act-v201&orientation=landscape",
  "au-tas": "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20world-famous%20Wineglass%20Bay%20in%20Freycinet%20National%20Park%20Tasmania%20Australia%20at%20golden%20hour%2C%20perfect%20crescent%20of%20pure%20white%20sand%20beach%20wrapped%20between%20pink%20granite%20mountain%20peaks%2C%20calm%20turquoise%20Tasman%20Sea%20water%20reflecting%20the%20warm%20sunset%20light%2C%20small%20boats%20anchored%20in%20the%20bay%2C%20unmistakably%20Tasmanian%20east%20coast%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20pink%20granite%20white%20sand%20and%20deep%20teal%20ocean%20water&width=600&height=400&seq=region-au-tas-v201&orientation=landscape",
  // United States
  "us-east": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20the%20American%20East%20Coast%20with%20autumn%20foliage%20and%20rolling%20Appalachian%20mountains%20at%20golden%20hour%2C%20warm%20New%20England%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20burnt%20orange%20and%20forest%20green&width=600&height=400&seq=region-us-east-v100&orientation=landscape",
  "us-west": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20American%20West%20Coast%20with%20Pacific%20Ocean%20cliffs%20and%20golden%20light%2C%20California%20coastal%20scenery%20with%20warm%20sunset%20tones%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20amber%20and%20deep%20teal&width=600&height=400&seq=region-us-west-v100&orientation=landscape",
  "us-nw": "https://readdy.ai/api/search-image?query=moody%20atmospheric%20photograph%20of%20Pacific%20Northwest%20with%20misty%20evergreen%20forests%20and%20mountain%20peaks%2C%20Washington%20Oregon%20scenery%20with%20soft%20diffused%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20deep%20forest%20green%20and%20misty%20grey&width=600&height=400&seq=region-us-nw-v100&orientation=landscape",
  "us-sw": "https://readdy.ai/api/search-image?query=dramatic%20desert%20landscape%20photograph%20of%20American%20Southwest%20with%20red%20rock%20formations%20and%20saguaro%20cacti%20at%20golden%20hour%2C%20Arizona%20Utah%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20terracotta%20and%20warm%20amber&width=600&height=400&seq=region-us-sw-v100&orientation=landscape",
  "us-mw": "https://readdy.ai/api/search-image?query=warm%20atmospheric%20photograph%20of%20American%20Midwest%20with%20golden%20wheat%20fields%20and%20big%20sky%20at%20sunset%2C%20heartland%20scenery%20with%20dramatic%20clouds%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20gold%20and%20sage&width=600&height=400&seq=region-us-mw-v100&orientation=landscape",
  "us-south": "https://readdy.ai/api/search-image?query=cinematic%20photograph%20of%20Louisiana%20bayou%20cypress%20swamp%20with%20still%20dark%20reflective%20water%2C%20cypress%20knees%20rising%20from%20black%20water%2C%20great%20blue%20heron%20standing%20on%20submerged%20log%2C%20heavy%20spanish%20moss%20draping%20ancient%20cypress%20branches%2C%20humid%20hazy%20midday%20light%20with%20pale%20grey%20sky%2C%20distinctly%20Deep%20South%20inland%20swamp%20with%20no%20coastal%20or%20ocean%20elements%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20cypress%20green%20dark%20tea-water%20brown%20and%20pale%20humid%20grey%20sky%2C%20no%20text%20no%20logos&width=600&height=400&seq=region-us-south-v102&orientation=landscape",
  // UK
  "uk-eng": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20English%20countryside%20with%20rolling%20green%20hills%20and%20dry%20stone%20walls%20at%20golden%20hour%2C%20Cotswolds%20scenery%20with%20soft%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20sage%20green%20and%20warm%20honey&width=600&height=400&seq=region-uk-eng-v100&orientation=landscape",
  "uk-sct": "https://readdy.ai/api/search-image?query=dramatic%20moody%20photograph%20of%20Scottish%20Highlands%20with%20misty%20mountains%20and%20ancient%20castles%2C%20Scotland%20scenery%20with%20atmospheric%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20deep%20green%20and%20slate%20grey&width=600&height=400&seq=region-uk-sct-v100&orientation=landscape",
  "uk-wls": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Welsh%20countryside%20with%20green%20valleys%20and%20dramatic%20coastline%20at%20golden%20hour%2C%20Snowdonia%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20emerald%20green%20and%20warm%20amber&width=600&height=400&seq=region-uk-wls-v100&orientation=landscape",
  "uk-nir": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Northern%20Ireland%20coast%20with%20dramatic%20cliffs%20and%20green%20fields%20at%20golden%20hour%2C%20Antrim%20coast%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20deep%20green%20and%20slate%20blue&width=600&height=400&seq=region-uk-nir-v100&orientation=landscape",
  // Europe
  "eu-west": "https://readdy.ai/api/search-image?query=warm%20atmospheric%20photograph%20of%20Western%20European%20countryside%20with%20vineyards%20and%20rolling%20hills%20at%20golden%20hour%2C%20French%20or%20Italian%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20amber%20and%20olive%20green&width=600&height=400&seq=region-eu-west-v100&orientation=landscape",
  "eu-south": "https://readdy.ai/api/search-image?query=warm%20photograph%20of%20Southern%20European%20coast%20with%20Mediterranean%20blue%20water%20and%20whitewashed%20buildings%20at%20golden%20hour%2C%20Greek%20or%20Spanish%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20deep%20blue%20and%20warm%20terracotta&width=600&height=400&seq=region-eu-south-v100&orientation=landscape",
  "eu-north": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Northern%20European%20landscape%20with%20fjords%20and%20pine%20forests%20at%20golden%20hour%2C%20Scandinavian%20scenery%20with%20dramatic%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20cool%20blue-grey%20and%20warm%20amber&width=600&height=400&seq=region-eu-north-v100&orientation=landscape",
  // New Zealand
  "nz-ni": "https://readdy.ai/api/search-image?query=dramatic%20landscape%20photograph%20of%20New%20Zealand%20North%20Island%20with%20volcanic%20peaks%20and%20native%20bush%20at%20golden%20hour%2C%20Tongariro%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20amber%20and%20deep%20green&width=600&height=400&seq=region-nz-ni-v100&orientation=landscape",
  "nz-si": "https://readdy.ai/api/search-image?query=dramatic%20landscape%20photograph%20of%20New%20Zealand%20South%20Island%20with%20snow-capped%20Southern%20Alps%20and%20crystal%20clear%20lake%2C%20Queenstown%20scenery%20with%20golden%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20cool%20blue%20and%20warm%20amber&width=600&height=400&seq=region-nz-si-v100&orientation=landscape",
  // Canada
  "ca-bc": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20British%20Columbia%20with%20majestic%20mountains%20and%20coastal%20rainforest%20at%20golden%20hour%2C%20Canadian%20west%20coast%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20deep%20forest%20green%20and%20warm%20amber&width=600&height=400&seq=region-ca-bc-v100&orientation=landscape",
  "ca-on": "https://readdy.ai/api/search-image?query=warm%20atmospheric%20photograph%20of%20Ontario%20with%20pristine%20lakes%20and%20Canadian%20shield%20forest%20at%20golden%20hour%2C%20Ontario%20cottage%20country%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20amber%20and%20deep%20green&width=600&height=400&seq=region-ca-on-v100&orientation=landscape",
  "ca-ab": "https://readdy.ai/api/search-image?query=dramatic%20landscape%20photograph%20of%20Alberta%20with%20Rocky%20Mountains%20and%20prairie%20grassland%20at%20golden%20hour%2C%20Canadian%20Rockies%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20amber%20and%20sage%20green&width=600&height=400&seq=region-ca-ab-v100&orientation=landscape",
  "ca-qc": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Quebec%20with%20Laurentian%20mountains%20and%20boreal%20forest%20at%20golden%20hour%2C%20Canadian%20east%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20deep%20green%20and%20warm%20amber&width=600&height=400&seq=region-ca-qc-v100&orientation=landscape",
  // South Africa
  "za-wc": "https://readdy.ai/api/search-image?query=dramatic%20landscape%20photograph%20of%20Western%20Cape%20with%20Table%20Mountain%20and%20wildflower%20coastline%20at%20golden%20hour%2C%20South%20African%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20amber%20and%20deep%20blue&width=600&height=400&seq=region-za-wc-v100&orientation=landscape",
  "za-kzn": "https://readdy.ai/api/search-image?query=warm%20atmospheric%20photograph%20of%20KwaZulu-Natal%20with%20rolling%20green%20hills%20and%20Zululand%20bush%20at%20golden%20hour%2C%20South%20African%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20amber%20and%20deep%20green&width=600&height=400&seq=region-za-kzn-v100&orientation=landscape",
  "za-gp": "https://readdy.ai/api/search-image?query=warm%20atmospheric%20photograph%20of%20Gauteng%20with%20Highveld%20grassland%20and%20dramatic%20sky%20at%20golden%20hour%2C%20South%20African%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20gold%20and%20sage%20green&width=600&height=400&seq=region-za-gp-v100&orientation=landscape",
  "za-ec": "https://readdy.ai/api/search-image?query=dramatic%20landscape%20photograph%20of%20Eastern%20Cape%20with%20Wild%20Coast%20cliffs%20and%20rolling%20hills%20at%20golden%20hour%2C%20South%20African%20scenery%20with%20warm%20light%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20amber%20and%20deep%20green&width=600&height=400&seq=region-za-ec-v100&orientation=landscape",
  // Other
  "other": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20a%20globe%20with%20warm%20golden%20light%2C%20world%20map%20showing%20continents%20with%20soft%20warm%20tones%2C%20abstract%20travel%20concept%20image%20with%20true-to-life%20natural%20color%20palette%20of%20warm%20amber%20and%20soft%20grey&width=600&height=400&seq=region-other-v100&orientation=landscape",

  // United States expanded (11 regions)
  "us-northeast": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20New%20England%20autumn%20foliage%20with%20red%20and%20gold%20maple%20trees%20along%20coastal%20New%20England%20at%20peak%20fall%20color%2C%20historic%20lighthouse%20in%20background%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20maple%20red%20amber%20and%20slate%20blue%20ocean&width=600&height=400&seq=region-us-northeast-v101&orientation=landscape",
  "us-southeast": "https://readdy.ai/api/search-image?query=cinematic%20photograph%20of%20Georgia%20coastal%20salt%20marsh%20at%20golden%20hour%2C%20vast%20golden%20spartina%20grass%20stretching%20to%20tidal%20creek%20winding%20toward%20distant%20barrier%20island%2C%20live%20oak%20canopy%20on%20shoreline%20edge%2C%20warm%20humid%20Atlantic%20coastal%20light%2C%20distinctly%20Southeastern%20coastal%20lowcountry%20with%20no%20swamp%20cypress%20or%20bayou%20elements%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20marsh%20gold%20deep%20tidal%20creek%20blue-green%20and%20warm%20coastal%20amber%2C%20no%20text%20no%20logos&width=600&height=400&seq=region-us-southeast-v102&orientation=landscape",
  "us-midwest": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20American%20Midwest%20with%20golden%20wheat%20fields%20and%20dramatic%20cumulus%20clouds%20at%20sunset%2C%20Illinois%20flat%20horizon%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20harvest%20gold%20and%20storm%20grey&width=600&height=400&seq=region-us-midwest-v101&orientation=landscape",
  "us-texas": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20Texas%20Hill%20Country%20with%20bluebonnet%20wildflower%20fields%20and%20limestone%20outcrop%20hills%20at%20golden%20hour%2C%20wide%20open%20big%20Texas%20sky%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20bluebonnet%20blue%20warm%20gold%20and%20pale%20limestone&width=600&height=400&seq=region-us-texas-v101&orientation=landscape",
  "us-florida": "https://readdy.ai/api/search-image?query=warm%20photograph%20of%20Florida%20Everglades%20with%20mangrove%20waterways%20and%20subtropical%20jungle%20at%20sunset%2C%20tropical%20beauty%20with%20wading%20birds%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20tropical%20green%20warm%20amber%20and%20deep%20teal%20water&width=600&height=400&seq=region-us-florida-v101&orientation=landscape",
  "us-mountain": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20Colorado%20Rocky%20Mountains%20with%20brilliant%20golden%20aspen%20trees%20on%20mountainside%20and%20snow-capped%20peaks%20beyond%2C%20vivid%20autumn%20alpine%20scene%20near%20Aspen%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20aspen%20gold%20mountain%20grey%20and%20deep%20blue%20sky&width=600&height=400&seq=region-us-mountain-v101&orientation=landscape",
  "us-southwest": "https://readdy.ai/api/search-image?query=dramatic%20desert%20photograph%20of%20Arizona%20red%20rock%20formations%20with%20saguaro%20cacti%20at%20golden%20hour%2C%20Sedona%20red%20rock%20country%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20terracotta%20red%20warm%20amber%20and%20desert%20sage%20green&width=600&height=400&seq=region-us-southwest-v101&orientation=landscape",
  "us-california": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20California%20Pacific%20Coast%20Highway%20with%20golden%20rolling%20hills%20dropping%20to%20turquoise%20Pacific%20Ocean%20at%20Big%20Sur%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20gold%20deep%20teal%20ocean%20and%20coastal%20sage%20green&width=600&height=400&seq=region-us-california-v101&orientation=landscape",
  "us-pacific-nw": "https://readdy.ai/api/search-image?query=moody%20atmospheric%20photograph%20of%20Pacific%20Northwest%20with%20old%20growth%20rainforest%20and%20Pacific%20sea%20stacks%20at%20Cannon%20Beach%20Oregon%2C%20misty%20evergreen%20beauty%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20deep%20moss%20green%20misty%20grey%20and%20dark%20ocean&width=600&height=400&seq=region-us-pacificnw-v101&orientation=landscape",
  "us-alaska": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20Alaska%20with%20snow-capped%20Denali%20peak%20and%20pristine%20wilderness%20reflected%20in%20glacial%20lake%20at%20midnight%20sun%20glow%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20ice%20blue%20mountain%20white%20and%20arctic%20amber&width=600&height=400&seq=region-us-alaska-v101&orientation=landscape",

  // Europe expanded (7 sub-regions)
  "eu-med": "https://readdy.ai/api/search-image?query=warm%20photograph%20of%20Mediterranean%20coast%20with%20white%20villages%20cascading%20down%20to%20vivid%20blue%20sea%2C%20Andalusia%20Spain%20or%20Greek%20island%20scenery%20at%20golden%20hour%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20whitewash%20blue%20Mediterranean%20and%20warm%20terracotta&width=600&height=400&seq=region-eu-med-v101&orientation=landscape",
  "eu-atlantic": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20French%20Atlantic%20coast%20or%20Portuguese%20Alentejo%20with%20golden%20cork%20oak%20forests%20and%20rolling%20hills%20at%20golden%20hour%2C%20western%20European%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20amber%20sage%20green%20and%20Atlantic%20deep%20blue&width=600&height=400&seq=region-eu-atlantic-v101&orientation=landscape",
  "eu-continental": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Rhine%20Valley%20in%20Germany%20with%20terraced%20vineyards%20and%20medieval%20castle%20on%20hilltop%20at%20golden%20hour%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20vineyard%20gold%20sandstone%20castle%20and%20deep%20forest%20green&width=600&height=400&seq=region-eu-continental-v101&orientation=landscape",
  "eu-alpine": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20Swiss%20Alps%20with%20snow-capped%20peaks%20reflecting%20in%20pristine%20mountain%20lake%20and%20wildflower%20meadow%20foreground%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20alpine%20white%20deep%20teal%20lake%20and%20mountain%20granite%20grey&width=600&height=400&seq=region-eu-alpine-v101&orientation=landscape",
  "eu-baltic": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Baltic%20coast%20with%20amber%20sand%20dunes%20and%20ancient%20pine%20forests%20meeting%20the%20calm%20grey%20Baltic%20Sea%2C%20Estonian%20or%20Latvian%20coast%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20amber%20dune%20cool%20grey%20sea%20and%20dark%20pine%20green&width=600&height=400&seq=region-eu-baltic-v101&orientation=landscape",
  "eu-benelux": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Dutch%20tulip%20fields%20in%20full%20bloom%20with%20traditional%20windmill%20and%20canal%20at%20golden%20hour%2C%20Keukenhof%20Netherlands%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20tulip%20red%20and%20yellow%20fresh%20green%20and%20warm%20gold&width=600&height=400&seq=region-eu-benelux-v101&orientation=landscape",
  "eu-eastern": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Krakow%20old%20town%20square%20or%20Bohemian%20countryside%20with%20rolling%20hills%20and%20medieval%20castles%2C%20Poland%20Czech%20Republic%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20warm%20amber%20deep%20forest%20green%20and%20pale%20sky%20blue&width=600&height=400&seq=region-eu-eastern-v101&orientation=landscape",

  // Scandinavia (standalone group)
  "sc-norway": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20Norwegian%20fjord%20with%20steep%20mountain%20walls%20and%20mirror-still%20water%20at%20midnight%20sun%2C%20Geirangerfjord%20or%20Hardangerfjord%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20mountain%20grey%20deep%20fjord%20blue%20and%20amber%20midnight%20light&width=600&height=400&seq=region-sc-norway-v101&orientation=landscape",
  "sc-norway-north": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20Arctic%20Norway%20near%20Tromso%20with%20snow-covered%20mountains%20and%20vivid%20aurora%20borealis%20over%20dark%20fjord%2C%20polar%20night%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20aurora%20green%20snow%20white%20and%20polar%20dark&width=600&height=400&seq=region-sc-norway-north-v101&orientation=landscape",
  "sc-sweden": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Swedish%20Dalarna%20with%20iconic%20red%20wooden%20cottages%20reflected%20in%20calm%20boreal%20lake%20at%20golden%20hour%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20falun%20red%20pine%20forest%20green%20and%20lake%20reflection%20gold&width=600&height=400&seq=region-sc-sweden-v101&orientation=landscape",
  "sc-denmark": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Danish%20Jutland%20coastline%20with%20white%20sand%20dunes%20and%20marram%20grass%20meeting%20the%20North%20Sea%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20dune%20gold%20North%20Sea%20grey-blue%20and%20coastal%20heather%20green&width=600&height=400&seq=region-sc-denmark-v101&orientation=landscape",
  "sc-finland": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Finnish%20Lakeland%20with%20birch%20forest%20reflecting%20in%20calm%20lake%20and%20sauna%20on%20shoreline%20at%20golden%20hour%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20birch%20gold%20lake%20blue-silver%20and%20deep%20forest%20green&width=600&height=400&seq=region-sc-finland-v101&orientation=landscape",
  "sc-finland-north": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20Finnish%20Lapland%20near%20Rovaniemi%20in%20winter%2C%20snow-laden%20spruce%20trees%20and%20reindeer%20in%20deep%20snow%20under%20pale%20pink%20polar%20twilight%20sky%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20snow%20white%20spruce%20dark%20and%20pale%20arctic%20twilight&width=600&height=400&seq=region-sc-finland-north-v101&orientation=landscape",
  "sc-iceland": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20Iceland%20volcanic%20landscape%20with%20vivid%20green%20moss-covered%20lava%20fields%20and%20glacial%20river%20under%20dramatic%20sky%2C%20Landmannalaugar%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20volcanic%20dark%20grey%20bright%20moss%20green%20and%20arctic%20dramatic%20sky&width=600&height=400&seq=region-sc-iceland-v101&orientation=landscape",

  // Canada expanded
  "ca-prairies": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Canadian%20prairie%20with%20vast%20canola%20fields%20in%20full%20yellow%20bloom%20and%20dramatic%20big%20sky%2C%20Saskatchewan%20horizon%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20canola%20vivid%20yellow%20prairie%20blue%20and%20warm%20amber&width=600&height=400&seq=region-ca-prairies-v101&orientation=landscape",
  "ca-north": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20Yukon%20wilderness%20with%20boreal%20forest%20and%20braided%20river%20at%20midnight%20sun%20glow%2C%20northern%20Canada%20taiga%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20boreal%20deep%20green%20arctic%20amber%20and%20pale%20midnight%20sky&width=600&height=400&seq=region-ca-north-v101&orientation=landscape",

  // Japan
  "jp-kanto": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Mount%20Fuji%20perfectly%20reflected%20in%20still%20Kawaguchiko%20lake%20surrounded%20by%20cherry%20blossom%20trees%2C%20Fuji%20Five%20Lakes%20Japan%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20blossom%20pink%20mountain%20white%20and%20lake%20blue%20reflection&width=600&height=400&seq=region-jp-kanto-v101&orientation=landscape",
  "jp-kansai": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Kyoto%20Arashiyama%20bamboo%20grove%20and%20Togetsukyo%20bridge%20over%20river%20in%20autumn%2C%20golden%20maple%20leaves%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20bamboo%20deep%20green%20autumn%20gold%20and%20river%20blue&width=600&height=400&seq=region-jp-kansai-v101&orientation=landscape",
  "jp-kyushu": "https://readdy.ai/api/search-image?query=dramatic%20photograph%20of%20Kyushu%20Mount%20Aso%20active%20volcano%20crater%20with%20steaming%20calderas%20and%20green%20pastoral%20hills%20surrounding%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20volcanic%20grey%20steam%20white%20and%20tropical%20green%20hills&width=600&height=400&seq=region-jp-kyushu-v101&orientation=landscape",
  "jp-hokkaido": "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20Hokkaido%20Furano%20lavender%20fields%20in%20full%20bloom%20with%20rolling%20farmland%20hills%20and%20blue%20sky%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20with%20lavender%20purple%20deep%20green%20fields%20and%20clear%20blue%20sky&width=600&height=400&seq=region-jp-hokkaido-v101&orientation=landscape",

  // Australia Tasmania (split from Victoria)
  "au-tas": "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Wineglass%20Bay%20Tasmania%20with%20perfect%20white%20sand%20crescent%20beach%20and%20pink%20granite%20mountain%20peaks%2C%20Freycinet%20National%20Park%20at%20golden%20hour%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20pink%20granite%20white%20sand%20and%20deep%20teal%20ocean&width=600&height=400&seq=region-au-tas-v101&orientation=landscape",
};

/** Human-readable caption for each region image — what landmark / place is shown in the photo */
export const REGION_IMAGE_LABELS: Record<string, string> = {
  "au-nsw": "Three Sisters, Blue Mountains NSW",
  "au-vic": "Twelve Apostles, Great Ocean Road VIC",
  "au-qld": "Whitehaven Beach, Whitsundays QLD",
  "au-wa": "The Pinnacles, Nambung NP WA",
  "au-sa": "Coorong Wetlands, Fleurieu SA",
  "au-nt": "Uluru at dawn, Red Centre NT",
  "au-act": "Black Mountain & Brindabellas, ACT",
  "au-tas": "Wineglass Bay, Freycinet TAS",
  "us-east": "Appalachian foliage, New England",
  "us-west": "Pacific Coast Highway, California",
  "us-nw": "Olympic Peninsula rainforest, WA",
  "us-sw": "Monument Valley, Utah/Arizona",
  "us-mw": "Great Plains, Kansas/Nebraska",
  "us-south": "Bayou country, Louisiana",
  "us-ca": "Napa Valley, California",
  "us-az": "Sedona red rocks, Arizona",
  "us-co": "Maroon Bells, Colorado",
  "us-or": "Cannon Beach sea stacks, Oregon",
  "us-wa": "Mt Rainier reflection, Washington",
  "us-tx": "Hill Country bluebonnets, Texas",
  "uk-eng": "Cotswolds countryside, England",
  "uk-sct": "Glen Coe, Scottish Highlands",
  "uk-wls": "Snowdonia, North Wales",
  "uk-nir": "Giant's Causeway, Northern Ireland",
  "eu-west": "Provence lavender fields, France",
  "eu-south": "Santorini caldera, Greece",
  "eu-north": "Norwegian fjord, Scandinavia",
  "nz-ni": "Tongariro Alpine Crossing, NZ",
  "nz-si": "Lake Wakatipu, Queenstown NZ",
  "ca-bc": "Garibaldi Lake, British Columbia",
  "ca-on": "Algonquin Park, Ontario",
  "ca-ab": "Lake Louise, Alberta",
  "ca-qc": "Laurentian mountains, Québec",
  "za-wc": "Table Mountain & Cape Town, WC",
  "za-kzn": "Drakensberg mountains, KwaZulu-Natal",
  "za-gp": "Magaliesberg hills, Gauteng",
  "za-ec": "Wild Coast cliffs, Eastern Cape",
  "other": "World travel",

  // US expanded
  "us-northeast": "New England coast, autumn foliage",
  "us-southeast": "Live oak coast, Georgia/South Carolina",
  "us-midwest": "Great Plains, Illinois/Indiana",
  "us-texas": "Hill Country bluebonnets, Texas",
  "us-florida": "Everglades & mangrove coast, Florida",
  "us-mountain": "Maroon Bells aspen, Colorado",
  "us-southwest": "Sedona red rocks, Arizona",
  "us-california": "Pacific Coast Highway, California",
  "us-pacific-nw": "Cannon Beach sea stacks, Oregon",
  "us-alaska": "Denali wilderness, Alaska",

  // EU expanded
  "eu-med": "Andalusia coast, southern Spain",
  "eu-atlantic": "Portuguese Atlantic coast",
  "eu-continental": "Rhine Valley vineyards, Germany",
  "eu-alpine": "Swiss Alps mountain lake",
  "eu-baltic": "Baltic dune coast, Estonia/Latvia",
  "eu-benelux": "Dutch tulip fields, Netherlands",
  "eu-eastern": "Kraków old town, Poland",

  // Scandinavia
  "sc-norway": "Norwegian fjord, Geirangerfjord",
  "sc-norway-north": "Arctic Norway, Tromsø aurora",
  "sc-sweden": "Swedish Dalarna lake cottage",
  "sc-denmark": "Jutland dune coast, Denmark",
  "sc-finland": "Finnish Lakeland birch forest",
  "sc-finland-north": "Finnish Lapland, Rovaniemi",
  "sc-iceland": "Icelandic lava moss landscape",

  // Canada expanded
  "ca-prairies": "Canola prairie, Saskatchewan",
  "ca-north": "Yukon taiga & river, Canada",

  // Japan
  "jp-kanto": "Mount Fuji & cherry blossom, Japan",
  "jp-kansai": "Kyoto bamboo grove & autumn maple",
  "jp-kyushu": "Mount Aso volcano, Kyushu",
  "jp-hokkaido": "Hokkaido lavender fields, Furano",

  // Australia Tasmania
  "au-tas": "Wineglass Bay, Freycinet TAS",
};

/** Seasonal image location captions so users know what region/landmark they're seeing */
export const SEASONAL_IMAGE_LABELS: Record<string, Partial<Record<string, string>>> = {
  "au-vic":  { summer: "Great Ocean Road, Victoria", autumn: "Dandenong Ranges, VIC", winter: "Victorian Alps, VIC", spring: "Gippsland pastures, VIC" },
  "au-nsw":  { summer: "Blue Mountains, NSW", autumn: "Orange wine country, NSW", winter: "Kosciuszko, NSW", spring: "Jervis Bay, NSW" },
  "au-qld":  { summer: "Mossman Gorge, Daintree QLD", autumn: "Channel Country, QLD outback", winter: "Carnarvon Gorge, QLD", spring: "Atherton Tablelands, QLD" },
  "au-wa":   { summer: "Red Centre, Karijini WA", autumn: "Margaret River, WA", winter: "Albany coast, WA", spring: "Wildflower country, WA" },
  "au-sa":   { summer: "Fleurieu Peninsula coast, SA", autumn: "Adelaide Hills, SA", winter: "Adelaide Hills, SA", spring: "Adelaide Hills orchards, SA" },
  "au-nt":   { summer: "Kakadu wetlands, NT", autumn: "Katherine dry season, NT", winter: "Uluru, Red Centre NT", spring: "Nitmiluk Gorge, NT" },
  "au-tas":  { summer: "Wineglass Bay, TAS", autumn: "Cradle Mountain fagus, TAS", winter: "Wild west coast, TAS", spring: "Huon Valley orchards, TAS" },
  "au-act":  { summer: "Brindabella Ranges, ACT", autumn: "Canberra autumn avenues, ACT", winter: "Frost over Canberra, ACT", spring: "Floriade spring gardens, ACT" },
  "uk-eng":  { summer: "Cotswolds harvest, England", autumn: "Peak District woodland, England", winter: "Frost over English village", spring: "Rapeseed fields, England" },
  "uk-sct":  { summer: "Glencoe heather, Scotland", autumn: "Highland birch, Scotland", winter: "Snowy Cairngorms, Scotland", spring: "Lowland lambs, Scotland" },
  "nz":      { summer: "Mt Cook tussock, NZ", autumn: "Central Otago vines, NZ", winter: "Lake Tekapo snow, NZ", spring: "Canterbury lambs, NZ" },
  "us-ca":   { summer: "Napa Valley, California", autumn: "Sierra Nevada aspens, CA", winter: "Big Sur winter coast, CA", spring: "Antelope Valley poppies, CA" },
  "us-co":   { summer: "Rocky Mountain meadow, CO", autumn: "Maroon Bells aspens, CO", winter: "Rocky Mountain snow, CO", spring: "Colorado foothills, CO" },
  "ca-bc":   { summer: "Garibaldi Lake, BC Canada", autumn: "Revelstoke larch, BC", winter: "Pacific Rim rainforest, BC", spring: "Vancouver Island, BC" },
  "ca-on":   { summer: "Muskoka lakes, Ontario", autumn: "Algonquin maple, Ontario", winter: "Northern Ontario wilderness", spring: "Niagara Escarpment, ON" },
  "ca-ab":   { summer: "Lake Louise, Alberta", autumn: "Kananaskis larch, Alberta", winter: "Alberta prairie snow, AB", spring: "Canola fields, Alberta" },
  "ca-qc":   { summer: "Mont-Tremblant, Québec", autumn: "Laurentian maples, Québec", winter: "Saguenay snow, Québec", spring: "Sugar maple season, Québec" },
  "za-wc":   { summer: "Cape fynbos, Western Cape", autumn: "Stellenbosch vines, WC", winter: "Cape Point storm coast", spring: "Namaqualand daisies, WC" },
  "za-kzn":  { summer: "KZN subtropical hills", autumn: "Midlands misty valleys", winter: "Drakensberg snow ridge", spring: "Durban tropical coast, KZN" },
  "za-gp":   { summer: "Highveld thunderstorm, Gauteng", autumn: "Magaliesberg veld, Gauteng", winter: "Highveld frost morning, Gauteng", spring: "Pretoria jacarandas, Gauteng" },
  "za-ec":   { summer: "Wild Coast, Eastern Cape", autumn: "Karoo plains, Eastern Cape", winter: "Storm coast, Eastern Cape", spring: "Addo bush, Eastern Cape" },
  // ── United States expanded ───────────────────────────────────────────────
  "us-south":    { summer: "Caddo Lake cypress swamp, TX/LA", autumn: "Mississippi Delta cypress, LA", winter: "Atchafalaya Basin bare cypress, LA", spring: "Natchez Trace azaleas, MS" },
  "us-southeast": { summer: "Georgia salt marsh, Lowcountry", autumn: "South Carolina marsh, Charleston", winter: "Georgia tidal mudflats", spring: "Outer Banks dunes, NC" },
  "us-northeast": { summer: "Maine lighthouse coast, New England", autumn: "Vermont maple foliage, autumn", winter: "Colonial village snow, New England", spring: "New England blossom avenue, spring" },
  "us-florida":   { summer: "Everglades sawgrass summer, FL", autumn: "Florida Keys turquoise, autumn", winter: "Florida citrus grove, mild winter", spring: "Gulf Coast sugar sand, Florida" },
  "us-midwest":   { summer: "Illinois corn fields, summer", autumn: "Midwest harvest country, autumn", winter: "Prairie flatland, Midwest winter", spring: "Freshly tilled field, spring" },
  "us-texas":     { summer: "West Texas plains, summer heat", autumn: "Hill Country pecan river, TX", winter: "Hill Country winter fog, Texas", spring: "Bluebonnet wildflowers, Texas" },
  "us-mountain":  { summer: "Colorado alpine wildflowers, summer", autumn: "Maroon Bells aspen gold, CO", winter: "Rocky Mountain powder, Colorado", spring: "Snowmelt creek canyon, Colorado" },
  "us-southwest": { summer: "Sonoran Desert monsoon, Arizona", autumn: "Rio Grande cottonwood, NM", winter: "Desert snow on red rock, Southwest", spring: "Desert wildflower bloom, Sonoran" },
  "us-california": { summer: "Central Valley harvest, California", autumn: "Napa Valley harvest, California", winter: "Big Sur storm coast, California", spring: "California super bloom poppies" },
  "us-pacific-nw": { summer: "Glacier lake North Cascades, WA", autumn: "Columbia Gorge maple, Oregon", winter: "Hoh Rainforest, Olympic Peninsula", spring: "Skagit Valley tulips, Washington" },
  "us-alaska":    { summer: "Denali midnight sun, Alaska", autumn: "Tundra crimson, Alaska interior", winter: "Aurora borealis, Alaska", spring: "Kenai River breakup, Alaska" },
  // ── Europe expanded ──────────────────────────────────────────────────────
  "eu-med":          { summer: "Mediterranean cliffs, summer", autumn: "Olive harvest, Tuscany/Spain", winter: "Mediterranean storm coast", spring: "Poppy fields, Andalusia spring" },
  "eu-atlantic":     { summer: "Atlantic pine coast, France/Portugal", autumn: "Basque chestnut valley, autumn", winter: "Brittany storm coast, winter", spring: "Poppy fields, Atlantic coast" },
  "eu-continental":  { summer: "Bavarian wildflower meadow, summer", autumn: "Rhine beech forest, autumn", winter: "Central European farmstead, winter", spring: "Cherry blossom avenue, Germany" },
  "eu-alpine":       { summer: "Alpine meadow chalet, Switzerland", autumn: "Larch gold lake, Swiss Alps", winter: "Powder snow Alps, winter", spring: "Gentian bloom snowmelt, Alps" },
  "eu-baltic":       { summer: "Baltic dune pine coast, summer", autumn: "Lithuanian birch forest, autumn", winter: "Frozen Baltic coast, winter", spring: "Baltic birch wood anemone, spring" },
  "eu-benelux":      { summer: "Dutch polder windmill, summer", autumn: "Flemish canal avenue, autumn", winter: "Dutch frozen canal, winter", spring: "Keukenhof tulip fields, Netherlands" },
  "eu-eastern":      { summer: "Bohemian countryside, summer", autumn: "Krakow medieval autumn, Poland", winter: "Medieval castle snow, Eastern Europe", spring: "Puszta plains blossom, spring" },
  // ── Scandinavia ───────────────────────────────────────────────────────────
  "sc-norway":  { summer: "Fjord midnight sun, Norway", autumn: "Fjord autumn birch, Norway", winter: "Tromso aurora polar night, Norway", spring: "Fjord blossom orchards, Norway" },
  "sc-sweden":  { summer: "Swedish midsummer cottage lake", autumn: "Boreal forest autumn, Sweden", winter: "Lapland reindeer winter, Sweden", spring: "Birch first leaf, Swedish spring" },
  "sc-denmark": { summer: "Jutland North Sea dunes, Denmark", autumn: "Danish beech forest, autumn", winter: "North Sea moody coast, Denmark", spring: "Danish rapeseed field, spring" },
  "sc-finland": { summer: "Lakeside sauna midnight sun, Finland", autumn: "Lapland ruska tundra, Finland", winter: "Polar night snow forest, Finland", spring: "Lake ice breakup, Finland" },
  "sc-iceland": { summer: "Midnight sun lava moss, Iceland", autumn: "Landmannalaugar highlands, Iceland", winter: "Aurora frozen waterfall, Iceland", spring: "Puffins black sand beach, Iceland" },
  // ── Canada expanded ───────────────────────────────────────────────────────
  "ca-prairies": { summer: "Prairie canola thunderstorm, Canada", autumn: "Harvest combine, Canadian prairies", winter: "Prairie flatland winter, Canada", spring: "Prairie slough migration, Canada" },
  "ca-north":    { summer: "Yukon boreal midnight sun, Canada", autumn: "Yukon tundra gold, Canada", winter: "Yukon dogsled aurora, Canada", spring: "Yukon ice breakup, Canada" },
  // ── Japan ─────────────────────────────────────────────────────────────────
  "jp-kanto":    { summer: "Rice paddies and Fuji, summer", autumn: "Maple shrine, Kanto autumn", winter: "Fuji snow reflection winter", spring: "Cherry blossom avenue, Japan" },
  "jp-kansai":   { summer: "Kyoto townhouse street, summer", autumn: "Arashiyama temple maple, Kyoto", winter: "Gion snow night, Kyoto", spring: "Philosophers Path cherry, Kyoto" },
  "jp-kyushu":   { summer: "Mount Aso volcano, Kyushu", autumn: "Onsen foliage steam, Kyushu", winter: "Rotenburo hot spring snow, Kyushu", spring: "Kumamoto Castle blossom, Kyushu" },
  "jp-hokkaido": { summer: "Furano lavender fields, Hokkaido", autumn: "Daisetsuzan alpine autumn, Hokkaido", winter: "Hokkaido powder ski, Japan", spring: "Goryokaku blossom aerial, Hakodate" },
  // ── New Zealand islands ───────────────────────────────────────────────────
  "nz-ni": { summer: "Bay of Islands, Northland NZ", autumn: "Hawkes Bay vineyard autumn, NZ", winter: "Ruapehu ski field, North Island NZ", spring: "Waikato dairy spring, NZ" },
  "nz-si": { summer: "Marlborough Sounds, South Island NZ", autumn: "Arrowtown poplar gold, Central Otago", winter: "Milford Sound winter, Fiordland NZ", spring: "Canterbury plains canola, NZ" },
};

// ── Build type images for cinematic rig selector — 9 unique rig-type photographs ─────────
export const RIG_TYPE_IMAGES: Record<string, string> = {
  van:
    "https://readdy.ai/api/search-image?query=documentary%20style%20photograph%20peering%20through%20the%20open%20side%20door%20of%20a%20modern%20camper%20van%20at%20blue%20hour%20dusk%2C%20the%20interior%20warmly%20illuminated%20by%20fairy%20lights%20and%20timber%20cabinetry%2C%20a%20compact%20kitchenette%20and%20sleeping%20quarters%20visible%20inside%2C%20the%20vehicle%20stands%20as%20the%20clear%20focal%20point%20against%20a%20blurred%20backdrop%20of%20tall%20pine%20trees%20in%20misty%20twilight%2C%20intimate%20travel%20photography%20with%20shallow%20depth%20of%20field%2C%20refined%20color%20palette%20of%20deep%20indigo%20shadows%20warm%20honey%20interior%20glow%20and%20dark%20forest%20green%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-van-v3&orientation=landscape",
  rv:
    "https://readdy.ai/api/search-image?query=editorial%20photograph%20of%20a%20modern%20Class%20C%20motorhome%20with%20distinctive%20overcab%20sleeping%20area%20parked%20at%20a%20scenic%20lakeside%20campground%2C%20the%20motorhome%20has%20a%20rounded%20aerodynamic%20front%20cap%20and%20large%20panoramic%20windows%2C%20surrounded%20by%20trees%20and%20picnic%20tables%2C%20warm%20late%20afternoon%20light%2C%20the%20motorhome%20is%20unmistakably%20a%20recreational%20vehicle%20not%20a%20bus%2C%20adventure%20travel%20photography%2C%20refined%20color%20palette%20of%20warm%20earth%20tones%20and%20pale%20sky%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-rv-v7&orientation=landscape",
  caravan:
    "https://readdy.ai/api/search-image?query=editorial%20photograph%20of%20a%20white%20touring%20caravan%20parked%20on%20a%20quiet%20grassy%20meadow%20on%20an%20overcast%20early%20morning%2C%20soft%20diffused%20grey%20sky%20light%20creating%20even%20gentle%20illumination%2C%20dewdrops%20visible%20on%20the%20grass%20and%20caravan%20roof%2C%20a%20small%20folding%20table%20and%20chairs%20set%20up%20beside%20it%2C%20the%20caravan%20is%20the%20central%20subject%20with%20soft%20blurred%20rolling%20green%20hills%20and%20a%20stone%20wall%20in%20the%20background%2C%20peaceful%20countryside%20travel%20photography%20with%20shallow%20depth%20of%20field%2C%20refined%20color%20palette%20of%20soft%20sage%20green%20pale%20grey%20sky%20and%20creamy%20white%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-caravan-v2&orientation=landscape",
  truck:
    "https://readdy.ai/api/search-image?query=dramatic%20action%20photograph%20from%20a%20low%20front%20three-quarter%20angle%20of%20a%20rugged%20matte%20black%204WD%20pickup%20truck%20with%20a%20tray%20canopy%20parked%20on%20a%20red%20dirt%20outback%20road%20under%20harsh%20midday%20Australian%20sun%2C%20deep%20black%20shadows%20contrasting%20with%20sun-baked%20red%20earth%2C%20the%20vehicle%20fills%20the%20foreground%20with%20spinifex%20grass%20and%20a%20vast%20flat%20desert%20horizon%20behind%2C%20bold%20automotive%20adventure%20photography%2C%20refined%20color%20palette%20of%20vivid%20burnt%20orange%20red%20deep%20charcoal%20black%20and%20brilliant%20sky%20blue%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-truck-v3&orientation=landscape",
  camper_trailer:
    "https://readdy.ai/api/search-image?query=cinematic%20editorial%20photograph%20from%20a%20low%20three-quarter%20angle%20showing%20a%20white%20Toyota%20Land%20Cruiser%204WD%20SUV%20in%20the%20left%20foreground%20with%20a%20visible%20tow%20ball%20hitch%20and%20safety%20chains%20physically%20connecting%20it%20to%20a%20compact%20off-road%20camper%20trailer%20behind%20it%2C%20the%20trailer%20has%20a%20raised%20canvas%20tent%20section%20and%20its%20own%20independent%20suspension%20with%20chunky%20off-road%20tyres%2C%20both%20vehicles%20are%20at%20a%20dusty%20remote%20bush%20campsite%20with%20a%20campfire%20and%20camping%20chairs%20between%20them%2C%20the%20tow%20connection%20is%20the%20clear%20focal%20point%20showing%20the%20mechanical%20linkage%20between%20the%20separate%20vehicle%20and%20trailer%2C%20unmistakably%20a%20tow%20vehicle%20pulling%20a%20camping%20trailer%2C%20wilderness%20overlanding%20photography%2C%20refined%20color%20palette%20of%20warm%20earth%20brown%20dusty%20red%20dirt%20and%20olive%20green%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-campertrailer-v20&orientation=landscape",
  cabin:
    "https://readdy.ai/api/search-image?query=atmospheric%20photograph%20of%20a%20small%20timber%20off-grid%20cabin%20nestled%20among%20tall%20evergreen%20trees%20on%20a%20misty%20cool%20morning%2C%20soft%20blue-grey%20fog%20drifting%20between%20the%20pines%2C%20a%20thin%20wisp%20of%20smoke%20rising%20from%20a%20metal%20chimney%2C%20solar%20panels%20visible%20on%20the%20pitched%20roof%20catching%20pale%20diffuse%20light%2C%20the%20cabin%20appears%20as%20a%20secluded%20discovery%20in%20the%20tranquil%20forest%2C%20editorial%20wilderness%20lifestyle%20photography%2C%20refined%20color%20palette%20of%20cool%20slate%20blue%20deep%20pine%20green%20and%20warm%20timber%20brown%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-cabin-v3&orientation=landscape",
  marine:
    "https://readdy.ai/api/search-image?query=editorial%20photograph%20of%20a%20modest%20everyday%20cruising%20sailboat%20anchored%20in%20a%20calm%20bay%2C%20a%20practical%20and%20humble%20vessel%20with%20solar%20panels%20on%20the%20stern%20rail%2C%20the%20kind%20of%20boat%20a%20regular%20person%20owns%20not%20a%20millionaire%20yacht%2C%20warm%20afternoon%20light%20on%20calm%20water%2C%20the%20boat%20is%20the%20clear%20focal%20point%2C%20everyday%20sailing%20lifestyle%20photography%2C%20refined%20color%20palette%20of%20deep%20teal%20calm%20blue%20and%20warm%20white%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-marine-v6&orientation=landscape",
  rooftop_tent:
    "https://readdy.ai/api/search-image?query=editorial%20photograph%20looking%20up%20at%20a%20rooftop%20tent%20mounted%20on%20a%20dark%20grey%20SUV%20parked%20on%20a%20rocky%20alpine%20ridge%20at%20cold%20dawn%2C%20the%20tent%20canvas%20glowing%20softly%20from%20within%20against%20a%20pale%20icy%20blue%20sky%20with%20faint%20pink%20alpine%20glow%20on%20distant%20snow-capped%20peaks%2C%20jagged%20grey%20rocks%20and%20sparse%20mountain%20grass%20in%20the%20foreground%2C%20the%20rooftop%20tent%20feels%20adventurous%20and%20elevated%20in%20the%20thin%20mountain%20air%2C%20alpine%20expedition%20photography%2C%20refined%20color%20palette%20of%20cold%20ice%20blue%20pale%20alpine%20pink%20and%20dark%20slate%20grey%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-rooftop-v3&orientation=landscape",
  skoolie:
    "https://readdy.ai/api/search-image?query=warm%20late%20afternoon%20photograph%20of%20a%20brightly%20painted%20converted%20school%20bus%20parked%20beside%20a%20calm%20lake%20at%20golden%20hour%2C%20colorful%20curtains%20and%20plants%20visible%20through%20open%20windows%2C%20long%20golden%20reflections%20stretching%20across%20the%20still%20water%20surface%2C%20the%20bus%20feels%20like%20a%20creative%20mobile%20home%20in%20a%20serene%20natural%20setting%2C%20bohemian%20lifestyle%20travel%20photography%20with%20warm%20side%20lighting%2C%20refined%20color%20palette%20of%20warm%20honey%20gold%20soft%20butter%20yellow%20and%20dusty%20rose%2C%20no%20text%20no%20logos&width=600&height=400&seq=bt-skoolie-v3&orientation=landscape",
};

// ── Mode-aware step titles ───────────────────────────────────────────────
export const MODE_STEP_TITLES: Record<WizardMode, Record<string, string>> = {
  build: {
    type: "What rig are you setting up?",
    location: "Where will you travel?",
    season: "When do you travel?",
    loads: "What do you want to power?",
    aha: "Your rig is sized!",
  },
  upgrade: {
    type: "What rig do you have?",
    location: "Where do you travel?",
    season: "When do you travel most?",
    loads: "What do you currently run?",
    aha: "Your upgrade plan is ready!",
  },
  travel: {
    type: "What are you driving?",
    location: "Where are you going?",
    season: "When is your trip?",
    loads: "What will you need?",
    aha: "Your trip plan is ready!",
  },
  help: {
    type: "What do you need help with?",
    location: "Where are you based?",
    season: "When is your issue happening?",
    loads: "What runs on your rig?",
    aha: "Here's what we found!",
  },
};

// ── Mode-aware subtitles ─────────────────────────────────────────────────
export const MODE_STEP_SUBTITLES: Record<WizardMode, Record<string, string>> = {
  build: {
    type: "We'll tailor everything — loads, language, and suggestions — to your build type.",
    location: "Your location is the single biggest factor in solar sizing. Pick where you travel most — we'll calculate real sun hours and solar yield for that region.",
    season: "Solar yield changes dramatically by season. We size your system for the worst month.",
    loads: "Top picks for your build type are pre-selected. Tap to add or remove.",
    aha: "Based on your loads, location, and local sun hours.",
  },
  upgrade: {
    type: "We'll show you what's possible for your rig type and help you plan the upgrade.",
    location: "Sun hours determine what your current panels produce and what adding more would actually give you. Pick your main travel region.",
    season: "Sizing for the right season prevents underpowered upgrades.",
    loads: "Select what you already run. We'll show you what to add or swap.",
    aha: "Here's what to upgrade and why.",
  },
  travel: {
    type: "We'll check your rig against your planned route and stops.",
    location: "Destination sun hours tell us how long you can stay off-grid. Pick where you're going — or where you travel most often.",
    season: "Season affects how far you can go between charges.",
    loads: "What will you need on this trip? Pre-selected for your rig type.",
    aha: "Here's how your rig will perform on the road.",
  },
  help: {
    type: "This helps Watt understand your setup and give accurate answers.",
    location: "Local climate and latitude change the advice. Same problem, different root cause in different regions. Pick where you're based.",
    season: "Seasonal changes often trigger electrical issues.",
    loads: "What runs on your rig right now? This helps narrow down issues.",
    aha: "Here's what we recommend based on your setup.",
  },
};

// ── Build type count ───────────────────────────────────────────────────
export const RIG_TYPE_COUNT = ALL_RIG_TYPES.length;

// ── Seasonal context per region ──────────────────────────────────────────
export interface SeasonalContext {
  season: string;
  tip: string;
  emphasis: string[]; // load IDs that are extra relevant this season
}

export function getCurrentSeason(): string {
  const month = new Date().getMonth(); // 0-11
  if (month >= 11 || month <= 1) return "summer"; // Dec-Feb (southern) / winter (northern)
  if (month >= 2 && month <= 4) return "autumn";
  if (month >= 5 && month <= 7) return "winter";
  return "spring";
}

export function getSeasonalNote(regionId: string, rigType: string): string {
  const season = getCurrentSeason();
  const isSouthern = ["au-east", "au-vic", "au-west", "au-north", "au-south", "nz", "za"].some((id) =>
    regionId.toLowerCase().startsWith(id.split("-")[0])
  );
  const actualSeason = isSouthern
    ? season === "summer" ? "summer" : season === "winter" ? "winter" : season
    : season === "summer" ? "summer" : season === "winter" ? "winter" : season;

  const notes: Record<string, Record<string, string>> = {
    summer: {
      van:      "Campers in this region are running fans and fridges hard right now. We've pre-selected cooling loads.",
      rv:       "Air conditioning and fridge loads peak in summer. Watch your battery on hot days.",
      cabin:    "Summer means irrigation pumps and fans running longer. Solar yield is high — size for the heat.",
      truck:    "Outback summer means fridge and fan are non-negotiable. We've flagged the critical loads.",
      marine:   "Summer sailing means refrigeration and autopilot running 24/7. Anchor windlass gets more use too.",
      default:  "Solar yield is strong but cooling loads spike. We've pre-selected what most members run this season.",
    },
    winter: {
      van:      "Winter vanlife means shorter days and heater drain. Most members add an extra panel for winter.",
      rv:       "Heater and lights run longer in winter. Solar drops 30-50% — size for the worst month.",
      cabin:    "Winter off-grid means heating and limited sun. Consider a generator backup for cloudy weeks.",
      truck:    "Winter touring = diesel heater running all night. Battery takes a hit — size generously.",
      marine:   "Winter mooring means heating and less solar. Bilge pumps work harder in storms.",
      default:  "Solar drops and heating loads rise in winter. Most members size for the worst-case month.",
    },
    autumn: {
      default:  "Autumn is the sweet spot — mild loads, good sun. A great time to test your setup before winter.",
    },
    spring: {
      default:  "Spring showers can drop solar 40% on cloudy days. Size for reliability, not peak sun.",
    },
  };

  return notes[actualSeason]?.[rigType] ?? notes[actualSeason]?.default ?? notes.summer.default;
}

/** Generate a seasonal tip based on the user's SELECTED seasons (not calendar season).
 *  This ensures the tip banner always matches what the user has actually chosen.
 */
export function getSeasonalNoteForSelection(selectedSeasons: string[], rigType: string): string | null {
  if (selectedSeasons.length === 0) return null;

  const hasWinter = selectedSeasons.includes("winter");
  const hasSummer = selectedSeasons.includes("summer");

  if (selectedSeasons.length === 1) {
    const season = selectedSeasons[0];
    const notes: Record<string, string> = {
      summer: "Summer gives you the most solar yield — long days, high sun hours. We size for peak seasonal demand.",
      winter: "Winter is the hardest season for solar — shortest days, lowest sun hours. We size for the worst month so you're always covered.",
      autumn: "Autumn is the sweet spot — moderate sun hours and mild conditions. Great for testing your system before winter.",
      spring: "Spring showers can drop solar yield 40% on overcast days. We size for reliability, not just peak sun.",
    };
    return notes[season] ?? null;
  }

  const seasonLabels = selectedSeasons
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join(", ");

  if (hasWinter && hasSummer && selectedSeasons.length === 4) {
    return "All year round — we size for winter's shortest days, so you'll always have enough power regardless of the season.";
  }
  if (hasWinter && hasSummer) {
    return "Sizing for the full range — summer's long days vs winter's short ones. Your battery and panels handle both extremes.";
  }
  if (hasWinter) {
    return `Winter is your limiting season among ${seasonLabels} — shortest days, lowest solar yield. We size for that worst case.`;
  }
  if (hasSummer) {
    return `Summer gives you the best solar among ${seasonLabels}. We still size conservatively so shoulder days don't catch you short.`;
  }
  return `${seasonLabels} — shoulder seasons with moderate sun hours. Sized for reliability across your whole travel window.`;
}

// ── Rig type peak season by region ───────────────────────────────────────
export const RIG_TYPE_PEAK_SEASON_BY_REGION: Record<string, Record<string, SeasonKey>> = {
  AU: {
    van: "summer", cabin: "winter", marine: "summer", truck: "autumn",
    rooftop_tent: "autumn", skoolie: "autumn", rv: "autumn",
    caravan: "autumn", camper_trailer: "autumn",
  },
  US: {
    van: "summer", cabin: "winter", marine: "summer", truck: "summer",
    rooftop_tent: "summer", skoolie: "summer", rv: "summer",
    caravan: "summer", camper_trailer: "summer",
  },
  CA: {
    van: "summer", cabin: "winter", marine: "summer", truck: "summer",
    rooftop_tent: "summer", skoolie: "summer", rv: "summer",
    caravan: "summer", camper_trailer: "summer",
  },
  UK: {
    van: "spring", cabin: "winter", marine: "summer", truck: "spring",
    rooftop_tent: "spring", skoolie: "spring", rv: "spring",
    caravan: "spring", camper_trailer: "spring",
  },
  EU: {
    van: "spring", cabin: "winter", marine: "summer", truck: "spring",
    rooftop_tent: "spring", skoolie: "spring", rv: "spring",
    caravan: "spring", camper_trailer: "spring",
  },
  NZ: {
    van: "summer", cabin: "winter", marine: "summer", truck: "summer",
    rooftop_tent: "summer", skoolie: "summer", rv: "summer",
    caravan: "summer", camper_trailer: "summer",
  },
  ZA: {
    van: "spring", cabin: "winter", marine: "summer", truck: "winter",
    rooftop_tent: "spring", skoolie: "spring", rv: "autumn",
    caravan: "autumn", camper_trailer: "spring",
  },
};

/** Get the peak usage season for a rig type in a given region country code */
export function getRigPeakSeason(rigType: string, regionCountry: string): SeasonKey {
  const map = RIG_TYPE_PEAK_SEASON_BY_REGION[regionCountry] ?? RIG_TYPE_PEAK_SEASON_BY_REGION.AU;
  return map[rigType] ?? "spring";
}

// ── Typical rig setups for "Most rigs like yours" preview ───────────────
export interface TypicalSetup {
  batteryAh: number;
  solarW: number;
  inverterW: number | null;
  keyLoads: string[];
  note: string;
}

export const TYPICAL_SETUPS_BY_TYPE: Record<string, TypicalSetup> = {
  van:          { batteryAh: 200, solarW: 300, inverterW: 2000, keyLoads: ["fridge", "lights", "laptop", "phone"], note: "Weekend warrior setup — enough for 2-3 days off-grid." },
  rv:           { batteryAh: 300, solarW: 400, inverterW: 3000, keyLoads: ["fridge", "lights", "tv", "microwave"], note: "Comfort touring — full AC appliances on the road." },
  truck:        { batteryAh: 150, solarW: 250, inverterW: 2000, keyLoads: ["fridge", "lights", "phone", "uhf"], note: "Remote touring — compact but capable for multi-day trips." },
  rooftop_tent: { batteryAh: 100, solarW: 150, inverterW: 1000, keyLoads: ["lights", "phone", "fridge", "fan"], note: "Lightweight overlanding — keep it simple, keep it mobile." },
  cabin:        { batteryAh: 400, solarW: 800, inverterW: 5000, keyLoads: ["fridge", "lights", "washing", "tools"], note: "Full off-grid home — sized for all-season living." },
  marine:       { batteryAh: 300, solarW: 400, inverterW: 2000, keyLoads: ["fridge", "nav", "lights", "autopilot"], note: "Coastal cruising — autopilot and nav run 24/7." },
  skoolie:      { batteryAh: 400, solarW: 600, inverterW: 5000, keyLoads: ["fridge", "lights", "laptop", "ac"], note: "Bus conversion — big space needs big power." },
};

// ── Load rationale for "Why these?" expandable ─────────────────────────
export const LOAD_RATIONALE: Record<string, string> = {
  fridge:      "Runs 24/7 — usually your biggest daily load. Every rig needs one.",
  lights:      "LEDs sip power but you use them every evening. Non-negotiable.",
  laptop:      "Remote work and navigation. Most members run one 4-6 hours a day.",
  phone:       "Charging phones and tablets. Small load but universal.",
  pump:        "Water pump for sink/shower. Runs intermittently but essential.",
  fan:         "Ventilation or roof fan. Critical in summer, useful year-round.",
  tv:          "LED TV for evenings. Popular in RVs and caravans.",
  heater:      "Diesel heater fan draw. Small but runs all night in winter.",
  inverter:    "Standby draw from your inverter. Even 'off' it uses power.",
  ac:          "Air conditioning is a massive load. Only viable with big battery + solar.",
  microwave:   "Quick meals on the road. High watts but short duration.",
  washing:     "Washing machine — great for cabins and long-term living.",
  hotwater:    "Water heater — in vans/RVs/caravans this is usually gas (Truma/Suburban/Dometic, ~10W DC). In cabins/skoolies it may be a 1200W electric element. Check which type you have.",
  airfryer:    "Air fryer is the most requested new appliance. 1500W for 30 mins = popular comfort upgrade.",
  induction:   "Induction cooktop replaces gas — needs 2000W+ inverter. A big upgrade but many love it.",
  nav:         "GPS, chart plotter, AIS. Essential for marine.",
  windlass:    "Anchor windlass — high draw but only 30 seconds at a time.",
  watermaker:  "Desalination pump. Life-critical for offshore sailing.",
  vhf:         "Marine radio — low draw but must run 24/7 for safety.",
  autopilot:   "Steering while you rest. A sailing essential.",
  bilge:       "Bilge pump — safety-critical, runs automatically.",
  grinder:     "Angle grinder — high watts, short bursts. Workshop essential.",
  compressor:  "Air compressor — powers tools and tyres. Workshop staple.",
  charger:     "Battery charger for tool batteries. Runs a few hours at a time.",
  welder:      "Stick welder — massive draw, brief use. Needs big inverter.",
  drill:       "Drill press or cordless charger. Moderate draw.",
  radio:       "Workshop radio — low draw, long hours.",
  camera:      "Security camera — small draw but runs 24/7.",
  winch:       "4WD winch — huge draw for 30 seconds. Recovery essential.",
  uhf:         "UHF radio for convoy communication. Standard in utes and 4WDs.",
  air_pump:    "Air pump for tyres or mattresses. Short, sharp draw.",
  speaker:     "Bluetooth speaker — small draw, evening entertainment.",
};

// ── Mode-aware load filtering ───────────────────────────────────────────
export function getLoadsForMode(
  baseLoads: QuickLoad[],
  mode: WizardMode,
  _regionId: string,
): QuickLoad[] {
  if (mode === "build" || mode === "travel") return baseLoads;

  const commonInstalled = new Set(["fridge", "lights", "phone", "pump", "fan", "tv", "heater", "inverter"]);
  return [...baseLoads].sort((a, b) => {
    const aCommon = commonInstalled.has(a.id) ? 1 : 0;
    const bCommon = commonInstalled.has(b.id) ? 1 : 0;
    return bCommon - aCommon;
  });
}

// ── Seasonal imagery per region — real landscapes for each season ───────────
export interface SeasonalImageSet {
  summer: string;
  autumn: string;
  winter: string;
  spring: string;
}

/** Region-specific seasonal imagery. Each image should unmistakably say "this region, this season". */
export const SEASONAL_REGION_IMAGES: Record<string, SeasonalImageSet> = {
  // ── Australia ────────────────────────────────────────────────────────────
  "au-vic": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Great%20Ocean%20Road%20Victoria%20Australia%20in%20peak%20summer%2C%20dramatic%20Twelve%20Apostles%20limestone%20sea%20stacks%20with%20turquoise%20Southern%20Ocean%20waves%20under%20bright%20midday%20sun%20with%20deep%20blue%20sky%20and%20white%20clouds%2C%20native%20coastal%20tea%20trees%20and%20wildflowers%20along%20cliff%20tops%2C%20unmistakably%20Victorian%20coastal%20summer%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20teal%20bright%20cobalt%20blue%20and%20coastal%20sage%20green%20with%20absolutely%20no%20warm%20amber%20or%20sunset%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-vic-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Dandenong%20Ranges%20Victoria%20Australia%20in%20peak%20autumn%2C%20golden%20copper%20and%20rust%20coloured%20deciduous%20trees%20lining%20a%20winding%20country%20road%2C%20misty%20morning%20light%20filtering%20through%20canopy%2C%20unmistakably%20Australian%20autumn%20scenery%20with%20eucalyptus%20backdrop%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnt%20orange%20amber%20and%20deep%20forest%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-vic-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Victorian%20Alps%20Australia%20in%20deep%20winter%2C%20snow-dusted%20eucalyptus%20gum%20trees%20and%20frozen%20mountain%20valleys%20near%20Mount%20Hotham%20or%20Falls%20Creek%2C%20cool%20diffused%20overcast%20light%20with%20grey%20clouds%20and%20no%20warm%20tones%2C%20frost-covered%20native%20bushland%20with%20frozen%20ground%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20slate%20grey%20soft%20white%20and%20pale%20blue%20with%20absolutely%20no%20amber%20warm%20gold%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-vic-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Gippsland%20Victoria%20Australia%20in%20spring%2C%20lush%20vibrant%20green%20rolling%20dairy%20pastures%20with%20newborn%20lambs%2C%20flowering%20wattles%20and%20wildflowers%2C%20soft%20golden%20morning%20light%20breaking%20through%20clouds%2C%20distinctly%20Australian%20spring%20pastoral%20landscape%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20warm%20honey%20and%20soft%20sky%20blue%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-vic-spring-v200&orientation=landscape",
  },
  "au-nsw": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20Three%20Sisters%20sandstone%20rock%20formation%20in%20the%20Blue%20Mountains%20NSW%20Australia%20in%20peak%20summer%2C%20dramatic%20ochre%20orange%20sandstone%20escarpment%20rising%20above%20the%20Jamison%20Valley%20filled%20with%20dense%20blue-green%20eucalyptus%20forest%2C%20heat%20haze%20visible%20over%20the%20vast%20valley%2C%20warm%20harsh%20midday%20light%20with%20deep%20cobalt%20blue%20sky%2C%20distinctly%20Blue%20Mountains%20NSW%20scenery%20with%20no%20red%20dirt%20or%20outback%20elements%20whatsoever%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20vivid%20ochre%20sandstone%20deep%20eucalyptus%20blue-green%20and%20cobalt%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-nsw-summer-v400&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20Orange%20wine%20region%20Central%20Tablelands%20NSW%20Australia%20in%20peak%20autumn%2C%20vineyards%20with%20rows%20of%20gold%20and%20crimson%20vines%20on%20rolling%20volcanic%20red%20basalt%20hills%2C%20Mount%20Canobolas%20in%20background%2C%20cool%20crisp%20morning%20with%20dew%20on%20vines%2C%20vineyard%20rows%20are%20the%20central%20subject%20filling%20the%20frame%2C%20no%20country%20roads%20or%20autumn%20avenues%20of%20trees%2C%20distinctly%20NSW%20high-altitude%20wine%20region%20autumn%20unlike%20any%20Victorian%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnished%20vine%20gold%20crimson%20burgundy%20and%20volcanic%20hill%20red-brown%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-nsw-autumn-v400&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Kosciuszko%20National%20Park%20NSW%20Australia%20in%20winter%2C%20snow-covered%20alpine%20meadows%20with%20rocky%20outcrops%20and%20twisted%20snow%20gums%2C%20soft%20grey%20overcast%20light%2C%20distinctly%20Australian%20alpine%20winter%20wilderness%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20grey%20soft%20white%20and%20pale%20blue%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-nsw-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20South%20Wales%20coast%20in%20spring%2C%20lush%20green%20coastal%20heathland%20with%20wildflowers%20and%20sandstone%20cliffs%2C%20soft%20morning%20light%20near%20Jervis%20Bay%20or%20Royal%20National%20Park%2C%20distinctly%20Australian%20coastal%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20warm%20gold%20and%20sandstone%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-nsw-spring-v200&orientation=landscape",
  },
  "au-qld": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20deep%20inside%20Mossman%20Gorge%20Daintree%20Queensland%20in%20summer%20wet%20season%2C%20massive%20granite%20boulders%20in%20rushing%20brown%20floodwater%20surrounded%20by%20ancient%20fig%20tree%20roots%20and%20dense%20wet-tropics%20rainforest%2C%20no%20sky%20visible%20and%20zero%20beach%20or%20ocean%2C%20intensely%20humid%20jungle%20interior%20photograph%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20jungle%20green%20dark%20granite%20and%20rushing%20brown%20water%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-qld-summer-v500&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Queensland%20Channel%20Country%20in%20autumn%2C%20aerial%20birds%20eye%20view%20looking%20directly%20down%20on%20braided%20Cooper%20Creek%20flood%20channels%20with%20white%20water%20lilies%20blooming%20on%20dark%20water%20surface%2C%20flocks%20of%20black%20swans%20gliding%20between%20paperbark%20trees%20with%20silver%20white%20bark%20reflecting%20in%20still%20water%2C%20green%20wetland%20patches%20contrasting%20with%20ochre%20earth%2C%20no%20red%20dust%20visible%20anywhere%2C%20morning%20mist%20rising%20from%20water%20surface%2C%20distinctly%20Australian%20inland%20wetland%20autumn%20from%20above%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20water%20lily%20white%20wetland%20green%20paperbark%20silver%20and%20ochre%20earth%20with%20pale%20mist%20grey%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-qld-autumn-v600&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Carnarvon%20Gorge%20Queensland%20in%20winter%20morning%2C%20towering%20white%20sandstone%20cliff%20walls%20rising%20above%20permanent%20waterhole%20with%20tree%20ferns%20in%20gorge%20floor%2C%20cold%20still%20air%20in%20shadowed%20canyon%20interior%2C%20zero%20beach%20or%20ocean%20or%20coastal%20elements%2C%20inland%20sandstone%20gorge%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20chalk%20white%20sandstone%20cliff%20face%20dark%20fern%20green%20and%20cold%20blue%20waterhole%20reflection%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-qld-winter-v500&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Atherton%20Tablelands%20Queensland%20in%20spring%2C%20red%20volcanic%20soil%20coffee%20plantation%20rows%20and%20macadamia%20orchards%20with%20Curtain%20Fig%20Tree%20ancient%20fig%20strangling%20a%20dead%20host%20tree%2C%20highland%20plateau%20morning%20mist%2C%20zero%20beach%20coastal%20or%20ocean%20elements%2C%20inland%20tropical%20plateau%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20red%20volcanic%20soil%20fresh%20green%20plantation%20rows%20and%20highland%20mist%20grey%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-qld-spring-v500&orientation=landscape",
  },
  "au-wa": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Western%20Australia%20in%20summer%2C%20aerial%20drone%20view%20from%20high%20altitude%20of%20Hamersley%20Gorge%20in%20Karijini%20National%20Park%2C%20layered%20red%20and%20purple%20banded%20iron%20formation%20canyon%20walls%20plunging%20to%20deep%20emerald%20green%20swimming%20hole%20at%20base%2C%20tiny%20human%20figures%20visible%20in%20water%20for%20scale%2C%20rugged%20waterfall%20cascade%20cutting%20through%20ancient%20rock%20layers%2C%20summer%20harsh%20midday%20light%20creating%20deep%20shadows%20in%20the%20canyon%20interior%2C%20no%20termite%20mounds%20or%20spinifex%20plains%20visible%2C%20distinctly%20Australian%20Pilbara%20gorge%20summer%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20banded%20iron%20red%20purple%20emerald%20pool%20green%20and%20canyon%20shadow%20black%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-wa-summer-v300&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Margaret%20River%20Western%20Australia%20in%20autumn%2C%20vineyards%20with%20golden%20leaves%20and%20coastal%20bushland%2C%20warm%20afternoon%20light%20with%20Indian%20Ocean%20glimpses%2C%20distinctly%20Australian%20wine%20country%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20amber%20rust%20and%20coastal%20sage%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-wa-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20southwest%20Western%20Australia%20coast%20in%20winter%2C%20dramatic%20stormy%20Southern%20Ocean%20waves%20crashing%20against%20dark%20granite%20cliffs%20near%20Albany%2C%20wind-sheared%20coastal%20tea%20trees%20and%20grey%20overcast%20sky%20with%20cool%20misty%20atmosphere%2C%20distinctly%20Australian%20temperate%20winter%20coast%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20slate%20grey%20deep%20teal%20and%20pale%20foam%20with%20absolutely%20no%20warm%20amber%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-wa-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Western%20Australia%20wildflower%20country%20in%20spring%2C%20carpets%20of%20pink%20purple%20and%20yellow%20wildflowers%20with%20granite%20outcrops%2C%20soft%20morning%20light%20near%20Esperance%20or%20Albany%2C%20distinctly%20Australian%20floral%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20soft%20mauve%20warm%20gold%20and%20sage%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-wa-spring-v200&orientation=landscape",
  },
  "au-tas": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Tasmania%20in%20summer%2C%20pristine%20turquoise%20bay%20with%20white%20sand%20beach%20and%20rugged%20mountain%20backdrop%2C%20warm%20afternoon%20light%20near%20Wineglass%20Bay%2C%20distinctly%20Australian%20island%20summer%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20teal%20warm%20gold%20and%20coastal%20sage%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-tas-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Tasmanian%20highlands%20in%20autumn%2C%20golden%20fagus%20trees%20turning%20copper%20and%20rust%2C%20dark%20buttongrass%20plains%20with%20misty%20mountain%20backdrop%20near%20Cradle%20Mountain%2C%20distinctly%20Australian%20cool%20temperate%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20copper%20rust%20and%20deep%20moss%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-tas-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Tasmania%20in%20winter%2C%20moody%20stormy%20coastline%20with%20dark%20rocky%20cliffs%20and%20wild%20Southern%20Ocean%20waves%2C%20grey%20overcast%20dramatic%20light%20near%20Arthur%20Highway%2C%20distinctly%20Australian%20wild%20winter%20coast%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20slate%20grey%20storm%20blue%20and%20pale%20foam%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-tas-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Tasmanian%20farmland%20in%20spring%2C%20lush%20green%20rolling%20pastures%20with%20hawthorn%20hedgerows%20and%20flowering%20orchards%2C%20soft%20misty%20morning%20light%20near%20Huon%20Valley%2C%20distinctly%20Australian%20pastoral%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20apple%20green%20soft%20pink%20and%20warm%20cream%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-tas-spring-v200&orientation=landscape",
  },
  "au-sa": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20rugged%20limestone%20coastline%20at%20Second%20Valley%20or%20Port%20Willunga%20on%20the%20Fleurieu%20Peninsula%20South%20Australia%20in%20peak%20summer%2C%20turquoise%20Southern%20Ocean%20water%20with%20sea%20caves%20and%20blowholes%20along%20the%20temperate%20coast%2C%20native%20coastal%20heathland%20with%20wildflowers%20on%20the%20clifftops%2C%20warm%20bright%20midday%20summer%20light%20with%20deep%20blue%20sky%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20ocean%20teal%20pale%20limestone%20and%20coastal%20sage%20green%20with%20absolutely%20no%20warm%20amber%20or%20sunset%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-sa-summer-v201&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20Adelaide%20Hills%20South%20Australia%20in%20autumn%2C%20steep%20country%20roads%20near%20Hahndorf%20or%20Stirling%20lined%20with%20brilliant%20copper%20gold%20and%20deep%20crimson%20red%20deciduous%20trees%2C%20historic%20stone%20cottages%20and%20rolling%20farmland%20with%20grazing%20sheep%20in%20green%20pastures%2C%20crisp%20cool%20morning%20mist%20in%20the%20valleys%2C%20distinctly%20South%20Australian%20cool-climate%20autumn%20scenery%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnished%20copper%20gold%20deep%20crimson%20red%20and%20soft%20morning%20mist%20grey%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-sa-autumn-v201&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20South%20Australia%20Adelaide%20Hills%20in%20winter%2C%20misty%20green%20rolling%20farmland%20with%20sheep%20grazing%20and%20bare%20deciduous%20trees%2C%20soft%20grey%20overcast%20rainy%20atmosphere%20near%20Hahndorf%20or%20Mount%20Lofty%2C%20distinctly%20Australian%20temperate%20winter%20countryside%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20grey%20deep%20green%20and%20pale%20mist%20with%20absolutely%20no%20warm%20amber%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-sa-winter-v201&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Adelaide%20Hills%20South%20Australia%20in%20spring%2C%20lush%20green%20rolling%20hills%20with%20flowering%20cherry%20and%20apple%20orchards%2C%20soft%20golden%20morning%20light%2C%20distinctly%20Australian%20hills%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20blossom%20pink%20and%20warm%20honey%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-sa-spring-v201&orientation=landscape",
  },
  "au-nt": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Northern%20Territory%20wet%20season%2C%20dramatic%20tropical%20storm%20clouds%20over%20floodplains%20with%20lightning%20in%20distance%2C%20lush%20green%20wetland%20near%20Kakadu%2C%20distinctly%20Australian%20tropical%20summer%20deluge%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20green%20storm%20grey%20and%20electric%20gold%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-nt-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20the%20Victoria%20River%20District%20Northern%20Territory%20Australia%20in%20the%20dry%20season%2C%20ancient%20boab%20trees%20with%20massive%20bulbous%20bottle-shaped%20trunks%20along%20the%20Victoria%20River%20near%20Timber%20Creek%20NT%2C%20flat-topped%20sandstone%20escarpment%20rising%20behind%20the%20river%2C%20vivid%20purple%20and%20orange%20Northern%20Territory%20sunset%20sky%2C%20golden%20spinifex%20grass%20at%20tree%20base%20with%20long%20shadows%20stretching%20across%20red%20earth%2C%20unmistakably%20NT%20Victoria%20River%20country%20not%20the%20Western%20Australian%20Kimberley%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20boab%20dark%20trunk%20purple%20orange%20NT%20sunset%20gold%20grass%20red%20earth%20and%20deep%20indigo%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-nt-autumn-v400&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20directly%20facing%20the%20sheer%20vertical%20sandstone%20cliff%20face%20of%20Uluru%20the%20iconic%20sacred%20monolith%20filling%20the%20entire%20image%20frame%20edge%20to%20edge%20in%20the%20Northern%20Territory%20Australia%2C%20clearly%20shows%20the%20distinctive%20vertical%20erosion%20channels%20and%20deep%20cave%20openings%20at%20the%20base%20of%20the%20giant%20rock%20completely%20dominating%20the%20composition%20with%20zero%20trees%20or%20red%20sandy%20plains%20visible%20anywhere%20in%20the%20shot%2C%20brilliant%20clear%20cobalt%20winter%20sky%20above%20the%20monolith%20visible%20only%20at%20top%20edge%20of%20frame%2C%20Kata%20Tjuta%20rounded%20dome%20peaks%20just%20barely%20visible%20far%20right%20background%20distance%2C%20frost%20crystals%20on%20spinifex%20at%20ground%20level%20in%20bottom%20foreground%2C%20crisp%20Australian%20winter%20midday%20sunlight%20highlighting%20the%20vivid%20burnt%20orange%20red%20sandstone%20face%20with%20deep%20shadow%20in%20the%20cave%20openings%2C%20unmistakably%20Uluru%20at%20close%20range%20with%20no%20generic%20red%20desert%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnt%20orange%20red%20sandstone%20deep%20cobalt%20sky%20and%20dark%20cave%20shadow%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-nt-winter-v410&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Nitmiluk%20Katherine%20Gorge%20Northern%20Territory%20in%20spring%2C%20dramatic%20sandstone%20cliff%20walls%20with%20fresh%20green%20vegetation%20along%20river%2C%20warm%20morning%20light%20reflecting%20on%20water%2C%20distinctly%20Australian%20gorge%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20ochre%20fresh%20green%20and%20warm%20gold%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-nt-spring-v200&orientation=landscape",
  },
  "au-act": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20ACT%20Canberra%20region%20Australia%20in%20summer%2C%20rolling%20golden%20paddocks%20with%20scattered%20native%20eucalyptus%20trees%20and%20dramatic%20Brindabella%20Ranges%20in%20background%2C%20harsh%20midday%20Australian%20summer%20light%20with%20deep%20cobalt%20blue%20sky%2C%20dry%20grass%20and%20red%20earth%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20dry%20golden%20grass%20cobalt%20blue%20sky%20and%20sage%20eucalyptus%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-act-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Canberra%20ACT%20Australia%20in%20autumn%2C%20vivid%20red%20orange%20and%20yellow%20deciduous%20street%20trees%20lining%20wide%20Canberra%20boulevards%20with%20national%20buildings%20visible%20in%20background%2C%20crisp%20cool%20morning%20light%20with%20low%20sun%20angle%2C%20distinctly%20Canberran%20autumn%20with%20European-style%20tree-lined%20streets%20and%20formal%20gardens%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fiery%20red%20orange%20amber%20and%20formal%20grey-green%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-act-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Canberra%20ACT%20Australia%20in%20winter%2C%20frost-covered%20paddocks%20and%20bare%20deciduous%20trees%20at%20dawn%2C%20thin%20ice%20on%20garden%20ponds%2C%20cold%20pale%20grey-white%20morning%20sky%20with%20low%20mist%20in%20valleys%20near%20Black%20Mountain%20or%20Lake%20Burley%20Griffin%2C%20distinctly%20Canberran%20winter%20which%20is%20the%20coldest%20Australian%20capital%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20frosty%20white%20pale%20grey%20and%20bare%20timber%20brown%20with%20absolutely%20no%20warm%20amber%20or%20gold%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-act-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Canberra%20ACT%20Australia%20in%20spring%20at%20Floriade%20festival%20season%2C%20mass%20plantings%20of%20tulips%20daffodils%20and%20spring%20bulbs%20in%20full%20bloom%20along%20lakeside%20gardens%2C%20soft%20warm%20morning%20light%20with%20Brindabella%20Ranges%20visible%20in%20background%2C%20distinctly%20Canberran%20spring%20celebration%20of%20colour%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20vivid%20tulip%20red%20yellow%20and%20white%20with%20fresh%20green%20lawns%20and%20soft%20blue%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=au-act-spring-v200&orientation=landscape",
  },
  // ── New Zealand ──────────────────────────────────────────────────────────
  "nz": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20Zealand%20South%20Island%20in%20summer%2C%20golden%20tussock%20grasslands%20with%20snow-capped%20Southern%20Alps%20backdrop%2C%20warm%20afternoon%20light%20near%20Mount%20Cook%20Aoraki%2C%20distinctly%20New%20Zealand%20alpine%20summer%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20warm%20gold%20alpine%20white%20and%20tussock%20brown%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Central%20Otago%20New%20Zealand%20in%20autumn%2C%20golden%20poplar%20trees%20along%20vineyard%20rows%20and%20rolling%20hills%2C%20crisp%20morning%20light%20near%20Cromwell%20or%20Wanaka%2C%20distinctly%20New%20Zealand%20high%20country%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnished%20gold%20deep%20plum%20and%20sage%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20Zealand%20mountains%20in%20winter%2C%20snow-covered%20beech%20forest%20with%20frozen%20lake%2C%20soft%20overcast%20light%20near%20Lake%20Tekapo%20or%20Queenstown%2C%20distinctly%20New%20Zealand%20alpine%20winter%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20blue-grey%20soft%20white%20and%20pale%20teal%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20Zealand%20farmland%20in%20spring%2C%20lush%20green%20rolling%20hills%20with%20newborn%20lambs%20and%20flowering%20gorse%2C%20soft%20morning%20light%20near%20Matamata%20or%20Canterbury%20Plains%2C%20distinctly%20New%20Zealand%20pastoral%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20warm%20gold%20and%20soft%20yellow%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-spring-v200&orientation=landscape",
  },
  "nz-ni": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20Zealand%20Northland%20in%20summer%2C%20pristine%20Ninety%20Mile%20Beach%20or%20Bay%20of%20Islands%20with%20turquoise%20water%20and%20white%20sand%2C%20ancient%20kauri%20forest%20headland%2C%20warm%20December%20summer%20light%2C%20distinctly%20New%20Zealand%20North%20Island%20summer%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20turquoise%20water%20white%20sand%20kauri%20forest%20green%20and%20summer%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-ni-summer-v101&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20Zealand%20North%20Island%20in%20autumn%2C%20Hawkes%20Bay%20wine%20country%20with%20golden%20poplar%20trees%20lining%20vineyard%20rows%20between%20majestic%20Havelock%20North%20te%20Mata%20Peak%20backdrop%2C%20crisp%20April%20morning%20light%2C%20distinctly%20New%20Zealand%20wine%20country%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20poplar%20gold%20vineyard%20green%20and%20Hawkes%20Bay%20limestone%20hill%20warm%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-ni-autumn-v101&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Tongariro%20volcanic%20plateau%20New%20Zealand%20in%20winter%2C%20snow-covered%20Mount%20Ruapehu%20volcanic%20cone%20with%20ski%20fields%20visible%2C%20native%20tussock%20and%20red%20beech%20forest%20in%20foreground%2C%20cool%20winter%20light%2C%20distinctly%20New%20Zealand%20North%20Island%20winter%20volcano%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20Ruapehu%20snow%20white%20tussock%20gold%20and%20pale%20winter%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-ni-winter-v101&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Waikato%20New%20Zealand%20in%20spring%2C%20lush%20green%20rolling%20dairy%20farmland%20with%20newborn%20Jersey%20calves%20and%20flowering%20hawthorn%20hedgerows%2C%20soft%20golden%20morning%20light%2C%20distinctly%20New%20Zealand%20North%20Island%20spring%20pastoral%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20paddock%20hawthorn%20white%20blossom%20and%20warm%20spring%20light%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-ni-spring-v101&orientation=landscape",
  },
  "nz-si": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Marlborough%20Sounds%20New%20Zealand%20in%20summer%2C%20vivid%20blue-green%20sea%20inlets%20surrounded%20by%20steep%20forested%20hills%20of%20native%20bush%2C%20yacht%20anchored%20in%20calm%20sound%2C%20warm%20summer%20afternoon%20light%2C%20distinctly%20New%20Zealand%20South%20Island%20summer%20maritime%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20Marlborough%20sound%20vivid%20teal%20green%20forest%20deep%20blue%20and%20warm%20afternoon%20gold%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-si-summer-v101&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Central%20Otago%20New%20Zealand%20in%20peak%20autumn%2C%20vivid%20golden%20poplar%20trees%20lining%20historic%20stone%20schist%20cottage%20road%20near%20Arrowtown%20or%20Cromwell%2C%20crisp%20frost%20and%20blue%20autumn%20sky%2C%20distinctly%20New%20Zealand%20gold%20rush%20country%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20poplar%20vivid%20gold%20schist%20stone%20cottage%20and%20deep%20blue%20autumn%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-si-autumn-v101&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Fiordland%20New%20Zealand%20in%20winter%2C%20dramatic%20Milford%20Sound%20or%20Doubtful%20Sound%20with%20snow-capped%20mountains%20plunging%20to%20dark%20water%20and%20dozens%20of%20waterfalls%20cascading%20from%20fresh%20snowmelt%2C%20dramatic%20grey%20winter%20light%2C%20distinctly%20New%20Zealand%20Fiordland%20winter%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20Fiordland%20mountain%20snow%20white%20dark%20fjord%20water%20and%20waterfall%20white%20with%20grey%20dramatic%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-si-winter-v101&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Canterbury%20Plains%20New%20Zealand%20in%20spring%2C%20vast%20flat%20plains%20covered%20in%20flowering%20canola%20yellow%20with%20Southern%20Alps%20snow-capped%20backdrop%2C%20lambs%20in%20green%20paddocks%2C%20soft%20spring%20morning%20light%2C%20distinctly%20New%20Zealand%20Canterbury%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20canola%20vivid%20yellow%20Canterbury%20green%20Southern%20Alps%20snow%20white%20and%20pale%20spring%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=nz-si-spring-v101&orientation=landscape",
  },
  // ── United Kingdom ───────────────────────────────────────────────────────
  "uk-eng": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20English%20Cotswolds%20in%20peak%20summer%2C%20rolling%20golden%20wheat%20fields%20with%20hedgerows%20and%20dry%20stone%20walls%2C%20warm%20afternoon%20light%20with%20big%20cumulus%20clouds%20over%20green%20rolling%20hills%2C%20a%20narrow%20country%20lane%20with%20wildflowers%20on%20verge%2C%20distinctly%20English%20summer%20countryside%20with%20thatched%20cottages%20and%20church%20spire%20in%20the%20distance%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20warm%20gold%20fresh%20green%20and%20pale%20sky%20blue%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-eng-summer-v300&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20English%20countryside%20in%20autumn%2C%20golden%20and%20copper%20oak%20trees%20lining%20a%20quiet%20country%20lane%20with%20fallen%20leaves%20on%20the%20road%2C%20misty%20morning%20light%20in%20an%20English%20valley%20near%20the%20Peak%20District%20or%20South%20Downs%2C%20stone%20wall%20and%20wooden%20gate%20in%20foreground%2C%20distinctly%20English%20autumn%20mood%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnished%20gold%20copper%20and%20deep%20moss%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-eng-autumn-v300&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20English%20countryside%20in%20winter%2C%20frost-covered%20bare%20deciduous%20trees%20and%20frozen%20fields%20under%20a%20low%20pale%20grey%20overcast%20sky%2C%20a%20quiet%20village%20with%20stone%20church%20and%20thatched%20rooftops%20visible%20across%20a%20flat%20white%20frost-covered%20meadow%2C%20soft%20diffused%20winter%20light%20with%20no%20warm%20tones%20whatsoever%2C%20distinctly%20English%20winter%20landscape%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20pale%20grey%20soft%20white%20and%20muted%20sage%20with%20absolutely%20no%20amber%20warm%20gold%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-eng-winter-v300&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20English%20countryside%20in%20spring%2C%20bright%20yellow%20rapeseed%20fields%20in%20full%20bloom%20stretching%20to%20the%20horizon%20with%20a%20country%20lane%20and%20hedgerow%2C%20soft%20golden%20morning%20light%20with%20lush%20green%20trees%20just%20coming%20into%20leaf%2C%20distinctly%20English%20spring%20with%20traditional%20red%20phone%20box%20or%20thatched%20cottage%20in%20background%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20vivid%20rapeseed%20yellow%20fresh%20green%20and%20soft%20blue%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-eng-spring-v300&orientation=landscape",
  },
  "uk-sct": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Scottish%20Highlands%20in%20summer%2C%20wild%20purple%20heather%20moorland%20with%20rugged%20peaks%20and%20dramatic%20clouds%2C%20warm%20late%20afternoon%20light%20near%20Glencoe%2C%20distinctly%20Scottish%20summer%20wilderness%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20heather%20purple%20warm%20gold%20and%20deep%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-sct-summer-v300&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Scottish%20Highlands%20in%20autumn%2C%20golden%20birch%20and%20bracken%20on%20hillside%20with%20misty%20glen%20below%2C%20soft%20diffused%20morning%20light%2C%20distinctly%20Scottish%20autumn%20mood%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnished%20gold%20copper%20and%20deep%20moss%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-sct-autumn-v300&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Scottish%20Highlands%20in%20winter%2C%20snow-covered%20mountain%20ridge%20with%20frozen%20loch%20and%20dark%20pine%20forest%2C%20grey%20dramatic%20overcast%20light%2C%20distinctly%20Scottish%20winter%20wilderness%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20slate%20grey%20pale%20blue%20and%20white%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-sct-winter-v300&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Scottish%20lowlands%20in%20spring%2C%20lush%20green%20meadows%20with%20lambs%20and%20flowering%20gorse%2C%20soft%20golden%20morning%20breaking%20through%20clouds%2C%20distinctly%20Scottish%20pastoral%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20warm%20gold%20and%20gorse%20yellow%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-sct-spring-v300&orientation=landscape",
  },
  "uk-wls": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Snowdonia%20Wales%20in%20summer%2C%20lush%20green%20mountain%20valley%20with%20rocky%20stream%20and%20sheep%20on%20hillside%2C%20warm%20afternoon%20light%20breaking%20through%20clouds%2C%20distinctly%20Welsh%20summer%20highland%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20emerald%20green%20warm%20gold%20and%20slate%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-wls-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Welsh%20valleys%20in%20autumn%2C%20golden%20larch%20trees%20and%20bracken%20on%20steep%20hillside%20with%20mist%20in%20valley%20below%2C%20soft%20morning%20light%2C%20distinctly%20Welsh%20autumn%20atmosphere%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnished%20gold%20copper%20and%20deep%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-wls-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Welsh%20coast%20in%20winter%2C%20stormy%20Atlantic%20waves%20crashing%20against%20dark%20slate%20cliffs%2C%20grey%20dramatic%20overcast%20light%20near%20Pembrokeshire%2C%20distinctly%20Welsh%20wild%20winter%20coast%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20slate%20grey%20storm%20blue%20and%20sea%20foam%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-wls-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Welsh%20countryside%20in%20spring%2C%20lush%20green%20fields%20with%20daffodils%20and%20lambs%2C%20dry%20stone%20walls%20and%20small%20cottage%2C%20soft%20golden%20morning%20light%2C%20distinctly%20Welsh%20pastoral%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20daffodil%20gold%20and%20warm%20cream%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-wls-spring-v200&orientation=landscape",
  },
  "uk-nir": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Northern%20Ireland%20in%20summer%2C%20lush%20green%20Causeway%20Coast%20with%20dramatic%20basalt%20cliffs%20and%20calm%20blue%20sea%2C%20warm%20afternoon%20light%20near%20Giants%20Causeway%2C%20distinctly%20Northern%20Irish%20summer%20coast%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20teal%20emerald%20green%20and%20warm%20gold%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-nir-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Northern%20Ireland%20in%20autumn%2C%20golden%20beech%20trees%20along%20country%20lane%20with%20misty%20Mourne%20Mountains%20backdrop%2C%20soft%20diffused%20morning%20light%2C%20distinctly%20Northern%20Irish%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnished%20gold%20copper%20and%20deep%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-nir-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Northern%20Ireland%20in%20winter%2C%20dark%20moody%20coastline%20with%20storm%20waves%20and%20grey%20sky%2C%20rugged%20cliffs%20near%20Rathlin%20Island%2C%20distinctly%20Northern%20Irish%20wild%20winter%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20slate%20grey%20deep%20teal%20and%20pale%20foam%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-nir-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Northern%20Ireland%20in%20spring%2C%20lush%20green%20rolling%20drumlin%20fields%20with%20flowering%20hawthorn%20hedgerows%2C%20soft%20golden%20morning%20light%20near%20Fermanagh%20Lakes%2C%20distinctly%20Northern%20Irish%20pastoral%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20apple%20green%20blossom%20white%20and%20warm%20honey%2C%20no%20text%20no%20logos&width=900&height=380&seq=uk-nir-spring-v200&orientation=landscape",
  },
  // ── Canada ──────────────────────────────────────────────────────────────
  "ca-bc": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20British%20Columbia%20Canada%20in%20summer%2C%20pristine%20turquoise%20alpine%20lake%20with%20rugged%20Coast%20Mountains%20and%20cedar%20rainforest%2C%20warm%20afternoon%20light%20near%20Whistler%20or%20Banff%2C%20distinctly%20Canadian%20Pacific%20summer%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20teal%20mountain%20grey%20and%20warm%20gold%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-bc-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20British%20Columbia%20in%20autumn%2C%20golden%20larch%20and%20aspen%20trees%20along%20mountain%20valley%20with%20dark%20evergreen%20forest%2C%20warm%20morning%20light%20near%20Revelstoke%2C%20distinctly%20Canadian%20mountain%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnished%20gold%20deep%20green%20and%20mountain%20grey%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-bc-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20British%20Columbia%20in%20winter%2C%20heavy%20snow%20on%20coastal%20rainforest%20with%20mossy%20trees%20and%20misty%20fjord%2C%20soft%20diffused%20light%20near%20Pacific%20Rim%2C%20distinctly%20Canadian%20winter%20rainforest%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20moss%20green%20soft%20white%20and%20slate%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-bc-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20British%20Columbia%20in%20spring%2C%20lush%20green%20temperate%20rainforest%20with%20rhododendron%20flowers%20and%20waterfall%2C%20soft%20morning%20light%20near%20Vancouver%20Island%2C%20distinctly%20Canadian%20coastal%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20blossom%20pink%20and%20misty%20blue%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-bc-spring-v200&orientation=landscape",
  },
  "ca-on": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Ontario%20Canada%20in%20summer%2C%20pristine%20lake%20with%20Canadian%20Shield%20granite%20and%20tall%20pine%20trees%2C%20warm%20afternoon%20light%20near%20Muskoka%20or%20Algonquin%2C%20distinctly%20Canadian%20cottage%20summer%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20blue%20pine%20green%20and%20warm%20gold%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-on-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Ontario%20in%20autumn%2C%20brilliant%20red%20and%20gold%20maple%20trees%20reflecting%20in%20calm%20lake%2C%20warm%20morning%20light%20near%20Algonquin%20Park%2C%20distinctly%20Canadian%20maple%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20maple%20red%20burnished%20gold%20and%20deep%20blue%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-on-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Ontario%20in%20winter%2C%20frozen%20lake%20with%20snow-covered%20pine%20forest%20and%20dark%20evergreens%2C%20grey%20overcast%20light%20near%20Northern%20Ontario%2C%20distinctly%20Canadian%20winter%20wilderness%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20blue-grey%20soft%20white%20and%20pine%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-on-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Ontario%20in%20spring%2C%20lush%20green%20meadow%20with%20trillium%20wildflowers%20and%20melting%20snow%20on%20granite%20rocks%2C%20soft%20morning%20light%20near%20Niagara%20Escarpment%2C%20distinctly%20Canadian%20shield%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20trillium%20white%20and%20warm%20honey%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-on-spring-v200&orientation=landscape",
  },
  "ca-ab": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Alberta%20Canada%20in%20summer%2C%20dramatic%20Rocky%20Mountain%20peaks%20with%20turquoise%20glacial%20lake%20in%20foreground%20near%20Lake%20Louise%20or%20Banff%2C%20lush%20green%20conifer%20forest%20and%20wildflower%20meadows%2C%20warm%20afternoon%20light%2C%20distinctly%20Albertan%20Rocky%20Mountain%20summer%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20turquoise%20pine%20green%20and%20mountain%20grey%20with%20soft%20alpine%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-ab-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Alberta%20foothills%20in%20autumn%2C%20brilliant%20golden%20aspen%20and%20larch%20trees%20against%20dark%20spruce%20forest%20with%20Rocky%20Mountain%20peaks%20behind%2C%20crisp%20clear%20morning%20light%20near%20Kananaskis%20or%20Jasper%2C%20distinctly%20Albertan%20peak%20autumn%20foliage%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20brilliant%20gold%20larch%20orange%20and%20deep%20evergreen%20with%20mountain%20slate%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-ab-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Alberta%20prairies%20in%20winter%2C%20vast%20flat%20snow-covered%20wheat%20fields%20extending%20to%20horizon%20under%20dramatic%20grey%20overcast%20sky%20near%20Calgary%20or%20Red%20Deer%2C%20cold%20flat%20prairie%20light%20with%20grain%20elevator%20silhouette%20visible%2C%20distinctly%20Albertan%20winter%20prairie%20bleakness%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20pure%20white%20snow%20flat%20grey%20sky%20and%20faint%20straw%20brown%20wheat%20stubble%20with%20absolutely%20no%20warm%20amber%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-ab-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Alberta%20prairies%20in%20spring%2C%20vast%20canola%20fields%20in%20full%20brilliant%20yellow%20bloom%20stretching%20to%20Rocky%20Mountain%20backdrop%2C%20warm%20clear%20morning%20light%20near%20Drumheller%20or%20Lethbridge%2C%20distinctly%20Albertan%20spring%20prairie%20with%20famous%20big%20sky%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20vivid%20canola%20yellow%20fresh%20green%20and%20pale%20blue%20prairie%20sky%20with%20snow%20still%20on%20mountain%20peaks%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-ab-spring-v200&orientation=landscape",
  },
  "ca-qc": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Quebec%20Laurentians%20in%20summer%2C%20lush%20green%20boreal%20forest%20with%20birch%20and%20maple%20trees%20surrounding%20a%20calm%20lake%2C%20warm%20afternoon%20light%20near%20Mont-Tremblant%20or%20Charlevoix%2C%20distinctly%20Quebec%20summer%20cottage%20country%20atmosphere%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20emerald%20green%20warm%20gold%20and%20clear%20lake%20blue%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-qc-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Quebec%20in%20peak%20autumn%20colour%2C%20the%20most%20vivid%20red%20orange%20and%20gold%20maple%20forest%20in%20North%20America%20reflected%20in%20still%20lake%20water%2C%20soft%20warm%20morning%20light%20near%20Estrie%20or%20Quebec%20City%20outskirts%2C%20distinctly%20Quebec%20fall%20foliage%20which%20is%20world-famous%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20blazing%20maple%20red%20brilliant%20orange%20gold%20and%20deep%20lake%20reflection%20blue%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-qc-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Quebec%20in%20deep%20winter%2C%20snow-blanketed%20boreal%20forest%20with%20heavy%20snow%20on%20spruce%20and%20fir%20trees%2C%20thick%20ice%20on%20St%20Lawrence%20River%2C%20cold%20pale%20grey-white%20sky%20with%20overcast%20cloud%20near%20Quebec%20City%20or%20Saguenay%2C%20distinctly%20Quebec%20severe%20winter%20with%20heavy%20snowfall%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20snow%20white%20pale%20grey%20sky%20and%20dark%20spruce%20green%20with%20absolutely%20no%20warm%20amber%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-qc-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Quebec%20countryside%20in%20spring%2C%20maple%20syrup%20season%20with%20red%20maple%20sugar%20bush%20forest%20in%20first%20bud%2C%20melting%20snow%20alongside%20country%20road%20near%20Eastern%20Townships%20or%20Charlevoix%2C%20soft%20pale%20morning%20light%20of%20Quebec%20early%20spring%2C%20distinctly%20Quebec%20sugar%20maple%20spring%20with%20sap%20buckets%20on%20trees%20and%20melting%20frost%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20pale%20red-green%20maple%20buds%20melting%20snow%20and%20misty%20grey%20morning%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-qc-spring-v200&orientation=landscape",
  },
  "ca-prairies": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Saskatchewan%20or%20Manitoba%20prairies%20in%20summer%2C%20vast%20canola%20field%20in%20full%20brilliant%20yellow%20bloom%20extending%20to%20perfectly%20flat%20horizon%2C%20massive%20dramatic%20cumulus%20thunderhead%20building%20on%20right%20half%20of%20sky%2C%20classic%20Canadian%20prairie%20big%20sky%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20canola%20vivid%20yellow%20deep%20green%20and%20dramatic%20thunderhead%20grey-white%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-prairies-summer-v101&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Canadian%20prairies%20in%20autumn%20harvest%2C%20vast%20combine%20harvester%20working%20golden%20wheat%20field%20under%20dramatic%20prairie%20sunset%2C%20prairie%20grain%20elevator%20visible%20on%20horizon%2C%20distinctly%20Canadian%20harvest%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20harvest%20wheat%20gold%20combine%20machine%20and%20dramatic%20prairie%20harvest%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-prairies-autumn-v101&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Saskatchewan%20prairie%20in%20deep%20winter%2C%20flat%20snow-covered%20farmland%20with%20single%20grain%20elevator%20visible%20on%20horizon%20under%20massive%20pale%20grey%20overcast%20sky%2C%20absolutely%20flat%20endless%20white%20prairie%20winter%2C%20distinctly%20Canadian%20prairie%20winter%20bleakness%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20flat%20white%20snow%20grain%20elevator%20grey%20and%20vast%20pale%20grey%20prairie%20sky%20with%20zero%20warm%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-prairies-winter-v101&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Canadian%20prairies%20in%20spring%2C%20vast%20flat%20plains%20with%20slough%20wetlands%20full%20of%20migrating%20ducks%20and%20geese%2C%20first%20green%20wheat%20emerging%20in%20fields%2C%20big%20prairie%20sky%20with%20dramatic%20clouds%2C%20distinctly%20Canadian%20prairie%20spring%20bird%20migration%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20slough%20blue-grey%20spring%20green%20wheat%20and%20dramatic%20prairie%20spring%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-prairies-spring-v101&orientation=landscape",
  },
  "ca-north": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Yukon%20or%20Northwest%20Territories%20in%20summer%2C%20vast%20boreal%20forest%20and%20braided%20glacial%20river%20delta%20seen%20from%20high%20vantage%20under%2024-hour%20midnight%20sun%20light%2C%20Dempster%20Highway%20visible%20as%20thin%20line%20through%20wilderness%2C%20distinctly%20Canadian%20North%20summer%20with%20midnight%20sun%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20boreal%20deep%20green%20glacial%20river%20grey-blue%20and%20arctic%20midnight%20gold%20light%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-north-summer-v101&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Yukon%20in%20autumn%2C%20tundra%20hillside%20and%20boreal%20forest%20turning%20vivid%20gold%20and%20crimson%20red%2C%20Kluane%20Lake%20or%20Kluane%20mountain%20backdrop%2C%20first%20aurora%20beginning%20to%20appear%20in%20darkening%20September%20sky%2C%20distinctly%20Yukon%20autumn%20colour%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20tundra%20gold%20crimson%20red%20mountain%20white%20and%20pale%20aurora%20beginning%20on%20dark%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-north-autumn-v101&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Yukon%20or%20NWT%20in%20deep%20winter%2C%20vivid%20aurora%20borealis%20green%20and%20magenta%20dancing%20above%20dog%20sled%20team%20on%20snow-covered%20frozen%20river%2C%2040%20below%20cold%20and%20absolute%20darkness%20except%20aurora%2C%20distinctly%20Canadian%20North%20winter%20with%20northern%20lights%20and%20dog%20sled%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20aurora%20green%20and%20magenta%20dog%20sled%20silhouette%20dark%20and%20frozen%20river%20ice%20white%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-north-winter-v101&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Yukon%20or%20Canadian%20North%20in%20spring%20breakup%2C%20massive%20Yukon%20River%20breakup%20with%20huge%20ice%20floes%20jamming%20and%20flooding%20river%20banks%2C%20boreal%20forest%20in%20first%20delicate%20spring%20green%2C%20pale%20northern%20spring%20light%2C%20distinctly%20Canadian%20North%20dramatic%20spring%20ice%20breakup%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20ice%20floe%20grey-white%20spring%20river%20blue-grey%20boreal%20first%20green%20and%20pale%20northern%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=ca-north-spring-v101&orientation=landscape",
  },
  // ── South Africa ─────────────────────────────────────────────────────────
  "za-wc": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Western%20Cape%20South%20Africa%20in%20summer%2C%20dry%20fynbos%20landscape%20with%20protea%20flowers%20and%20dramatic%20mountain%20backdrop%2C%20warm%20afternoon%20light%20near%20Cape%20Town%2C%20distinctly%20South%20African%20summer%20fynbos%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20warm%20gold%20burnt%20orange%20and%20fynbos%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-wc-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Western%20Cape%20wine%20country%20in%20autumn%2C%20vineyard%20rows%20with%20golden%20and%20copper%20leaves%2C%20historic%20Cape%20Dutch%20gable%20building%2C%20warm%20harvest%20light%20near%20Stellenbosch%2C%20distinctly%20South%20African%20wine%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnished%20gold%20deep%20plum%20and%20cream%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-wc-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Western%20Cape%20coast%20in%20winter%2C%20stormy%20Atlantic%20Ocean%20with%20dramatic%20waves%20crashing%20against%20rocky%20cliffs%20near%20Cape%20Point%2C%20grey%20overcast%20light%2C%20distinctly%20South%20African%20wild%20winter%20coast%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20slate%20grey%20deep%20teal%20and%20pale%20foam%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-wc-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Namaqualand%20Western%20Cape%20in%20spring%2C%20vast%20carpets%20of%20orange%20and%20white%20wildflowers%20with%20granite%20outcrops%2C%20soft%20morning%20light%2C%20distinctly%20South%20African%20floral%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20daisy%20orange%20fresh%20green%20and%20granite%20grey%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-wc-spring-v200&orientation=landscape",
  },
  "za-kzn": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20KwaZulu-Natal%20South%20Africa%20in%20summer%2C%20lush%20green%20rolling%20hills%20with%20sugarcane%20plantations%20and%20warm%20humid%20light%2C%20distinctly%20South%20African%20subtropical%20summer%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20emerald%20green%20warm%20gold%20and%20deep%20blue%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-kzn-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20KwaZulu-Natal%20Midlands%20in%20autumn%2C%20golden%20grass%20with%20acacia%20trees%20and%20misty%20valleys%2C%20warm%20afternoon%20light%20near%20Howick%2C%20distinctly%20South%20African%20midlands%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20honey%20gold%20acacia%20and%20misty%20grey%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-kzn-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Drakensberg%20South%20Africa%20in%20winter%2C%20dramatic%20mountain%20peaks%20with%20frost%20and%20light%20snow%20on%20high%20ridges%2C%20crisp%20clear%20morning%20light%2C%20distinctly%20South%20African%20alpine%20winter%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20grey%20mountain%20blue%20and%20pale%20gold%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-kzn-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20KwaZulu-Natal%20coast%20in%20spring%2C%20lush%20green%20tropical%20vegetation%20with%20warm%20Indian%20Ocean%20and%20flowering%20coastal%20trees%2C%20soft%20morning%20light%20near%20Durban%2C%20distinctly%20South%20African%20coastal%20spring%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20warm%20gold%20and%20deep%20teal%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-kzn-spring-v200&orientation=landscape",
  },
  "za-gp": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Gauteng%20Highveld%20South%20Africa%20in%20summer%2C%20dramatic%20afternoon%20thunderstorm%20building%20over%20open%20grassland%20near%20Johannesburg%2C%20lightning%20visible%20in%20dark%20cloud%20bank%20above%20flat%20golden%20veld%2C%20distinctive%20Highveld%20summer%20storm%20atmosphere%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20stormy%20purple-grey%20sky%20brilliant%20lightning%20golden%20grass%20and%20electric%20atmosphere%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-gp-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Gauteng%20Highveld%20South%20Africa%20in%20autumn%2C%20golden%20dry%20grass%20veld%20with%20flat-topped%20acacia%20trees%20and%20vast%20open%20sky%2C%20warm%20amber%20afternoon%20light%20near%20Magaliesberg%20hills%2C%20distinctly%20South%20African%20highveld%20autumn%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20honey%20gold%20dry%20grass%20acacia%20green%20and%20pale%20blue%20veld%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-gp-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Gauteng%20Highveld%20South%20Africa%20in%20winter%2C%20crisp%20clear%20dry%20winter%20morning%20with%20frost%20on%20dry%20grass%20and%20pale%20blue%20cloudless%20sky%2C%20red%20soil%20veld%20with%20leafless%20acacia%20trees%20casting%20long%20shadows%2C%20distinctly%20South%20African%20dry%20winter%20with%20no%20clouds%20and%20absolutely%20no%20rain%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20pale%20frosty%20gold%20dry%20grass%20crystal%20blue%20sky%20and%20red-brown%20earth%20with%20absolutely%20no%20grey%20clouds%20or%20rain%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-gp-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Gauteng%20Highveld%20South%20Africa%20in%20spring%2C%20Jacaranda%20trees%20in%20full%20purple%20bloom%20lining%20Pretoria%20streets%20and%20suburbs%2C%20soft%20warm%20spring%20morning%20light%2C%20distinctly%20South%20African%20Pretoria%20spring%20which%20is%20world-famous%20for%20its%20jacaranda%20canopy%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20vivid%20jacaranda%20purple%20fresh%20spring%20green%20and%20warm%20golden%20light%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-gp-spring-v200&orientation=landscape",
  },
  "za-ec": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Eastern%20Cape%20Wild%20Coast%20South%20Africa%20in%20summer%2C%20dramatic%20green%20rolling%20coastal%20hills%20plunging%20to%20rocky%20ocean%20cliffs%2C%20lush%20subtropical%20vegetation%20with%20wild%20banana%20trees%20and%20aloe%2C%20warm%20humid%20summer%20light%20near%20Coffee%20Bay%20or%20Hole%20in%20the%20Wall%2C%20distinctly%20South%20African%20Wild%20Coast%20summer%20with%20emerald%20green%20hills%20and%20dark%20blue%20Indian%20Ocean%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20vivid%20emerald%20green%20deep%20ocean%20blue%20and%20warm%20humid%20gold%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-ec-summer-v200&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Eastern%20Cape%20Karoo%20in%20autumn%2C%20vast%20semi-arid%20plains%20with%20rocky%20koppies%20and%20sparse%20Karoo%20scrub%2C%20warm%20late%20afternoon%20golden%20light%20near%20Graaff-Reinet%20or%20Nieu-Bethesda%2C%20distinctly%20South%20African%20Karoo%20autumn%20with%20wide%20open%20sky%20and%20ancient%20geology%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20warm%20rust%20ochre%20pale%20grey%20Karoo%20scrub%20and%20vast%20blue-grey%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-ec-autumn-v200&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Eastern%20Cape%20coast%20in%20winter%2C%20stormy%20Indian%20Ocean%20waves%20at%20Wild%20Coast%20with%20dramatic%20grey%20overcast%20sky%2C%20rugged%20cliffs%20and%20sea%20mist%20near%20Port%20Elizabeth%20or%20East%20London%2C%20distinctly%20South%20African%20Eastern%20Cape%20winter%20with%20rain%20and%20ocean%20swell%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20storm%20grey%20deep%20charcoal%20ocean%20sea%20spray%20white%20and%20dark%20cliff%20rock%20with%20absolutely%20no%20warm%20amber%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-ec-winter-v200&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Eastern%20Cape%20Addo%20Elephant%20country%20in%20spring%2C%20lush%20green%20spring%20bush%20with%20flowering%20aloe%20trees%20and%20open%20savanna%2C%20soft%20morning%20light%20near%20Addo%20Elephant%20National%20Park%20or%20Grahamstown%2C%20distinctly%20South%20African%20Eastern%20Cape%20spring%20with%20fresh%20green%20growth%20after%20winter%20rains%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20spring%20green%20flowering%20orange%20aloe%20and%20warm%20morning%20gold%2C%20no%20text%20no%20logos&width=900&height=380&seq=za-ec-spring-v200&orientation=landscape",
  },
  // ── United States South (Deep South / Bayou) ───────────────────────────
  "us-south": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Caddo%20Lake%20Texas%20Louisiana%20border%20in%20summer%2C%20ancient%20cypress%20trees%20with%20heavy%20spanish%20moss%20draping%20over%20still%20dark%20tea-colored%20water%2C%20cypress%20knees%20rising%20from%20black%20water%20and%20great%20blue%20heron%20perched%20on%20submerged%20log%2C%20humid%20hazy%20midday%20light%20with%20pale%20grey%20sky%20and%20no%20warm%20golden%20tones%2C%20distinctly%20Deep%20South%20inland%20cypress%20swamp%20with%20absolutely%20no%20coastal%20or%20ocean%20elements%20visible%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20deep%20cypress%20green%20dark%20tea-water%20brown%20and%20pale%20humid%20grey%20sky%20with%20absolutely%20no%20amber%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=us-south-summer-v102&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Mississippi%20Delta%20in%20autumn%2C%20ancient%20cypress%20trees%20turning%20rust%20orange%20and%20copper%20reflected%20in%20dark%20still%20water%20with%20migratory%20white%20pelicans%20and%20egrets%20perched%20on%20submerged%20branches%2C%20warm%20late%20afternoon%20light%20breaking%20through%20distant%20cypress%20canopy%2C%20distinctly%20Deep%20South%20autumn%20swamp%20with%20no%20coastal%20elements%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20rust%20orange%20copper%20gold%20dark%20water%20brown%20and%20deep%20cypress%20green%2C%20no%20text%20no%20logos&width=900&height=380&seq=us-south-autumn-v102&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Atchafalaya%20Basin%20Louisiana%20in%20winter%2C%20bare%20cypress%20trees%20with%20spanish%20moss%20hanging%20like%20grey%20curtains%20against%20low%20overcast%20sky%2C%20mist%20rising%20from%20dark%20still%20water%20and%20leafless%20branches%20reflected%20in%20black%20water%2C%20cool%20diffused%20grey%20light%20with%20absolutely%20no%20warm%20amber%20or%20orange%20tones%2C%20distinctly%20Deep%20South%20winter%20swamp%20silence%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20slate%20grey%20bare%20cypress%20trunk%20brown%20and%20pale%20mist%20white%20with%20absolutely%20no%20warm%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=us-south-winter-v102&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Natchez%20Trace%20Parkway%20Mississippi%20in%20spring%2C%20historic%20live%20oak%20alley%20with%20massive%20arching%20branches%20and%20new%20green%20leaves%20forming%2C%20vibrant%20pink%20and%20white%20azaleas%20in%20full%20bloom%20under%20oak%20canopy%2C%20soft%20golden%20morning%20light%20filtering%20through%20spanish%20moss%2C%20distinctly%20Deep%20South%20spring%20plantation%20country%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20azalea%20pink%20fresh%20oak%20green%20and%20warm%20morning%20honey%20gold%2C%20no%20text%20no%20logos&width=900&height=380&seq=us-south-spring-v102&orientation=landscape",
  },
  // ── United States Southeast (Coastal Lowcountry) ───────────────────────
  "us-southeast": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Georgia%20coastal%20salt%20marsh%20in%20summer%2C%20vast%20golden%20spartina%20grass%20stretching%20to%20tidal%20creek%20winding%20toward%20distant%20barrier%20island%20under%20hazy%20pale%20sky%2C%20live%20oak%20canopy%20on%20shoreline%20edge%20with%20spanish%20moss%2C%20warm%20humid%20Atlantic%20coastal%20midday%20light%20with%20no%20warm%20golden%20tones%2C%20distinctly%20Southeastern%20coastal%20lowcountry%20with%20absolutely%20no%20swamp%20cypress%20or%20bayou%20elements%20visible%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20marsh%20gold%20deep%20tidal%20creek%20blue-green%20and%20pale%20humid%20sky%20with%20absolutely%20no%20amber%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=us-southeast-summer-v102&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20South%20Carolina%20lowcountry%20in%20autumn%2C%20golden%20marsh%20grass%20and%20live%20oak%20trees%20with%20spanish%20moss%20along%20tidal%20creek%20near%20Charleston%2C%20warm%20late%20afternoon%20light%20reflecting%20on%20calm%20brackish%20water%2C%20distant%20salt%20marsh%20meeting%20Atlantic%20horizon%2C%20distinctly%20coastal%20Southeast%20autumn%20with%20no%20inland%20forest%20elements%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnished%20marsh%20gold%20coastal%20oak%20green%20and%20warm%20tidal%20amber%2C%20no%20text%20no%20logos&width=900&height=380&seq=us-southeast-autumn-v102&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Georgia%20salt%20marsh%20in%20winter%2C%20grey%20overcast%20sky%20with%20dormant%20brown%20spartina%20grass%20and%20exposed%20tidal%20mudflats%2C%20bare%20live%20oak%20branches%20with%20spanish%20moss%20against%20cold%20pale%20sky%2C%20cool%20muted%20winter%20light%20with%20absolutely%20no%20warm%20amber%20or%20orange%20tones%2C%20distinctly%20coastal%20Southeast%20winter%20marsh%20with%20no%20inland%20elements%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20slate%20grey%20dormant%20marsh%20brown%20and%20pale%20winter%20sky%20with%20absolutely%20no%20warm%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=us-southeast-winter-v102&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20North%20Carolina%20Outer%20Banks%20in%20spring%2C%20green%20dune%20grass%20and%20wildflowers%20blooming%20on%20sandy%20dunes%20with%20Atlantic%20Ocean%20surf%20and%20clear%20blue%20sky%2C%20fresh%20morning%20light%20with%20seabirds%20flying%20over%20coastal%20wetland%20ponds%2C%20distinctly%20coastal%20Southeast%20spring%20barrier%20island%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20dune%20grass%20green%20wildflower%20yellow%20and%20deep%20ocean%20teal%20with%20clear%20blue%20sky%2C%20no%20text%20no%20logos&width=900&height=380&seq=us-southeast-spring-v102&orientation=landscape",
  },
  // ── United States Northeast ─────────────────────────────────────────────────
  "us-northeast": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20coastal%20Maine%20in%20summer%20rocky%20granite%20headland%20with%20classic%20red%20and%20white%20lighthouse%20overlooking%20deep%20blue%20Atlantic%20Ocean%20wild%20rosa%20rugosa%20roses%20blooming%20warm%20afternoon%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20lighthouse%20red%20deep%20ocean%20blue%20and%20granite%20grey%20no%20text%20no%20logos&width=900&height=380&seq=us-northeast-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Vermont%20countryside%20in%20peak%20autumn%20foliage%20blazing%20red%20orange%20and%20gold%20sugar%20maple%20trees%20covering%20rolling%20hillsides%20with%20white%20clapboard%20church%20spire%20and%20covered%20bridge%20quintessential%20New%20England%20fall%20scene%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20blazing%20maple%20red%20brilliant%20orange%20and%20gold%20no%20text%20no%20logos&width=900&height=380&seq=us-northeast-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20England%20in%20winter%20snow-blanketed%20historic%20village%20with%20colonial%20homes%20and%20church%20spire%20bare%20elms%20and%20maples%20lining%20main%20street%20grey%20overcast%20sky%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20deep%20snow%20white%20pale%20grey%20sky%20and%20colonial%20red-brown%20brick%20no%20text%20no%20logos&width=900&height=380&seq=us-northeast-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20England%20in%20spring%20flowering%20cherry%20blossom%20and%20magnolia%20trees%20lining%20historic%20Boston%20streets%20soft%20pale%20morning%20light%20freshly%20green%20lawns%20and%20brick%20sidewalks%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20blossom%20white%20and%20pink%20fresh%20green%20and%20historic%20red-brown%20brick%20no%20text%20no%20logos&width=900&height=380&seq=us-northeast-spring-v101&orientation=landscape",
  },
  "us-florida": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Florida%20Everglades%20in%20summer%20wet%20season%20vast%20sawgrass%20prairie%20flooded%20with%20shallow%20water%20reflecting%20dramatic%20thunderstorm%20clouds%20lone%20cypress%20dome%20island%20roseate%20spoonbill%20wading%20in%20foreground%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20sawgrass%20olive%20green%20dark%20storm%20cloud%20grey%20and%20shallow%20water%20silver%20no%20text%20no%20logos&width=900&height=380&seq=us-florida-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Florida%20Keys%20in%20autumn%20turquoise%20clear%20shallow%20water%20and%20sand%20flats%20visible%20through%20mangroves%20pelicans%20and%20herons%20on%20exposed%20coral%20rock%20warm%20October%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20vivid%20turquoise%20clear%20green%20and%20mangrove%20dark%20green%20with%20warm%20sandy%20gold%20no%20text%20no%20logos&width=900&height=380&seq=us-florida-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Florida%20in%20winter%20perfect%20blue%20sky%20and%20warm%20sunshine%20on%20citrus%20orange%20grove%20with%20laden%20orange%20trees%20absolutely%20no%20cold%20weather%20snow%20or%20frost%20distinctly%20Florida%20mild%20winter%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20citrus%20orange%20fresh%20green%20grove%20and%20brilliant%20blue%20sky%20no%20text%20no%20logos&width=900&height=380&seq=us-florida-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Florida%20panhandle%20in%20spring%20sugar-white%20sand%20beach%20with%20crystal%20emerald%20Gulf%20of%20Mexico%20water%20sea%20oats%20on%20dunes%20fresh%20morning%20light%20near%20Destin%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20sugar%20white%20sand%20emerald%20green%20gulf%20water%20and%20pale%20blue%20sky%20no%20text%20no%20logos&width=900&height=380&seq=us-florida-spring-v101&orientation=landscape",
  },
  "us-midwest": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Illinois%20or%20Iowa%20in%20peak%20summer%20vast%20green%20corn%20fields%20stretching%20to%20horizon%20under%20dramatic%20cumulus%20clouds%20building%20for%20afternoon%20thunderstorm%20red%20grain%20barn%20visible%20on%20far%20horizon%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20vibrant%20corn%20green%20deep%20sky%20blue%20and%20barn%20red%20no%20text%20no%20logos&width=900&height=380&seq=us-midwest-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Wisconsin%20or%20Michigan%20in%20autumn%20golden%20oak%20and%20maple%20trees%20lining%20a%20gravel%20country%20road%20with%20cornfields%20harvested%20and%20bare%20warm%20amber%20afternoon%20light%20with%20big%20midwest%20sky%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20golden%20oak%20amber%20harvested%20corn%20gold%20and%20wide%20pale%20blue%20sky%20no%20text%20no%20logos&width=900&height=380&seq=us-midwest-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Midwest%20plains%20in%20winter%20perfectly%20flat%20snow-covered%20farmland%20extending%20to%20ruler-straight%20horizon%20under%20solid%20grey%20overcast%20sky%20wind-sculpted%20snow%20drifts%20against%20fence%20line%20grain%20silo%20visible%20in%20distance%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20flat%20white%20snow%20pale%20grey%20sky%20no%20text%20no%20logos&width=900&height=380&seq=us-midwest-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Midwest%20in%20spring%20freshly%20tilled%20dark%20rich%20soil%20in%20plowed%20fields%20alongside%20green%20winter%20wheat%20emerging%20red%20tractor%20working%20in%20background%20soft%20overcast%20spring%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20dark%20chocolate%20soil%20fresh%20wheat%20green%20and%20pale%20spring%20sky%20no%20text%20no%20logos&width=900&height=380&seq=us-midwest-spring-v101&orientation=landscape",
  },
  "us-texas": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Texas%20in%20summer%20vast%20flat%20West%20Texas%20landscape%20with%20pumpjack%20oil%20wells%20and%20tumbleweeds%20under%20brutal%20bleached%20white%20sky%20heat%20shimmer%20on%20cracked%20caliche%20road%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20bleached%20pale%20ochre%20cracked%20earth%20and%20washed%20out%20summer%20sky%20no%20text%20no%20logos&width=900&height=380&seq=us-texas-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Texas%20Hill%20Country%20in%20autumn%20golden%20pecan%20and%20sycamore%20trees%20along%20the%20Pedernales%20River%20with%20limestone%20bluffs%20warm%20October%20light%20on%20the%20cedar%20hills%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20pecan%20gold%20cedar%20green%20and%20pale%20limestone%20rock%20no%20text%20no%20logos&width=900&height=380&seq=us-texas-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Texas%20Hill%20Country%20in%20winter%20misty%20morning%20with%20dormant%20golden%20grass%20and%20bare%20live%20oaks%20along%20creek%20soft%20grey%20winter%20light%20near%20Fredericksburg%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20pale%20straw%20grass%20dry%20creek%20limestone%20and%20cool%20grey%20sky%20no%20text%20no%20logos&width=900&height=380&seq=us-texas-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Texas%20Hill%20Country%20in%20peak%20bluebonnet%20season%20roadsides%20carpeted%20with%20vivid%20indigo-blue%20bluebonnet%20wildflowers%20mixed%20with%20Indian%20paintbrush%20red%20green%20hills%20rolling%20to%20horizon%20warm%20soft%20April%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20vivid%20bluebonnet%20indigo%20paintbrush%20scarlet%20and%20fresh%20spring%20green%20no%20text%20no%20logos&width=900&height=380&seq=us-texas-spring-v101&orientation=landscape",
  },
  "us-mountain": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Colorado%20Rocky%20Mountain%20high%20country%20in%20summer%20vast%20alpine%20meadow%20of%20purple%20columbine%20and%20yellow%20mule-ear%20wildflowers%20stretching%20to%20dramatic%20rocky%20peak%20brilliant%20blue%20high-altitude%20sky%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20wildflower%20purple%20yellow%20and%20green%20with%20alpine%20white%20peak%20no%20text%20no%20logos&width=900&height=380&seq=us-mountain-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Colorado%20or%20Utah%20in%20peak%20golden%20aspen%20season%20entire%20mountainside%20covered%20in%20pure%20gold%20aspen%20trees%20contrasting%20with%20dark%20evergreen%20spruce%20crisp%20clear%20autumn%20morning%20light%20near%20Telluride%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20brilliant%20gold%20aspen%20deep%20evergreen%20green%20and%20mountain%20granite%20blue%20no%20text%20no%20logos&width=900&height=380&seq=us-mountain-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Colorado%20or%20Utah%20mountains%20in%20winter%20fresh%20deep%20powder%20snow%20on%20dramatic%20rocky%20peaks%20with%20clear%20blue%20bluebird%20sky%20ski%20slopes%20and%20pine%20trees%20loaded%20with%20snow%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20deep%20powder%20white%20crisp%20cobalt%20sky%20and%20dark%20pine%20green%20no%20text%20no%20logos&width=900&height=380&seq=us-mountain-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Rocky%20Mountain%20foothills%20in%20spring%20rushing%20snowmelt%20creek%20through%20canyon%20with%20cottonwood%20trees%20in%20fresh%20lime%20green%20leaf%20wildflowers%20emerging%20on%20canyon%20walls%20warm%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20snowmelt%20creek%20turquoise%20fresh%20cottonwood%20green%20and%20sandstone%20canyon%20warm%20no%20text%20no%20logos&width=900&height=380&seq=us-mountain-spring-v101&orientation=landscape",
  },
  "us-southwest": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20Mexico%20or%20Arizona%20in%20monsoon%20summer%20towering%20saguaro%20cacti%20silhouetted%20against%20dramatic%20dark%20purple%20monsoon%20storm%20lightning%20bolt%20visible%20in%20clouds%20intensely%20dramatic%20desert%20summer%20monsoon%20atmosphere%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20saguaro%20silhouette%20black%20monsoon%20purple-grey%20and%20desert%20ochre%20no%20text%20no%20logos&width=900&height=380&seq=us-southwest-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20Mexico%20in%20autumn%20golden%20cottonwood%20trees%20lining%20Rio%20Grande%20river%20canyon%20against%20dramatic%20volcanic%20mesa%20backdrop%20perfect%20October%20light%20near%20Albuquerque%20or%20Taos%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20cottonwood%20gold%20volcanic%20mesa%20dark%20brown%20and%20deep%20blue%20desert%20sky%20no%20text%20no%20logos&width=900&height=380&seq=us-southwest-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20New%20Mexico%20or%20Arizona%20desert%20in%20winter%20rare%20light%20dusting%20of%20snow%20on%20red%20rock%20formations%20with%20saguaro%20cacti%20against%20vivid%20cobalt%20blue%20winter%20sky%20crisp%20cold%20clear%20desert%20winter%20morning%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20dusted%20snow%20white%20red%20sandstone%20cobalt%20sky%20and%20cactus%20green%20no%20text%20no%20logos&width=900&height=380&seq=us-southwest-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Sonoran%20Desert%20in%20spring%20dense%20carpet%20of%20Mexican%20gold%20poppy%20and%20lupine%20wildflowers%20covering%20desert%20floor%20between%20saguaro%20and%20ocotillo%20cacti%20warm%20March%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20poppy%20vivid%20gold%20lupine%20purple%20saguaro%20green%20and%20warm%20desert%20sand%20no%20text%20no%20logos&width=900&height=380&seq=us-southwest-spring-v101&orientation=landscape",
  },
  "us-california": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20California%20Central%20Valley%20in%20summer%20vast%20flat%20agricultural%20land%20with%20rows%20of%20almond%20or%20tomato%20crops%20in%20peak%20season%20distant%20Sierra%20Nevada%20mountains%20intense%20summer%20heat%20haze%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20crop%20row%20green%20golden%20hill%20and%20mountain%20blue%20distant%20haze%20no%20text%20no%20logos&width=900&height=380&seq=us-california-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Napa%20Valley%20California%20in%20harvest%20autumn%20lush%20red%20and%20gold%20grapevine%20rows%20stretching%20up%20valley%20hillside%20with%20wine%20caves%20and%20stone%20winery%20building%20perfect%20harvest%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20burgundy%20and%20gold%20vine%20rows%20green%20oak%20hillside%20and%20warm%20honey%20harvest%20light%20no%20text%20no%20logos&width=900&height=380&seq=us-california-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Northern%20California%20coast%20in%20winter%20dramatic%20stormy%20Pacific%20Ocean%20swells%20crashing%20against%20dark%20sea%20cliffs%20at%20Point%20Reyes%20or%20Big%20Sur%20grey%20moody%20skies%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20storm%20grey%20deep%20Pacific%20teal%20sea%20foam%20white%20and%20dark%20cliff%20green%20with%20no%20warm%20tones%20no%20text%20no%20logos&width=900&height=380&seq=us-california-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20California%20hills%20in%20spring%20super%20bloom%20rolling%20grass%20hills%20turned%20completely%20orange%20with%20California%20golden%20poppy%20wildflowers%20and%20purple%20lupine%20perfect%20Antelope%20Valley%20spring%20bloom%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20poppy%20vivid%20orange%20lupine%20purple%20and%20fresh%20green%20grass%20hills%20no%20text%20no%20logos&width=900&height=380&seq=us-california-spring-v101&orientation=landscape",
  },
  "us-pacific-nw": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Pacific%20Northwest%20in%20summer%20pristine%20turquoise%20glacial%20lake%20with%20old-growth%20Douglas%20fir%20forest%20on%20mountain%20slopes%20and%20snow-capped%20Cascade%20volcano%20in%20background%20warm%20afternoon%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20glacier%20turquoise%20deep%20forest%20green%20and%20mountain%20white%20with%20warm%20amber%20no%20text%20no%20logos&width=900&height=380&seq=us-pacificnw-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Pacific%20Northwest%20Columbia%20River%20Gorge%20in%20autumn%20golden%20bigleaf%20maple%20and%20vine%20maple%20trees%20with%20vivid%20red%20and%20orange%20leaf%20color%20lining%20cliffs%20above%20dark%20Columbia%20River%20moody%20autumn%20light%20with%20mist%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20maple%20gold%20and%20red%20dark%20river%20blue-grey%20and%20basalt%20cliff%20dark%20no%20text%20no%20logos&width=900&height=380&seq=us-pacificnw-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Pacific%20Northwest%20Hoh%20Rainforest%20in%20winter%20covered%20in%20thick%20temperate%20rainforest%20moss%20heavy%20rain%20dripping%20from%20every%20branch%20and%20fern%20soft%20grey%20diffused%20light%20the%20greenest%20wettest%20winter%20forest%20in%20America%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20deep%20moss%20green%20grey%20mist%20and%20dark%20forest%20floor%20no%20text%20no%20logos&width=900&height=380&seq=us-pacificnw-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Pacific%20Northwest%20Skagit%20Valley%20in%20spring%20vast%20fields%20of%20red%20and%20yellow%20tulips%20in%20full%20bloom%20under%20grey-blue%20sky%20with%20Mount%20Baker%20snow-capped%20in%20distance%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20tulip%20vivid%20red%20and%20yellow%20fresh%20green%20field%20and%20mountain%20white%20no%20text%20no%20logos&width=900&height=380&seq=us-pacificnw-spring-v101&orientation=landscape",
  },
  "us-alaska": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Alaska%20in%20summer%20midnight%20sun%20panoramic%20Denali%20National%20Park%20tundra%20landscape%20with%20caribou%20in%20foreground%20and%20Denali%20peak%20gleaming%20under%2011pm%20golden%20arctic%20sun%20wildflowers%20carpeting%20tundra%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20tundra%20gold%20wildflower%20purple%20Denali%20white%20and%20arctic%20amber%20midnight%20light%20no%20text%20no%20logos&width=900&height=380&seq=us-alaska-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Alaska%20in%20autumn%20tundra%20hillsides%20turning%20vivid%20crimson%20red%20with%20lowbush%20blueberry%20and%20dwarf%20birch%20Denali%20or%20Brooks%20Range%20peaks%20with%20first%20dusting%20of%20snow%20above%20timberline%20crisp%20September%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20tundra%20crimson%20red%20with%20mountain%20white%20above%20and%20clear%20arctic%20sky%20no%20text%20no%20logos&width=900&height=380&seq=us-alaska-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Alaska%20in%20deep%20winter%20vivid%20green%20and%20purple%20aurora%20borealis%20northern%20lights%20dancing%20over%20dark%20spruce%20forest%20and%20frozen%20lake%20at%20night%20distinctly%20Alaskan%20winter%20with%20aurora%20display%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20aurora%20green%20and%20purple%20dark%20spruce%20silhouette%20and%20frozen%20lake%20ice%20blue%20no%20text%20no%20logos&width=900&height=380&seq=us-alaska-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Alaska%20in%20spring%20breakup%20Kenai%20River%20or%20Matanuska%20Valley%20with%20ice%20breaking%20up%20on%20river%20and%20cottonwood%20trees%20in%20first%20delicate%20green%20leaf%20snow%20retreating%20up%20mountain%20flanks%20soft%20spring%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20river%20ice%20blue-grey%20fresh%20cottonwood%20green%20and%20snow%20white%20retreating%20upslope%20no%20text%20no%20logos&width=900&height=380&seq=us-alaska-spring-v101&orientation=landscape",
  },
  // ── Europe ─────────────────────────────────────────────────────────────────
  "eu-med": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Greek%20islands%20or%20Southern%20Spain%20in%20peak%20summer%20brilliant%20cobalt%20blue%20Mediterranean%20Sea%20with%20rocky%20limestone%20cliffs%20and%20olive%20groves%20baking%20in%20intense%20summer%20heat%20distinctly%20Mediterranean%20summer%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20cobalt%20Mediterranean%20blue%20limestone%20cream%20dry%20olive%20grey-green%20and%20bleached%20summer%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-med-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Tuscany%20Italy%20or%20Catalonia%20Spain%20in%20autumn%20golden%20olive%20harvest%20under%20ancient%20gnarled%20olive%20trees%20terracotta%20hillside%20farmhouse%20in%20background%20warm%20October%20afternoon%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20olive%20silver-green%20and%20autumn%20gold%20terracotta%20and%20warm%20amber%20light%20no%20text%20no%20logos&width=900&height=380&seq=eu-med-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Mediterranean%20coast%20in%20winter%20dramatic%20dark%20grey-blue%20sea%20with%20white%20caps%20against%20rocky%20Catalan%20or%20Ligurian%20coast%20olive%20trees%20and%20pine%20bent%20by%20winter%20wind%20cool%20grey%20winter%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20storm%20grey%20dark%20winter%20sea%20white%20caps%20and%20dark%20olive%20pine%20no%20text%20no%20logos&width=900&height=380&seq=eu-med-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Andalusia%20Spain%20or%20Greek%20countryside%20in%20spring%20rolling%20hills%20covered%20with%20wildflowers%20including%20red%20poppies%20and%20blue%20cornflowers%20between%20ancient%20olive%20groves%20soft%20warm%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20poppy%20red%20cornflower%20blue%20fresh%20green%20hillside%20and%20warm%20morning%20light%20no%20text%20no%20logos&width=900&height=380&seq=eu-med-spring-v101&orientation=landscape",
  },
  "eu-atlantic": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Atlantic%20coast%20of%20France%20or%20Portugal%20in%20summer%20wild%20Landes%20pine%20forest%20or%20cork%20oak%20Alentejo%20landscape%20with%20rolling%20dunes%20meeting%20Atlantic%20Ocean%20warm%20afternoon%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20pine%20forest%20green%20Atlantic%20ocean%20deep%20blue%20dune%20gold%20and%20summer%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-atlantic-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Basque%20Country%20or%20Portuguese%20countryside%20in%20autumn%20green%20valleys%20with%20chestnut%20forests%20turning%20gold%20farmhouses%20and%20vineyards%20soft%20Atlantic%20mist%20in%20valley%20below%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20chestnut%20gold%20autumn%20mist%20pale%20green%20valley%20and%20warm%20amber%20no%20text%20no%20logos&width=900&height=380&seq=eu-atlantic-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Brittany%20France%20or%20Galicia%20Spain%20Atlantic%20coast%20in%20winter%20dramatic%20Atlantic%20storm%20waves%20crashing%20against%20granite%20headland%20wind-bent%20gorse%20bushes%20and%20grey%20stormy%20sky%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20storm%20grey%20Atlantic%20dark%20teal%20sea%20foam%20white%20and%20granite%20grey%20no%20text%20no%20logos&width=900&height=380&seq=eu-atlantic-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Portuguese%20Alentejo%20or%20French%20Dordogne%20in%20spring%20fields%20of%20yellow%20rape%20and%20red%20poppies%20with%20medieval%20hilltop%20village%20soft%20Atlantic%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20poppy%20red%20rape%20yellow%20fresh%20green%20field%20and%20pale%20Atlantic%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-atlantic-spring-v101&orientation=landscape",
  },
  "eu-continental": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Germany%20Bavaria%20or%20Czech%20countryside%20in%20summer%20lush%20rolling%20green%20farmland%20with%20flowering%20wildflower%20meadows%20and%20dark%20pine%20forest%20edge%20distant%20church%20steeple%20in%20village%20warm%20afternoon%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20meadow%20green%20wildflower%20yellow%20and%20dark%20forest%20with%20warm%20summer%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-continental-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Rhine%20Valley%20Germany%20or%20Bohemian%20Forest%20in%20autumn%20gold%20and%20copper%20beech%20forest%20covering%20hillsides%20above%20terraced%20vineyards%20turning%20red%20medieval%20castle%20ruin%20visible%20on%20ridge%20warm%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20beech%20copper%20gold%20vineyard%20red%20and%20sandstone%20castle%20warm%20no%20text%20no%20logos&width=900&height=380&seq=eu-continental-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Central%20European%20winter%20snow-covered%20fields%20and%20bare%20deciduous%20forest%20with%20classic%20German%20or%20Polish%20farmstead%20flat%20grey%20overcast%20sky%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20snow%20white%20bare%20tree%20grey%20farmstead%20dark%20and%20pale%20grey%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-continental-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Germany%20or%20Poland%20in%20spring%20cherry%20blossom%20avenue%20along%20country%20road%20or%20Havel%20riverside%20soft%20morning%20light%20with%20fields%20just%20turning%20green%20and%20church%20spire%20in%20background%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20cherry%20blossom%20white%20and%20pink%20fresh%20spring%20green%20and%20pale%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-continental-spring-v101&orientation=landscape",
  },
  "eu-alpine": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Swiss%20or%20Austrian%20Alps%20in%20summer%20iconic%20alpine%20meadow%20with%20wildflowers%20and%20traditional%20wooden%20chalets%20with%20flower%20boxes%20dramatic%20snow-capped%20peaks%20behind%20cowbells%20in%20pasture%20quintessential%20alpine%20summer%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20alpine%20meadow%20green%20wildflower%20and%20chalet%20wood%20brown%20with%20mountain%20white%20no%20text%20no%20logos&width=900&height=380&seq=eu-alpine-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Swiss%20or%20French%20Alps%20in%20autumn%20golden%20larch%20trees%20on%20mountain%20slopes%20reflecting%20in%20pristine%20alpine%20lake%20first%20autumn%20snow%20on%20peaks%20above%20timberline%20crisp%20clear%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20larch%20gold%20mountain%20white%20lake%20blue%20reflection%20and%20dark%20evergreen%20no%20text%20no%20logos&width=900&height=380&seq=eu-alpine-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Swiss%20Alps%20in%20deep%20winter%20pristine%20deep%20powder%20snow%20on%20dramatic%20high%20peaks%20above%20snow-covered%20spruce%20forest%20brilliant%20blue%20sky%20and%20blinding%20white%20distinctly%20alpine%20powder%20winter%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20deep%20powder%20white%20cobalt%20alpine%20sky%20dark%20spruce%20and%20mountain%20granite%20no%20text%20no%20logos&width=900&height=380&seq=eu-alpine-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Swiss%20or%20Austrian%20Alps%20in%20spring%20mountain%20meadow%20with%20first%20crocus%20and%20gentian%20wildflowers%20emerging%20from%20melting%20snow%20waterfalls%20cascading%20down%20cliff%20face%20from%20snowmelt%20soft%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20gentian%20blue%20crocus%20purple%20fresh%20meadow%20green%20and%20snowmelt%20cascade%20white%20no%20text%20no%20logos&width=900&height=380&seq=eu-alpine-spring-v101&orientation=landscape",
  },
  "eu-baltic": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Estonian%20or%20Latvian%20Baltic%20coast%20in%20summer%20white%20sand%20and%20ancient%20amber-coloured%20dune%20coast%20with%20tall%20Baltic%20pine%20forest%20and%20calm%20grey-green%20Baltic%20Sea%20clear%20northern%20summer%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20dune%20white%20amber%20pine%20green%20and%20pale%20Baltic%20sea%20grey-green%20no%20text%20no%20logos&width=900&height=380&seq=eu-baltic-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Lithuanian%20or%20Latvian%20countryside%20in%20autumn%20golden%20birch%20and%20oak%20forests%20with%20classic%20timber%20farmstead%20misty%20morning%20light%20over%20rolling%20fields%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20birch%20gold%20oak%20copper%20misty%20grey%20and%20timber%20farmstead%20brown%20no%20text%20no%20logos&width=900&height=380&seq=eu-baltic-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Baltic%20states%20in%20winter%20frozen%20Baltic%20Sea%20coastline%20with%20ice%20formations%20and%20snow-covered%20pine%20forest%20pale%20grey%20overcast%20winter%20sky%20long%20dark%20Baltic%20winter%20atmosphere%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20ice%20blue-grey%20frozen%20sea%20snow%20white%20and%20dark%20pine%20no%20text%20no%20logos&width=900&height=380&seq=eu-baltic-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Estonia%20or%20Latvia%20in%20spring%20birch%20forest%20in%20first%20delicate%20green%20leaf%20with%20wood%20anemone%20carpet%20on%20forest%20floor%20soft%20northern%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20birch%20white%20trunk%20first-leaf%20green%20anemone%20white%20and%20pale%20northern%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-baltic-spring-v101&orientation=landscape",
  },
  "eu-benelux": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Netherlands%20or%20Belgium%20in%20summer%20vast%20flat%20polder%20landscape%20with%20canal%20and%20windmill%20fields%20of%20sunflowers%20and%20green%20pasture%20with%20grazing%20Friesian%20cows%20overcast%20northern%20European%20summer%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20sunflower%20yellow%20polder%20green%20canal%20grey%20and%20pale%20overcast%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-benelux-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Dutch%20or%20Belgian%20countryside%20in%20autumn%20golden%20canal%20tree%20avenue%20lining%20a%20Flemish%20canal%20with%20fallen%20leaves%20reflected%20in%20still%20brown%20water%20historic%20red%20brick%20lock-keeper%20cottage%20soft%20autumn%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20canal%20tree%20gold%20red-brown%20brick%20fallen%20leaves%20and%20calm%20water%20reflection%20no%20text%20no%20logos&width=900&height=380&seq=eu-benelux-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Netherlands%20in%20winter%20frozen%20canal%20with%20cyclists%20on%20ice%20in%20traditional%20Dutch%20winter%20scene%20bare%20willow%20trees%20on%20bank%20and%20historic%20gabled%20canal%20houses%20pale%20grey%20overcast%20winter%20sky%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20ice%20grey%20frozen%20canal%20grey%20gable%20brick%20and%20pale%20winter%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-benelux-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Keukenhof%20Netherlands%20in%20full%20spring%20bloom%20vast%20tulip%20fields%20with%20red%20yellow%20and%20pink%20tulips%20and%20a%20traditional%20windmill%20soft%20spring%20morning%20light%20distinctly%20Dutch%20Keukenhof%20spring%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20tulip%20vivid%20red%20yellow%20and%20pink%20fresh%20green%20field%20and%20windmill%20wood%20no%20text%20no%20logos&width=900&height=380&seq=eu-benelux-spring-v101&orientation=landscape",
  },
  "eu-eastern": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Poland%20Tatras%20or%20Czech%20Bohemian%20countryside%20in%20summer%20lush%20green%20rolling%20hills%20with%20wildflower%20meadows%20and%20traditional%20wooden%20farmsteads%20dramatic%20summer%20cumulus%20clouds%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20meadow%20green%20wildflower%20yellow%20farmstead%20wood%20and%20summer%20cumulus%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-eastern-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Krakow%20Poland%20or%20Czech%20Cesky%20Krumlov%20in%20autumn%20historic%20medieval%20market%20square%20with%20baroque%20architecture%20surrounded%20by%20gold%20and%20copper%20linden%20trees%20morning%20mist%20in%20October%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20linden%20tree%20gold%20copper%20baroque%20sandstone%20facade%20and%20autumn%20mist%20no%20text%20no%20logos&width=900&height=380&seq=eu-eastern-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Central%20or%20Eastern%20Europe%20in%20winter%20snow-covered%20medieval%20castle%20or%20fortress%20above%20snow-blanketed%20valley%20grey%20overcast%20continental%20winter%20sky%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20snow%20white%20castle%20stone%20grey%20dark%20forest%20and%20pale%20grey%20winter%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-eastern-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Hungary%20Puszta%20or%20Polish%20countryside%20in%20spring%20vast%20flat%20plains%20with%20flowering%20fruit%20orchards%20and%20stork%20nests%20on%20telegraph%20poles%20soft%20pale%20morning%20spring%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20blossom%20white%20fresh%20green%20field%20stork%20nest%20stick%20and%20pale%20spring%20sky%20no%20text%20no%20logos&width=900&height=380&seq=eu-eastern-spring-v101&orientation=landscape",
  },
  // ── Scandinavia ─────────────────────────────────────────────────────────────────
  "sc-norway": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Norwegian%20fjord%20in%20summer%20midnight%20sun%20glassy%20mirror-still%20fjord%20reflecting%20steep%20mountain%20walls%20and%20white%20village%20at%20waters%20edge%20sun%20still%20above%20horizon%20at%2011pm%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20fjord%20mirror%20reflection%20midnight%20gold%20mountain%20grey%20and%20village%20white%20no%20text%20no%20logos&width=900&height=380&seq=sc-norway-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Norwegian%20fjord%20in%20autumn%20birch%20and%20rowan%20trees%20turning%20vivid%20gold%20and%20orange%20on%20steep%20fjord%20valley%20walls%20above%20dark%20still%20fjord%20water%20dramatic%20overcast%20Norse%20autumn%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20birch%20vivid%20gold%20rowan%20orange%20dark%20fjord%20and%20mountain%20grey%20no%20text%20no%20logos&width=900&height=380&seq=sc-norway-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Tromso%20Norway%20in%20polar%20night%20winter%20vivid%20aurora%20borealis%20green%20and%20purple%20ribbons%20arching%20over%20snow-covered%20coastal%20town%20and%20fjord%20absolute%20darkness%20except%20aurora%20and%20town%20lights%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20aurora%20green%20and%20purple%20dark%20fjord%20black%20and%20town%20light%20warm%20no%20text%20no%20logos&width=900&height=380&seq=sc-norway-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Norwegian%20fjord%20in%20spring%20fruit%20orchards%20in%20full%20white%20and%20pink%20blossom%20on%20steep%20hillside%20above%20blue%20fjord%20water%20with%20last%20snow%20on%20mountain%20peaks%20high%20above%20soft%20spring%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20blossom%20white%20and%20pink%20fjord%20deep%20blue%20and%20mountain%20snow%20white%20no%20text%20no%20logos&width=900&height=380&seq=sc-norway-spring-v101&orientation=landscape",
  },
  "sc-sweden": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Swedish%20midsummer%20classic%20red%20Dalarna%20cottage%20with%20white%20trim%20beside%20calm%20lake%20surrounded%20by%20birch%20forest%20in%20full%20green%20leaf%20flower%20garland%20midsommarstang%20pole%20visible%20long%20golden%20midsummer%20evening%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20falun%20red%20cottage%20white%20birch%20green%20lake%20reflection%20and%20golden%20midsummer%20light%20no%20text%20no%20logos&width=900&height=380&seq=sc-sweden-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Swedish%20forest%20in%20autumn%20expansive%20boreal%20forest%20of%20birch%20turning%20vivid%20gold%20and%20aspen%20red%20reflected%20in%20absolutely%20still%20lake%20surface%20classic%20Scandinavian%20autumn%20stillness%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20birch%20vivid%20gold%20aspen%20red%20lake%20mirror%20reflection%20and%20pale%20Swedish%20autumn%20sky%20no%20text%20no%20logos&width=900&height=380&seq=sc-sweden-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Swedish%20Lapland%20in%20winter%20reindeer%20herd%20crossing%20frozen%20lake%20in%20deep%20snow%20dark%20spruce%20forest%20on%20horizon%20pale%20pink%20winter%20twilight%20sky%20which%20is%20the%20only%20daylight%20in%20polar%20winter%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20reindeer%20grey-brown%20snow%20white%20dark%20spruce%20and%20pale%20pink%20polar%20twilight%20no%20text%20no%20logos&width=900&height=380&seq=sc-sweden-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Sweden%20in%20spring%20birch%20forest%20in%20absolutely%20first%20delicate%20chartreuse-green%20leaf%20emerging%20with%20wildflowers%20on%20forest%20floor%20Swedish%20cottage%20visible%20in%20background%20soft%20pale%20Scandinavian%20spring%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20birch%20first-leaf%20chartreuse%20white%20birch%20trunks%20wildflower%20pale%20and%20soft%20northern%20sky%20no%20text%20no%20logos&width=900&height=380&seq=sc-sweden-spring-v101&orientation=landscape",
  },
  "sc-denmark": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Danish%20Jutland%20west%20coast%20in%20summer%20wild%20North%20Sea%20dunes%20with%20marram%20grass%20and%20wind-swept%20beach%20with%20rolling%20waves%20Danish%20summer%20cottage%20visible%20behind%20dune%20soft%20northern%20summer%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20dune%20sand%20marram%20grass%20North%20Sea%20grey-blue%20and%20soft%20summer%20sky%20no%20text%20no%20logos&width=900&height=380&seq=sc-denmark-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Danish%20beech%20forest%20in%20autumn%20vast%20copper%20beech%20forest%20turning%20brilliant%20rust%20and%20gold%20fallen%20leaves%20carpeting%20the%20forest%20floor%20in%20classic%20Danish%20beech%20wood%20soft%20autumn%20light%20filtering%20through%20canopy%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20beech%20brilliant%20copper%20rust%20fallen%20leaf%20gold%20and%20filtered%20autumn%20light%20no%20text%20no%20logos&width=900&height=380&seq=sc-denmark-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Denmark%20in%20winter%20grey%20and%20moody%20North%20Sea%20coastline%20with%20bare%20beach%20grasses%20and%20storm%20waves%20classic%20Danish%20hygge%20cottage%20with%20warm%20yellow%20light%20glowing%20from%20window%20against%20grey%20winter%20outside%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20storm%20grey%20North%20Sea%20beach%20pale%20and%20cottage%20warm%20yellow%20light%20no%20text%20no%20logos&width=900&height=380&seq=sc-denmark-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Danish%20countryside%20in%20spring%20rolling%20rapeseed%20fields%20in%20vivid%20yellow%20with%20traditional%20red%20farmhouses%20and%20windmill%20soft%20overcast%20Danish%20spring%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20rapeseed%20vivid%20yellow%20farmhouse%20red%20and%20pale%20Danish%20spring%20sky%20no%20text%20no%20logos&width=900&height=380&seq=sc-denmark-spring-v101&orientation=landscape",
  },
  "sc-finland": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Finnish%20lake%20district%20in%20summer%20classic%20red%20lakeside%20sauna%20on%20wooden%20dock%20at%20midnight%20sun%20steam%20rising%20from%20sauna%20and%20birch%20trees%20reflected%20in%20absolutely%20still%20lake%20quintessential%20Finnish%20summer%20experience%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20sauna%20red%20birch%20green%20lake%20reflection%20silver%20and%20midnight%20sun%20gold%20no%20text%20no%20logos&width=900&height=380&seq=sc-finland-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Finnish%20Lapland%20in%20autumn%20ruska%20season%20tundra%20hillside%20turned%20vivid%20crimson%20red%20and%20orange%20with%20dwarf%20birch%20and%20blueberry%20bushes%20small%20Finnish%20fell%20hilltop%20lake%20reflecting%20the%20dramatic%20colour%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20tundra%20crimson%20red%20orange%20fell%20lake%20reflection%20and%20pale%20Finnish%20sky%20no%20text%20no%20logos&width=900&height=380&seq=sc-finland-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Finnish%20Lapland%20in%20winter%20snow-laden%20spruce%20trees%20creating%20magical%20white%20forest%20tunnel%20pale%20pink%20polar%20twilight%20sky%20at%20noon%20which%20is%20the%20only%20light%20in%20polar%20winter%20reindeer%20tracks%20in%20deep%20snow%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20snow-laden%20spruce%20white%20pale%20pink%20polar%20twilight%20and%20reindeer%20track%20dark%20no%20text%20no%20logos&width=900&height=380&seq=sc-finland-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Finnish%20lakeland%20in%20spring%20ice%20breakup%20dramatic%20ice%20breakup%20with%20massive%20ice%20floes%20on%20Finnish%20lake%20moving%20and%20cracking%20birch%20trees%20in%20first%20leaf%20on%20shoreline%20pale%20spring%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20ice%20floe%20blue-grey%20birch%20first-leaf%20pale%20green%20and%20Finnish%20pale%20spring%20sky%20no%20text%20no%20logos&width=900&height=380&seq=sc-finland-spring-v101&orientation=landscape",
  },
  "sc-iceland": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Iceland%20in%20summer%20with%20midnight%20sun%20vast%20emerald%20green%20moss-covered%20lava%20field%20stretching%20to%20distant%20glacier%20under%20brilliant%2024-hour%20summer%20light%20lupine%20flower%20fields%20covering%20black%20lava%20in%20foreground%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20moss%20vivid%20emerald%20green%20lupine%20purple%20glacier%20white%20and%20midnight%20sun%20golden%20no%20text%20no%20logos&width=900&height=380&seq=sc-iceland-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Iceland%20in%20autumn%20dramatic%20volcanic%20highlands%20of%20Landmannalaugar%20with%20rhyolite%20mountains%20in%20rainbow%20colours%20of%20pink%20purple%20green%20and%20ochre%20aurora%20beginning%20to%20be%20visible%20at%20dusk%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20rhyolite%20pink%20purple%20green%20ochre%20and%20dramatic%20Icelandic%20dusk%20sky%20no%20text%20no%20logos&width=900&height=380&seq=sc-iceland-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Iceland%20in%20winter%20polar%20night%20massive%20Skogafoss%20waterfall%20partially%20frozen%20with%20aurora%20borealis%20green%20ribbons%20above%20only%20the%20cascade%20and%20aurora%20lit%20in%20absolute%20polar%20darkness%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20aurora%20vivid%20green%20frozen%20waterfall%20ice%20blue%20and%20absolute%20polar%20night%20darkness%20no%20text%20no%20logos&width=900&height=380&seq=sc-iceland-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Iceland%20in%20spring%20dramatic%20black%20sand%20beach%20of%20Reynisfjara%20with%20basalt%20column%20sea%20stacks%20and%20puffins%20arriving%20back%20to%20nest%20rough%20Atlantic%20waves%20and%20dramatic%20Icelandic%20sky%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20black%20volcanic%20sand%20basalt%20column%20dark%20Atlantic%20grey-green%20and%20dramatic%20pale%20spring%20sky%20no%20text%20no%20logos&width=900&height=380&seq=sc-iceland-spring-v101&orientation=landscape",
  },
  // ── Japan ──────────────────────────────────────────────────────────────────
  "jp-kanto": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Japanese%20countryside%20near%20Fuji%20in%20summer%20rice%20paddies%20brilliant%20green%20reflecting%20clouds%20with%20Mount%20Fuji%20visible%20through%20summer%20haze%20egrets%20in%20paddy%20field%20warm%20and%20humid%20Japanese%20summer%20atmosphere%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20paddy%20brilliant%20green%20Mount%20Fuji%20haze%20blue-grey%20and%20humid%20sky%20no%20text%20no%20logos&width=900&height=380&seq=jp-kanto-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Japan%20near%20Tokyo%20in%20autumn%20foliage%20season%20vivid%20red%20maple%20momiji%20trees%20surrounding%20historic%20Shinto%20shrine%20with%20stone%20lanterns%20autumn%20leaves%20reflecting%20in%20koi%20pond%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20momiji%20vivid%20red%20and%20orange%20shrine%20dark%20wood%20stone%20lantern%20grey%20and%20koi%20pond%20reflection%20no%20text%20no%20logos&width=900&height=380&seq=jp-kanto-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Japan%20in%20winter%20with%20iconic%20Fuji%20snow%20view%20Mount%20Fuji%20perfectly%20cone-shaped%20with%20brilliant%20white%20snow%20cap%20reflected%20in%20frozen%20Lake%20Kawaguchiko%20pine%20trees%20with%20snow%20crisp%20clear%20winter%20day%20with%20deep%20blue%20sky%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20Fuji%20snow%20white%20lake%20reflection%20cobalt%20sky%20and%20pine%20green%20no%20text%20no%20logos&width=900&height=380&seq=jp-kanto-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Japan%20in%20cherry%20blossom%20season%20iconic%20avenue%20of%20sakura%20cherry%20trees%20in%20full%20bloom%20with%20petals%20falling%20like%20snow%20over%20a%20park%20path%20Japanese%20lanterns%20and%20a%20bridge%20visible%20in%20soft%20morning%20light%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20sakura%20blossom%20soft%20pink%20and%20white%20petal%20carpet%20pale%20green%20new%20leaf%20no%20text%20no%20logos&width=900&height=380&seq=jp-kanto-spring-v101&orientation=landscape",
  },
  "jp-kansai": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Kyoto%20in%20summer%20traditional%20machiya%20townhouse%20street%20with%20noren%20curtains%20and%20lanterns%20humid%20summer%20evening%20light%20with%20cicadas%20bamboo%20and%20maple%20visible%20over%20garden%20wall%20distinctly%20Kyoto%20summer%20townscape%20documentary%20landscape%20photography%20true-to-life%20color%20palette%20of%20townhouse%20grey%20wood%20indigo%20noren%20bamboo%20green%20and%20warm%20humid%20summer%20light%20no%20text%20no%20logos&width=900&height=380&seq=jp-kansai-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Kyoto%20Arashiyama%20autumn%20foliage%20vivid%20red%20maple%20trees%20surrounding%20temple%20pond%20reflection%20no%20text%20no%20logos&width=900&height=380&seq=jp-kansai-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Kyoto%20in%20winter%20snow%20Gion%20geisha%20district%20snow%20on%20wooden%20rooftops%20red%20lanterns%20documentary%20landscape%20photography%20no%20text%20no%20logos&width=900&height=380&seq=jp-kansai-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Kyoto%20Philosophers%20Path%20canal%20sakura%20trees%20in%20full%20bloom%20petals%20floating%20soft%20pink%20morning%20light%20documentary%20landscape%20photography%20no%20text%20no%20logos&width=900&height=380&seq=jp-kansai-spring-v101&orientation=landscape",
  },
  "jp-kyushu": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Kyushu%20Mount%20Aso%20volcano%20caldera%20steaming%20vents%20green%20pastoral%20slopes%20dairy%20cattle%20documentary%20landscape%20photography%20no%20text%20no%20logos&width=900&height=380&seq=jp-kyushu-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Nagasaki%20or%20Beppu%20Kyushu%20autumn%20vivid%20red%20gold%20maple%20gingko%20trees%20onsen%20hot%20spring%20steam%20documentary%20landscape%20photography%20no%20text%20no%20logos&width=900&height=380&seq=jp-kyushu-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Kyushu%20Beppu%20outdoor%20rotenburo%20hot%20spring%20snow%20falling%20steam%20rising%20cold%20winter%20air%20pine%20trees%20dusted%20with%20snow%20documentary%20landscape%20photography%20no%20text%20no%20logos&width=900&height=380&seq=jp-kyushu-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Kyushu%20Kumamoto%20Castle%20thousands%20cherry%20blossom%20trees%20full%20bloom%20soft%20pink%20sakura%20ancient%20stone%20walls%20documentary%20landscape%20photography%20no%20text%20no%20logos&width=900&height=380&seq=jp-kyushu-spring-v101&orientation=landscape",
  },
  "jp-hokkaido": {
    summer: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Furano%20Hokkaido%20summer%20vast%20lavender%20fields%20full%20purple%20bloom%20rolling%20farmland%20hills%20classic%20Hokkaido%20blue%20sky%20documentary%20landscape%20photography%20no%20text%20no%20logos&width=900&height=380&seq=jp-hokkaido-summer-v101&orientation=landscape",
    autumn: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Hokkaido%20Daisetsuzan%20peak%20autumn%20vast%20mountain%20wilderness%20birch%20rowan%20trees%20vivid%20gold%20red%20first%20dusting%20snow%20high%20peaks%20documentary%20landscape%20photography%20no%20text%20no%20logos&width=900&height=380&seq=jp-hokkaido-autumn-v101&orientation=landscape",
    winter: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Hokkaido%20Niseko%20deep%20winter%20heaviest%20snowfall%20Japan%20powder%20snow%20ski%20slopes%20dramatic%20blue%20sky%20bluebird%20day%20documentary%20landscape%20photography%20no%20text%20no%20logos&width=900&height=380&seq=jp-hokkaido-winter-v101&orientation=landscape",
    spring: "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20Hokkaido%20Goryokaku%20star%20fort%20Hakodate%20completely%20surrounded%20cherry%20blossom%20trees%20pink%20sakura%20canopy%20aerial%20view%20documentary%20landscape%20photography%20no%20text%20no%20logos&width=900&height=380&seq=jp-hokkaido-spring-v101&orientation=landscape",
  },
};

/** Generic seasonal landscapes for regions without specific imagery */
export const GENERIC_SEASONAL_IMAGES: SeasonalImageSet = {
  summer:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20bright%20summer%20countryside%20with%20lush%20green%20fields%20and%20wildflowers%20under%20a%20clear%20deep%20blue%20sky%2C%20intense%20midday%20sun%20with%20high%20contrast%20and%20sharp%20shadows%2C%20rolling%20pastoral%20landscape%20without%20any%20warm%20sunset%20tones%2C%20distinctly%20summer%20daylight%20scenery%20with%20vibrant%20greens%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20bright%20cobalt%20blue%20and%20soft%20cream%20with%20absolutely%20no%20amber%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=season-generic-summer-v200&orientation=landscape",
  autumn:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20autumn%20forest%20landscape%20with%20golden%20copper%20and%20rust%20coloured%20trees%2C%20misty%20morning%20light%20filtering%20through%20woodland%20canopy%2C%20fallen%20leaves%20on%20forest%20floor%2C%20peaceful%20countryside%20path%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20burnt%20orange%20amber%20and%20deep%20moss%20green%20with%20no%20text%20no%20logos&width=900&height=380&seq=season-generic-autumn-v200&orientation=landscape",
  winter:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20winter%20landscape%20with%20frost-covered%20fields%20and%20bare%20deciduous%20trees%20under%20an%20overcast%20grey%20sky%2C%20pale%20diffused%20cool%20light%20with%20no%20warm%20tones%2C%20gentle%20snow%20dust%20on%20rolling%20hills%20with%20frozen%20puddles%2C%20serene%20cold%20countryside%20in%20muted%20blue-grey%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20cool%20slate%20grey%20soft%20white%20and%20pale%20blue%20with%20absolutely%20no%20amber%20warm%20gold%20or%20orange%20tones%2C%20no%20text%20no%20logos&width=900&height=380&seq=season-generic-winter-v200&orientation=landscape",
  spring:  "https://readdy.ai/api/search-image?query=cinematic%20wide%20photograph%20of%20spring%20meadow%20landscape%20with%20fresh%20green%20grass%20and%20blooming%20wildflowers%2C%20soft%20golden%20morning%20light%20with%20gentle%20warmth%2C%20new%20growth%20and%20renewal%20atmosphere%20on%20rolling%20countryside%2C%20documentary%20landscape%20photography%2C%20true-to-life%20natural%20color%20palette%20of%20fresh%20green%20warm%20honey%20and%20soft%20sky%20blue%20with%20no%20text%20no%20logos&width=900&height=380&seq=season-generic-spring-v200&orientation=landscape",
};

/** Hero-specific seasonal images — completely different subjects and seq IDs from card images. */
export const SEASONAL_HERO_REGION_IMAGES: Record<string, SeasonalImageSet> = {
  "au-qld": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20inside%20ancient%20Daintree%20rainforest%20Queensland%20wet%20season%2C%20massive%20buttress-root%20fig%20trees%20creating%20green%20cathedral%20interior%2C%20ephemeral%20waterfall%20cascading%20over%20mossy%20boulders%2C%20no%20sky%20visible%20and%20no%20ocean%2C%20dramatically%20humid%20tropical%20green%20atmosphere%2C%20documentary%20landscape%20photography%2C%20deep%20forest%20greens%20black%20shadows%20and%20luminous%20water%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-qld-summer-hero500&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Queensland%20Channel%20Country%20autumn%2C%20braided%20Cooper%20Creek%20channels%20vast%20flat%20outback%20red%20horizon%2C%20zero%20coastal%20elements%2C%20arid%20inland%20Australian%20autumn%20landscape%2C%20documentary%20landscape%20photography%2C%20deep%20red%20earth%20ochre%20channel%20sand%20pale%20blue%20outback%20sky%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-qld-autumn-hero500&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Carnarvon%20Gorge%20Queensland%20winter%20dawn%2C%20dramatic%20pale%20sandstone%20cliffs%20200%20metres%20above%20permanent%20waterhole%2C%20tree%20ferns%20reflected%20in%20still%20clear%20water%2C%20cold%20shadowed%20gorge%20interior%2C%20zero%20beach%20or%20ocean%2C%20documentary%20landscape%20photography%2C%20chalk%20white%20sandstone%20cold%20grey%20water%20reflection%20dark%20fern%20green%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-qld-winter-hero500&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Queensland%20Atherton%20Tablelands%20crater%20lakes%20spring%2C%20ancient%20volcanic%20landscape%20lake%20Eacham%20clear%20blue%20water%20tropical%20rainforest%20canopy%2C%20highland%20tropical%20plateau%20mist%20rising%20from%20crater%20rim%2C%20documentary%20landscape%20photography%2C%20crater%20lake%20deep%20blue%20fresh%20canopy%20green%20volcanic%20grey%20rim%20stone%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-qld-spring-hero500&orientation=landscape",
  },
  "au-nsw": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Blue%20Mountains%20NSW%20summer%2C%20dramatic%20sandstone%20cliff%20escarpments%20eucalyptus%20forest%20heat%20haze%20Three%20Sisters%20rock%20formation%20distance%2C%20documentary%20landscape%20photography%2C%20ochre%20sandstone%20deep%20blue-green%20eucalyptus%20hazy%20summer%20sky%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-nsw-summer-hero500&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20NSW%20Southern%20Highlands%20autumn%2C%20misty%20morning%20valley%20golden%20poplar%20elm%20trees%20country%20lane%20historic%20sandstone%20farmhouse%2C%20documentary%20landscape%20photography%2C%20copper%20gold%20autumn%20leaves%20pale%20morning%20mist%20sandstone%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-nsw-autumn-hero500&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Kosciuszko%20alpine%20region%20NSW%20deep%20winter%2C%20snow-covered%20summit%20plateau%20snow%20gums%20bent%20by%20wind%20grey%20overcast%20sky%2C%20documentary%20landscape%20photography%2C%20pure%20snow%20white%20twisted%20grey%20snow%20gum%20trunks%20cold%20slate%20sky%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-nsw-winter-hero500&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20NSW%20south%20coast%20spring%2C%20vibrant%20wildflowers%20coastal%20heathland%20headland%20sandstone%20cliffs%20warm%20morning%20light%2C%20documentary%20landscape%20photography%2C%20yellow%20and%20pink%20wildflowers%20fresh%20green%20heathland%20warm%20sandstone%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-nsw-spring-hero500&orientation=landscape",
  },
  "au-vic": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Victorian%20high%20country%20summer%2C%20vast%20alpine%20meadow%20wildflowers%20kangaroo%20grass%20snow%20gum%20woodland%20edge%20Mt%20Bogong%20deep%20blue%20sky%2C%20documentary%20landscape%20photography%2C%20wildflower%20gold%20lavender%20alpine%20green%20mountain%20blue%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-vic-summer-hero500&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Dandenong%20Ranges%20Victoria%20autumn%2C%20tunnels%20of%20golden%20deciduous%20canopy%20over%20fern-lined%20walking%20track%20morning%20light%20shafts%2C%20documentary%20landscape%20photography%2C%20burnished%20copper%20gold%20deep%20green%20fern%20filtered%20amber%20light%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-vic-autumn-hero500&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Victorian%20Alps%20winter%2C%20snow-dusted%20mountain%20ash%20forest%20frozen%20mountain%20stream%20cold%20grey-blue%20overcast%20morning%2C%20documentary%20landscape%20photography%2C%20snow%20white%20grey%20alpine%20sky%20deep%20forest%20green%20zero%20warm%20tones%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-vic-winter-hero500&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Gippsland%20Victoria%20spring%2C%20rolling%20green%20dairy%20pastures%20wattle%20flowering%20brilliant%20yellow%20soft%20golden%20morning%20light%2C%20documentary%20landscape%20photography%2C%20vivid%20wattle%20yellow%20fresh%20green%20grass%20warm%20morning%20light%2C%20no%20text%20no%20logos&width=1200&height=420&seq=au-vic-spring-hero500&orientation=landscape",
  },
  "sc-norway": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Norwegian%20fjord%20midnight%20sun%2C%20fjord%20water%20mirror-still%20reflecting%20mountain%20walls%20and%20village%2C%20sun%20above%20horizon%20at%2011pm%20breathtaking%20panoramic%20scale%2C%20documentary%20landscape%20photography%2C%20fjord%20mirror%20gold%20mountain%20grey%20village%20white%20no%20text%20no%20logos&width=1200&height=420&seq=sc-norway-summer-hero101&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Hardangerfjord%20Norway%20peak%20autumn%20foliage%2C%20birch%20rowan%20trees%20blazing%20gold%20orange%20on%20steep%20fjord%20valley%20walls%20dark%20mirror-still%20fjord%20below%2C%20documentary%20landscape%20photography%2C%20birch%20vivid%20gold%20rowan%20orange%20dark%20fjord%20pale%20sky%20no%20text%20no%20logos&width=1200&height=420&seq=sc-norway-autumn-hero101&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Norwegian%20arctic%20polar%20night%20winter%2C%20vivid%20aurora%20borealis%20green%20curtains%20entire%20sky%20above%20snow-covered%20mountain%20fjord%2C%20absolute%20darkness%20except%20aurora%20reflection%20small%20illuminated%20village%2C%20documentary%20landscape%20photography%2C%20aurora%20vivid%20green%20dark%20mountain%20black%20village%20light%20reflection%20no%20text%20no%20logos&width=1200&height=420&seq=sc-norway-winter-hero101&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Hardangerfjord%20Norway%20spring%20blossom%2C%20steep%20hillside%20pink%20white%20apple%20cherry%20orchards%20above%20fjord%20last%20snow%20on%20peaks%2C%20documentary%20landscape%20photography%2C%20blossom%20pink%20white%20fjord%20deep%20blue%20mountain%20snow%20white%20no%20text%20no%20logos&width=1200&height=420&seq=sc-norway-spring-hero101&orientation=landscape",
  },
  "sc-iceland": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Iceland%20midnight%20sun%20summer%2C%20vast%20emerald%20moss-covered%20lava%20plain%20glacier%20lupine%20wildflower%20foreground%20midnight%20golden%20sun%2C%20breathtaking%20panoramic%20scale%2C%20documentary%20landscape%20photography%2C%20moss%20vivid%20emerald%20lupine%20purple%20glacier%20white%20midnight%20gold%20no%20text%20no%20logos&width=1200&height=420&seq=sc-iceland-summer-hero101&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Icelandic%20Landmannalaugar%20highland%20autumn%2C%20multicolour%20rhyolite%20mountains%20pink%20green%20yellow%20ochre%20aurora%20dusk%20sky%20geothermal%20steam%2C%20documentary%20landscape%20photography%2C%20rhyolite%20rainbow%20colour%20aurora%20geothermal%20steam%20no%20text%20no%20logos&width=1200&height=420&seq=sc-iceland-autumn-hero101&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Iceland%20polar%20winter%20night%2C%20massive%20Skogafoss%20waterfall%20partially%20frozen%20aurora%20borealis%20green%20purple%20ribbons%20above%2C%20absolute%20darkness%20except%20aurora%20and%20cascade%2C%20documentary%20landscape%20photography%2C%20aurora%20vivid%20green%20purple%20frozen%20waterfall%20ice%20blue%20polar%20darkness%20no%20text%20no%20logos&width=1200&height=420&seq=sc-iceland-winter-hero101&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Iceland%20spring%20black%20Reynisfjara%20basalt%20beach%20sea%20stack%20columns%20Atlantic%20swell%20puffins%20arriving%20cliffs%20dramatic%20sky%2C%20documentary%20landscape%20photography%2C%20black%20volcanic%20sand%20basalt%20column%20dark%20Atlantic%20dramatic%20spring%20sky%20no%20text%20no%20logos&width=1200&height=420&seq=sc-iceland-spring-hero101&orientation=landscape",
  },
  "eu-alpine": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Swiss%20Alps%20summer%20high%20mountain%20pass%2C%20vast%20alpine%20meadow%20panorama%20wildflowers%20chalets%20snow-capped%20Eiger%20Matterhorn%2C%20breathtaking%20panoramic%20scale%2C%20documentary%20landscape%20photography%2C%20alpine%20meadow%20green%20wildflower%20chalet%20brown%20mountain%20snow%20white%20no%20text%20no%20logos&width=1200&height=420&seq=eu-alpine-summer-hero101&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Swiss%20Alps%20autumn%20larch%20trees%20brilliant%20pure%20gold%20dark%20evergreen%20forest%20snow-capped%20peaks%20pristine%20alpine%20lake%2C%20breathtaking%20panoramic%20scale%2C%20documentary%20landscape%20photography%2C%20larch%20pure%20gold%20dark%20evergreen%20lake%20reflection%20mountain%20snow%20no%20text%20no%20logos&width=1200&height=420&seq=eu-alpine-autumn-hero101&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Swiss%20Alps%20deep%20winter%20bluebird%20powder%20day%2C%20vast%20panoramic%20ski%20terrain%20deep%20powder%20snow%20dramatic%20rocky%20peaks%20above%20tree%20line%20brilliant%20cobalt%20blue%20sky%2C%20documentary%20landscape%20photography%2C%20deep%20powder%20white%20cobalt%20alpine%20sky%20mountain%20granite%20no%20text%20no%20logos&width=1200&height=420&seq=eu-alpine-winter-hero101&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Swiss%20Alps%20spring%20wildflower%20meadow%20crocus%20gentian%20melting%20snow%20multiple%20waterfalls%20cascading%20snowmelt%20cliff%20faces%20village%20church%20valley%20below%2C%20documentary%20landscape%20photography%2C%20gentian%20blue%20crocus%20fresh%20meadow%20green%20snowmelt%20cascade%20white%20no%20text%20no%20logos&width=1200&height=420&seq=eu-alpine-spring-hero101&orientation=landscape",
  },
  "jp-kanto": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Mount%20Fuji%20summer%20rice%20paddy%20landscape%20perfect%20volcanic%20cone%20snow%20cap%20reflected%20flooded%20rice%20paddies%20egrets%20humid%20haze%20blue%20sky%2C%20documentary%20landscape%20photography%2C%20Fuji%20white%20cone%20rice%20paddy%20brilliant%20green%20summer%20sky%20no%20text%20no%20logos&width=1200&height=420&seq=jp-kanto-summer-hero101&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Mount%20Fuji%20peak%20autumn%20foliage%20Japan%20blazing%20red%20gold%20maple%20forest%20Kawaguchiko%20lake%20reflection%20quintessential%20Japan%20scene%2C%20documentary%20landscape%20photography%2C%20Fuji%20white%20cone%20maple%20vivid%20red%20gold%20lake%20reflection%20no%20text%20no%20logos&width=1200&height=420&seq=jp-kanto-autumn-hero101&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Mount%20Fuji%20perfect%20winter%20brilliant%20fresh%20snow%20cap%20reflected%20mirror-still%20Kawaguchiko%20lake%20crystalline%20cold%20clear%20day%2C%20documentary%20landscape%20photography%2C%20Fuji%20winter%20white%20lake%20reflection%20cobalt%20winter%20sky%20no%20text%20no%20logos&width=1200&height=420&seq=jp-kanto-winter-hero101&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Japan%20peak%20cherry%20blossom%20season%20river%20corridor%20sakura%20trees%20arching%20over%20water%20pink%20blossom%20tunnel%20petals%20falling%20like%20snow%2C%20documentary%20landscape%20photography%2C%20sakura%20vivid%20pink%20and%20white%20petal%20carpet%20river%20reflection%20no%20text%20no%20logos&width=1200&height=420&seq=jp-kanto-spring-hero101&orientation=landscape",
  },
  "nz-si": {
    summer:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20New%20Zealand%20Marlborough%20Sounds%20summer%2C%20aerial%20panorama%20blue-green%20sea%20inlets%20forested%20ridgelines%20yacht%20sailing%20brilliant%20blue%20sky%2C%20documentary%20landscape%20photography%2C%20Marlborough%20sound%20vivid%20teal%20forest%20deep%20blue%20summer%20sky%20no%20text%20no%20logos&width=1200&height=420&seq=nz-si-summer-hero101&orientation=landscape",
    autumn:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Central%20Otago%20New%20Zealand%20peak%20autumn%2C%20valley%20panorama%20pure%20gold%20poplar%20trees%20schist%20rock%20formations%20Arrowtown%20heritage%20buildings%2C%20documentary%20landscape%20photography%2C%20poplar%20pure%20gold%20schist%20stone%20deep%20blue%20autumn%20sky%20no%20text%20no%20logos&width=1200&height=420&seq=nz-si-autumn-hero101&orientation=landscape",
    winter:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Milford%20Sound%20New%20Zealand%20winter%2C%20dramatic%20Mitre%20Peak%20plunging%20dark%20fjord%20water%20snow%20peaks%20dozens%20waterfalls%20cascading%2C%20documentary%20landscape%20photography%2C%20Mitre%20Peak%20snow%20white%20dark%20fjord%20waterfall%20cascade%20no%20text%20no%20logos&width=1200&height=420&seq=nz-si-winter-hero101&orientation=landscape",
    spring:  "https://readdy.ai/api/search-image?query=cinematic%20ultra-wide%20panoramic%20hero%20photograph%20Canterbury%20Plains%20New%20Zealand%20spring%2C%20vast%20flat%20plains%20vivid%20yellow%20canola%20fields%20Southern%20Alps%20snow-capped%20backdrop%2C%20documentary%20landscape%20photography%2C%20canola%20vivid%20yellow%20Canterbury%20green%20Southern%20Alps%20snow%20white%20no%20text%20no%20logos&width=1200&height=420&seq=nz-si-spring-hero101&orientation=landscape",
  },
};

/** Get the seasonal image set for a region. Tries exact match only, then generic fallback. */
export function getSeasonalImagesForRegion(regionId: string): SeasonalImageSet {
  const normalized = regionId.toLowerCase().trim();
  if (SEASONAL_REGION_IMAGES[normalized]) {
    return SEASONAL_REGION_IMAGES[normalized];
  }
  return GENERIC_SEASONAL_IMAGES;
}

/** Hero images are completely independent from card images. */
export function getSeasonalHeroImagesForRegion(regionId: string): SeasonalImageSet {
  const normalized = regionId.toLowerCase().trim();

  if (SEASONAL_HERO_REGION_IMAGES[normalized]) {
    return SEASONAL_HERO_REGION_IMAGES[normalized];
  }

  const countryCode = normalized.split("-")[0];
  const countryFallback = Object.keys(SEASONAL_HERO_REGION_IMAGES).find((k) =>
    k.startsWith(countryCode + "-") && k !== normalized
  );
  if (countryFallback) {
    return SEASONAL_HERO_REGION_IMAGES[countryFallback];
  }

  const cardSet = getSeasonalImagesForRegion(regionId);
  const toHeroUrl = (url: string): string => {
    let heroUrl = url.replace(/seq=([^&]+)/, (_match: string, oldSeq: string) => {
      const base = oldSeq.replace(/-(?:v\d+|hb\d*)$/i, "");
      return `seq=${base}-hero500`;
    });
    heroUrl = heroUrl.replace("width=900", "width=1200").replace("height=380", "height=420");
    return heroUrl;
  };
  return {
    summer: toHeroUrl(cardSet.summer),
    autumn: toHeroUrl(cardSet.autumn),
    winter: toHeroUrl(cardSet.winter),
    spring: toHeroUrl(cardSet.spring),
  };
}

// ── Always-on vs Seasonal split per rig type ─────────────────────────────────────
export const DEFAULT_ALWAYS_ON_BY_TYPE: Record<string, string[]> = {
  van:            ["fridge", "lights", "phone", "router"],
  rv:             ["fridge", "lights", "pump", "inverter", "router"],
  caravan:        ["fridge", "lights", "pump", "inverter", "router"],
  truck:          ["fridge", "lights", "phone", "nav"],
  camper_trailer: ["lights", "phone", "fridge"],
  rooftop_tent:   ["lights", "phone", "fridge", "air_pump", "speaker"],
  cabin:          ["fridge", "lights", "router", "pump", "phone"],
  marine:         ["fridge", "nav", "lights", "vhf", "bilge"],
  skoolie:        ["fridge", "lights", "pump", "inverter", "router", "phone"],
};

export const DEFAULT_SEASONAL_BY_TYPE: Record<string, Array<{ id: string; seasons: SeasonKey[] }>> = {
  van:          [
    { id: "heater",   seasons: ["winter", "autumn"] },
    { id: "ac",       seasons: ["summer"] },
    { id: "fan",      seasons: ["summer", "spring"] },
    { id: "hotwater", seasons: ["winter", "autumn", "spring"] },
  ],
  rv:           [
    { id: "heater",   seasons: ["winter", "autumn"] },
    { id: "hotwater", seasons: ["winter", "autumn", "spring"] },
    { id: "ac",       seasons: ["summer"] },
    { id: "fan",      seasons: ["summer", "spring"] },
  ],
  caravan:      [
    { id: "heater",   seasons: ["winter", "autumn"] },
    { id: "hotwater", seasons: ["winter", "autumn", "spring"] },
    { id: "ac",       seasons: ["summer"] },
    { id: "fan",      seasons: ["summer", "spring"] },
  ],
  truck:        [
    { id: "heater",   seasons: ["winter", "autumn"] },
    { id: "fan",      seasons: ["summer", "spring"] },
  ],
  camper_trailer: [
    { id: "heater",   seasons: ["winter", "autumn"] },
    { id: "fan",      seasons: ["summer", "spring"] },
    { id: "hotwater", seasons: ["winter", "autumn"] },
  ],
  rooftop_tent: [
    { id: "heater",   seasons: ["winter", "autumn"] },
  ],
  cabin:        [
    { id: "heater",   seasons: ["winter", "autumn"] },
    { id: "ac",       seasons: ["summer"] },
    { id: "hotwater", seasons: ["winter", "autumn", "spring", "summer"] },
    { id: "fan",      seasons: ["summer", "spring"] },
  ],
  marine:       [
    { id: "heater",   seasons: ["winter", "autumn"] },
    { id: "fan",      seasons: ["summer", "spring"] },
    { id: "autopilot", seasons: ["summer", "spring", "autumn"] },
  ],
  skoolie:      [
    { id: "heater",   seasons: ["winter", "autumn"] },
    { id: "ac",       seasons: ["summer"] },
    { id: "hotwater", seasons: ["winter", "autumn", "spring", "summer"] },
    { id: "fan",      seasons: ["summer", "spring"] },
  ],
};

const COLD_REGION_TEMP_C = 12;
const HOT_REGION_TEMP_C = 22;

export interface SmartSeasonalResult {
  alwaysOnIds: string[];
  seasonalAssignments: Array<{ id: string; assignedSeasons: SeasonKey[] }>;
  appliedReason: string | null;
}

export function getSmartSeasonalDefaults(
  rigType: string,
  selectedSeasons: SeasonKey[],
  avgTempC: number | null,
): SmartSeasonalResult {
  const alwaysOnBase = DEFAULT_ALWAYS_ON_BY_TYPE[rigType] ?? DEFAULT_ALWAYS_ON_BY_TYPE.van ?? [];
  const seasonalBase = DEFAULT_SEASONAL_BY_TYPE[rigType] ?? [];

  const selectedSeasonsSet = new Set(selectedSeasons);
  const appliedReasons: string[] = [];
  let finalSeasonalBase = [...seasonalBase];

  if (avgTempC !== null && avgTempC < COLD_REGION_TEMP_C) {
    const heaterEntry = finalSeasonalBase.find((e) => e.id === "heater");
    if (!heaterEntry) {
      finalSeasonalBase.push({ id: "heater", seasons: ["winter", "autumn"] });
    }
    finalSeasonalBase = finalSeasonalBase.filter((e) => e.id !== "ac");
    appliedReasons.push("cold climate — heating loads pre-assigned to winter");
  }

  if (avgTempC !== null && avgTempC > HOT_REGION_TEMP_C) {
    const acEntry = finalSeasonalBase.find((e) => e.id === "ac");
    if (!acEntry) {
      finalSeasonalBase.push({ id: "ac", seasons: ["summer"] });
    }
    finalSeasonalBase = finalSeasonalBase.map((e) =>
      e.id === "heater"
        ? { ...e, seasons: e.seasons.filter((s) => s !== "summer") as SeasonKey[] }
        : e
    );
    appliedReasons.push("warm climate — cooling loads pre-assigned to summer");
  }

  const seasonalIds = new Set(finalSeasonalBase.map((e) => e.id));
  const seasonalAssignments: Array<{ id: string; assignedSeasons: SeasonKey[] }> = [];

  for (const entry of finalSeasonalBase) {
    const assignedSeasons = entry.seasons.filter((s) => selectedSeasonsSet.has(s)) as SeasonKey[];
    if (assignedSeasons.length > 0) {
      seasonalAssignments.push({ id: entry.id, assignedSeasons });
    }
  }

  const alwaysOnIds = alwaysOnBase.filter((id) => !seasonalIds.has(id));

  const appliedReason = appliedReasons.length > 0
    ? `Smart defaults applied: ${appliedReasons.join("; ")}.`
    : null;

  return { alwaysOnIds, seasonalAssignments, appliedReason };
}

const REGION_SPECIFIC_EXTRA_LOADS: Record<string, Record<string, string[]>> = {
  AU: { truck: ["uhf", "nav", "compressor"], rooftop_tent: ["uhf", "air_pump"], camper_trailer: ["uhf", "nav"] },
  NZ: { truck: ["uhf", "nav"], rooftop_tent: ["air_pump"] },
  US: { truck: ["nav", "compressor"], rooftop_tent: ["speaker", "air_pump"], camper_trailer: ["nav"] },
  CA: { truck: ["nav", "compressor"], rooftop_tent: ["speaker", "air_pump"] },
  ZA: { truck: ["uhf", "nav"], rooftop_tent: ["uhf", "air_pump"] },
  UK: { caravan: ["tv", "laptop"], rv: ["tv"] },
  EU: { caravan: ["tv", "laptop"], rv: ["tv"] },
};

export function getDefaultSelectedLoads(
  rigType: string,
  availableLoads: QuickLoad[],
  regionCountry: string,
  intent?: string | null,
  excludedIds?: Set<string>,
): Set<string> {
  const available = new Set(availableLoads.map((l) => l.id));

  const dcDefaults = DEFAULT_LOADS_BY_TYPE[rigType] ?? DEFAULT_LOADS_BY_TYPE.van;
  const acDefaults = AC_DEFAULTS_BY_TYPE[rigType] ?? [];

  const DC_BASE: string[] = ["fridge", "lights", "phone", "pump", "fan", "inverter", "heater"];
  const baseIds = DC_BASE.filter((id) => available.has(id));

  let dcToSelect = [...new Set([...baseIds, ...dcDefaults.filter((id) => available.has(id))])];
  let acToSelect = acDefaults.filter((id) => available.has(id));

  const countryKey = regionCountry.toUpperCase();
  const regionExtras = REGION_SPECIFIC_EXTRA_LOADS[countryKey]?.[rigType] ?? [];
  dcToSelect = [...new Set([...dcToSelect, ...regionExtras.filter((id) => available.has(id))])];

  if (intent === "plan_trip") {
    const tripEssentials = new Set(["fridge", "lights", "fan", "phone", "nav", "laptop", "router", "pump"]);
    dcToSelect = dcToSelect.filter((id) => DC_BASE.includes(id) || tripEssentials.has(id));
    acToSelect = acToSelect.filter((id) => tripEssentials.has(id));
  } else if (intent === "get_help") {
    const helpEssentials = new Set(["fridge", "lights", "phone", "router"]);
    dcToSelect = dcToSelect.filter((id) => DC_BASE.includes(id) || helpEssentials.has(id));
    acToSelect = [];
  }

  if (excludedIds && excludedIds.size > 0) {
    dcToSelect = dcToSelect.filter((id) => !excludedIds.has(id));
    acToSelect = acToSelect.filter((id) => !excludedIds.has(id));
  }

  return new Set([...dcToSelect, ...acToSelect]);
}

export interface StarterPack {
  id: string;
  label: string;
  icon: string;
  color: string;
  loads: string[];
}

export const STARTER_PACKS_BY_TYPE: Record<string, StarterPack[]> = {
  van: [
    { id: "weekend", label: "Weekend Warrior", icon: "ri-tent-line", color: "var(--color-success)", loads: ["fridge", "lights", "phone", "laptop"] },
    { id: "fulltime", label: "Full-Timer", icon: "ri-home-heart-line", color: "#c8860a", loads: ["fridge", "lights", "phone", "laptop", "tv", "heater", "microwave"] },
    { id: "work", label: "Work From Van", icon: "ri-macbook-line", color: "#5a7a96", loads: ["fridge", "lights", "phone", "laptop", "router", "microwave"] },
  ],
  rv: [
    { id: "touring", label: "Comfort Touring", icon: "ri-caravan-line", color: "var(--color-success)", loads: ["fridge", "lights", "tv", "microwave", "kettle"] },
    { id: "fulltime", label: "Full-Time RV", icon: "ri-home-heart-line", color: "#c8860a", loads: ["fridge", "lights", "tv", "microwave", "kettle", "toaster", "airfryer"] },
  ],
  truck: [
    { id: "remote", label: "Remote Touring", icon: "ri-route-line", color: "var(--color-success)", loads: ["fridge", "lights", "phone", "uhf", "laptop"] },
    { id: "work", label: "Work Site", icon: "ri-tools-line", color: "var(--color-warning)", loads: ["fridge", "lights", "phone", "uhf", "compressor", "winch"] },
  ],
  rooftop_tent: [
    { id: "light", label: "Light Overland", icon: "ri-tent-line", color: "var(--color-success)", loads: ["lights", "phone", "fan", "fridge", "speaker"] },
    { id: "expedition", label: "Expedition", icon: "ri-compass-3-line", color: "#c8860a", loads: ["lights", "phone", "fan", "fridge", "laptop", "camera", "air_pump"] },
  ],
  cabin: [
    { id: "retreat", label: "Weekend Retreat", icon: "ri-tent-line", color: "var(--color-success)", loads: ["fridge", "lights", "router", "laptop", "kettle"] },
    { id: "home", label: "Full-Time Cabin", icon: "ri-home-heart-line", color: "#c8860a", loads: ["fridge", "lights", "router", "laptop", "tv", "microwave", "kettle", "washing"] },
    { id: "workshop", label: "Workshop Base", icon: "ri-tools-line", color: "var(--color-warning)", loads: ["fridge", "lights", "router", "tools", "microwave", "kettle"] },
  ],
  marine: [
    { id: "coastal", label: "Coastal Cruiser", icon: "ri-ship-line", color: "var(--color-success)", loads: ["fridge", "nav", "lights", "vhf", "autopilot"] },
    { id: "offshore", label: "Offshore Passage", icon: "ri-sailboat-line", color: "#c8860a", loads: ["fridge", "nav", "lights", "vhf", "autopilot", "watermaker", "windlass"] },
  ],
  skoolie: [
    { id: "convert", label: "Bus Conversion", icon: "ri-bus-2-line", color: "var(--color-success)", loads: ["fridge", "lights", "laptop", "tv", "microwave", "kettle"] },
    { id: "fulltime", label: "Full-Time Bus", icon: "ri-home-heart-line", color: "#c8860a", loads: ["fridge", "lights", "laptop", "tv", "microwave", "kettle", "airfryer", "ac"] },
  ],
};

export const CO_OCCURRING_LOADS: Record<string, string[]> = {
  laptop: ["router"],
  tv: ["microwave", "kettle"],
  microwave: ["kettle", "toaster"],
  airfryer: ["microwave", "kettle"],
  ac: ["microwave"],
  washing: ["hotwater"],
  heater: ["laptop"],
  tools: ["grinder", "compressor"],
  grinder: ["compressor", "welder"],
  nav: ["autopilot", "vhf"],
  watermaker: ["windlass"],
  fridge: ["fan"],
  router: ["laptop"],
  camera: ["laptop"],
};

export const BENCHMARK_WH_BY_TYPE: Record<string, { label: string; min: number; avg: number; max: number }> = {
  van:          { label: "Weekend vans like yours",      min: 500,  avg: 1200, max: 2500 },
  rv:           { label: "RVs like yours",               min: 800,  avg: 2000, max: 4000 },
  truck:        { label: "Trucks like yours",            min: 400,  avg: 1000, max: 2000 },
  rooftop_tent: { label: "RTT rigs like yours",          min: 200,  avg: 500,  max: 1000 },
  cabin:        { label: "Buildings like yours",         min: 1000, avg: 2500, max: 5000 },
  marine:       { label: "Boats like yours",             min: 600,  avg: 1500, max: 3000 },
  skoolie:      { label: "Skoolies like yours",          min: 1000, avg: 2800, max: 5500 },
};