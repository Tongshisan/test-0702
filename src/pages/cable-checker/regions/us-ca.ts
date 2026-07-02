// ── US/CA Region — Ancor Marine Grade Tinned Copper Battery Cable ────────────
//
// Source: Ancor Marine Grade product specifications + ABYC E-11 ampacity table
// URL: https://www.ancorproducts.com/wire-cable/
// Data accessed: June 2026
//
// Ampacity values are Ancor's published ABYC E-11 ratings for 105°C dry /
// 75°C wet insulation, at 30°C ambient. Inside/outside engine space columns
// are published separately per ABYC.
//
// Fuse data: Littelfuse (Class T JLLN, MIDI 498) + Bussmann/Eaton (Class T JJN,
// ANL) + Blue Sea Systems (DC circuit breakers).

import type {
  RegionCableManifest,
  ManufacturerCableSize,
  ManufacturerFuseData,
  RegionInstallMethod,
  RegionInsulationType,
  ManufacturerDerating,
  DataSource,
} from "./types";

// ── Cable source ──────────────────────────────────────────────────────────────
const ANCOR_SOURCE: DataSource = {
  manufacturer: "Ancor Marine",
  productLine: "Marine Grade Tinned Copper Battery Cable (AWG sizing)",
  standard: "ABYC E-11 @ 30°C ambient, UL 1426, 105°C dry / 75°C wet",
  specUrl: "https://www.ancorproducts.com/wire-cable/",
  dateAccessed: "2026-06",
};

// ── Cable sizes — Ancor published ABYC E-11 ampacity ─────────────────────────
// "ampsFreeAir" = ABYC "Outside Engine Space" column
// "ampsEngineBay" = ABYC "Inside Engine Space" column
// Resistance values: standard annealed copper at 75°C operating temp
export const ANCOR_CABLE_SIZES: ManufacturerCableSize[] = [
  {
    nativeSize: "18 AWG",
    sizingSystem: "AWG",
    mm2Approx: 0.82,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 15,
    ampsEngineBay: 10,
    resistanceOhmPerM: 0.0255,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "16 AWG",
    sizingSystem: "AWG",
    mm2Approx: 1.31,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 20,
    ampsEngineBay: 15,
    resistanceOhmPerM: 0.0160,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "14 AWG",
    sizingSystem: "AWG",
    mm2Approx: 2.08,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 25,
    ampsEngineBay: 20,
    resistanceOhmPerM: 0.0101,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "12 AWG",
    sizingSystem: "AWG",
    mm2Approx: 3.31,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 30,
    ampsEngineBay: 25,
    resistanceOhmPerM: 0.00635,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "10 AWG",
    sizingSystem: "AWG",
    mm2Approx: 5.26,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 50,
    ampsEngineBay: 40,
    resistanceOhmPerM: 0.00399,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "8 AWG",
    sizingSystem: "AWG",
    mm2Approx: 8.37,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 80,
    ampsEngineBay: 60,
    resistanceOhmPerM: 0.00251,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "6 AWG",
    sizingSystem: "AWG",
    mm2Approx: 13.3,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 100,
    ampsEngineBay: 80,
    resistanceOhmPerM: 0.00158,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "4 AWG",
    sizingSystem: "AWG",
    mm2Approx: 21.1,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 130,
    ampsEngineBay: 100,
    resistanceOhmPerM: 0.000993,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "2 AWG",
    sizingSystem: "AWG",
    mm2Approx: 33.6,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 175,
    ampsEngineBay: 135,
    resistanceOhmPerM: 0.000624,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "1 AWG",
    sizingSystem: "AWG",
    mm2Approx: 42.4,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 200,
    ampsEngineBay: 155,
    resistanceOhmPerM: 0.000495,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "1/0 AWG",
    sizingSystem: "AWG",
    mm2Approx: 53.5,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 230,
    ampsEngineBay: 180,
    resistanceOhmPerM: 0.000392,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "2/0 AWG",
    sizingSystem: "AWG",
    mm2Approx: 67.4,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 265,
    ampsEngineBay: 210,
    resistanceOhmPerM: 0.000311,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "3/0 AWG",
    sizingSystem: "AWG",
    mm2Approx: 85.0,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 305,
    ampsEngineBay: 240,
    resistanceOhmPerM: 0.000247,
    source: ANCOR_SOURCE,
  },
  {
    nativeSize: "4/0 AWG",
    sizingSystem: "AWG",
    mm2Approx: 107.2,
    conductorMaterial: "Tinned Copper (Type 3 stranding)",
    insulationType: "PVC 105°C dry / 75°C wet",
    ampsFreeAir: 360,
    ampsEngineBay: 280,
    resistanceOhmPerM: 0.000196,
    source: ANCOR_SOURCE,
  },
];

