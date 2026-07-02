// ── EU/UK Region — IEC 60364-5-52 Cable Sizing ───────────────────────────────
//
// Unlike AU and US markets where one manufacturer dominates, the EU market
// has multiple manufacturers (Nexans, Prysmian, LAPP, Helukabel) producing to
// IEC standards. Cable sizing follows IEC mm² with ampacity from IEC 60364-5-52.
//
// Primary data source: IEC 60364-5-52 Table B.52.4 (PVC 70°C) and Table B.52.5
// (XLPE 90°C), two loaded conductors in free air at 30°C ambient.
//
// For battery/DC applications specifically, the relevant product lines are:
//   - Nexans H07V-K (PVC 70°C) — general flexible DC
//   - Prysmian H07RN-F (rubber 60°C) — heavy-duty flexible
//   - LAPP Ölflex Battery Cable (XLPE 90°C) — dedicated DC battery cable
//   - Helukabel Solarflex / Batflex (XLPE 90°C) — solar & battery
//
// Fuse data: DIN NH fuses (Mersen, SIBA, Jean Müller) per IEC 60269-2.
// For lithium main battery cables, NH gG fuses with verified DC rating
// at system voltage are the EU equivalent of Class T.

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
const IEC_SOURCE: DataSource = {
  manufacturer: "IEC 60364-5-52 (multiple manufacturers: Nexans, Prysmian, LAPP, Helukabel)",
  productLine: "H07V-K / H07RN-F / Battery Cable (IEC mm² sizing)",
  standard: "IEC 60364-5-52 Tables B.52.4 (PVC 70°C) & B.52.5 (XLPE 90°C), 2 loaded conductors, free air @ 30°C",
  specUrl: "https://www.nexans.com/en/products/industrial/energy/flexible-cables.html",
  dateAccessed: "2026-06",
};

// ── Cable sizes — IEC 60364-5-52 free-air ampacity ──────────────────────────
// "ampsFreeAir" = Table B.52.5 (XLPE 90°C), 2 conductors, free air @ 30°C
// "ampsEngineBay" = not separately published in IEC for battery cable;
//   use installation method "conduit" or apply temperature derating instead.
// PVC values included for reference in the label.
// Resistance: standard annealed copper at 75°C operating temp
export const IEC_CABLE_SIZES: ManufacturerCableSize[] = [
  {
    nativeSize: "1.5mm²",
    sizingSystem: "mm²",
    mm2Approx: 1.5,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 22,
    resistanceOhmPerM: 0.0140,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "2.5mm²",
    sizingSystem: "mm²",
    mm2Approx: 2.5,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 31,
    resistanceOhmPerM: 0.00840,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "4mm²",
    sizingSystem: "mm²",
    mm2Approx: 4.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 41,
    resistanceOhmPerM: 0.00525,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "6mm²",
    sizingSystem: "mm²",
    mm2Approx: 6.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 52,
    resistanceOhmPerM: 0.00350,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "10mm²",
    sizingSystem: "mm²",
    mm2Approx: 10.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 72,
    resistanceOhmPerM: 0.00210,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "16mm²",
    sizingSystem: "mm²",
    mm2Approx: 16.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 97,
    resistanceOhmPerM: 0.00131,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "25mm²",
    sizingSystem: "mm²",
    mm2Approx: 25.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 128,
    resistanceOhmPerM: 0.000839,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "35mm²",
    sizingSystem: "mm²",
    mm2Approx: 35.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 159,
    resistanceOhmPerM: 0.000599,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "50mm²",
    sizingSystem: "mm²",
    mm2Approx: 50.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 192,
    resistanceOhmPerM: 0.000419,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "70mm²",
    sizingSystem: "mm²",
    mm2Approx: 70.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 244,
    resistanceOhmPerM: 0.000300,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "95mm²",
    sizingSystem: "mm²",
    mm2Approx: 95.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 295,
    resistanceOhmPerM: 0.000221,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "120mm²",
    sizingSystem: "mm²",
    mm2Approx: 120.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 342,
    resistanceOhmPerM: 0.000175,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "150mm²",
    sizingSystem: "mm²",
    mm2Approx: 150.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 394,
    resistanceOhmPerM: 0.000140,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "185mm²",
    sizingSystem: "mm²",
    mm2Approx: 185.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 450,
    resistanceOhmPerM: 0.000113,
    source: IEC_SOURCE,
  },
  {
    nativeSize: "240mm²",
    sizingSystem: "mm²",
    mm2Approx: 240.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "PVC 70°C / XLPE 90°C",
    ampsFreeAir: 527,
    resistanceOhmPerM: 0.000087,
    source: IEC_SOURCE,
  },
];

