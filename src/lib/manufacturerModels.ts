// ── Manufacturer Model Database ───────────────────────────────────────────────
// Pre-built rig models with known factory electrical specs, common issues,
// and upgrade paths. This is the data moat — every model added here makes
// Watt dramatically more specific and useful for that user.

export type RigOrigin = "diy" | "prebuilt";

export interface FactoryElectrical {
  voltage: 12 | 24;
  batteryBrand?: string;
  batteryModel?: string;
  batteryAh: number;
  batteryQty: number;
  batteryChemistry: "agm" | "lifepo4" | "lead-acid" | "gel";
  panelBrand?: string;
  panelWatts: number;
  panelQty: number;
  mpptBrand?: string;
  mpptModel?: string;
  mpptMaxChargeA?: number;
  dcdcBrand?: string;
  dcdcModel?: string;
  dcdcOutputA?: number;
  inverterBrand?: string;
  inverterModel?: string;
  inverterWatts?: number;
  inverterType?: "pure-sine" | "modified-sine" | "inverter-charger" | "all-in-one";
  hasShorepower: boolean;
  hasMains240v: boolean;
  notes?: string;
}

export interface VehicleDefaults {
  // Dimensions (meters)
  lengthM?: number;
  widthM?: number;
  heightM?: number;
  weightKg?: number;
  // Solar / roof
  panelMountType?: string;
  roofMaterial?: string;
  hasSolarPrewire?: boolean;
  maxRoofLoadKg?: number;
  // Legal / payload
  gvmKg?: number;
  payloadKg?: number;
  // Power
  alternatorAmps?: number;
  alternatorType?: "standard" | "smart" | "variable";
  engineType?: "diesel" | "petrol";
  // Battery
  batteryBoxLocation?: string;
}

export interface ManufacturerModel {
  id: string;
  brand: string;
  model: string;
  yearFrom: number;
  yearTo?: number; // undefined = current
  rigType: "camper_trailer" | "caravan" | "rv" | "slide_on" | "rooftop_tent_rig";
  country: string[]; // primary markets
  description: string;
  factory: FactoryElectrical;
  vehicleDefaults?: VehicleDefaults;
  knownIssues: string[];
  commonUpgrades: string[];
  upgradeNotes: string;
  communitySize?: "small" | "medium" | "large"; // estimated community
  imageHint?: string; // for future image generation
}

// ─────────────────────────────────────────────────────────────────────────────
// CAMPER TRAILERS — Australian market focus
// ─────────────────────────────────────────────────────────────────────────────

