// ── AU/NZ Region — Tycab Australia V90 Tinned Copper Battery Cable ───────────
//
// Source: Tycab Australia product page + published JASO D609 ampacity table
// URL: https://www.tycab.com.au/products/battery-cable
// Data accessed: June 2026
//
// Ampacity values are Tycab's published JASO D609 ratings at 30°C ambient
// in free air. Derating factors per AS/NZS 3008.1.1:2017 for installation
// method grouping correction.
//
// Fuse data: Narva Australia (Mega/ANL/MIDI) — narva.com.au
// Class T: No single dominant AU manufacturer; Littelfuse JLLN is the
// most commonly available Class T in the AU market through distributors.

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
const TYCAB_SOURCE: DataSource = {
  manufacturer: "Tycab Australia",
  productLine: "V90 Tinned Copper Battery Cable (B&S sizing)",
  standard: "JASO D609 @ 30°C ambient, AS/NZS 1125 conductor, AS/NZS 3808 V90 PVC insulation",
  specUrl: "https://www.tycab.com.au/products/battery-cable",
  dateAccessed: "2026-06",
};

// ── Cable sizes — Tycab published JASO D609 ampacity ─────────────────────────
// Resistance values: standard annealed copper at 75°C operating temp.
// R75 = R20 × 1.216 (temperature coefficient of copper 0.00393/°C)
export const TYCAB_CABLE_SIZES: ManufacturerCableSize[] = [
  {
    nativeSize: "8 B&S",
    sizingSystem: "B&S",
    mm2Approx: 8.0,
    conductorMaterial: "Tinned Copper",
    insulationType: "PVC V90 (90°C)",
    ampsFreeAir: 74,
    resistanceOhmPerM: 0.00262,
    source: TYCAB_SOURCE,
  },
  {
    nativeSize: "6 B&S",
    sizingSystem: "B&S",
    mm2Approx: 13.5,
    conductorMaterial: "Tinned Copper",
    insulationType: "PVC V90 (90°C)",
    ampsFreeAir: 103,
    resistanceOhmPerM: 0.00155,
    source: TYCAB_SOURCE,
  },
  {
    nativeSize: "4 B&S",
    sizingSystem: "B&S",
    mm2Approx: 20.0,
    conductorMaterial: "Tinned Copper",
    insulationType: "PVC V90 (90°C)",
    ampsFreeAir: 135,
    resistanceOhmPerM: 0.00105,
    source: TYCAB_SOURCE,
  },
  {
    nativeSize: "3 B&S",
    sizingSystem: "B&S",
    mm2Approx: 25.0,
    conductorMaterial: "Tinned Copper",
    insulationType: "PVC V90 (90°C)",
    ampsFreeAir: 168,
    resistanceOhmPerM: 0.000839,
    source: TYCAB_SOURCE,
  },
  {
    nativeSize: "2 B&S",
    sizingSystem: "B&S",
    mm2Approx: 30.0,
    conductorMaterial: "Tinned Copper",
    insulationType: "PVC V90 (90°C)",
    ampsFreeAir: 188,
    resistanceOhmPerM: 0.000699,
    source: TYCAB_SOURCE,
  },
  {
    nativeSize: "1 B&S",
    sizingSystem: "B&S",
    mm2Approx: 40.0,
    conductorMaterial: "Tinned Copper",
    insulationType: "PVC V90 (90°C)",
    ampsFreeAir: 210,
    resistanceOhmPerM: 0.000524,
    source: TYCAB_SOURCE,
  },
  {
    nativeSize: "0 B&S",
    sizingSystem: "B&S",
    mm2Approx: 50.0,
    conductorMaterial: "Tinned Copper",
    insulationType: "PVC V90 (90°C)",
    ampsFreeAir: 246,
    resistanceOhmPerM: 0.000419,
    source: TYCAB_SOURCE,
  },
  {
    nativeSize: "00 B&S",
    sizingSystem: "B&S",
    mm2Approx: 65.0,
    conductorMaterial: "Tinned Copper",
    insulationType: "PVC V90 (90°C)",
    ampsFreeAir: 292,
    resistanceOhmPerM: 0.000322,
    source: TYCAB_SOURCE,
  },
  {
    nativeSize: "000 B&S",
    sizingSystem: "B&S",
    mm2Approx: 85.0,
    conductorMaterial: "Tinned Copper",
    insulationType: "PVC V90 (90°C)",
    ampsFreeAir: 335,
    resistanceOhmPerM: 0.000247,
    source: TYCAB_SOURCE,
  },
  {
    nativeSize: "0000 B&S",
    sizingSystem: "B&S",
    mm2Approx: 100.0,
    conductorMaterial: "Tinned Copper",
    insulationType: "PVC V90 (90°C)",
    ampsFreeAir: 399,
    resistanceOhmPerM: 0.000210,
    source: TYCAB_SOURCE,
  },
];

