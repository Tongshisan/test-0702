/**
 * climateZones.ts — Köppen Climate Zone Templates
 *
 * Instead of covering every country manually, we abstract the world into 15 climate
 * templates based on Köppen classification. This gives functional coverage for
 * every country on earth without needing 200 region entries.
 *
 * Architecture:
 * 1. User picks country → we resolve to a climate zone
 * 2. Climate zone provides seasonal defaults, typical PSH, and load profiles
 * 3. Region-specific overrides (vehicle culture, voltage standard) layer on top
 *
 * Usage:
 *   const zone = getClimateZone("NO");   // Norway → ET (polar/tundra)
 *   const psh = zone.seasonalPsh.winter; // 0.5h — near zero sun in winter
 */

// ── Köppen Climate Zone Types ────────────────────────────────────────────────

export type KoppenCode =
  | "Af"   // Tropical rainforest  — Indonesia, Malaysia, W Africa, Amazon
  | "Am"   // Tropical monsoon     — S India, Bangladesh, Myanmar coast
  | "Aw"   // Tropical savanna     — Sub-Saharan Africa, N Australia, Brazil interior
  | "BSk"  // Cold semi-arid/steppe — Spain interior, Morocco, S Africa highveld
  | "BSh"  // Hot semi-arid/steppe — Sahel, SW US, Patagonia north
  | "BWk"  // Cold desert          — Central Asia, Nevada, Patagonia south
  | "BWh"  // Hot desert           — Sahara, Arabian peninsula, outback AU
  | "Cfa"  // Humid subtropical   — SE US, SE Brazil, E Australia coastal
  | "Cfb"  // Oceanic temperate    — UK, W Europe, Pacific NW, SW Australia
  | "Cfc"  // Subpolar oceanic     — Iceland, S Norway highlands
  | "Csa"  // Mediterranean hot   — S Europe, California, SW Australia, Chile central
  | "Csb"  // Mediterranean warm  — Pacific NW coast, N California, S Chile
  | "Dfb"  // Continental warm     — Germany, Poland, Great Plains, Manchuria
  | "Dfc"  // Continental subarctic — Russia interior, Canada boreal, Scandinavia N
  | "ET"   // Polar/tundra         — Arctic, Antarctic, high alpine
  | "EF";  // Polar ice cap        — Greenland interior, Antarctica (edge case)

// ── Voltage & frequency standards by country ────────────────────────────────

export interface VoltageStandard {
  voltage: 120 | 230 | 240 | 100 | 220;
  frequency: 50 | 60;
  plugType: string; // e.g. "Type I (AU/NZ)", "Type A/B (US/JP)", "Type G (UK)"
  label: string;
}

// Key country voltage standards — others default to 230V/50Hz
const VOLTAGE_STANDARDS: Record<string, VoltageStandard> = {
  US: { voltage: 120, frequency: 60, plugType: "Type A/B", label: "120V 60Hz (North American)" },
  CA: { voltage: 120, frequency: 60, plugType: "Type A/B", label: "120V 60Hz (North American)" },
  MX: { voltage: 120, frequency: 60, plugType: "Type A/B", label: "120V 60Hz (North American)" },
  JP: { voltage: 100, frequency: 60, plugType: "Type A/B", label: "100V 60Hz (Japanese)" },
  AU: { voltage: 240, frequency: 50, plugType: "Type I", label: "240V 50Hz (Australian)" },
  NZ: { voltage: 230, frequency: 50, plugType: "Type I", label: "230V 50Hz (NZ)" },
  GB: { voltage: 230, frequency: 50, plugType: "Type G", label: "230V 50Hz (UK)" },
  IE: { voltage: 230, frequency: 50, plugType: "Type G", label: "230V 50Hz (Irish)" },
  // EU and most of the world
  DEFAULT: { voltage: 230, frequency: 50, plugType: "Type C/E/F", label: "230V 50Hz (European)" },
};

// ── Climate Zone Definitions ─────────────────────────────────────────────────