// ── Temperature derating — ABYC E-11 ─────────────────────────────────────────
export const ANCOR_TEMP_DERATING: ManufacturerDerating = {
  source: {
    manufacturer: "Ancor Marine / ABYC",
    productLine: "Marine Grade Battery Cable",
    standard: "ABYC E-11 temperature correction factors (105°C insulation)",
    specUrl: "https://www.ancorproducts.com/wire-cable/",
    dateAccessed: "2026-06",
  },
  entries: [
    { ambientC: 30, factor: 1.00 },
    { ambientC: 40, factor: 0.91 },
    { ambientC: 50, factor: 0.82 },
    { ambientC: 60, factor: 0.71 },
    { ambientC: 70, factor: 0.58 },
  ],
  note: "Ancor cable rated 105°C dry / 75°C wet. ABYC E-11 correction factors above are for 105°C-rated insulation. For wet locations (bilge, exposed deck), use 75°C column ratings.",
};

// ── Installation methods — ABYC E-11 + NEC ───────────────────────────────────
export const US_INSTALL_METHODS: RegionInstallMethod[] = [
  {
    id: "free-air",
    label: "Free Air",
    shortLabel: "Free air",
    icon: "ri-cloud-windy-line",
    deratingFactor: 1.0,
    description: "Single cable run in open air with good ventilation on all sides.",
    example: "Exposed cable tray, open-frame run along RV frame rail, cable hanging freely.",
    standardRef: "ABYC E-11 Table XI — single conductor, outside engine space",
  },
  {
    id: "conduit",
    label: "In Conduit / Raceway",
    shortLabel: "In conduit",
    icon: "ri-git-branch-line",
    deratingFactor: 0.80,
    description: "Cable enclosed in conduit or cable raceway. Up to 3 current-carrying conductors.",
    example: "PVC conduit through RV wall, flexible conduit under chassis, cable raceway along interior.",
    warning: "4-6 conductors: derate to 0.70. 7-9: derate to 0.60 per NEC Table 310.15(B)(3)(a).",
    standardRef: "NEC Table 310.15(B)(3)(a) — 3 conductors in raceway",
  },
  {
    id: "bundled",
    label: "Bundled / Clipped",
    shortLabel: "Bundled",
    icon: "ri-stack-line",
    deratingFactor: 0.70,
    description: "Multiple cables bundled together. 4-6 current-carrying conductors in a bundle.",
    example: "Cable loom, zip-tied bundle along RV frame, cables clipped flat to surface.",
    warning: "ABYC requires bundling derating for more than 2 conductors. This is the most common installation in RV and van builds.",
    standardRef: "ABYC E-11 §11.14.3 — bundled conductors",
  },
  {
    id: "engine-bay",
    label: "Engine Bay / High Temp",
    shortLabel: "Engine bay",
    icon: "ri-temp-hot-line",
    deratingFactor: 0.60,
    description: "Cable runs through or near engine compartment. Uses ABYC 'Inside Engine Space' ampacity column.",
    example: "Alternator charging cables, starter cables, DC-DC charger input near engine.",
    warning: "Ancor's inside engine space ratings assume 50°C+ ambient. For engine compartments near exhaust, derate further using the temp correction table.",
    standardRef: "ABYC E-11 Table XI — inside engine space column",
  },
  {
    id: "insulation",
    label: "Buried in Insulation",
    shortLabel: "In insulation",
    icon: "ri-home-4-line",
    deratingFactor: 0.50,
    description: "Cable routed through or behind thermal insulation where heat cannot dissipate.",
    example: "Cable through spray foam, behind RV wall insulation panels, inside insulated roof.",
    warning: "Worst case for heat dissipation. ABYC does not specifically address buried-in-insulation — use 0.50 factor as conservative engineering practice.",
    standardRef: "NEC 310.15(B)(2) ambient temp correction, worst-case installation",
  },
];

