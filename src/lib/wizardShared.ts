/**
 * wizardShared — Constants and helpers shared between AhaWizard (guest) and MemberWizard (auth)
 *
 * Extracted so MemberWizard can reuse region data, step order, and helpers
 * without modifying AhaWizard.tsx.
 */

export type WizardStep = "mode" | "location" | "season" | "type" | "setup" | "loads" | "aha" | "saving";

export interface RegionPreset {
  id: string;
  label: string;
  country: string;
  countryLabel: string;
  lat: number;
  lon: number;
  sunHours: number;
}

export const REGION_COUNTRIES: { code: string; label: string }[] = [
  { code: "AU", label: "Australia" },
  { code: "US", label: "United States" },
  { code: "UK", label: "United Kingdom" },
  { code: "EU", label: "Europe" },
  { code: "SC", label: "Scandinavia" },
  { code: "NZ", label: "New Zealand" },
  { code: "CA", label: "Canada" },
  { code: "ZA", label: "South Africa" },
  { code: "JP", label: "Japan" },
];

export const REGIONS: RegionPreset[] = [
  // ── Australia (8 states/territories) ─────────────────────────────────
  { id: "au-nsw", label: "New South Wales", country: "AU", countryLabel: "Australia", lat: -33.87, lon: 151.21, sunHours: 5.2 },
  { id: "au-vic", label: "Victoria", country: "AU", countryLabel: "Australia", lat: -37.8, lon: 144.96, sunHours: 4.8 },
  { id: "au-qld", label: "Queensland", country: "AU", countryLabel: "Australia", lat: -27.47, lon: 153.02, sunHours: 5.8 },
  { id: "au-wa", label: "Western Australia", country: "AU", countryLabel: "Australia", lat: -31.95, lon: 115.86, sunHours: 6.1 },
  { id: "au-sa", label: "South Australia", country: "AU", countryLabel: "Australia", lat: -34.93, lon: 138.6, sunHours: 5.5 },
  { id: "au-nt", label: "Northern Territory", country: "AU", countryLabel: "Australia", lat: -12.46, lon: 130.85, sunHours: 6.8 },
  { id: "au-act", label: "ACT / Canberra", country: "AU", countryLabel: "Australia", lat: -35.28, lon: 149.13, sunHours: 5.2 },
  { id: "au-tas", label: "Tasmania", country: "AU", countryLabel: "Australia", lat: -42.88, lon: 147.33, sunHours: 4.2 },

  // ── United States (11 regions) ─────────────────────────────────────
  { id: "us-northeast", label: "Northeast (NY/MA/CT)", country: "US", countryLabel: "United States", lat: 42.36, lon: -71.06, sunHours: 4.2 },
  { id: "us-southeast", label: "Southeast (FL/GA/NC)", country: "US", countryLabel: "United States", lat: 33.75, lon: -84.39, sunHours: 5.0 },
  { id: "us-midwest", label: "Midwest (IL/OH/MI)", country: "US", countryLabel: "United States", lat: 41.88, lon: -87.63, sunHours: 4.2 },
  { id: "us-south", label: "South (TX/LA/MS)", country: "US", countryLabel: "United States", lat: 30.27, lon: -97.74, sunHours: 5.2 },
  { id: "us-texas", label: "Texas", country: "US", countryLabel: "United States", lat: 30.27, lon: -97.74, sunHours: 5.8 },
  { id: "us-florida", label: "Florida", country: "US", countryLabel: "United States", lat: 25.77, lon: -80.19, sunHours: 5.5 },
  { id: "us-mountain", label: "Mountain West (CO/UT)", country: "US", countryLabel: "United States", lat: 39.74, lon: -104.98, sunHours: 5.5 },
  { id: "us-southwest", label: "Desert Southwest (AZ/NM)", country: "US", countryLabel: "United States", lat: 33.45, lon: -112.07, sunHours: 6.5 },
  { id: "us-california", label: "California", country: "US", countryLabel: "United States", lat: 34.05, lon: -118.24, sunHours: 5.8 },
  { id: "us-pacific-nw", label: "Pacific Northwest (WA/OR)", country: "US", countryLabel: "United States", lat: 47.6, lon: -122.33, sunHours: 3.8 },
  { id: "us-alaska", label: "Alaska", country: "US", countryLabel: "United States", lat: 61.22, lon: -149.90, sunHours: 2.8 },

  // ── United Kingdom (4 regions) ─────────────────────────────────────
  { id: "uk-eng", label: "England", country: "UK", countryLabel: "United Kingdom", lat: 51.5, lon: -0.12, sunHours: 3.2 },
  { id: "uk-sct", label: "Scotland", country: "UK", countryLabel: "United Kingdom", lat: 56.49, lon: -4.2, sunHours: 2.8 },
  { id: "uk-wls", label: "Wales", country: "UK", countryLabel: "United Kingdom", lat: 52.13, lon: -3.78, sunHours: 3.0 },
  { id: "uk-nir", label: "Northern Ireland", country: "UK", countryLabel: "United Kingdom", lat: 54.6, lon: -5.93, sunHours: 2.9 },

  // ── Europe (7 sub-regions) ─────────────────────────────────────────
  { id: "eu-med", label: "Mediterranean (ES/IT/GR)", country: "EU", countryLabel: "Europe", lat: 40.42, lon: -3.70, sunHours: 5.9 },
  { id: "eu-atlantic", label: "Atlantic Coast (FR/PT)", country: "EU", countryLabel: "Europe", lat: 47.22, lon: -1.55, sunHours: 4.0 },
  { id: "eu-continental", label: "Continental (DE/PL/AT)", country: "EU", countryLabel: "Europe", lat: 52.52, lon: 13.40, sunHours: 3.5 },
  { id: "eu-alpine", label: "Alps (CH/AT/FR-Alps)", country: "EU", countryLabel: "Europe", lat: 47.37, lon: 8.54, sunHours: 3.8 },
  { id: "eu-baltic", label: "Baltic States (EE/LV/LT)", country: "EU", countryLabel: "Europe", lat: 56.95, lon: 24.10, sunHours: 3.1 },
  { id: "eu-benelux", label: "Benelux / Low Countries", country: "EU", countryLabel: "Europe", lat: 52.37, lon: 4.90, sunHours: 3.3 },
  { id: "eu-eastern", label: "Eastern Europe (PL/HU/CZ)", country: "EU", countryLabel: "Europe", lat: 50.06, lon: 19.94, sunHours: 3.6 },

  // ── Scandinavia (standalone — extreme solar patterns deserve own group) ───
  // Norway split N/S: Oslo (59.9°N, coastal fjord Cfc) vs Tromsø (69.7°N, polar tundra ET)
  { id: "sc-norway", label: "Norway (South/Oslo)", country: "SC", countryLabel: "Scandinavia", lat: 59.91, lon: 10.75, sunHours: 2.8 },
  { id: "sc-norway-north", label: "Norway (North/Tromsø)", country: "SC", countryLabel: "Scandinavia", lat: 69.65, lon: 18.96, sunHours: 1.6 },
  { id: "sc-sweden", label: "Sweden", country: "SC", countryLabel: "Scandinavia", lat: 59.33, lon: 18.07, sunHours: 3.0 },
  { id: "sc-denmark", label: "Denmark", country: "SC", countryLabel: "Scandinavia", lat: 55.68, lon: 12.57, sunHours: 3.2 },
  // Finland split N/S: Helsinki (60.2°N, Dfb continental warm) vs Rovaniemi (66.5°N, Dfc subarctic)
  { id: "sc-finland", label: "Finland (South/Helsinki)", country: "SC", countryLabel: "Scandinavia", lat: 60.17, lon: 24.94, sunHours: 2.9 },
  { id: "sc-finland-north", label: "Finland (Lapland/Rovaniemi)", country: "SC", countryLabel: "Scandinavia", lat: 66.50, lon: 25.73, sunHours: 1.8 },
  { id: "sc-iceland", label: "Iceland", country: "SC", countryLabel: "Scandinavia", lat: 64.13, lon: -21.82, sunHours: 1.8 },

  // ── New Zealand (2 islands) ─────────────────────────────────────────
  { id: "nz-ni", label: "North Island", country: "NZ", countryLabel: "New Zealand", lat: -36.85, lon: 174.76, sunHours: 4.9 },
  { id: "nz-si", label: "South Island", country: "NZ", countryLabel: "New Zealand", lat: -43.53, lon: 172.63, sunHours: 4.6 },

  // ── Canada (6 provinces + territories) ─────────────────────────────
  { id: "ca-bc", label: "British Columbia", country: "CA", countryLabel: "Canada", lat: 49.28, lon: -123.12, sunHours: 3.8 },
  { id: "ca-on", label: "Ontario", country: "CA", countryLabel: "Canada", lat: 43.65, lon: -79.38, sunHours: 4.0 },
  { id: "ca-ab", label: "Alberta", country: "CA", countryLabel: "Canada", lat: 51.05, lon: -114.07, sunHours: 4.3 },
  { id: "ca-qc", label: "Quebec", country: "CA", countryLabel: "Canada", lat: 45.5, lon: -73.57, sunHours: 3.9 },
  { id: "ca-prairies", label: "Prairies (SK/MB)", country: "CA", countryLabel: "Canada", lat: 52.14, lon: -106.67, sunHours: 4.5 },
  { id: "ca-north", label: "Territories (YT/NT/NU)", country: "CA", countryLabel: "Canada", lat: 60.72, lon: -135.06, sunHours: 2.5 },

  // ── South Africa (4 provinces) ─────────────────────────────────────
  { id: "za-wc", label: "Western Cape", country: "ZA", countryLabel: "South Africa", lat: -33.93, lon: 18.42, sunHours: 5.4 },
  { id: "za-kzn", label: "KwaZulu-Natal", country: "ZA", countryLabel: "South Africa", lat: -29.86, lon: 31.02, sunHours: 5.1 },
  { id: "za-gp", label: "Gauteng", country: "ZA", countryLabel: "South Africa", lat: -25.75, lon: 28.19, sunHours: 5.6 },
  { id: "za-ec", label: "Eastern Cape", country: "ZA", countryLabel: "South Africa", lat: -33.02, lon: 27.91, sunHours: 5.2 },

  // ── Japan (4 regions) ──────────────────────────────────────────────
  { id: "jp-kanto", label: "Kanto (Tokyo/Yokohama)", country: "JP", countryLabel: "Japan", lat: 35.68, lon: 139.69, sunHours: 4.0 },
  { id: "jp-kansai", label: "Kansai (Osaka/Kyoto)", country: "JP", countryLabel: "Japan", lat: 34.69, lon: 135.50, sunHours: 4.2 },
  { id: "jp-kyushu", label: "Kyushu (Fukuoka)", country: "JP", countryLabel: "Japan", lat: 33.59, lon: 130.40, sunHours: 4.5 },
  { id: "jp-hokkaido", label: "Hokkaido (Sapporo)", country: "JP", countryLabel: "Japan", lat: 43.06, lon: 141.35, sunHours: 3.2 },

  // ── Other / Rest of World ──────────────────────────────────────────
  { id: "other", label: "Somewhere else", country: "", countryLabel: "Other", lat: 0, lon: 0, sunHours: 5.0 },
];