export interface ClimateZoneTemplate {
  code: KoppenCode;
  name: string;
  description: string;
  /** Typical Peak Sun Hours by season */
  seasonalPsh: {
    summer: number;
    spring: number;
    autumn: number;
    winter: number;
  };
  /** Annual average PSH */
  annualAvgPsh: number;
  /** Temperature range notes for battery sizing */
  tempNotes: string;
  /** Typical off-grid loads to pre-select */
  typicalLoads: string[];
  /** Seasonal notes for the wizard */
  seasonalNotes: Partial<Record<"summer" | "spring" | "autumn" | "winter", string>>;
  /** Hemisphere (affects season labelling) */
  hemisphere: "north" | "south" | "both";
  /** Whether polar day/night applies */
  hasPolarExtreme: boolean;
  /** Whether tropical wet/dry season applies (overrides four-season model) */
  hasTropicalSeasons: boolean;
}

export const CLIMATE_ZONE_TEMPLATES: Record<KoppenCode, ClimateZoneTemplate> = {
  Af: {
    code: "Af",
    name: "Tropical Rainforest",
    description: "Year-round heat and heavy rainfall. No dry season. High humidity.",
    seasonalPsh: { summer: 4.0, spring: 3.5, autumn: 3.8, winter: 3.5 },
    annualAvgPsh: 3.7,
    tempNotes: "Year-round 25–35°C. Panels lose 15–20% efficiency. Factor heavy heat derating.",
    typicalLoads: ["fridge", "fan", "lights", "phone", "router"],
    seasonalNotes: {
      summer: "Wet season — frequent overcast. Size for 3.5 PSH, not 4+.",
      winter: "Still warm and humid — no diesel heater needed.",
    },
    hemisphere: "both",
    hasPolarExtreme: false,
    hasTropicalSeasons: true,
  },

  Am: {
    code: "Am",
    name: "Tropical Monsoon",
    description: "Hot year-round with distinct wet/dry seasons. Short dry period.",
    seasonalPsh: { summer: 3.5, spring: 5.5, autumn: 4.5, winter: 5.0 },
    annualAvgPsh: 4.6,
    tempNotes: "Heat derating significant. Batteries in direct sun can lose 20% capacity.",
    typicalLoads: ["fridge", "fan", "lights", "phone", "pump", "router"],
    seasonalNotes: {
      summer: "Monsoon wet season — expect daily overcast. Solar yield drops 40–50%.",
      winter: "Dry season — best solar. Size for this season, others are bonus.",
    },
    hemisphere: "both",
    hasPolarExtreme: false,
    hasTropicalSeasons: true,
  },

  Aw: {
    code: "Aw",
    name: "Tropical Savanna",
    description: "Hot with distinct wet and dry seasons. Clear skies in dry season.",
    seasonalPsh: { summer: 3.8, spring: 6.0, autumn: 5.0, winter: 6.5 },
    annualAvgPsh: 5.3,
    tempNotes: "Dry season has excellent solar but extreme heat (40°C+). Wet season drops to 3–4 PSH.",
    typicalLoads: ["fridge", "fan", "lights", "phone", "pump"],
    seasonalNotes: {
      winter: "Dry season peak solar. Great for van/overlanding solar performance.",
      summer: "Wet season. Overcast reduces yield significantly — keep reserves.",
    },
    hemisphere: "both",
    hasPolarExtreme: false,
    hasTropicalSeasons: true,
  },

  BSk: {
    code: "BSk",
    name: "Cold Semi-Arid (Steppe)",
    description: "Dry continental climate with cold winters and warm summers. Low rainfall.",
    seasonalPsh: { summer: 7.0, spring: 5.5, autumn: 4.5, winter: 2.5 },
    annualAvgPsh: 4.9,
    tempNotes: "Cold winters can derate lithium by 20–30%. Consider self-heating batteries below -10°C.",
    typicalLoads: ["fridge", "lights", "phone", "diesel_heater"],
    seasonalNotes: {
      winter: "Short days and cold. LiFePO4 charging stops below 0°C without heating.",
      summer: "Excellent solar. Heat derating mild compared to hot deserts.",
    },
    hemisphere: "north",
    hasPolarExtreme: false,
    hasTropicalSeasons: false,
  },

  BSh: {
    code: "BSh",
    name: "Hot Semi-Arid (Steppe)",
    description: "Hot dry continental climate. Moderate rainfall, intense sun.",
    seasonalPsh: { summer: 7.5, spring: 7.0, autumn: 6.0, winter: 5.0 },
    annualAvgPsh: 6.4,
    tempNotes: "High heat derating — panels at 50°C+ can lose 25% output. Good all-year solar.",
    typicalLoads: ["fridge", "fan", "lights", "phone"],
    seasonalNotes: {
      summer: "Intense heat. Fan essential. Park in shade where possible.",
      winter: "Mild winters. Excellent solar conditions.",
    },
    hemisphere: "both",
    hasPolarExtreme: false,
    hasTropicalSeasons: false,
  },

  BWk: {
    code: "BWk",
    name: "Cold Desert",
    description: "Extreme continental desert. Very cold winters, hot summers, very dry.",
    seasonalPsh: { summer: 8.5, spring: 7.0, autumn: 5.5, winter: 2.0 },
    annualAvgPsh: 5.75,
    tempNotes: "Winter temps can hit -30°C. Battery capacity shrinks dramatically. Must have heating.",
    typicalLoads: ["fridge", "lights", "phone", "diesel_heater"],
    seasonalNotes: {
      winter: "Brutal cold. LiFePO4 needs heater pads or self-heating cells. Minimal solar.",
      summer: "Exceptional solar. Hottest temps derate slightly.",
    },
    hemisphere: "north",
    hasPolarExtreme: false,
    hasTropicalSeasons: false,
  },

  BWh: {
    code: "BWh",
    name: "Hot Desert",
    description: "Intense sun, minimal rainfall, extreme heat. World's best solar resources.",
    seasonalPsh: { summer: 8.0, spring: 8.5, autumn: 8.0, winter: 6.5 },
    annualAvgPsh: 7.75,
    tempNotes: "Panels can reach 70°C on roofs. Expect 20–25% derating. Outstanding potential.",
    typicalLoads: ["fridge", "fan", "lights", "phone"],
    seasonalNotes: {
      summer: "Peak sun but extreme heat. Keep panels clean — dust is frequent.",
      winter: "Still excellent solar. Mild compared to summer.",
    },
    hemisphere: "both",
    hasPolarExtreme: false,
    hasTropicalSeasons: false,
  },

  Cfa: {
    code: "Cfa",
    name: "Humid Subtropical",
    description: "Hot humid summers, mild winters. Rain year-round. SE US, E Australia.",
    seasonalPsh: { summer: 5.5, spring: 5.0, autumn: 4.5, winter: 3.5 },
    annualAvgPsh: 4.6,
    tempNotes: "Moderate derating in summer. Occasional winter frost but rarely damaging to batteries.",
    typicalLoads: ["fridge", "fan", "lights", "phone", "router"],
    seasonalNotes: {
      summer: "Hot and humid. Fan critical. Watch panel temperatures in direct sun.",
      winter: "Mild winters. Good solar with occasional overcast periods.",
    },
    hemisphere: "both",
    hasPolarExtreme: false,
    hasTropicalSeasons: false,
  },

  Cfb: {
    code: "Cfb",
    name: "Oceanic Temperate",
    description: "Mild, wet, overcast. UK, western Europe, Pacific NW. Consistent cloud cover.",
    seasonalPsh: { summer: 4.5, spring: 3.5, autumn: 2.5, winter: 1.0 },
    annualAvgPsh: 2.9,
    tempNotes: "Mild temps — battery efficiency stays high. The challenge is cloud cover, not heat.",
    typicalLoads: ["fridge", "lights", "phone", "diesel_heater"],
    seasonalNotes: {
      winter: "Critical sizing season. Only 1h usable sun. Consider DC-DC alternator charging as backup.",
      summer: "Best solar window. 4–5h on clear days but overcast is common.",
    },
    hemisphere: "north",
    hasPolarExtreme: false,
    hasTropicalSeasons: false,
  },

  Cfc: {
    code: "Cfc",
    name: "Subpolar Oceanic",
    description: "Very wet and cool year-round. Iceland, S Norway, Faroe Islands.",
    seasonalPsh: { summer: 5.0, spring: 2.5, autumn: 1.5, winter: 0.3 },
    annualAvgPsh: 2.3,
    tempNotes: "Near-zero winter sun. Long summer days partially compensate. Must size for winter.",
    typicalLoads: ["fridge", "lights", "phone", "diesel_heater"],
    seasonalNotes: {
      winter: "Barely any sun. Diesel heater essential. Consider alternator or shore power primary.",
      summer: "Long days — good solar window despite northern latitude.",
    },
    hemisphere: "north",
    hasPolarExtreme: true,
    hasTropicalSeasons: false,
  },

  Csa: {
    code: "Csa",
    name: "Mediterranean Hot",
    description: "Hot dry summers, mild wet winters. S Europe, California, SW Australia, Chile.",
    seasonalPsh: { summer: 7.5, spring: 6.0, autumn: 4.5, winter: 3.0 },
    annualAvgPsh: 5.25,
    tempNotes: "Summer heat derating 10–15%. Year-round viable solar.",
    typicalLoads: ["fridge", "fan", "lights", "phone"],
    seasonalNotes: {
      summer: "Peak season. Excellent solar. Fan essential — temps 35–45°C common.",
      winter: "Rainy season. Still 3h+ solar most days.",
    },
    hemisphere: "both",
    hasPolarExtreme: false,
    hasTropicalSeasons: false,
  },

  Csb: {
    code: "Csb",
    name: "Mediterranean Warm",
    description: "Warm dry summers, mild wet winters. Pacific NW coast, N California, S Chile.",
    seasonalPsh: { summer: 6.5, spring: 5.0, autumn: 3.5, winter: 2.0 },
    annualAvgPsh: 4.25,
    tempNotes: "Milder than Csa — lower heat derating. Good year-round conditions.",
    typicalLoads: ["fridge", "lights", "phone", "router"],
    seasonalNotes: {
      winter: "Wet season. 2h usable — size conservatively or add DC-DC.",
      summer: "Best solar. Clear skies, warm but not extreme.",
    },
    hemisphere: "north",
    hasPolarExtreme: false,
    hasTropicalSeasons: false,
  },

  Dfb: {
    code: "Dfb",
    name: "Continental Warm Summer",
    description: "Four seasons. Warm summers, cold winters. Germany, Poland, US Midwest.",
    seasonalPsh: { summer: 5.5, spring: 4.5, autumn: 3.0, winter: 1.5 },
    annualAvgPsh: 3.6,
    tempNotes: "Winter is the hard season. LiFePO4 charging impaired below -5°C. Plan for diesel heating.",
    typicalLoads: ["fridge", "lights", "phone", "diesel_heater"],
    seasonalNotes: {
      winter: "Short cold days. 1.5h usable. Heating critical. Consider shore power or generator backup.",
      summer: "Excellent solar. Full four-season capability.",
    },
    hemisphere: "north",
    hasPolarExtreme: false,
    hasTropicalSeasons: false,
  },

  Dfc: {
    code: "Dfc",
    name: "Continental Subarctic (Boreal)",
    description: "Long cold winters, short warm summers. Russia, Canada boreal, Scandinavia N.",
    seasonalPsh: { summer: 6.5, spring: 3.5, autumn: 2.0, winter: 0.5 },
    annualAvgPsh: 3.1,
    tempNotes: "Winter -30°C possible. Self-heating batteries required. Summer has polar day benefit.",
    typicalLoads: ["fridge", "lights", "phone", "diesel_heater"],
    seasonalNotes: {
      winter: "Essentially no usable sun. Shore power or diesel generator needed for winter living.",
      summer: "Very long days — potentially 18–20h of daylight. Exceptional solar yield.",
    },
    hemisphere: "north",
    hasPolarExtreme: true,
    hasTropicalSeasons: false,
  },

  ET: {
    code: "ET",
    name: "Polar Tundra",
    description: "No true summer (max avg 10°C). Arctic, subarctic, high alpine.",
    seasonalPsh: { summer: 4.0, spring: 1.0, autumn: 0.5, winter: 0.0 },
    annualAvgPsh: 1.4,
    tempNotes: "Extreme battery thermal management required. Summer polar day creates unique solar patterns.",
    typicalLoads: ["lights", "phone", "diesel_heater"],
    seasonalNotes: {
      winter: "Zero usable sun. Fossil fuel or grid only for winter. Solar is a summer-only tool here.",
      summer: "24h daylight in high latitudes. Daily Wh can be exceptional despite low sun angle.",
    },
    hemisphere: "north",
    hasPolarExtreme: true,
    hasTropicalSeasons: false,
  },

  EF: {
    code: "EF",
    name: "Polar Ice Cap",
    description: "Permanent ice cover. Rarely inhabited. Antarctic, Greenland interior.",
    seasonalPsh: { summer: 2.0, spring: 0.5, autumn: 0.2, winter: 0.0 },
    annualAvgPsh: 0.7,
    tempNotes: "Extreme conditions. Research stations only. Beyond consumer off-grid scope.",
    typicalLoads: ["lights", "phone"],
    seasonalNotes: { winter: "No solar. Grid or generator only." },
    hemisphere: "both",
    hasPolarExtreme: true,
    hasTropicalSeasons: false,
  },
};

