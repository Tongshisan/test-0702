// ── Site-wide palette system ──────────────────────────────────────────────────
// Palettes are stored in localStorage under PALETTE_KEY.
// On load, applyPalette() injects CSS custom properties onto :root so every
// component that uses var(--color-build), var(--color-connect), etc. updates
// instantly without a page reload.

import { getCurrentSeason, type SeasonKey } from "./seasonDetect";
import { safeParseJson } from "@/lib/safeStorage";

export const PALETTE_STORAGE_KEY = "offgrid-palette";

// ── Seasonal colors for all palettes ──────────────────────────────────────
// Each region gets explicitly curated season colors that make sense for
// its actual landscape. Summer = warmest, Autumn = harvest, Winter = coolest,
// Spring = fresh growth. These are injected as CSS custom properties by
// applyPalette() so seasonal charts (LocationEraChart, SeasonalPerformance,
// WizardSeasonalEnergyChart, etc.) all use region-authentic colors.

export interface SeasonColors {
  summer: string;  // warmest — high solar, long days
  autumn: string;  // harvest — declining sun, warm earth
  winter: string;  // coolest — low solar, short days
  spring: string;  // fresh growth — new sun, new green
}

export const SEASON_COLORS: Record<string, SeasonColors> = {
  // ── Australia ──
  outback:              { summer: "#e8a030", autumn: "#b85a2a", winter: "#6a7a6a", spring: "#6a9a4a" },
  "coastal-nsw":        { summer: "#e8c86a", autumn: "#8a6a4a", winter: "#2a6a6a", spring: "#5a8a5a" },
  "queensland-tropical":{ summer: "#e8c020", autumn: "#8a5a2a", winter: "#2a6a5a", spring: "#4a8a5a" },
  "western-australia":  { summer: "#f0a030", autumn: "#9a4a2a", winter: "#3a6a7a", spring: "#5a9a4a" },
  "south-australia":    { summer: "#e8a01a", autumn: "#7a3a0a", winter: "#3a6a5a", spring: "#4a8a4a" },
  "temperate-south":    { summer: "#c8a03a", autumn: "#7a6a2a", winter: "#4a5a6a", spring: "#6a8a4a" },
  // ── South Africa ──
  fynbos:               { summer: "#e8b030", autumn: "#9a6a2a", winter: "#4a6a7a", spring: "#5a8a5a" },
  highveld:             { summer: "#e8c060", autumn: "#a05a2a", winter: "#5a6a7a", spring: "#6a8a4a" },
  // ── New Zealand ──
  aotearoa:             { summer: "#c8a860", autumn: "#8a6a4a", winter: "#4a6a6a", spring: "#4a8a5a" },
  // ── Europe & UK ──
  nordic:               { summer: "#8aaa8a", autumn: "#7a5a3a", winter: "#2a4a6a", spring: "#4a8a5a" },
  mediterranean:        { summer: "#e8b050", autumn: "#9a6a2a", winter: "#4a6a7a", spring: "#4a8a5a" },
  "uk-moorland":        { summer: "#c8a860", autumn: "#8a5a4a", winter: "#4a5a7a", spring: "#5a8a5a" },
  "dark-forest":        { summer: "#c8a860", autumn: "#8b3a1a", winter: "#3a5a6a", spring: "#3a6a4a" },
  "welsh-valleys":      { summer: "#c8a860", autumn: "#8a6a4a", winter: "#4a6a7a", spring: "#4a8a5a" },
  "northern-ireland":   { summer: "#c8a860", autumn: "#7a5a3a", winter: "#4a6a7a", spring: "#5a8a5a" },
  "lake-district":      { summer: "#c8a860", autumn: "#7a5a3a", winter: "#4a6a7a", spring: "#5a8a5a" },
  "scottish-highlands": { summer: "#c8a860", autumn: "#6a5a4a", winter: "#3a5a6a", spring: "#4a8a5a" },
  // ── North America ──
  "pacific-nw":         { summer: "#c8a86a", autumn: "#7a3a2a", winter: "#3a5a5a", spring: "#4a8a4a" },
  "california-sw":      { summer: "#f0c860", autumn: "#9a5a2a", winter: "#3a6a7a", spring: "#4a8a5a" },
  "rocky-mountain":       { summer: "#e8c050", autumn: "#8a5a2a", winter: "#4a6a7a", spring: "#4a8a5a" },
  "great-plains":       { summer: "#e8c050", autumn: "#8a5a2a", winter: "#4a6a7a", spring: "#5a8a4a" },
  "eastern-seaboard":   { summer: "#c8a06a", autumn: "#b85a2a", winter: "#3a5a7a", spring: "#4a8a5a" },
  // ── Canada ──
  "british-columbia":   { summer: "#c8a860", autumn: "#7a5a2a", winter: "#4a6a7a", spring: "#4a8a5a" },
  alberta:              { summer: "#e8c050", autumn: "#8a5a2a", winter: "#4a6a7a", spring: "#4a8a5a" },
  "ontario-quebec":     { summer: "#c8a06a", autumn: "#b85a2a", winter: "#3a5a7a", spring: "#4a8a5a" },
  "maritime-canada":    { summer: "#d8904a", autumn: "#c86a2a", winter: "#4a6a7a", spring: "#4a8a5a" },
  "canadian-arctic":    { summer: "#c8a860", autumn: "#7a5a4a", winter: "#4a6a7a", spring: "#4a8a5a" },
  // ── Asia & Tropics ──
  "tropical-monsoon":   { summer: "#f0c860", autumn: "#7a5a2a", winter: "#4a6a7a", spring: "#4a8a5a" },
  "indian-subcontinent":{ summer: "#e8a050", autumn: "#8a5a2a", winter: "#4a6a7a", spring: "#4a8a5a" },
  "east-asian":         { summer: "#8a8a6a", autumn: "#6a5a4a", winter: "#4a6a6a", spring: "#4a8a5a" },
  // ── Africa ──
  savanna:              { summer: "#f0c860", autumn: "#a85a2a", winter: "#4a6a7a", spring: "#4a8a4a" },
  // ── Latin America ──
  "andes-amazon":       { summer: "#e8a050", autumn: "#8a4a2a", winter: "#3a6a7a", spring: "#4a8a5a" },
  patagonia:            { summer: "#8aaac0", autumn: "#7a5a4a", winter: "#4a6a7a", spring: "#4a8a5a" },
  // ── Middle East & North Africa ──
  "desert-oasis":       { summer: "#f0c860", autumn: "#8a6a2a", winter: "#4a8a8a", spring: "#4a8a5a" },
  // ── Global ──
  coastal:              { summer: "#d8901a", autumn: "#9a6a4a", winter: "#3a6a5a", spring: "#4a8a5a" },
  earthy:               { summer: "#c8860a", autumn: "#a07830", winter: "#6a7a6a", spring: "#5a8a5a" },
};

/** Resolve season colors for any palette ID — base or variant.
 *  Variants like "outback-water" fall back to the base palette "outback". */
export function getSeasonColors(paletteId: string): SeasonColors {
  // Exact match
  const exact = SEASON_COLORS[paletteId];
  if (exact) return exact;

  // Try base palette by stripping last hyphenated suffix
  const baseMatch = paletteId.match(/^(.+)-(?:default|water|earth|vegetation|dusk|night)$/);
  if (baseMatch) {
    const base = SEASON_COLORS[baseMatch[1]!];
    if (base) return base;
  }

  // Try aliases
  if (paletteId === "dark-forest") return SEASON_COLORS["dark-forest"]!;
  if (paletteId === "scottish-highlands") return SEASON_COLORS["scottish-highlands"]!;

  // Earthy fallback — never return undefined
  return SEASON_COLORS["earthy"]!;
}