export function getBrowserLocaleCountry(): string {
  try {
    const lang = navigator.language || "en-AU";
    const parts = lang.split("-");
    return parts.length > 1 ? parts[parts.length - 1].toUpperCase() : "AU";
  } catch {
    return "AU";
  }
}

export function detectHomeCountry(): string {
  const browser = getBrowserLocaleCountry();
  const auSet = new Set(["AU"]);
  const usSet = new Set(["US", "UM"]);
  const ukSet = new Set(["GB", "UK"]);
  const scSet = new Set(["NO", "SE", "DK", "FI", "IS"]); // Scandinavia — check before EU
  const euSet = new Set(["IE", "FR", "DE", "ES", "IT", "NL", "BE", "AT", "CH", "PT", "PL", "CZ", "SK", "HU", "SI", "HR", "LT", "LV", "EE", "BG", "RO", "GR", "MT", "CY", "LU"]);
  const nzSet = new Set(["NZ"]);
  const caSet = new Set(["CA"]);
  const zaSet = new Set(["ZA"]);
  const jpSet = new Set(["JP"]);

  if (auSet.has(browser)) return "AU";
  if (usSet.has(browser)) return "US";
  if (ukSet.has(browser)) return "UK";
  if (scSet.has(browser)) return "SC";
  if (euSet.has(browser)) return "EU";
  if (nzSet.has(browser)) return "NZ";
  if (caSet.has(browser)) return "CA";
  if (zaSet.has(browser)) return "ZA";
  if (jpSet.has(browser)) return "JP";
  return "AU";
}