// ── Country → Climate Zone mapping ───────────────────────────────────────────

const COUNTRY_CLIMATE_ZONES: Record<string, KoppenCode> = {
  // Australia — default to humid subtropical (SE coast most populous)
  // Overridden per-region by REGION_CLIMATE_ZONES below
  AU: "Cfa", NZ: "Cfb",

  // North America
  US: "Cfa", CA: "Dfb", MX: "BSh",

  // UK & Ireland
  GB: "Cfb", IE: "Cfb",

  // Western Europe
  DE: "Dfb", FR: "Cfb", ES: "Csa", IT: "Csa", PT: "Csa",
  NL: "Cfb", BE: "Cfb", AT: "Dfb", CH: "Dfb",
  LU: "Cfb",

  // Scandinavia — country-level defaults (region-level overrides via REGION_CLIMATE_ZONES are more accurate)
  SE: "Dfb",  // Sweden — continental warm (south) to subarctic (north)
  NO: "Cfc",  // Norway — subpolar oceanic coastal dominant (fjord climate)
  DK: "Cfb",  // Denmark — oceanic temperate
  FI: "Dfb",  // Finland — continental warm summer (south) to subarctic (north)
  IS: "Cfc",  // Iceland — subpolar oceanic

  // Eastern Europe
  PL: "Dfb", CZ: "Dfb", SK: "Dfb", HU: "Dfb",
  RO: "Dfb", BG: "Dfb", HR: "Csa", SI: "Dfb",
  RS: "Dfb", BA: "Dfb", MK: "BSk", AL: "Csa",

  // Baltic
  EE: "Dfb", LV: "Dfb", LT: "Dfb",

  // Mediterranean extras
  GR: "Csa", CY: "Csa", MT: "Csa",

  // South America
  BR: "Aw", AR: "BSk", CL: "Csb", CO: "Af",
  PE: "BWh", VE: "Aw", BO: "BWh", PY: "Cfa",
  UY: "Cfa", EC: "Af",

  // Africa
  ZA: "BSk", KE: "Aw", NG: "Aw", ET: "BSh",
  GH: "Aw", TZ: "Aw", EG: "BWh", MA: "BSk",
  DZ: "BWh", LY: "BWh", TN: "BSk",

  // Middle East
  AE: "BWh", SA: "BWh", QA: "BWh", KW: "BWh",
  IL: "Csa", JO: "BSk", TR: "Csa", IQ: "BWh",
  IR: "BSk",

  // South & East Asia
  IN: "Aw", BD: "Am", LK: "Af",
  CN: "Dfb", JP: "Cfa", KR: "Dfb",
  TH: "Aw", VN: "Am", MY: "Af", ID: "Af",
  PH: "Af", SG: "Af", KH: "Aw", MM: "Am",

  // Central Asia
  KZ: "BWk", MN: "BWk", UZ: "BWk",
  AF: "BWk", PK: "BSh",

  // Russia (western, default)
  RU: "Dfb",
};