// ── Insulation types ─────────────────────────────────────────────────────────
export const US_INSULATION_TYPES: RegionInsulationType[] = [
  {
    id: "pvc",
    label: "PVC (Standard)",
    tempRating: "105°C dry / 75°C wet",
    description: "Ancor's proprietary premium vinyl insulation. UV, salt water, battery acid, and oil resistant.",
    bestFor: "General DC wiring, protected interior runs",
    caution: "Wet location rating drops to 75°C. Not for continuous engine bay use near exhaust.",
    availableInRegion: true,
  },
  {
    id: "xlpe",
    label: "XLPE / Cross-Linked",
    tempRating: "125°C dry",
    description: "Cross-linked polyethylene. Higher continuous temperature rating than standard PVC.",
    bestFor: "Engine bay runs, high-current battery cables, high-heat environments",
    isRecommended: true,
    availableInRegion: true,
  },
  {
    id: "tinned-marine",
    label: "Tinned Marine (Ancor)",
    tempRating: "105°C dry / 75°C wet",
    description: "All Ancor Marine Grade cable is tinned. This is the default for US marine/RV cable.",
    bestFor: "Marine, coastal, high-humidity, salt-exposure environments",
    caution: "Non-tinned copper is not recommended for marine or RV use — corrosion at terminals is common.",
    isRecommended: true,
    availableInRegion: true,
  },
  {
    id: "lszh",
    label: "LSZH",
    tempRating: "90°C",
    description: "Low Smoke Zero Halogen. Limited availability in AWG marine battery cable sizes.",
    bestFor: "Enclosed living spaces, commercial passenger vehicles",
    caution: "May need special order in marine AWG sizes. Check with Ancor for LSZH options.",
    availableInRegion: false,
  },
];

// ── Fuse sizes ───────────────────────────────────────────────────────────────
export const US_FUSE_SIZES = [5, 7.5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200, 225, 250, 300, 350, 400];

// ── Fuse types — Littelfuse + Bussmann/Eaton ─────────────────────────────────
const LITTELFUSE_URL: Pick<DataSource, "specUrl"> = {
  specUrl: "https://www.littelfuse.com/products/fuses/industrial-power-fuses/class-t-fuses/jlln",
};

const BUSSMANN_URL: Pick<DataSource, "specUrl"> = {
  specUrl: "https://www.eaton.com/us/en-us/products/electrical-circuit-protection/bussmann-series-fuses.html",
};