export interface SitePalette {
  id: string;
  name: string;
  tagline: string;
  story: string;
  // ── Raw 7-color slots ────────────────────────────────────────────────────
  c1: string;  // signature / primary
  c2: string;  // accent / secondary
  c3: string;  // highlight / accent
  c4: string;  // deep / rich tone
  c5: string;  // warm surface tint
  c6: string;  // cool complement
  c7: string;  // success / positive tone (muted green-ish, theme-aware)
  // ── Semantic aliases ─────────────────────────────────────────────────────
  primary: string;   // = c1
  secondary: string;  // = c2
  accent: string;   // = c3
  deep: string;     // = c4
  warm: string;     // = c5
  cool: string;     // = c6
  success: string;  // = c7
  danger?: string; // optional — falls back to universal #ef4444
  warning?: string; // optional — falls back to universal #f97316
  // ── Legacy aliases (deprecated, kept for backward compat) ──────────────────
  learn: string;    // = c1
  build: string;    // = c2
  connect: string;  // = c3
  premium: string;  // = c4
  inspiration: string[];
  region?: string;
}

// NOTE: No shared GREEN constant — every palette has its own region-authentic learn colour.
// Green is only used where it is genuinely the right colour for that landscape.

export const PALETTES: SitePalette[] = [
  {
    id: "outback",
    name: "Pure Outback",
    tagline: "Red Earth · Spinifex Gold · Ironbark",
    story: "Deep Australian outback palette. Red iron-oxide earth, spinifex grass gold, and ironbark brown — all the colours of a long drive through the interior.",
    c1: "#b84020", c2: "#c07830", c3: "#e8c060", c4: "#8b5e3c", c5: "#d4a070", c6: "#5a8a3a", c7: "#6a9a4a",
    primary: "#b84020", secondary: "#c07830", accent: "#e8c060", deep: "#8b5e3c", warm: "#d4a070", cool: "#5a8a3a", success: "#6a9a4a",
    learn: "#b84020", build: "#c07830", connect: "#e8c060", premium: "#8b5e3c",
    inspiration: ["Red iron-oxide earth", "Spinifex grass gold", "Ironbark timber", "Outback dust"],
  },
  {
    id: "fynbos",
    name: "Fynbos & Cape",
    tagline: "Honey Gold · Dusty Teal · Sandstone",
    story: "South African Cape palette. Honey gold from the fynbos, dusty teal from the Cape coastline, warm sandstone from the Drakensberg foothills.",
    c1: "#b8760a", c2: "#5b8a8b", c3: "#e8a030", c4: "#7a5a00", c5: "#c8a860", c6: "#4a7a6a", c7: "#5a8a5a",
    primary: "#b8760a", secondary: "#5b8a8b", accent: "#e8a030", deep: "#7a5a00", warm: "#c8a860", cool: "#4a7a6a", success: "#5a8a5a",
    learn: "#b8760a", build: "#5b8a8b", connect: "#e8a030", premium: "#7a5a00",
    inspiration: ["Fynbos honey gold", "Cape coastline teal", "Drakensberg sandstone", "Protea fynbos"],
  },
  {
    id: "earthy",
    name: "Earthy Minimalist",
    tagline: "Warm Ochre · Sage · Bronze",
    story: "A quieter, more sophisticated take. Warm ochre, muted sage, and bronze — earthy and refined without being loud. Works beautifully in a minimal UI.",
    c1: "#8a6a2a", c2: "#c8860a", c3: "#7a9e7e", c4: "#a07830", c5: "#b8a880", c6: "#5a7a5a", c7: "#5a8a5a",
    primary: "#8a6a2a", secondary: "#c8860a", accent: "#7a9e7e", deep: "#a07830", warm: "#b8a880", cool: "#5a7a5a", success: "#5a8a5a",
    learn: "#8a6a2a", build: "#c8860a", connect: "#7a9e7e", premium: "#a07830",
    inspiration: ["Warm ochre clay", "Dusty sage bush", "Bronze patina", "Muted earth tones"],
  },
  {
    id: "coastal",
    name: "Coastal & Cape",
    tagline: "Ocean Teal · Amber Gold · Driftwood",
    story: "Where the land meets the sea — anywhere on Earth. Deep ocean teal, amber gold from the dunes, and warm driftwood. A global coastal catch-all.",
    c1: "#2e7d7a", c2: "#b87d1a", c3: "#4a9aaa", c4: "#9a6e4a", c5: "#b8c8a0", c6: "#3a6a5a", c7: "#3a8a5a",
    primary: "#2e7d7a", secondary: "#b87d1a", accent: "#4a9aaa", deep: "#9a6e4a", warm: "#b8c8a0", cool: "#3a6a5a", success: "#3a8a5a",
    learn: "#2e7d7a", build: "#b87d1a", connect: "#4a9aaa", premium: "#9a6e4a",
    inspiration: ["Southern Ocean teal", "Coastal dune amber", "Driftwood warmth", "Global coastal identity"],
    region: "GLOBAL",
  },
  {
    id: "dark-forest",
    name: "Dark Forest",
    tagline: "Deep Moss · Ember · Bark",
    story: "A premium night-time palette. Deep moss green anchors the Learn pillar, ember orange-red for Build energy, and warm bark brown for the Installer tier.",
    c1: "#1e4d38", c2: "#b84a2a", c3: "#7a5c3a", c4: "#8b3a1a", c5: "#6a5a4a", c6: "#3a6a5a", c7: "#3a6a4a",
    primary: "#1e4d38", secondary: "#b84a2a", accent: "#7a5c3a", deep: "#8b3a1a", warm: "#6a5a4a", cool: "#3a6a5a", success: "#3a6a4a",
    learn: "#1e4d38", build: "#b84a2a", connect: "#7a5c3a", premium: "#8b3a1a",
    inspiration: ["Deep forest moss", "Ember & firelight", "Ironbark & bark", "Night-time premium feel"],
  },
  {
    id: "highveld",
    name: "Highveld Gold",
    tagline: "Dry Grass Gold · Burnt Sienna · Storm Sky",
    story: "The South African interior — vast highveld grasslands, burnt sienna soil, and the dramatic purple-grey of an approaching Highveld thunderstorm.",
    c1: "#c49a1a", c2: "#a05a2a", c3: "#e8c050", c4: "#7a6a00", c5: "#c8b060", c6: "#6a5a8a", c7: "#6a8a4a",
    primary: "#c49a1a", secondary: "#a05a2a", accent: "#e8c050", deep: "#7a6a00", warm: "#c8b060", cool: "#6a5a8a", success: "#6a8a4a",
    learn: "#c49a1a", build: "#a05a2a", connect: "#e8c050", premium: "#7a6a00",
    inspiration: ["Highveld dry grass gold", "Burnt sienna soil", "Thunderstorm grey-purple", "Acacia silhouette"],
    region: "ZA",
  },
  {
    id: "coastal-nsw",
    name: "Pacific Coast",
    tagline: "Pacific Teal · Bleached Sand · Byron Sunrise",
    story: "The Australian east coast — Pacific teal water, bleached coastal sand, and the warm amber of a Byron Bay sunrise.",
    c1: "#2a7a8a", c2: "#c8a86a", c3: "#4a9aaa", c4: "#0a4a5a", c5: "#b8c8a0", c6: "#3a6a5a", c7: "#3a8a5a",
    primary: "#2a7a8a", secondary: "#c8a86a", accent: "#4a9aaa", deep: "#0a4a5a", warm: "#b8c8a0", cool: "#3a6a5a", success: "#3a8a5a",
    learn: "#2a7a8a", build: "#c8a86a", connect: "#4a9aaa", premium: "#0a4a5a",
    inspiration: ["Pacific teal ocean", "Bleached coastal sand", "Byron Bay sunrise amber", "Coastal eucalyptus"],
    region: "AU",
  },
  {
    id: "queensland-tropical",
    name: "Tropical North",
    tagline: "Coral Sea Teal · Daintree Green · Cane Gold",
    story: "Australia's tropical north — the vivid turquoise of the Coral Sea, the ancient dark green of the Daintree rainforest, and the warm gold of sugarcane country.",
    c1: "#1a8a7a", c2: "#c8a020", c3: "#0a9aaa", c4: "#0a5a4a", c5: "#c8d4a0", c6: "#2a6a4a", c7: "#2a8a5a",
    primary: "#1a8a7a", secondary: "#c8a020", accent: "#0a9aaa", deep: "#0a5a4a", warm: "#c8d4a0", cool: "#2a6a4a", success: "#2a8a5a",
    learn: "#1a8a7a", build: "#c8a020", connect: "#0a9aaa", premium: "#0a5a4a",
    inspiration: ["Coral Sea turquoise", "Daintree rainforest deep green", "Sugarcane gold", "Whitsunday island teal"],
    region: "AU",
  },
  {
    id: "western-australia",
    name: "Red Earth & Indian Ocean",
    tagline: "Pilbara Red · Indian Ocean · Kimberley Gold",
    story: "Australia's vast west — the ancient red iron ore of the Pilbara, the deep blue of the Indian Ocean at Exmouth, and the warm gold of Kimberley gorge walls at sunset.",
    c1: "#b84a1a", c2: "#e8901a", c3: "#1a6a8a", c4: "#7a2a0a", c5: "#d4a860", c6: "#3a6a5a", c7: "#5a9a4a",
    primary: "#b84a1a", secondary: "#e8901a", accent: "#1a6a8a", deep: "#7a2a0a", warm: "#d4a860", cool: "#3a6a5a", success: "#5a9a4a",
    learn: "#b84a1a", build: "#e8901a", connect: "#1a6a8a", premium: "#7a2a0a",
    inspiration: ["Pilbara red iron ore", "Indian Ocean deep blue", "Kimberley gorge gold", "Wildflower season ochre"],
    region: "AU",
  },
  {
    id: "south-australia",
    name: "Flinders & Barossa",
    tagline: "Flinders Ochre · Barossa Vine · Coorong Teal",
    story: "Ancient and dramatic — the ochre of the Flinders Ranges, the deep red-green of Barossa Valley vineyards, and the still teal of the Coorong lagoon.",
    c1: "#b86a1a", c2: "#e8901a", c3: "#4a7a6a", c4: "#7a3a0a", c5: "#c8a860", c6: "#3a6a5a", c7: "#4a8a4a",
    primary: "#b86a1a", secondary: "#e8901a", accent: "#4a7a6a", deep: "#7a3a0a", warm: "#c8a860", cool: "#3a6a5a", success: "#4a8a4a",
    learn: "#b86a1a", build: "#e8901a", connect: "#4a7a6a", premium: "#7a3a0a",
    inspiration: ["Flinders Ranges ochre", "Barossa Valley vine red", "Coorong lagoon teal", "Eyre Peninsula limestone"],
    region: "AU",
  },
  {
    id: "temperate-south",
    name: "Temperate South",
    tagline: "Dandenong Green · Great Ocean Road · Tassie Wild",
    story: "Victoria and Tasmania — deep mountain ash forest greens, the teal-grey of the Southern Ocean, and the ancient darkness of Tasmanian wilderness.",
    c1: "#1a4a2a", c2: "#3a6a3a", c3: "#2a6a5a", c4: "#2a3a2a", c5: "#8a9a7a", c6: "#2a5a4a", c7: "#3a7a4a",
    primary: "#1a4a2a", secondary: "#3a6a3a", accent: "#2a6a5a", deep: "#2a3a2a", warm: "#8a9a7a", cool: "#2a5a4a", success: "#3a7a4a",
    learn: "#1a4a2a", build: "#3a6a3a", connect: "#2a6a5a", premium: "#2a3a2a",
    inspiration: ["Mountain ash forest deep green", "Great Ocean Road teal", "Tassie wilderness dark", "Dandenong fern gully"],
    region: "AU",
  },
  {
    id: "aotearoa",
    name: "Aotearoa",
    tagline: "Pounamu Green · Silver Fern · Volcanic Black",
    story: "New Zealand's palette — deep pounamu (greenstone) jade, silver fern grey-green, and the rich volcanic black of the North Island.",
    c1: "#1a5c3a", c2: "#3a7a5a", c3: "#7a8a6a", c4: "#2a3a2a", c5: "#8a9a7a", c6: "#4a6a5a", c7: "#3a8a5a",
    primary: "#1a5c3a", secondary: "#3a7a5a", accent: "#7a8a6a", deep: "#2a3a2a", warm: "#8a9a7a", cool: "#4a6a5a", success: "#3a8a5a",
    learn: "#1a5c3a", build: "#3a7a5a", connect: "#7a8a6a", premium: "#2a3a2a",
    inspiration: ["Pounamu greenstone jade", "Silver fern grey-green", "Volcanic black rock", "Fiordland deep green"],
    region: "NZ",
  },
  {
    id: "nordic",
    name: "Nordic Slate",
    tagline: "Steel Blue · Birch · Slate",
    story: "Northern European off-grid — cool steel blue of Scandinavian fjords, birch forest tones, and deep slate rock. Clean, minimal, and built for cold climates.",
    c1: "#2a5a4a", c2: "#4a6a7a", c3: "#6a7a8a", c4: "#1a3a4a", c5: "#7a8a9a", c6: "#4a6a5a", c7: "#3a7a4a",
    primary: "#2a5a4a", secondary: "#4a6a7a", accent: "#6a7a8a", deep: "#1a3a4a", warm: "#7a8a9a", cool: "#4a6a5a", success: "#3a7a4a",
    learn: "#2a5a4a", build: "#4a6a7a", connect: "#6a7a8a", premium: "#1a3a4a",
    inspiration: ["Birch forest", "Scandinavian fjord steel blue", "Slate rock", "Nordic minimalism"],
    region: "EU",
  },
  {
    id: "pacific-nw",
    name: "Pacific Northwest",
    tagline: "Cedar · Moss Green · Rain Grey",
    story: "The Pacific Northwest — deep cedar red-brown, rich forest moss green, and the cool grey of Pacific rain. Rugged, lush, and built for serious off-grid living.",
    c1: "#2a5a3a", c2: "#7a3a2a", c3: "#4a6a4a", c4: "#4a1a0a", c5: "#8a7a6a", c6: "#3a5a4a", c7: "#3a7a4a",
    primary: "#2a5a3a", secondary: "#7a3a2a", accent: "#4a6a4a", deep: "#4a1a0a", warm: "#8a7a6a", cool: "#3a5a4a", success: "#3a7a4a",
    learn: "#2a5a3a", build: "#7a3a2a", connect: "#4a6a4a", premium: "#4a1a0a",
    inspiration: ["Cedar red-brown timber", "Pacific Northwest moss green", "Rain grey Pacific sky", "Douglas fir forest"],
    region: "NA",
  },
  {
    id: "uk-moorland",
    name: "English Moorland",
    tagline: "Heather · Slate · Cornish Coast",
    story: "England's wild places — heather moorland in the Peak District and Dartmoor, cool slate from the Cornish cliffs, and the deep grey-green of Atlantic coastal gorse. Rugged, ancient, and quietly beautiful.",
    c1: "#3a5a3a", c2: "#7a5a7a", c3: "#5a6a5a", c4: "#3a2a3a", c5: "#8a7a8a", c6: "#4a5a6a", c7: "#4a7a4a",
    primary: "#3a5a3a", secondary: "#7a5a7a", accent: "#5a6a5a", deep: "#3a2a3a", warm: "#8a7a8a", cool: "#4a5a6a", success: "#4a7a4a",
    learn: "#3a5a3a", build: "#7a5a7a", connect: "#5a6a5a", premium: "#3a2a3a",
    inspiration: ["English heather moorland", "Cornish slate cliffs", "Peak District limestone", "Dartmoor granite"],
    region: "GB",
  },
  {
    id: "scottish-highlands",
    name: "Scottish Highlands",
    tagline: "Highland Glen · Loch · Peat Bog",
    story: "Scotland's dramatic Highlands — deep glens, mirror-still lochs, ancient peat bogs, and the moody drama of a Highland storm. The landscape that inspired a thousand legends.",
    c1: "#1e4d38", c2: "#5a6a7a", c3: "#4a5a4a", c4: "#1a0a2a", c5: "#6a5a4a", c6: "#3a5a5a", c7: "#3a6a4a",
    primary: "#1e4d38", secondary: "#5a6a7a", accent: "#4a5a4a", deep: "#1a0a2a", warm: "#6a5a4a", cool: "#3a5a5a", success: "#3a6a4a",
    learn: "#1e4d38", build: "#5a6a7a", connect: "#4a5a4a", premium: "#1a0a2a",
    inspiration: ["Highland glen deep green", "Loch grey-blue", "Peat bog dark", "Glencoe dramatic"],
    region: "GB",
  },
  {
    id: "welsh-valleys",
    name: "Welsh Valleys",
    tagline: "Snowdonia Green · Slate · Atlantic Coast",
    story: "Wales — the lush green valleys of Snowdonia, ancient slate quarries, and the wild Atlantic coast of the Pembrokeshire. A small country with an enormous landscape personality.",
    c1: "#1a5a2a", c2: "#5a6a7a", c3: "#3a7a5a", c4: "#0a3a1a", c5: "#7a8a7a", c6: "#4a6a5a", c7: "#3a8a4a",
    primary: "#1a5a2a", secondary: "#5a6a7a", accent: "#3a7a5a", deep: "#0a3a1a", warm: "#7a8a7a", cool: "#4a6a5a", success: "#3a8a4a",
    learn: "#1a5a2a", build: "#5a6a7a", connect: "#3a7a5a", premium: "#0a3a1a",
    inspiration: ["Snowdonia valley green", "Welsh slate grey", "Pembrokeshire coast", "Brecon Beacons"],
    region: "GB",
  },
  {
    id: "northern-ireland",
    name: "Northern Ireland",
    tagline: "Giant's Causeway · Emerald Fields · Atlantic",
    story: "Northern Ireland — the dramatic basalt columns of the Giant's Causeway, the emerald green of the Antrim coast, and the wild Atlantic cliffs. Ireland's most dramatic coastline.",
    c1: "#1a5a2a", c2: "#2a6a7a", c3: "#4a8a5a", c4: "#0a3a1a", c5: "#6a8a7a", c6: "#3a6a5a", c7: "#3a8a4a",
    primary: "#1a5a2a", secondary: "#2a6a7a", accent: "#4a8a5a", deep: "#0a3a1a", warm: "#6a8a7a", cool: "#3a6a5a", success: "#3a8a4a",
    learn: "#1a5a2a", build: "#2a6a7a", connect: "#4a8a5a", premium: "#0a3a1a",
    inspiration: ["Giant's Causeway basalt", "Antrim coast emerald", "Atlantic cliff grey", "Glens of Antrim"],
    region: "GB",
  },
  {
    id: "lake-district",
    name: "Lake District",
    tagline: "Fell Green · Tarn Blue · Dry Stone",
    story: "England's most beloved landscape — the fells of the Lake District, mirror-still tarns, and the dry stone walls that divide the valleys. Wordsworth country, walking country, rain country.",
    c1: "#2a5a3a", c2: "#3a6a7a", c3: "#5a7a5a", c4: "#1a3a2a", c5: "#7a8a7a", c6: "#4a6a5a", c7: "#3a8a4a",
    primary: "#2a5a3a", secondary: "#3a6a7a", accent: "#5a7a5a", deep: "#1a3a2a", warm: "#7a8a7a", cool: "#4a6a5a", success: "#3a8a4a",
    learn: "#2a5a3a", build: "#3a6a7a", connect: "#5a7a5a", premium: "#1a3a2a",
    inspiration: ["Fell green Lake District", "Tarn blue reflection", "Dry stone wall grey", "Scafell Pike"],
    region: "GB",
  },
  {
    id: "great-plains",
    name: "Great Plains",
    tagline: "Prairie Gold · Big Sky · Mesa Red",
    story: "The American heartland — golden prairie grass, the vast blue of a Great Plains sky, and the warm red of Southwest mesa rock.",
    c1: "#3a5a2a", c2: "#c8a03a", c3: "#8a6a2a", c4: "#5a4a00", c5: "#b8a860", c6: "#4a6a5a", c7: "#4a8a4a",
    primary: "#3a5a2a", secondary: "#c8a03a", accent: "#8a6a2a", deep: "#5a4a00", warm: "#b8a860", cool: "#4a6a5a", success: "#4a8a4a",
    learn: "#3a5a2a", build: "#c8a03a", connect: "#8a6a2a", premium: "#5a4a00",
    inspiration: ["Prairie golden grass", "Big sky blue", "Southwest mesa red", "Sage and juniper"],
    region: "US",
  },
  {
    id: "eastern-seaboard",
    name: "Eastern Seaboard",
    tagline: "Autumn Maple · Granite · Atlantic Coast",
    story: "The eastern edge of North America — brilliant autumn maple red-orange, cool granite grey from the Appalachians, and the deep blue-grey of the Atlantic coast.",
    c1: "#2a5a3a", c2: "#b85a2a", c3: "#4a7a9a", c4: "#5a2a00", c5: "#8a7a6a", c6: "#3a5a6a", c7: "#3a8a4a",
    primary: "#2a5a3a", secondary: "#b85a2a", accent: "#4a7a9a", deep: "#5a2a00", warm: "#8a7a6a", cool: "#3a5a6a", success: "#3a8a4a",
    learn: "#2a5a3a", build: "#b85a2a", connect: "#4a7a9a", premium: "#5a2a00",
    inspiration: ["Autumn maple red-orange", "Appalachian granite grey", "Atlantic coast blue-grey", "Nova Scotia maritime"],
    region: "CA",
  },
  {
    id: "mediterranean",
    name: "Mediterranean",
    tagline: "Terracotta · Olive Grove · Limestone White",
    story: "Southern Europe and North Africa — sun-baked terracotta rooftops, ancient olive groves, and the blinding white of limestone walls against a deep cobalt sea.",
    c1: "#c4622a", c2: "#4a7a5a", c3: "#e8a050", c4: "#7a2a0a", c5: "#c8a880", c6: "#3a6a5a", c7: "#4a8a4a",
    primary: "#c4622a", secondary: "#4a7a5a", accent: "#e8a050", deep: "#7a2a0a", warm: "#c8a880", cool: "#3a6a5a", success: "#4a8a4a",
    learn: "#c4622a", build: "#4a7a5a", connect: "#e8a050", premium: "#7a2a0a",
    inspiration: ["Terracotta roof tiles", "Ancient olive grove green", "Limestone white walls", "Cobalt Mediterranean sea"],
    region: "EU",
  },
  {
    id: "tropical-monsoon",
    name: "Tropical Monsoon",
    tagline: "Temple Gold · Jungle Green · Monsoon Sky",
    story: "Southeast Asia, India, and the tropical Pacific — the burnished gold of ancient temples, dense jungle green, and the dramatic grey-violet of of a monsoon sky.",
    c1: "#c8920a", c2: "#3a7a4a", c3: "#e8c050", c4: "#7a5a00", c5: "#c8b860", c6: "#4a6a5a", c7: "#3a8a4a",
    primary: "#c8920a", secondary: "#3a7a4a", accent: "#e8c050", deep: "#7a5a00", warm: "#c8b860", cool: "#4a6a5a", success: "#3a8a4a",
    learn: "#c8920a", build: "#3a7a4a", connect: "#e8c050", premium: "#7a5a00",
    inspiration: ["Tropical jungle deep green", "Temple gold burnished", "Monsoon sky grey-violet", "Spice market warmth"],
    region: "AS",
  },
  {
    id: "savanna",
    name: "Savanna",
    tagline: "Acacia Gold · Laterite Red · Big Sky",
    story: "East and tropical Africa — the golden light of the savanna at dusk, the deep red of laterite soil, and the vast open sky above the acacia canopy.",
    c1: "#c8920a", c2: "#b85a2a", c3: "#e8c050", c4: "#7a4a00", c5: "#c8a860", c6: "#4a6a5a", c7: "#4a8a4a",
    primary: "#c8920a", secondary: "#b85a2a", accent: "#e8c050", deep: "#7a4a00", warm: "#c8a860", cool: "#4a6a5a", success: "#4a8a4a",
    learn: "#c8920a", build: "#b85a2a", connect: "#e8c050", premium: "#7a4a00",
    inspiration: ["Acacia gold savanna light", "Laterite red soil", "Big sky East Africa", "Baobab silhouette"],
    region: "AF",
  },
  {
    id: "andes-amazon",
    name: "Andes & Amazon",
    tagline: "Andean Earth · Jungle Green · Condor Sky",
    story: "Latin America from the Amazon basin to the Andean peaks — the warm terracotta of Andean earth, dense jungle green, and the electric blue of a high-altitude condor sky.",
    c1: "#b85a2a", c2: "#2a7a5a", c3: "#e8a050", c4: "#6a2a00", c5: "#c8a060", c6: "#3a6a5a", c7: "#3a8a4a",
    primary: "#b85a2a", secondary: "#2a7a5a", accent: "#e8a050", deep: "#6a2a00", warm: "#c8a060", cool: "#3a6a5a", success: "#3a8a4a",
    learn: "#b85a2a", build: "#2a7a5a", connect: "#e8a050", premium: "#6a2a00",
    inspiration: ["Amazon jungle deep green", "Andean terracotta earth", "Condor sky electric blue", "Inca stone warm ochre"],
    region: "SA",
  },
  {
    id: "indian-subcontinent",
    name: "Indian Subcontinent",
    tagline: "Rajasthan Ochre · Kerala Green · Himalayan Slate",
    story: "The Indian subcontinent in full — the warm ochre of Rajasthan desert forts, the lush green of Kerala backwaters, and the cool slate of the Himalayan foothills.",
    c1: "#c87a1a", c2: "#3a7a4a", c3: "#e8a050", c4: "#7a4a00", c5: "#c8a060", c6: "#4a6a5a", c7: "#3a8a4a",
    primary: "#c87a1a", secondary: "#3a7a4a", accent: "#e8a050", deep: "#7a4a00", warm: "#c8a060", cool: "#4a6a5a", success: "#3a8a4a",
    learn: "#c87a1a", build: "#3a7a4a", connect: "#e8a050", premium: "#7a4a00",
    inspiration: ["Rajasthan ochre desert fort", "Kerala backwater green", "Himalayan slate grey", "Saffron and turmeric warmth"],
    region: "IN",
  },
  {
    id: "east-asian",
    name: "East Asian Minimal",
    tagline: "Bamboo · Mountain Mist · Ink",
    story: "Japan, South Korea, Taiwan, and China — the refined minimalism of bamboo green, the soft grey of mountain mist, and the deep ink black of East Asian calligraphy.",
    c1: "#1a4a2a", c2: "#4a6a5a", c3: "#6a7a6a", c4: "#1a2a1a", c5: "#7a8a7a", c6: "#3a5a4a", c7: "#3a7a4a",
    primary: "#1a4a2a", secondary: "#4a6a5a", accent: "#6a7a6a", deep: "#1a2a1a", warm: "#7a8a7a", cool: "#3a5a4a", success: "#3a7a4a",
    learn: "#1a4a2a", build: "#4a6a5a", connect: "#6a7a6a", premium: "#1a2a1a",
    inspiration: ["Bamboo grove deep green", "Mountain mist soft grey", "Ink calligraphy black", "Cherry blossom pale pink"],
    region: "EA",
  },
  {
    id: "desert-oasis",
    name: "Desert & Oasis",
    tagline: "Sand Dune Gold · Oasis Teal · Geometric Gold",
    story: "The Middle East and North Africa — the warm gold of sand dunes, the vivid teal of an oasis, and the rich geometric patterns of Islamic architecture.",
    c1: "#c8920a", c2: "#2a7a6a", c3: "#e8c050", c4: "#7a5a00", c5: "#c8b860", c6: "#4a8a6a", c7: "#4a8a5a",
    primary: "#c8920a", secondary: "#2a7a6a", accent: "#e8c050", deep: "#7a5a00", warm: "#c8b860", cool: "#4a8a6a", success: "#4a8a5a",
    learn: "#c8920a", build: "#2a7a6a", connect: "#e8c050", premium: "#7a5a00",
    inspiration: ["Sand dune warm gold", "Oasis teal water", "Geometric tile pattern", "Desert sunset amber"],
    region: "ME",
  },
  {
    id: "california-sw",
    name: "California & Southwest",
    tagline: "Golden Hills · Pacific Blue · Joshua Tree",
    story: "California's golden hills in summer, the deep Pacific coast, and the otherworldly Joshua tree desert. Sun-drenched, warm, and full of solar potential — the state that invented the outdoor lifestyle.",
    c1: "#c8820a", c2: "#1a6a8a", c3: "#e8c050", c4: "#7a4a00", c5: "#c8a860", c6: "#3a6a5a", c7: "#4a8a4a",
    primary: "#c8820a", secondary: "#1a6a8a", accent: "#e8c050", deep: "#7a4a00", warm: "#c8a860", cool: "#3a6a5a", success: "#4a8a4a",
    learn: "#c8820a", build: "#1a6a8a", connect: "#e8c050", premium: "#7a4a00",
    inspiration: ["California golden hills", "Pacific coast deep blue", "Joshua tree desert", "Yosemite granite"],
    region: "US",
  },
  {
    id: "british-columbia",
    name: "British Columbia",
    tagline: "Pacific Rainforest · Cedar · Mountain Snow",
    story: "Canada's most dramatic province — ancient cedar rainforests, the deep blue of the Pacific, and snow-capped Coast Mountains. Lush, wild, and unmistakably west coast.",
    c1: "#1a5a3a", c2: "#2a6a8a", c3: "#5a8a5a", c4: "#0a3a2a", c5: "#7a8a7a", c6: "#3a6a5a", c7: "#3a8a4a",
    primary: "#1a5a3a", secondary: "#2a6a8a", accent: "#5a8a5a", deep: "#0a3a2a", warm: "#7a8a7a", cool: "#3a6a5a", success: "#3a8a4a",
    learn: "#1a5a3a", build: "#2a6a8a", connect: "#5a8a5a", premium: "#0a3a2a",
    inspiration: ["Ancient cedar rainforest", "Pacific coast deep blue", "Coast Mountains snow", "Haida Gwaii wilderness"],
    region: "CA",
  },
  {
    id: "alberta",
    name: "Alberta",
    tagline: "Prairie Gold · Rocky Mountain · Big Sky",
    story: "Alberta's vast golden prairies meeting the dramatic Rocky Mountains, under the biggest sky in Canada. Oil country, rodeo culture, and some of the world's most spectacular mountain scenery.",
    c1: "#c8a03a", c2: "#1a4a2a", c3: "#4a7a9a", c4: "#6a5a00", c5: "#b8a860", c6: "#3a6a5a", c7: "#3a8a4a",
    primary: "#c8a03a", secondary: "#1a4a2a", accent: "#4a7a9a", deep: "#6a5a00", warm: "#b8a860", cool: "#3a6a5a", success: "#3a8a4a",
    learn: "#c8a03a", build: "#1a4a2a", connect: "#4a7a9a", premium: "#6a5a00",
    inspiration: ["Prairie wheat gold", "Rocky Mountain peaks", "Banff turquoise lakes", "Big sky Alberta"],
    region: "CA",
  },
  {
    id: "ontario-quebec",
    name: "Ontario & Quebec",
    tagline: "Autumn Maple · Laurentian Forest · Great Lakes",
    story: "The heart of Canada — brilliant autumn maple forests, the vast Great Lakes, and the French-English cultural mosaic. Four distinct seasons, each spectacular.",
    c1: "#b85a2a", c2: "#1a5a3a", c3: "#4a7a9a", c4: "#5a2a00", c5: "#8a7a6a", c6: "#3a5a6a", c7: "#3a8a4a",
    primary: "#b85a2a", secondary: "#1a5a3a", accent: "#4a7a9a", deep: "#5a2a00", warm: "#8a7a6a", cool: "#3a5a6a", success: "#3a8a4a",
    learn: "#b85a2a", build: "#1a5a3a", connect: "#4a7a9a", premium: "#5a2a00",
    inspiration: ["Autumn maple red-orange", "Laurentian forest", "Great Lakes blue", "Quebec City stone"],
    region: "CA",
  },
  {
    id: "maritime-canada",
    name: "Maritime Canada",
    tagline: "Atlantic Coast · Lobster Red · Acadian Gold",
    story: "Nova Scotia, New Brunswick, and PEI — rugged Atlantic coastline, red sand beaches, lobster boats, and the warmth of Acadian culture. Canada's most charming corner.",
    c1: "#2a6a7a", c2: "#c86a2a", c3: "#4a8a9a", c4: "#0a3a4a", c5: "#7a8a8a", c6: "#3a6a5a", c7: "#3a8a4a",
    primary: "#2a6a7a", secondary: "#c86a2a", accent: "#4a8a9a", deep: "#0a3a4a", warm: "#7a8a8a", cool: "#3a6a5a", success: "#3a8a4a",
    learn: "#2a6a7a", build: "#c86a2a", connect: "#4a8a9a", premium: "#0a3a4a",
    inspiration: ["Atlantic coast teal", "Lobster red-orange", "PEI red sand", "Cabot Trail autumn"],
    region: "CA",
  },
  {
    id: "canadian-arctic",
    name: "Canadian Arctic",
    tagline: "Aurora Borealis · Tundra · Midnight Sun",
    story: "Yukon, Northwest Territories, and Nunavut — the aurora borealis dancing over tundra, polar bears on sea ice, and the midnight sun. The last true wilderness on Earth.",
    c1: "#1a3a4a", c2: "#3a8a7a", c3: "#6aaaca", c4: "#001a2a", c5: "#7a8a9a", c6: "#4a6a5a", c7: "#3a8a5a",
    primary: "#1a3a4a", secondary: "#3a8a7a", accent: "#6aaaca", deep: "#001a2a", warm: "#7a8a9a", cool: "#4a6a5a", success: "#3a8a5a",
    learn: "#1a3a4a", build: "#3a8a7a", connect: "#6aaaca", premium: "#001a2a",
    inspiration: ["Aurora borealis green", "Arctic tundra blue", "Midnight sun gold", "Polar wilderness"],
    region: "CA",
  },
  {
    id: "rocky-mountain",
    name: "Rocky Mountain",
    tagline: "Alpine Aspen · Big Sky · Granite Peak",
    story: "The Rocky Mountain West — aspen gold in autumn, the vast blue of a Montana big sky, and the cool grey of granite peaks.",
    c1: "#1a4a2a", c2: "#c8a03a", c3: "#5a7a4a", c4: "#6a5a00", c5: "#b8a860", c6: "#3a6a5a", c7: "#3a8a4a",
    primary: "#1a4a2a", secondary: "#c8a03a", accent: "#5a7a4a", deep: "#6a5a00", warm: "#b8a860", cool: "#3a6a5a", success: "#3a8a4a",
    learn: "#1a4a2a", build: "#c8a03a", connect: "#5a7a4a", premium: "#6a5a00",
    inspiration: ["Aspen gold autumn", "Big sky Montana blue", "Granite peak grey", "Alpine meadow green"],
    region: "US",
  },
  {
    id: "patagonia",
    name: "Patagonia",
    tagline: "Glacier Blue · Wind Steppe · Condor Grey",
    story: "The southern tip of the world — the electric blue of Patagonian glaciers, the wind-swept ochre of the steppe, and the cool grey of a condor sky.",
    c1: "#1a3a4a", c2: "#2a6a8a", c3: "#4a8aaa", c4: "#001a2a", c5: "#7a8a9a", c6: "#3a5a6a", c7: "#3a8a5a",
    primary: "#1a3a4a", secondary: "#2a6a8a", accent: "#4a8aaa", deep: "#001a2a", warm: "#7a8a9a", cool: "#3a5a6a", success: "#3a8a5a",
    learn: "#1a3a4a", build: "#2a6a8a", connect: "#4a8aaa", premium: "#001a2a",
    inspiration: ["Patagonian glacier electric blue", "Wind-swept steppe ochre", "Condor sky cool grey", "Torres del Paine dramatic peaks"],
    region: "PA",
  },
];