// ── Region-level climate zone overrides ──────────────────────────────────────
// Keyed by wizard region ID (e.g. "au-nt", "au-qld"). Takes precedence over
// the country-level map when the user picks a specific region in the wizard.

export const REGION_CLIMATE_ZONES: Record<string, KoppenCode> = {
  // Australia — each state has a very different climate
  "au-nt":     "Aw",   // Northern Territory — tropical savanna (Aw)
  "au-qld":    "Aw",   // Queensland — tropical savanna/monsoon
  "au-nsw":    "Cfa",  // New South Wales — humid subtropical
  "au-act":    "Cfb",  // ACT — elevated oceanic temperate
  "au-vic":    "Cfb",  // Victoria — oceanic temperate
  "au-tas":    "Cfb",  // Tasmania — oceanic temperate (cool)
  "au-wa":     "BSh",  // Western Australia — hot semi-arid (Pilbara/Kimberley)
  "au-sa":     "BSk",  // South Australia — cold semi-arid
  "au-desert": "BWh",  // Outback desert
  // New Zealand
  "nz":        "Cfb",
  "nz-north":  "Cfa",
  "nz-south":  "Cfb",
  // South Africa
  "za":        "BSk",
  "za-cape":   "Csa",  // Western Cape — Mediterranean hot
  "za-highveld": "BSk",
  // UK regions
  "uk":        "Cfb",
  "uk-scotland": "Cfb",
  "uk-wales":  "Cfb",
  "uk-england": "Cfb",
  "uk-ni":     "Cfb",
  // US regions
  "us-pacific": "Csb",
  "us-southwest": "BWh",
  "us-rocky":  "BSk",
  "us-plains": "Dfb",
  "us-east":   "Cfa",
  "us-south":  "Cfa",
  // Canada
  "ca-bc":     "Cfb",
  "ca-alberta": "Dfb",
  "ca-ontario": "Dfb",
  "ca-maritime": "Dfb",
  "ca-arctic": "ET",
  // Scandinavia — latitude-adjusted regional assignments
  // Norway: coastal fjords are subpolar oceanic (Cfc) — NOT the same as inland continental Sweden.
  // North Norway (Tromsø 69.7°N) is polar tundra ET: zero winter sun, 24h summer sun, -15°C winters.
  // South Norway/Oslo (59.9°N) is subpolar oceanic Cfc: milder due to Gulf Stream influence.
  "sc":               "Dfb",  // Scandinavia generic fallback
  "sc-norway":        "Cfc",  // Norway South/Oslo — subpolar oceanic (fjord climate, not continental)
  "sc-norway-north":  "ET",   // Norway North/Tromsø — polar tundra (69.7°N, midnight sun, polar night)
  "sc-sweden":        "Dfb",  // Sweden — continental warm (Stockholm lat ~59°N)
  // Finland split: Helsinki (60.2°N) is Dfb continental warm, Rovaniemi (66.5°N) is Dfc subarctic.
  // Lapland is genuinely different: 0h winter sun for ~4 weeks, summer up to 20h.
  "sc-finland":       "Dfb",  // Finland South/Helsinki — continental warm (similar to Sweden)
  "sc-finland-north": "Dfc",  // Finland Lapland/Rovaniemi — continental subarctic (harsh, Dfc)
  "sc-denmark":       "Cfb",  // Denmark — oceanic temperate (mild, similar to UK)
  "sc-iceland":       "Cfc",  // Iceland — subpolar oceanic (volcanic island, moderate for latitude)
  // Europe
  "eu-north":  "Dfb",
  "eu-med":    "Csa",
  "eu-central": "Dfb",
  // Other
  "jp":        "Cfa",
  "in":        "Am",
  "other":     "Cfb",
};