// ── IEC supplemental cables (150mm², 185mm²) ─────────────────────────────
// Tycab does not stock B&S equivalents above 0000 B&S (100mm²).
// These are IEC 60228 standard cables available through AU electrical
// wholesalers (L&H, Middy's, Rexel, AWM) for high-current 12V installs
// where a single run is preferred over parallel smaller cables.
const IEC_SUPPLEMENTAL_SOURCE: DataSource = {
  manufacturer: "IEC 60228 (multiple suppliers via AU wholesalers: Nexans, Prysmian, LAPP, Helukabel)",
  productLine: "Flexible Copper Battery Cable (IEC mm², Class 5/6 stranding)",
  standard: "IEC 60364-5-52 Table B.52.5 (XLPE 90°C), 2 loaded conductors, free air @ 30°C",
  specUrl: "https://www.nexans.com.au/en-au/products/industrial/flexible-cables.html",
  dateAccessed: "2026-06",
};

export const IEC_SUPPLEMENTAL_CABLES: ManufacturerCableSize[] = [
  {
    nativeSize: "150mm²",
    sizingSystem: "mm²",
    mm2Approx: 150.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "XLPE 90°C (supplemental — not Tycab B&S)",
    ampsFreeAir: 394,
    resistanceOhmPerM: 0.000140,
    source: IEC_SUPPLEMENTAL_SOURCE,
  },
  {
    nativeSize: "185mm²",
    sizingSystem: "mm²",
    mm2Approx: 185.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "XLPE 90°C (supplemental — not Tycab B&S)",
    ampsFreeAir: 450,
    resistanceOhmPerM: 0.000113,
    source: IEC_SUPPLEMENTAL_SOURCE,
  },
  {
    nativeSize: "240mm²",
    sizingSystem: "mm²",
    mm2Approx: 240.0,
    conductorMaterial: "Bare Copper (Class 5 flexible)",
    insulationType: "XLPE 90°C (supplemental — not Tycab B&S)",
    ampsFreeAir: 527,
    resistanceOhmPerM: 0.000087,
    source: IEC_SUPPLEMENTAL_SOURCE,
  },
];

// ── Merged cable list (Tycab B&S + IEC supplemental) ────────────────────────
const ALL_AU_CABLES: ManufacturerCableSize[] = [
  ...TYCAB_CABLE_SIZES,
  ...IEC_SUPPLEMENTAL_CABLES,
];

// ── Temperature derating — JASO D609 ─────────────────────────────────────────
export const TYCAB_TEMP_DERATING: ManufacturerDerating = {
  source: {
    manufacturer: "Tycab Australia",
    productLine: "V90 Tinned Copper Battery Cable",
    standard: "JASO D609 temperature correction factors",
    specUrl: "https://www.tycab.com.au/products/battery-cable",
    dateAccessed: "2026-06",
  },
  entries: [
    { ambientC: 30, factor: 1.00 },
    { ambientC: 40, factor: 0.90 },
    { ambientC: 50, factor: 0.80 },
    { ambientC: 60, factor: 0.65 },
    { ambientC: 70, factor: 0.45 },
  ],
  note: "V90 PVC rated to 90°C. At sustained ambient above 60°C, consider XLPE/TFX insulated cable rated to 90°C conductor + margin.",
};

