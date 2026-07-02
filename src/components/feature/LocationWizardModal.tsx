/**
 * LocationWizardModal — rebuilt location step
 *
 * Flow:
 *   1a. Country confirm — "You're in Australia, right?" + solar reason why it matters
 *   1b. Region/state picker — visual tiles for the detected country
 *   1c. City search — scoped to country, rich results (city + state + type + postcode)
 *   2.  Watt thinking
 *   3.  Seasons + solar chart
 *   4.  Shade + autonomy
 *   5.  Name it
 *   6.  Done — location image
 */

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  LocationProfile, OffGridSystem, SYSTEM_TYPE_META,
  generateId, suggestLocationProfileNames,
} from "@/lib/systemData";
import { SETUPS } from "@/components/setup/data";
import { fetchSolarProfile, getWorstMonthInSeasons, getSeasonMonths, SolarProfile } from "@/lib/solarApi";
import { getThemeForCountry, getThemeForSubRegion, getSavedLocaleOverride, saveLocaleOverride } from "@/lib/themeLocale";
import { PALETTES, applyPalette, savePalette, loadSavedPaletteId } from "@/lib/palette";
import ThemeSuggestionModal from "@/components/feature/ThemeSuggestionModal";
import { supabase } from "@/lib/supabase";
import { ShadeRiskLevel } from "@/components/setup/ShadeRiskSelector";

// ── Types ─────────────────────────────────────────────────────────────────────

interface LocationResult {
  name: string; lat: number; lon: number; country?: string; stateCode?: string; stateName?: string;
}

interface NominatimResult {
  lat: string; lon: string; display_name: string; type?: string; class?: string;
  address?: {
    city?: string; town?: string; village?: string; suburb?: string; county?: string;
    state?: string; state_code?: string; country?: string; country_code?: string; postcode?: string;
  };
}

interface SmartDefaults {
  tilt: number; seasons: string[]; autonomyDays: number;
  shadeRisk: "low" | "medium" | "high"; explanation: string;
  tiltExplanation?: string; seasonExplanation?: string; autonomyExplanation?: string;
}

interface Props {
  system: OffGridSystem;
  existingNames: string[];
  detectedRegion?: string | null;
  detectedRegionCountry?: string | null;
  detectedSubRegionCode?: string | null;
  showDetectionDebug?: boolean;
  onSave: (profile: LocationProfile) => void;
  onCancel: () => void;
}

// ── Country data ──────────────────────────────────────────────────────────────

interface CountryMeta {
  code: string; name: string; flag: string;
  solarNote: string; // why location precision matters here
  regions?: RegionTile[];
  searchPlaceholder: string;
}

interface RegionTile {
  code: string; name: string; shortName: string; icon: string; color: string;
}

const COUNTRIES: CountryMeta[] = [
  {
    code: "AU", name: "Australia", flag: "🇦🇺",
    solarNote: "Australia spans 35° of latitude — Darwin gets 2× more winter sun than Hobart. Your state changes everything.",
    searchPlaceholder: "Search suburb, town, national park...",
    regions: [
      { code: "QLD", name: "Queensland",          shortName: "QLD", icon: "ri-sun-fill",        color: "#f97316" },
      { code: "NSW", name: "New South Wales",      shortName: "NSW", icon: "ri-water-flash-line", color: "#0ea5e9" },
      { code: "VIC", name: "Victoria",             shortName: "VIC", icon: "ri-leaf-line",        color: "#22c55e" },
      { code: "WA",  name: "Western Australia",    shortName: "WA",  icon: "ri-sun-foggy-line",  color: "#f59e0b" },
      { code: "SA",  name: "South Australia",      shortName: "SA",  icon: "ri-landscape-line",   color: "#a78bfa" },
      { code: "TAS", name: "Tasmania",             shortName: "TAS", icon: "ri-cloudy-line",      color: "#64748b" },
      { code: "NT",  name: "Northern Territory",   shortName: "NT",  icon: "ri-fire-line",        color: "#dc2626" },
      { code: "ACT", name: "ACT",                  shortName: "ACT", icon: "ri-building-line",    color: "#7c3aed" },
    ],
  },
  {
    code: "NZ", name: "New Zealand", flag: "🇳🇿",
    solarNote: "Auckland vs Queenstown differ by 5° latitude — that's a meaningful gap in winter solar. Pick your region.",
    searchPlaceholder: "Search town, region...",
    regions: [
      { code: "AUK", name: "Auckland / Northland", shortName: "Auckland", icon: "ri-sun-line",     color: "#f97316" },
      { code: "WGN", name: "Wellington",           shortName: "Wellington", icon: "ri-windy-line",   color: "#0ea5e9" },
      { code: "CAN", name: "Canterbury",           shortName: "Canterbury", icon: "ri-landscape-line",color: "#64748b" },
      { code: "OTA", name: "Otago / Southland",    shortName: "Otago",      icon: "ri-snowy-line",   color: "#38bdf8" },
    ],
  },
  {
    code: "GB", name: "United Kingdom", flag: "🇬🇧",
    solarNote: "Scotland gets 40% less annual solar than Cornwall. In the UK, your latitude is the biggest single factor in sizing.",
    searchPlaceholder: "Search town, village, postcode...",
    regions: [
      { code: "ENG", name: "England",          shortName: "England",  icon: "ri-sun-line",     color: "#dc2626" },
      { code: "SCT", name: "Scotland",         shortName: "Scotland", icon: "ri-landscape-line",color: "#1e3a5f" },
      { code: "WLS", name: "Wales",            shortName: "Wales",    icon: "ri-landscape-line",color: "#22c55e" },
      { code: "NIR", name: "Northern Ireland", shortName: "N. Ireland",icon: "ri-plant-line",  color: "#16a34a" },
    ],
  },
  {
    code: "US", name: "United States", flag: "🇺🇸",
    solarNote: "Alaska gets 3× less annual sun than Arizona. US latitude and climate zones vary enormously — state matters.",
    searchPlaceholder: "Search city, county, zip...",
    regions: [
      { code: "AZ",  name: "Southwest (AZ·NV·NM·UT)", shortName: "Southwest",   icon: "ri-sun-fill",        color: "#f97316" },
      { code: "CA",  name: "California",               shortName: "California",  icon: "ri-sun-cloudy-line", color: "#eab308" },
      { code: "TX",  name: "Texas & Great Plains",     shortName: "Texas",       icon: "ri-landscape-line",  color: "#a16207" },
      { code: "CO",  name: "Rocky Mountains",          shortName: "Rockies",     icon: "ri-landscape-line",   color: "#0ea5e9" },
      { code: "OR",  name: "Pacific Northwest",        shortName: "Pacific NW",  icon: "ri-leaf-line",       color: "#16a34a" },
      { code: "NY",  name: "Northeast",                shortName: "Northeast",   icon: "ri-building-line",   color: "#7c3aed" },
      { code: "FL",  name: "Southeast & Florida",      shortName: "Southeast",   icon: "ri-water-flash-line",color: "#06b6d4" },
      { code: "AK",  name: "Alaska",                   shortName: "Alaska",      icon: "ri-snowy-line",      color: "#475569" },
    ],
  },
  {
    code: "CA", name: "Canada", flag: "🇨🇦",
    solarNote: "Vancouver sees 40% more annual sun than Nunavut. Canada's solar map stretches from tropical equivalent to arctic.",
    searchPlaceholder: "Search city, town...",
    regions: [
      { code: "BC", name: "British Columbia", shortName: "BC",       icon: "ri-leaf-line",       color: "#16a34a" },
      { code: "AB", name: "Alberta",          shortName: "Alberta",  icon: "ri-landscape-line",  color: "#f59e0b" },
      { code: "ON", name: "Ontario",          shortName: "Ontario",  icon: "ri-building-line",   color: "#7c3aed" },
      { code: "QC", name: "Quebec",           shortName: "Quebec",   icon: "ri-leaf-line",      color: "#dc2626" },
      { code: "NS", name: "Maritime Canada",  shortName: "Maritimes",icon: "ri-anchor-line",     color: "#0ea5e9" },
      { code: "YT", name: "Yukon / Arctic",   shortName: "Arctic",   icon: "ri-snowy-line",      color: "#475569" },
    ],
  },
  {
    code: "ZA", name: "South Africa", flag: "🇿🇦",
    solarNote: "The Western Cape has Mediterranean sun patterns; the Highveld has thunderstorm seasons. Region drives your seasonal setup.",
    searchPlaceholder: "Search town, suburb...",
    regions: [
      { code: "WC",  name: "Western Cape",   shortName: "W. Cape",  icon: "ri-water-flash-line", color: "#0ea5e9" },
      { code: "GP",  name: "Gauteng",        shortName: "Gauteng",  icon: "ri-building-line",    color: "#eab308" },
      { code: "KZN", name: "KwaZulu-Natal",  shortName: "KZN",      icon: "ri-sun-fill",         color: "#f97316" },
      { code: "EC",  name: "Eastern Cape",   shortName: "E. Cape",  icon: "ri-landscape-line",   color: "#a16207" },
    ],
  },
];

// Other countries without full region maps
const OTHER_COUNTRIES: { code: string; name: string; flag: string }[] = [
  { code: "DE", name: "Germany", flag: "🇩🇪" },
  { code: "FR", name: "France", flag: "🇫🇷" },
  { code: "IT", name: "Italy", flag: "🇮🇹" },
  { code: "ES", name: "Spain", flag: "🇪🇸" },
  { code: "NO", name: "Norway", flag: "🇳🇴" },
  { code: "SE", name: "Sweden", flag: "🇸🇪" },
  { code: "PT", name: "Portugal", flag: "🇵🇹" },
  { code: "GR", name: "Greece", flag: "🇬🇷" },
  { code: "IN", name: "India", flag: "🇮🇳" },
  { code: "TH", name: "Thailand", flag: "🇹🇭" },
  { code: "ID", name: "Indonesia", flag: "🇮🇩" },
  { code: "MX", name: "Mexico", flag: "🇲🇽" },
  { code: "BR", name: "Brazil", flag: "🇧🇷" },
  { code: "CL", name: "Chile", flag: "🇨🇱" },
  { code: "KE", name: "Kenya", flag: "🇰🇪" },
];