/**
 * Get the Köppen climate zone code for a wizard region ID.
 * Falls back to country code lookup, then global default Cfb.
 */
export function getClimateZoneCodeForRegion(regionId: string, countryCode?: string): KoppenCode {
  // Try region-specific override first
  const regionOverride = REGION_CLIMATE_ZONES[regionId.toLowerCase()];
  if (regionOverride) return regionOverride;

  // Try country code
  if (countryCode) {
    const countryZone = COUNTRY_CLIMATE_ZONES[countryCode.toUpperCase()];
    if (countryZone) return countryZone;
  }

  return "Cfb"; // Safe oceanic temperate default
}

/**
 * Get the full climate zone template for a wizard region ID.
 */
export function getClimateZoneForRegion(regionId: string, countryCode?: string): ClimateZoneTemplate {
  const code = getClimateZoneCodeForRegion(regionId, countryCode);
  return CLIMATE_ZONE_TEMPLATES[code];
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Get the Köppen climate zone for a country.
 * Returns Cfb (oceanic temperate) as a safe global default.
 */
export function getClimateZoneCode(countryCode: string): KoppenCode {
  return COUNTRY_CLIMATE_ZONES[countryCode.toUpperCase()] ?? "Cfb";
}

/**
 * Get the full climate zone template for a country.
 */
export function getClimateZone(countryCode: string): ClimateZoneTemplate {
  const code = getClimateZoneCode(countryCode);
  return CLIMATE_ZONE_TEMPLATES[code];
}

/**
 * Get voltage standard for a country.
 */
export function getVoltageStandard(countryCode: string): VoltageStandard {
  return VOLTAGE_STANDARDS[countryCode.toUpperCase()] ?? VOLTAGE_STANDARDS.DEFAULT;
}

/**
 * Get typical PSH for a country and season.
 */
export function getTypicalPsh(
  countryCode: string,
  season: "summer" | "spring" | "autumn" | "winter",
): number {
  const zone = getClimateZone(countryCode);
  return zone.seasonalPsh[season] ?? zone.annualAvgPsh;
}

/**
 * Get annual average PSH for a country.
 */
export function getAnnualAvgPsh(countryCode: string): number {
  return getClimateZone(countryCode).annualAvgPsh;
}

/**
 * Check if a country has tropical seasons (wet/dry) instead of four seasons.
 */
export function hasTropicalSeasons(countryCode: string): boolean {
  return getClimateZone(countryCode).hasTropicalSeasons;
}

/**
 * Check if a country has polar day/night patterns.
 */
export function hasPolarExtreme(countryCode: string): boolean {
  return getClimateZone(countryCode).hasPolarExtreme;
}

/**
 * Get the worst-case PSH across selected seasons for sizing purposes.
 */
export function getWorstSeasonPsh(
  countryCode: string,
  seasons: Array<"summer" | "spring" | "autumn" | "winter">,
): { psh: number; season: string } {
  const zone = getClimateZone(countryCode);
  let worstPsh = Infinity;
  let worstSeason = seasons[0] ?? "winter";
  for (const s of seasons) {
    const psh = zone.seasonalPsh[s] ?? zone.annualAvgPsh;
    if (psh < worstPsh) {
      worstPsh = psh;
      worstSeason = s;
    }
  }
  return { psh: worstPsh === Infinity ? zone.annualAvgPsh : worstPsh, season: worstSeason };
}

/**
 * Get all countries with a given climate zone — useful for "similar climates" UX.
 */
export function getCountriesInZone(code: KoppenCode): string[] {
  return Object.entries(COUNTRY_CLIMATE_ZONES)
    .filter(([, zoneCode]) => zoneCode === code)
    .map(([country]) => country);
}