// ── Temperature derating — IEC 60364-5-52 ────────────────────────────────────
export const IEC_TEMP_DERATING: ManufacturerDerating = {
  source: {
    manufacturer: "IEC 60364-5-52",
    productLine: "XLPE 90°C insulated cable",
    standard: "IEC 60364-5-52 Table B.52.14 — correction factors for ambient temp (90°C insulation)",
    specUrl: "https://webstore.iec.ch/publication/1878",
    dateAccessed: "2026-06",
  },
  entries: [
    { ambientC: 30, factor: 1.00 },
    { ambientC: 35, factor: 0.96 },
    { ambientC: 40, factor: 0.91 },
    { ambientC: 45, factor: 0.87 },
    { ambientC: 50, factor: 0.82 },
    { ambientC: 55, factor: 0.76 },
    { ambientC: 60, factor: 0.71 },
    { ambientC: 65, factor: 0.65 },
    { ambientC: 70, factor: 0.58 },
  ],
  note: "For PVC 70°C insulation, use more aggressive derating: 40°C = 0.87, 50°C = 0.71, 60°C = 0.50.",
};

// ── Installation methods — IEC 60364-5-52 ────────────────────────────────────
export const EU_INSTALL_METHODS: RegionInstallMethod[] = [
  {
    id: "free-air",
    label: "Free Air",
    shortLabel: "Free air",
    icon: "ri-cloud-windy-line",
    deratingFactor: 1.0,
    description: "Single cable on perforated cable tray or cleats. Method F per IEC 60364-5-52.",
    example: "Cable on perforated tray, cleated to wall with air gap, suspended cable run.",
    standardRef: "IEC 60364-5-52 Installation Method F — single-core in free air",
  },
  {
    id: "conduit",
    label: "In Conduit / Trunking",
    shortLabel: "In conduit",
    icon: "ri-git-branch-line",
    deratingFactor: 0.80,
    description: "Cable in conduit or cable trunking on a wall. Method B1/B2 per IEC 60364-5-52.",
    example: "PVC conduit on wall, metal trunking along interior, flexible conduit in vehicle.",
    warning: "More than 3 circuits: derate per IEC Table B.52.17 (grouping factors). 3 circuits = 0.70.",
    standardRef: "IEC 60364-5-52 Method B1 — single-core in conduit on wall",
  },
  {
    id: "bundled",
    label: "Bundled / Clipped",
    shortLabel: "Bundled",
    icon: "ri-stack-line",
    deratingFactor: 0.70,
    description: "Multiple cables bundled together or clipped in direct contact. Method C per IEC.",
    example: "Cable loom, cables clipped flat to surface, multi-core bundles.",
    warning: "This is the most common installation in campervans and cabin builds. IEC grouping factors apply. 4 circuits bundled: 0.70. 6 circuits: 0.60.",
    standardRef: "IEC 60364-5-52 Table B.52.17 — grouping correction factors, 4 circuits",
  },
  {
    id: "engine-bay",
    label: "Engine Bay / High Temp",
    shortLabel: "Engine bay",
    icon: "ri-temp-hot-line",
    deratingFactor: 0.60,
    description: "Cable run in engine compartment at sustained 60°C+ ambient. Apply temperature correction on top of installation method.",
    example: "Alternator cables, starter cables, DC-DC charger input from vehicle alternator.",
    warning: "At 60°C ambient, XLPE derates to 0.71. Combined with conduit (0.80) = 0.57. Use 0.60 as practical combined factor. Consider high-temperature silicone cable for engine bay.",
    standardRef: "IEC 60364-5-52 Table B.52.14 temp correction + Method B1 conduit",
  },
  {
    id: "insulation",
    label: "Buried in Insulation",
    shortLabel: "In insulation",
    icon: "ri-home-4-line",
    deratingFactor: 0.50,
    description: "Cable surrounded by thermal insulation material. Method A per IEC.",
    example: "Cable through spray foam, behind mineral wool, inside insulated wall cavity.",
    warning: "Worst case — IEC Method A (insulated wall). At 50°C+ inside insulation with XLPE, combined derating can reach 0.40. Always upsize.",
    standardRef: "IEC 60364-5-52 Method A — insulated wall, combined with temp correction",
  },
];