// ── Constants ─────────────────────────────────────────────────────────────────

const SEASON_COLORS: Record<string, string> = {
  summer: "#f97316", autumn: "#eab308", winter: "#38bdf8", spring: "#22c55e",
};
const SEASON_ICONS: Record<string, string> = {
  summer: "ri-sun-fill", autumn: "ri-leaf-line", winter: "ri-snowy-line", spring: "ri-plant-line",
};
const SEASON_LABELS: Record<string, string> = {
  summer: "Summer", autumn: "Autumn", winter: "Winter", spring: "Spring",
};
const SHADE_OPTIONS: { id: ShadeRiskLevel; label: string; icon: string; desc: string }[] = [
  { id: "none",   label: "No shade",  icon: "ri-sun-fill",   desc: "Full sun all day" },
  { id: "low",    label: "Low",       icon: "ri-sun-line",   desc: "Morning / evening only" },
  { id: "medium", label: "Medium",    icon: "ri-cloud-line", desc: "Partial during peak hours" },
  { id: "high",   label: "Heavy",     icon: "ri-cloud-fill", desc: "Significant obstruction" },
];

// Location type labels (from Nominatim class/type)
const PLACE_TYPE_LABELS: Record<string, string> = {
  city: "City", town: "Town", village: "Village", suburb: "Suburb", hamlet: "Hamlet",
  locality: "Locality", county: "County", state: "State", region: "Region",
  national_park: "National Park", park: "Park", nature_reserve: "Reserve",
  administrative: "Region", boundary: "Region", place: "Place",
  island: "Island", peninsula: "Peninsula", bay: "Bay", beach: "Beach",
};

type Step = "country" | "region" | "search" | "thinking" | "seasons" | "confirms" | "name" | "done";

// ── Image helpers ─────────────────────────────────────────────────────────────

// Returns a season-tinted, setup-aware done-step image
// systemType: van | rv | ute | cabin | marine | shed
// seasons: selected seasons array to pick the dominant mood
function getDoneStepImage(
  locationName: string,
  country: string | null,
  systemType: string,
  seasons: string[],
  seq: string,
): string {
  const c = (country ?? "").toUpperCase();
  const w = 640;
  const h = 400; // taller 16:10 ratio so we see more scene

  // Determine seasonal mood for lighting/tone
  const hasSummer = seasons.includes("summer");
  const hasAutumn = seasons.includes("autumn");
  const hasWinter = seasons.includes("winter");
  const hasSpring = seasons.includes("spring");
  const seasonMood = hasSummer
    ? "golden summer sunlight, warm saturated colours, clear blue sky"
    : hasAutumn
    ? "soft golden autumn afternoon light, warm amber and ochre tones, low sun angle"
    : hasWinter
    ? "crisp clear winter morning light, cool blue tones, dramatic clouds"
    : "fresh spring morning light, soft warm green tones, clear sky";

  // Setup-specific subject for the foreground
  const setupSubject: Record<string, string> = {
    van: "a well-equipped campervan with solar panels on the roof parked in the scene",
    rv: "a modern motorhome with rooftop solar panels parked at a scenic rest area",
    ute: "a rugged dual-cab ute with a canopy and solar panel on top parked on the track",
    cabin: "a cosy off-grid cabin with solar panels clearly visible on the roof",
    marine: "a sailing yacht with solar panels on the bimini anchored in calm water",
    shed: "a rural shed or workshop building with solar panels covering the roof",
  };
  const subject = setupSubject[systemType] ?? setupSubject.van;

  // Location-specific scenic backdrop
  let backdrop = "dramatic natural landscape";
  if (c === "AU") {
    if (/queensland|cairns|whitsunday|townsville|tropical/i.test(locationName)) backdrop = "tropical Queensland rainforest and turquoise coast";
    else if (/gold coast|noosa|sunshine coast|byron bay/i.test(locationName)) backdrop = "Australian surf coast with white sand beach and Norfolk pines";
    else if (/outback|uluru|kimberley|pilbara|alice springs/i.test(locationName)) backdrop = "vast Australian red outback desert with ancient red earth and spinifex";
    else if (/tasmania|hobart|cradle mountain/i.test(locationName)) backdrop = "wild Tasmanian wilderness with mountain lake and ancient rainforest";
    else if (/perth|margaret river|ningaloo/i.test(locationName)) backdrop = "Western Australia Indian Ocean coastline with white limestone cliffs";
    else if (/darwin|kakadu/i.test(locationName)) backdrop = "Northern Territory tropical savanna with red sandstone escarpments";
    else if (/blue mountains|katoomba/i.test(locationName)) backdrop = "Blue Mountains eucalyptus forest valleys and sandstone cliffs";
    else backdrop = "golden Australian eucalyptus bush with wide open sky and dramatic clouds";
  } else if (c === "NZ") {
    backdrop = /queenstown|wanaka|fiord/i.test(locationName)
      ? "New Zealand Southern Alps with glacier lake and snow capped peaks"
      : "New Zealand emerald hills meeting rugged coastline";
  } else if (c === "GB") {
    backdrop = /scotland|highland|skye/i.test(locationName)
      ? "Scottish Highlands purple heather moorland and misty loch"
      : /wales/i.test(locationName)
      ? "Welsh Snowdonia mountain valley with dry stone walls"
      : "British countryside rolling green hills and dramatic sky";
  } else if (c === "US") {
    backdrop = /utah|moab|canyon/i.test(locationName)
      ? "Utah red rock desert with towering sandstone mesas"
      : /california|big sur/i.test(locationName)
      ? "California Pacific coastline with rugged Big Sur cliffs"
      : /colorado|rocky/i.test(locationName)
      ? "Colorado Rocky Mountains with golden aspen trees"
      : "American scenic landscape with open sky and mountain backdrop";
  } else if (c === "CA") {
    backdrop = /banff|jasper|rockies/i.test(locationName)
      ? "Canadian Rockies with turquoise glacial lake and pine forest"
      : "Canadian wilderness with autumn maple forest and pristine lake";
  } else if (c === "ZA") {
    backdrop = /cape town|western cape/i.test(locationName)
      ? "Western Cape South Africa fynbos coastline with Table Mountain"
      : "South African savanna with acacia trees and fiery sunset sky";
  } else if (/norway|fjord/i.test(locationName)) {
    backdrop = "Norwegian fjord with sheer cliffs and mirror calm water";
  } else if (/mediterranean|spain|italy|greece/i.test(locationName)) {
    backdrop = "Mediterranean coast with terracotta rooftops and crystal turquoise sea";
  } else if (/bali|thailand|indonesia/i.test(locationName)) {
    backdrop = "tropical Southeast Asian landscape with lush jungle and rice terraces";
  }

  const prompt = `${subject} at ${locationName}, ${backdrop}, ${seasonMood}, photorealistic wide angle photography, high quality, the vehicle or structure is clearly visible in the foreground with the scenic landscape behind it, not just sky`;

  return `https://readdy.ai/api/search-image?query=${encodeURIComponent(prompt)}&width=${w}&height=${h}&seq=wiz-done-${systemType}-${c.toLowerCase()}-${seq}&orientation=landscape`;
}