// ── Installation methods — AS/NZS 3008.1.1:2017 ──────────────────────────────
export const AU_INSTALL_METHODS: RegionInstallMethod[] = [
  {
    id: "free-air",
    label: "Free Air",
    shortLabel: "Free air",
    icon: "ri-cloud-windy-line",
    deratingFactor: 1.0,
    description: "Single cable run in open air with good ventilation on all sides. No bundling, no conduit.",
    example: "Exposed cable tray, open-frame run along chassis rail, cable hanging freely under vehicle.",
    standardRef: "AS/NZS 3008.1.1 Table 13 — single circuit, free air",
  },
  {
    id: "conduit",
    label: "In Conduit / Trunking",
    shortLabel: "In conduit",
    icon: "ri-git-branch-line",
    deratingFactor: 0.80,
    description: "Cable enclosed in conduit, trunking, or duct. Up to 3 circuits in same conduit.",
    example: "PVC conduit through a wall, corrugated split conduit under vehicle, cable trunking along interior.",
    warning: "More than 3 circuits in same conduit: derate to 0.65.",
    standardRef: "AS/NZS 3008.1.1 Table 15 — 2-3 circuits, enclosed",
  },
  {
    id: "bundled",
    label: "Bundled / Clipped Together",
    shortLabel: "Bundled",
    icon: "ri-stack-line",
    deratingFactor: 0.70,
    description: "Multiple cables bundled together or clipped side-by-side. 4-6 current-carrying circuits.",
    example: "Cable loom, multiple cables zip-tied together, cables clipped flat to a surface in parallel.",
    warning: "This is the most common installation in van, RV, and 4WD builds. Many builders underestimate how much bundling reduces ampacity.",
    standardRef: "AS/NZS 3008.1.1 Table 15 — 4-6 circuits, bundled",
  },
  {
    id: "engine-bay",
    label: "Engine Bay / High Temp",
    shortLabel: "Engine bay",
    icon: "ri-temp-hot-line",
    deratingFactor: 0.60,
    description: "Cable runs through or near the engine bay where ambient temperatures regularly exceed 60°C.",
    example: "Alternator charging cables, starter cables, DC-DC charger input from vehicle alternator.",
    warning: "At sustained 60°C ambient, JASO D609 derates V90 PVC to 0.65. With bundling, use 0.60 combined factor. Consider upgrading to Tycab TFX (XLPE) for engine bay runs.",
    standardRef: "AS/NZS 3008.1.1 consolidated with JASO D609 temp correction @ 60°C",
  },
  {
    id: "insulation",
    label: "Buried in Insulation",
    shortLabel: "In insulation",
    icon: "ri-home-4-line",
    deratingFactor: 0.50,
    description: "Cable routed through or behind thermal insulation where heat cannot dissipate.",
    example: "Cable through spray foam insulation, behind wall panels with insulation batts, inside insulated roof cavity.",
    warning: "Worst case for heat dissipation. Always upsize cable for insulation runs. Avoid routing high-current battery cables through insulation.",
    standardRef: "AS/NZS 3008.1.1 combined with JASO D609 temp correction @ 70°C ambient",
  },
];

// ── Insulation types ─────────────────────────────────────────────────────────
export const AU_INSULATION_TYPES: RegionInsulationType[] = [
  {
    id: "pvc",
    label: "PVC V90",
    tempRating: "90°C",
    description: "Standard Tycab V90 PVC insulation. Good for most interior runs and protected exterior runs.",
    bestFor: "Budget builds, interior DC circuits, protected cable runs",
    caution: "Degrades with UV exposure over time. Not recommended for unshielded exterior or engine bay runs.",
    availableInRegion: true,
  },
  {
    id: "xlpe",
    label: "XLPE / TFX",
    tempRating: "90°C",
    description: "Cross-linked polyethylene. Higher thermal tolerance than PVC at same 90°C rating — more headroom.",
    bestFor: "Engine bay runs, high-current battery cables, any installation where heat is a concern",
    isRecommended: true,
    availableInRegion: true,
  },
  {
    id: "tinned-marine",
    label: "Tinned Marine",
    tempRating: "90°C",
    description: "Copper strands individually tinned. Tycab V90 is already tinned — this is the default for Tycab battery cable.",
    bestFor: "Marine, coastal, high-humidity environments — all of which apply to AU/NZ",
    isRecommended: true,
    availableInRegion: true,
  },
  {
    id: "lszh",
    label: "LSZH",
    tempRating: "90°C",
    description: "Low Smoke Zero Halogen. Emits far less toxic smoke if burned. Less common in AU/NZ automotive sizes.",
    bestFor: "Enclosed living spaces, commercial vehicles, marine interiors",
    caution: "Limited availability in B&S battery cable sizes in AU/NZ. May need special order.",
    availableInRegion: false,
  },
];