// ── Insulation types ─────────────────────────────────────────────────────────
export const EU_INSULATION_TYPES: RegionInsulationType[] = [
  {
    id: "pvc",
    label: "PVC (H07V-K)",
    tempRating: "70°C",
    description: "Standard flexible PVC cable to EN 50525-2-31. Widely available, affordable.",
    bestFor: "Budget builds, protected indoor runs, general DC wiring",
    caution: "70°C max — derates heavily in warm environments. Not for engine bays. Use XLPE for battery cables.",
    availableInRegion: true,
  },
  {
    id: "xlpe",
    label: "XLPE (90°C Battery Cable)",
    tempRating: "90°C",
    description: "Cross-linked polyethylene — standard for dedicated battery cable in EU. LAPP Ölflex, Helukabel Batflex.",
    bestFor: "Battery cables, engine bay runs, high-current DC circuits — the standard choice for van/RV builds",
    isRecommended: true,
    availableInRegion: true,
  },
  {
    id: "tinned-marine",
    label: "Tinned Marine",
    tempRating: "90°C",
    description: "Tinned copper conductors for corrosion resistance. Less common as standard in EU — usually special order.",
    bestFor: "Marine, coastal, high-humidity installations",
    caution: "Premium option in EU market. Most standard EU battery cable uses bare copper Class 5.",
    availableInRegion: false,
  },
  {
    id: "lszh",
    label: "LSZH / HFFR",
    tempRating: "90°C",
    description: "Low Smoke Zero Halogen (Halogen-Free Flame Retardant). Required by EU CPR for certain installations. Widely available.",
    bestFor: "Enclosed living spaces, passenger vehicles, public transport — compliance-driven applications",
    isRecommended: true,
    availableInRegion: true,
  },
];

// ── Fuse sizes — European standard DIN NH + IEC ─────────────────────────────
export const EU_FUSE_SIZES = [6, 10, 16, 20, 25, 32, 35, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 355, 400];

// ── Fuse types — Mersen/SIBA NH fuses per IEC 60269-2 ────────────────────────
const MERSEN_URL: Pick<DataSource, "specUrl"> = {
  specUrl: "https://www.mersen.com/products/fuses",
};

const SIBA_URL: Pick<DataSource, "specUrl"> = {
  specUrl: "https://www.siba.de/en/products/fuses/",
};