function getLocationImage(locationName: string, country: string | null, seq: string, size: "card" | "hero" = "card"): string {
  const c = (country ?? "").toUpperCase();
  const w = size === "hero" ? 800 : 640;
  const h = size === "hero" ? 400 : 280;

  if (c === "AU") {
    if (/queensland|cairns|whitsunday|townsville|tropical north/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=tropical Queensland Australia lush rainforest meets turquoise Coral Sea coast, golden hour light, vivid saturated colors, dramatic sky, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-qld-${seq}&orientation=landscape`;
    if (/gold coast|noosa|sunshine coast|byron bay/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=stunning Australian surf coast golden hour, turquoise breaking waves, white sand beach, Norfolk pines against warm sunset sky, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-coast-${seq}&orientation=landscape`;
    if (/blue mountains|katoomba/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Blue Mountains NSW Australia dramatic eucalyptus valleys, sandstone cliffs glowing orange at sunset, misty gorges, blue atmospheric haze, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-bluemtns-${seq}&orientation=landscape`;
    if (/outback|uluru|kimberley|pilbara|alice springs|coober pedy/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=vast Australian red outback desert, ancient red earth spinifex stretching to horizon, fiery sunset sky, photorealistic&width=${w}&height=${h}&seq=wiz-outback-${seq}&orientation=landscape`;
    if (/tasmania|hobart|cradle mountain/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=wild Tasmania dramatic wilderness, ancient rainforest mountain reflections in pristine lake, moody atmospheric light, photorealistic&width=${w}&height=${h}&seq=wiz-tas-${seq}&orientation=landscape`;
    if (/perth|margaret river|ningaloo/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Western Australia stunning Indian Ocean coastline, turquoise clear water, white limestone cliffs, golden afternoon sun, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-wa-${seq}&orientation=landscape`;
    if (/great ocean road|grampians/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Victoria Australia Great Ocean Road dramatic coastal scenery, limestone stacks rising from Southern Ocean, golden sunset light, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-vic-${seq}&orientation=landscape`;
    if (/darwin|kakadu/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Northern Territory Australia tropical savanna sunset, red sandstone escarpments, billabong reflection, dramatic monsoon sky, photorealistic&width=${w}&height=${h}&seq=wiz-nt-${seq}&orientation=landscape`;
    if (/adelaide|flinders|barossa/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=South Australia Flinders Ranges ancient ochre mountains, dramatic ravine gorge, golden evening light, photorealistic&width=${w}&height=${h}&seq=wiz-sa-${seq}&orientation=landscape`;
    return `https://readdy.ai/api/search-image?query=beautiful Australian landscape golden eucalyptus bush wide open sky, amber afternoon light, dramatic clouds, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-au-${seq}&orientation=landscape`;
  }
  if (c === "NZ") {
    if (/queenstown|wanaka|mount cook|fiord|milford/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=New Zealand Southern Alps glacier lake reflecting snow capped peaks, pristine turquoise water, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-nz-s-${seq}&orientation=landscape`;
    return `https://readdy.ai/api/search-image?query=New Zealand dramatic wilderness emerald hills rugged coastline, silver fern, clear sky, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-nz-${seq}&orientation=landscape`;
  }
  if (c === "GB") {
    if (/scotland|highland|skye|glencoe|loch/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Scottish Highlands misty purple heather moorland, ancient loch reflecting stormy mountain sky, moody light, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-scot-${seq}&orientation=landscape`;
    if (/wales|snowdon|brecon/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Wales dramatic Snowdonia mountains, emerald valleys, ancient stone farmhouse, brooding cloudy sky, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-wales-${seq}&orientation=landscape`;
    return `https://readdy.ai/api/search-image?query=British countryside rolling green hills, dry stone walls, golden afternoon light through clouds, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-uk-${seq}&orientation=landscape`;
  }
  if (c === "US") {
    if (/utah|moab|zion|canyon/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Utah red rock desert sandstone mesa golden hour, dramatic blue sky, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-utah-${seq}&orientation=landscape`;
    if (/arizona|grand canyon|sedona/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Arizona saguaro cactus silhouettes vibrant orange sunset sky, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-az-${seq}&orientation=landscape`;
    if (/california|big sur|yosemite/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=California dramatic Pacific coastline Big Sur cliffs turquoise ocean golden hour, photorealistic&width=${w}&height=${h}&seq=wiz-ca-${seq}&orientation=landscape`;
    if (/colorado|rocky mountain|aspen/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Colorado Rocky Mountains golden aspen trees snow capped peaks crystal alpine sky, photorealistic&width=${w}&height=${h}&seq=wiz-co-${seq}&orientation=landscape`;
    if (/oregon|washington|pacific northwest/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Pacific Northwest ancient cedar fir forest mist mossy floor mountain, photorealistic&width=${w}&height=${h}&seq=wiz-pnw-${seq}&orientation=landscape`;
    return `https://readdy.ai/api/search-image?query=American scenic landscape dramatic open sky mountain desert backdrop golden hour, photorealistic&width=${w}&height=${h}&seq=wiz-us-${seq}&orientation=landscape`;
  }
  if (c === "CA") {
    if (/banff|jasper|rockies/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Canadian Rockies Banff turquoise glacial lake snow capped peaks pine forest, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-banff-${seq}&orientation=landscape`;
    if (/british columbia|vancouver|whistler|tofino/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=British Columbia Pacific coast rainforest cedar trees misty fjord mountain, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-bc-${seq}&orientation=landscape`;
    return `https://readdy.ai/api/search-image?query=Canadian wilderness autumn maple forest vivid red orange foliage pristine lake, photorealistic&width=${w}&height=${h}&seq=wiz-ca-${seq}&orientation=landscape`;
  }
  if (c === "ZA") {
    if (/cape town|western cape|garden route|stellenbosch/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Western Cape South Africa fynbos coastline Table Mountain backdrop Atlantic Ocean protea golden light, photorealistic&width=${w}&height=${h}&seq=wiz-cape-${seq}&orientation=landscape`;
    if (/karoo|kalahari/i.test(locationName))
      return `https://readdy.ai/api/search-image?query=Karoo South Africa quiver trees Milky Way sky semi-desert, photorealistic&width=${w}&height=${h}&seq=wiz-karoo-${seq}&orientation=landscape`;
    return `https://readdy.ai/api/search-image?query=South African savanna acacia trees fiery sunset sky golden African light, photorealistic&width=${w}&height=${h}&seq=wiz-za-${seq}&orientation=landscape`;
  }
  if (/norway|fjord/i.test(locationName))
    return `https://readdy.ai/api/search-image?query=Norway fjord sheer cliffs mirror calm water snow capped mountains golden hour, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-norway-${seq}&orientation=landscape`;
  if (/alps|switzerland|dolomites/i.test(locationName))
    return `https://readdy.ai/api/search-image?query=European Alps snow capped peaks emerald alpine meadow mountain hut, photorealistic&width=${w}&height=${h}&seq=wiz-alps-${seq}&orientation=landscape`;
  if (/mediterranean|spain|italy|greece|croatia/i.test(locationName))
    return `https://readdy.ai/api/search-image?query=Mediterranean coast terracotta rooftops crystal turquoise sea olive trees golden light, photorealistic&width=${w}&height=${h}&seq=wiz-med-${seq}&orientation=landscape`;
  if (/bali|thailand|indonesia|philippines/i.test(locationName))
    return `https://readdy.ai/api/search-image?query=tropical Southeast Asia rice terraces jungle waterfall lush green golden light palm canopy, photorealistic&width=${w}&height=${h}&seq=wiz-sea-${seq}&orientation=landscape`;
  return `https://readdy.ai/api/search-image?query=beautiful dramatic scenic landscape golden hour wide natural vista warm amber light, photorealistic wide angle&width=${w}&height=${h}&seq=wiz-default-${seq}&orientation=landscape`;
}

// ── Format helpers ────────────────────────────────────────────────────────────

function formatSuggestion(item: NominatimResult): string {
  const a = item.address ?? {};
  const city = a.city ?? a.town ?? a.village ?? a.suburb ?? a.county;
  const parts = [city, a.state, a.country].filter(Boolean);
  return parts.length ? parts.join(", ") : item.display_name.split(",").slice(0, 3).join(",").trim();
}

function getPlaceTypeLabel(item: NominatimResult): string {
  const t = item.type ?? "";
  const c = item.class ?? "";
  return PLACE_TYPE_LABELS[t] ?? PLACE_TYPE_LABELS[c] ?? "";
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function LocationWizardModal({
  system, existingNames, detectedRegion, detectedRegionCountry, detectedSubRegionCode, showDetectionDebug, onSave, onCancel,
}: Props) {
  const meta = SYSTEM_TYPE_META[system.type];
  const setupDef = SETUPS.find((s) => s.id === system.type) ?? SETUPS[0];
  const color = meta.color;

  const [step, setStep] = useState<Step>("country");
  const [stepTransition, setStepTransition] = useState(false);
  const [animIn, setAnimIn] = useState(false);

  // Country / region selection
  const [selectedCountry, setSelectedCountry] = useState<CountryMeta | null>(null);
  const [selectedRegionCode, setSelectedRegionCode] = useState<string | null>(null);
  const [showOtherCountries, setShowOtherCountries] = useState(false);

  // Search
  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [searchLoading, setSearchLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [location, setLocation] = useState<LocationResult | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchWrapperRef = useRef<HTMLDivElement>(null);

  // Solar
  const [solarProfile, setSolarProfile] = useState<SolarProfile | null>(null);
  const [solarLoading, setSolarLoading] = useState(false);

  // Claude
  const [smartDefaults, setSmartDefaults] = useState<SmartDefaults | null>(null);
  const [wattError, setWattError] = useState(false);

  // Form
  const [selectedSeasons, setSelectedSeasons] = useState<string[]>([]);
  const [shadeRisk, setShadeRisk] = useState<ShadeRiskLevel>("medium");
  const [autonomyDays, setAutonomyDays] = useState(2);
  const [tilt, setTilt] = useState(setupDef.defaultTilt);
  const [name, setName] = useState("");

  // Theme
  const previewRestorePaletteIdRef = useRef<string | null>(null);
  const [themeSuggestion, setThemeSuggestion] = useState<{ label: string; paletteId: string; themeId: string; regionLabel: string } | null>(null);
  // New-style side-by-side modal
  const [themeModalState, setThemeModalState] = useState<{ countryCode: string; regionLabel: string } | null>(null);

  // Animate in
  useEffect(() => { const t = setTimeout(() => setAnimIn(true), 30); return () => clearTimeout(t); }, []);

  const goToStep = useCallback((next: Step) => {
    setStepTransition(true);
    setTimeout(() => { setStep(next); setStepTransition(false); }, 200);
  }, []);

  const dismissTheme = useCallback(() => {
    if (previewRestorePaletteIdRef.current) {
      const pal = PALETTES.find((p) => p.id === previewRestorePaletteIdRef.current);
      if (pal) { applyPalette(pal); window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: pal.id, storageArea: localStorage })); }
      previewRestorePaletteIdRef.current = null;
    }
    setThemeSuggestion(null);
  }, []);

  /* ── Keyboard navigation ── */
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (step === "done") return; // done step auto-closes, ignore keys
      if (e.key === "Escape") {
        e.preventDefault();
        dismissTheme();
        onCancel();
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        // Advance where a next button exists
        if (step === "country" && selectedCountry) {
          if (selectedCountry.regions && selectedCountry.regions.length > 0) goToStep("region");
          else goToStep("search");
        } else if (step === "region") {
          goToStep("search");
        } else if (step === "seasons") {
          goToStep("confirms");
        } else if (step === "confirms") {
          goToStep("name");
        }
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        // Go back where a back button exists
        if (step === "search") {
          if (selectedCountry?.regions && selectedCountry.regions.length > 0) goToStep("region");
          else goToStep("country");
        } else if (step === "region") {
          goToStep("country");
        } else if (step === "seasons") {
          goToStep("search");
        } else if (step === "confirms") {
          goToStep("seasons");
        } else if (step === "name") {
          goToStep("confirms");
        }
        return;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [step, selectedCountry, onCancel, goToStep, dismissTheme]);

  // Pre-select detected country
  useEffect(() => {
    if (detectedRegionCountry) {
      const found = COUNTRIES.find((c) => c.code === detectedRegionCountry.toUpperCase());
      if (found) setSelectedCountry(found);
    }
  }, [detectedRegionCountry]);

  // Solar fetch — auto-calculate tilt from latitude (latitude × 0.76, capped 0-45°)
  const autoTilt = useMemo(() => {
    if (!location?.lat) return tilt;
    return Math.max(0, Math.min(45, Math.round(Math.abs(location.lat) * 0.76)));
  }, [location?.lat, tilt]);

  useEffect(() => {
    if (!location?.lat || !location?.lon) return;
    let cancelled = false;
    setSolarLoading(true);
    fetchSolarProfile(location.lat, location.lon, autoTilt, 180)
      .then((p) => { if (!cancelled) { setSolarProfile(p); setSolarLoading(false); } })
      .catch(() => { if (!cancelled) setSolarLoading(false); });
    return () => { cancelled = true; };
  }, [location?.lat, location?.lon, autoTilt]);

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) setShowSuggestions(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const worstMonth = useMemo(() => {
    if (!solarProfile || selectedSeasons.length === 0) return null;
    return getWorstMonthInSeasons(solarProfile, selectedSeasons);
  }, [solarProfile, selectedSeasons]);

  const nameSuggestions = useMemo(() =>
    suggestLocationProfileNames(location?.name ?? "", location?.country ?? null, selectedSeasons, existingNames),
    [location, selectedSeasons, existingNames]
  );

  // ── Country confirmed ─────────────────────────────────────────────────────
  const handleCountryConfirm = (country: CountryMeta) => {
    setSelectedCountry(country);
    if (country.regions && country.regions.length > 0) {
      // Pre-select detected sub-region if available
      if (detectedSubRegionCode) {
        const match = country.regions.find((r) =>
          r.code === detectedSubRegionCode.toUpperCase() ||
          r.code === detectedSubRegionCode.toUpperCase() + "_" + country.code
        );
        if (match) setSelectedRegionCode(match.code);
      }
      goToStep("region");
    } else {
      goToStep("search");
    }
  };

  const handleDifferentCountry = () => {
    setSelectedCountry(null);
    setSelectedRegionCode(null);
    goToStep("country");
  };

  // ── Region selected ───────────────────────────────────────────────────────
  const handleRegionSelect = (regionCode: string) => {
    setSelectedRegionCode(regionCode);
    // Apply sub-region theme immediately
    if (selectedCountry) {
      const themeResult = getThemeForSubRegion(regionCode, selectedCountry.code);
      if (themeResult) {
        const pal = PALETTES.find((p) => p.id === themeResult.paletteId);
        if (pal) {
          const current = loadSavedPaletteId();
          const override = getSavedLocaleOverride();
          const savedRegion = override?.regionCode;
          const newCountry = selectedCountry.code.toUpperCase();
          const isManualSameCountry = override?.source === "user-override" && savedRegion === newCountry;
          if (!isManualSameCountry) {
            // Trigger the new side-by-side modal after wizard completes
            setThemeModalState({ countryCode: selectedCountry.code, regionLabel: themeResult.regionLabel });
          }
          if (override?.source !== "user-override") {
            setThemeSuggestion({ label: pal.name, paletteId: themeResult.paletteId, themeId: themeResult.themeId, regionLabel: themeResult.regionLabel });
            if (current !== themeResult.paletteId) {
              if (!previewRestorePaletteIdRef.current) previewRestorePaletteIdRef.current = current;
              applyPalette(pal);
              window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: pal.id, storageArea: localStorage }));
            }
          }
        }
      }
    }
    goToStep("search");
  };

  // ── Search ────────────────────────────────────────────────────────────────
  const fetchSuggestions = async (query: string, scopeToCountry = false) => {
    if (query.trim().length < 2) { setSuggestions([]); setShowSuggestions(false); return; }
    setSearchLoading(true);
    try {
      // Default global search — only scope to country when user explicitly requests it
      const countryParam = (scopeToCountry && selectedCountry) ? `&countrycodes=${selectedCountry.code.toLowerCase()}` : "";
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=8&addressdetails=1&accept-language=en${countryParam}`
      );
      const data: NominatimResult[] = await res.json();
      setSuggestions(data);
      setShowSuggestions(data.length > 0);
    } catch { setSuggestions([]); }
    setSearchLoading(false);
  };

  const [searchScopeCountry, setSearchScopeCountry] = useState(false);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    setSearchError(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(val, searchScopeCountry), 300);
  };

  const handleSelectSuggestion = (item: NominatimResult) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    const locName = formatSuggestion(item);
    const countryCode = item.address?.country_code?.toUpperCase() ?? selectedCountry?.code;
    const stateCode = item.address?.state_code?.toUpperCase();
    const stateName = item.address?.state;
    setSearchQuery(locName);
    setShowSuggestions(false);
    setSuggestions([]);
    confirmLocation({ name: locName, lat, lon, country: countryCode, stateCode, stateName });
  };

  const handleGPS = () => {
    if (!navigator.geolocation) { setSearchError("Geolocation not supported. Search manually."); return; }
    setGpsLoading(true);
    setSearchError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords;
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&addressdetails=1`);
          const data = await res.json();
          const a = data.address ?? {};
          const city = a.city ?? a.town ?? a.village ?? a.suburb ?? a.county ?? "";
          const locName = [city, a.state, a.country].filter(Boolean).join(", ") || `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`;
          const countryCode = a.country_code?.toUpperCase();
          const stateCode = a.state_code?.toUpperCase();
          setSearchQuery(locName);
          confirmLocation({ name: locName, lat: latitude, lon: longitude, country: countryCode, stateCode, stateName: a.state });
        } catch {
          confirmLocation({ name: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`, lat: latitude, lon: longitude });
        }
        setGpsLoading(false);
      },
      (err) => {
        setGpsLoading(false);
        setSearchError(err.code === 1 ? "Location access denied. Search manually." : "Couldn't get location.");
      },
      { timeout: 10000 }
    );
  };

  // ── Confirm location → sub-region theme + Claude ──────────────────────────
  const confirmLocation = (result: LocationResult) => {
    setLocation(result);

    // Apply sub-region theme (more precise than country-level)
    // Only suggest if: no override at all, OR the saved override's regionCode differs from the new country
    const override = getSavedLocaleOverride();
    const savedRegionCode = override?.regionCode;
    const newCountryCode = result.country?.toUpperCase();
    const isDifferentRegion = !savedRegionCode || (
      override?.source !== "user-override" ||
      (newCountryCode && savedRegionCode !== newCountryCode && savedRegionCode !== "manual")
    );
    if (isDifferentRegion && result.country) {
      const stateToCheck = result.stateCode ?? selectedRegionCode;
      const subTheme = stateToCheck ? getThemeForSubRegion(stateToCheck, result.country) : null;
      const countryTheme = getThemeForCountry(result.country);
      const theme = subTheme ?? countryTheme;

      if (theme) {
        const pal = PALETTES.find((p) => p.id === theme.paletteId);
        if (pal) {
          setThemeSuggestion({ label: pal.name, paletteId: theme.paletteId, themeId: theme.themeId, regionLabel: theme.regionLabel });
          const current = loadSavedPaletteId();
          if (current !== theme.paletteId) {
            if (!previewRestorePaletteIdRef.current) previewRestorePaletteIdRef.current = current;
            applyPalette(pal);
            window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: pal.id, storageArea: localStorage }));
          }
        }
      }
    }

    goToStep("thinking");
    setWattError(false);
    supabase.functions.invoke("location-smart-defaults", {
      body: { mode: "defaults", locationName: result.name, lat: result.lat, lon: result.lon, country: result.country, systemType: system.type },
    }).then((res) => {
      if (res.data && !res.error) {
        const d = res.data as SmartDefaults;
        setSmartDefaults(d);
        setSelectedSeasons(d.seasons);
        setShadeRisk(d.shadeRisk as ShadeRiskLevel);
        setAutonomyDays(d.autonomyDays);
        setTilt(d.tilt);
      } else {
        setWattError(true);
        setSelectedSeasons(["summer", "autumn"]);
        setShadeRisk("medium");
        setAutonomyDays(2);
      }
      setTimeout(() => goToStep("seasons"), 400);
    }).catch(() => {
      setWattError(true);
      setSelectedSeasons(["summer", "autumn"]);
      setShadeRisk("medium");
      setAutonomyDays(2);
      setTimeout(() => goToStep("seasons"), 400);
    });
  };

  const toggleSearchScope = () => {
    const next = !searchScopeCountry;
    setSearchScopeCountry(next);
    if (searchQuery.trim().length >= 2) fetchSuggestions(searchQuery, next);
  };

  // ── Theme helpers ─────────────────────────────────────────────────────────
  const applyThemeSuggestion = () => {
    if (!themeSuggestion) return;
    const pal = PALETTES.find((p) => p.id === themeSuggestion.paletteId) ?? PALETTES[0];
    savePalette(themeSuggestion.paletteId);
    applyPalette(pal);
    window.dispatchEvent(new StorageEvent("storage", { key: "offgrid-palette", newValue: pal.id, storageArea: localStorage }));
    saveLocaleOverride({ paletteId: themeSuggestion.paletteId, themeId: themeSuggestion.themeId, regionLabel: themeSuggestion.regionLabel, regionCode: themeSuggestion.regionLabel });
    previewRestorePaletteIdRef.current = null;
    setThemeSuggestion(null);
  };

  const handleCancel = () => { dismissTheme(); onCancel(); };
  const toggleSeason = (id: string) => {
    setSelectedSeasons((prev) => prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]);
  };

  const handleSave = () => {
    const now = new Date().toISOString();
    const finalName = name.trim() || nameSuggestions[0] || location?.name?.split(",")[0] || "Location Profile";
    const profile: LocationProfile = {
      id: generateId("loc"),
      systemId: system.id,
      name: finalName,
      locationName: location?.name ?? "",
      lat: location?.lat ?? null,
      lon: location?.lon ?? null,
      country: location?.country ?? null,
      selectedSeasons,
      avgSunHours: worstMonth?.psh ?? null,
      tilt,
      roofDirection: setupDef.defaultRoofDirection,
      shadeRisk,
      selectedMount: setupDef.defaultMount,
      selectedCharging: setupDef.chargingOptions.filter((c) => c.common).map((c) => c.id),
      installationZones: [],
      autonomyDays,
      createdAt: now,
      updatedAt: now,
    };
    goToStep("done");
    setTimeout(() => {
      onSave(profile);
      // After save, show the side-by-side theme modal if we have a suggestion
      // (It shows after the wizard closes to not interrupt the save flow)
    }, 900);
  };

  const currentSeasons = selectedSeasons;

  // ── Step progress ─────────────────────────────────────────────────────────
  const VISIBLE_STEPS: Step[] = ["country", "region", "search", "seasons", "confirms", "name", "done"];
  const effectiveStep = step === "thinking" ? "seasons" : step;
  const visibleIndex = VISIBLE_STEPS.indexOf(effectiveStep);
  const totalSteps = VISIBLE_STEPS.length;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="fixed inset-0 z-[500] flex items-start justify-center p-4 overflow-y-auto"
      style={{ opacity: animIn ? 1 : 0, transition: "opacity 0.3s ease" }}>
      <div className="absolute inset-0 backdrop-blur-sm"
        style={{ background: "rgba(28,43,30,0.45)" }}
        onClick={step === "done" ? undefined : handleCancel} />

      <div className="relative z-10 w-full my-6"
        style={{
          maxWidth: "520px",
          transform: animIn ? "translateY(0) scale(1)" : "translateY(12px) scale(0.97)",
          transition: "transform 0.35s cubic-bezier(0.34,1.2,0.64,1)",
        }}
        onClick={(e) => e.stopPropagation()}>

        <div className="rounded-2xl overflow-hidden border"
          style={{ background: "#faf8f4", borderColor: "#e0dbd0", boxShadow: "0 32px 80px color-mix(in srgb, #000 22%, transparent)" }}>

          {/* Progress bar */}
          <div className="h-1" style={{ background: "#e8e3da" }}>
            <div className="h-full transition-all duration-500 rounded-full"
              style={{
                width: step === "done" ? "100%" : `${Math.max(6, (visibleIndex / (totalSteps - 1)) * 100)}%`,
                backgroundColor: color,
              }} />
          </div>

          <div style={{
            opacity: stepTransition ? 0 : 1,
            transform: stepTransition ? "translateY(6px)" : "translateY(0)",
            transition: "opacity 0.2s ease, transform 0.2s ease",
          }}>
            {step === "country" && (
              <CountryStep
                color={color} meta={meta}
                detectedCountry={selectedCountry}
                detectedRegionLabel={detectedRegion ?? null}
                detectedRegionCountry={detectedRegionCountry ?? null}
                detectedSubRegionCode={detectedSubRegionCode ?? null}
                showDetectionDebug={showDetectionDebug}
                showOtherCountries={showOtherCountries}
                onConfirmCountry={handleCountryConfirm}
                onShowOther={() => setShowOtherCountries(true)}
                onCancel={handleCancel}
              />
            )}
            {step === "region" && selectedCountry && (
              <RegionStep
                color={color} country={selectedCountry}
                preSelectedCode={detectedSubRegionCode ?? null}
                detectedRegionLabel={detectedRegion ?? null}
                onSelectRegion={handleRegionSelect}
                onSkip={() => goToStep("search")}
                onBack={handleDifferentCountry}
              />
            )}
            {step === "search" && (
              <SearchStep
                color={color} meta={meta}
                country={selectedCountry}
                regionCode={selectedRegionCode}
                searchQuery={searchQuery}
                suggestions={suggestions}
                showSuggestions={showSuggestions}
                searchLoading={searchLoading}
                gpsLoading={gpsLoading}
                searchError={searchError}
                searchScopeCountry={searchScopeCountry}
                searchWrapperRef={searchWrapperRef}
                onSearchChange={handleSearchChange}
                onSelectSuggestion={handleSelectSuggestion}
                onGPS={handleGPS}
                onBack={() => selectedCountry?.regions?.length ? goToStep("region") : goToStep("country")}
                onCancel={handleCancel}
                onToggleScope={toggleSearchScope}
              />
            )}
            {step === "thinking" && location && (
              <ThinkingStep color={color} locationName={location.name.split(",")[0]} />
            )}
            {step === "seasons" && location && (
              <SeasonsStep
                color={color} location={location}
                smartDefaults={smartDefaults} wattError={wattError}
                selectedSeasons={selectedSeasons}
                solarProfile={solarProfile} solarLoading={solarLoading} worstMonth={worstMonth}
                themeSuggestion={themeSuggestion}
                onToggleSeason={toggleSeason}
                onApplyTheme={applyThemeSuggestion} onDismissTheme={dismissTheme}
                onNext={() => goToStep("confirms")}
                onBack={() => goToStep("search")}
              />
            )}
            {step === "confirms" && (
              <ConfirmsStep
                color={color} shadeRisk={shadeRisk} autonomyDays={autonomyDays}
                onShadeChange={setShadeRisk} onAutonomyChange={setAutonomyDays}
                onNext={() => goToStep("name")} onBack={() => goToStep("seasons")}
              />
            )}
            {step === "name" && (
              <NameStep
                color={color} name={name} suggestions={nameSuggestions}
                onChange={setName} onSave={handleSave}
                onBack={() => goToStep("confirms")}
              />
            )}
            {step === "done" && (
              <DoneStep
                color={color}
                locationName={location?.name?.split(",")[0] ?? "your location"}
                fullLocationName={location?.name ?? ""}
                country={location?.country ?? null}
                systemType={system.type}
                seasons={currentSeasons}
              />
            )}
          </div>
        </div>
      </div>
      {/* Side-by-side ThemeSuggestionModal shown after wizard closes */}
      {themeModalState && (
        <ThemeSuggestionModal
          newCountryCode={themeModalState.countryCode}
          newRegionLabel={themeModalState.regionLabel}
          onClose={() => setThemeModalState(null)}
        />
      )}
    </div>
  );
}

// ── Step dot indicator ────────────────────────────────────────────────────────
function StepDots({ current, total, color }: { current: number; total: number; color: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className="rounded-full transition-all duration-300"
          style={{ width: i === current ? "18px" : "6px", height: "6px", backgroundColor: i <= current ? color : "#d8d3c8" }} />
      ))}
    </div>
  );
}

// ── Step 1: Country confirm ───────────────────────────────────────────────────
function CountryStep({
  color, meta, detectedCountry, detectedRegionLabel, detectedRegionCountry, detectedSubRegionCode, showDetectionDebug, showOtherCountries, onConfirmCountry, onShowOther, onCancel,
}: {
  color: string; meta: ReturnType<typeof SYSTEM_TYPE_META[keyof typeof SYSTEM_TYPE_META]>;
  detectedCountry: CountryMeta | null; detectedRegionLabel: string | null;
  detectedRegionCountry: string | null; detectedSubRegionCode: string | null;
  showDetectionDebug?: boolean;
  showOtherCountries: boolean;
  onConfirmCountry: (c: CountryMeta) => void; onShowOther: () => void; onCancel: () => void;
}) {
  // Build debug info string
  const debugInfo = useMemo(() => {
    if (!showDetectionDebug) return null;
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      const lang = navigator.language;
      return `TZ: ${tz} | Lang: ${lang} | Detected: ${detectedSubRegionCode ?? "?"}, ${detectedRegionCountry ?? "?"}`;
    } catch { return null; }
  }, [showDetectionDebug, detectedSubRegionCode, detectedRegionCountry]);

  return (
    <div className="px-6 py-6">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${color}15`, border: `1px solid ${color}25` }}>
            <i className={`${meta.icon} text-lg`} style={{ color }} />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-0.5" style={{ color }}>Add a location</p>
            <h2 className="text-base font-extrabold leading-snug" style={{ color: "var(--color-ink)" }}>
              {detectedCountry ? `You\u2019re in ${detectedCountry.name} \u2014 is that right?` : "Which country are you adding?"}
            </h2>
          </div>
        </div>
        <button onClick={onCancel}
          className="w-7 h-7 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0"
          style={{ borderColor: "#e8e3da", color: "#a0a89e" }}>
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      {/* Debug line (dev only) */}
      {debugInfo && (
        <div className="mb-3 px-3 py-2 rounded-lg border text-[10px] font-mono"
          style={{ background: "#f8f6f1", borderColor: "#e8e3da", color: "#7a8a7c" }}>
          {debugInfo}
        </div>
      )}

      {/* Solar reason */}
      {detectedCountry && (
        <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl border mb-4"
          style={{ background: `${color}08`, borderColor: `${color}25` }}>
          <i className="ri-sun-line text-sm flex-shrink-0 mt-0.5" style={{ color }} />
          <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>
            <strong>Why this matters:</strong> {detectedCountry.solarNote}
          </p>
        </div>
      )}

      {/* Detected country — big confirm button */}
      {detectedCountry && !showOtherCountries && (
        <div className="mb-4">
          <button
            onClick={() => onConfirmCountry(detectedCountry)}
            className="w-full flex items-center gap-4 px-4 py-4 rounded-xl border-2 cursor-pointer transition-all text-left relative"
            style={{ borderColor: `${color}50`, background: `${color}06` }}
          >
            <span className="text-3xl flex-shrink-0">{detectedCountry.flag}</span>
            <div className="flex-1 min-w-0">
              <p className="text-base font-extrabold" style={{ color: "var(--color-ink)" }}>{detectedCountry.name}</p>
              <p className="text-xs mt-0.5" style={{ color: "#7a8a7c" }}>
                {detectedRegionLabel ? `Detected: ${detectedRegionLabel}` : "Confirm to narrow down your region"}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1 flex-shrink-0">
              {/* Likely yours badge */}
              {detectedSubRegionCode && detectedRegionLabel && (
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1"
                  style={{ background: `${color}18`, color }}
                  title="Detected from your laptop's timezone setting">
                  <i className="ri-radar-line text-[8px]" />
                  Likely yours
                </span>
              )}
              <div className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-bold text-white"
                style={{ background: color }}>
                <i className="ri-check-line" />
                Yes
              </div>
            </div>
          </button>

          <button
            onClick={onShowOther}
            className="w-full mt-2 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer transition-all"
            style={{ borderColor: "#e8e3da", color: "#7a8a7c", background: "#fff" }}>
            Different country
          </button>
        </div>
      )}

      {/* Country grid (when no detection or "different country") */}
      {(!detectedCountry || showOtherCountries) && (
        <div className="grid grid-cols-2 gap-2 mb-3">
          {COUNTRIES.map((c) => (
            <button key={c.code} onClick={() => onConfirmCountry(c)}
              className="flex items-center gap-3 px-3 py-3 rounded-xl border cursor-pointer transition-all text-left"
              style={{ borderColor: "#e8e3da", background: "#fff" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${color}40`; (e.currentTarget as HTMLElement).style.background = `${color}06`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "#e8e3da"; (e.currentTarget as HTMLElement).style.background = "#fff"; }}>
              <span className="text-xl flex-shrink-0">{c.flag}</span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{c.name}</p>
              </div>
              <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "#a0a89e" }} />
            </button>
          ))}
        </div>
      )}

      {/* Other countries */}
      {(!detectedCountry || showOtherCountries) && (
        <div className="flex flex-wrap gap-1.5">
          {OTHER_COUNTRIES.map((c) => (
            <button key={c.code}
              onClick={() => onConfirmCountry({ code: c.code, name: c.name, flag: c.flag, solarNote: "", searchPlaceholder: "Search city, town..." })}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-all"
              style={{ borderColor: "#e8e3da", color: "#7a8a7c", background: "#fff" }}>
              <span>{c.flag}</span>{c.name}
            </button>
          ))}
          <button
            onClick={() => onConfirmCountry({ code: "", name: "Somewhere else", flag: "🌍", solarNote: "", searchPlaceholder: "Search city, region..." })}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-semibold cursor-pointer transition-all"
            style={{ borderColor: "#e8e3da", color: "#7a8a7c", background: "#fff" }}>
            <i className="ri-earth-line text-xs" />Somewhere else
          </button>
        </div>
      )}
    </div>
  );
}

// ── Step 2: Region tiles ──────────────────────────────────────────────────────
function RegionStep({
  color, country, preSelectedCode, detectedRegionLabel, onSelectRegion, onSkip, onBack,
}: {
  color: string; country: CountryMeta; preSelectedCode: string | null;
  detectedRegionLabel: string | null;
  onSelectRegion: (code: string) => void; onSkip: () => void; onBack: () => void;
}) {
  const regions = country.regions ?? [];

  return (
    <div className="px-6 py-5">
      <div className="flex items-start justify-between mb-1">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color }}>{country.flag} {country.name}</p>
          <h2 className="text-lg font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>Which region?</h2>
        </div>
        <button onClick={onBack}
          className="w-7 h-7 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0 mt-0.5"
          style={{ borderColor: "#e8e3da", color: "#a0a89e" }}>
          <i className="ri-arrow-left-line text-xs" />
        </button>
      </div>
      <p className="text-xs mb-4 leading-relaxed" style={{ color: "#7a8a7c" }}>
        Selecting your region lets me apply the right theme and gives Watt better solar context before you even search.
      </p>

      <div className="grid grid-cols-2 gap-2 mb-4">
        {regions.map((r) => {
          const isPreSelected = preSelectedCode && (
            r.code === preSelectedCode.toUpperCase() ||
            r.code === preSelectedCode.toUpperCase() + "_" + country.code
          );
          return (
            <button key={r.code} onClick={() => onSelectRegion(r.code)}
              className="flex items-center gap-2.5 px-3 py-3.5 rounded-xl border transition-all cursor-pointer text-left"
              style={isPreSelected
                ? { background: `${color}10`, borderColor: `${color}45`, boxShadow: `0 0 0 1px ${color}25` }
                : { background: "#fff", borderColor: "#e8e3da" }
              }>
              <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: isPreSelected ? `${color}18` : `${r.color}14` }}>
                <i className={`${r.icon} text-base`} style={{ color: isPreSelected ? color : r.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-sm font-bold leading-tight" style={{ color: isPreSelected ? color : "#1c2b1e" }}>{r.shortName}</p>
                  {isPreSelected && detectedRegionLabel && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5"
                      style={{ background: `${color}15`, color }}
                      title="Detected from your laptop's timezone setting">
                      <i className="ri-radar-line text-[7px]" />
                      Likely yours
                    </span>
                  )}
                </div>
                <p className="text-[10px] mt-0.5 truncate" style={{ color: "#9a9a8a" }}>{r.name}</p>
              </div>
              {isPreSelected && !detectedRegionLabel && <i className="ri-check-line text-xs flex-shrink-0" style={{ color }} />}
            </button>
          );
        })}
      </div>

      <button onClick={onSkip}
        className="w-full py-2.5 rounded-xl border text-sm font-semibold cursor-pointer transition-all"
        style={{ borderColor: "#e8e3da", color: "#7a8a7c", background: "#fff" }}>
        Skip — search directly
      </button>
    </div>
  );
}

// ── Country flag map (shared with wizard) ────────────────────────────────────
const COUNTRY_FLAGS_WIZARD: Record<string, string> = {
  au: "🇦🇺", nz: "🇳🇿", gb: "🇬🇧", us: "🇺🇸", ca: "🇨🇦", za: "🇿🇦",
  de: "🇩🇪", fr: "🇫🇷", it: "🇮🇹", es: "🇪🇸", no: "🇳🇴", se: "🇸🇪",
  pt: "🇵🇹", gr: "🇬🇷", in: "🇮🇳", th: "🇹🇭", id: "🇮🇩", mx: "🇲🇽",
  br: "🇧🇷", cl: "🇨🇱", ke: "🇰🇪", jp: "🇯🇵", kr: "🇰🇷", cn: "🇨🇳",
  ie: "🇮🇪", nl: "🇳🇱", be: "🇧🇪", ch: "🇨🇭", at: "🇦🇹", pl: "🇵🇱",
};
function getWizardFlag(cc?: string): string { return COUNTRY_FLAGS_WIZARD[(cc ?? "").toLowerCase()] ?? "🌍"; }

const PLACE_TYPE_ICONS: Record<string, string> = {
  "National Park": "ri-tree-line", "Reserve": "ri-tree-line", "Park": "ri-tree-line",
  "City": "ri-building-2-line", "Town": "ri-building-2-line",
  "Suburb": "ri-home-2-line", "Village": "ri-home-line", "Hamlet": "ri-home-line",
  "State": "ri-map-2-line", "Region": "ri-map-2-line",
  "Island": "ri-ship-line", "Peninsula": "ri-ship-line",
  "Beach": "ri-water-flash-line", "Bay": "ri-water-flash-line",
};
function getTypeIcon(label: string): string { return PLACE_TYPE_ICONS[label] ?? "ri-map-pin-line"; }

// ── Step 3: Search (scoped, rich results) ─────────────────────────────────────
function SearchStep({
  color, meta, country, regionCode, searchQuery, suggestions, showSuggestions,
  searchLoading, gpsLoading, searchError, searchScopeCountry, searchWrapperRef,
  onSearchChange, onSelectSuggestion, onGPS, onBack, onCancel, onToggleScope,
}: {
  color: string; meta: ReturnType<typeof SYSTEM_TYPE_META[keyof typeof SYSTEM_TYPE_META]>;
  country: CountryMeta | null; regionCode: string | null;
  searchQuery: string; suggestions: NominatimResult[]; showSuggestions: boolean;
  searchLoading: boolean; gpsLoading: boolean; searchError: string | null;
  searchScopeCountry: boolean;
  searchWrapperRef: React.RefObject<HTMLDivElement>;
  onSearchChange: (v: string) => void; onSelectSuggestion: (i: NominatimResult) => void;
  onGPS: () => void; onBack: () => void; onCancel: () => void; onToggleScope: () => void;
}) {
  const placeholder = country?.searchPlaceholder ?? "Search city, region, postcode...";
  const regionLabel = country?.regions?.find((r) => r.code === regionCode)?.shortName;
  const scopeLabel = regionLabel ? `${regionLabel}, ${country?.name}` : country?.name;

  return (
    <div className="px-6 py-6">
      {/* Header */}
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${color}15`, border: `1px solid ${color}25` }}>
            <i className={`${meta.icon} text-lg`} style={{ color }} />
          </div>
          <div>
            {scopeLabel && (
              <div className="flex items-center gap-1.5 mb-0.5">
                <span className="text-sm">{country?.flag}</span>
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color }}>{scopeLabel}</p>
              </div>
            )}
            <h2 className="text-base font-extrabold leading-snug" style={{ color: "var(--color-ink)" }}>Where exactly?</h2>
          </div>
        </div>
        <button onClick={onCancel}
          className="w-7 h-7 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0"
          style={{ borderColor: "#e8e3da", color: "#a0a89e" }}>
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      {/* Scope indicator */}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
          {searchScopeCountry && country ? (
            <><span className="mr-1">{country.flag}</span>Searching in {country.name}</>
          ) : (
            <>🌍 Searching globally</>
          )}
        </span>
        {country && (
          <button
            onClick={onToggleScope}
            className="text-[10px] font-semibold px-2 py-0.5 rounded-full cursor-pointer transition-all"
            style={searchScopeCountry
              ? { background: `${color}15`, color }
              : { background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)" }}
          >
            {searchScopeCountry ? "Global instead" : `Only ${country.name}`}
          </button>
        )}
      </div>

      {/* Search box */}
      <div className="relative mb-3" ref={searchWrapperRef}>
        <div className="relative">
          <div className="w-5 h-5 flex items-center justify-center absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none">
            {searchLoading
              ? <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "var(--color-ink-faint)" }} />
              : <i className="ri-search-line text-sm" style={{ color: "var(--color-ink-faint)" }} />}
          </div>
          <input
            type="text" value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={placeholder}
            autoFocus
            className="w-full rounded-xl pl-10 pr-4 py-3.5 text-sm border outline-none"
            style={{
              background: "var(--color-surface, #fff)",
              borderColor: "var(--color-surface-border, #d8d3c8)",
              color: "var(--color-ink, #1c2b1e)",
              fontSize: "15px"
            }}
          />
        </div>

        {/* Rich dropdown */}
        {showSuggestions && suggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1.5 rounded-xl border overflow-hidden z-50"
            style={{ background: "#fff", borderColor: "#e8e3da", boxShadow: "0 8px 32px color-mix(in srgb, #000 12%, transparent)" }}>
            {suggestions.map((item, idx) => {
              const a = item.address ?? {};
              const city = a.suburb ?? a.city ?? a.town ?? a.village ?? a.county;
              const state = a.state;
              const countryName = a.country;
              const countryCodeRaw = a.country_code;
              const postcode = a.postcode;
              const typeLabel = getPlaceTypeLabel(item);

              return (
                <button key={idx}
                  onMouseDown={(e) => { e.preventDefault(); onSelectSuggestion(item); }}
                  className="w-full text-left px-4 py-3.5 border-b last:border-0 cursor-pointer transition-colors"
                  style={{ borderColor: "var(--color-surface-border, #f0ece4)" }}
                  onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted, #faf8f4)"}
                  onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = "transparent"}>

                  <div className="flex items-start gap-3">
                    {/* Icon */}
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                      style={{ background: `${color}12` }}>
                      <i className={`${getTypeIcon(typeLabel)} text-sm`} style={{ color }} />
                    </div>

                    <div className="flex-1 min-w-0">
                      {/* Primary: city/place name */}
                      <p className="font-bold leading-snug" style={{ color: "var(--color-ink, #1c2b1e)", fontSize: "14px" }}>
                        {city ?? item.display_name.split(",")[0].trim()}
                      </p>

                      {/* Secondary row: state + country + flag */}
                      <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                        {state && (
                          <span className="text-xs font-medium" style={{ color: "var(--color-ink-muted, #5a6b5c)" }}>{state}</span>
                        )}
                        {countryName && state && (
                          <span className="text-xs" style={{ color: "var(--color-ink-faint, #c8c0b4)" }}>·</span>
                        )}
                        {countryName && (
                          <span className="text-xs flex items-center gap-1" style={{ color: "var(--color-ink-faint, #9a9a8a)" }}>
                            {getWizardFlag(countryCodeRaw)} {countryName}
                          </span>
                        )}
                        {postcode && (
                          <span className="text-[11px] px-1.5 py-0.5 rounded font-mono"
                            style={{ background: "var(--color-surface-subtle, #f0ece4)", color: "var(--color-ink-muted, #7a8a7c)" }}>{postcode}</span>
                        )}
                      </div>

                      {/* Type label */}
                      {typeLabel && (
                        <span className="inline-block mt-1 text-[10px] font-semibold px-1.5 py-0.5 rounded"
                          style={{ background: `${color}10`, color }}>
                          {typeLabel}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* GPS */}
      <button onClick={onGPS} disabled={gpsLoading}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border text-sm transition-all cursor-pointer disabled:opacity-60 mb-3"
        style={{ borderColor: "var(--color-surface-border, #e8e3da)", color: "var(--color-ink-muted, #7a8a7c)", background: "var(--color-surface, #fff)" }}>
        {gpsLoading
          ? <><i className="ri-loader-4-line animate-spin text-sm" />Getting your location...</>
          : <><i className="ri-crosshair-2-line text-sm" />Use my current location</>
        }
      </button>

      {searchError && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs mb-3"
          style={{ background: "var(--color-danger-10)", borderColor: "var(--color-danger-20)", color: "var(--color-danger)" }}>
          <i className="ri-error-warning-line text-xs flex-shrink-0" />{searchError}
        </div>
      )}

      {/* Back link */}
      <button onClick={onBack}
        className="flex items-center gap-1.5 text-xs cursor-pointer"
        style={{ color: "var(--color-ink-faint, #a0a89e)" }}>
        <i className="ri-arrow-left-line text-xs" />
        {country ? `Back to ${country.name} regions` : "Back"}
      </button>
    </div>
  );
}

// ── Step: Thinking ────────────────────────────────────────────────────────────
function ThinkingStep({ color, locationName }: { color: string; locationName: string }) {
  return (
    <div className="px-6 py-10 flex flex-col items-center text-center">
      <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-5 relative"
        style={{ background: `${color}12`, border: `1px solid ${color}25` }}>
        <i className="ri-ai-generate text-2xl" style={{ color }} />
        <div className="absolute inset-0 rounded-2xl animate-ping opacity-20" style={{ background: color }} />
      </div>
      <p className="text-xs font-bold uppercase tracking-widest mb-2" style={{ color }}>Working on it</p>
      <h2 className="text-lg font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>Looking up {locationName}...</h2>
      <p className="text-sm leading-relaxed" style={{ color: "#7a8a7c" }}>
        Checking latitude, climate patterns, and typical solar conditions to pre-fill your settings.
      </p>
      <div className="flex items-center gap-1.5 mt-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: color, opacity: 0.5, animation: `dotBounce 1.2s ease-in-out ${i * 0.2}s infinite` }} />
        ))}
        <style>{`@keyframes dotBounce{0%,80%,100%{opacity:0.2;transform:scale(0.8)}40%{opacity:0.9;transform:scale(1.2)}}`}</style>
      </div>
    </div>
  );
}

// ── Step: Seasons ─────────────────────────────────────────────────────────────
function SeasonsStep({
  color, location, smartDefaults, wattError, selectedSeasons,
  solarProfile, solarLoading, worstMonth, themeSuggestion,
  onToggleSeason, onApplyTheme, onDismissTheme, onNext, onBack,
}: {
  color: string; location: LocationResult; smartDefaults: SmartDefaults | null;
  wattError: boolean; selectedSeasons: string[];
  solarProfile: SolarProfile | null;
  solarLoading: boolean; worstMonth: ReturnType<typeof getWorstMonthInSeasons>;
  themeSuggestion: { label: string; paletteId: string; themeId: string; regionLabel: string } | null;
  onToggleSeason: (id: string) => void; onApplyTheme: () => void; onDismissTheme: () => void;
  onNext: () => void; onBack: () => void;
}) {
  const locShort = location.name.split(",")[0];
  const isNH = solarProfile?.isNorthernHemisphere ?? true;

  const maxPsh = useMemo(() => {
    if (!solarProfile) return 1;
    return Math.max(...solarProfile.monthly.map((m) => m.psh), 1);
  }, [solarProfile]);

  const selectedMonths = useMemo(() => {
    const set = new Set<number>();
    for (const season of selectedSeasons) getSeasonMonths(season, isNH).forEach((m) => set.add(m));
    return set;
  }, [selectedSeasons, isNH]);

  const getMonthSeason = (month: number): string | null => {
    for (const season of ["summer", "autumn", "winter", "spring"]) {
      if (getSeasonMonths(season, isNH).includes(month)) return season;
    }
    return null;
  };

  const MONTH_SHORT = ["J","F","M","A","M","J","J","A","S","O","N","D"];

  return (
    <div className="px-6 py-5">
      <div className="flex items-start justify-between mb-1">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color }}>
            {wattError ? locShort : `AI-suggested for ${locShort}`}
          </p>
          <h2 className="text-lg font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>When do you use this setup?</h2>
        </div>
        <button onClick={onBack}
          className="w-7 h-7 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0 mt-0.5"
          style={{ borderColor: "#e8e3da", color: "#a0a89e" }}>
          <i className="ri-arrow-left-line text-xs" />
        </button>
      </div>

      {smartDefaults?.seasonExplanation
        ? <p className="text-xs leading-relaxed mb-4" style={{ color: "#7a8a7c" }}>{smartDefaults.seasonExplanation}</p>
        : <p className="text-xs leading-relaxed mb-4" style={{ color: "#7a8a7c" }}>Select every season you visit this location — we size for the worst month in your selection.</p>
      }

      <div className="grid grid-cols-2 gap-2 mb-4">
        {(["summer", "autumn", "winter", "spring"] as const).map((id) => {
          const isSelected = selectedSeasons.includes(id);
          const sc = SEASON_COLORS[id];
          return (
            <button key={id} onClick={() => onToggleSeason(id)}
              className="flex items-center gap-2.5 px-3 py-3 rounded-xl border transition-all cursor-pointer text-left"
              style={isSelected ? { background: `${sc}12`, borderColor: `${sc}45` } : { background: "#fff", borderColor: "#e8e3da" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${sc}18` }}>
                <i className={`${SEASON_ICONS[id]} text-sm`} style={{ color: sc }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold" style={{ color: isSelected ? sc : "#1c2b1e" }}>{SEASON_LABELS[id]}</p>
              </div>
              <div className="w-4 h-4 flex items-center justify-center rounded-full border flex-shrink-0 transition-all"
                style={isSelected ? { background: sc, borderColor: sc } : { borderColor: "#d8d3c8" }}>
                {isSelected && <i className="ri-check-line text-white text-[9px]" />}
              </div>
            </button>
          );
        })}
      </div>

      {(solarLoading || solarProfile) && (
        <div className="rounded-xl border overflow-hidden mb-4" style={{ borderColor: "var(--color-surface-border, #e8e3da)", background: "var(--color-surface, #fff)" }}>
          {solarLoading && !solarProfile && (
            <div className="px-4 py-3 flex items-center gap-2">
              <i className="ri-loader-4-line animate-spin text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Fetching real solar data...</p>
            </div>
          )}
          {solarProfile && (
            <div className="px-4 pt-3 pb-2">
              <div className="flex items-center justify-between mb-2">
                <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Monthly solar · 20-yr avg</p>
                {worstMonth && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${color}12`, color }}>
                    Worst: {worstMonth.monthName} {worstMonth.psh}h
                  </span>
                )}
              </div>
              <div className="flex items-end gap-0.5 h-16 mb-1">
                {solarProfile.monthly.map((m) => {
                  const isSel = selectedMonths.has(m.month);
                  const isWorst = worstMonth?.month === m.month;
                  const season = getMonthSeason(m.month);
                  const barColor = isSel && season ? SEASON_COLORS[season] : "#e8e3da";
                  const heightPct = Math.max(6, (m.psh / maxPsh) * 100);
                  return (
                    <div key={m.month} className="flex-1 flex flex-col items-center relative group">
                      {isWorst && <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full" style={{ background: color }} />}
                      <div className="w-full rounded-t transition-all duration-300 relative"
                        style={{ height: `${heightPct}%`, backgroundColor: barColor, outline: isWorst ? `1.5px solid ${color}` : "none", outlineOffset: "1px" }}>
                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 rounded-lg px-2 py-1 text-[9px] whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none z-10"
                          style={{ background: "#1c2b1e", color: "#fff" }}>
                          {m.monthName}: {m.psh}h
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-0.5 mb-1">
                {solarProfile.monthly.map((m, i) => (
                  <div key={m.month} className="flex-1 text-center">
                    <span className="text-[8px]" style={{ color: selectedMonths.has(m.month) ? "#5a6b5c" : "#c8c0b4" }}>{MONTH_SHORT[i]}</span>
                  </div>
                ))}
              </div>
              {worstMonth && selectedSeasons.length > 0 && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg border"
                  style={{ background: `${color}08`, borderColor: `${color}25` }}>
                  <i className="ri-focus-3-line text-xs flex-shrink-0" style={{ color }} />
                  <p className="text-[10px] flex-1" style={{ color: "#5a6b5c" }}>
                    Sizing for <strong>{worstMonth.monthName}</strong> — worst month at {worstMonth.psh}h/day
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {themeSuggestion && (
        <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl border mb-3"
          style={{ background: `${color}08`, borderColor: `${color}25` }}>
          <i className="ri-palette-line text-sm flex-shrink-0 mt-0.5" style={{ color }} />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
              Previewing <span style={{ color }}>{themeSuggestion.label}</span> theme
            </p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Matched to {themeSuggestion.regionLabel}</p>
            <a href="/profile" className="text-[10px] underline cursor-pointer" style={{ color }}>
              Manage themes in Profile →
            </a>
          </div>
          <button onClick={onApplyTheme}
            className="text-[10px] font-bold px-2.5 py-1 rounded-lg cursor-pointer whitespace-nowrap text-white"
            style={{ background: color }}>Keep</button>
          <button onClick={onDismissTheme} className="text-[10px] cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>✕</button>
        </div>
      )}

      <div className="flex items-center justify-between mt-2">
        <div />
        <button onClick={onNext} disabled={selectedSeasons.length === 0}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40 transition-all"
          style={{ background: color }}>
          Looks right <i className="ri-arrow-right-line text-sm" />
        </button>
      </div>
    </div>
  );
}

// ── Step: Confirms ────────────────────────────────────────────────────────────
function ConfirmsStep({
  color, shadeRisk, autonomyDays, onShadeChange, onAutonomyChange, onNext, onBack,
}: {
  color: string; shadeRisk: ShadeRiskLevel; autonomyDays: number;
  onShadeChange: (v: ShadeRiskLevel) => void; onAutonomyChange: (v: number) => void;
  onNext: () => void; onBack: () => void;
}) {
  return (
    <div className="px-6 py-5">
      <div className="flex items-start justify-between mb-1">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color }}>Two quick ones</p>
          <h2 className="text-lg font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>Shade &amp; battery reserve</h2>
        </div>
        <button onClick={onBack}
          className="w-7 h-7 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0 mt-0.5"
          style={{ borderColor: "#e8e3da", color: "#a0a89e" }}>
          <i className="ri-arrow-left-line text-xs" />
        </button>
      </div>
      <p className="text-xs mb-5" style={{ color: "#7a8a7c" }}>
        These influence panel type and battery sizing the most. Pre-selected based on your location — adjust if needed.
      </p>

      <div className="mb-5">
        <p className="text-xs font-bold mb-2.5 flex items-center gap-1.5" style={{ color: "#5a6b5c" }}>
          <i className="ri-cloud-line text-xs" />How much shade do your panels get?
        </p>
        <div className="grid grid-cols-2 gap-2">
          {SHADE_OPTIONS.map((opt) => {
            const isSel = shadeRisk === opt.id;
            return (
              <button key={opt.id} onClick={() => onShadeChange(opt.id)}
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
                style={isSel ? { background: `${color}12`, borderColor: `${color}45` } : { background: "#fff", borderColor: "#e8e3da" }}>
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: isSel ? `${color}20` : "#f0ece4" }}>
                  <i className={`${opt.icon} text-sm`} style={{ color: isSel ? color : "#a0a89e" }} />
                </div>
                <div>
                  <p className="text-xs font-bold" style={{ color: isSel ? color : "#1c2b1e" }}>{opt.label}</p>
                  <p className="text-[10px]" style={{ color: "#a0a89e" }}>{opt.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-5">
        <p className="text-xs font-bold mb-2.5 flex items-center gap-1.5" style={{ color: "#5a6b5c" }}>
          <i className="ri-battery-2-charge-line text-xs" />Days of battery reserve without solar?
        </p>
        <div className="flex items-center gap-3">
          <button onClick={() => onAutonomyChange(Math.max(1, autonomyDays - 1))}
            className="w-9 h-9 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0"
            style={{ borderColor: "#e8e3da", color: "#7a8a7c", background: "#fff" }}>
            <i className="ri-subtract-line" />
          </button>
          <div className="flex items-baseline gap-1.5 rounded-xl px-5 py-2.5 border"
            style={{ background: `${color}0a`, borderColor: `${color}30` }}>
            <span className="text-2xl font-extrabold" style={{ color }}>{autonomyDays}</span>
            <span className="text-sm" style={{ color: "#7a8a7c" }}>{autonomyDays === 1 ? "day" : "days"}</span>
          </div>
          <button onClick={() => onAutonomyChange(Math.min(14, autonomyDays + 1))}
            className="w-9 h-9 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0"
            style={{ borderColor: "#e8e3da", color: "#7a8a7c", background: "#fff" }}>
            <i className="ri-add-line" />
          </button>
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3, 5].map((d) => (
              <button key={d} onClick={() => onAutonomyChange(d)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap"
                style={autonomyDays === d
                  ? { background: `${color}18`, borderColor: `${color}40`, color }
                  : { background: "#faf8f4", borderColor: "#e8e3da", color: "#7a8a7c" }}>
                {d}d
              </button>
            ))}
          </div>
        </div>
        <p className="text-[10px] mt-2" style={{ color: "#a0a89e" }}>
          {autonomyDays <= 1 && "Minimal \u2014 you\u2019ll need daily charging."}
          {autonomyDays === 2 && "Good for mobile setups with regular driving."}
          {autonomyDays === 3 && "Solid \u2014 handles a couple of cloudy days."}
          {autonomyDays >= 4 && autonomyDays <= 5 && "Good reserve for remote locations."}
          {autonomyDays >= 6 && "Extended \u2014 suited for very remote or winter use."}
        </p>
      </div>

      <div className="flex items-center justify-between">
        <div />
        <button onClick={onNext}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
          style={{ background: color }}>
          That&apos;s right <i className="ri-arrow-right-line text-sm" />
        </button>
      </div>
    </div>
  );
}

// ── Step: Name ────────────────────────────────────────────────────────────────
function NameStep({
  color, name, suggestions, onChange, onSave, onBack,
}: {
  color: string; name: string; suggestions: string[];
  onChange: (v: string) => void; onSave: () => void; onBack: () => void;
}) {
  const displayValue = name || (suggestions[0] ?? "");
  return (
    <div className="px-6 py-5">
      <div className="flex items-start justify-between mb-1">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color }}>Last step</p>
          <h2 className="text-lg font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>What should we call it?</h2>
        </div>
        <button onClick={onBack}
          className="w-7 h-7 flex items-center justify-center rounded-xl border cursor-pointer flex-shrink-0 mt-0.5"
          style={{ borderColor: "#e8e3da", color: "#a0a89e" }}>
          <i className="ri-arrow-left-line text-xs" />
        </button>
      </div>
      <p className="text-xs mb-5" style={{ color: "#7a8a7c" }}>Give this profile a name so you can tell it apart from others.</p>

      <input type="text" value={displayValue}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && displayValue.trim()) onSave(); }}
        placeholder={suggestions[0] ?? "Location Profile"}
        autoFocus
        className="w-full rounded-xl px-4 py-3 text-sm border outline-none mb-3"
        style={{ background: "#fff", borderColor: "#d8d3c8", color: "#1c2b1e" }}
      />

      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-5">
          {suggestions.slice(0, 4).map((s) => (
            <button key={s} onClick={() => onChange(s)}
              className="text-[11px] font-semibold px-2.5 py-1.5 rounded-full border cursor-pointer whitespace-nowrap transition-all"
              style={displayValue === s
                ? { background: `${color}15`, borderColor: `${color}40`, color }
                : { background: "#fff", borderColor: "#e8e3da", color: "#7a8a7c" }}>
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div />
        <button onClick={onSave} disabled={!displayValue.trim()}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40 transition-all"
          style={{ background: color }}>
          <i className="ri-check-line text-sm" />Save location
        </button>
      </div>
    </div>
  );
}

// ── Step: Done ────────────────────────────────────────────────────────────────
function DoneStep({ color, locationName, fullLocationName, country, systemType, seasons }: {
  color: string; locationName: string; fullLocationName: string; country: string | null;
  systemType: string; seasons: string[];
}) {
  const imgUrl = getDoneStepImage(fullLocationName || locationName, country, systemType, seasons, "done");
  return (
    <div className="overflow-hidden rounded-b-2xl">
      <div className="relative overflow-hidden" style={{ height: "200px" }}>
        <img src={imgUrl} alt={locationName} loading="lazy"
          className="w-full h-full object-cover object-center"
          style={{ animation: "imgReveal 0.8s cubic-bezier(0.34,1.1,0.64,1) both 0.1s" }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl"
            style={{
              background: "rgba(255,255,255,0.15)", backdropFilter: "blur(12px)",
              border: "1px solid rgba(255,255,255,0.3)",
              animation: "doneIn 0.4s cubic-bezier(0.34,1.5,0.64,1) both 0.2s",
            }}>
            <i className="ri-check-double-line text-2xl text-white" />
          </div>
        </div>
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-white/60 mb-0.5">Added</p>
          <h2 className="text-lg font-extrabold text-white leading-tight">{locationName}</h2>
        </div>
        <style>{`
          @keyframes doneIn{from{opacity:0;transform:scale(0.6)}to{opacity:1;transform:scale(1)}}
          @keyframes imgReveal{from{opacity:0;transform:scale(1.08)}to{opacity:1;transform:scale(1)}}
        `}</style>
      </div>
      <div className="px-6 py-4 text-center" style={{ background: "#faf8f4" }}>
        <p className="text-sm leading-relaxed" style={{ color: "#7a8a7c" }}>
          Solar data and seasonal settings are ready for component sizing.
        </p>
        <div className="flex items-center justify-center gap-1.5 mt-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: color, opacity: 0.4, animation: `dotBounce 1.2s ease-in-out ${i * 0.2}s infinite` }} />
          ))}
        </div>
      </div>
    </div>
  );
}