// ── Fuse sizes ───────────────────────────────────────────────────────────────
export const AU_FUSE_SIZES = [5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 100, 125, 150, 175, 200, 250, 300, 350, 400];

// ── Fuse types — Narva for Mega/ANL/MIDI, Littelfuse for Class T ────────────
const NARVA_BASE: Pick<DataSource, "specUrl" | "dateAccessed"> = {
  specUrl: "https://www.narva.com.au",
  dateAccessed: "2026-06",
};

const LITTELFUSE_BASE: Pick<DataSource, "specUrl" | "dateAccessed"> = {
  specUrl: "https://www.littelfuse.com/products/fuses/industrial-power-fuses/class-t-fuses/jlln",
  dateAccessed: "2026-06",
};

export const AU_FUSE_TYPES: ManufacturerFuseData[] = [
  {
    type: "Blade Fuse (ATO/ATC)",
    manufacturerModel: "Narva ATO/ATC",
    icon: "ri-plug-line",
    ampRange: "1–40A",
    voltageRating: "32V DC",
    interruptRatingDC: "1kA",
    whenToUse: "Small branch circuits — 12V accessories, LED lighting, small electronics, USB chargers.",
    caution: "Never use in main battery cables. Plastic housing can melt if undersized.",
    pros: ["Cheap and widely available at any auto parts store", "Easy to replace roadside", "Colour-coded by amp rating"],
    maxAmpsForRecommendation: 30,
    source: {
      manufacturer: "Narva Australia",
      productLine: "ATO/ATC Blade Fuses",
      standard: "SAE J1284",
      ...NARVA_BASE,
    },
  },
  {
    type: "MIDI Fuse",
    manufacturerModel: "Narva MIDI / Littelfuse 498 Series",
    icon: "ri-flashlight-line",
    ampRange: "30–200A",
    voltageRating: "32V DC",
    interruptRatingDC: "2kA",
    whenToUse: "Branch circuits for MPPT solar chargers, DC-DC chargers, small inverters up to ~1000W.",
    caution: "Ensure holder is rated for the fuse ampacity. Cheap holders can arc at high current. For 150A+ MIDI fuses, use for short-circuit protection only.",
    pros: ["Compact bolt-down design with clear inspection window", "Good for 30–100A branch runs", "Time-delay handles inrush from chargers"],
    maxAmpsForRecommendation: 80,
    source: {
      manufacturer: "Narva Australia / Littelfuse",
      productLine: "MIDI Bolt-Down Fuse (498 Series)",
      standard: "ISO 8820-5",
      ...NARVA_BASE,
    },
  },
  {
    type: "Mega Fuse",
    manufacturerModel: "Narva Mega / ANL",
    icon: "ri-shield-star-line",
    ampRange: "80–250A",
    voltageRating: "32V DC",
    interruptRatingDC: "2kA",
    whenToUse: "Mid-to-high current DC circuits — inverters up to ~2000W, large MPPT arrays, DC distribution panels. Main battery cables on AGM/lead-acid systems.",
    caution: "Narva Mega fuses have 2kA DC interrupt rating — NOT sufficient for lithium main battery cables. Use Class T for lithium main cables. Mega fuses remain fine for branch circuits on any chemistry.",
    pros: ["Widely available at AU auto parts stores (Narva, Projecta)", "Affordable and easy to source", "Suitable for AGM/lead-acid main cables and lithium branch circuits"],
    maxAmpsForRecommendation: 150,
    source: {
      manufacturer: "Narva Australia",
      productLine: "Mega / ANL Bolt-Down Fuse",
      standard: "ISO 8820-5",
      ...NARVA_BASE,
    },
  },
  {
    type: "ANL Fuse",
    manufacturerModel: "Narva ANL",
    icon: "ri-shield-line",
    ampRange: "80–250A",
    voltageRating: "32V DC",
    interruptRatingDC: "2kA",
    whenToUse: "Main battery cables on AGM/lead-acid systems. Branch circuits on lithium for large inverters and chargers.",
    caution: "2kA DC interrupt rating is insufficient for lithium main battery cables. Use Class T instead. ANL is fine for branch circuits on any battery chemistry.",
    pros: ["Available at AU/NZ auto and marine stores", "Gold-plated copper alloy construction (Narva)", "Inspection window for quick visual check"],
    maxAmpsForRecommendation: 200,
    source: {
      manufacturer: "Narva Australia",
      productLine: "ANL Gold-Plated Fuse",
      standard: "ISO 8820-5",
      ...NARVA_BASE,
    },
  },
  {
    type: "Class T Fuse",
    manufacturerModel: "Littelfuse JLLN Series",
    icon: "ri-shield-check-line",
    ampRange: "100–400A",
    voltageRating: "160V DC (up to 60A) / 125V DC (70A+)",
    interruptRatingDC: "20kA (35A+) / 50kA (1–30A)",
    whenToUse: "Main battery cables on lithium (LiFePO4) systems. Large inverters 2000W+. Any main cable where short-circuit current could exceed 2kA.",
    caution: "Mandatory for lithium main battery cables. Do NOT substitute with Mega or ANL on lithium main cables — the interrupt rating difference (2kA vs 20kA) is the difference between the fuse clearing the fault and the fuse arc-welding itself.",
    pros: ["20,000A DC interrupt rating — safely clears lithium short-circuit faults", "Fast-acting — protects BMS and wiring", "Compact — roughly 1/3 the size of equivalent Class R", "UL Listed, CSA Certified"],
    maxAmpsForRecommendation: 400,
    source: {
      manufacturer: "Littelfuse",
      productLine: "JLLN Series Class T Fuse",
      standard: "UL 248-15 Class T, UL Listed (E81895), CSA Certified (LR29862)",
      ...LITTELFUSE_BASE,
    },
  },
  {
    type: "DC Circuit Breaker",
    manufacturerModel: "Various (ensure DC-rated)",
    icon: "ri-toggle-line",
    ampRange: "10–200A",
    voltageRating: "12–48V DC (verify per unit)",
    interruptRatingDC: "Varies by model — check datasheet",
    whenToUse: "Resettable protection for circuits you switch frequently — solar input isolators, DC distribution panels, winches.",
    caution: "MUST be rated for DC voltage — AC breakers are NOT suitable. DC arc is much harder to extinguish. Verify DC interrupt rating before purchasing.",
    pros: ["Resettable — no spare fuse to carry", "Doubles as an isolator switch", "Good for circuits you trip during maintenance"],
    source: {
      manufacturer: "Various (Narva, Projecta, Blue Sea Systems)",
      productLine: "DC-Rated Circuit Breaker",
      standard: "AS/NZS 60898 (verify DC rating per unit)",
      ...NARVA_BASE,
    },
  },
];

// ── Region manifest ──────────────────────────────────────────────────────────
export const AU_NZ_MANIFEST: RegionCableManifest = {
  regionCode: "AU",
  displayName: "Australia & New Zealand",
  sizingSystem: "B&S",
  standards: [
    "AS/NZS 3008.1.1:2017 — Electrical installations (cable selection)",
    "AS/NZS 1125 — Conductors in insulated electric cables",
    "AS/NZS 3808 — Insulating and sheathing materials",
    "JASO D609 — Automotive cable ampacity (Tycab reference standard)",
  ],
  cables: ALL_AU_CABLES,
  cableSource: TYCAB_SOURCE,
  tempDerating: TYCAB_TEMP_DERATING,
  installMethods: AU_INSTALL_METHODS,
  insulationTypes: AU_INSULATION_TYPES,
  fuseSizes: AU_FUSE_SIZES,
  fuseTypes: AU_FUSE_TYPES,
  fuseDefaultSource: {
    manufacturer: "Narva Australia",
    productLine: "Automotive Fuses",
    standard: "Various (ISO 8820, SAE J1284)",
    specUrl: "https://www.narva.com.au",
    dateAccessed: "2026-06",
  },
  maxVoltageDropPct: 3,
};