export const US_FUSE_TYPES: ManufacturerFuseData[] = [
  {
    type: "Blade Fuse (ATO/ATC)",
    manufacturerModel: "Littelfuse ATO / Bussmann ATC",
    icon: "ri-plug-line",
    ampRange: "1–40A",
    voltageRating: "32V DC",
    interruptRatingDC: "1kA",
    whenToUse: "Small branch circuits — 12V accessories, LED lighting, small electronics.",
    caution: "Never use in main battery cables. Plastic housing can melt if undersized.",
    pros: ["Universally available at any US auto parts store", "Easy roadside replacement", "Colour-coded by amp rating"],
    maxAmpsForRecommendation: 30,
    source: {
      manufacturer: "Littelfuse / Bussmann",
      productLine: "ATO/ATC Blade Fuses",
      standard: "SAE J1284, ISO 8820-3",
      ...LITTELFUSE_URL,
      dateAccessed: "2026-06",
    },
  },
  {
    type: "MIDI Fuse",
    manufacturerModel: "Littelfuse 498 Series",
    icon: "ri-flashlight-line",
    ampRange: "30–200A",
    voltageRating: "32V DC",
    interruptRatingDC: "2kA",
    whenToUse: "Branch circuits for MPPT solar chargers, DC-DC chargers, small inverters up to ~1000W.",
    caution: "150A+ MIDI fuses: use for short-circuit protection only. Ensure holder is rated for the fuse. Littelfuse 498 series has 2kA DC interrupt — not for main battery cables.",
    pros: ["Compact bolt-down with clear inspection window", "Time-delay handles charger inrush", "RoHS compliant, wide temp range (-40°C to +125°C)"],
    maxAmpsForRecommendation: 80,
    source: {
      manufacturer: "Littelfuse",
      productLine: "498 Series MIDI Bolt-Down Fuse",
      standard: "ISO 8820-5, RoHS",
      ...LITTELFUSE_URL,
      dateAccessed: "2026-06",
    },
  },
  {
    type: "Mega Fuse",
    manufacturerModel: "Littelfuse Mega / Bussmann",
    icon: "ri-shield-star-line",
    ampRange: "40–250A",
    voltageRating: "32V DC",
    interruptRatingDC: "2kA",
    whenToUse: "Mid-to-high current DC circuits — inverters up to ~2000W, large MPPT arrays, DC distribution. Main battery cables on AGM/lead-acid.",
    caution: "2kA DC interrupt is insufficient for lithium main battery cables. Use Class T instead. Mega fuses are fine for branch circuits on any chemistry.",
    pros: ["Widely available at US auto/marine stores", "Affordable", "Good for AGM main cables and lithium branch circuits"],
    maxAmpsForRecommendation: 150,
    source: {
      manufacturer: "Littelfuse / Bussmann",
      productLine: "Mega Bolt-Down Fuse",
      standard: "ISO 8820-5",
      ...LITTELFUSE_URL,
      dateAccessed: "2026-06",
    },
  },
  {
    type: "ANL Fuse",
    manufacturerModel: "Bussmann ANL / Blue Sea Systems",
    icon: "ri-shield-line",
    ampRange: "35–750A",
    voltageRating: "32V DC (standard), 80V DC (high-voltage ANL)",
    interruptRatingDC: "2.7kA",
    whenToUse: "Main battery cables on AGM/lead-acid. Branch circuits for large inverters. Widely used in marine electrical panels.",
    caution: "~2.7kA DC interrupt is insufficient for lithium main battery cables. Use Class T instead. Verify ANL holder quality — cheap holders can melt.",
    pros: ["Standard in US marine electrical panels (Blue Sea Systems)", "Available in high amp ranges up to 750A", "Inspection window for visual check"],
    maxAmpsForRecommendation: 200,
    source: {
      manufacturer: "Eaton Bussmann / Blue Sea Systems",
      productLine: "ANL Fuse",
      standard: "UL 248, ABYC E-11",
      ...BUSSMANN_URL,
      dateAccessed: "2026-06",
    },
  },
  {
    type: "Class T Fuse",
    manufacturerModel: "Littelfuse JLLN / Bussmann JJN",
    icon: "ri-shield-check-line",
    ampRange: "1–1200A",
    voltageRating: "160V DC (1-60A) / 125V DC (70-1200A) — Littelfuse JLLN",
    interruptRatingDC: "20kA (35A+) / 50kA (1-30A)",
    whenToUse: "Main battery cables on lithium (LiFePO4) systems. Large inverters 2000W+. Any main cable where short-circuit current could exceed 2kA.",
    caution: "Mandatory for lithium main battery cables per ABYC E-11. Do NOT substitute with ANL or Mega on lithium main cables — the interrupt rating difference (2kA vs 20kA) is critical for safely clearing a lithium short-circuit.",
    pros: ["200kA AC / 20kA DC interrupt rating — safely clears lithium faults", "Fast-acting — protects BMS and wiring", "Compact — ~1/3 size of equivalent Class R", "UL Listed (E81895), CSA Certified (LR29862)", "Available 1-1200A"],
    maxAmpsForRecommendation: 400,
    source: {
      manufacturer: "Littelfuse / Eaton Bussmann",
      productLine: "JLLN / JJN Series Class T Fuse",
      standard: "UL 248-15 Class T, UL Listed, CSA Certified, RoHS",
      ...LITTELFUSE_URL,
      dateAccessed: "2026-06",
    },
  },
  {
    type: "DC Circuit Breaker",
    manufacturerModel: "Blue Sea Systems / Bussmann",
    icon: "ri-toggle-line",
    ampRange: "10–200A",
    voltageRating: "48V DC (Blue Sea), 125V DC (Bussmann hydraulic-magnetic)",
    interruptRatingDC: "3kA–5kA (varies by model — check datasheet)",
    whenToUse: "Resettable protection — solar input isolators, DC distribution panels, windlasses, thrusters.",
    caution: "MUST use DC-rated breakers. AC breakers will NOT extinguish a DC arc. Verify DC voltage rating and interrupt capacity before purchase.",
    pros: ["Resettable — no spare fuse needed", "Doubles as isolator switch (Blue Sea)", "Hydraulic-magnetic options don't derate with temperature"],
    source: {
      manufacturer: "Blue Sea Systems / Eaton Bussmann",
      productLine: "DC Circuit Breaker",
      standard: "UL 489, ABYC E-11, IEC 60947-2",
      ...BUSSMANN_URL,
      dateAccessed: "2026-06",
    },
  },
];

// ── Region manifest ──────────────────────────────────────────────────────────
export const US_CA_MANIFEST: RegionCableManifest = {
  regionCode: "US",
  displayName: "United States & Canada",
  sizingSystem: "AWG",
  standards: [
    "ABYC E-11 — AC and DC Electrical Systems on Boats",
    "UL 1426 — Cables for Boats",
    "NEC Article 310 — Conductors for General Wiring",
    "US Coast Guard Charter Boat (CFR 46 Subchapter T)",
  ],
  cables: ANCOR_CABLE_SIZES,
  cableSource: ANCOR_SOURCE,
  tempDerating: ANCOR_TEMP_DERATING,
  installMethods: US_INSTALL_METHODS,
  insulationTypes: US_INSULATION_TYPES,
  fuseSizes: US_FUSE_SIZES,
  fuseTypes: US_FUSE_TYPES,
  fuseDefaultSource: {
    manufacturer: "Littelfuse / Eaton Bussmann",
    productLine: "Industrial & Automotive Fuses",
    standard: "UL 248, ABYC E-11, ISO 8820",
    specUrl: "https://www.littelfuse.com",
    dateAccessed: "2026-06",
  },
  maxVoltageDropPct: 3,
};