export const CAMPER_TRAILER_MODELS: ManufacturerModel[] = [
  {
    id: "bushwakka-weekender-2020",
    brand: "Bushwakka",
    model: "Weekender",
    yearFrom: 2018,
    yearTo: 2023,
    rigType: "camper_trailer",
    country: ["AU"],
    description: "Popular hard-floor camper trailer with a factory 100Ah AGM and 160W panel. Solid entry-level setup but the AGM struggles with overnight fridge use without driving.",
    vehicleDefaults: {
      lengthM: 4.5, widthM: 2.1, heightM: 2.1, weightKg: 1100,
      panelMountType: "roof_fixed", roofMaterial: "aluminium", hasSolarPrewire: false, maxRoofLoadKg: 40,
      gvmKg: null, payloadKg: 300, alternatorAmps: 80, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "drawbar",
    },
    factory: {
      voltage: 12,
      batteryBrand: "Century",
      batteryAh: 100,
      batteryQty: 1,
      batteryChemistry: "agm",
      panelBrand: "Redarc",
      panelWatts: 160,
      panelQty: 1,
      mpptBrand: "Redarc",
      mpptModel: "SRPA0160",
      mpptMaxChargeA: 10,
      dcdcBrand: "Redarc",
      dcdcModel: "BCDC1225",
      dcdcOutputA: 25,
      hasShorepower: false,
      hasMains240v: false,
      notes: "Factory wiring uses 6mm² cable throughout. Fuse block under the drawbar.",
    },
    knownIssues: [
      "100Ah AGM is undersized for a 40L fridge running overnight — expect flat battery by morning without driving",
      "Factory MPPT is a basic PWM-style unit, not a true MPPT — loses 15-20% efficiency vs a proper MPPT",
      "No shore power inlet — can't top up at powered sites without an aftermarket solution",
      "Factory cable runs are adequate but leave little headroom for adding loads",
    ],
    commonUpgrades: [
      "Swap factory AGM for 100Ah LiFePO4 — same footprint, doubles usable capacity",
      "Add a second 100Ah battery (AGM or lithium) for 2-night capability",
      "Replace factory MPPT with Victron SmartSolar 75/15 — immediate efficiency gain",
      "Add a 240V shore power inlet + AC charger for powered sites",
      "Upgrade to 200W panel for better winter charging",
    ],
    upgradeNotes: "The Weekender's battery box fits a 100Ah lithium drop-in perfectly. The Redarc BCDC1225 is a good unit — keep it. Priority upgrade is the battery chemistry, then the MPPT.",
    communitySize: "large",
  },
  {
    id: "bushwakka-weekender-2024",
    brand: "Bushwakka",
    model: "Weekender",
    yearFrom: 2024,
    rigType: "camper_trailer",
    country: ["AU"],
    description: "Updated 2024 model with improved factory electrical — 120Ah AGM and 200W panel as standard. Still AGM but better sized for typical use.",
    vehicleDefaults: {
      lengthM: 4.5, widthM: 2.1, heightM: 2.1, weightKg: 1150,
      panelMountType: "roof_fixed", roofMaterial: "aluminium", hasSolarPrewire: false, maxRoofLoadKg: 45,
      gvmKg: null, payloadKg: 320, alternatorAmps: 80, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "drawbar",
    },
    factory: {
      voltage: 12,
      batteryBrand: "Century",
      batteryAh: 120,
      batteryQty: 1,
      batteryChemistry: "agm",
      panelBrand: "Redarc",
      panelWatts: 200,
      panelQty: 1,
      mpptBrand: "Redarc",
      mpptModel: "SRPA0200",
      mpptMaxChargeA: 15,
      dcdcBrand: "Redarc",
      dcdcModel: "BCDC1225D",
      dcdcOutputA: 25,
      hasShorepower: false,
      hasMains240v: false,
    },
    knownIssues: [
      "120Ah AGM gives ~60Ah usable — marginal for 2-night trips with a fridge",
      "No shore power — still no powered site capability from factory",
    ],
    commonUpgrades: [
      "Lithium swap — 120Ah LiFePO4 gives 110Ah usable vs 60Ah from the AGM",
      "Add shore power inlet for powered sites",
      "Second panel for winter touring",
    ],
    upgradeNotes: "Better than the pre-2024 model but lithium is still the #1 upgrade for serious touring.",
    communitySize: "large",
  },
  {
    id: "trakmaster-pilbara",
    brand: "Trakmaster",
    model: "Pilbara",
    yearFrom: 2019,
    rigType: "camper_trailer",
    country: ["AU"],
    description: "Heavy-duty hard-floor camper built for remote Australia. Factory electrical is more serious than most — dual AGM and 200W panel as standard.",
    vehicleDefaults: {
      lengthM: 5.2, widthM: 2.2, heightM: 2.3, weightKg: 1600,
      panelMountType: "roof_fixed", roofMaterial: "aluminium", hasSolarPrewire: false, maxRoofLoadKg: 60,
      gvmKg: null, payloadKg: 400, alternatorAmps: 120, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "drawbar",
    },
    factory: {
      voltage: 12,
      batteryBrand: "Fullriver",
      batteryAh: 100,
      batteryQty: 2,
      batteryChemistry: "agm",
      panelWatts: 200,
      panelQty: 1,
      mpptBrand: "Victron",
      mpptModel: "SmartSolar 75/15",
      mpptMaxChargeA: 15,
      dcdcBrand: "Redarc",
      dcdcModel: "BCDC1225D",
      dcdcOutputA: 25,
      hasShorepower: true,
      hasMains240v: true,
      notes: "Shore power inlet standard. 200Ah AGM gives ~100Ah usable. Victron MPPT is a genuine advantage over competitors.",
    },
    knownIssues: [
      "200Ah AGM is heavy — 2x 100Ah AGM weighs ~60kg vs ~25kg for equivalent lithium",
      "AGM doesn't like being discharged below 50% regularly — shortens lifespan on extended trips",
      "Factory wiring is solid but the 200W panel can be undersized for high-consumption setups",
    ],
    commonUpgrades: [
      "Lithium swap — 200Ah LiFePO4 saves ~35kg and doubles usable capacity",
      "Add second 200W panel — roof space allows it",
      "Upgrade BCDC to 40A model for faster alternator charging",
    ],
    upgradeNotes: "The Victron MPPT is already a great unit — don't replace it. Focus on battery chemistry first, then panel capacity.",
    communitySize: "medium",
  },
  {
    id: "mdc-camper-xt",
    brand: "MDC",
    model: "XT Camper",
    yearFrom: 2020,
    rigType: "camper_trailer",
    country: ["AU"],
    description: "Budget-friendly hard-floor camper. Factory electrical is basic — 100Ah AGM and 120W panel. Popular first camper trailer.",
    vehicleDefaults: {
      lengthM: 4.8, widthM: 2.0, heightM: 2.1, weightKg: 1200,
      panelMountType: "roof_fixed", roofMaterial: "aluminium", hasSolarPrewire: false, maxRoofLoadKg: 40,
      gvmKg: null, payloadKg: 350, alternatorAmps: 80, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "drawbar",
    },
    factory: {
      voltage: 12,
      batteryAh: 100,
      batteryQty: 1,
      batteryChemistry: "agm",
      panelWatts: 120,
      panelQty: 1,
      mpptBrand: "Projecta",
      mpptMaxChargeA: 10,
      dcdcBrand: "Projecta",
      dcdcOutputA: 20,
      hasShorepower: false,
      hasMains240v: false,
      notes: "Budget components throughout. Projecta units are functional but not premium.",
    },
    knownIssues: [
      "120W panel is undersized — struggles to recover a fridge-depleted battery in winter",
      "Projecta MPPT is a basic unit — significant efficiency loss vs Victron/Redarc",
      "100Ah AGM gives only ~50Ah usable — one night with a fridge is marginal",
      "No shore power — limited to solar and alternator charging",
    ],
    commonUpgrades: [
      "Replace Projecta MPPT with Victron SmartSolar 75/15 — immediate improvement",
      "Upgrade to 200W panel",
      "Lithium battery swap — biggest single improvement",
      "Add shore power inlet",
    ],
    upgradeNotes: "The MDC XT is a great platform but the factory electrical is the weak point. Budget for upgrades when you buy.",
    communitySize: "large",
  },
  {
    id: "patriot-campers-x1",
    brand: "Patriot Campers",
    model: "X1",
    yearFrom: 2018,
    rigType: "camper_trailer",
    country: ["AU"],
    description: "Premium hard-floor camper with serious factory electrical. Dual 120Ah AGM, 300W solar, and Victron throughout.",
    vehicleDefaults: {
      lengthM: 4.9, widthM: 2.1, heightM: 2.2, weightKg: 1350,
      panelMountType: "roof_fixed", roofMaterial: "composite", hasSolarPrewire: true, maxRoofLoadKg: 50,
      gvmKg: null, payloadKg: 380, alternatorAmps: 120, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "drawbar",
    },
    factory: {
      voltage: 12,
      batteryBrand: "Victron",
      batteryAh: 120,
      batteryQty: 2,
      batteryChemistry: "agm",
      panelBrand: "Victron",
      panelWatts: 150,
      panelQty: 2,
      mpptBrand: "Victron",
      mpptModel: "SmartSolar 100/30",
      mpptMaxChargeA: 30,
      dcdcBrand: "Victron",
      dcdcModel: "Orion-Tr Smart 12/12-30",
      dcdcOutputA: 30,
      hasShorepower: true,
      hasMains240v: true,
      notes: "Full Victron ecosystem — all components talk to each other via VE.Direct. Shore power inlet standard. Premium build quality.",
    },
    knownIssues: [
      "240Ah AGM is heavy — lithium upgrade is popular for weight-conscious tourers",
      "Factory AGM limits usable capacity to ~120Ah — lithium would give 220Ah usable",
    ],
    commonUpgrades: [
      "Lithium swap — 200Ah LiFePO4 saves weight and increases usable capacity",
      "Add Victron Cerbo GX for full monitoring and remote access",
      "Upgrade to 200Ah lithium per battery slot",
    ],
    upgradeNotes: "The Victron ecosystem is already excellent. Main upgrade is battery chemistry — everything else is already premium.",
    communitySize: "medium",
  },
  {
    id: "conqueror-uev-490",
    brand: "Conqueror",
    model: "UEV-490",
    yearFrom: 2017,
    rigType: "camper_trailer",
    country: ["AU", "ZA"],
    description: "South African-designed hard-floor camper popular in Australia. Solid factory electrical with 100Ah AGM and 200W panel.",
    vehicleDefaults: {
      lengthM: 5.0, widthM: 2.2, heightM: 2.3, weightKg: 1500,
      panelMountType: "roof_fixed", roofMaterial: "aluminium", hasSolarPrewire: false, maxRoofLoadKg: 50,
      gvmKg: null, payloadKg: 400, alternatorAmps: 120, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "drawbar",
    },
    factory: {
      voltage: 12,
      batteryAh: 100,
      batteryQty: 1,
      batteryChemistry: "agm",
      panelWatts: 200,
      panelQty: 1,
      mpptBrand: "Victron",
      mpptModel: "SmartSolar 75/15",
      mpptMaxChargeA: 15,
      dcdcBrand: "Redarc",
      dcdcModel: "BCDC1225",
      dcdcOutputA: 25,
      hasShorepower: false,
      hasMains240v: false,
    },
    knownIssues: [
      "Single 100Ah AGM is undersized for extended trips",
      "No shore power from factory",
    ],
    commonUpgrades: [
      "Add second 100Ah battery",
      "Lithium swap",
      "Shore power inlet",
    ],
    upgradeNotes: "Good base electrical — Victron MPPT is a genuine advantage. Battery capacity is the main limitation.",
    communitySize: "medium",
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// CARAVANS — Australian market focus
// ─────────────────────────────────────────────────────────────────────────────

export const CARAVAN_MODELS: ManufacturerModel[] = [
  {
    id: "jayco-expanda-2022",
    brand: "Jayco",
    model: "Expanda",
    yearFrom: 2020,
    yearTo: 2023,
    rigType: "caravan",
    country: ["AU"],
    description: "Australia's best-selling pop-top caravan. Factory electrical is basic — single 100Ah AGM and 160W panel. Designed for powered sites, not serious off-grid.",
    vehicleDefaults: {
      lengthM: 6.2, widthM: 2.4, heightM: 2.5, weightKg: 2000,
      panelMountType: "roof_fixed", roofMaterial: "fibreglass", hasSolarPrewire: true, maxRoofLoadKg: 80,
      gvmKg: null, payloadKg: 500, alternatorAmps: 120, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "under_bed",
    },
    factory: {
      voltage: 12,
      batteryBrand: "Century",
      batteryAh: 100,
      batteryQty: 1,
      batteryChemistry: "agm",
      panelWatts: 160,
      panelQty: 1,
      mpptBrand: "Enerdrive",
      mpptModel: "ePOWER 20A",
      mpptMaxChargeA: 20,
      dcdcBrand: "Enerdrive",
      dcdcModel: "B-TEC 40A",
      dcdcOutputA: 40,
      hasShorepower: true,
      hasMains240v: true,
      inverterBrand: "Enerdrive",
      inverterWatts: 1000,
      inverterType: "pure-sine",
      notes: "Shore power standard. 240V GPO in van. Factory setup is adequate for powered sites but struggles off-grid.",
    },
    knownIssues: [
      "100Ah AGM gives ~50Ah usable — one night off-grid with fridge is marginal",
      "160W panel is undersized for serious off-grid use",
      "Factory AGM doesn't like deep cycling — lifespan drops quickly with regular off-grid use",
      "1000W inverter is adequate for small appliances but not induction cooktop",
    ],
    commonUpgrades: [
      "Lithium swap — 100Ah LiFePO4 gives 95Ah usable vs 50Ah from AGM",
      "Add second 100Ah battery for 2-night capability",
      "Upgrade to 200W panel",
      "Upgrade inverter to 2000W for induction cooktop",
    ],
    upgradeNotes: "The Enerdrive ecosystem is solid. Battery chemistry is the #1 upgrade. The 40A DCDC is already well-sized.",
    communitySize: "large",
  },
  {
    id: "jayco-expanda-2024",
    brand: "Jayco",
    model: "Expanda",
    yearFrom: 2024,
    rigType: "caravan",
    country: ["AU"],
    description: "Updated 2024 Expanda with improved factory electrical — 120Ah AGM and 200W panel. Still AGM but better positioned for occasional off-grid.",
    factory: {
      voltage: 12,
      batteryBrand: "Century",
      batteryAh: 120,
      batteryQty: 1,
      batteryChemistry: "agm",
      panelWatts: 200,
      panelQty: 1,
      mpptBrand: "Enerdrive",
      mpptModel: "ePOWER 20A",
      mpptMaxChargeA: 20,
      dcdcBrand: "Enerdrive",
      dcdcModel: "B-TEC 40A",
      dcdcOutputA: 40,
      hasShorepower: true,
      hasMains240v: true,
      inverterBrand: "Enerdrive",
      inverterWatts: 1000,
      inverterType: "pure-sine",
    },
    knownIssues: [
      "120Ah AGM still only gives ~60Ah usable",
      "1000W inverter limits AC appliance options",
    ],
    commonUpgrades: [
      "Lithium swap",
      "Upgrade inverter to 2000W",
      "Add second panel",
    ],
    upgradeNotes: "Better than pre-2024 but lithium is still the priority upgrade for off-grid touring.",
    communitySize: "large",
  },
  {
    id: "jayco-silverline-2022",
    brand: "Jayco",
    model: "Silverline",
    yearFrom: 2020,
    rigType: "caravan",
    country: ["AU"],
    description: "Jayco's premium caravan range. Better factory electrical than the Expanda — dual 100Ah AGM and 300W solar as standard.",
    vehicleDefaults: {
      lengthM: 7.0, widthM: 2.5, heightM: 2.6, weightKg: 2600,
      panelMountType: "roof_fixed", roofMaterial: "fibreglass", hasSolarPrewire: true, maxRoofLoadKg: 100,
      gvmKg: null, payloadKg: 600, alternatorAmps: 120, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "garage",
    },
    factory: {
      voltage: 12,
      batteryBrand: "Century",
      batteryAh: 100,
      batteryQty: 2,
      batteryChemistry: "agm",
      panelWatts: 150,
      panelQty: 2,
      mpptBrand: "Enerdrive",
      mpptModel: "ePOWER 40A",
      mpptMaxChargeA: 40,
      dcdcBrand: "Enerdrive",
      dcdcModel: "B-TEC 40A",
      dcdcOutputA: 40,
      hasShorepower: true,
      hasMains240v: true,
      inverterBrand: "Enerdrive",
      inverterWatts: 2000,
      inverterType: "pure-sine",
      notes: "2000W inverter handles induction cooktop. 200Ah AGM gives ~100Ah usable.",
    },
    knownIssues: [
      "200Ah AGM is heavy and only gives ~100Ah usable",
      "AGM lifespan drops with regular deep cycling",
    ],
    commonUpgrades: [
      "Lithium swap — 200Ah LiFePO4 saves ~30kg and doubles usable capacity",
      "Add third panel for better winter charging",
    ],
    upgradeNotes: "The Enerdrive 2000W inverter is already well-sized. Battery chemistry is the main upgrade.",
    communitySize: "large",
  },
  {
    id: "coromal-lifestyle-2022",
    brand: "Coromal",
    model: "Lifestyle",
    yearFrom: 2019,
    rigType: "caravan",
    country: ["AU"],
    description: "Mid-range Australian caravan. Factory electrical is basic — single 100Ah AGM and 120W panel. Primarily designed for powered sites.",
    vehicleDefaults: {
      lengthM: 5.8, widthM: 2.3, heightM: 2.4, weightKg: 1800,
      panelMountType: "roof_fixed", roofMaterial: "aluminium", hasSolarPrewire: false, maxRoofLoadKg: 70,
      gvmKg: null, payloadKg: 450, alternatorAmps: 120, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "under_bed",
    },
    factory: {
      voltage: 12,
      batteryAh: 100,
      batteryQty: 1,
      batteryChemistry: "agm",
      panelWatts: 120,
      panelQty: 1,
      mpptBrand: "Projecta",
      mpptMaxChargeA: 10,
      hasShorepower: true,
      hasMains240v: true,
      inverterWatts: 600,
      inverterType: "modified-sine",
      notes: "Modified sine inverter — not suitable for sensitive electronics. Shore power is the primary power source.",
    },
    knownIssues: [
      "Modified sine inverter can damage sensitive electronics — laptops, phone chargers, CPAP machines",
      "120W panel is inadequate for off-grid use",
      "100Ah AGM gives ~50Ah usable",
      "Projecta MPPT is a basic unit",
    ],
    commonUpgrades: [
      "Replace modified sine inverter with pure sine unit",
      "Upgrade to 200W panel",
      "Lithium battery swap",
      "Replace Projecta MPPT with Victron or Enerdrive",
    ],
    upgradeNotes: "The modified sine inverter is the most urgent fix — it can damage electronics. Do that before anything else.",
    communitySize: "medium",
  },
  {
    id: "new-age-mightyline-2022",
    brand: "New Age Caravans",
    model: "Mightyline",
    yearFrom: 2020,
    rigType: "caravan",
    country: ["AU"],
    description: "Popular mid-range caravan with decent factory electrical. 200Ah AGM and 200W panel as standard.",
    vehicleDefaults: {
      lengthM: 6.5, widthM: 2.4, heightM: 2.5, weightKg: 2200,
      panelMountType: "roof_fixed", roofMaterial: "fibreglass", hasSolarPrewire: true, maxRoofLoadKg: 80,
      gvmKg: null, payloadKg: 550, alternatorAmps: 120, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "garage",
    },
    factory: {
      voltage: 12,
      batteryAh: 100,
      batteryQty: 2,
      batteryChemistry: "agm",
      panelWatts: 200,
      panelQty: 1,
      mpptBrand: "Redarc",
      mpptModel: "SRPA0200",
      mpptMaxChargeA: 15,
      dcdcBrand: "Redarc",
      dcdcModel: "BCDC1225D",
      dcdcOutputA: 25,
      hasShorepower: true,
      hasMains240v: true,
      inverterBrand: "Redarc",
      inverterWatts: 1500,
      inverterType: "pure-sine",
    },
    knownIssues: [
      "200Ah AGM gives ~100Ah usable — adequate for 1-2 nights",
      "Single 200W panel can struggle in winter or cloudy conditions",
    ],
    commonUpgrades: [
      "Lithium swap for weight savings and more usable capacity",
      "Add second 200W panel",
      "Upgrade inverter to 2000W for induction cooktop",
    ],
    upgradeNotes: "Redarc ecosystem is solid. Battery chemistry is the main upgrade path.",
    communitySize: "medium",
  },
  {
    id: "lotus-freelander-2022",
    brand: "Lotus Caravans",
    model: "Freelander",
    yearFrom: 2019,
    rigType: "caravan",
    country: ["AU"],
    description: "Premium off-road caravan with serious factory electrical. Dual 120Ah AGM, 400W solar, and Victron throughout.",
    vehicleDefaults: {
      lengthM: 6.8, widthM: 2.5, heightM: 2.6, weightKg: 2800,
      panelMountType: "roof_fixed", roofMaterial: "composite", hasSolarPrewire: true, maxRoofLoadKg: 100,
      gvmKg: null, payloadKg: 650, alternatorAmps: 150, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "garage",
    },
    factory: {
      voltage: 12,
      batteryBrand: "Victron",
      batteryAh: 120,
      batteryQty: 2,
      batteryChemistry: "agm",
      panelBrand: "Victron",
      panelWatts: 200,
      panelQty: 2,
      mpptBrand: "Victron",
      mpptModel: "SmartSolar 100/30",
      mpptMaxChargeA: 30,
      dcdcBrand: "Victron",
      dcdcModel: "Orion-Tr Smart 12/12-30",
      dcdcOutputA: 30,
      hasShorepower: true,
      hasMains240v: true,
      inverterBrand: "Victron",
      inverterModel: "MultiPlus 12/2000",
      inverterWatts: 2000,
      inverterType: "inverter-charger",
      notes: "Full Victron ecosystem. MultiPlus handles both inverter and shore power charging. Premium build.",
    },
    knownIssues: [
      "240Ah AGM is heavy — lithium upgrade popular for weight-conscious tourers",
    ],
    commonUpgrades: [
      "Lithium swap — 200Ah LiFePO4 saves ~35kg",
      "Add Victron Cerbo GX for full monitoring",
    ],
    upgradeNotes: "Already a premium setup. Battery chemistry is the only meaningful upgrade.",
    communitySize: "small",
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// RVs / MOTORHOMES
// ─────────────────────────────────────────────────────────────────────────────

export const RV_MODELS: ManufacturerModel[] = [
  {
    id: "winnebago-freestar-2022",
    brand: "Winnebago",
    model: "Freestar",
    yearFrom: 2019,
    rigType: "rv",
    country: ["AU"],
    description: "Popular Australian motorhome. Factory electrical is adequate for powered sites but limited for serious off-grid.",
    vehicleDefaults: {
      lengthM: 7.5, widthM: 2.5, heightM: 3.2, weightKg: 4500,
      panelMountType: "roof_fixed", roofMaterial: "fibreglass", hasSolarPrewire: true, maxRoofLoadKg: 100,
      gvmKg: null, payloadKg: 800, alternatorAmps: 150, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "garage",
    },
    factory: {
      voltage: 12,
      batteryAh: 100,
      batteryQty: 2,
      batteryChemistry: "agm",
      panelWatts: 200,
      panelQty: 1,
      mpptBrand: "Enerdrive",
      mpptMaxChargeA: 20,
      dcdcBrand: "Enerdrive",
      dcdcOutputA: 40,
      hasShorepower: true,
      hasMains240v: true,
      inverterBrand: "Enerdrive",
      inverterWatts: 2000,
      inverterType: "inverter-charger",
      notes: "Shore power standard. 200Ah AGM gives ~100Ah usable. Roof AC unit creates shade on panels.",
    },
    knownIssues: [
      "Roof AC unit shades the factory panel — significant yield loss in summer when you need it most",
      "200Ah AGM is heavy and only gives ~100Ah usable",
      "Single 200W panel is undersized for serious off-grid",
    ],
    commonUpgrades: [
      "Lithium swap — 200Ah LiFePO4 saves weight and doubles usable capacity",
      "Add second panel on the other side of the AC unit",
      "Upgrade to 300Ah lithium for extended off-grid capability",
    ],
    upgradeNotes: "Map the AC unit shade carefully before adding panels. Lithium is the priority upgrade.",
    communitySize: "medium",
  },
  {
    id: "sunliner-holiday-2022",
    brand: "Sunliner",
    model: "Holiday",
    yearFrom: 2020,
    rigType: "rv",
    country: ["AU"],
    description: "Premium Australian motorhome with better factory electrical. Dual 120Ah AGM and 400W solar.",
    vehicleDefaults: {
      lengthM: 8.0, widthM: 2.5, heightM: 3.3, weightKg: 5000,
      panelMountType: "roof_fixed", roofMaterial: "fibreglass", hasSolarPrewire: true, maxRoofLoadKg: 120,
      gvmKg: null, payloadKg: 900, alternatorAmps: 150, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "garage",
    },
    factory: {
      voltage: 12,
      batteryBrand: "Victron",
      batteryAh: 120,
      batteryQty: 2,
      batteryChemistry: "agm",
      panelWatts: 200,
      panelQty: 2,
      mpptBrand: "Victron",
      mpptModel: "SmartSolar 100/30",
      mpptMaxChargeA: 30,
      dcdcBrand: "Victron",
      dcdcModel: "Orion-Tr Smart 12/12-30",
      dcdcOutputA: 30,
      hasShorepower: true,
      hasMains240v: true,
      inverterBrand: "Victron",
      inverterModel: "MultiPlus 12/3000",
      inverterWatts: 3000,
      inverterType: "inverter-charger",
      notes: "Full Victron ecosystem. 3000W MultiPlus handles AC loads including air conditioning.",
    },
    knownIssues: [
      "240Ah AGM is heavy — lithium upgrade popular",
    ],
    commonUpgrades: [
      "Lithium swap",
      "Add Victron Cerbo GX for monitoring",
      "Add third panel",
    ],
    upgradeNotes: "Already a premium setup. Battery chemistry is the main upgrade.",
    communitySize: "small",
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// SLIDE-ON CAMPERS
// ─────────────────────────────────────────────────────────────────────────────

export const SLIDE_ON_MODELS: ManufacturerModel[] = [
  {
    id: "bundutec-bushtrekka-2021",
    brand: "Bundutec",
    model: "Bushtrekka",
    yearFrom: 2019,
    rigType: "slide_on",
    country: ["AU", "ZA"],
    description: "South African-designed slide-on camper popular in Australia. Compact but capable factory electrical.",
    vehicleDefaults: {
      lengthM: 3.2, widthM: 1.8, heightM: 1.4, weightKg: 600,
      panelMountType: "roof_fixed", roofMaterial: "aluminium", hasSolarPrewire: false, maxRoofLoadKg: 30,
      gvmKg: null, payloadKg: 200, alternatorAmps: 80, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "rear_bumper",
    },
    factory: {
      voltage: 12,
      batteryAh: 100,
      batteryQty: 1,
      batteryChemistry: "agm",
      panelWatts: 160,
      panelQty: 1,
      mpptBrand: "Victron",
      mpptModel: "SmartSolar 75/15",
      mpptMaxChargeA: 15,
      dcdcBrand: "Redarc",
      dcdcModel: "BCDC1225",
      dcdcOutputA: 25,
      hasShorepower: false,
      hasMains240v: false,
    },
    knownIssues: [
      "100Ah AGM gives ~50Ah usable — tight for overnight fridge use",
      "No shore power from factory",
      "Weight constraints limit battery upgrade options",
    ],
    commonUpgrades: [
      "Lithium swap — weight savings are critical in a slide-on",
      "Upgrade to 200W panel",
    ],
    upgradeNotes: "Weight is the key constraint in a slide-on. Lithium saves ~15kg vs AGM — that matters for payload.",
    communitySize: "small",
  },
  {
    id: "hawk-campers-2022",
    brand: "Hawk Campers",
    model: "Hawk 1200",
    yearFrom: 2020,
    rigType: "slide_on",
    country: ["AU"],
    description: "Australian-made slide-on with a focus on off-road capability. Factory electrical is basic.",
    vehicleDefaults: {
      lengthM: 3.0, widthM: 1.8, heightM: 1.3, weightKg: 500,
      panelMountType: "roof_fixed", roofMaterial: "aluminium", hasSolarPrewire: false, maxRoofLoadKg: 25,
      gvmKg: null, payloadKg: 180, alternatorAmps: 80, alternatorType: "standard", engineType: "diesel",
      batteryBoxLocation: "side_locker",
    },
    factory: {
      voltage: 12,
      batteryAh: 100,
      batteryQty: 1,
      batteryChemistry: "agm",
      panelWatts: 120,
      panelQty: 1,
      mpptBrand: "Redarc",
      mpptMaxChargeA: 10,
      dcdcBrand: "Redarc",
      dcdcModel: "BCDC1225",
      dcdcOutputA: 25,
      hasShorepower: false,
      hasMains240v: false,
    },
    knownIssues: [
      "120W panel is undersized",
      "100Ah AGM is marginal for overnight use",
    ],
    commonUpgrades: [
      "Lithium swap",
      "Upgrade to 160W panel",
    ],
    upgradeNotes: "Basic but functional. Lithium and a bigger panel are the priority upgrades.",
    communitySize: "small",
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// ALL MODELS — combined lookup
// ─────────────────────────────────────────────────────────────────────────────

export const ALL_MANUFACTURER_MODELS: ManufacturerModel[] = [
  ...CAMPER_TRAILER_MODELS,
  ...CARAVAN_MODELS,
  ...RV_MODELS,
  ...SLIDE_ON_MODELS,
];

export const BRANDS_BY_TYPE: Record<string, string[]> = {
  camper_trailer: ["Bushwakka", "Trakmaster", "MDC", "Patriot Campers", "Conqueror", "Cub Campers", "Kakadu Caravans", "Mars Campers", "Ironman 4x4", "Oz Tent"],
  caravan: ["Jayco", "Coromal", "New Age Caravans", "Lotus Caravans", "Regent", "Avida", "Roadstar", "Jurgens", "Snowy River", "Goldstream"],
  rv: ["Winnebago", "Sunliner", "Avida", "Maui", "Britz", "Apollo", "Talvor", "Horizon"],
  slide_on: ["Bundutec", "Hawk Campers", "Tray Mate", "Alu-Cab", "Hannibal"],
  rooftop_tent_rig: ["ARB", "Tepui", "iKamper", "Roofnest", "Smittybilt"],
};

export function getModelsByBrand(brand: string): ManufacturerModel[] {
  return ALL_MANUFACTURER_MODELS.filter((m) => m.brand.toLowerCase() === brand.toLowerCase());
}

export function getModelById(id: string): ManufacturerModel | undefined {
  return ALL_MANUFACTURER_MODELS.find((m) => m.id === id);
}

export function getModelsByType(rigType: ManufacturerModel["rigType"]): ManufacturerModel[] {
  return ALL_MANUFACTURER_MODELS.filter((m) => m.rigType === rigType);
}

export function getBrandsForTypeAndRegion(rigType: string, countryCode: string): string[] {
  const models = ALL_MANUFACTURER_MODELS.filter(
    (m) => m.rigType === rigType && m.country.includes(countryCode)
  );
  return [...new Set(models.map((m) => m.brand))];
}

export function buildWattManufacturerContext(model: ManufacturerModel): string {
  const f = model.factory;
  const totalAh = f.batteryAh * f.batteryQty;
  const usableAh = f.batteryChemistry === "agm" || f.batteryChemistry === "lead-acid"
    ? Math.round(totalAh * 0.5)
    : Math.round(totalAh * 0.95);
  const totalSolarW = f.panelWatts * f.panelQty;

  let ctx = `\nMANUFACTURER RIG CONTEXT:`;
  ctx += `\n  Brand: ${model.brand}`;
  ctx += `\n  Model: ${model.model}`;
  ctx += `\n  Year range: ${model.yearFrom}${model.yearTo ? `–${model.yearTo}` : "+"}`;
  ctx += `\n  Type: ${model.rigType.replace("_", " ")}`;
  ctx += `\n  Description: ${model.description}`;
  ctx += `\n\nFACTORY ELECTRICAL SPEC:`;
  ctx += `\n  System voltage: ${f.voltage}V`;
  ctx += `\n  Battery: ${totalAh}Ah ${f.batteryChemistry.toUpperCase()}${f.batteryBrand ? ` (${f.batteryBrand})` : ""} — ${usableAh}Ah usable`;
  ctx += `\n  Solar: ${totalSolarW}W (${f.panelQty}x ${f.panelWatts}W)${f.panelBrand ? ` — ${f.panelBrand}` : ""}`;
  if (f.mpptBrand || f.mpptModel) ctx += `\n  MPPT: ${[f.mpptBrand, f.mpptModel].filter(Boolean).join(" ")}${f.mpptMaxChargeA ? ` — ${f.mpptMaxChargeA}A` : ""}`;
  if (f.dcdcBrand || f.dcdcModel) ctx += `\n  DC-DC: ${[f.dcdcBrand, f.dcdcModel].filter(Boolean).join(" ")}${f.dcdcOutputA ? ` — ${f.dcdcOutputA}A` : ""}`;
  if (f.inverterBrand || f.inverterWatts) ctx += `\n  Inverter: ${[f.inverterBrand, f.inverterModel].filter(Boolean).join(" ")}${f.inverterWatts ? ` — ${f.inverterWatts}W ${f.inverterType || ""}` : ""}`;
  ctx += `\n  Shore power: ${f.hasShorepower ? "Yes" : "No"}`;
  ctx += `\n  240V mains: ${f.hasMains240v ? "Yes" : "No"}`;
  if (f.notes) ctx += `\n  Factory notes: ${f.notes}`;

  ctx += `\n\nKNOWN FACTORY ISSUES (${model.knownIssues.length}):`;
  model.knownIssues.forEach((issue, i) => { ctx += `\n  ${i + 1}. ${issue}`; });

  ctx += `\n\nCOMMON UPGRADES (in priority order):`;
  model.commonUpgrades.forEach((upgrade, i) => { ctx += `\n  ${i + 1}. ${upgrade}`; });

  ctx += `\n\nUPGRADE GUIDANCE: ${model.upgradeNotes}`;

  ctx += `\n\nWATT GUIDANCE FOR THIS RIG:`;
  ctx += `\n- This is a pre-built rig — the user didn't design the electrical system, they inherited it`;
  ctx += `\n- Reference the factory specs above when answering questions about their system`;
  ctx += `\n- Proactively mention known issues when relevant to their question`;
  ctx += `\n- When they ask "what should I upgrade?" — use the common upgrades list above in priority order`;
  ctx += `\n- Be specific: "Your factory ${f.batteryChemistry.toUpperCase()} gives you ${usableAh}Ah usable" not generic battery advice`;
  ctx += `\n- If they haven't entered their components yet, use the factory spec as the baseline`;

  return ctx;
}
