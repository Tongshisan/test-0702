import { safeParseJson } from "@/lib/safeStorage";

// ── Locale-based theme detection ──────────────────────────────────────────────
// Detects the user's region from timezone + browser locale and maps it to
// the most appropriate palette + theme combination.
// Priority: user override (profile/localStorage) > setup location > locale auto-detect

export const THEME_LOCALE_KEY = "offgrid-theme-locale-override";
export const THEME_LOCALE_SOURCE_KEY = "offgrid-theme-locale-source";

export type LocaleSource = "user-override" | "setup-location" | "auto-detect";

export interface LocaleThemeResult {
  paletteId: string;
  themeId: string;
  regionLabel: string;
  regionCode: string;
  source: LocaleSource;
}

// Timezone → region mapping (exact matches only — no prefix guessing)
export const TZ_REGION_MAP: Record<string, { paletteId: string; themeId: string; regionLabel: string; regionCode: string }> = {
  // ── South Africa ──────────────────────────────────────────────────────────────
  // All of SA uses Africa/Johannesburg — sub-region detection handles fynbos vs highveld
  "Africa/Johannesburg": { paletteId: "highveld",    themeId: "highveld",    regionLabel: "South Africa",        regionCode: "ZA" },
  "Africa/Cape_Town":    { paletteId: "fynbos",      themeId: "fynbos",      regionLabel: "South Africa (Cape)", regionCode: "ZA" },
  // Neighbouring countries on SA timezone
  "Africa/Harare":       { paletteId: "highveld",    themeId: "highveld",    regionLabel: "Zimbabwe",            regionCode: "ZW" },
  "Africa/Gaborone":     { paletteId: "highveld",    themeId: "highveld",    regionLabel: "Botswana",            regionCode: "BW" },
  "Africa/Maputo":       { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Mozambique",          regionCode: "MZ" },
  "Africa/Lusaka":       { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Zambia",              regionCode: "ZM" },
  "Africa/Windhoek":     { paletteId: "highveld",    themeId: "highveld",    regionLabel: "Namibia",             regionCode: "NA" },
  // ── East & West Africa ────────────────────────────────────────────────────────
  "Africa/Nairobi":      { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Kenya",               regionCode: "KE" },
  "Africa/Dar_es_Salaam":{ paletteId: "savanna",     themeId: "savanna",     regionLabel: "Tanzania",            regionCode: "TZ" },
  "Africa/Addis_Ababa":  { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Ethiopia",            regionCode: "ET" },
  "Africa/Kampala":      { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Uganda",              regionCode: "UG" },
  "Africa/Kigali":       { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Rwanda",              regionCode: "RW" },
  "Africa/Lagos":        { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Nigeria",             regionCode: "NG" },
  "Africa/Accra":        { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Ghana",               regionCode: "GH" },
  "Africa/Dakar":        { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Senegal",             regionCode: "SN" },
  "Africa/Abidjan":      { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Ivory Coast",         regionCode: "CI" },
  "Africa/Douala":       { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Cameroon",            regionCode: "CM" },
  "Africa/Luanda":       { paletteId: "savanna",     themeId: "savanna",     regionLabel: "Angola",              regionCode: "AO" },
  // ── North Africa / Mediterranean ─────────────────────────────────────────────
  "Africa/Casablanca":   { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Morocco",         regionCode: "MA" },
  "Africa/Tunis":        { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Tunisia",         regionCode: "TN" },
  "Africa/Algiers":      { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Algeria",         regionCode: "DZ" },
  "Africa/Cairo":        { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Egypt",           regionCode: "EG" },
  "Africa/Tripoli":      { paletteId: "desert-oasis",  themeId: "desert-oasis",  regionLabel: "Libya",           regionCode: "LY" },
  "Africa/Khartoum":     { paletteId: "desert-oasis",  themeId: "desert-oasis",  regionLabel: "Sudan",           regionCode: "SD" },
  // ── Australia ─────────────────────────────────────────────────────────────────
  "Australia/Sydney":       { paletteId: "coastal-nsw",        themeId: "coastal-nsw",        regionLabel: "New South Wales",    regionCode: "AU" },
  "Australia/Melbourne":    { paletteId: "temperate-south",    themeId: "temperate-south",    regionLabel: "Victoria",           regionCode: "AU" },
  "Australia/Brisbane":     { paletteId: "queensland-tropical",themeId: "queensland-tropical",regionLabel: "Queensland",         regionCode: "AU" },
  "Australia/Lindeman":     { paletteId: "queensland-tropical",themeId: "queensland-tropical",regionLabel: "Queensland",         regionCode: "AU" },
  "Australia/Perth":        { paletteId: "western-australia",  themeId: "western-australia",  regionLabel: "Western Australia",  regionCode: "AU" },
  "Australia/Eucla":        { paletteId: "western-australia",  themeId: "western-australia",  regionLabel: "Western Australia",  regionCode: "AU" },
  "Australia/Darwin":       { paletteId: "outback",            themeId: "outback",            regionLabel: "Northern Territory", regionCode: "AU" },
  "Australia/Adelaide":     { paletteId: "south-australia",    themeId: "south-australia",    regionLabel: "South Australia",    regionCode: "AU" },
  "Australia/Broken_Hill":  { paletteId: "south-australia",    themeId: "south-australia",    regionLabel: "South Australia",    regionCode: "AU" },
  "Australia/Hobart":       { paletteId: "temperate-south",    themeId: "temperate-south",    regionLabel: "Tasmania",           regionCode: "AU" },
  "Australia/Currie":       { paletteId: "temperate-south",    themeId: "temperate-south",    regionLabel: "Tasmania",           regionCode: "AU" },
  "Australia/Lord_Howe":    { paletteId: "coastal-nsw",        themeId: "coastal-nsw",        regionLabel: "Lord Howe Island",   regionCode: "AU" },
  // ── New Zealand ───────────────────────────────────────────────────────────────
  "Pacific/Auckland":    { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "New Zealand",  regionCode: "NZ" },
  "Pacific/Chatham":     { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "New Zealand",  regionCode: "NZ" },
  // ── Europe / UK ───────────────────────────────────────────────────────────────
  "Europe/London":       { paletteId: "uk-moorland",   themeId: "uk-moorland",   regionLabel: "United Kingdom", regionCode: "GB" },
  "Europe/Dublin":       { paletteId: "uk-moorland",   themeId: "uk-moorland",   regionLabel: "Ireland",        regionCode: "IE" },
  "Europe/Paris":        { paletteId: "nordic",         themeId: "nordic",         regionLabel: "France",         regionCode: "FR" },
  "Europe/Berlin":       { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Germany",        regionCode: "DE" },
  "Europe/Amsterdam":    { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Netherlands",    regionCode: "NL" },
  "Europe/Stockholm":    { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Sweden",         regionCode: "SE" },
  "Europe/Oslo":         { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Norway",         regionCode: "NO" },
  "Europe/Helsinki":     { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Finland",        regionCode: "FI" },
  "Europe/Copenhagen":   { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Denmark",        regionCode: "DK" },
  "Europe/Zurich":       { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Switzerland",    regionCode: "CH" },
  "Europe/Vienna":       { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Austria",        regionCode: "AT" },
  "Europe/Brussels":     { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Belgium",        regionCode: "BE" },
  "Europe/Warsaw":       { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Poland",         regionCode: "PL" },
  "Europe/Prague":       { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Czech Republic", regionCode: "CZ" },
  "Europe/Budapest":     { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Hungary",        regionCode: "HU" },
  "Europe/Bucharest":    { paletteId: "nordic",         themeId: "nordic",         regionLabel: "Romania",        regionCode: "RO" },
  // ── Mediterranean ─────────────────────────────────────────────────────────────
  "Europe/Madrid":       { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Spain",    regionCode: "ES" },
  "Europe/Rome":         { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Italy",    regionCode: "IT" },
  "Europe/Athens":       { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Greece",   regionCode: "GR" },
  "Europe/Lisbon":       { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Portugal", regionCode: "PT" },
  "Asia/Nicosia":        { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Cyprus",   regionCode: "CY" },
  "Asia/Beirut":         { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Lebanon",  regionCode: "LB" },
  "Asia/Jerusalem":      { paletteId: "mediterranean", themeId: "mediterranean", regionLabel: "Israel",   regionCode: "IL" },
  // ── Tropical Monsoon — SE Asia ────────────────────────────────────────────────
  "Asia/Bangkok":        { paletteId: "tropical-monsoon", themeId: "tropical-monsoon", regionLabel: "Thailand",     regionCode: "TH" },
  "Asia/Ho_Chi_Minh":    { paletteId: "tropical-monsoon", themeId: "tropical-monsoon", regionLabel: "Vietnam",      regionCode: "VN" },
  "Asia/Jakarta":        { paletteId: "tropical-monsoon", themeId: "tropical-monsoon", regionLabel: "Indonesia",    regionCode: "ID" },
  "Asia/Manila":         { paletteId: "tropical-monsoon", themeId: "tropical-monsoon", regionLabel: "Philippines",  regionCode: "PH" },
  "Asia/Kuala_Lumpur":   { paletteId: "tropical-monsoon", themeId: "tropical-monsoon", regionLabel: "Malaysia",     regionCode: "MY" },
  "Asia/Singapore":      { paletteId: "tropical-monsoon", themeId: "tropical-monsoon", regionLabel: "Singapore",    regionCode: "SG" },
  "Asia/Rangoon":        { paletteId: "tropical-monsoon", themeId: "tropical-monsoon", regionLabel: "Myanmar",      regionCode: "MM" },
  "Asia/Phnom_Penh":     { paletteId: "tropical-monsoon", themeId: "tropical-monsoon", regionLabel: "Cambodia",     regionCode: "KH" },
  "Asia/Vientiane":      { paletteId: "tropical-monsoon", themeId: "tropical-monsoon", regionLabel: "Laos",         regionCode: "LA" },
  "Pacific/Port_Moresby":{ paletteId: "tropical-monsoon", themeId: "tropical-monsoon", regionLabel: "Papua New Guinea", regionCode: "PG" },
  // ── Indian Subcontinent ───────────────────────────────────────────────────────
  "Asia/Kolkata":        { paletteId: "indian-subcontinent", themeId: "indian-subcontinent", regionLabel: "India",       regionCode: "IN" },
  "Asia/Dhaka":          { paletteId: "indian-subcontinent", themeId: "indian-subcontinent", regionLabel: "Bangladesh",  regionCode: "BD" },
  "Asia/Karachi":        { paletteId: "indian-subcontinent", themeId: "indian-subcontinent", regionLabel: "Pakistan",    regionCode: "PK" },
  "Asia/Kathmandu":      { paletteId: "indian-subcontinent", themeId: "indian-subcontinent", regionLabel: "Nepal",       regionCode: "NP" },
  "Asia/Colombo":        { paletteId: "indian-subcontinent", themeId: "indian-subcontinent", regionLabel: "Sri Lanka",   regionCode: "LK" },
  // ── East Asia ─────────────────────────────────────────────────────────────────
  "Asia/Tokyo":          { paletteId: "east-asian", themeId: "east-asian", regionLabel: "Japan",       regionCode: "JP" },
  "Asia/Seoul":          { paletteId: "east-asian", themeId: "east-asian", regionLabel: "South Korea", regionCode: "KR" },
  "Asia/Taipei":         { paletteId: "east-asian", themeId: "east-asian", regionLabel: "Taiwan",      regionCode: "TW" },
  "Asia/Shanghai":       { paletteId: "east-asian", themeId: "east-asian", regionLabel: "China",       regionCode: "CN" },
  "Asia/Hong_Kong":      { paletteId: "east-asian", themeId: "east-asian", regionLabel: "Hong Kong",   regionCode: "HK" },
  "Asia/Macau":          { paletteId: "east-asian", themeId: "east-asian", regionLabel: "Macau",       regionCode: "MO" },
  // ── Middle East / Desert & Oasis ─────────────────────────────────────────────
  "Asia/Dubai":          { paletteId: "desert-oasis", themeId: "desert-oasis", regionLabel: "UAE",          regionCode: "AE" },
  "Asia/Riyadh":         { paletteId: "desert-oasis", themeId: "desert-oasis", regionLabel: "Saudi Arabia", regionCode: "SA" },
  "Asia/Kuwait":         { paletteId: "desert-oasis", themeId: "desert-oasis", regionLabel: "Kuwait",       regionCode: "KW" },
  "Asia/Qatar":          { paletteId: "desert-oasis", themeId: "desert-oasis", regionLabel: "Qatar",        regionCode: "QA" },
  "Asia/Bahrain":        { paletteId: "desert-oasis", themeId: "desert-oasis", regionLabel: "Bahrain",      regionCode: "BH" },
  "Asia/Muscat":         { paletteId: "desert-oasis", themeId: "desert-oasis", regionLabel: "Oman",         regionCode: "OM" },
  "Asia/Amman":          { paletteId: "desert-oasis", themeId: "desert-oasis", regionLabel: "Jordan",       regionCode: "JO" },
  "Asia/Baghdad":        { paletteId: "desert-oasis", themeId: "desert-oasis", regionLabel: "Iraq",         regionCode: "IQ" },
  "Asia/Tehran":         { paletteId: "desert-oasis", themeId: "desert-oasis", regionLabel: "Iran",         regionCode: "IR" },
  "Asia/Aden":           { paletteId: "desert-oasis", themeId: "desert-oasis", regionLabel: "Yemen",        regionCode: "YE" },
  // ── Patagonia ─────────────────────────────────────────────────────────────────
  "America/Punta_Arenas":          { paletteId: "patagonia", themeId: "patagonia", regionLabel: "Patagonia (Chile)",  regionCode: "CL" },
  "America/Argentina/Ushuaia":     { paletteId: "patagonia", themeId: "patagonia", regionLabel: "Tierra del Fuego",   regionCode: "AR" },
  // ── Latin America — Andes & Amazon ───────────────────────────────────────────
  "America/Sao_Paulo":             { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Brazil",     regionCode: "BR" },
  "America/Manaus":                { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Brazil",     regionCode: "BR" },
  "America/Bogota":                { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Colombia",   regionCode: "CO" },
  "America/Lima":                  { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Peru",       regionCode: "PE" },
  "America/Santiago":              { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Chile",      regionCode: "CL" },
  "America/Argentina/Buenos_Aires":{ paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Argentina",  regionCode: "AR" },
  "America/Caracas":               { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Venezuela",  regionCode: "VE" },
  "America/Guayaquil":             { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Ecuador",    regionCode: "EC" },
  "America/La_Paz":                { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Bolivia",    regionCode: "BO" },
  "America/Asuncion":              { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Paraguay",   regionCode: "PY" },
  "America/Montevideo":            { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Uruguay",    regionCode: "UY" },
  "America/Mexico_City":           { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Mexico",     regionCode: "MX" },
  "America/Monterrey":             { paletteId: "andes-amazon", themeId: "andes-amazon", regionLabel: "Mexico",     regionCode: "MX" },
  // ── North America — Pacific coast ────────────────────────────────────────────
  "America/Vancouver":      { paletteId: "pacific-nw",     themeId: "pacific-nw",     regionLabel: "British Columbia",  regionCode: "CA" },
  "America/Los_Angeles":    { paletteId: "california-sw",  themeId: "california-sw",  regionLabel: "California",        regionCode: "US" },
  "America/San_Francisco":  { paletteId: "california-sw",  themeId: "california-sw",  regionLabel: "California",        regionCode: "US" },
  "America/San_Diego":      { paletteId: "california-sw",  themeId: "california-sw",  regionLabel: "California",        regionCode: "US" },
  "America/Seattle":        { paletteId: "pacific-nw",     themeId: "pacific-nw",     regionLabel: "Pacific Northwest", regionCode: "US" },
  "America/Portland":       { paletteId: "pacific-nw",     themeId: "pacific-nw",     regionLabel: "Oregon",            regionCode: "US" },
  "America/Anchorage":      { paletteId: "pacific-nw",     themeId: "pacific-nw",     regionLabel: "Alaska",            regionCode: "US" },
  "Pacific/Honolulu":       { paletteId: "coastal",        themeId: "coastal",        regionLabel: "Hawaii",            regionCode: "US" },
  // ── North America — California & Southwest ────────────────────────────────────
  "America/Phoenix":        { paletteId: "california-sw",  themeId: "california-sw",  regionLabel: "Arizona",           regionCode: "US" },
  "America/Las_Vegas":      { paletteId: "california-sw",  themeId: "california-sw",  regionLabel: "Nevada",            regionCode: "US" },
  "America/Albuquerque":    { paletteId: "california-sw",  themeId: "california-sw",  regionLabel: "New Mexico",        regionCode: "US" },
  // ── North America — Rocky Mountain ───────────────────────────────────────────
  "America/Denver":         { paletteId: "rocky-mountain", themeId: "rocky-mountain", regionLabel: "Colorado",          regionCode: "US" },
  "America/Boise":          { paletteId: "rocky-mountain", themeId: "rocky-mountain", regionLabel: "Idaho",             regionCode: "US" },
  // ── North America — Great Plains / Central ────────────────────────────────────
  "America/Chicago":        { paletteId: "great-plains",   themeId: "great-plains",   regionLabel: "Central USA",       regionCode: "US" },
  "America/Winnipeg":       { paletteId: "great-plains",   themeId: "great-plains",   regionLabel: "Manitoba",          regionCode: "CA" },
  "America/Regina":         { paletteId: "great-plains",   themeId: "great-plains",   regionLabel: "Saskatchewan",      regionCode: "CA" },
  "America/Edmonton":       { paletteId: "great-plains",   themeId: "great-plains",   regionLabel: "Alberta",           regionCode: "CA" },
  "America/Dallas":         { paletteId: "great-plains",   themeId: "great-plains",   regionLabel: "Texas",             regionCode: "US" },
  "America/Houston":        { paletteId: "great-plains",   themeId: "great-plains",   regionLabel: "Texas",             regionCode: "US" },
  // ── North America — Eastern Seaboard ─────────────────────────────────────────
  "America/New_York":       { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Eastern USA",      regionCode: "US" },
  "America/Toronto":        { paletteId: "ontario-quebec",   themeId: "ontario-quebec",   regionLabel: "Ontario",          regionCode: "CA" },
  "America/Halifax":        { paletteId: "maritime-canada",  themeId: "maritime-canada",  regionLabel: "Atlantic Canada",  regionCode: "CA" },
  "America/Montreal":       { paletteId: "ontario-quebec",   themeId: "ontario-quebec",   regionLabel: "Quebec",           regionCode: "CA" },
  "America/Boston":         { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "New England",      regionCode: "US" },
  "America/Detroit":        { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Michigan",         regionCode: "US" },
  "America/Indiana/Indianapolis": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Indiana",   regionCode: "US" },
  "America/St_Johns":       { paletteId: "maritime-canada",  themeId: "maritime-canada",  regionLabel: "Newfoundland",     regionCode: "CA" },
  "America/Miami":          { paletteId: "coastal",           themeId: "coastal",           regionLabel: "Florida",          regionCode: "US" },
  // ── North America — Arctic Canada (Nordic) ────────────────────────────────────
  "America/Whitehorse":     { paletteId: "canadian-arctic", themeId: "canadian-arctic", regionLabel: "Yukon",            regionCode: "CA" },
  "America/Yellowknife":    { paletteId: "nordic", themeId: "nordic", regionLabel: "Northwest Territories", regionCode: "CA" },
  "America/Iqaluit":        { paletteId: "nordic", themeId: "nordic", regionLabel: "Nunavut",               regionCode: "CA" },
};

// Timezone → sub-region code (state/province) — for wizard pre-selection
export const TZ_TO_SUBREGION: Record<string, string> = {
  // ── Australia ───────────────────────────────────────────────────────────────
  "Australia/Sydney":      "NSW",
  "Australia/Melbourne":   "VIC",
  "Australia/Brisbane":      "QLD",
  "Australia/Lindeman":      "QLD",
  "Australia/Perth":         "WA",
  "Australia/Eucla":         "WA",
  "Australia/Darwin":        "NT",
  "Australia/Adelaide":      "SA",
  "Australia/Broken_Hill":   "SA",
  "Australia/Hobart":        "TAS",
  "Australia/Currie":        "TAS",
  "Australia/Lord_Howe":     "NSW",
  // ── New Zealand ───────────────────────────────────────────────────────────
  "Pacific/Auckland":        "AUK",
  "Pacific/Chatham":         "CAN",
  // ── UK / Ireland ────────────────────────────────────────────────────────────
  "Europe/London":           "ENG",
  "Europe/Dublin":           "ENG",
  // ── US ──────────────────────────────────────────────────────────────────────
  "America/Los_Angeles":     "CA",
  "America/San_Francisco":   "CA",
  "America/San_Diego":       "CA",
  "America/Seattle":         "WA",
  "America/Portland":        "OR",
  "America/Anchorage":       "AK",
  "Pacific/Honolulu":        "HI",
  "America/Phoenix":         "AZ",
  "America/Las_Vegas":       "NV",
  "America/Albuquerque":     "NM",
  "America/Denver":          "CO",
  "America/Boise":           "ID",
  "America/Chicago":         "IL",
  "America/Dallas":          "TX",
  "America/Houston":         "TX",
  "America/New_York":        "NY",
  "America/Boston":          "MA",
  "America/Detroit":         "MI",
  "America/Indiana/Indianapolis": "IN",
  "America/Miami":           "FL",
  // ── Canada ──────────────────────────────────────────────────────────────────
  "America/Vancouver":       "BC",
  "America/Toronto":         "ON",
  "America/Montreal":        "QC",
  "America/Halifax":         "NS",
  "America/St_Johns":        "NL",
  "America/Edmonton":        "AB",
  "America/Winnipeg":        "MB",
  "America/Regina":          "SK",
  "America/Whitehorse":      "YT",
  "America/Yellowknife":     "NT",
  "America/Iqaluit":         "NU",
  // ── South Africa ────────────────────────────────────────────────────────────
  "Africa/Johannesburg":     "GP",
  "Africa/Cape_Town":        "WC",
};

// No prefix fallbacks — if timezone isn't in the map, fall back to Earthy (global default).
// This is honest: "we don't know" is better than a wrong guess.

const DEFAULT_RESULT: LocaleThemeResult = {
  paletteId: "earthy",
  themeId: "earthy",
  regionLabel: "Global",
  regionCode: "GLOBAL",
  source: "auto-detect",
};

/** Detect theme from browser timezone */
export function detectLocaleTheme(): LocaleThemeResult {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const exact = TZ_REGION_MAP[tz];
    if (exact) return { ...exact, source: "auto-detect" };
  } catch {
    // Intl not available
  }
  return DEFAULT_RESULT;
}

/** Get saved user override (if any) */
export function getSavedLocaleOverride(): LocaleThemeResult | null {
  const raw = localStorage.getItem(THEME_LOCALE_KEY);
  return safeParseJson(raw, null) as LocaleThemeResult | null;
}

/** Save a user-chosen theme override */
export function saveLocaleOverride(result: Omit<LocaleThemeResult, "source">): void {
  const full: LocaleThemeResult = { ...result, source: "user-override" };
  localStorage.setItem(THEME_LOCALE_KEY, JSON.stringify(full));
}

/** Clear user override (revert to auto-detect) */
export function clearLocaleOverride(): void {
  localStorage.removeItem(THEME_LOCALE_KEY);
}

/** Get the effective theme — respects override > auto-detect */
export function getEffectiveLocaleTheme(): LocaleThemeResult {
  const override = getSavedLocaleOverride();
  if (override) return override;
  return detectLocaleTheme();
}

// ── Sub-region → palette mapping ─────────────────────────────────────────────
// Maps state/province codes to the most fitting palette for that area.
// Used when IP detection returns a sub-region so we can be more precise.

const SUB_REGION_PALETTE_MAP: Record<string, { paletteId: string; themeId: string; regionLabel: string }> = {
  // ── Australia ────────────────────────────────────────────────────────────────
  // Each state now gets its own precise palette
  "NSW": { paletteId: "coastal-nsw",        themeId: "coastal-nsw",        regionLabel: "New South Wales" },
  "VIC": { paletteId: "temperate-south",    themeId: "temperate-south",    regionLabel: "Victoria" },
  "QLD": { paletteId: "queensland-tropical",themeId: "queensland-tropical",regionLabel: "Queensland" },
  "TAS": { paletteId: "temperate-south",    themeId: "temperate-south",    regionLabel: "Tasmania" },
  "ACT": { paletteId: "coastal-nsw",        themeId: "coastal-nsw",        regionLabel: "Australian Capital Territory" },
  "WA":  { paletteId: "western-australia",  themeId: "western-australia",  regionLabel: "Western Australia" },
  "SA":  { paletteId: "south-australia",    themeId: "south-australia",    regionLabel: "South Australia" },
  "NT":  { paletteId: "outback",            themeId: "outback",            regionLabel: "Northern Territory" },

  // ── South Africa ─────────────────────────────────────────────────────────────
  // Cape regions → fynbos; interior/highveld → highveld
  "WC":    { paletteId: "fynbos",   themeId: "fynbos",   regionLabel: "Western Cape" },
  "EC":    { paletteId: "fynbos",   themeId: "fynbos",   regionLabel: "Eastern Cape" },
  "KZN":   { paletteId: "fynbos",   themeId: "fynbos",   regionLabel: "KwaZulu-Natal" },
  "NC":    { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "North Carolina" }, // US NC (default)
  "NC_ZA": { paletteId: "highveld", themeId: "highveld", regionLabel: "Northern Cape" }, // ZA Northern Cape
  "FS":  { paletteId: "highveld", themeId: "highveld", regionLabel: "Free State" },
  "NW":  { paletteId: "highveld", themeId: "highveld", regionLabel: "North West" },
  "GP":  { paletteId: "highveld", themeId: "highveld", regionLabel: "Gauteng" },
  "MP":  { paletteId: "highveld", themeId: "highveld", regionLabel: "Mpumalanga" },
  "LP":  { paletteId: "highveld", themeId: "highveld", regionLabel: "Limpopo" },

  // ── USA — Pacific Coast ───────────────────────────────────────────────────────
  "CA_US": { paletteId: "california-sw", themeId: "california-sw", regionLabel: "California" },
  "OR":    { paletteId: "pacific-nw",    themeId: "pacific-nw",    regionLabel: "Oregon" },
  "WA_US": { paletteId: "pacific-nw",    themeId: "pacific-nw",    regionLabel: "Washington" },
  "AK":    { paletteId: "pacific-nw",    themeId: "pacific-nw",    regionLabel: "Alaska" },
  "HI":    { paletteId: "coastal",       themeId: "coastal",       regionLabel: "Hawaii" },

  // ── USA — California & Southwest ─────────────────────────────────────────────
  "AZ": { paletteId: "california-sw", themeId: "california-sw", regionLabel: "Arizona" },
  "NM": { paletteId: "california-sw", themeId: "california-sw", regionLabel: "New Mexico" },
  "NV": { paletteId: "california-sw", themeId: "california-sw", regionLabel: "Nevada" },
  "UT": { paletteId: "california-sw", themeId: "california-sw", regionLabel: "Utah" },

  // ── USA — Rocky Mountain ──────────────────────────────────────────────────────
  "CO": { paletteId: "rocky-mountain", themeId: "rocky-mountain", regionLabel: "Colorado" },
  "MT": { paletteId: "rocky-mountain", themeId: "rocky-mountain", regionLabel: "Montana" },
  "WY": { paletteId: "rocky-mountain", themeId: "rocky-mountain", regionLabel: "Wyoming" },
  "ID": { paletteId: "rocky-mountain", themeId: "rocky-mountain", regionLabel: "Idaho" },

  // ── USA — Great Plains / Central ──────────────────────────────────────────────
  "TX": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Texas" },
  "OK": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Oklahoma" },
  "KS": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Kansas" },
  "NE": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Nebraska" },
  "SD": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "South Dakota" },
  "ND": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "North Dakota" },
  "IA": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Iowa" },
  "MO": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Missouri" },
  "MN": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Minnesota" },
  "WI": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Wisconsin" },
  "IL": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Illinois" },
  "IN": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Indiana" },
  "MI": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Michigan" },
  "OH": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Ohio" },
  "AR": { paletteId: "great-plains", themeId: "great-plains", regionLabel: "Arkansas" },

  // ── USA — Southeast ───────────────────────────────────────────────────────────
  // FL is subtropical coast → coastal; rest of south → eastern-seaboard
  "FL": { paletteId: "coastal",          themeId: "coastal",          regionLabel: "Florida" },
  "GA": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Georgia" },
  "SC": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "South Carolina" },
  "NC": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "North Carolina" },
  "VA": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Virginia" },
  "TN": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Tennessee" },
  "AL": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Alabama" },
  "MS": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Mississippi" },
  "LA": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Louisiana" },
  "KY": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Kentucky" },
  "WV": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "West Virginia" },

  // ── USA — Northeast ───────────────────────────────────────────────────────────
  "NY": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "New York" },
  "PA": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Pennsylvania" },
  "NJ": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "New Jersey" },
  "CT": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Connecticut" },
  "RI": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Rhode Island" },
  "MA": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Massachusetts" },
  "NH": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "New Hampshire" },
  "VT": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Vermont" },
  "ME": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Maine" },
  "MD": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Maryland" },
  "DE": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Delaware" },

  // ── Canada ────────────────────────────────────────────────────────────────────
  // Pacific coast → pacific-nw; prairies → great-plains; east → eastern-seaboard; north → nordic
  "BC": { paletteId: "pacific-nw",       themeId: "pacific-nw",       regionLabel: "British Columbia" },
  "AB": { paletteId: "great-plains",     themeId: "great-plains",     regionLabel: "Alberta" },
  "SK": { paletteId: "great-plains",     themeId: "great-plains",     regionLabel: "Saskatchewan" },
  "MB": { paletteId: "great-plains",     themeId: "great-plains",     regionLabel: "Manitoba" },
  "ON": { paletteId: "eastern-seaboard", themeId: "eastern-seaboard", regionLabel: "Ontario" },
  "QC": { paletteId: "ontario-quebec",   themeId: "ontario-quebec",   regionLabel: "Quebec" },
  "NS": { paletteId: "maritime-canada",  themeId: "maritime-canada",  regionLabel: "Nova Scotia" },
  "NB": { paletteId: "maritime-canada",  themeId: "maritime-canada",  regionLabel: "New Brunswick" },
  "NL": { paletteId: "maritime-canada",  themeId: "maritime-canada",  regionLabel: "Newfoundland and Labrador" },
  "PE": { paletteId: "maritime-canada",  themeId: "maritime-canada",  regionLabel: "Prince Edward Island" },
  "NT_CA": { paletteId: "canadian-arctic", themeId: "canadian-arctic", regionLabel: "Northwest Territories" },
  "NU":    { paletteId: "canadian-arctic", themeId: "canadian-arctic", regionLabel: "Nunavut" },
  "YT":    { paletteId: "canadian-arctic", themeId: "canadian-arctic", regionLabel: "Yukon" },

  // ── United Kingdom ────────────────────────────────────────────────────────────
  "ENG": { paletteId: "uk-moorland",      themeId: "uk-moorland",      regionLabel: "England" },
  "SCT": { paletteId: "dark-forest",      themeId: "dark-forest",      regionLabel: "Scotland" },
  "WLS": { paletteId: "welsh-valleys",    themeId: "welsh-valleys",    regionLabel: "Wales" },
  "NIR": { paletteId: "northern-ireland", themeId: "northern-ireland", regionLabel: "Northern Ireland" },
  "LKD": { paletteId: "lake-district",    themeId: "lake-district",    regionLabel: "Lake District" },
  "YRK": { paletteId: "uk-moorland",      themeId: "uk-moorland",      regionLabel: "Yorkshire" },
  "CRN": { paletteId: "uk-moorland",      themeId: "uk-moorland",      regionLabel: "Cornwall" },
  "PKD": { paletteId: "uk-moorland",      themeId: "uk-moorland",      regionLabel: "Peak District" },
  "NTH": { paletteId: "dark-forest",      themeId: "dark-forest",      regionLabel: "Northumberland" },

  // ── New Zealand — all regions → aotearoa ─────────────────────────────────────
  "AUK": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Auckland" },
  "WGN": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Wellington" },
  "CAN": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Canterbury" },
  "WKO": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Waikato" },
  "BOP": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Bay of Plenty" },
  "OTA": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Otago" },
  "MWT": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Manawatu-Whanganui" },
  "HKB": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Hawke's Bay" },
  "TAS_NZ": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Tasman" },
  "NSN": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Nelson" },
  "MBH": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Marlborough" },
  "WTC": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "West Coast" },
  "GIS": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Gisborne" },
  "TKI": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Taranaki" },
  "STL": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Southland" },
  "NTL": { paletteId: "aotearoa", themeId: "aotearoa", regionLabel: "Northland" },
};

/**
 * Get the best palette for a given sub-region code.
 * Some codes clash between countries (e.g. "WA" = Western Australia AND Washington state),
 * so pass countryCode to disambiguate.
 */
export function getThemeForSubRegion(
  subRegionCode: string,
  countryCode: string,
): LocaleThemeResult | null {
  // Disambiguate clashing codes between countries
  let lookupCode = subRegionCode.toUpperCase();
  const cc = countryCode.toUpperCase();

  // WA = Western Australia (AU) vs Washington state (US)
  if (lookupCode === "WA" && cc === "US") lookupCode = "WA_US";
  // CA = California (US) vs Canada country code — only applies when country is US
  if (lookupCode === "CA" && cc === "US") lookupCode = "CA_US";
  // NT = Northern Territory (AU) vs Northwest Territories (CA)
  if (lookupCode === "NT" && cc === "CA") lookupCode = "NT_CA";
  // TAS = Tasmania (AU) vs Tasman region (NZ)
  if (lookupCode === "TAS" && cc === "NZ") lookupCode = "TAS_NZ";
  // NS = Nova Scotia (CA) vs no clash — fine as-is
  // NC = Northern Cape (ZA) vs North Carolina (US) — both map to same key "NC"
  // ZA's NC → highveld, US's NC → eastern-seaboard: disambiguate
  if (lookupCode === "NC" && cc === "ZA") lookupCode = "NC_ZA";
  if (lookupCode === "NC" && cc === "US") lookupCode = "NC"; // US NC stays

  const match = SUB_REGION_PALETTE_MAP[lookupCode];
  if (!match) return null;
  return {
    ...match,
    regionCode: countryCode.toUpperCase(),
    source: "auto-detect",
  };
}

/** Update theme based on a setup location country code */
export function getThemeForCountry(countryCode: string): LocaleThemeResult | null {
  const map: Record<string, { paletteId: string; themeId: string; regionLabel: string }> = {
    ZA: { paletteId: "highveld",           themeId: "highveld",           regionLabel: "South Africa" },
    AU: { paletteId: "coastal-nsw",        themeId: "coastal-nsw",        regionLabel: "Australia" },
    NZ: { paletteId: "aotearoa",           themeId: "aotearoa",           regionLabel: "New Zealand" },
    GB: { paletteId: "uk-moorland",        themeId: "uk-moorland",        regionLabel: "United Kingdom" },
    IE: { paletteId: "uk-moorland",        themeId: "uk-moorland",        regionLabel: "Ireland" },
    US: { paletteId: "great-plains",       themeId: "great-plains",       regionLabel: "United States" },
    CA: { paletteId: "ontario-quebec",     themeId: "ontario-quebec",     regionLabel: "Canada" },
    DE: { paletteId: "nordic",             themeId: "nordic",             regionLabel: "Germany" },
    FR: { paletteId: "nordic",             themeId: "nordic",             regionLabel: "France" },
    SE: { paletteId: "nordic",             themeId: "nordic",             regionLabel: "Sweden" },
    NO: { paletteId: "nordic",             themeId: "nordic",             regionLabel: "Norway" },
    ES: { paletteId: "mediterranean",      themeId: "mediterranean",      regionLabel: "Spain" },
    IT: { paletteId: "mediterranean",      themeId: "mediterranean",      regionLabel: "Italy" },
    GR: { paletteId: "mediterranean",      themeId: "mediterranean",      regionLabel: "Greece" },
    PT: { paletteId: "mediterranean",      themeId: "mediterranean",      regionLabel: "Portugal" },
    MA: { paletteId: "mediterranean",      themeId: "mediterranean",      regionLabel: "Morocco" },
    IN: { paletteId: "indian-subcontinent",themeId: "indian-subcontinent",regionLabel: "India" },
    BD: { paletteId: "indian-subcontinent",themeId: "indian-subcontinent",regionLabel: "Bangladesh" },
    PK: { paletteId: "indian-subcontinent",themeId: "indian-subcontinent",regionLabel: "Pakistan" },
    NP: { paletteId: "indian-subcontinent",themeId: "indian-subcontinent",regionLabel: "Nepal" },
    LK: { paletteId: "indian-subcontinent",themeId: "indian-subcontinent",regionLabel: "Sri Lanka" },
    TH: { paletteId: "tropical-monsoon",   themeId: "tropical-monsoon",   regionLabel: "Thailand" },
    ID: { paletteId: "tropical-monsoon",   themeId: "tropical-monsoon",   regionLabel: "Indonesia" },
    PH: { paletteId: "tropical-monsoon",   themeId: "tropical-monsoon",   regionLabel: "Philippines" },
    MY: { paletteId: "tropical-monsoon",   themeId: "tropical-monsoon",   regionLabel: "Malaysia" },
    VN: { paletteId: "tropical-monsoon",   themeId: "tropical-monsoon",   regionLabel: "Vietnam" },
    SG: { paletteId: "tropical-monsoon",   themeId: "tropical-monsoon",   regionLabel: "Singapore" },
    KE: { paletteId: "savanna",            themeId: "savanna",            regionLabel: "Kenya" },
    TZ: { paletteId: "savanna",            themeId: "savanna",            regionLabel: "Tanzania" },
    ET: { paletteId: "savanna",            themeId: "savanna",            regionLabel: "Ethiopia" },
    UG: { paletteId: "savanna",            themeId: "savanna",            regionLabel: "Uganda" },
    NG: { paletteId: "savanna",            themeId: "savanna",            regionLabel: "Nigeria" },
    GH: { paletteId: "savanna",            themeId: "savanna",            regionLabel: "Ghana" },
    BR: { paletteId: "andes-amazon",       themeId: "andes-amazon",       regionLabel: "Brazil" },
    CO: { paletteId: "andes-amazon",       themeId: "andes-amazon",       regionLabel: "Colombia" },
    PE: { paletteId: "andes-amazon",       themeId: "andes-amazon",       regionLabel: "Peru" },
    CL: { paletteId: "andes-amazon",       themeId: "andes-amazon",       regionLabel: "Chile" },
    AR: { paletteId: "andes-amazon",       themeId: "andes-amazon",       regionLabel: "Argentina" },
    MX: { paletteId: "andes-amazon",       themeId: "andes-amazon",       regionLabel: "Mexico" },
  };
  const match = map[countryCode.toUpperCase()];
  if (!match) return null;
  return { ...match, regionCode: countryCode.toUpperCase(), source: "setup-location" };
}

/** All available regional themes for the picker UI */
export const REGIONAL_THEMES: Array<{
  id: string;
  paletteId: string;
  label: string;
  region: string;
  regionCode: string;
  flag: string;
  tagline: string;
  group: string;
}> = [
  // ── Australia ──
  { id: "queensland-tropical", paletteId: "queensland-tropical", label: "Tropical North",           region: "QLD · Far North",  regionCode: "AU", flag: "🇦🇺", tagline: "Coral Sea turquoise, Daintree green, cane gold",      group: "Australia" },
  { id: "coastal-nsw",         paletteId: "coastal-nsw",         label: "Pacific Coast",            region: "NSW · ACT",        regionCode: "AU", flag: "🇦🇺", tagline: "Pacific blue, bleached sand, Byron sunrise",         group: "Australia" },
  { id: "western-australia",   paletteId: "western-australia",   label: "Red Earth & Indian Ocean", region: "WA",               regionCode: "AU", flag: "🇦🇺", tagline: "Pilbara red, Indian Ocean blue, Kimberley gold",     group: "Australia" },
  { id: "south-australia",     paletteId: "south-australia",     label: "Flinders & Barossa",       region: "SA",               regionCode: "AU", flag: "🇦🇺", tagline: "Flinders ochre, Barossa vine, Coorong teal",         group: "Australia" },
  { id: "outback",             paletteId: "outback",             label: "Pure Outback",             region: "NT · Outback",     regionCode: "AU", flag: "🇦🇺", tagline: "Spinifex gold, red earth, ironbark, vast sky",       group: "Australia" },
  { id: "temperate-south",     paletteId: "temperate-south",     label: "Temperate South",          region: "VIC · TAS",        regionCode: "AU", flag: "🇦🇺", tagline: "Cool rainforest, Great Ocean Road, Tassie wild",     group: "Australia" },
  // ── South Africa ──
  { id: "fynbos",           paletteId: "fynbos",           label: "Fynbos & Cape",        region: "South Africa (Cape)",          regionCode: "ZA",    flag: "🇿🇦",   tagline: "Cape coastline, fynbos honey, sandstone",            group: "South Africa" },
  { id: "highveld",         paletteId: "highveld",         label: "Highveld Gold",        region: "South Africa (Interior)",      regionCode: "ZA",    flag: "🇿🇦",   tagline: "Dry grass, burnt sienna, storm sky",                 group: "South Africa" },
  // ── New Zealand ──
  { id: "aotearoa",         paletteId: "aotearoa",         label: "Aotearoa",             region: "New Zealand",                  regionCode: "NZ",    flag: "🇳🇿",   tagline: "Pounamu jade, silver fern, volcanic black",          group: "New Zealand" },
  // ── Europe & UK ──
  { id: "nordic",           paletteId: "nordic",           label: "Nordic Slate",         region: "Northern Europe",              regionCode: "EU",    flag: "🇪🇺",   tagline: "Birch white, steel blue, fjord, slate charcoal",     group: "Europe & UK" },
  { id: "mediterranean",    paletteId: "mediterranean",    label: "Mediterranean",        region: "Southern Europe · N. Africa",  regionCode: "EU",    flag: "🌊",    tagline: "Terracotta, olive grove, limestone, cobalt sea",     group: "Europe & UK" },
  { id: "uk-moorland",      paletteId: "uk-moorland",      label: "English Moorland",     region: "England",                      regionCode: "GB",    flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", tagline: "Heather moor, slate, Cornish coast, bracken",        group: "Europe & UK" },
  { id: "dark-forest",      paletteId: "dark-forest",      label: "Scottish Highlands",   region: "Scotland",                     regionCode: "SCT",   flag: "🏴󠁧󠁢󠁳󠁣󠁴󠁿", tagline: "Deep moss, ember glow, highland storm, peat",        group: "Europe & UK" },
  { id: "welsh-valleys",    paletteId: "welsh-valleys",    label: "Wales",                region: "Wales",                        regionCode: "WLS",   flag: "🏴󠁧󠁢󠁷󠁬󠁳󠁿", tagline: "Snowdonia green, slate grey, Atlantic coast",        group: "Europe & UK" },
  { id: "northern-ireland", paletteId: "northern-ireland", label: "Northern Ireland",     region: "Northern Ireland",             regionCode: "NIR",   flag: "🇬🇧", tagline: "Giant's Causeway, emerald fields, Atlantic cliffs",  group: "Europe & UK" },
  { id: "lake-district",    paletteId: "lake-district",    label: "Lake District",        region: "Cumbria, England",             regionCode: "LKD",   flag: "🏔️", tagline: "Fell green, tarn blue, dry stone walls",            group: "Europe & UK" },
  // ── North America ──
  { id: "pacific-nw",       paletteId: "pacific-nw",       label: "Pacific Northwest",    region: "BC · OR · WA · AK",            regionCode: "NA",    flag: "🌲",    tagline: "Cedar red, forest moss, Pacific rain grey",          group: "North America" },
  { id: "california-sw",    paletteId: "california-sw",    label: "California & Southwest", region: "CA · AZ · NM · NV · UT",     regionCode: "US",    flag: "☀️",    tagline: "Golden hills, Pacific blue, Joshua tree desert",     group: "North America" },
  { id: "rocky-mountain",   paletteId: "rocky-mountain",   label: "Rocky Mountain",       region: "CO · MT · WY · ID",            regionCode: "US",    flag: "🏔️",   tagline: "Alpine aspen gold, big sky, granite peaks",          group: "North America" },
  { id: "great-plains",     paletteId: "great-plains",     label: "Great Plains",         region: "Central USA · Prairies",       regionCode: "US",    flag: "🌾",    tagline: "Prairie gold, big sky, mesa red, sage",              group: "North America" },
  { id: "eastern-seaboard", paletteId: "eastern-seaboard", label: "Eastern Seaboard",     region: "Eastern USA & Canada",         regionCode: "US",    flag: "🍂",    tagline: "Autumn maple, granite, Atlantic coast",              group: "North America" },
  // ── Canada ──
  { id: "british-columbia",  paletteId: "british-columbia",  label: "British Columbia",   region: "British Columbia, Canada",     regionCode: "CA",    flag: "🇨🇦",   tagline: "Pacific rainforest, cedar, Coast Mountains snow",    group: "North America" },
  { id: "alberta",           paletteId: "alberta",           label: "Alberta",            region: "Alberta, Canada",              regionCode: "CA",    flag: "🇨🇦",   tagline: "Prairie gold, Rocky Mountains, big sky",             group: "North America" },
  { id: "ontario-quebec",    paletteId: "ontario-quebec",    label: "Ontario & Quebec",   region: "Central Canada",               regionCode: "CA",    flag: "🍁",    tagline: "Autumn maple, Laurentian forest, Great Lakes",       group: "North America" },
  { id: "maritime-canada",   paletteId: "maritime-canada",   label: "Maritime Canada",    region: "Nova Scotia · NB · PEI",       regionCode: "CA",    flag: "🦞",    tagline: "Atlantic coast, lobster red, Acadian gold",          group: "North America" },
  { id: "canadian-arctic",   paletteId: "canadian-arctic",   label: "Canadian Arctic",    region: "Yukon · NWT · Nunavut",        regionCode: "CA",    flag: "🌌",    tagline: "Aurora borealis, tundra, midnight sun",              group: "North America" },
  // ── Asia & Tropics ──
  { id: "tropical-monsoon",     paletteId: "tropical-monsoon",     label: "Tropical Monsoon",       region: "SE Asia · Pacific",            regionCode: "AS",    flag: "🌴",    tagline: "Jungle green, temple gold, monsoon sky",             group: "Asia & Tropics" },
  { id: "indian-subcontinent",  paletteId: "indian-subcontinent",  label: "Indian Subcontinent",    region: "India · Pakistan · Nepal",     regionCode: "IN",    flag: "🇮🇳",   tagline: "Rajasthan ochre, Kerala green, Himalayan slate",     group: "Asia & Tropics" },
  // ── Africa ──
  { id: "savanna",              paletteId: "savanna",              label: "Savanna",                region: "East & West Africa",           regionCode: "AF",    flag: "🌍",    tagline: "Acacia gold, laterite red, big sky",                 group: "Africa" },
  // ── Latin America ──
  { id: "andes-amazon",         paletteId: "andes-amazon",         label: "Andes & Amazon",         region: "Latin America",                regionCode: "SA",    flag: "🌎",    tagline: "Jungle green, Andean earth, condor sky",             group: "Latin America" },
  { id: "patagonia",            paletteId: "patagonia",            label: "Patagonia",              region: "Southern South America",       regionCode: "PA",    flag: "🏔️",   tagline: "Glacier blue, wind steppe, condor grey",             group: "Latin America" },
  // ── East Asia ──
  { id: "east-asian",           paletteId: "east-asian",           label: "East Asian Minimal",     region: "Japan · Korea · China · Taiwan", regionCode: "EA",  flag: "🎋",    tagline: "Bamboo, mountain mist, ink — precise minimalism",    group: "East Asia" },
  // ── Middle East & North Africa ──
  { id: "desert-oasis",         paletteId: "desert-oasis",         label: "Desert & Oasis",         region: "Middle East · North Africa",   regionCode: "ME",    flag: "🏜️",   tagline: "Sand dune gold, oasis teal, geometric tile",         group: "Middle East & N. Africa" },
  // ── Global ──
  { id: "coastal",          paletteId: "coastal",          label: "Coastal & Cape",       region: "Global Coastal",               regionCode: "GLOBAL",flag: "🌊",    tagline: "Amber gold, ocean teal, driftwood — any coast",      group: "Global" },
  { id: "earthy",           paletteId: "earthy",           label: "Earthy Minimalist",    region: "Global",                       regionCode: "GLOBAL",flag: "🌿",    tagline: "Warm ochre, sage, bronze — refined",                 group: "Global" },
];