export const DEFAULT_PALETTE_ID = "earthy";

/** Convert hex + alpha to rgba string */
export function hexAlpha(color: string, alpha: number): string {
  const r = parseInt(color.slice(1, 3), 16);
  const g = parseInt(color.slice(3, 5), 16);
  const b = parseInt(color.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ── Seasonal colour shift helpers ───────────────────────────────────────────

/** Parse hex to RGB object */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  return {
    r: parseInt(hex.slice(1, 3), 16),
    g: parseInt(hex.slice(3, 5), 16),
    b: parseInt(hex.slice(5, 7), 16),
  };
}

/** RGB to hex */
function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, "0")}${clamp(g).toString(16).padStart(2, "0")}${clamp(b).toString(16).padStart(2, "0")}`;
}

/** Shift a colour's temperature: positive = warmer, negative = cooler */
function shiftTemperature(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex);
  // Warmth = more red, less blue. Cool = more blue, less red.
  return rgbToHex(
    r + amount * 1.2,
    g + amount * 0.3,
    b - amount * 1.0,
  );
}

/** Shift saturation: positive = more vivid, negative = more muted */
function shiftSaturation(hex: string, amount: number): string {
  const { r, g, b } = hexToRgb(hex);
  const avg = (r + g + b) / 3;
  return rgbToHex(
    avg + (r - avg) * (1 + amount),
    avg + (g - avg) * (1 + amount),
    avg + (b - avg) * (1 + amount),
  );
}

/** Subtle seasonal tint adjustments — core identity (c1-c4) stays stable,
 *  c5 (warm surface) and c6 (cool complement) shift with the seasons.
 *  Surface tints and borders also adjust. Barely perceptible but felt. */
function getSeasonalShift(season: SeasonKey): {
  warmTemp: number;
  warmSat: number;
  coolTemp: number;
  coolSat: number;
  surfaceAlphaMod: number;
} {
  switch (season) {
    case "summer":
      return { warmTemp: 8, warmSat: 0.08, coolTemp: 4, coolSat: 0.05, surfaceAlphaMod: 0.02 };
    case "autumn":
      return { warmTemp: 12, warmSat: 0.04, coolTemp: -2, coolSat: -0.03, surfaceAlphaMod: 0.01 };
    case "winter":
      return { warmTemp: -6, warmSat: -0.06, coolTemp: -8, coolSat: -0.04, surfaceAlphaMod: -0.02 };
    case "spring":
      return { warmTemp: 4, warmSat: 0.06, coolTemp: 6, coolSat: 0.08, surfaceAlphaMod: 0.01 };
  }
}

/** Apply a subtle seasonal tint to the already-applied palette.
 *  Call this after applyPalette() with the user's setup latitude.
 *  If no lat provided, uses northern hemisphere default. */

// ── Seasonal period color palettes ─────────────────────────────────────────
// These shift the day-period tokens (morning/afternoon/evening/night) based on
// the actual season of the selected region, so the UI feels regionally authentic.

interface PeriodColors {
  morning: string;
  afternoon: string;
  evening: string;
  night: string;
}

const PERIOD_COLORS_BY_SEASON: Record<SeasonKey, PeriodColors> = {
  // Summer: warm amber mornings, bright golden afternoons, rich evenings
  summer: {
    morning:   "#e8a020",
    afternoon: "#c8860a",
    evening:   "#8a6a2a",
    night:     "#4a5a6e",
  },
  // Autumn: deeper amber-ochre, muted afternoons, early dark evenings
  autumn: {
    morning:   "#d4901a",
    afternoon: "#a0672a",
    evening:   "#6a4a2a",
    night:     "#3a4a5e",
  },
  // Winter: cool blue-grey mornings, muted pale afternoons, long dark nights
  winter: {
    morning:   "#8a9aaa",
    afternoon: "#6a7a8a",
    evening:   "#4a5a6a",
    night:     "#2a3a5a",
  },
  // Spring (Scotland/Northern Hemisphere): fresh crisp green-gold, clear meadow afternoons
  spring: {
    morning:   "#8aaa6a",
    afternoon: "#6a9a5a",
    evening:   "#4a7a5a",
    night:     "#3a5a6a",
  },
};

export function applySeasonalTint(lat?: number | null): void {
  const season = getCurrentSeason(lat ?? 35); // default to northern temperate
  const shift = getSeasonalShift(season);
  const root = document.documentElement;

  // Read the currently applied c5 and c6
  const c5 = getComputedStyle(root).getPropertyValue("--color-warm").trim() || "#b8a880";
  const c6 = getComputedStyle(root).getPropertyValue("--color-cool").trim() || "#5a7a5a";

  // Apply subtle shifts
  const seasonalWarm = shiftSaturation(shiftTemperature(c5, shift.warmTemp), shift.warmSat);
  const seasonalCool = shiftSaturation(shiftTemperature(c6, shift.coolTemp), shift.coolSat);

  root.style.setProperty("--color-warm-seasonal", seasonalWarm);
  root.style.setProperty("--color-cool-seasonal", seasonalCool);

  // Surface tints shift alpha slightly
  const baseSubtleAlpha = 0.04 + shift.surfaceAlphaMod;
  const baseMutedAlpha = 0.08 + shift.surfaceAlphaMod;
  root.style.setProperty("--color-surface-subtle-seasonal", hexAlpha(seasonalWarm, Math.max(0.02, baseSubtleAlpha)));
  root.style.setProperty("--color-surface-muted-seasonal", hexAlpha(seasonalWarm, Math.max(0.04, baseMutedAlpha)));

  // ── Season period colors — shift day-period tokens based on actual season ──
  const periodColors = PERIOD_COLORS_BY_SEASON[season];
  root.style.setProperty("--color-period-morning",   periodColors.morning);
  root.style.setProperty("--color-period-afternoon", periodColors.afternoon);
  root.style.setProperty("--color-period-evening",   periodColors.evening);
  root.style.setProperty("--color-period-night",     periodColors.night);

  // Expose season name and key for components that want to use them
  root.style.setProperty("--season-name", `"${season}"`);
  root.style.setProperty("--season-key", season);
}

/** Directly apply period colors for a known season (region-aware override).
 *  Call this after the user selects a region/season in the wizard.
 *  This bypasses date-based hemisphere detection. */
export function applyPeriodColorsForSeason(season: SeasonKey): void {
  const root = document.documentElement;
  const periodColors = PERIOD_COLORS_BY_SEASON[season];
  root.style.setProperty("--color-period-morning",   periodColors.morning);
  root.style.setProperty("--color-period-afternoon", periodColors.afternoon);
  root.style.setProperty("--color-period-evening",   periodColors.evening);
  root.style.setProperty("--color-period-night",     periodColors.night);
  root.style.setProperty("--season-key", season);
}

/** Push a hex color toward muted brick red */
function deriveDanger(base: string): string {
  const { r, g, b } = hexToRgb(base);
  return rgbToHex(
    Math.min(255, r * 1.15 + 20),
    Math.max(0, g * 0.50),
    Math.max(0, b * 0.40),
  );
}

/** Push a hex color toward warm amber */
function deriveWarning(base: string): string {
  const { r, g, b } = hexToRgb(base);
  return rgbToHex(
    Math.min(255, r * 1.05 + 15),
    Math.min(255, g * 0.90 + 10),
    Math.max(0, b * 0.35),
  );
}

/** Inject palette as CSS custom properties on :root */
export function applyPalette(palette: SitePalette, lat?: number | null): void {
  const root = document.documentElement;

  // ── New semantic tokens (7-color system) ────────────────────────────────
  root.style.setProperty("--color-primary",   palette.c1);
  root.style.setProperty("--color-secondary", palette.c2);
  root.style.setProperty("--color-accent",    palette.c3);
  root.style.setProperty("--color-deep",      palette.c4);
  root.style.setProperty("--color-warm",      palette.c5);
  root.style.setProperty("--color-cool",      palette.c6);
  root.style.setProperty("--color-success",   palette.c7 ?? palette.c6);
  // Danger and warning are derived from the palette so they feel theme-appropriate
  // instead of the universal bright stock colours. Per-palette overrides still work.
  const dangerColor = palette.danger ?? deriveDanger(palette.c2);
  const warningColor = palette.warning ?? deriveWarning(palette.c1);
  const infoColor = palette.c6;
  root.style.setProperty("--color-danger",  dangerColor);
  root.style.setProperty("--color-warning", warningColor);
  // Info is a neutral cool tone — maps to c6 but can be overridden
  root.style.setProperty("--color-info",    infoColor);

  // ── Season palette tokens — explicitly curated per region ─────────────────
  // Uses getSeasonColors() which returns region-authentic colors for each
  // palette. Summer = warmest, Autumn = harvest, Winter = coolest, Spring = fresh.
  const sc = getSeasonColors(palette.id);
  root.style.setProperty("--color-season-summer", sc.summer);
  root.style.setProperty("--color-season-autumn", sc.autumn);
  root.style.setProperty("--color-season-winter", sc.winter);
  root.style.setProperty("--color-season-spring", sc.spring);

  // ── Legacy aliases (backward compatibility) ──────────────────────────────
  root.style.setProperty("--color-learn",   palette.c1);
  root.style.setProperty("--color-build",   palette.c2);
  root.style.setProperty("--color-connect", palette.c3);
  root.style.setProperty("--color-premium", palette.c4);

  // ── Alpha variants for all 7 semantic tokens ─────────────────────────────
  const tokens = [
    { key: "primary",   color: palette.c1 },
    { key: "secondary", color: palette.c2 },
    { key: "accent",    color: palette.c3 },
    { key: "deep",      color: palette.c4 },
    { key: "warm",      color: palette.c5 },
    { key: "cool",      color: palette.c6 },
    { key: "success",   color: palette.c7 ?? palette.c6 },
  ];
  tokens.forEach(({ key, color }) => {
    root.style.setProperty(`--color-${key}-10`, hexAlpha(color, 0.10));
    root.style.setProperty(`--color-${key}-20`, hexAlpha(color, 0.20));
    root.style.setProperty(`--color-${key}-30`, hexAlpha(color, 0.30));
    root.style.setProperty(`--color-${key}-50`, hexAlpha(color, 0.50));
  });

  // ── Season alpha variants ──────────────────────────────────────────────
  ([
    { key: "season-summer", color: sc.summer },
    { key: "season-autumn", color: sc.autumn },
    { key: "season-winter", color: sc.winter },
    { key: "season-spring", color: sc.spring },
  ] as const).forEach(({ key, color }) => {
    root.style.setProperty(`--color-${key}-10`, hexAlpha(color, 0.10));
    root.style.setProperty(`--color-${key}-20`, hexAlpha(color, 0.20));
    root.style.setProperty(`--color-${key}-30`, hexAlpha(color, 0.30));
  });

  // ── Danger, Warning & Info alpha variants ──────────────────────────────
  ([
    { key: "danger", color: dangerColor },
    { key: "warning", color: warningColor },
    { key: "info", color: infoColor },
  ] as const).forEach(({ key, color }) => {
    root.style.setProperty(`--color-${key}-10`, hexAlpha(color, 0.10));
    root.style.setProperty(`--color-${key}-20`, hexAlpha(color, 0.20));
    root.style.setProperty(`--color-${key}-30`, hexAlpha(color, 0.30));
    root.style.setProperty(`--color-${key}-50`, hexAlpha(color, 0.50));
  });

  // ── Light tint variants for state colours ───────────────────────────────
  root.style.setProperty("--color-success-light", hexAlpha(palette.c7 ?? palette.c6, 0.08));
  root.style.setProperty("--color-warning-light", hexAlpha(warningColor, 0.08));
  root.style.setProperty("--color-danger-light", hexAlpha(dangerColor, 0.08));
  root.style.setProperty("--color-info-light", hexAlpha(infoColor, 0.08));

  // ── RGB variants for tailwind/opacity utilities ────────────────────────
  const dangerRgb = hexToRgb(dangerColor);
  const warningRgb = hexToRgb(warningColor);
  root.style.setProperty("--color-danger-rgb", `${dangerRgb.r}, ${dangerRgb.g}, ${dangerRgb.b}`);
  root.style.setProperty("--color-warning-rgb", `${warningRgb.r}, ${warningRgb.g}, ${warningRgb.b}`);

  // ── Legacy alpha variants (backward compatibility) ─────────────────────
  root.style.setProperty("--color-learn-10",   hexAlpha(palette.c1, 0.10));
  root.style.setProperty("--color-learn-20",   hexAlpha(palette.c1, 0.20));
  root.style.setProperty("--color-build-10",  hexAlpha(palette.c2, 0.10));
  root.style.setProperty("--color-build-20",  hexAlpha(palette.c2, 0.20));
  root.style.setProperty("--color-connect-10", hexAlpha(palette.c3, 0.10));
  root.style.setProperty("--color-connect-20", hexAlpha(palette.c3, 0.20));
  root.style.setProperty("--color-premium-10", hexAlpha(palette.c4, 0.10));
  root.style.setProperty("--color-premium-20", hexAlpha(palette.c4, 0.20));

  // ── Theme-aware surfaces (shift subtly with theme) ───────────────────────
  root.style.setProperty("--color-surface",  "#ffffff");
  root.style.setProperty("--color-surface-subtle", hexAlpha(palette.c5, 0.04));
  root.style.setProperty("--color-surface-muted",  hexAlpha(palette.c5, 0.08));
  root.style.setProperty("--color-surface-border", hexAlpha(palette.c1, 0.12));

  // ── Theme-aware text (subtle shift) ────────────────────────────────────
  root.style.setProperty("--color-ink",        "#1c2b1e");
  root.style.setProperty("--color-ink-muted",  "#6b7c6e");
  root.style.setProperty("--color-ink-faint",  "#9aab9d");

  // ── Seasonal tint (subtle, moment-based) ────────────────────────────────
  applySeasonalTint(lat);
}

/**
 * Resolve a palette by ID — checks base PALETTES first, then all variant palettes.
 * This allows variant IDs like "western-australia-default" to be stored and retrieved.
 */
export function resolvePaletteById(paletteId: string): SitePalette | null {
  // 1. Check base palettes
  const base = PALETTES.find((p) => p.id === paletteId);
  if (base) return base;
  // 2. Lazy-import variant palettes to avoid circular deps — scan all variants
  try {
    // Dynamic require-style access via a registry populated at runtime
    const reg = (window as unknown as { __paletteVariantRegistry?: Record<string, SitePalette> }).__paletteVariantRegistry;
    if (reg && reg[paletteId]) return reg[paletteId];
  } catch { /* ignore */ }
  return null;
}

/**
 * Register variant palettes so resolvePaletteById can find them.
 * Call this once from App.tsx after importing THEME_PALETTE_VARIANTS.
 */
export function registerVariantPalettes(variants: Record<string, { palette: SitePalette }[]>): void {
  const reg: Record<string, SitePalette> = {};
  Object.values(variants).forEach((variantList) => {
    variantList.forEach((v) => { reg[v.palette.id] = v.palette; });
  });
  (window as unknown as { __paletteVariantRegistry?: Record<string, SitePalette> }).__paletteVariantRegistry = reg;
}

/** Save palette id to localStorage and apply CSS vars */
export function savePalette(paletteId: string, lat?: number | null): void {
  localStorage.setItem(PALETTE_STORAGE_KEY, paletteId);
  const palette = resolvePaletteById(paletteId) ?? PALETTES[0];
  applyPalette(palette, lat);
}

/** Load saved palette id from localStorage (falls back to default) */
export function loadSavedPaletteId(): string {
  return localStorage.getItem(PALETTE_STORAGE_KEY) ?? DEFAULT_PALETTE_ID;
}

/** Get the currently active palette object */
export function getActivePalette(): SitePalette {
  const id = loadSavedPaletteId();
  return resolvePaletteById(id) ?? PALETTES[0];
}

/** Call this once on app startup to restore the saved palette */
/** Read the user's setup latitude from localStorage cache */
export function getSetupLatitude(): number | null {
  const raw = localStorage.getItem("offgrid_active_setup");
  const setup = safeParseJson(raw, null) as { lat?: number | null } | null;
  return setup?.lat ?? null;
}

/** Call this once on app startup to restore the saved palette */
export function initPalette(lat?: number | null): void {
  const palette = getActivePalette();
  applyPalette(palette, lat ?? getSetupLatitude());
}

// ── Palette transition helper ──────────────────────────────────────────────
/** Apply a palette with a full-screen gradient wiper transition.
 *  Creates a temporary overlay that fades in, applies the palette, then fades out.
 *  Used for location-change and theme-switch moments across the platform. */
export function applyPaletteWithTransition(paletteId: string, lat?: number | null): void {
  const palette = resolvePaletteById(paletteId) ?? PALETTES[0];
  const wiper = document.createElement("div");
  wiper.style.cssText = [
    "position: fixed", "inset: 0", "z-index: 9999", "pointer-events: none",
    `background: linear-gradient(90deg, ${palette.c1} 0%, ${palette.c2} 40%, ${palette.c3} 70%, ${palette.c5} 100%)`,
    "opacity: 0", "transition: opacity 0.35s ease",
  ].join("; ");
  document.body.appendChild(wiper);
  requestAnimationFrame(() => {
    wiper.style.opacity = "0.8";
    setTimeout(() => {
      savePalette(paletteId, lat);
      applyPalette(palette, lat);
      window.dispatchEvent(
        new StorageEvent("storage", {
          key: PALETTE_STORAGE_KEY,
          newValue: paletteId,
          storageArea: localStorage,
        }),
      );
      wiper.style.transition = "opacity 0.55s ease";
      wiper.style.opacity = "0";
      setTimeout(() => {
        if (document.body.contains(wiper)) document.body.removeChild(wiper);
      }, 650);
    }, 400);
  });
}