export const DC_BASE_LOADS = new Set(["fridge", "lights", "phone", "pump", "fan", "inverter", "heater"]);

/**
 * Expert-reviewed seasonal defaults for common (DC_BASE) loads.
 * minutesPerDay is split by season so the slider always starts at a sensible value.
 * models is shown in the inline model picker dropdown.
 */
export interface BaseLoadMeta {
  /** Season-specific typical minutes-per-day */
  seasonalMinutes: Partial<Record<string, number>>;
  /** Default minutes if no season matches */
  defaultMinutes: number;
  /** Selectable watt options for inline model picker */
  models: Array<{ label: string; watts: number; note: string }>;
}

export const DC_BASE_LOAD_META: Record<string, BaseLoadMeta> = {
  fridge: {
    defaultMinutes: 24 * 60,
    seasonalMinutes: { summer: 24 * 60, autumn: 24 * 60, winter: 24 * 60, spring: 24 * 60 },
    models: [
      { label: "20–30L portable (Engel/ARB)", watts: 40, note: "Solo traveller or RTT — 35% duty cycle" },
      { label: "40–50L compressor fridge", watts: 55, note: "Most common van & camper fridge — 38% duty cycle" },
      { label: "60–70L compressor fridge", watts: 65, note: "Couples / extended trips — 42% duty cycle" },
      { label: "3-way absorption (12V mode)", watts: 150, note: "Older caravans — very inefficient on 12V" },
    ],
  },
  lights: {
    defaultMinutes: 5 * 60,
    seasonalMinutes: { summer: 3 * 60, autumn: 5 * 60, winter: 7 * 60, spring: 5 * 60 },
    models: [
      { label: "1–2 LED strips (basic)", watts: 10, note: "Minimal lighting — solo weekend rig" },
      { label: "LED strip + 2 spotlights", watts: 20, note: "Most vans and campers" },
      { label: "Full LED strip + 4–6 lights", watts: 35, note: "RV / caravan / cabin — multiple zones" },
    ],
  },
  phone: {
    defaultMinutes: 2 * 60,
    seasonalMinutes: { summer: 1.5 * 60, autumn: 2 * 60, winter: 2 * 60, spring: 2 * 60 },
    models: [
      { label: "1 phone (5W charger)", watts: 5, note: "Solo, quick charge once/day" },
      { label: "1–2 phones (10W chargers)", watts: 10, note: "Standard — covers phones + earbuds etc." },
      { label: "Multiple devices (USB hub)", watts: 18, note: "2–3 phones + tablets + watches" },
    ],
  },
  pump: {
    defaultMinutes: 18,
    seasonalMinutes: { summer: 25, autumn: 18, winter: 15, spring: 18 },
    models: [
      { label: "Sink-only pump (Shurflo 2088)", watts: 35, note: "~15 min/day kitchen use only" },
      { label: "Sink + shower pump", watts: 55, note: "Standard van/RV — shower + kitchen" },
      { label: "High-flow pump (Jabsco)", watts: 80, note: "Multiple outlets or large rig" },
    ],
  },
  fan: {
    defaultMinutes: 8 * 60,
    seasonalMinutes: { summer: 12 * 60, autumn: 6 * 60, winter: 2 * 60, spring: 8 * 60 },
    models: [
      { label: "Small 12V desk fan", watts: 12, note: "Low airflow, very quiet" },
      { label: "Maxxair / Fan-Tastic roof vent", watts: 25, note: "Most popular van fan — 3 speeds" },
      { label: "Diesel heater exhaust fan", watts: 10, note: "Part of heater — don't double-count" },
      { label: "Large ceiling fan (RV)", watts: 45, note: "Big rig / cabin ceiling fan" },
    ],
  },
  inverter: {
    defaultMinutes: 15 * 60,
    seasonalMinutes: { summer: 14 * 60, autumn: 15 * 60, winter: 16 * 60, spring: 15 * 60 },
    models: [
      { label: "Budget 12V inverter (standby)", watts: 30, note: "Higher idle draw — cheap modified-sine units" },
      { label: "HF pure-sine (Victron Phoenix)", watts: 10, note: "Very efficient standby — recommended" },
      { label: "Inverter-charger (Victron Multiplus)", watts: 15, note: "Combo unit with AC charger" },
      { label: "Large inverter >3000W (idle)", watts: 40, note: "Big rigs — standby draw scales with size" },
    ],
  },
  router: {
    defaultMinutes: 10 * 60,
    seasonalMinutes: { summer: 10 * 60, autumn: 10 * 60, winter: 10 * 60, spring: 10 * 60 },
    models: [
      { label: "Mobile hotspot / MiFi", watts: 8, note: "Phone-based hotspot — lowest power, no extra hardware" },
      { label: "12V LTE/5G router (GL.iNet etc.)", watts: 12, note: "Most popular camp router" },
      { label: "Teltonika / Pepwave outdoor router", watts: 20, note: "Heavy-duty remote-work router" },
      { label: "Starlink Standard / Roam", watts: 50, note: "~50W average, up to 110W dish heating. Needs 12V adapter" },
      { label: "Starlink Mini", watts: 25, note: "~25W typical — compact, lightest Starlink. Great for vans & RTTs" },
    ],
  },
  heater: {
    defaultMinutes: 6 * 60,
    seasonalMinutes: { summer: 0, autumn: 3 * 60, winter: 10 * 60, spring: 2 * 60 },
    models: [
      { label: "Budget diesel heater (Vevor-style)", watts: 20, note: "Chinese clone — fan draw only" },
      { label: "Webasto / Eberspacher D2", watts: 28, note: "Premium diesel — quieter and reliable" },
      { label: "Propex / Truma gas heater", watts: 8, note: "LPG heat — very low DC draw" },
      { label: "Electric panel heater (inverter)", watts: 1500, note: "Only with shore power or very large inverter" },
    ],
  },
};