export const EU_FUSE_TYPES: ManufacturerFuseData[] = [
  {
    type: "Blade Fuse (ATO/ATC)",
    manufacturerModel: "Littelfuse / MTA / generic DIN 72581",
    icon: "ri-plug-line",
    ampRange: "1–40A",
    voltageRating: "32V DC",
    interruptRatingDC: "1kA",
    whenToUse: "Small branch circuits — 12V accessories, LED lighting, USB chargers.",
    caution: "Never use in main battery cables. Check ISO 8820-3 compliance.",
    pros: ["Universally available at any EU auto parts store", "Standard DIN 72581 form factor", "Colour-coded per DIN standard"],
    maxAmpsForRecommendation: 30,
    source: {
      manufacturer: "Littelfuse / MTA",
      productLine: "Blade Fuses DIN 72581",
      standard: "ISO 8820-3, DIN 72581-3",
      specUrl: "https://www.littelfuse.com",
      dateAccessed: "2026-06",
    },
  },
  {
    type: "MIDI / Strip Fuse",
    manufacturerModel: "Littelfuse 498 / MTA MIDI / ESKA",
    icon: "ri-flashlight-line",
    ampRange: "30–200A",
    voltageRating: "32V DC",
    interruptRatingDC: "2kA",
    whenToUse: "Branch circuits — MPPT chargers, DC-DC chargers, small inverters up to ~1000W.",
    caution: "150A+: short-circuit protection only. 2kA interrupt is insufficient for lithium main cables.",
    pros: ["Compact DIN-compatible bolt-down", "Available at EU auto electric suppliers", "Time-delay for charger inrush"],
    maxAmpsForRecommendation: 80,
    source: {
      manufacturer: "Littelfuse / MTA / ESKA",
      productLine: "MIDI Bolt-Down Fuse",
      standard: "ISO 8820-5",
      specUrl: "https://www.littelfuse.com",
      dateAccessed: "2026-06",
    },
  },
  {
    type: "DIN NH Fuse (gG)",
    manufacturerModel: "Mersen NH00 / SIBA NH / Jean Müller",
    icon: "ri-shield-star-line",
    ampRange: "2–160A (NH00), 35–250A (NH1), 125–400A (NH2)",
    voltageRating: "500V AC / 250V DC (typical, verify per fuse)",
    interruptRatingDC: "25kA–50kA (verify per manufacturer datasheet)",
    whenToUse: "EU standard for cable and line protection. Main battery cables, distribution panels, inverter input protection. The EU equivalent of the US Class T for main battery protection.",
    caution: "NH gG fuses are general-purpose — verify DC voltage rating matches your system (12V/24V/48V). At DC, the rated voltage is typically lower than the AC rating. Check the manufacturer's DC derating curve.",
    pros: ["EU standard — every electrical wholesaler stocks them", "High interrupt rating (25-50kA DC typically)", "IEC 60269-2 certified across all EU countries", "Available in NH000 (compact) through NH4 (1600A)"],
    maxAmpsForRecommendation: 250,
    source: {
      manufacturer: "Mersen / SIBA / Jean Müller",
      productLine: "NH Fuse-Links gG",
      standard: "IEC 60269-2, DIN 43620, VDE 0636-2",
      ...MERSEN_URL,
      dateAccessed: "2026-06",
    },
  },
  {
    type: "DIN NH Fuse (aR — Semiconductor)",
    manufacturerModel: "Mersen NH aR / SIBA URQ",
    icon: "ri-shield-check-line",
    ampRange: "10–630A (NH00-NH3)",
    voltageRating: "690V AC / 440V DC (typical)",
    interruptRatingDC: "50kA+ (verify per datasheet)",
    whenToUse: "Semiconductor protection — inverter DC input, BMS protection, high-speed fault clearing on lithium systems. The fast-acting NH variant for sensitive electronics.",
    caution: "aR fuses are ultra-fast and current-limiting — ideal for lithium BMS protection. More expensive than gG. Use gG for general cable protection, aR for sensitive electronics.",
    pros: ["Ultra-fast, current-limiting — protects semiconductors and BMS", "Very high DC interrupt rating (50kA+)", "EU standard form factor (NH) with all accessories available", "Preferred for lithium battery main protection in EU"],
    maxAmpsForRecommendation: 400,
    source: {
      manufacturer: "Mersen / SIBA",
      productLine: "NH aR Ultra-Fast Fuse-Links",
      standard: "IEC 60269-2, IEC 60269-4, VDE 0636-23",
      ...SIBA_URL,
      dateAccessed: "2026-06",
    },
  },
  {
    type: "DC Circuit Breaker",
    manufacturerModel: "ABB / Schneider / Eaton (DC-rated)",
    icon: "ri-toggle-line",
    ampRange: "6–125A",
    voltageRating: "250V DC (per pole), 500V DC (2-pole series)",
    interruptRatingDC: "10kA (typical MCB), 25kA+ (MCCB)",
    whenToUse: "Resettable protection — solar input isolators, DC distribution, frequently switched circuits.",
    caution: "MUST use DC-rated breakers to IEC 60947-2 or IEC 60898 (with DC rating). AC breakers will NOT extinguish a DC arc. Look for DC rating printed on the device.",
    pros: ["DIN rail mount — standard EU installation", "Resettable with lockout/tagout capability", "Available from all major EU electrical manufacturers"],
    source: {
      manufacturer: "ABB / Schneider Electric / Eaton",
      productLine: "DC MCB / MCCB",
      standard: "IEC 60947-2, IEC 60898 (DC-rated)",
      ...MERSEN_URL,
      dateAccessed: "2026-06",
    },
  },
];

// ── Region manifest ──────────────────────────────────────────────────────────
export const EU_UK_MANIFEST: RegionCableManifest = {
  regionCode: "EU",
  displayName: "Europe & United Kingdom",
  sizingSystem: "mm²",
  standards: [
    "IEC 60364-5-52 — Low-voltage electrical installations (cable selection)",
    "IEC 60228 — Conductors of insulated cables (Class 5 flexible)",
    "EN 50525-2-31 — Flexible cables (H07V-K)",
    "IEC 60269-2 — Low-voltage fuses (NH system)",
    "CPR EU 305/2011 — Construction Products Regulation (fire performance)",
  ],
  cables: IEC_CABLE_SIZES,
  cableSource: IEC_SOURCE,
  tempDerating: IEC_TEMP_DERATING,
  installMethods: EU_INSTALL_METHODS,
  insulationTypes: EU_INSULATION_TYPES,
  fuseSizes: EU_FUSE_SIZES,
  fuseTypes: EU_FUSE_TYPES,
  fuseDefaultSource: {
    manufacturer: "Mersen / SIBA",
    productLine: "NH Fuse System (DIN 43620)",
    standard: "IEC 60269-2, VDE 0636-2",
    specUrl: "https://www.mersen.com/products/fuses",
    dateAccessed: "2026-06",
  },
  maxVoltageDropPct: 3,
};