export const WIZARD_STEP_ORDER: WizardStep[] = ["mode", "location", "season", "type", "setup", "loads", "aha"];

export const GUEST_PREVIEW_KEY = "watt_preview_data";
export const GUEST_REGION_KEY = "guest_region";

// ── Lifestyle profile / duration types (shared across wizard + dashboard + trip-mode) ──
export type LifestyleProfile = "weekend" | "touring" | "fulltime" | "custom";

export interface DurationOption {
  id: LifestyleProfile;
  label: string;
  tripDays: number;
  autonomyDays: number;
  desc: string;
  isCustom?: boolean;
}

export const DURATION_OPTIONS: DurationOption[] = [
  { id: "weekend",  label: "Weekend",   tripDays: 2,   autonomyDays: 1, desc: "2-day trips — 1 cloudy day buffer" },
  { id: "touring",  label: "Week",   tripDays: 7,   autonomyDays: 2, desc: "7-day trips — 2-day rain buffer" },
  { id: "fulltime", label: "Full-time", tripDays: 365, autonomyDays: 3, desc: "Permanent off-grid — solar + alternator daily" },
  { id: "custom",   label: "Custom",    tripDays: 7,   autonomyDays: 2, desc: "Set your own autonomy days", isCustom: true },
];

/** Map a LifestyleProfile to a TripScenario for the dashboard toggle */
export function lifestyleToTripScenario(lp: LifestyleProfile): "weekend" | "week" | "fulltime" {
  if (lp === "fulltime") return "fulltime";
  if (lp === "touring") return "week";
  return "weekend";
}

/** Get the trip days for a given LifestyleProfile */
export function lifestyleTripDays(lp: LifestyleProfile): number {
  const opt = DURATION_OPTIONS.find((d) => d.id === lp);
  return opt?.tripDays ?? 2;
}

/** Get the autonomy days for a given LifestyleProfile */
export function lifestyleAutonomyDays(lp: LifestyleProfile): number {
  const opt = DURATION_OPTIONS.find((d) => d.id === lp);
  return opt?.autonomyDays ?? 1;
}