// ── Per-theme palette variants ────────────────────────────────────────────────
// Each theme has 6 curated palette options that work with its visual identity.
// Variant order is consistent across ALL regions:
//   1. Default    — the signature look (region's most iconic colour dominant)
//   2. Water      — ocean/river/lake dominant
//   3. Earth      — soil/rock/mineral dominant
//   4. Vegetation — green/plant dominant
//   5. Dusk/Warm  — sunset/warm amber/fire tones dominant
//   6. Night/Dark — deep/moody/dark version
//
// Colour slot roles (consistent across all variants):
//   learn   = primary   (slot 1) — anchors the Learn pillar
//   build   = secondary (slot 2) — the region's signature accent
//   connect = accent    (slot 3) — complementary contrast colour
//   premium = deep      (slot 4) — darkest/richest tone
//
// NOTE: The shared G constant has been removed. Every region now has its own
// signature learn colour that reflects its landscape identity.

import { type SitePalette } from "@/lib/palette";

export interface ThemePaletteVariant {
  id: string;
  name: string;
  swatch: [string, string, string, string, string, string, string?]; // [c1, c2, c3, c4, c5, c6, c7?]
  palette: SitePalette;
}

// ─────────────────────────────────────────────────────────────────────────────
// AUSTRALIA
// ─────────────────────────────────────────────────────────────────────────────

// ── Pure Outback (NT · Outback) ───────────────────────────────────────────────
// Signature learn: red earth iron oxide — the defining colour of the outback
const OUTBACK_LEARN = "#b84020";

const OUTBACK_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "outback-default",
    name: "Spinifex Gold",
    swatch: [OUTBACK_LEARN, "#c07830", "#e8c060", "#8b5e3c", "#d4a070", "#5a8a3a"],
    palette: { id: "outback-default", name: "Spinifex Gold", tagline: "Red Earth · Spinifex · Ironbark", story: "", c1: OUTBACK_LEARN, c2: "#c07830", c3: "#e8c060", c4: "#8b5e3c", c5: "#d4a070", c6: "#5a8a3a", c7: "#6a9a4a", primary: OUTBACK_LEARN, secondary: "#c07830", accent: "#e8c060", deep: "#8b5e3c", warm: "#d4a070", cool: "#5a8a3a", success: "#6a9a4a", c7: "#6a9a4a", success: "#6a9a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: OUTBACK_LEARN, build: "#c07830", connect: "#e8c060", premium: "#8b5e3c", inspiration: [] },
  },
  {
    id: "outback-water",
    name: "Billabong Blue",
    swatch: [OUTBACK_LEARN, "#2a6a7a", "#c07830", "#0a3a4a", "#b8c8a0", "#3a6a5a"],
    palette: { id: "outback-water", name: "Billabong Blue", tagline: "Billabong · Outback Sky · Ironbark", story: "", c1: OUTBACK_LEARN, c2: "#2a6a7a", c3: "#c07830", c4: "#0a3a4a", c5: "#b8c8a0", c6: "#3a6a5a", primary: OUTBACK_LEARN, secondary: "#2a6a7a", accent: "#c07830", deep: "#0a3a4a", warm: "#b8c8a0", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: OUTBACK_LEARN, build: "#2a6a7a", connect: "#c07830", premium: "#0a3a4a", inspiration: [] },
  },
  {
    id: "outback-earth",
    name: "Red Earth",
    swatch: [OUTBACK_LEARN, "#c07830", "#e8c060", "#7a2a10", "#c8a070", "#5a7a3a"],
    palette: { id: "outback-earth", name: "Red Earth", tagline: "Red Iron · Ochre · Dust", story: "", c1: OUTBACK_LEARN, c2: "#c07830", c3: "#e8c060", c4: "#7a2a10", c5: "#c8a070", c6: "#5a7a3a", primary: OUTBACK_LEARN, secondary: "#c07830", accent: "#e8c060", deep: "#7a2a10", warm: "#c8a070", cool: "#5a7a3a", c7: "#4a8a4a", success: "#4a8a4a", learn: OUTBACK_LEARN, build: "#c07830", connect: "#e8c060", premium: "#7a2a10", inspiration: [] },
  },
  {
    id: "outback-vegetation",
    name: "Mulga Green",
    swatch: ["#1a5a2a", "#5a8a3a", "#c07830", "#2a3a1a", "#8a9a6a", "#3a6a5a"],
    palette: { id: "outback-vegetation", name: "Mulga Green", tagline: "Mulga · Spinifex · Ochre", story: "", c1: "#1a5a2a", c2: "#5a8a3a", c3: "#c07830", c4: "#2a3a1a", c5: "#8a9a6a", c6: "#3a6a5a", primary: "#1a5a2a", secondary: "#5a8a3a", accent: "#c07830", deep: "#2a3a1a", warm: "#8a9a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a2a", build: "#5a8a3a", connect: "#c07830", premium: "#2a3a1a", inspiration: [] },
  },
  {
    id: "outback-dusk",
    name: "Outback Dusk",
    swatch: [OUTBACK_LEARN, "#c8601a", "#e8a030", "#8a3a0a", "#c8a060", "#5a6a3a"],
    palette: { id: "outback-dusk", name: "Outback Dusk", tagline: "Sunset Fire · Amber · Ember", story: "", c1: OUTBACK_LEARN, c2: "#c8601a", c3: "#e8a030", c4: "#8a3a0a", c5: "#c8a060", c6: "#5a6a3a", primary: OUTBACK_LEARN, secondary: "#c8601a", accent: "#e8a030", deep: "#8a3a0a", warm: "#c8a060", cool: "#5a6a3a", c7: "#4a8a4a", success: "#4a8a4a", learn: OUTBACK_LEARN, build: "#c8601a", connect: "#e8a030", premium: "#8a3a0a", inspiration: [] },
  },
  {
    id: "outback-night",
    name: "Outback Night",
    swatch: ["#0a2a1a", "#c07830", "#5a3a1a", "#1a0a00", "#6a5a4a", "#3a5a4a"],
    palette: { id: "outback-night", name: "Outback Night", tagline: "Starfield · Ember · Deep Earth", story: "", c1: "#0a2a1a", c2: "#c07830", c3: "#5a3a1a", c4: "#1a0a00", c5: "#6a5a4a", c6: "#3a5a4a", primary: "#0a2a1a", secondary: "#c07830", accent: "#5a3a1a", deep: "#1a0a00", warm: "#6a5a4a", cool: "#3a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a2a1a", build: "#c07830", connect: "#5a3a1a", premium: "#1a0a00", inspiration: [] },
  },
];

// ── Pacific Coast (NSW · ACT) ─────────────────────────────────────────────────
// Signature learn: Pacific teal — the defining colour of the NSW coast
const COASTAL_NSW_LEARN = "#2a7a8a";

const COASTAL_NSW_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "coastal-nsw-default",
    name: "Pacific Teal",
    swatch: [COASTAL_NSW_LEARN, "#c8a86a", "#4a9aaa", "#0a4a5a", "#b8c8a0", "#3a6a5a"],
    palette: { id: "coastal-nsw-default", name: "Pacific Teal", tagline: "Pacific Blue · Sand · Gum", story: "", c1: COASTAL_NSW_LEARN, c2: "#c8a86a", c3: "#4a9aaa", c4: "#0a4a5a", c5: "#b8c8a0", c6: "#3a6a5a", primary: COASTAL_NSW_LEARN, secondary: "#c8a86a", accent: "#4a9aaa", deep: "#0a4a5a", warm: "#b8c8a0", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: COASTAL_NSW_LEARN, build: "#c8a86a", connect: "#4a9aaa", premium: "#0a4a5a", inspiration: [] },
  },
  {
    id: "coastal-nsw-water",
    name: "Deep Pacific",
    swatch: [COASTAL_NSW_LEARN, "#1a5a7a", "#2a9aaa", "#0a2a4a", "#a0b8c0", "#2a5a6a"],
    palette: { id: "coastal-nsw-water", name: "Deep Pacific", tagline: "Deep Ocean · Reef · Horizon", story: "", c1: COASTAL_NSW_LEARN, c2: "#1a5a7a", c3: "#2a9aaa", c4: "#0a2a4a", c5: "#a0b8c0", c6: "#2a5a6a", primary: COASTAL_NSW_LEARN, secondary: "#1a5a7a", accent: "#2a9aaa", deep: "#0a2a4a", warm: "#a0b8c0", cool: "#2a5a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: COASTAL_NSW_LEARN, build: "#1a5a7a", connect: "#2a9aaa", premium: "#0a2a4a", inspiration: [] },
  },
  {
    id: "coastal-nsw-earth",
    name: "Bleached Sand",
    swatch: [COASTAL_NSW_LEARN, "#c8a86a", "#9a7a4a", "#6a5a2a", "#c8b8a0", "#5a7a5a"],
    palette: { id: "coastal-nsw-earth", name: "Bleached Sand", tagline: "Coastal Sand · Dune · Ochre", story: "", c1: COASTAL_NSW_LEARN, c2: "#c8a86a", c3: "#9a7a4a", c4: "#6a5a2a", c5: "#c8b8a0", c6: "#5a7a5a", primary: COASTAL_NSW_LEARN, secondary: "#c8a86a", accent: "#9a7a4a", deep: "#6a5a2a", warm: "#c8b8a0", cool: "#5a7a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: COASTAL_NSW_LEARN, build: "#c8a86a", connect: "#9a7a4a", premium: "#6a5a2a", inspiration: [] },
  },
  {
    id: "coastal-nsw-vegetation",
    name: "Coastal Gum",
    swatch: ["#1a5a3a", "#4a8a5a", "#2a7a8a", "#0a3a2a", "#8a9a7a", "#3a6a5a"],
    palette: { id: "coastal-nsw-vegetation", name: "Coastal Gum", tagline: "Eucalyptus · Banksia · Pacific", story: "", c1: "#1a5a3a", c2: "#4a8a5a", c3: "#2a7a8a", c4: "#0a3a2a", c5: "#8a9a7a", c6: "#3a6a5a", primary: "#1a5a3a", secondary: "#4a8a5a", accent: "#2a7a8a", deep: "#0a3a2a", warm: "#8a9a7a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a3a", build: "#4a8a5a", connect: "#2a7a8a", premium: "#0a3a2a", inspiration: [] },
  },
  {
    id: "coastal-nsw-dusk",
    name: "Byron Sunrise",
    swatch: [COASTAL_NSW_LEARN, "#c87a3a", "#e8a050", "#8a4a1a", "#c8a860", "#5a6a4a"],
    palette: { id: "coastal-nsw-dusk", name: "Byron Sunrise", tagline: "Byron Amber · Sunrise · Warmth", story: "", c1: COASTAL_NSW_LEARN, c2: "#c87a3a", c3: "#e8a050", c4: "#8a4a1a", c5: "#c8a860", c6: "#5a6a4a", primary: COASTAL_NSW_LEARN, secondary: "#c87a3a", accent: "#e8a050", deep: "#8a4a1a", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: COASTAL_NSW_LEARN, build: "#c87a3a", connect: "#e8a050", premium: "#8a4a1a", inspiration: [] },
  },
  {
    id: "coastal-nsw-night",
    name: "Harbour Night",
    swatch: ["#0a2a3a", "#2a7a8a", "#c8a86a", "#001a2a", "#6a7a7a", "#3a5a5a"],
    palette: { id: "coastal-nsw-night", name: "Harbour Night", tagline: "Night Harbour · Deep Teal · Amber", story: "", c1: "#0a2a3a", c2: "#2a7a8a", c3: "#c8a86a", c4: "#001a2a", c5: "#6a7a7a", c6: "#3a5a5a", primary: "#0a2a3a", secondary: "#2a7a8a", accent: "#c8a86a", deep: "#001a2a", warm: "#6a7a7a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a2a3a", build: "#2a7a8a", connect: "#c8a86a", premium: "#001a2a", inspiration: [] },
  },
];

// ── Tropical North (QLD · Far North) ─────────────────────────────────────────
// Signature learn: coral sea teal — warm tropical water
const QLD_LEARN = "#1a8a7a";

const QUEENSLAND_TROPICAL_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "queensland-tropical-default",
    name: "Coral Sea",
    swatch: [QLD_LEARN, "#c8a020", "#0a9aaa", "#0a5a4a", "#c8d4a0", "#2a6a4a"],
    palette: { id: "queensland-tropical-default", name: "Coral Sea", tagline: "Coral Sea · Daintree · Cane Gold", story: "", c1: QLD_LEARN, c2: "#c8a020", c3: "#0a9aaa", c4: "#0a5a4a", c5: "#c8d4a0", c6: "#2a6a4a", primary: QLD_LEARN, secondary: "#c8a020", accent: "#0a9aaa", deep: "#0a5a4a", warm: "#c8d4a0", cool: "#2a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: QLD_LEARN, build: "#c8a020", connect: "#0a9aaa", premium: "#0a5a4a", inspiration: [] },
  },
  {
    id: "queensland-tropical-water",
    name: "Whitsunday",
    swatch: [QLD_LEARN, "#0a9aaa", "#4abaca", "#004a5a", "#a0c8d0", "#2a6a6a"],
    palette: { id: "queensland-tropical-water", name: "Whitsunday", tagline: "Whitsunday Turquoise · Reef · Deep", story: "", c1: QLD_LEARN, c2: "#0a9aaa", c3: "#4abaca", c4: "#004a5a", c5: "#a0c8d0", c6: "#2a6a6a", primary: QLD_LEARN, secondary: "#0a9aaa", accent: "#4abaca", deep: "#004a5a", warm: "#a0c8d0", cool: "#2a6a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: QLD_LEARN, build: "#0a9aaa", connect: "#4abaca", premium: "#004a5a", inspiration: [] },
  },
  {
    id: "queensland-tropical-earth",
    name: "Cane Gold",
    swatch: [QLD_LEARN, "#c8a020", "#9a7a10", "#6a5a00", "#c8b860", "#5a7a4a"],
    palette: { id: "queensland-tropical-earth", name: "Cane Gold", tagline: "Sugarcane · Ochre · Dry Season", story: "", c1: QLD_LEARN, c2: "#c8a020", c3: "#9a7a10", c4: "#6a5a00", c5: "#c8b860", c6: "#5a7a4a", primary: QLD_LEARN, secondary: "#c8a020", accent: "#9a7a10", deep: "#6a5a00", warm: "#c8b860", cool: "#5a7a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: QLD_LEARN, build: "#c8a020", connect: "#9a7a10", premium: "#6a5a00", inspiration: [] },
  },
  {
    id: "queensland-tropical-vegetation",
    name: "Daintree Deep",
    swatch: ["#0a3a1a", "#1a6a3a", "#0a8a7a", "#001a0a", "#6a8a6a", "#2a5a4a"],
    palette: { id: "queensland-tropical-vegetation", name: "Daintree Deep", tagline: "Daintree · Rainforest · Ancient", story: "", c1: "#0a3a1a", c2: "#1a6a3a", c3: "#0a8a7a", c4: "#001a0a", c5: "#6a8a6a", c6: "#2a5a4a", primary: "#0a3a1a", secondary: "#1a6a3a", accent: "#0a8a7a", deep: "#001a0a", warm: "#6a8a6a", cool: "#2a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a3a1a", build: "#1a6a3a", connect: "#0a8a7a", premium: "#001a0a", inspiration: [] },
  },
  {
    id: "queensland-tropical-dusk",
    name: "Tropical Sunset",
    swatch: [QLD_LEARN, "#c86a1a", "#e8901a", "#8a3a00", "#c8a060", "#5a6a4a"],
    palette: { id: "queensland-tropical-dusk", name: "Tropical Sunset", tagline: "Sunset Fire · Amber · Warmth", story: "", c1: QLD_LEARN, c2: "#c86a1a", c3: "#e8901a", c4: "#8a3a00", c5: "#c8a060", c6: "#5a6a4a", primary: QLD_LEARN, secondary: "#c86a1a", accent: "#e8901a", deep: "#8a3a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: QLD_LEARN, build: "#c86a1a", connect: "#e8901a", premium: "#8a3a00", inspiration: [] },
  },
  {
    id: "queensland-tropical-night",
    name: "Reef Night",
    swatch: ["#002a1a", "#1a8a7a", "#c8a020", "#001a0a", "#5a6a5a", "#2a5a4a"],
    palette: { id: "queensland-tropical-night", name: "Reef Night", tagline: "Night Reef · Bioluminescence · Deep", story: "", c1: "#002a1a", c2: "#1a8a7a", c3: "#c8a020", c4: "#001a0a", c5: "#5a6a5a", c6: "#2a5a4a", primary: "#002a1a", secondary: "#1a8a7a", accent: "#c8a020", deep: "#001a0a", warm: "#5a6a5a", cool: "#2a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#002a1a", build: "#1a8a7a", connect: "#c8a020", premium: "#001a0a", inspiration: [] },
  },
];

// ── Red Earth & Indian Ocean (WA) ─────────────────────────────────────────────
// Signature learn: Pilbara iron red — the most iconic WA colour
const WA_LEARN = "#b84a1a";

const WESTERN_AUSTRALIA_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "western-australia-default",
    name: "Pilbara Red",
    swatch: [WA_LEARN, "#e8901a", "#1a6a8a", "#7a2a0a", "#d4a860", "#3a6a5a"],
    palette: { id: "western-australia-default", name: "Pilbara Red", tagline: "Pilbara Iron · Indian Ocean · Kimberley", story: "", c1: WA_LEARN, c2: "#e8901a", c3: "#1a6a8a", c4: "#7a2a0a", c5: "#d4a860", c6: "#3a6a5a", primary: WA_LEARN, secondary: "#e8901a", accent: "#1a6a8a", deep: "#7a2a0a", warm: "#d4a860", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: WA_LEARN, build: "#e8901a", connect: "#1a6a8a", premium: "#7a2a0a", inspiration: [] },
  },
  {
    id: "western-australia-water",
    name: "Indian Ocean",
    swatch: [WA_LEARN, "#0a6a9a", "#2a9aba", "#003a5a", "#a0b8c8", "#2a5a6a"],
    palette: { id: "western-australia-water", name: "Indian Ocean", tagline: "Indian Ocean · Ningaloo · Deep Blue", story: "", c1: WA_LEARN, c2: "#0a6a9a", c3: "#2a9aba", c4: "#003a5a", c5: "#a0b8c8", c6: "#2a5a6a", primary: WA_LEARN, secondary: "#0a6a9a", accent: "#2a9aba", deep: "#003a5a", warm: "#a0b8c8", cool: "#2a5a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: WA_LEARN, build: "#0a6a9a", connect: "#2a9aba", premium: "#003a5a", inspiration: [] },
  },
  {
    id: "western-australia-earth",
    name: "Kimberley Rock",
    swatch: [WA_LEARN, "#9a3a0a", "#c86a1a", "#5a1a00", "#c8a060", "#5a6a4a"],
    palette: { id: "western-australia-earth", name: "Kimberley Rock", tagline: "Kimberley Gorge · Iron Ore · Ancient", story: "", c1: WA_LEARN, c2: "#9a3a0a", c3: "#c86a1a", c4: "#5a1a00", c5: "#c8a060", c6: "#5a6a4a", primary: WA_LEARN, secondary: "#9a3a0a", accent: "#c86a1a", deep: "#5a1a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: WA_LEARN, build: "#9a3a0a", connect: "#c86a1a", premium: "#5a1a00", inspiration: [] },
  },
  {
    id: "western-australia-vegetation",
    name: "Wildflower Season",
    swatch: ["#1a5a2a", "#5a9a3a", "#c8a060", "#0a3a1a", "#8a9a6a", "#3a6a5a"],
    palette: { id: "western-australia-vegetation", name: "Wildflower Season", tagline: "Wildflowers · Everlastings · Ochre", story: "", c1: "#1a5a2a", c2: "#5a9a3a", c3: "#c8a060", c4: "#0a3a1a", c5: "#8a9a6a", c6: "#3a6a5a", primary: "#1a5a2a", secondary: "#5a9a3a", accent: "#c8a060", deep: "#0a3a1a", warm: "#8a9a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a2a", build: "#5a9a3a", connect: "#c8a060", premium: "#0a3a1a", inspiration: [] },
  },
  {
    id: "western-australia-dusk",
    name: "Exmouth Dusk",
    swatch: [WA_LEARN, "#c86a1a", "#e8901a", "#7a3a00", "#c8a060", "#5a6a4a"],
    palette: { id: "western-australia-dusk", name: "Exmouth Dusk", tagline: "Exmouth Sunset · Amber · Fire", story: "", c1: WA_LEARN, c2: "#c86a1a", c3: "#e8901a", c4: "#7a3a00", c5: "#c8a060", c6: "#5a6a4a", primary: WA_LEARN, secondary: "#c86a1a", accent: "#e8901a", deep: "#7a3a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: WA_LEARN, build: "#c86a1a", connect: "#e8901a", premium: "#7a3a00", inspiration: [] },
  },
  {
    id: "western-australia-night",
    name: "Pilbara Night",
    swatch: ["#0a1a2a", "#b84a1a", "#0a6a9a", "#000a1a", "#5a6a7a", "#3a5a5a"],
    palette: { id: "western-australia-night", name: "Pilbara Night", tagline: "Starfield · Iron · Ocean Dark", story: "", c1: "#0a1a2a", c2: "#b84a1a", c3: "#0a6a9a", c4: "#000a1a", c5: "#5a6a7a", c6: "#3a5a5a", primary: "#0a1a2a", secondary: "#b84a1a", accent: "#0a6a9a", deep: "#000a1a", warm: "#5a6a7a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a1a2a", build: "#b84a1a", connect: "#0a6a9a", premium: "#000a1a", inspiration: [] },
  },
];

// ── Flinders & Barossa (SA) ───────────────────────────────────────────────────
// Signature learn: Flinders ochre — warm burnt orange of the ranges
const SA_LEARN = "#b86a1a";

const SOUTH_AUSTRALIA_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "south-australia-default",
    name: "Flinders Ochre",
    swatch: [SA_LEARN, "#e8901a", "#4a7a6a", "#7a3a0a", "#c8a860", "#3a6a5a"],
    palette: { id: "south-australia-default", name: "Flinders Ochre", tagline: "Flinders Ochre · Coorong · Barossa", story: "", c1: SA_LEARN, c2: "#e8901a", c3: "#4a7a6a", c4: "#7a3a0a", c5: "#c8a860", c6: "#3a6a5a", primary: SA_LEARN, secondary: "#e8901a", accent: "#4a7a6a", deep: "#7a3a0a", warm: "#c8a860", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: SA_LEARN, build: "#e8901a", connect: "#4a7a6a", premium: "#7a3a0a", inspiration: [] },
  },
  {
    id: "south-australia-water",
    name: "Coorong Teal",
    swatch: [SA_LEARN, "#2a7a6a", "#4a9a8a", "#0a4a3a", "#a0c8b8", "#2a5a4a"],
    palette: { id: "south-australia-water", name: "Coorong Teal", tagline: "Coorong Lagoon · Spencer Gulf · Teal", story: "", c1: SA_LEARN, c2: "#2a7a6a", c3: "#4a9a8a", c4: "#0a4a3a", c5: "#a0c8b8", c6: "#2a5a4a", primary: SA_LEARN, secondary: "#2a7a6a", accent: "#4a9a8a", deep: "#0a4a3a", warm: "#a0c8b8", cool: "#2a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: SA_LEARN, build: "#2a7a6a", connect: "#4a9a8a", premium: "#0a4a3a", inspiration: [] },
  },
  {
    id: "south-australia-earth",
    name: "Barossa Vine",
    swatch: ["#2a1a0a", "#7a3a1a", "#b86a1a", "#3a0a00", "#8a6a5a", "#5a6a4a"],
    palette: { id: "south-australia-earth", name: "Barossa Vine", tagline: "Barossa Red · Vine · Deep Earth", story: "", c1: "#2a1a0a", c2: "#7a3a1a", c3: "#b86a1a", c4: "#3a0a00", c5: "#8a6a5a", c6: "#5a6a4a", primary: "#2a1a0a", secondary: "#7a3a1a", accent: "#b86a1a", deep: "#3a0a00", warm: "#8a6a5a", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a1a0a", build: "#7a3a1a", connect: "#b86a1a", premium: "#3a0a00", inspiration: [] },
  },
  {
    id: "south-australia-vegetation",
    name: "Eyre Scrub",
    swatch: ["#1a4a2a", "#4a7a4a", "#b86a1a", "#0a2a1a", "#8a9a6a", "#3a6a5a"],
    palette: { id: "south-australia-vegetation", name: "Eyre Scrub", tagline: "Mallee · Scrub · Limestone", story: "", c1: "#1a4a2a", c2: "#4a7a4a", c3: "#b86a1a", c4: "#0a2a1a", c5: "#8a9a6a", c6: "#3a6a5a", primary: "#1a4a2a", secondary: "#4a7a4a", accent: "#b86a1a", deep: "#0a2a1a", warm: "#8a9a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#4a7a4a", connect: "#b86a1a", premium: "#0a2a1a", inspiration: [] },
  },
  {
    id: "south-australia-dusk",
    name: "Flinders Sunset",
    swatch: [SA_LEARN, "#c85a1a", "#e8801a", "#8a2a00", "#c8a060", "#5a6a4a"],
    palette: { id: "south-australia-dusk", name: "Flinders Sunset", tagline: "Flinders Sunset · Amber · Fire", story: "", c1: SA_LEARN, c2: "#c85a1a", c3: "#e8801a", c4: "#8a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: SA_LEARN, secondary: "#c85a1a", accent: "#e8801a", deep: "#8a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: SA_LEARN, build: "#c85a1a", connect: "#e8801a", premium: "#8a2a00", inspiration: [] },
  },
  {
    id: "south-australia-night",
    name: "Barossa Night",
    swatch: ["#1a0a00", "#7a3a1a", "#2a7a6a", "#0a0000", "#6a5a4a", "#3a5a4a"],
    palette: { id: "south-australia-night", name: "Barossa Night", tagline: "Cellar Dark · Vine · Teal Night", story: "", c1: "#1a0a00", c2: "#7a3a1a", c3: "#2a7a6a", c4: "#0a0000", c5: "#6a5a4a", c6: "#3a5a4a", primary: "#1a0a00", secondary: "#7a3a1a", accent: "#2a7a6a", deep: "#0a0000", warm: "#6a5a4a", cool: "#3a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a0a00", build: "#7a3a1a", connect: "#2a7a6a", premium: "#0a0000", inspiration: [] },
  },
];

// ── Temperate South (VIC · TAS) ───────────────────────────────────────────────
// Signature learn: mountain ash deep green — the defining colour of Tassie/Dandenongs
// (vegetation IS the identity here — green is correct and authentic)
const TEMPERATE_SOUTH_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "temperate-south-default",
    name: "Dandenong Green",
    swatch: ["#1a4a2a", "#3a6a3a", "#5a7a5a", "#0a2a1a", "#8a9a7a", "#2a5a4a"],
    palette: { id: "temperate-south-default", name: "Dandenong Green", tagline: "Mountain Ash · Fern · Gully", story: "", c1: "#1a4a2a", c2: "#3a6a3a", c3: "#5a7a5a", c4: "#0a2a1a", c5: "#8a9a7a", c6: "#2a5a4a", primary: "#1a4a2a", secondary: "#3a6a3a", accent: "#5a7a5a", deep: "#0a2a1a", warm: "#8a9a7a", cool: "#2a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#3a6a3a", connect: "#5a7a5a", premium: "#0a2a1a", inspiration: [] },
  },
  {
    id: "temperate-south-water",
    name: "Great Ocean Road",
    swatch: ["#1a3a3a", "#2a6a5a", "#3a8a7a", "#001a1a", "#7a8a8a", "#2a5a5a"],
    palette: { id: "temperate-south-water", name: "Great Ocean Road", tagline: "Southern Ocean · Teal · Limestone", story: "", c1: "#1a3a3a", c2: "#2a6a5a", c3: "#3a8a7a", c4: "#001a1a", c5: "#7a8a8a", c6: "#2a5a5a", primary: "#1a3a3a", secondary: "#2a6a5a", accent: "#3a8a7a", deep: "#001a1a", warm: "#7a8a8a", cool: "#2a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a3a", build: "#2a6a5a", connect: "#3a8a7a", premium: "#001a1a", inspiration: [] },
  },
  {
    id: "temperate-south-earth",
    name: "Tassie Sandstone",
    swatch: ["#2a3a1a", "#7a5a2a", "#4a6a3a", "#3a2a0a", "#a08a6a", "#5a6a4a"],
    palette: { id: "temperate-south-earth", name: "Tassie Sandstone", tagline: "Sandstone · Dolerite · Ochre", story: "", c1: "#2a3a1a", c2: "#7a5a2a", c3: "#4a6a3a", c4: "#3a2a0a", c5: "#a08a6a", c6: "#5a6a4a", primary: "#2a3a1a", secondary: "#7a5a2a", accent: "#4a6a3a", deep: "#3a2a0a", warm: "#a08a6a", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a3a1a", build: "#7a5a2a", connect: "#4a6a3a", premium: "#3a2a0a", inspiration: [] },
  },
  {
    id: "temperate-south-vegetation",
    name: "Tassie Wilderness",
    swatch: ["#0a2a1a", "#1a5a3a", "#3a7a5a", "#001a0a", "#6a8a6a", "#2a5a4a"],
    palette: { id: "temperate-south-vegetation", name: "Tassie Wilderness", tagline: "Wilderness · Rainforest · Ancient", story: "", c1: "#0a2a1a", c2: "#1a5a3a", c3: "#3a7a5a", c4: "#001a0a", c5: "#6a8a6a", c6: "#2a5a4a", primary: "#0a2a1a", secondary: "#1a5a3a", accent: "#3a7a5a", deep: "#001a0a", warm: "#6a8a6a", cool: "#2a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a2a1a", build: "#1a5a3a", connect: "#3a7a5a", premium: "#001a0a", inspiration: [] },
  },
  {
    id: "temperate-south-dusk",
    name: "Autumn Victoria",
    swatch: ["#2a3a1a", "#8a5a2a", "#c8801a", "#4a2a00", "#c8a860", "#5a6a4a"],
    palette: { id: "temperate-south-dusk", name: "Autumn Victoria", tagline: "Autumn Gold · Amber · Warm", story: "", c1: "#2a3a1a", c2: "#8a5a2a", c3: "#c8801a", c4: "#4a2a00", c5: "#c8a860", c6: "#5a6a4a", primary: "#2a3a1a", secondary: "#8a5a2a", accent: "#c8801a", deep: "#4a2a00", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a3a1a", build: "#8a5a2a", connect: "#c8801a", premium: "#4a2a00", inspiration: [] },
  },
  {
    id: "temperate-south-night",
    name: "Tassie Night",
    swatch: ["#001a0a", "#1a4a2a", "#2a6a5a", "#000a00", "#5a6a5a", "#2a4a4a"],
    palette: { id: "temperate-south-night", name: "Tassie Night", tagline: "Dark Wilderness · Deep Forest · Night", story: "", c1: "#001a0a", c2: "#1a4a2a", c3: "#2a6a5a", c4: "#000a00", c5: "#5a6a5a", c6: "#2a4a4a", primary: "#001a0a", secondary: "#1a4a2a", accent: "#2a6a5a", deep: "#000a00", warm: "#5a6a5a", cool: "#2a4a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#1a4a2a", connect: "#2a6a5a", premium: "#000a00", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// SOUTH AFRICA
// ─────────────────────────────────────────────────────────────────────────────

// ── Fynbos & Cape ─────────────────────────────────────────────────────────────
// Signature learn: honey gold — fynbos protea and restio tones
const FYNBOS_LEARN = "#b8760a";

const FYNBOS_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "fynbos-default",
    name: "Honey Gold",
    swatch: [FYNBOS_LEARN, "#5b8a8b", "#e8a030", "#7a5a00", "#c8a860", "#4a7a6a"],
    palette: { id: "fynbos-default", name: "Honey Gold", tagline: "Fynbos Honey · Cape Teal · Sandstone", story: "", c1: FYNBOS_LEARN, c2: "#5b8a8b", c3: "#e8a030", c4: "#7a5a00", c5: "#c8a860", c6: "#4a7a6a", primary: FYNBOS_LEARN, secondary: "#5b8a8b", accent: "#e8a030", deep: "#7a5a00", warm: "#c8a860", cool: "#4a7a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: FYNBOS_LEARN, build: "#5b8a8b", connect: "#e8a030", premium: "#7a5a00", inspiration: [] },
  },
  {
    id: "fynbos-water",
    name: "Cape Teal",
    swatch: [FYNBOS_LEARN, "#2a7a7a", "#4a9a9a", "#0a4a4a", "#a0c8c8", "#3a6a5a"],
    palette: { id: "fynbos-water", name: "Cape Teal", tagline: "Cape Coastline · Atlantic · Teal", story: "", c1: FYNBOS_LEARN, c2: "#2a7a7a", c3: "#4a9a9a", c4: "#0a4a4a", c5: "#a0c8c8", c6: "#3a6a5a", primary: FYNBOS_LEARN, secondary: "#2a7a7a", accent: "#4a9a9a", deep: "#0a4a4a", warm: "#a0c8c8", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: FYNBOS_LEARN, build: "#2a7a7a", connect: "#4a9a9a", premium: "#0a4a4a", inspiration: [] },
  },
  {
    id: "fynbos-earth",
    name: "Sandstone",
    swatch: [FYNBOS_LEARN, "#c8a06a", "#9a7a4a", "#6a5a2a", "#c8b8a0", "#5a7a5a"],
    palette: { id: "fynbos-earth", name: "Sandstone", tagline: "Sandstone · Drakensberg · Ochre", story: "", c1: FYNBOS_LEARN, c2: "#c8a06a", c3: "#9a7a4a", c4: "#6a5a2a", c5: "#c8b8a0", c6: "#5a7a5a", primary: FYNBOS_LEARN, secondary: "#c8a06a", accent: "#9a7a4a", deep: "#6a5a2a", warm: "#c8b8a0", cool: "#5a7a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: FYNBOS_LEARN, build: "#c8a06a", connect: "#9a7a4a", premium: "#6a5a2a", inspiration: [] },
  },
  {
    id: "fynbos-vegetation",
    name: "Protea Pink",
    swatch: ["#1a4a2a", "#8a3a5a", "#b8760a", "#4a1a2a", "#8a7a6a", "#3a6a5a"],
    palette: { id: "fynbos-vegetation", name: "Protea Pink", tagline: "Protea · Fynbos Bloom · Honey", story: "", c1: "#1a4a2a", c2: "#8a3a5a", c3: "#b8760a", c4: "#4a1a2a", c5: "#8a7a6a", c6: "#3a6a5a", primary: "#1a4a2a", secondary: "#8a3a5a", accent: "#b8760a", deep: "#4a1a2a", warm: "#8a7a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#8a3a5a", connect: "#b8760a", premium: "#4a1a2a", inspiration: [] },
  },
  {
    id: "fynbos-dusk",
    name: "Cape Sunset",
    swatch: [FYNBOS_LEARN, "#c86a2a", "#e8901a", "#8a3a0a", "#c8a060", "#5a6a4a"],
    palette: { id: "fynbos-dusk", name: "Cape Sunset", tagline: "Cape Sunset · Amber · Warm", story: "", c1: FYNBOS_LEARN, c2: "#c86a2a", c3: "#e8901a", c4: "#8a3a0a", c5: "#c8a060", c6: "#5a6a4a", primary: FYNBOS_LEARN, secondary: "#c86a2a", accent: "#e8901a", deep: "#8a3a0a", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: FYNBOS_LEARN, build: "#c86a2a", connect: "#e8901a", premium: "#8a3a0a", inspiration: [] },
  },
  {
    id: "fynbos-night",
    name: "Drakensberg Night",
    swatch: ["#0a2a1a", "#b8760a", "#2a7a7a", "#001a0a", "#6a5a4a", "#3a5a5a"],
    palette: { id: "fynbos-night", name: "Drakensberg Night", tagline: "Mountain Dark · Honey · Teal Night", story: "", c1: "#0a2a1a", c2: "#b8760a", c3: "#2a7a7a", c4: "#001a0a", c5: "#6a5a4a", c6: "#3a5a5a", primary: "#0a2a1a", secondary: "#b8760a", accent: "#2a7a7a", deep: "#001a0a", warm: "#6a5a4a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a2a1a", build: "#b8760a", connect: "#2a7a7a", premium: "#001a0a", inspiration: [] },
  },
];

// ── Highveld Gold ─────────────────────────────────────────────────────────────
// Signature learn: dry grass gold — the highveld in dry season
const HIGHVELD_LEARN = "#c49a1a";

const HIGHVELD_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "highveld-default",
    name: "Dry Grass Gold",
    swatch: [HIGHVELD_LEARN, "#a05a2a", "#e8c050", "#7a6a00", "#c8b060", "#6a5a8a"],
    palette: { id: "highveld-default", name: "Dry Grass Gold", tagline: "Dry Grass · Sienna · Storm", story: "", c1: HIGHVELD_LEARN, c2: "#a05a2a", c3: "#e8c050", c4: "#7a6a00", c5: "#c8b060", c6: "#6a5a8a", primary: HIGHVELD_LEARN, secondary: "#a05a2a", accent: "#e8c050", deep: "#7a6a00", warm: "#c8b060", cool: "#6a5a8a", c7: "#4a8a4a", success: "#4a8a4a", learn: HIGHVELD_LEARN, build: "#a05a2a", connect: "#e8c050", premium: "#7a6a00", inspiration: [] },
  },
  {
    id: "highveld-water",
    name: "Vaal River",
    swatch: [HIGHVELD_LEARN, "#3a6a7a", "#5a8a9a", "#1a3a4a", "#a0b8c8", "#4a6a5a"],
    palette: { id: "highveld-water", name: "Vaal River", tagline: "Vaal River · Highveld Sky · Steel", story: "", c1: HIGHVELD_LEARN, c2: "#3a6a7a", c3: "#5a8a9a", c4: "#1a3a4a", c5: "#a0b8c8", c6: "#4a6a5a", primary: HIGHVELD_LEARN, secondary: "#3a6a7a", accent: "#5a8a9a", deep: "#1a3a4a", warm: "#a0b8c8", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: HIGHVELD_LEARN, build: "#3a6a7a", connect: "#5a8a9a", premium: "#1a3a4a", inspiration: [] },
  },
  {
    id: "highveld-earth",
    name: "Burnt Sienna",
    swatch: [HIGHVELD_LEARN, "#b85a2a", "#e8c050", "#7a2a0a", "#c8a060", "#5a6a4a"],
    palette: { id: "highveld-earth", name: "Burnt Sienna", tagline: "Burnt Sienna · Ochre · Red Soil", story: "", c1: HIGHVELD_LEARN, c2: "#b85a2a", c3: "#e8c050", c4: "#7a2a0a", c5: "#c8a060", c6: "#5a6a4a", primary: HIGHVELD_LEARN, secondary: "#b85a2a", accent: "#e8c050", deep: "#7a2a0a", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: HIGHVELD_LEARN, build: "#b85a2a", connect: "#e8c050", premium: "#7a2a0a", inspiration: [] },
  },
  {
    id: "highveld-vegetation",
    name: "Bushveld Green",
    swatch: ["#1a4a1a", "#4a7a2a", "#c49a1a", "#0a2a0a", "#8a9a6a", "#3a6a5a"],
    palette: { id: "highveld-vegetation", name: "Bushveld Green", tagline: "Bushveld · Acacia · Grass", story: "", c1: "#1a4a1a", c2: "#4a7a2a", c3: "#c49a1a", c4: "#0a2a0a", c5: "#8a9a6a", c6: "#3a6a5a", primary: "#1a4a1a", secondary: "#4a7a2a", accent: "#c49a1a", deep: "#0a2a0a", warm: "#8a9a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a1a", build: "#4a7a2a", connect: "#c49a1a", premium: "#0a2a0a", inspiration: [] },
  },
  {
    id: "highveld-dusk",
    name: "Acacia Sunset",
    swatch: [HIGHVELD_LEARN, "#c87a1a", "#e8a020", "#8a4a00", "#c8a060", "#5a6a4a"],
    palette: { id: "highveld-dusk", name: "Acacia Sunset", tagline: "Acacia Sunset · Amber · Fire", story: "", c1: HIGHVELD_LEARN, c2: "#c87a1a", c3: "#e8a020", c4: "#8a4a00", c5: "#c8a060", c6: "#5a6a4a", primary: HIGHVELD_LEARN, secondary: "#c87a1a", accent: "#e8a020", deep: "#8a4a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: HIGHVELD_LEARN, build: "#c87a1a", connect: "#e8a020", premium: "#8a4a00", inspiration: [] },
  },
  {
    id: "highveld-night",
    name: "Storm Sky",
    swatch: ["#0a1a2a", "#6a5a8a", "#c49a1a", "#000a1a", "#5a6a7a", "#4a5a6a"],
    palette: { id: "highveld-night", name: "Storm Sky", tagline: "Thunderstorm · Purple · Gold", story: "", c1: "#0a1a2a", c2: "#6a5a8a", c3: "#c49a1a", c4: "#000a1a", c5: "#5a6a7a", c6: "#4a5a6a", primary: "#0a1a2a", secondary: "#6a5a8a", accent: "#c49a1a", deep: "#000a1a", warm: "#5a6a7a", cool: "#4a5a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a1a2a", build: "#6a5a8a", connect: "#c49a1a", premium: "#000a1a", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// NEW ZEALAND
// ─────────────────────────────────────────────────────────────────────────────

// Aotearoa: pounamu jade green IS the identity — authentic and correct
const AOTEAROA_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "aotearoa-default",
    name: "Pounamu Jade",
    swatch: ["#1a5c3a", "#3a7a5a", "#7a8a6a", "#0a3a2a", "#8a9a7a", "#4a6a5a"],
    palette: { id: "aotearoa-default", name: "Pounamu Jade", tagline: "Pounamu · Silver Fern · Volcanic", story: "", c1: "#1a5c3a", c2: "#3a7a5a", c3: "#7a8a6a", c4: "#0a3a2a", c5: "#8a9a7a", c6: "#4a6a5a", primary: "#1a5c3a", secondary: "#3a7a5a", accent: "#7a8a6a", deep: "#0a3a2a", warm: "#8a9a7a", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5c3a", build: "#3a7a5a", connect: "#7a8a6a", premium: "#0a3a2a", inspiration: [] },
  },
  {
    id: "aotearoa-water",
    name: "Fiordland",
    swatch: ["#0a3a2a", "#1a6a7a", "#3a8a7a", "#001a1a", "#7a8a8a", "#3a5a5a"],
    palette: { id: "aotearoa-water", name: "Fiordland", tagline: "Fiordland · Milford · Deep Water", story: "", c1: "#0a3a2a", c2: "#1a6a7a", c3: "#3a8a7a", c4: "#001a1a", c5: "#7a8a8a", c6: "#3a5a5a", primary: "#0a3a2a", secondary: "#1a6a7a", accent: "#3a8a7a", deep: "#001a1a", warm: "#7a8a8a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a3a2a", build: "#1a6a7a", connect: "#3a8a7a", premium: "#001a1a", inspiration: [] },
  },
  {
    id: "aotearoa-earth",
    name: "Volcanic Black",
    swatch: ["#1a3a2a", "#3a4a3a", "#3a7a5a", "#0a1a0a", "#6a7a6a", "#4a5a5a"],
    palette: { id: "aotearoa-earth", name: "Volcanic Black", tagline: "Volcanic Rock · Obsidian · Fern", story: "", c1: "#1a3a2a", c2: "#3a4a3a", c3: "#3a7a5a", c4: "#0a1a0a", c5: "#6a7a6a", c6: "#4a5a5a", primary: "#1a3a2a", secondary: "#3a4a3a", accent: "#3a7a5a", deep: "#0a1a0a", warm: "#6a7a6a", cool: "#4a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a2a", build: "#3a4a3a", connect: "#3a7a5a", premium: "#0a1a0a", inspiration: [] },
  },
  {
    id: "aotearoa-vegetation",
    name: "Silver Fern",
    swatch: ["#0a4a2a", "#2a7a4a", "#5a8a6a", "#002a1a", "#6a8a6a", "#3a6a5a"],
    palette: { id: "aotearoa-vegetation", name: "Silver Fern", tagline: "Silver Fern · Kauri · Rimu", story: "", c1: "#0a4a2a", c2: "#2a7a4a", c3: "#5a8a6a", c4: "#002a1a", c5: "#6a8a6a", c6: "#3a6a5a", primary: "#0a4a2a", secondary: "#2a7a4a", accent: "#5a8a6a", deep: "#002a1a", warm: "#6a8a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a4a2a", build: "#2a7a4a", connect: "#5a8a6a", premium: "#002a1a", inspiration: [] },
  },
  {
    id: "aotearoa-dusk",
    name: "Kauri Gold",
    swatch: ["#1a4a2a", "#8a6a2a", "#c8901a", "#4a3a00", "#c8a860", "#5a6a4a"],
    palette: { id: "aotearoa-dusk", name: "Kauri Gold", tagline: "Kauri Gold · Amber · Warm", story: "", c1: "#1a4a2a", c2: "#8a6a2a", c3: "#c8901a", c4: "#4a3a00", c5: "#c8a860", c6: "#5a6a4a", primary: "#1a4a2a", secondary: "#8a6a2a", accent: "#c8901a", deep: "#4a3a00", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#8a6a2a", connect: "#c8901a", premium: "#4a3a00", inspiration: [] },
  },
  {
    id: "aotearoa-night",
    name: "Loch Night",
    swatch: ["#001a0a", "#1a5c3a", "#1a6a7a", "#000a00", "#5a6a5a", "#3a5a5a"],
    palette: { id: "aotearoa-night", name: "Loch Night", tagline: "Dark Loch · Deep Jade · Night", story: "", c1: "#001a0a", c2: "#1a5c3a", c3: "#1a6a7a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#001a0a", secondary: "#1a5c3a", accent: "#1a6a7a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#1a5c3a", connect: "#1a6a7a", premium: "#000a00", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// EUROPE & UK
// ─────────────────────────────────────────────────────────────────────────────

// ── Nordic Slate ──────────────────────────────────────────────────────────────
// Nordic: cool slate blue — fjords, birch forests, steel-grey skies
// Signature learn: slate blue-grey — the defining colour of Scandinavian winter light
const NORDIC_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "nordic-default",
    name: "Steel Slate",
    swatch: ["#3a5a7a", "#5a7a9a", "#8a9aaa", "#1a2a3a", "#7a8a9a", "#4a6a5a"],
    palette: { id: "nordic-default", name: "Steel Slate", tagline: "Steel Slate · Birch · Fjord", story: "", c1: "#3a5a7a", c2: "#5a7a9a", c3: "#8a9aaa", c4: "#1a2a3a", c5: "#7a8a9a", c6: "#4a6a5a", primary: "#3a5a7a", secondary: "#5a7a9a", accent: "#8a9aaa", deep: "#1a2a3a", warm: "#7a8a9a", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#3a5a7a", build: "#5a7a9a", connect: "#8a9aaa", premium: "#1a2a3a", inspiration: [] },
  },
  {
    id: "nordic-water",
    name: "Fjord Blue",
    swatch: ["#1a3a5a", "#2a5a8a", "#4a7aaa", "#001020", "#a0b8c8", "#3a5a6a"],
    palette: { id: "nordic-water", name: "Fjord Blue", tagline: "Fjord · Deep Water · Arctic Blue", story: "", c1: "#1a3a5a", c2: "#2a5a8a", c3: "#4a7aaa", c4: "#001020", c5: "#a0b8c8", c6: "#3a5a6a", primary: "#1a3a5a", secondary: "#2a5a8a", accent: "#4a7aaa", deep: "#001020", warm: "#a0b8c8", cool: "#3a5a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a5a", build: "#2a5a8a", connect: "#4a7aaa", premium: "#001020", inspiration: [] },
  },
  {
    id: "nordic-earth",
    name: "Birch & Slate",
    swatch: ["#3a5a7a", "#7a8a9a", "#9aaaba", "#2a3a4a", "#b8c8d0", "#5a6a7a"],
    palette: { id: "nordic-earth", name: "Birch & Slate", tagline: "Birch White · Slate · Stone", story: "", c1: "#3a5a7a", c2: "#7a8a9a", c3: "#9aaaba", c4: "#2a3a4a", c5: "#b8c8d0", c6: "#5a6a7a", primary: "#3a5a7a", secondary: "#7a8a9a", accent: "#9aaaba", deep: "#2a3a4a", warm: "#b8c8d0", cool: "#5a6a7a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#3a5a7a", build: "#7a8a9a", connect: "#9aaaba", premium: "#2a3a4a", inspiration: [] },
  },
  {
    id: "nordic-vegetation",
    name: "Pine & Ice",
    swatch: ["#1a3a5a", "#2a5a3a", "#5a8a7a", "#001a2a", "#7a8a8a", "#3a6a5a"],
    palette: { id: "nordic-vegetation", name: "Pine & Ice", tagline: "Pine · Spruce · Icy Blue", story: "", c1: "#1a3a5a", c2: "#2a5a3a", c3: "#5a8a7a", c4: "#001a2a", c5: "#7a8a8a", c6: "#3a6a5a", primary: "#1a3a5a", secondary: "#2a5a3a", accent: "#5a8a7a", deep: "#001a2a", warm: "#7a8a8a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a5a", build: "#2a5a3a", connect: "#5a8a7a", premium: "#001a2a", inspiration: [] },
  },
  {
    id: "nordic-dusk",
    name: "Midnight Sun",
    swatch: ["#2a3a5a", "#c8a03a", "#e8c050", "#6a5a00", "#c8b860", "#5a6a4a"],
    palette: { id: "nordic-dusk", name: "Midnight Sun", tagline: "Midnight Sun · Gold · Amber", story: "", c1: "#2a3a5a", c2: "#c8a03a", c3: "#e8c050", c4: "#6a5a00", c5: "#c8b860", c6: "#5a6a4a", primary: "#2a3a5a", secondary: "#c8a03a", accent: "#e8c050", deep: "#6a5a00", warm: "#c8b860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a3a5a", build: "#c8a03a", connect: "#e8c050", premium: "#6a5a00", inspiration: [] },
  },
  {
    id: "nordic-night",
    name: "Aurora",
    swatch: ["#001020", "#1a3a5a", "#3a7a9a", "#000a10", "#5a6a7a", "#3a5a5a"],
    palette: { id: "nordic-night", name: "Aurora", tagline: "Aurora · Northern Lights · Dark", story: "", c1: "#001020", c2: "#1a3a5a", c3: "#3a7a9a", c4: "#000a10", c5: "#5a6a7a", c6: "#3a5a5a", primary: "#001020", secondary: "#1a3a5a", accent: "#3a7a9a", deep: "#000a10", warm: "#5a6a7a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001020", build: "#1a3a5a", connect: "#3a7a9a", premium: "#000a10", inspiration: [] },
  },
];

// ── Mediterranean ─────────────────────────────────────────────────────────────
// Signature learn: terracotta — the defining colour of Mediterranean architecture
const MED_LEARN = "#c4622a";

const MEDITERRANEAN_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "mediterranean-default",
    name: "Terracotta Sun",
    swatch: [MED_LEARN, "#4a7a5a", "#e8a050", "#7a2a0a", "#c8a880", "#3a6a5a"],
    palette: { id: "mediterranean-default", name: "Terracotta Sun", tagline: "Terracotta · Olive · Limestone", story: "", c1: MED_LEARN, c2: "#4a7a5a", c3: "#e8a050", c4: "#7a2a0a", c5: "#c8a880", c6: "#3a6a5a", primary: MED_LEARN, secondary: "#4a7a5a", accent: "#e8a050", deep: "#7a2a0a", warm: "#c8a880", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: MED_LEARN, build: "#4a7a5a", connect: "#e8a050", premium: "#7a2a0a", inspiration: [] },
  },
  {
    id: "mediterranean-water",
    name: "Aegean Blue",
    swatch: [MED_LEARN, "#1a5a8a", "#3a7aaa", "#001a3a", "#a0b8d0", "#2a5a6a"],
    palette: { id: "mediterranean-water", name: "Aegean Blue", tagline: "Aegean Sea · Cobalt · Deep Blue", story: "", c1: MED_LEARN, c2: "#1a5a8a", c3: "#3a7aaa", c4: "#001a3a", c5: "#a0b8d0", c6: "#2a5a6a", primary: MED_LEARN, secondary: "#1a5a8a", accent: "#3a7aaa", deep: "#001a3a", warm: "#a0b8d0", cool: "#2a5a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: MED_LEARN, build: "#1a5a8a", connect: "#3a7aaa", premium: "#001a3a", inspiration: [] },
  },
  {
    id: "mediterranean-earth",
    name: "Sirocco Dust",
    swatch: [MED_LEARN, "#c8a06a", "#8a6a3a", "#4a3a1a", "#c8b8a0", "#5a7a5a"],
    palette: { id: "mediterranean-earth", name: "Sirocco Dust", tagline: "Sirocco · Limestone · Sand", story: "", c1: MED_LEARN, c2: "#c8a06a", c3: "#8a6a3a", c4: "#4a3a1a", c5: "#c8b8a0", c6: "#5a7a5a", primary: MED_LEARN, secondary: "#c8a06a", accent: "#8a6a3a", deep: "#4a3a1a", warm: "#c8b8a0", cool: "#5a7a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: MED_LEARN, build: "#c8a06a", connect: "#8a6a3a", premium: "#4a3a1a", inspiration: [] },
  },
  {
    id: "mediterranean-vegetation",
    name: "Olive Grove",
    swatch: ["#1a4a1a", "#5a7a2a", "#c4622a", "#2a3a0a", "#8a9a6a", "#3a6a5a"],
    palette: { id: "mediterranean-vegetation", name: "Olive Grove", tagline: "Olive · Cypress · Herb", story: "", c1: "#1a4a1a", c2: "#5a7a2a", c3: "#c4622a", c4: "#2a3a0a", c5: "#8a9a6a", c6: "#3a6a5a", primary: "#1a4a1a", secondary: "#5a7a2a", accent: "#c4622a", deep: "#2a3a0a", warm: "#8a9a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a1a", build: "#5a7a2a", connect: "#c4622a", premium: "#2a3a0a", inspiration: [] },
  },
  {
    id: "mediterranean-dusk",
    name: "Santorini Dusk",
    swatch: [MED_LEARN, "#c8601a", "#e8801a", "#7a2a00", "#c8a060", "#5a6a4a"],
    palette: { id: "mediterranean-dusk", name: "Santorini Dusk", tagline: "Sunset · Amber · Warm Glow", story: "", c1: MED_LEARN, c2: "#c8601a", c3: "#e8801a", c4: "#7a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: MED_LEARN, secondary: "#c8601a", accent: "#e8801a", deep: "#7a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: MED_LEARN, build: "#c8601a", connect: "#e8801a", premium: "#7a2a00", inspiration: [] },
  },
  {
    id: "mediterranean-night",
    name: "Aegean Night",
    swatch: ["#001a1a", "#1a5a8a", "#c4622a", "#000a1a", "#5a6a6a", "#3a5a5a"],
    palette: { id: "mediterranean-night", name: "Aegean Night", tagline: "Night Sea · Deep Blue · Terracotta", story: "", c1: "#001a1a", c2: "#1a5a8a", c3: "#c4622a", c4: "#000a1a", c5: "#5a6a6a", c6: "#3a5a5a", primary: "#001a1a", secondary: "#1a5a8a", accent: "#c4622a", deep: "#000a1a", warm: "#5a6a6a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a1a", build: "#1a5a8a", connect: "#c4622a", premium: "#000a1a", inspiration: [] },
  },
];

// ── UK Moorland (England · Wales · Northern Ireland) ──────────────────────────
// Signature learn: heather purple-green — the defining colour of British moorland
const UK_MOORLAND_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "uk-moorland-default",
    name: "Heather Moor",
    swatch: ["#3a5a3a", "#7a5a7a", "#5a6a5a", "#3a2a3a", "#8a7a8a", "#4a5a6a"],
    palette: { id: "uk-moorland-default", name: "Heather Moor", tagline: "Heather · Slate · Lichen", story: "", c1: "#3a5a3a", c2: "#7a5a7a", c3: "#5a6a5a", c4: "#3a2a3a", c5: "#8a7a8a", c6: "#4a5a6a", primary: "#3a5a3a", secondary: "#7a5a7a", accent: "#5a6a5a", deep: "#3a2a3a", warm: "#8a7a8a", cool: "#4a5a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#3a5a3a", build: "#7a5a7a", connect: "#5a6a5a", premium: "#3a2a3a", inspiration: [] },
  },
  {
    id: "uk-moorland-water",
    name: "Cornish Coast",
    swatch: ["#2a4a3a", "#2a6a7a", "#4a8a9a", "#0a2a3a", "#a0b8c8", "#3a5a6a"],
    palette: { id: "uk-moorland-water", name: "Cornish Coast", tagline: "Cornish Sea · Atlantic · Cliff", story: "", c1: "#2a4a3a", c2: "#2a6a7a", c3: "#4a8a9a", c4: "#0a2a3a", c5: "#a0b8c8", c6: "#3a5a6a", primary: "#2a4a3a", secondary: "#2a6a7a", accent: "#4a8a9a", deep: "#0a2a3a", warm: "#a0b8c8", cool: "#3a5a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a4a3a", build: "#2a6a7a", connect: "#4a8a9a", premium: "#0a2a3a", inspiration: [] },
  },
  {
    id: "uk-moorland-earth",
    name: "Peat & Bracken",
    swatch: ["#2a4a2a", "#8a6a3a", "#5a6a5a", "#3a2a1a", "#a08a6a", "#5a6a4a"],
    palette: { id: "uk-moorland-earth", name: "Peat & Bracken", tagline: "Peat · Bracken · Moorland", story: "", c1: "#2a4a2a", c2: "#8a6a3a", c3: "#5a6a5a", c4: "#3a2a1a", c5: "#a08a6a", c6: "#5a6a4a", primary: "#2a4a2a", secondary: "#8a6a3a", accent: "#5a6a5a", deep: "#3a2a1a", warm: "#a08a6a", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a4a2a", build: "#8a6a3a", connect: "#5a6a5a", premium: "#3a2a1a", inspiration: [] },
  },
  {
    id: "uk-moorland-vegetation",
    name: "Welsh Green",
    swatch: ["#1a4a2a", "#3a7a3a", "#6a7a5a", "#0a2a0a", "#8a9a7a", "#4a6a5a"],
    palette: { id: "uk-moorland-vegetation", name: "Welsh Green", tagline: "Welsh Hills · Meadow · Gorse", story: "", c1: "#1a4a2a", c2: "#3a7a3a", c3: "#6a7a5a", c4: "#0a2a0a", c5: "#8a9a7a", c6: "#4a6a5a", primary: "#1a4a2a", secondary: "#3a7a3a", accent: "#6a7a5a", deep: "#0a2a0a", warm: "#8a9a7a", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#3a7a3a", connect: "#6a7a5a", premium: "#0a2a0a", inspiration: [] },
  },
  {
    id: "uk-moorland-dusk",
    name: "Autumn Moor",
    swatch: ["#2a3a2a", "#9a6a2a", "#c8901a", "#4a3a00", "#c8a860", "#5a6a4a"],
    palette: { id: "uk-moorland-dusk", name: "Autumn Moor", tagline: "Autumn Bracken · Amber · Warm", story: "", c1: "#2a3a2a", c2: "#9a6a2a", c3: "#c8901a", c4: "#4a3a00", c5: "#c8a860", c6: "#5a6a4a", primary: "#2a3a2a", secondary: "#9a6a2a", accent: "#c8901a", deep: "#4a3a00", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a3a2a", build: "#9a6a2a", connect: "#c8901a", premium: "#4a3a00", inspiration: [] },
  },
  {
    id: "uk-moorland-night",
    name: "Slate Night",
    swatch: ["#0a1a1a", "#3a4a4a", "#7a5a7a", "#000a0a", "#5a6a6a", "#3a5a5a"],
    palette: { id: "uk-moorland-night", name: "Slate Night", tagline: "Slate Dark · Mist · Heather Night", story: "", c1: "#0a1a1a", c2: "#3a4a4a", c3: "#7a5a7a", c4: "#000a0a", c5: "#5a6a6a", c6: "#3a5a5a", primary: "#0a1a1a", secondary: "#3a4a4a", accent: "#7a5a7a", deep: "#000a0a", warm: "#5a6a6a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a1a1a", build: "#3a4a4a", connect: "#7a5a7a", premium: "#000a0a", inspiration: [] },
  },
];

// ── Scotland Highlands (dark-forest) ─────────────────────────────────────────
// Scotland: deep highland green — authentic
const DARK_FOREST_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "dark-forest-default",
    name: "Highland Storm",
    swatch: ["#1e4d38", "#6a5a7a", "#4a5a4a", "#1a0a2a", "#6a5a4a", "#3a5a5a"],
    palette: { id: "dark-forest-default", name: "Highland Storm", tagline: "Highland · Storm · Moss", story: "", c1: "#1e4d38", c2: "#6a5a7a", c3: "#4a5a4a", c4: "#1a0a2a", c5: "#6a5a4a", c6: "#3a5a5a", primary: "#1e4d38", secondary: "#6a5a7a", accent: "#4a5a4a", deep: "#1a0a2a", warm: "#6a5a4a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1e4d38", build: "#6a5a7a", connect: "#4a5a4a", premium: "#1a0a2a", inspiration: [] },
  },
  {
    id: "dark-forest-water",
    name: "Loch at Midnight",
    swatch: ["#0a2a1a", "#1a4a6a", "#2a6a8a", "#000a1a", "#5a6a7a", "#3a5a5a"],
    palette: { id: "dark-forest-water", name: "Loch at Midnight", tagline: "Loch · Midnight · Deep Water", story: "", c1: "#0a2a1a", c2: "#1a4a6a", c3: "#2a6a8a", c4: "#000a1a", c5: "#5a6a7a", c6: "#3a5a5a", primary: "#0a2a1a", secondary: "#1a4a6a", accent: "#2a6a8a", deep: "#000a1a", warm: "#5a6a7a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a2a1a", build: "#1a4a6a", connect: "#2a6a8a", premium: "#000a1a", inspiration: [] },
  },
  {
    id: "dark-forest-earth",
    name: "Peat & Granite",
    swatch: ["#1a2a1a", "#4a4a4a", "#5a6a5a", "#0a0a0a", "#6a6a6a", "#3a5a4a"],
    palette: { id: "dark-forest-earth", name: "Peat & Granite", tagline: "Granite · Peat · Slate", story: "", c1: "#1a2a1a", c2: "#4a4a4a", c3: "#5a6a5a", c4: "#0a0a0a", c5: "#6a6a6a", c6: "#3a5a4a", primary: "#1a2a1a", secondary: "#4a4a4a", accent: "#5a6a5a", deep: "#0a0a0a", warm: "#6a6a6a", cool: "#3a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a2a1a", build: "#4a4a4a", connect: "#5a6a5a", premium: "#0a0a0a", inspiration: [] },
  },
  {
    id: "dark-forest-vegetation",
    name: "Caledonian Pine",
    swatch: ["#0a2a1a", "#2a5a3a", "#4a7a4a", "#001a0a", "#6a8a6a", "#3a6a5a"],
    palette: { id: "dark-forest-vegetation", name: "Caledonian Pine", tagline: "Caledonian Pine · Moss · Fern", story: "", c1: "#0a2a1a", c2: "#2a5a3a", c3: "#4a7a4a", c4: "#001a0a", c5: "#6a8a6a", c6: "#3a6a5a", primary: "#0a2a1a", secondary: "#2a5a3a", accent: "#4a7a4a", deep: "#001a0a", warm: "#6a8a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a2a1a", build: "#2a5a3a", connect: "#4a7a4a", premium: "#001a0a", inspiration: [] },
  },
  {
    id: "dark-forest-dusk",
    name: "Ember & Peat",
    swatch: ["#1e4d38", "#c86a1a", "#8a5a2a", "#6a2a00", "#c8a060", "#5a6a4a"],
    palette: { id: "dark-forest-dusk", name: "Ember & Peat", tagline: "Ember · Firelight · Peat Warm", story: "", c1: "#1e4d38", c2: "#c86a1a", c3: "#8a5a2a", c4: "#6a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: "#1e4d38", secondary: "#c86a1a", accent: "#8a5a2a", deep: "#6a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1e4d38", build: "#c86a1a", connect: "#8a5a2a", premium: "#6a2a00", inspiration: [] },
  },
  {
    id: "dark-forest-night",
    name: "Glencoe Mist",
    swatch: ["#000a00", "#1e4d38", "#2a3a2a", "#000000", "#4a5a4a", "#3a4a4a"],
    palette: { id: "dark-forest-night", name: "Glencoe Mist", tagline: "Glencoe · Mist · Deepest Dark", story: "", c1: "#000a00", c2: "#1e4d38", c3: "#2a3a2a", c4: "#000000", c5: "#4a5a4a", c6: "#3a4a4a", primary: "#000a00", secondary: "#1e4d38", accent: "#2a3a2a", deep: "#000000", warm: "#4a5a4a", cool: "#3a4a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#000a00", build: "#1e4d38", connect: "#2a3a2a", premium: "#000000", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// NORTH AMERICA
// ─────────────────────────────────────────────────────────────────────────────

// ── Pacific Northwest ─────────────────────────────────────────────────────────
// Pacific NW: cedar red-green — the defining colour of BC/Oregon forests
const PACIFIC_NW_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "pacific-nw-default",
    name: "Cedar Red",
    swatch: ["#2a5a3a", "#7a3a2a", "#4a6a4a", "#4a1a0a", "#8a7a6a", "#3a5a4a"],
    palette: { id: "pacific-nw-default", name: "Cedar Red", tagline: "Cedar · Moss · Rain Grey", story: "", c1: "#2a5a3a", c2: "#7a3a2a", c3: "#4a6a4a", c4: "#4a1a0a", c5: "#8a7a6a", c6: "#3a5a4a", primary: "#2a5a3a", secondary: "#7a3a2a", accent: "#4a6a4a", deep: "#4a1a0a", warm: "#8a7a6a", cool: "#3a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a5a3a", build: "#7a3a2a", connect: "#4a6a4a", premium: "#4a1a0a", inspiration: [] },
  },
  {
    id: "pacific-nw-water",
    name: "Salish Sea",
    swatch: ["#1a4a3a", "#1a5a7a", "#3a7a9a", "#001a2a", "#a0b8c8", "#3a5a5a"],
    palette: { id: "pacific-nw-water", name: "Salish Sea", tagline: "Salish Sea · Pacific · Deep", story: "", c1: "#1a4a3a", c2: "#1a5a7a", c3: "#3a7a9a", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#1a4a3a", secondary: "#1a5a7a", accent: "#3a7a9a", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a3a", build: "#1a5a7a", connect: "#3a7a9a", premium: "#001a2a", inspiration: [] },
  },
  {
    id: "pacific-nw-earth",
    name: "Douglas Fir",
    swatch: ["#1a3a2a", "#5a3a1a", "#7a5a3a", "#2a1a00", "#8a7a6a", "#4a5a4a"],
    palette: { id: "pacific-nw-earth", name: "Douglas Fir", tagline: "Douglas Fir · Bark · Duff", story: "", c1: "#1a3a2a", c2: "#5a3a1a", c3: "#7a5a3a", c4: "#2a1a00", c5: "#8a7a6a", c6: "#4a5a4a", primary: "#1a3a2a", secondary: "#5a3a1a", accent: "#7a5a3a", deep: "#2a1a00", warm: "#8a7a6a", cool: "#4a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a2a", build: "#5a3a1a", connect: "#7a5a3a", premium: "#2a1a00", inspiration: [] },
  },
  {
    id: "pacific-nw-vegetation",
    name: "Forest Moss",
    swatch: ["#0a3a1a", "#2a6a3a", "#4a8a4a", "#001a0a", "#6a8a6a", "#3a6a5a"],
    palette: { id: "pacific-nw-vegetation", name: "Forest Moss", tagline: "Moss · Fern · Old Growth", story: "", c1: "#0a3a1a", c2: "#2a6a3a", c3: "#4a8a4a", c4: "#001a0a", c5: "#6a8a6a", c6: "#3a6a5a", primary: "#0a3a1a", secondary: "#2a6a3a", accent: "#4a8a4a", deep: "#001a0a", warm: "#6a8a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a3a1a", build: "#2a6a3a", connect: "#4a8a4a", premium: "#001a0a", inspiration: [] },
  },
  {
    id: "pacific-nw-dusk",
    name: "Pacific Rain",
    swatch: ["#2a3a2a", "#7a6a3a", "#c8901a", "#3a2a00", "#c8a860", "#5a6a4a"],
    palette: { id: "pacific-nw-dusk", name: "Pacific Rain", tagline: "Rain Amber · Warm · Dusk", story: "", c1: "#2a3a2a", c2: "#7a6a3a", c3: "#c8901a", c4: "#3a2a00", c5: "#c8a860", c6: "#5a6a4a", primary: "#2a3a2a", secondary: "#7a6a3a", accent: "#c8901a", deep: "#3a2a00", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a3a2a", build: "#7a6a3a", connect: "#c8901a", premium: "#3a2a00", inspiration: [] },
  },
  {
    id: "pacific-nw-night",
    name: "Rainforest Night",
    swatch: ["#001a0a", "#1a4a2a", "#1a5a7a", "#000a00", "#5a6a5a", "#3a5a5a"],
    palette: { id: "pacific-nw-night", name: "Rainforest Night", tagline: "Night Forest · Deep · Dark", story: "", c1: "#001a0a", c2: "#1a4a2a", c3: "#1a5a7a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#001a0a", secondary: "#1a4a2a", accent: "#1a5a7a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#1a4a2a", connect: "#1a5a7a", premium: "#000a00", inspiration: [] },
  },
];

// ── California & Southwest ────────────────────────────────────────────────────
// Signature learn: golden hills amber — California's iconic dry summer colour
const CAL_LEARN = "#c8820a";

const CALIFORNIA_SW_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "california-sw-default",
    name: "Golden Hills",
    swatch: [CAL_LEARN, "#b85a2a", "#e8c050", "#7a4a00", "#c8a860", "#3a6a5a"],
    palette: { id: "california-sw-default", name: "Golden Hills", tagline: "Golden Hills · Red Rock · Pacific", story: "", c1: CAL_LEARN, c2: "#b85a2a", c3: "#e8c050", c4: "#7a4a00", c5: "#c8a860", c6: "#3a6a5a", primary: CAL_LEARN, secondary: "#b85a2a", accent: "#e8c050", deep: "#7a4a00", warm: "#c8a860", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: CAL_LEARN, build: "#b85a2a", connect: "#e8c050", premium: "#7a4a00", inspiration: [] },
  },
  {
    id: "california-sw-water",
    name: "Pacific Coast",
    swatch: ["#1a5a3a", "#1a6a8a", "#3a8aaa", "#003a5a", "#a0b8c8", "#3a5a5a"],
    palette: { id: "california-sw-water", name: "Pacific Coast", tagline: "Pacific Ocean · Coast · Deep", story: "", c1: "#1a5a3a", c2: "#1a6a8a", c3: "#3a8aaa", c4: "#003a5a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#1a5a3a", secondary: "#1a6a8a", accent: "#3a8aaa", deep: "#003a5a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a3a", build: "#1a6a8a", connect: "#3a8aaa", premium: "#003a5a", inspiration: [] },
  },
  {
    id: "california-sw-earth",
    name: "Red Rock Canyon",
    swatch: [CAL_LEARN, "#b84a1a", "#9a3a0a", "#6a1a00", "#c8a060", "#5a6a4a"],
    palette: { id: "california-sw-earth", name: "Red Rock Canyon", tagline: "Red Rock · Canyon · Iron", story: "", c1: CAL_LEARN, c2: "#b84a1a", c3: "#9a3a0a", c4: "#6a1a00", c5: "#c8a060", c6: "#5a6a4a", primary: CAL_LEARN, secondary: "#b84a1a", accent: "#9a3a0a", deep: "#6a1a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: CAL_LEARN, build: "#b84a1a", connect: "#9a3a0a", premium: "#6a1a00", inspiration: [] },
  },
  {
    id: "california-sw-vegetation",
    name: "Chaparral Sage",
    swatch: ["#2a5a2a", "#6a9a4a", "#c8820a", "#2a4a0a", "#8a9a6a", "#4a6a5a"],
    palette: { id: "california-sw-vegetation", name: "Chaparral Sage", tagline: "Sage · Chaparral · Scrub", story: "", c1: "#2a5a2a", c2: "#6a9a4a", c3: "#c8820a", c4: "#2a4a0a", c5: "#8a9a6a", c6: "#4a6a5a", primary: "#2a5a2a", secondary: "#6a9a4a", accent: "#c8820a", deep: "#2a4a0a", warm: "#8a9a6a", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a5a2a", build: "#6a9a4a", connect: "#c8820a", premium: "#2a4a0a", inspiration: [] },
  },
  {
    id: "california-sw-dusk",
    name: "Joshua Tree",
    swatch: [CAL_LEARN, "#c87a1a", "#e8a030", "#8a4a00", "#c8a060", "#5a6a4a"],
    palette: { id: "california-sw-dusk", name: "Joshua Tree", tagline: "Joshua Tree · Desert Amber · Warm", story: "", c1: CAL_LEARN, c2: "#c87a1a", c3: "#e8a030", c4: "#8a4a00", c5: "#c8a060", c6: "#5a6a4a", primary: CAL_LEARN, secondary: "#c87a1a", accent: "#e8a030", deep: "#8a4a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: CAL_LEARN, build: "#c87a1a", connect: "#e8a030", premium: "#8a4a00", inspiration: [] },
  },
  {
    id: "california-sw-night",
    name: "Desert Night",
    swatch: ["#0a1a0a", "#c8820a", "#b84a1a", "#000a00", "#5a6a4a", "#3a5a4a"],
    palette: { id: "california-sw-night", name: "Desert Night", tagline: "Desert Stars · Gold · Red Night", story: "", c1: "#0a1a0a", c2: "#c8820a", c3: "#b84a1a", c4: "#000a00", c5: "#5a6a4a", c6: "#3a5a4a", primary: "#0a1a0a", secondary: "#c8820a", accent: "#b84a1a", deep: "#000a00", warm: "#5a6a4a", cool: "#3a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a1a0a", build: "#c8820a", connect: "#b84a1a", premium: "#000a00", inspiration: [] },
  },
];

// ── Rocky Mountain ────────────────────────────────────────────────────────────
// Rocky Mountain: alpine forest green — authentic
const ROCKY_MOUNTAIN_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "rocky-mountain-default",
    name: "Alpine Aspen",
    swatch: ["#1a4a2a", "#c8a03a", "#5a7a4a", "#6a5a00", "#b8a860", "#3a6a5a"],
    palette: { id: "rocky-mountain-default", name: "Alpine Aspen", tagline: "Aspen Gold · Big Sky · Granite", story: "", c1: "#1a4a2a", c2: "#c8a03a", c3: "#5a7a4a", c4: "#6a5a00", c5: "#b8a860", c6: "#3a6a5a", primary: "#1a4a2a", secondary: "#c8a03a", accent: "#5a7a4a", deep: "#6a5a00", warm: "#b8a860", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#c8a03a", connect: "#5a7a4a", premium: "#6a5a00", inspiration: [] },
  },
  {
    id: "rocky-mountain-water",
    name: "Big Sky Montana",
    swatch: ["#1a3a3a", "#3a6a8a", "#5a8aaa", "#001a2a", "#a0b8c8", "#3a5a5a"],
    palette: { id: "rocky-mountain-water", name: "Big Sky Montana", tagline: "Big Sky · Mountain Lake · Blue", story: "", c1: "#1a3a3a", c2: "#3a6a8a", c3: "#5a8aaa", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#1a3a3a", secondary: "#3a6a8a", accent: "#5a8aaa", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a3a", build: "#3a6a8a", connect: "#5a8aaa", premium: "#001a2a", inspiration: [] },
  },
  {
    id: "rocky-mountain-earth",
    name: "Granite Peak",
    swatch: ["#2a3a2a", "#5a5a5a", "#7a7a6a", "#1a1a1a", "#8a8a8a", "#4a5a5a"],
    palette: { id: "rocky-mountain-earth", name: "Granite Peak", tagline: "Granite · Slate · Stone", story: "", c1: "#2a3a2a", c2: "#5a5a5a", c3: "#7a7a6a", c4: "#1a1a1a", c5: "#8a8a8a", c6: "#4a5a5a", primary: "#2a3a2a", secondary: "#5a5a5a", accent: "#7a7a6a", deep: "#1a1a1a", warm: "#8a8a8a", cool: "#4a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a3a2a", build: "#5a5a5a", connect: "#7a7a6a", premium: "#1a1a1a", inspiration: [] },
  },
  {
    id: "rocky-mountain-vegetation",
    name: "Lodgepole Pine",
    swatch: ["#0a3a1a", "#2a6a3a", "#4a8a4a", "#001a0a", "#6a8a6a", "#3a6a5a"],
    palette: { id: "rocky-mountain-vegetation", name: "Lodgepole Pine", tagline: "Lodgepole · Spruce · Alpine", story: "", c1: "#0a3a1a", c2: "#2a6a3a", c3: "#4a8a4a", c4: "#001a0a", c5: "#6a8a6a", c6: "#3a6a5a", primary: "#0a3a1a", secondary: "#2a6a3a", accent: "#4a8a4a", deep: "#001a0a", warm: "#6a8a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a3a1a", build: "#2a6a3a", connect: "#4a8a4a", premium: "#001a0a", inspiration: [] },
  },
  {
    id: "rocky-mountain-dusk",
    name: "Snowmelt Amber",
    swatch: ["#1a3a2a", "#c8901a", "#e8b030", "#7a5a00", "#c8a860", "#5a6a4a"],
    palette: { id: "rocky-mountain-dusk", name: "Snowmelt Amber", tagline: "Snowmelt · Amber · Alpine Glow", story: "", c1: "#1a3a2a", c2: "#c8901a", c3: "#e8b030", c4: "#7a5a00", c5: "#c8a860", c6: "#5a6a4a", primary: "#1a3a2a", secondary: "#c8901a", accent: "#e8b030", deep: "#7a5a00", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a2a", build: "#c8901a", connect: "#e8b030", premium: "#7a5a00", inspiration: [] },
  },
  {
    id: "rocky-mountain-night",
    name: "Alpine Night",
    swatch: ["#001a0a", "#1a4a2a", "#3a6a8a", "#000a00", "#5a6a5a", "#3a5a5a"],
    palette: { id: "rocky-mountain-night", name: "Alpine Night", tagline: "Alpine Stars · Dark · Deep", story: "", c1: "#001a0a", c2: "#1a4a2a", c3: "#3a6a8a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#001a0a", secondary: "#1a4a2a", accent: "#3a6a8a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#1a4a2a", connect: "#3a6a8a", premium: "#000a00", inspiration: [] },
  },
];

// ── Great Plains ──────────────────────────────────────────────────────────────
// Great Plains: prairie sage green — authentic
const GREAT_PLAINS_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "great-plains-default",
    name: "Prairie Gold",
    swatch: ["#3a5a2a", "#c8a03a", "#8a6a2a", "#5a4a00", "#b8a860", "#4a6a5a"],
    palette: { id: "great-plains-default", name: "Prairie Gold", tagline: "Prairie Gold · Big Sky · Mesa", story: "", c1: "#3a5a2a", c2: "#c8a03a", c3: "#8a6a2a", c4: "#5a4a00", c5: "#b8a860", c6: "#4a6a5a", primary: "#3a5a2a", secondary: "#c8a03a", accent: "#8a6a2a", deep: "#5a4a00", warm: "#b8a860", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#3a5a2a", build: "#c8a03a", connect: "#8a6a2a", premium: "#5a4a00", inspiration: [] },
  },
  {
    id: "great-plains-water",
    name: "Big Sky Blue",
    swatch: ["#2a4a3a", "#3a6a8a", "#5a8aaa", "#0a2a3a", "#a0b8c8", "#3a5a5a"],
    palette: { id: "great-plains-water", name: "Big Sky Blue", tagline: "Big Sky · River · Horizon", story: "", c1: "#2a4a3a", c2: "#3a6a8a", c3: "#5a8aaa", c4: "#0a2a3a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#2a4a3a", secondary: "#3a6a8a", accent: "#5a8aaa", deep: "#0a2a3a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a4a3a", build: "#3a6a8a", connect: "#5a8aaa", premium: "#0a2a3a", inspiration: [] },
  },
  {
    id: "great-plains-earth",
    name: "Mesa Red",
    swatch: ["#3a4a2a", "#b85a2a", "#c8a03a", "#6a2a00", "#c8a060", "#5a6a4a"],
    palette: { id: "great-plains-earth", name: "Mesa Red", tagline: "Mesa Red · Ochre · Dust", story: "", c1: "#3a4a2a", c2: "#b85a2a", c3: "#c8a03a", c4: "#6a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: "#3a4a2a", secondary: "#b85a2a", accent: "#c8a03a", deep: "#6a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#3a4a2a", build: "#b85a2a", connect: "#c8a03a", premium: "#6a2a00", inspiration: [] },
  },
  {
    id: "great-plains-vegetation",
    name: "Dust & Sage",
    swatch: ["#2a4a2a", "#5a7a4a", "#7a9a5a", "#1a2a0a", "#8a9a6a", "#3a6a5a"],
    palette: { id: "great-plains-vegetation", name: "Dust & Sage", tagline: "Sage · Juniper · Prairie Green", story: "", c1: "#2a4a2a", c2: "#5a7a4a", c3: "#7a9a5a", c4: "#1a2a0a", c5: "#8a9a6a", c6: "#3a6a5a", primary: "#2a4a2a", secondary: "#5a7a4a", accent: "#7a9a5a", deep: "#1a2a0a", warm: "#8a9a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a4a2a", build: "#5a7a4a", connect: "#7a9a5a", premium: "#1a2a0a", inspiration: [] },
  },
  {
    id: "great-plains-dusk",
    name: "Plains Sunset",
    swatch: ["#2a3a1a", "#c87a2a", "#e8a030", "#7a3a00", "#c8a060", "#5a6a4a"],
    palette: { id: "great-plains-dusk", name: "Plains Sunset", tagline: "Plains Sunset · Amber · Fire", story: "", c1: "#2a3a1a", c2: "#c87a2a", c3: "#e8a030", c4: "#7a3a00", c5: "#c8a060", c6: "#5a6a4a", primary: "#2a3a1a", secondary: "#c87a2a", accent: "#e8a030", deep: "#7a3a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a3a1a", build: "#c87a2a", connect: "#e8a030", premium: "#7a3a00", inspiration: [] },
  },
  {
    id: "great-plains-night",
    name: "Prairie Night",
    swatch: ["#0a1a0a", "#3a5a2a", "#3a6a8a", "#000a00", "#5a6a5a", "#3a5a5a"],
    palette: { id: "great-plains-night", name: "Prairie Night", tagline: "Prairie Stars · Dark · Deep", story: "", c1: "#0a1a0a", c2: "#3a5a2a", c3: "#3a6a8a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#0a1a0a", secondary: "#3a5a2a", accent: "#3a6a8a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a1a0a", build: "#3a5a2a", connect: "#3a6a8a", premium: "#000a00", inspiration: [] },
  },
];

// ── Eastern Seaboard ──────────────────────────────────────────────────────────
// Eastern Seaboard: forest green — authentic Appalachian/New England
const EASTERN_SEABOARD_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "eastern-seaboard-default",
    name: "Autumn Maple",
    swatch: ["#2a5a3a", "#b85a2a", "#8a6a3a", "#5a2a00", "#a08a6a", "#3a5a5a"],
    palette: { id: "eastern-seaboard-default", name: "Autumn Maple", tagline: "Autumn Maple · Granite · Atlantic", story: "", c1: "#2a5a3a", c2: "#b85a2a", c3: "#8a6a3a", c4: "#5a2a00", c5: "#a08a6a", c6: "#3a5a5a", primary: "#2a5a3a", secondary: "#b85a2a", accent: "#8a6a3a", deep: "#5a2a00", warm: "#a08a6a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a5a3a", build: "#b85a2a", connect: "#8a6a3a", premium: "#5a2a00", inspiration: [] },
  },
  {
    id: "eastern-seaboard-water",
    name: "Atlantic Blue",
    swatch: ["#1a4a3a", "#2a5a7a", "#4a7a9a", "#001a2a", "#a0b8c8", "#3a5a5a"],
    palette: { id: "eastern-seaboard-water", name: "Atlantic Blue", tagline: "Atlantic · Maritime · Deep", story: "", c1: "#1a4a3a", c2: "#2a5a7a", c3: "#4a7a9a", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#1a4a3a", secondary: "#2a5a7a", accent: "#4a7a9a", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a3a", build: "#2a5a7a", connect: "#4a7a9a", premium: "#001a2a", inspiration: [] },
  },
  {
    id: "eastern-seaboard-earth",
    name: "Granite & Pine",
    swatch: ["#1a4a2a", "#5a6a5a", "#7a8a7a", "#1a2a1a", "#8a9a8a", "#4a5a5a"],
    palette: { id: "eastern-seaboard-earth", name: "Granite & Pine", tagline: "Granite · Slate · Stone", story: "", c1: "#1a4a2a", c2: "#5a6a5a", c3: "#7a8a7a", c4: "#1a2a1a", c5: "#8a9a8a", c6: "#4a5a5a", primary: "#1a4a2a", secondary: "#5a6a5a", accent: "#7a8a7a", deep: "#1a2a1a", warm: "#8a9a8a", cool: "#4a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#5a6a5a", connect: "#7a8a7a", premium: "#1a2a1a", inspiration: [] },
  },
  {
    id: "eastern-seaboard-vegetation",
    name: "Appalachian",
    swatch: ["#0a3a1a", "#2a6a3a", "#4a8a5a", "#001a0a", "#6a8a6a", "#3a6a5a"],
    palette: { id: "eastern-seaboard-vegetation", name: "Appalachian", tagline: "Appalachian · Hardwood · Ridge", story: "", c1: "#0a3a1a", c2: "#2a6a3a", c3: "#4a8a5a", c4: "#001a0a", c5: "#6a8a6a", c6: "#3a6a5a", primary: "#0a3a1a", secondary: "#2a6a3a", accent: "#4a8a5a", deep: "#001a0a", warm: "#6a8a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a3a1a", build: "#2a6a3a", connect: "#4a8a5a", premium: "#001a0a", inspiration: [] },
  },
  {
    id: "eastern-seaboard-dusk",
    name: "Fall Foliage",
    swatch: ["#1a3a2a", "#c86a2a", "#e8901a", "#7a2a00", "#c8a060", "#5a6a4a"],
    palette: { id: "eastern-seaboard-dusk", name: "Fall Foliage", tagline: "Fall Amber · Maple Fire · Warm", story: "", c1: "#1a3a2a", c2: "#c86a2a", c3: "#e8901a", c4: "#7a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: "#1a3a2a", secondary: "#c86a2a", accent: "#e8901a", deep: "#7a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a2a", build: "#c86a2a", connect: "#e8901a", premium: "#7a2a00", inspiration: [] },
  },
  {
    id: "eastern-seaboard-night",
    name: "Winter Birch",
    swatch: ["#001a0a", "#2a5a3a", "#2a5a7a", "#000a00", "#5a6a5a", "#3a5a5a"],
    palette: { id: "eastern-seaboard-night", name: "Winter Birch", tagline: "Winter Dark · Birch · Night", story: "", c1: "#001a0a", c2: "#2a5a3a", c3: "#2a5a7a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#001a0a", secondary: "#2a5a3a", accent: "#2a5a7a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#2a5a3a", connect: "#2a5a7a", premium: "#000a00", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// ASIA & TROPICS
// ─────────────────────────────────────────────────────────────────────────────

// ── Tropical Monsoon ──────────────────────────────────────────────────────────
// Signature learn: temple gold — SE Asian temple and spice tones
const TROPICAL_MONSOON_LEARN = "#c8920a";

const TROPICAL_MONSOON_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "tropical-monsoon-default",
    name: "Temple Gold",
    swatch: [TROPICAL_MONSOON_LEARN, "#3a7a4a", "#e8c050", "#7a5a00", "#c8b860", "#4a6a5a"],
    palette: { id: "tropical-monsoon-default", name: "Temple Gold", tagline: "Temple Gold · Jungle · Monsoon", story: "", c1: TROPICAL_MONSOON_LEARN, c2: "#3a7a4a", c3: "#e8c050", c4: "#7a5a00", c5: "#c8b860", c6: "#4a6a5a", primary: TROPICAL_MONSOON_LEARN, secondary: "#3a7a4a", accent: "#e8c050", deep: "#7a5a00", warm: "#c8b860", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: TROPICAL_MONSOON_LEARN, build: "#3a7a4a", connect: "#e8c050", premium: "#7a5a00", inspiration: [] },
  },
  {
    id: "tropical-monsoon-water",
    name: "Monsoon Sky",
    swatch: [TROPICAL_MONSOON_LEARN, "#2a5a7a", "#4a7a9a", "#001a2a", "#a0b8c8", "#3a5a5a"],
    palette: { id: "tropical-monsoon-water", name: "Monsoon Sky", tagline: "Monsoon Sky · Rain · Deep", story: "", c1: TROPICAL_MONSOON_LEARN, c2: "#2a5a7a", c3: "#4a7a9a", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: TROPICAL_MONSOON_LEARN, secondary: "#2a5a7a", accent: "#4a7a9a", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: TROPICAL_MONSOON_LEARN, build: "#2a5a7a", connect: "#4a7a9a", premium: "#001a2a", inspiration: [] },
  },
  {
    id: "tropical-monsoon-earth",
    name: "Spice Market",
    swatch: [TROPICAL_MONSOON_LEARN, "#c85a1a", "#e8c050", "#7a2a00", "#c8a060", "#5a6a4a"],
    palette: { id: "tropical-monsoon-earth", name: "Spice Market", tagline: "Spice · Terracotta · Ochre", story: "", c1: TROPICAL_MONSOON_LEARN, c2: "#c85a1a", c3: "#e8c050", c4: "#7a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: TROPICAL_MONSOON_LEARN, secondary: "#c85a1a", accent: "#e8c050", deep: "#7a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: TROPICAL_MONSOON_LEARN, build: "#c85a1a", connect: "#e8c050", premium: "#7a2a00", inspiration: [] },
  },
  {
    id: "tropical-monsoon-vegetation",
    name: "Jungle Canopy",
    swatch: ["#002a0a", "#0a5a2a", "#1a7a4a", "#001a00", "#4a7a4a", "#2a5a3a"],
    palette: { id: "tropical-monsoon-vegetation", name: "Jungle Canopy", tagline: "Jungle · Canopy · Dense Green", story: "", c1: "#002a0a", c2: "#0a5a2a", c3: "#1a7a4a", c4: "#001a00", c5: "#4a7a4a", c6: "#2a5a3a", primary: "#002a0a", secondary: "#0a5a2a", accent: "#1a7a4a", deep: "#001a00", warm: "#4a7a4a", cool: "#2a5a3a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#002a0a", build: "#0a5a2a", connect: "#1a7a4a", premium: "#001a00", inspiration: [] },
  },
  {
    id: "tropical-monsoon-dusk",
    name: "Lotus & Mist",
    swatch: [TROPICAL_MONSOON_LEARN, "#c8701a", "#e8901a", "#7a3a00", "#c8a060", "#5a6a4a"],
    palette: { id: "tropical-monsoon-dusk", name: "Lotus & Mist", tagline: "Lotus · Amber · Warm Dusk", story: "", c1: TROPICAL_MONSOON_LEARN, c2: "#c8701a", c3: "#e8901a", c4: "#7a3a00", c5: "#c8a060", c6: "#5a6a4a", primary: TROPICAL_MONSOON_LEARN, secondary: "#c8701a", accent: "#e8901a", deep: "#7a3a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: TROPICAL_MONSOON_LEARN, build: "#c8701a", connect: "#e8901a", premium: "#7a3a00", inspiration: [] },
  },
  {
    id: "tropical-monsoon-night",
    name: "Jungle Night",
    swatch: ["#001a00", "#0a5a2a", "#c8920a", "#000a00", "#4a5a4a", "#3a5a3a"],
    palette: { id: "tropical-monsoon-night", name: "Jungle Night", tagline: "Night Jungle · Deep · Gold", story: "", c1: "#001a00", c2: "#0a5a2a", c3: "#c8920a", c4: "#000a00", c5: "#4a5a4a", c6: "#3a5a3a", primary: "#001a00", secondary: "#0a5a2a", accent: "#c8920a", deep: "#000a00", warm: "#4a5a4a", cool: "#3a5a3a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a00", build: "#0a5a2a", connect: "#c8920a", premium: "#000a00", inspiration: [] },
  },
];

// ── Indian Subcontinent ───────────────────────────────────────────────────────
// Signature learn: Rajasthan ochre — warm spice and desert tones
const INDIA_LEARN = "#c87a1a";

const INDIAN_SUBCONTINENT_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "indian-subcontinent-default",
    name: "Rajasthan Ochre",
    swatch: [INDIA_LEARN, "#3a7a4a", "#e8a050", "#7a4a00", "#c8a060", "#4a6a5a"],
    palette: { id: "indian-subcontinent-default", name: "Rajasthan Ochre", tagline: "Rajasthan · Kerala · Himalaya", story: "", c1: INDIA_LEARN, c2: "#3a7a4a", c3: "#e8a050", c4: "#7a4a00", c5: "#c8a060", c6: "#4a6a5a", primary: INDIA_LEARN, secondary: "#3a7a4a", accent: "#e8a050", deep: "#7a4a00", warm: "#c8a060", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: INDIA_LEARN, build: "#3a7a4a", connect: "#e8a050", premium: "#7a4a00", inspiration: [] },
  },
  {
    id: "indian-subcontinent-water",
    name: "Himalayan Slate",
    swatch: [INDIA_LEARN, "#3a5a7a", "#5a7a9a", "#001a2a", "#a0b8c8", "#3a5a5a"],
    palette: { id: "indian-subcontinent-water", name: "Himalayan Slate", tagline: "Himalayan Lake · Slate · Blue", story: "", c1: INDIA_LEARN, c2: "#3a5a7a", c3: "#5a7a9a", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: INDIA_LEARN, secondary: "#3a5a7a", accent: "#5a7a9a", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: INDIA_LEARN, build: "#3a5a7a", connect: "#5a7a9a", premium: "#001a2a", inspiration: [] },
  },
  {
    id: "indian-subcontinent-earth",
    name: "Saffron & Spice",
    swatch: [INDIA_LEARN, "#c85a1a", "#e8a050", "#7a2a00", "#c8a060", "#5a6a4a"],
    palette: { id: "indian-subcontinent-earth", name: "Saffron & Spice", tagline: "Saffron · Turmeric · Spice", story: "", c1: INDIA_LEARN, c2: "#c85a1a", c3: "#e8a050", c4: "#7a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: INDIA_LEARN, secondary: "#c85a1a", accent: "#e8a050", deep: "#7a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: INDIA_LEARN, build: "#c85a1a", connect: "#e8a050", premium: "#7a2a00", inspiration: [] },
  },
  {
    id: "indian-subcontinent-vegetation",
    name: "Kerala Green",
    swatch: ["#002a0a", "#0a5a2a", "#2a7a4a", "#001a00", "#4a7a4a", "#2a5a3a"],
    palette: { id: "indian-subcontinent-vegetation", name: "Kerala Green", tagline: "Kerala · Backwater · Lush", story: "", c1: "#002a0a", c2: "#0a5a2a", c3: "#2a7a4a", c4: "#001a00", c5: "#4a7a4a", c6: "#2a5a3a", primary: "#002a0a", secondary: "#0a5a2a", accent: "#2a7a4a", deep: "#001a00", warm: "#4a7a4a", cool: "#2a5a3a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#002a0a", build: "#0a5a2a", connect: "#2a7a4a", premium: "#001a00", inspiration: [] },
  },
  {
    id: "indian-subcontinent-dusk",
    name: "Jaipur Dusk",
    swatch: [INDIA_LEARN, "#c8601a", "#e8801a", "#7a2a00", "#c8a060", "#5a6a4a"],
    palette: { id: "indian-subcontinent-dusk", name: "Jaipur Dusk", tagline: "Jaipur Sunset · Amber · Warm", story: "", c1: INDIA_LEARN, c2: "#c8601a", c3: "#e8801a", c4: "#7a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: INDIA_LEARN, secondary: "#c8601a", accent: "#e8801a", deep: "#7a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: INDIA_LEARN, build: "#c8601a", connect: "#e8801a", premium: "#7a2a00", inspiration: [] },
  },
  {
    id: "indian-subcontinent-night",
    name: "Monsoon Night",
    swatch: ["#001a00", "#0a5a2a", "#c87a1a", "#000a00", "#4a5a4a", "#3a5a3a"],
    palette: { id: "indian-subcontinent-night", name: "Monsoon Night", tagline: "Monsoon Dark · Green · Gold", story: "", c1: "#001a00", c2: "#0a5a2a", c3: "#c87a1a", c4: "#000a00", c5: "#4a5a4a", c6: "#3a5a3a", primary: "#001a00", secondary: "#0a5a2a", accent: "#c87a1a", deep: "#000a00", warm: "#4a5a4a", cool: "#3a5a3a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a00", build: "#0a5a2a", connect: "#c87a1a", premium: "#000a00", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// AFRICA
// ─────────────────────────────────────────────────────────────────────────────

// ── Savanna (East & Tropical Africa) ─────────────────────────────────────────
// Signature learn: acacia gold — the defining colour of the African savanna
const SAVANNA_LEARN = "#c8920a";

const SAVANNA_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "savanna-default",
    name: "Acacia Gold",
    swatch: [SAVANNA_LEARN, "#b85a2a", "#e8c050", "#7a4a00", "#c8a860", "#4a6a5a"],
    palette: { id: "savanna-default", name: "Acacia Gold", tagline: "Acacia Gold · Laterite · Big Sky", story: "", c1: SAVANNA_LEARN, c2: "#b85a2a", c3: "#e8c050", c4: "#7a4a00", c5: "#c8a860", c6: "#4a6a5a", primary: SAVANNA_LEARN, secondary: "#b85a2a", accent: "#e8c050", deep: "#7a4a00", warm: "#c8a860", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: SAVANNA_LEARN, build: "#b85a2a", connect: "#e8c050", premium: "#7a4a00", inspiration: [] },
  },
  {
    id: "savanna-water",
    name: "Rift Valley",
    swatch: [SAVANNA_LEARN, "#2a6a7a", "#4a8a9a", "#001a2a", "#a0b8c8", "#3a5a5a"],
    palette: { id: "savanna-water", name: "Rift Valley", tagline: "Rift Valley Lake · Sky · Blue", story: "", c1: SAVANNA_LEARN, c2: "#2a6a7a", c3: "#4a8a9a", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: SAVANNA_LEARN, secondary: "#2a6a7a", accent: "#4a8a9a", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: SAVANNA_LEARN, build: "#2a6a7a", connect: "#4a8a9a", premium: "#001a2a", inspiration: [] },
  },
  {
    id: "savanna-earth",
    name: "Laterite Red",
    swatch: [SAVANNA_LEARN, "#b84a1a", "#e8c050", "#6a1a00", "#c8a060", "#5a6a4a"],
    palette: { id: "savanna-earth", name: "Laterite Red", tagline: "Laterite · Red Soil · Ochre", story: "", c1: SAVANNA_LEARN, c2: "#b84a1a", c3: "#e8c050", c4: "#6a1a00", c5: "#c8a060", c6: "#5a6a4a", primary: SAVANNA_LEARN, secondary: "#b84a1a", accent: "#e8c050", deep: "#6a1a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: SAVANNA_LEARN, build: "#b84a1a", connect: "#e8c050", premium: "#6a1a00", inspiration: [] },
  },
  {
    id: "savanna-vegetation",
    name: "Savanna Green",
    swatch: ["#0a3a1a", "#2a6a2a", "#4a8a3a", "#001a00", "#6a8a6a", "#3a6a5a"],
    palette: { id: "savanna-vegetation", name: "Savanna Green", tagline: "Wet Season · Grass · Canopy", story: "", c1: "#0a3a1a", c2: "#2a6a2a", c3: "#4a8a3a", c4: "#001a00", c5: "#6a8a6a", c6: "#3a6a5a", primary: "#0a3a1a", secondary: "#2a6a2a", accent: "#4a8a3a", deep: "#001a00", warm: "#6a8a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a3a1a", build: "#2a6a2a", connect: "#4a8a3a", premium: "#001a00", inspiration: [] },
  },
  {
    id: "savanna-dusk",
    name: "Savanna Dusk",
    swatch: [SAVANNA_LEARN, "#c87a2a", "#e8a030", "#7a3a00", "#c8a060", "#5a6a4a"],
    palette: { id: "savanna-dusk", name: "Savanna Dusk", tagline: "Dusk · Amber · Acacia Silhouette", story: "", c1: SAVANNA_LEARN, c2: "#c87a2a", c3: "#e8a030", c4: "#7a3a00", c5: "#c8a060", c6: "#5a6a4a", primary: SAVANNA_LEARN, secondary: "#c87a2a", accent: "#e8a030", deep: "#7a3a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: SAVANNA_LEARN, build: "#c87a2a", connect: "#e8a030", premium: "#7a3a00", inspiration: [] },
  },
  {
    id: "savanna-night",
    name: "Baobab Night",
    swatch: ["#001a00", "#1a5a2a", "#c8920a", "#000a00", "#4a5a4a", "#3a5a3a"],
    palette: { id: "savanna-night", name: "Baobab Night", tagline: "Baobab · Starfield · Dark", story: "", c1: "#001a00", c2: "#1a5a2a", c3: "#c8920a", c4: "#000a00", c5: "#4a5a4a", c6: "#3a5a3a", primary: "#001a00", secondary: "#1a5a2a", accent: "#c8920a", deep: "#000a00", warm: "#4a5a4a", cool: "#3a5a3a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a00", build: "#1a5a2a", connect: "#c8920a", premium: "#000a00", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// LATIN AMERICA
// ─────────────────────────────────────────────────────────────────────────────

// ── Andes & Amazon ────────────────────────────────────────────────────────────
// Signature learn: Andean earth terracotta — Inca stone and clay
const ANDES_LEARN = "#b85a2a";

const ANDES_AMAZON_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "andes-amazon-default",
    name: "Andean Earth",
    swatch: [ANDES_LEARN, "#2a7a5a", "#e8a050", "#6a2a00", "#c8a060", "#4a6a5a"],
    palette: { id: "andes-amazon-default", name: "Andean Earth", tagline: "Andean Earth · Jungle · Condor", story: "", c1: ANDES_LEARN, c2: "#2a7a5a", c3: "#e8a050", c4: "#6a2a00", c5: "#c8a060", c6: "#4a6a5a", primary: ANDES_LEARN, secondary: "#2a7a5a", accent: "#e8a050", deep: "#6a2a00", warm: "#c8a060", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: ANDES_LEARN, build: "#2a7a5a", connect: "#e8a050", premium: "#6a2a00", inspiration: [] },
  },
  {
    id: "andes-amazon-water",
    name: "Condor Sky",
    swatch: [ANDES_LEARN, "#1a5a8a", "#3a7aaa", "#001a3a", "#a0b8d0", "#3a5a5a"],
    palette: { id: "andes-amazon-water", name: "Condor Sky", tagline: "Condor Sky · Altitude · Blue", story: "", c1: ANDES_LEARN, c2: "#1a5a8a", c3: "#3a7aaa", c4: "#001a3a", c5: "#a0b8d0", c6: "#3a5a5a", primary: ANDES_LEARN, secondary: "#1a5a8a", accent: "#3a7aaa", deep: "#001a3a", warm: "#a0b8d0", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: ANDES_LEARN, build: "#1a5a8a", connect: "#3a7aaa", premium: "#001a3a", inspiration: [] },
  },
  {
    id: "andes-amazon-earth",
    name: "Inca Gold",
    swatch: [ANDES_LEARN, "#c8920a", "#e8c050", "#6a4a00", "#c8b860", "#5a6a4a"],
    palette: { id: "andes-amazon-earth", name: "Inca Gold", tagline: "Inca Gold · Terracotta · Stone", story: "", c1: ANDES_LEARN, c2: "#c8920a", c3: "#e8c050", c4: "#6a4a00", c5: "#c8b860", c6: "#5a6a4a", primary: ANDES_LEARN, secondary: "#c8920a", accent: "#e8c050", deep: "#6a4a00", warm: "#c8b860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: ANDES_LEARN, build: "#c8920a", connect: "#e8c050", premium: "#6a4a00", inspiration: [] },
  },
  {
    id: "andes-amazon-vegetation",
    name: "Amazon Jungle",
    swatch: ["#002a0a", "#0a5a2a", "#1a7a4a", "#001a00", "#4a7a4a", "#2a5a3a"],
    palette: { id: "andes-amazon-vegetation", name: "Amazon Jungle", tagline: "Amazon · Rainforest · Dense", story: "", c1: "#002a0a", c2: "#0a5a2a", c3: "#1a7a4a", c4: "#001a00", c5: "#4a7a4a", c6: "#2a5a3a", primary: "#002a0a", secondary: "#0a5a2a", accent: "#1a7a4a", deep: "#001a00", warm: "#4a7a4a", cool: "#2a5a3a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#002a0a", build: "#0a5a2a", connect: "#1a7a4a", premium: "#001a00", inspiration: [] },
  },
  {
    id: "andes-amazon-dusk",
    name: "Carnival Dusk",
    swatch: [ANDES_LEARN, "#c8601a", "#e8801a", "#7a2a00", "#c8a060", "#5a6a4a"],
    palette: { id: "andes-amazon-dusk", name: "Carnival Dusk", tagline: "Carnival · Amber · Warm Dusk", story: "", c1: ANDES_LEARN, c2: "#c8601a", c3: "#e8801a", c4: "#7a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: ANDES_LEARN, secondary: "#c8601a", accent: "#e8801a", deep: "#7a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: ANDES_LEARN, build: "#c8601a", connect: "#e8801a", premium: "#7a2a00", inspiration: [] },
  },
  {
    id: "andes-amazon-night",
    name: "Amazon Night",
    swatch: ["#001a00", "#0a5a2a", "#b85a2a", "#000a00", "#4a5a4a", "#3a5a3a"],
    palette: { id: "andes-amazon-night", name: "Amazon Night", tagline: "Night Jungle · Deep · Dark", story: "", c1: "#001a00", c2: "#0a5a2a", c3: "#b85a2a", c4: "#000a00", c5: "#4a5a4a", c6: "#3a5a3a", primary: "#001a00", secondary: "#0a5a2a", accent: "#b85a2a", deep: "#000a00", warm: "#4a5a4a", cool: "#3a5a3a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a00", build: "#0a5a2a", connect: "#b85a2a", premium: "#000a00", inspiration: [] },
  },
];

// ── Patagonia ─────────────────────────────────────────────────────────────────
// Patagonia: glacier blue — authentic
const PATAGONIA_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "patagonia-default",
    name: "Glacier Blue",
    swatch: ["#1a3a4a", "#2a6a8a", "#4a8aaa", "#001a2a", "#7a8a9a", "#3a5a6a"],
    palette: { id: "patagonia-default", name: "Glacier Blue", tagline: "Glacier · Wind Steppe · Condor", story: "", c1: "#1a3a4a", c2: "#2a6a8a", c3: "#4a8aaa", c4: "#001a2a", c5: "#7a8a9a", c6: "#3a5a6a", primary: "#1a3a4a", secondary: "#2a6a8a", accent: "#4a8aaa", deep: "#001a2a", warm: "#7a8a9a", cool: "#3a5a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a4a", build: "#2a6a8a", connect: "#4a8aaa", premium: "#001a2a", inspiration: [] },
  },
  {
    id: "patagonia-water",
    name: "Torres del Paine",
    swatch: ["#0a2a3a", "#0a5a7a", "#2a7a9a", "#000a1a", "#5a7a8a", "#3a5a5a"],
    palette: { id: "patagonia-water", name: "Torres del Paine", tagline: "Torres · Lake · Deep Blue", story: "", c1: "#0a2a3a", c2: "#0a5a7a", c3: "#2a7a9a", c4: "#000a1a", c5: "#5a7a8a", c6: "#3a5a5a", primary: "#0a2a3a", secondary: "#0a5a7a", accent: "#2a7a9a", deep: "#000a1a", warm: "#5a7a8a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a2a3a", build: "#0a5a7a", connect: "#2a7a9a", premium: "#000a1a", inspiration: [] },
  },
  {
    id: "patagonia-earth",
    name: "Wind Steppe",
    swatch: ["#2a3a2a", "#8a7a4a", "#6a6a5a", "#3a2a1a", "#a08a6a", "#5a6a4a"],
    palette: { id: "patagonia-earth", name: "Wind Steppe", tagline: "Steppe · Ochre · Wind", story: "", c1: "#2a3a2a", c2: "#8a7a4a", c3: "#6a6a5a", c4: "#3a2a1a", c5: "#a08a6a", c6: "#5a6a4a", primary: "#2a3a2a", secondary: "#8a7a4a", accent: "#6a6a5a", deep: "#3a2a1a", warm: "#a08a6a", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a3a2a", build: "#8a7a4a", connect: "#6a6a5a", premium: "#3a2a1a", inspiration: [] },
  },
  {
    id: "patagonia-vegetation",
    name: "Lenga Beech",
    swatch: ["#1a3a2a", "#3a6a4a", "#5a8a6a", "#001a1a", "#6a8a7a", "#3a6a5a"],
    palette: { id: "patagonia-vegetation", name: "Lenga Beech", tagline: "Lenga Beech · Forest · Green", story: "", c1: "#1a3a2a", c2: "#3a6a4a", c3: "#5a8a6a", c4: "#001a1a", c5: "#6a8a7a", c6: "#3a6a5a", primary: "#1a3a2a", secondary: "#3a6a4a", accent: "#5a8a6a", deep: "#001a1a", warm: "#6a8a7a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a2a", build: "#3a6a4a", connect: "#5a8a6a", premium: "#001a1a", inspiration: [] },
  },
  {
    id: "patagonia-dusk",
    name: "Tierra del Fuego",
    swatch: ["#1a2a2a", "#8a5a2a", "#c8801a", "#4a2a00", "#c8a860", "#5a6a4a"],
    palette: { id: "patagonia-dusk", name: "Tierra del Fuego", tagline: "Fuego · Amber · Warm", story: "", c1: "#1a2a2a", c2: "#8a5a2a", c3: "#c8801a", c4: "#4a2a00", c5: "#c8a860", c6: "#5a6a4a", primary: "#1a2a2a", secondary: "#8a5a2a", accent: "#c8801a", deep: "#4a2a00", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a2a2a", build: "#8a5a2a", connect: "#c8801a", premium: "#4a2a00", inspiration: [] },
  },
  {
    id: "patagonia-night",
    name: "Condor Night",
    swatch: ["#000a1a", "#1a3a4a", "#2a6a8a", "#000000", "#4a5a6a", "#3a4a5a"],
    palette: { id: "patagonia-night", name: "Condor Night", tagline: "Condor · Night Sky · Deep", story: "", c1: "#000a1a", c2: "#1a3a4a", c3: "#2a6a8a", c4: "#000000", c5: "#4a5a6a", c6: "#3a4a5a", primary: "#000a1a", secondary: "#1a3a4a", accent: "#2a6a8a", deep: "#000000", warm: "#4a5a6a", cool: "#3a4a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#000a1a", build: "#1a3a4a", connect: "#2a6a8a", premium: "#000000", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// EAST ASIA
// ─────────────────────────────────────────────────────────────────────────────

// East Asian: bamboo ink green — authentic
const EAST_ASIAN_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "east-asian-default",
    name: "Bamboo Ink",
    swatch: ["#1a4a2a", "#4a6a5a", "#6a7a6a", "#1a2a1a", "#7a8a7a", "#3a5a4a"],
    palette: { id: "east-asian-default", name: "Bamboo Ink", tagline: "Bamboo · Mountain Mist · Ink", story: "", c1: "#1a4a2a", c2: "#4a6a5a", c3: "#6a7a6a", c4: "#1a2a1a", c5: "#7a8a7a", c6: "#3a5a4a", primary: "#1a4a2a", secondary: "#4a6a5a", accent: "#6a7a6a", deep: "#1a2a1a", warm: "#7a8a7a", cool: "#3a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#4a6a5a", connect: "#6a7a6a", premium: "#1a2a1a", inspiration: [] },
  },
  {
    id: "east-asian-water",
    name: "Mountain Mist",
    swatch: ["#1a3a3a", "#3a5a6a", "#5a7a8a", "#001a1a", "#7a8a8a", "#3a5a5a"],
    palette: { id: "east-asian-water", name: "Mountain Mist", tagline: "Mountain Lake · Mist · Blue", story: "", c1: "#1a3a3a", c2: "#3a5a6a", c3: "#5a7a8a", c4: "#001a1a", c5: "#7a8a8a", c6: "#3a5a5a", primary: "#1a3a3a", secondary: "#3a5a6a", accent: "#5a7a8a", deep: "#001a1a", warm: "#7a8a8a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a3a", build: "#3a5a6a", connect: "#5a7a8a", premium: "#001a1a", inspiration: [] },
  },
  {
    id: "east-asian-earth",
    name: "Jade & Lacquer",
    swatch: ["#0a3a2a", "#7a2a1a", "#2a6a5a", "#3a0a00", "#8a6a5a", "#4a5a4a"],
    palette: { id: "east-asian-earth", name: "Jade & Lacquer", tagline: "Lacquer Red · Jade · Stone", story: "", c1: "#0a3a2a", c2: "#7a2a1a", c3: "#2a6a5a", c4: "#3a0a00", c5: "#8a6a5a", c6: "#4a5a4a", primary: "#0a3a2a", secondary: "#7a2a1a", accent: "#2a6a5a", deep: "#3a0a00", warm: "#8a6a5a", cool: "#4a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a3a2a", build: "#7a2a1a", connect: "#2a6a5a", premium: "#3a0a00", inspiration: [] },
  },
  {
    id: "east-asian-vegetation",
    name: "Bamboo Grove",
    swatch: ["#0a3a1a", "#2a6a3a", "#4a8a5a", "#001a0a", "#6a8a6a", "#3a6a5a"],
    palette: { id: "east-asian-vegetation", name: "Bamboo Grove", tagline: "Bamboo · Grove · Lush", story: "", c1: "#0a3a1a", c2: "#2a6a3a", c3: "#4a8a5a", c4: "#001a0a", c5: "#6a8a6a", c6: "#3a6a5a", primary: "#0a3a1a", secondary: "#2a6a3a", accent: "#4a8a5a", deep: "#001a0a", warm: "#6a8a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a3a1a", build: "#2a6a3a", connect: "#4a8a5a", premium: "#001a0a", inspiration: [] },
  },
  {
    id: "east-asian-dusk",
    name: "Cherry Blossom",
    swatch: ["#1a3a2a", "#9a5a6a", "#c8801a", "#4a1a2a", "#c8a0a0", "#5a6a4a"],
    palette: { id: "east-asian-dusk", name: "Cherry Blossom", tagline: "Cherry · Blossom · Warm Pink", story: "", c1: "#1a3a2a", c2: "#9a5a6a", c3: "#c8801a", c4: "#4a1a2a", c5: "#c8a0a0", c6: "#5a6a4a", primary: "#1a3a2a", secondary: "#9a5a6a", accent: "#c8801a", deep: "#4a1a2a", warm: "#c8a0a0", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a2a", build: "#9a5a6a", connect: "#c8801a", premium: "#4a1a2a", inspiration: [] },
  },
  {
    id: "east-asian-night",
    name: "Ink Night",
    swatch: ["#000a00", "#1a3a2a", "#3a5a6a", "#000000", "#4a5a5a", "#3a4a4a"],
    palette: { id: "east-asian-night", name: "Ink Night", tagline: "Ink · Night · Deepest Dark", story: "", c1: "#000a00", c2: "#1a3a2a", c3: "#3a5a6a", c4: "#000000", c5: "#4a5a5a", c6: "#3a4a4a", primary: "#000a00", secondary: "#1a3a2a", accent: "#3a5a6a", deep: "#000000", warm: "#4a5a5a", cool: "#3a4a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#000a00", build: "#1a3a2a", connect: "#3a5a6a", premium: "#000000", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// MIDDLE EAST & NORTH AFRICA
// ─────────────────────────────────────────────────────────────────────────────

// Signature learn: sand dune gold — the defining colour of the desert
const DESERT_LEARN = "#c8920a";

const DESERT_OASIS_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "desert-oasis-default",
    name: "Sand & Oasis",
    swatch: [DESERT_LEARN, "#2a7a6a", "#e8c050", "#7a5a00", "#c8b860", "#4a8a6a"],
    palette: { id: "desert-oasis-default", name: "Sand & Oasis", tagline: "Sand Dune · Oasis · Gold", story: "", c1: DESERT_LEARN, c2: "#2a7a6a", c3: "#e8c050", c4: "#7a5a00", c5: "#c8b860", c6: "#4a8a6a", primary: DESERT_LEARN, secondary: "#2a7a6a", accent: "#e8c050", deep: "#7a5a00", warm: "#c8b860", cool: "#4a8a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: DESERT_LEARN, build: "#2a7a6a", connect: "#e8c050", premium: "#7a5a00", inspiration: [] },
  },
  {
    id: "desert-oasis-water",
    name: "Oasis Teal",
    swatch: [DESERT_LEARN, "#0a7a6a", "#2a9a8a", "#003a3a", "#a0d0c8", "#3a6a5a"],
    palette: { id: "desert-oasis-water", name: "Oasis Teal", tagline: "Oasis · Teal Water · Cool", story: "", c1: DESERT_LEARN, c2: "#0a7a6a", c3: "#2a9a8a", c4: "#003a3a", c5: "#a0d0c8", c6: "#3a6a5a", primary: DESERT_LEARN, secondary: "#0a7a6a", accent: "#2a9a8a", deep: "#003a3a", warm: "#a0d0c8", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: DESERT_LEARN, build: "#0a7a6a", connect: "#2a9a8a", premium: "#003a3a", inspiration: [] },
  },
  {
    id: "desert-oasis-earth",
    name: "Dune Gold",
    swatch: [DESERT_LEARN, "#c8a03a", "#9a7a1a", "#5a4a00", "#c8b860", "#5a6a4a"],
    palette: { id: "desert-oasis-earth", name: "Dune Gold", tagline: "Dune · Sand · Ochre", story: "", c1: DESERT_LEARN, c2: "#c8a03a", c3: "#9a7a1a", c4: "#5a4a00", c5: "#c8b860", c6: "#5a6a4a", primary: DESERT_LEARN, secondary: "#c8a03a", accent: "#9a7a1a", deep: "#5a4a00", warm: "#c8b860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: DESERT_LEARN, build: "#c8a03a", connect: "#9a7a1a", premium: "#5a4a00", inspiration: [] },
  },
  {
    id: "desert-oasis-vegetation",
    name: "Palm Grove",
    swatch: ["#0a3a1a", "#2a6a2a", "#c8920a", "#001a00", "#6a8a6a", "#3a6a5a"],
    palette: { id: "desert-oasis-vegetation", name: "Palm Grove", tagline: "Palm · Date · Oasis Green", story: "", c1: "#0a3a1a", c2: "#2a6a2a", c3: "#c8920a", c4: "#001a00", c5: "#6a8a6a", c6: "#3a6a5a", primary: "#0a3a1a", secondary: "#2a6a2a", accent: "#c8920a", deep: "#001a00", warm: "#6a8a6a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a3a1a", build: "#2a6a2a", connect: "#c8920a", premium: "#001a00", inspiration: [] },
  },
  {
    id: "desert-oasis-dusk",
    name: "Desert Sunset",
    swatch: [DESERT_LEARN, "#c86a1a", "#e8901a", "#7a2a00", "#c8a060", "#5a6a4a"],
    palette: { id: "desert-oasis-dusk", name: "Desert Sunset", tagline: "Desert Sunset · Amber · Fire", story: "", c1: DESERT_LEARN, c2: "#c86a1a", c3: "#e8901a", c4: "#7a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: DESERT_LEARN, secondary: "#c86a1a", accent: "#e8901a", deep: "#7a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: DESERT_LEARN, build: "#c86a1a", connect: "#e8901a", premium: "#7a2a00", inspiration: [] },
  },
  {
    id: "desert-oasis-night",
    name: "Geometric Tile",
    swatch: ["#001a0a", "#8a4a1a", "#c8920a", "#000a00", "#5a4a4a", "#3a5a3a"],
    palette: { id: "desert-oasis-night", name: "Geometric Tile", tagline: "Tile · Mosaic · Night Gold", story: "", c1: "#001a0a", c2: "#8a4a1a", c3: "#c8920a", c4: "#000a00", c5: "#5a4a4a", c6: "#3a5a3a", primary: "#001a0a", secondary: "#8a4a1a", accent: "#c8920a", deep: "#000a00", warm: "#5a4a4a", cool: "#3a5a3a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#8a4a1a", connect: "#c8920a", premium: "#000a00", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// GLOBAL
// ─────────────────────────────────────────────────────────────────────────────

// ── Coastal & Cape (global coastal) ──────────────────────────────────────────
// Signature learn: ocean teal — the defining colour of coastal environments
const COASTAL_LEARN = "#2e7d7a";

const COASTAL_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "coastal-default",
    name: "Amber & Ocean",
    swatch: [COASTAL_LEARN, "#b87d1a", "#4a9aaa", "#7a5a00", "#b8c8a0", "#3a6a5a"],
    palette: { id: "coastal-default", name: "Amber & Ocean", tagline: "Amber Gold · Ocean Teal · Driftwood", story: "", c1: COASTAL_LEARN, c2: "#b87d1a", c3: "#4a9aaa", c4: "#7a5a00", c5: "#b8c8a0", c6: "#3a6a5a", primary: COASTAL_LEARN, secondary: "#b87d1a", accent: "#4a9aaa", deep: "#7a5a00", warm: "#b8c8a0", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: COASTAL_LEARN, build: "#b87d1a", connect: "#4a9aaa", premium: "#7a5a00", inspiration: [] },
  },
  {
    id: "coastal-water",
    name: "Deep Ocean",
    swatch: [COASTAL_LEARN, "#0a5a7a", "#2a7a9a", "#002a3a", "#a0b8c8", "#3a5a5a"],
    palette: { id: "coastal-water", name: "Deep Ocean", tagline: "Deep Ocean · Reef · Blue", story: "", c1: COASTAL_LEARN, c2: "#0a5a7a", c3: "#2a7a9a", c4: "#002a3a", c5: "#a0b8c8", c6: "#3a5a5a", primary: COASTAL_LEARN, secondary: "#0a5a7a", accent: "#2a7a9a", deep: "#002a3a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: COASTAL_LEARN, build: "#0a5a7a", connect: "#2a7a9a", premium: "#002a3a", inspiration: [] },
  },
  {
    id: "coastal-earth",
    name: "Driftwood",
    swatch: [COASTAL_LEARN, "#9a7a5a", "#7a6a4a", "#5a4a2a", "#c8b8a0", "#5a7a5a"],
    palette: { id: "coastal-earth", name: "Driftwood", tagline: "Driftwood · Sand · Warm", story: "", c1: COASTAL_LEARN, c2: "#9a7a5a", c3: "#7a6a4a", c4: "#5a4a2a", c5: "#c8b8a0", c6: "#5a7a5a", primary: COASTAL_LEARN, secondary: "#9a7a5a", accent: "#7a6a4a", deep: "#5a4a2a", warm: "#c8b8a0", cool: "#5a7a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: COASTAL_LEARN, build: "#9a7a5a", connect: "#7a6a4a", premium: "#5a4a2a", inspiration: [] },
  },
  {
    id: "coastal-vegetation",
    name: "Seafoam",
    swatch: ["#1a5a4a", "#2a8a7a", "#4aaaa0", "#003a3a", "#6a8a8a", "#3a6a5a"],
    palette: { id: "coastal-vegetation", name: "Seafoam", tagline: "Seafoam · Teal · Coastal Green", story: "", c1: "#1a5a4a", c2: "#2a8a7a", c3: "#4aaaa0", c4: "#003a3a", c5: "#6a8a8a", c6: "#3a6a5a", primary: "#1a5a4a", secondary: "#2a8a7a", accent: "#4aaaa0", deep: "#003a3a", warm: "#6a8a8a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a4a", build: "#2a8a7a", connect: "#4aaaa0", premium: "#003a3a", inspiration: [] },
  },
  {
    id: "coastal-dusk",
    name: "Coastal Sunset",
    swatch: [COASTAL_LEARN, "#c86a2a", "#e8901a", "#8a3a00", "#c8a060", "#5a6a4a"],
    palette: { id: "coastal-dusk", name: "Coastal Sunset", tagline: "Coastal Sunset · Amber · Warm", story: "", c1: COASTAL_LEARN, c2: "#c86a2a", c3: "#e8901a", c4: "#8a3a00", c5: "#c8a060", c6: "#5a6a4a", primary: COASTAL_LEARN, secondary: "#c86a2a", accent: "#e8901a", deep: "#8a3a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: COASTAL_LEARN, build: "#c86a2a", connect: "#e8901a", premium: "#8a3a00", inspiration: [] },
  },
  {
    id: "coastal-night",
    name: "Harbour Night",
    swatch: ["#001a1a", "#0a5a7a", "#b87d1a", "#000a0a", "#5a6a6a", "#3a5a5a"],
    palette: { id: "coastal-night", name: "Harbour Night", tagline: "Night Harbour · Deep · Amber", story: "", c1: "#001a1a", c2: "#0a5a7a", c3: "#b87d1a", c4: "#000a0a", c5: "#5a6a6a", c6: "#3a5a5a", primary: "#001a1a", secondary: "#0a5a7a", accent: "#b87d1a", deep: "#000a0a", warm: "#5a6a6a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a1a", build: "#0a5a7a", connect: "#b87d1a", premium: "#000a0a", inspiration: [] },
  },
];

// ── Earthy Minimalist (global default) ───────────────────────────────────────
// Signature learn: warm ochre bronze — the global earthy default
const EARTHY_LEARN = "#8a6a2a";

const EARTHY_VARIANTS: ThemePaletteVariant[] = [
  {
    id: "earthy-default",
    name: "Warm Ochre",
    swatch: [EARTHY_LEARN, "#c8860a", "#7a9e7e", "#7a5a00", "#b8a880", "#5a7a5a"],
    palette: { id: "earthy-default", name: "Warm Ochre", tagline: "Warm Ochre · Sage · Bronze", story: "", c1: EARTHY_LEARN, c2: "#c8860a", c3: "#7a9e7e", c4: "#7a5a00", c5: "#b8a880", c6: "#5a7a5a", primary: EARTHY_LEARN, secondary: "#c8860a", accent: "#7a9e7e", deep: "#7a5a00", warm: "#b8a880", cool: "#5a7a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: EARTHY_LEARN, build: "#c8860a", connect: "#7a9e7e", premium: "#7a5a00", inspiration: [] },
  },
  {
    id: "earthy-water",
    name: "River Stone",
    swatch: [EARTHY_LEARN, "#4a7a8a", "#6a9aaa", "#1a3a4a", "#a0b8c8", "#3a5a5a"],
    palette: { id: "earthy-water", name: "River Stone", tagline: "River · Stone · Cool Water", story: "", c1: EARTHY_LEARN, c2: "#4a7a8a", c3: "#6a9aaa", c4: "#1a3a4a", c5: "#a0b8c8", c6: "#3a5a5a", primary: EARTHY_LEARN, secondary: "#4a7a8a", accent: "#6a9aaa", deep: "#1a3a4a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: EARTHY_LEARN, build: "#4a7a8a", connect: "#6a9aaa", premium: "#1a3a4a", inspiration: [] },
  },
  {
    id: "earthy-earth",
    name: "Bronze Patina",
    swatch: [EARTHY_LEARN, "#c8860a", "#e8a030", "#4a3a00", "#c8b860", "#5a6a4a"],
    palette: { id: "earthy-earth", name: "Bronze Patina", tagline: "Bronze · Patina · Ochre", story: "", c1: EARTHY_LEARN, c2: "#c8860a", c3: "#e8a030", c4: "#4a3a00", c5: "#c8b860", c6: "#5a6a4a", primary: EARTHY_LEARN, secondary: "#c8860a", accent: "#e8a030", deep: "#4a3a00", warm: "#c8b860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: EARTHY_LEARN, build: "#c8860a", connect: "#e8a030", premium: "#4a3a00", inspiration: [] },
  },
  {
    id: "earthy-vegetation",
    name: "Sage & Clay",
    swatch: ["#1a5a3a", "#5a8a5a", "#c8860a", "#1a3a1a", "#8a9a7a", "#4a6a5a"],
    palette: { id: "earthy-vegetation", name: "Sage & Clay", tagline: "Sage · Clay · Herb", story: "", c1: "#1a5a3a", c2: "#5a8a5a", c3: "#c8860a", c4: "#1a3a1a", c5: "#8a9a7a", c6: "#4a6a5a", primary: "#1a5a3a", secondary: "#5a8a5a", accent: "#c8860a", deep: "#1a3a1a", warm: "#8a9a7a", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a3a", build: "#5a8a5a", connect: "#c8860a", premium: "#1a3a1a", inspiration: [] },
  },
  {
    id: "earthy-dusk",
    name: "Terracotta",
    swatch: [EARTHY_LEARN, "#b85a3a", "#e8801a", "#7a2a0a", "#c8a080", "#5a6a4a"],
    palette: { id: "earthy-dusk", name: "Terracotta", tagline: "Terracotta · Amber · Warm", story: "", c1: EARTHY_LEARN, c2: "#b85a3a", c3: "#e8801a", c4: "#7a2a0a", c5: "#c8a080", c6: "#5a6a4a", primary: EARTHY_LEARN, secondary: "#b85a3a", accent: "#e8801a", deep: "#7a2a0a", warm: "#c8a080", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: EARTHY_LEARN, build: "#b85a3a", connect: "#e8801a", premium: "#7a2a0a", inspiration: [] },
  },
  {
    id: "earthy-night",
    name: "Linen & Moss",
    swatch: ["#0a1a0a", "#2a4a2a", "#4a6a4a", "#000a00", "#5a6a5a", "#3a5a4a"],
    palette: { id: "earthy-night", name: "Linen & Moss", tagline: "Moss Dark · Linen · Night", story: "", c1: "#0a1a0a", c2: "#2a4a2a", c3: "#4a6a4a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a4a", primary: "#0a1a0a", secondary: "#2a4a2a", accent: "#4a6a4a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a1a0a", build: "#2a4a2a", connect: "#4a6a4a", premium: "#000a00", inspiration: [] },
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// CANADA
// ─────────────────────────────────────────────────────────────────────────────

const BRITISH_COLUMBIA_VARIANTS: ThemePaletteVariant[] = [
  { id: "british-columbia-default", name: "Cedar Forest", swatch: ["#1a5a3a", "#2a6a8a", "#5a8a5a", "#0a3a2a", "#7a8a7a", "#3a6a5a"], palette: { id: "british-columbia-default", name: "Cedar Forest", tagline: "Pacific Rainforest · Cedar · Mountain", story: "", c1: "#1a5a3a", c2: "#2a6a8a", c3: "#5a8a5a", c4: "#0a3a2a", c5: "#7a8a7a", c6: "#3a6a5a", primary: "#1a5a3a", secondary: "#2a6a8a", accent: "#5a8a5a", deep: "#0a3a2a", warm: "#7a8a7a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a3a", build: "#2a6a8a", connect: "#5a8a5a", premium: "#0a3a2a", inspiration: [] } },
  { id: "british-columbia-water",   name: "Pacific Deep",  swatch: ["#1a5a3a", "#0a5a7a", "#2a7a9a", "#002a3a", "#a0b8c8", "#3a5a5a"], palette: { id: "british-columbia-water",   name: "Pacific Deep",  tagline: "Pacific Ocean · Deep Blue · Coast",   story: "", c1: "#1a5a3a", c2: "#0a5a7a", c3: "#2a7a9a", c4: "#002a3a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#1a5a3a", secondary: "#0a5a7a", accent: "#2a7a9a", deep: "#002a3a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a3a", build: "#0a5a7a", connect: "#2a7a9a", premium: "#002a3a", inspiration: [] } },
  { id: "british-columbia-earth",   name: "Coastal Bark",  swatch: ["#1a4a2a", "#5a3a1a", "#7a5a3a", "#2a1a00", "#8a7a6a", "#4a5a4a"], palette: { id: "british-columbia-earth",   name: "Coastal Bark",  tagline: "Cedar Bark · Duff · Forest Floor",    story: "", c1: "#1a4a2a", c2: "#5a3a1a", c3: "#7a5a3a", c4: "#2a1a00", c5: "#8a7a6a", c6: "#4a5a4a", primary: "#1a4a2a", secondary: "#5a3a1a", accent: "#7a5a3a", deep: "#2a1a00", warm: "#8a7a6a", cool: "#4a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#5a3a1a", connect: "#7a5a3a", premium: "#2a1a00", inspiration: [] } },
  { id: "british-columbia-dusk",    name: "Okanagan Gold", swatch: ["#1a5a3a", "#c8901a", "#e8b030", "#7a5a00", "#c8a860", "#5a6a4a"], palette: { id: "british-columbia-dusk",    name: "Okanagan Gold", tagline: "Okanagan Vineyard · Amber · Warm",    story: "", c1: "#1a5a3a", c2: "#c8901a", c3: "#e8b030", c4: "#7a5a00", c5: "#c8a860", c6: "#5a6a4a", primary: "#1a5a3a", secondary: "#c8901a", accent: "#e8b030", deep: "#7a5a00", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a3a", build: "#c8901a", connect: "#e8b030", premium: "#7a5a00", inspiration: [] } },
  { id: "british-columbia-night",   name: "Rainforest Night", swatch: ["#001a0a", "#1a5a3a", "#0a5a7a", "#000a00", "#5a6a5a", "#3a5a5a"], palette: { id: "british-columbia-night", name: "Rainforest Night", tagline: "Night Forest · Deep · Dark",       story: "", c1: "#001a0a", c2: "#1a5a3a", c3: "#0a5a7a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#001a0a", secondary: "#1a5a3a", accent: "#0a5a7a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#1a5a3a", connect: "#0a5a7a", premium: "#000a00", inspiration: [] } },
];

const ALBERTA_VARIANTS: ThemePaletteVariant[] = [
  { id: "alberta-default", name: "Prairie Gold",    swatch: ["#c8a03a", "#1a4a2a", "#4a7a9a", "#6a5a00", "#b8a860", "#3a6a5a"], palette: { id: "alberta-default", name: "Prairie Gold",    tagline: "Prairie Wheat · Rocky Mountain · Big Sky", story: "", c1: "#c8a03a", c2: "#1a4a2a", c3: "#4a7a9a", c4: "#6a5a00", c5: "#b8a860", c6: "#3a6a5a", primary: "#c8a03a", secondary: "#1a4a2a", accent: "#4a7a9a", deep: "#6a5a00", warm: "#b8a860", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#c8a03a", build: "#1a4a2a", connect: "#4a7a9a", premium: "#6a5a00", inspiration: [] } },
  { id: "alberta-water",   name: "Banff Turquoise", swatch: ["#c8a03a", "#0a7a8a", "#2a9aaa", "#003a4a", "#a0d0d0", "#3a6a6a"], palette: { id: "alberta-water",   name: "Banff Turquoise", tagline: "Banff Lake · Turquoise · Mountain",        story: "", c1: "#c8a03a", c2: "#0a7a8a", c3: "#2a9aaa", c4: "#003a4a", c5: "#a0d0d0", c6: "#3a6a6a", primary: "#c8a03a", secondary: "#0a7a8a", accent: "#2a9aaa", deep: "#003a4a", warm: "#a0d0d0", cool: "#3a6a6a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#c8a03a", build: "#0a7a8a", connect: "#2a9aaa", premium: "#003a4a", inspiration: [] } },
  { id: "alberta-earth",   name: "Badlands Red",    swatch: ["#c8a03a", "#b84a1a", "#9a3a0a", "#6a1a00", "#c8a060", "#5a6a4a"], palette: { id: "alberta-earth",   name: "Badlands Red",    tagline: "Badlands · Red Rock · Hoodoo",             story: "", c1: "#c8a03a", c2: "#b84a1a", c3: "#9a3a0a", c4: "#6a1a00", c5: "#c8a060", c6: "#5a6a4a", primary: "#c8a03a", secondary: "#b84a1a", accent: "#9a3a0a", deep: "#6a1a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#c8a03a", build: "#b84a1a", connect: "#9a3a0a", premium: "#6a1a00", inspiration: [] } },
  { id: "alberta-dusk",    name: "Chinook Amber",   swatch: ["#c8a03a", "#c87a1a", "#e8a030", "#7a4a00", "#c8a060", "#5a6a4a"], palette: { id: "alberta-dusk",    name: "Chinook Amber",   tagline: "Chinook Wind · Amber · Warm",              story: "", c1: "#c8a03a", c2: "#c87a1a", c3: "#e8a030", c4: "#7a4a00", c5: "#c8a060", c6: "#5a6a4a", primary: "#c8a03a", secondary: "#c87a1a", accent: "#e8a030", deep: "#7a4a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#c8a03a", build: "#c87a1a", connect: "#e8a030", premium: "#7a4a00", inspiration: [] } },
  { id: "alberta-night",   name: "Northern Lights", swatch: ["#001a0a", "#1a4a2a", "#3a8a7a", "#000a00", "#5a6a5a", "#3a5a5a"], palette: { id: "alberta-night",   name: "Northern Lights", tagline: "Aurora · Dark Prairie · Night",            story: "", c1: "#001a0a", c2: "#1a4a2a", c3: "#3a8a7a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#001a0a", secondary: "#1a4a2a", accent: "#3a8a7a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#1a4a2a", connect: "#3a8a7a", premium: "#000a00", inspiration: [] } },
];

const ONTARIO_QUEBEC_VARIANTS: ThemePaletteVariant[] = [
  { id: "ontario-quebec-default", name: "Autumn Maple",    swatch: ["#b85a2a", "#1a5a3a", "#4a7a9a", "#5a2a00", "#a08a6a", "#3a5a5a"], palette: { id: "ontario-quebec-default", name: "Autumn Maple",    tagline: "Autumn Maple · Laurentian · Great Lakes", story: "", c1: "#b85a2a", c2: "#1a5a3a", c3: "#4a7a9a", c4: "#5a2a00", c5: "#a08a6a", c6: "#3a5a5a", primary: "#b85a2a", secondary: "#1a5a3a", accent: "#4a7a9a", deep: "#5a2a00", warm: "#a08a6a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#b85a2a", build: "#1a5a3a", connect: "#4a7a9a", premium: "#5a2a00", inspiration: [] } },
  { id: "ontario-quebec-water",   name: "Great Lakes",     swatch: ["#b85a2a", "#1a5a7a", "#3a7a9a", "#001a2a", "#a0b8c8", "#3a5a5a"], palette: { id: "ontario-quebec-water",   name: "Great Lakes",     tagline: "Great Lakes · Blue · Deep",               story: "", c1: "#b85a2a", c2: "#1a5a7a", c3: "#3a7a9a", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#b85a2a", secondary: "#1a5a7a", accent: "#3a7a9a", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#b85a2a", build: "#1a5a7a", connect: "#3a7a9a", premium: "#001a2a", inspiration: [] } },
  { id: "ontario-quebec-earth",   name: "Laurentian Rock", swatch: ["#b85a2a", "#5a6a5a", "#7a8a7a", "#1a2a1a", "#8a9a8a", "#4a5a5a"], palette: { id: "ontario-quebec-earth",   name: "Laurentian Rock", tagline: "Laurentian Shield · Granite · Stone",     story: "", c1: "#b85a2a", c2: "#5a6a5a", c3: "#7a8a7a", c4: "#1a2a1a", c5: "#8a9a8a", c6: "#4a5a5a", primary: "#b85a2a", secondary: "#5a6a5a", accent: "#7a8a7a", deep: "#1a2a1a", warm: "#8a9a8a", cool: "#4a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#b85a2a", build: "#5a6a5a", connect: "#7a8a7a", premium: "#1a2a1a", inspiration: [] } },
  { id: "ontario-quebec-dusk",    name: "Fall Foliage",    swatch: ["#b85a2a", "#c86a2a", "#e8901a", "#7a2a00", "#c8a060", "#5a6a4a"], palette: { id: "ontario-quebec-dusk",    name: "Fall Foliage",    tagline: "Fall Amber · Maple Fire · Warm",          story: "", c1: "#b85a2a", c2: "#c86a2a", c3: "#e8901a", c4: "#7a2a00", c5: "#c8a060", c6: "#5a6a4a", primary: "#b85a2a", secondary: "#c86a2a", accent: "#e8901a", deep: "#7a2a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#b85a2a", build: "#c86a2a", connect: "#e8901a", premium: "#7a2a00", inspiration: [] } },
  { id: "ontario-quebec-night",   name: "Winter Birch",    swatch: ["#001a0a", "#2a5a3a", "#2a5a7a", "#000a00", "#5a6a5a", "#3a5a5a"], palette: { id: "ontario-quebec-night",   name: "Winter Birch",    tagline: "Winter Dark · Birch · Night",             story: "", c1: "#001a0a", c2: "#2a5a3a", c3: "#2a5a7a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#001a0a", secondary: "#2a5a3a", accent: "#2a5a7a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#2a5a3a", connect: "#2a5a7a", premium: "#000a00", inspiration: [] } },
];

const MARITIME_CANADA_VARIANTS: ThemePaletteVariant[] = [
  { id: "maritime-canada-default", name: "Atlantic Teal",  swatch: ["#2a6a7a", "#c86a2a", "#4a8a9a", "#0a3a4a", "#7a8a8a", "#3a6a5a"], palette: { id: "maritime-canada-default", name: "Atlantic Teal",  tagline: "Atlantic Coast · Lobster Red · Maritime", story: "", c1: "#2a6a7a", c2: "#c86a2a", c3: "#4a8a9a", c4: "#0a3a4a", c5: "#7a8a8a", c6: "#3a6a5a", primary: "#2a6a7a", secondary: "#c86a2a", accent: "#4a8a9a", deep: "#0a3a4a", warm: "#7a8a8a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a6a7a", build: "#c86a2a", connect: "#4a8a9a", premium: "#0a3a4a", inspiration: [] } },
  { id: "maritime-canada-water",   name: "Bay of Fundy",   swatch: ["#2a6a7a", "#0a5a7a", "#2a7a9a", "#001a2a", "#a0b8c8", "#3a5a5a"], palette: { id: "maritime-canada-water",   name: "Bay of Fundy",   tagline: "Bay of Fundy · Deep Atlantic · Blue",     story: "", c1: "#2a6a7a", c2: "#0a5a7a", c3: "#2a7a9a", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#2a6a7a", secondary: "#0a5a7a", accent: "#2a7a9a", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a6a7a", build: "#0a5a7a", connect: "#2a7a9a", premium: "#001a2a", inspiration: [] } },
  { id: "maritime-canada-earth",   name: "PEI Red Sand",   swatch: ["#2a6a7a", "#b84a2a", "#9a3a1a", "#6a1a00", "#c8a080", "#5a6a4a"], palette: { id: "maritime-canada-earth",   name: "PEI Red Sand",   tagline: "PEI Red Sand · Ochre · Warm",             story: "", c1: "#2a6a7a", c2: "#b84a2a", c3: "#9a3a1a", c4: "#6a1a00", c5: "#c8a080", c6: "#5a6a4a", primary: "#2a6a7a", secondary: "#b84a2a", accent: "#9a3a1a", deep: "#6a1a00", warm: "#c8a080", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a6a7a", build: "#b84a2a", connect: "#9a3a1a", premium: "#6a1a00", inspiration: [] } },
  { id: "maritime-canada-dusk",    name: "Cabot Trail",    swatch: ["#2a6a7a", "#c87a2a", "#e8a030", "#7a3a00", "#c8a060", "#5a6a4a"], palette: { id: "maritime-canada-dusk",    name: "Cabot Trail",    tagline: "Cabot Trail · Autumn · Amber",            story: "", c1: "#2a6a7a", c2: "#c87a2a", c3: "#e8a030", c4: "#7a3a00", c5: "#c8a060", c6: "#5a6a4a", primary: "#2a6a7a", secondary: "#c87a2a", accent: "#e8a030", deep: "#7a3a00", warm: "#c8a060", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a6a7a", build: "#c87a2a", connect: "#e8a030", premium: "#7a3a00", inspiration: [] } },
  { id: "maritime-canada-night",   name: "Harbour Night",  swatch: ["#001a1a", "#0a5a7a", "#c86a2a", "#000a0a", "#5a6a6a", "#3a5a5a"], palette: { id: "maritime-canada-night",   name: "Harbour Night",  tagline: "Night Harbour · Deep · Amber",            story: "", c1: "#001a1a", c2: "#0a5a7a", c3: "#c86a2a", c4: "#000a0a", c5: "#5a6a6a", c6: "#3a5a5a", primary: "#001a1a", secondary: "#0a5a7a", accent: "#c86a2a", deep: "#000a0a", warm: "#5a6a6a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a1a", build: "#0a5a7a", connect: "#c86a2a", premium: "#000a0a", inspiration: [] } },
];

const CANADIAN_ARCTIC_VARIANTS: ThemePaletteVariant[] = [
  { id: "canadian-arctic-default", name: "Aurora Borealis", swatch: ["#1a3a4a", "#3a8a7a", "#6aaaca", "#001a2a", "#7a8a9a", "#4a6a5a"], palette: { id: "canadian-arctic-default", name: "Aurora Borealis", tagline: "Aurora · Tundra · Midnight Sun",    story: "", c1: "#1a3a4a", c2: "#3a8a7a", c3: "#6aaaca", c4: "#001a2a", c5: "#7a8a9a", c6: "#4a6a5a", primary: "#1a3a4a", secondary: "#3a8a7a", accent: "#6aaaca", deep: "#001a2a", warm: "#7a8a9a", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a4a", build: "#3a8a7a", connect: "#6aaaca", premium: "#001a2a", inspiration: [] } },
  { id: "canadian-arctic-water",   name: "Arctic Ocean",    swatch: ["#0a2a3a", "#0a5a7a", "#2a7a9a", "#000a1a", "#5a7a8a", "#3a5a5a"], palette: { id: "canadian-arctic-water",   name: "Arctic Ocean",    tagline: "Arctic Ocean · Ice · Deep Blue",   story: "", c1: "#0a2a3a", c2: "#0a5a7a", c3: "#2a7a9a", c4: "#000a1a", c5: "#5a7a8a", c6: "#3a5a5a", primary: "#0a2a3a", secondary: "#0a5a7a", accent: "#2a7a9a", deep: "#000a1a", warm: "#5a7a8a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#0a2a3a", build: "#0a5a7a", connect: "#2a7a9a", premium: "#000a1a", inspiration: [] } },
  { id: "canadian-arctic-earth",   name: "Tundra Stone",    swatch: ["#1a2a2a", "#5a5a5a", "#3a8a7a", "#0a0a0a", "#7a7a7a", "#4a5a5a"], palette: { id: "canadian-arctic-earth",   name: "Tundra Stone",    tagline: "Tundra · Permafrost · Stone",      story: "", c1: "#1a2a2a", c2: "#5a5a5a", c3: "#3a8a7a", c4: "#0a0a0a", c5: "#7a7a7a", c6: "#4a5a5a", primary: "#1a2a2a", secondary: "#5a5a5a", accent: "#3a8a7a", deep: "#0a0a0a", warm: "#7a7a7a", cool: "#4a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a2a2a", build: "#5a5a5a", connect: "#3a8a7a", premium: "#0a0a0a", inspiration: [] } },
  { id: "canadian-arctic-dusk",    name: "Midnight Sun",    swatch: ["#1a3a4a", "#c8a03a", "#e8c050", "#7a6a00", "#c8b860", "#5a6a4a"], palette: { id: "canadian-arctic-dusk",    name: "Midnight Sun",    tagline: "Midnight Sun · Gold · Amber",      story: "", c1: "#1a3a4a", c2: "#c8a03a", c3: "#e8c050", c4: "#7a6a00", c5: "#c8b860", c6: "#5a6a4a", primary: "#1a3a4a", secondary: "#c8a03a", accent: "#e8c050", deep: "#7a6a00", warm: "#c8b860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a4a", build: "#c8a03a", connect: "#e8c050", premium: "#7a6a00", inspiration: [] } },
  { id: "canadian-arctic-night",   name: "Polar Night",     swatch: ["#000a1a", "#1a3a4a", "#3a8a7a", "#000000", "#4a5a6a", "#3a4a5a"], palette: { id: "canadian-arctic-night",   name: "Polar Night",     tagline: "Polar Night · Dark · Deep",        story: "", c1: "#000a1a", c2: "#1a3a4a", c3: "#3a8a7a", c4: "#000000", c5: "#4a5a6a", c6: "#3a4a5a", primary: "#000a1a", secondary: "#1a3a4a", accent: "#3a8a7a", deep: "#000000", warm: "#4a5a6a", cool: "#3a4a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#000a1a", build: "#1a3a4a", connect: "#3a8a7a", premium: "#000000", inspiration: [] } },
];

// ── New UK regions ────────────────────────────────────────────────────────────
const WELSH_VALLEYS_VARIANTS: ThemePaletteVariant[] = [
  { id: "welsh-valleys-default", name: "Snowdonia Green", swatch: ["#1a5a2a", "#5a6a7a", "#3a7a5a", "#0a3a1a", "#7a8a7a", "#4a6a5a"], palette: { id: "welsh-valleys-default", name: "Snowdonia Green", tagline: "Snowdonia · Slate · Atlantic Coast", story: "", c1: "#1a5a2a", c2: "#5a6a7a", c3: "#3a7a5a", c4: "#0a3a1a", c5: "#7a8a7a", c6: "#4a6a5a", primary: "#1a5a2a", secondary: "#5a6a7a", accent: "#3a7a5a", deep: "#0a3a1a", warm: "#7a8a7a", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a2a", build: "#5a6a7a", connect: "#3a7a5a", premium: "#0a3a1a", inspiration: [] } },
  { id: "welsh-valleys-water",   name: "Pembrokeshire",   swatch: ["#1a5a2a", "#2a6a7a", "#4a8a9a", "#001a2a", "#a0b8c8", "#3a5a5a"], palette: { id: "welsh-valleys-water",   name: "Pembrokeshire",   tagline: "Pembrokeshire Coast · Atlantic · Blue", story: "", c1: "#1a5a2a", c2: "#2a6a7a", c3: "#4a8a9a", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#1a5a2a", secondary: "#2a6a7a", accent: "#4a8a9a", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a2a", build: "#2a6a7a", connect: "#4a8a9a", premium: "#001a2a", inspiration: [] } },
  { id: "welsh-valleys-earth",   name: "Slate Grey",      swatch: ["#1a4a2a", "#5a6a7a", "#7a8a7a", "#1a2a1a", "#8a9a8a", "#4a5a5a"], palette: { id: "welsh-valleys-earth",   name: "Slate Grey",      tagline: "Welsh Slate · Grey · Stone",            story: "", c1: "#1a4a2a", c2: "#5a6a7a", c3: "#7a8a7a", c4: "#1a2a1a", c5: "#8a9a8a", c6: "#4a5a5a", primary: "#1a4a2a", secondary: "#5a6a7a", accent: "#7a8a7a", deep: "#1a2a1a", warm: "#8a9a8a", cool: "#4a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#5a6a7a", connect: "#7a8a7a", premium: "#1a2a1a", inspiration: [] } },
  { id: "welsh-valleys-dusk",    name: "Brecon Amber",    swatch: ["#1a4a2a", "#9a6a2a", "#c8901a", "#4a3a00", "#c8a860", "#5a6a4a"], palette: { id: "welsh-valleys-dusk",    name: "Brecon Amber",    tagline: "Brecon Beacons · Amber · Warm",         story: "", c1: "#1a4a2a", c2: "#9a6a2a", c3: "#c8901a", c4: "#4a3a00", c5: "#c8a860", c6: "#5a6a4a", primary: "#1a4a2a", secondary: "#9a6a2a", accent: "#c8901a", deep: "#4a3a00", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#9a6a2a", connect: "#c8901a", premium: "#4a3a00", inspiration: [] } },
  { id: "welsh-valleys-night",   name: "Valley Night",    swatch: ["#001a0a", "#1a5a2a", "#2a6a7a", "#000a00", "#5a6a5a", "#3a5a5a"], palette: { id: "welsh-valleys-night",   name: "Valley Night",    tagline: "Valley Dark · Deep Green · Night",      story: "", c1: "#001a0a", c2: "#1a5a2a", c3: "#2a6a7a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#001a0a", secondary: "#1a5a2a", accent: "#2a6a7a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#1a5a2a", connect: "#2a6a7a", premium: "#000a00", inspiration: [] } },
];

const NORTHERN_IRELAND_VARIANTS: ThemePaletteVariant[] = [
  { id: "northern-ireland-default", name: "Emerald Coast",  swatch: ["#1a5a2a", "#2a6a7a", "#4a8a5a", "#0a3a1a", "#6a8a7a", "#3a6a5a"], palette: { id: "northern-ireland-default", name: "Emerald Coast",  tagline: "Giant's Causeway · Emerald · Atlantic", story: "", c1: "#1a5a2a", c2: "#2a6a7a", c3: "#4a8a5a", c4: "#0a3a1a", c5: "#6a8a7a", c6: "#3a6a5a", primary: "#1a5a2a", secondary: "#2a6a7a", accent: "#4a8a5a", deep: "#0a3a1a", warm: "#6a8a7a", cool: "#3a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a2a", build: "#2a6a7a", connect: "#4a8a5a", premium: "#0a3a1a", inspiration: [] } },
  { id: "northern-ireland-water",   name: "Atlantic Cliff", swatch: ["#1a5a2a", "#0a5a7a", "#2a7a9a", "#001a2a", "#a0b8c8", "#3a5a5a"], palette: { id: "northern-ireland-water",   name: "Atlantic Cliff", tagline: "Atlantic · Cliff · Deep Blue",          story: "", c1: "#1a5a2a", c2: "#0a5a7a", c3: "#2a7a9a", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#1a5a2a", secondary: "#0a5a7a", accent: "#2a7a9a", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a5a2a", build: "#0a5a7a", connect: "#2a7a9a", premium: "#001a2a", inspiration: [] } },
  { id: "northern-ireland-earth",   name: "Basalt Black",   swatch: ["#1a3a2a", "#3a4a3a", "#4a8a5a", "#0a1a0a", "#5a6a5a", "#3a5a4a"], palette: { id: "northern-ireland-earth",   name: "Basalt Black",   tagline: "Basalt · Causeway · Dark Stone",        story: "", c1: "#1a3a2a", c2: "#3a4a3a", c3: "#4a8a5a", c4: "#0a1a0a", c5: "#5a6a5a", c6: "#3a5a4a", primary: "#1a3a2a", secondary: "#3a4a3a", accent: "#4a8a5a", deep: "#0a1a0a", warm: "#5a6a5a", cool: "#3a5a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a3a2a", build: "#3a4a3a", connect: "#4a8a5a", premium: "#0a1a0a", inspiration: [] } },
  { id: "northern-ireland-dusk",    name: "Antrim Amber",   swatch: ["#1a4a2a", "#9a6a2a", "#c8901a", "#4a3a00", "#c8a860", "#5a6a4a"], palette: { id: "northern-ireland-dusk",    name: "Antrim Amber",   tagline: "Antrim · Amber · Warm Dusk",            story: "", c1: "#1a4a2a", c2: "#9a6a2a", c3: "#c8901a", c4: "#4a3a00", c5: "#c8a860", c6: "#5a6a4a", primary: "#1a4a2a", secondary: "#9a6a2a", accent: "#c8901a", deep: "#4a3a00", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#1a4a2a", build: "#9a6a2a", connect: "#c8901a", premium: "#4a3a00", inspiration: [] } },
  { id: "northern-ireland-night",   name: "Glens Night",    swatch: ["#001a0a", "#1a5a2a", "#0a5a7a", "#000a00", "#5a6a5a", "#3a5a5a"], palette: { id: "northern-ireland-night",   name: "Glens Night",    tagline: "Glens of Antrim · Dark · Night",        story: "", c1: "#001a0a", c2: "#1a5a2a", c3: "#0a5a7a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#001a0a", secondary: "#1a5a2a", accent: "#0a5a7a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#1a5a2a", connect: "#0a5a7a", premium: "#000a00", inspiration: [] } },
];

const LAKE_DISTRICT_VARIANTS: ThemePaletteVariant[] = [
  { id: "lake-district-default", name: "Fell Green",    swatch: ["#2a5a3a", "#3a6a7a", "#5a7a5a", "#1a3a2a", "#7a8a7a", "#4a6a5a"], palette: { id: "lake-district-default", name: "Fell Green",    tagline: "Fell · Tarn · Dry Stone Wall",    story: "", c1: "#2a5a3a", c2: "#3a6a7a", c3: "#5a7a5a", c4: "#1a3a2a", c5: "#7a8a7a", c6: "#4a6a5a", primary: "#2a5a3a", secondary: "#3a6a7a", accent: "#5a7a5a", deep: "#1a3a2a", warm: "#7a8a7a", cool: "#4a6a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a5a3a", build: "#3a6a7a", connect: "#5a7a5a", premium: "#1a3a2a", inspiration: [] } },
  { id: "lake-district-water",   name: "Tarn Blue",     swatch: ["#2a5a3a", "#1a5a7a", "#3a7a9a", "#001a2a", "#a0b8c8", "#3a5a5a"], palette: { id: "lake-district-water",   name: "Tarn Blue",     tagline: "Tarn · Lake · Windermere Blue",   story: "", c1: "#2a5a3a", c2: "#1a5a7a", c3: "#3a7a9a", c4: "#001a2a", c5: "#a0b8c8", c6: "#3a5a5a", primary: "#2a5a3a", secondary: "#1a5a7a", accent: "#3a7a9a", deep: "#001a2a", warm: "#a0b8c8", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a5a3a", build: "#1a5a7a", connect: "#3a7a9a", premium: "#001a2a", inspiration: [] } },
  { id: "lake-district-earth",   name: "Slate & Stone", swatch: ["#2a4a3a", "#5a6a5a", "#7a8a7a", "#1a2a1a", "#8a9a8a", "#4a5a5a"], palette: { id: "lake-district-earth",   name: "Slate & Stone", tagline: "Slate · Dry Stone · Granite",     story: "", c1: "#2a4a3a", c2: "#5a6a5a", c3: "#7a8a7a", c4: "#1a2a1a", c5: "#8a9a8a", c6: "#4a5a5a", primary: "#2a4a3a", secondary: "#5a6a5a", accent: "#7a8a7a", deep: "#1a2a1a", warm: "#8a9a8a", cool: "#4a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a4a3a", build: "#5a6a5a", connect: "#7a8a7a", premium: "#1a2a1a", inspiration: [] } },
  { id: "lake-district-dusk",    name: "Autumn Fell",   swatch: ["#2a4a3a", "#9a6a2a", "#c8901a", "#4a3a00", "#c8a860", "#5a6a4a"], palette: { id: "lake-district-dusk",    name: "Autumn Fell",   tagline: "Autumn Bracken · Amber · Warm",   story: "", c1: "#2a4a3a", c2: "#9a6a2a", c3: "#c8901a", c4: "#4a3a00", c5: "#c8a860", c6: "#5a6a4a", primary: "#2a4a3a", secondary: "#9a6a2a", accent: "#c8901a", deep: "#4a3a00", warm: "#c8a860", cool: "#5a6a4a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#2a4a3a", build: "#9a6a2a", connect: "#c8901a", premium: "#4a3a00", inspiration: [] } },
  { id: "lake-district-night",   name: "Dark Sky",      swatch: ["#001a0a", "#2a5a3a", "#1a5a7a", "#000a00", "#5a6a5a", "#3a5a5a"], palette: { id: "lake-district-night",   name: "Dark Sky",      tagline: "Dark Sky Reserve · Stars · Night", story: "", c1: "#001a0a", c2: "#2a5a3a", c3: "#1a5a7a", c4: "#000a00", c5: "#5a6a5a", c6: "#3a5a5a", primary: "#001a0a", secondary: "#2a5a3a", accent: "#1a5a7a", deep: "#000a00", warm: "#5a6a5a", cool: "#3a5a5a", c7: "#4a8a4a", success: "#4a8a4a", learn: "#001a0a", build: "#2a5a3a", connect: "#1a5a7a", premium: "#000a00", inspiration: [] } },
];

// ─────────────────────────────────────────────────────────────────────────────
// MASTER MAP
// ─────────────────────────────────────────────────────────────────────────────
export const THEME_PALETTE_VARIANTS: Record<string, ThemePaletteVariant[]> = {
  // Australia
  "outback":              OUTBACK_VARIANTS,
  "coastal-nsw":          COASTAL_NSW_VARIANTS,
  "queensland-tropical":  QUEENSLAND_TROPICAL_VARIANTS,
  "western-australia":    WESTERN_AUSTRALIA_VARIANTS,
  "south-australia":      SOUTH_AUSTRALIA_VARIANTS,
  "temperate-south":      TEMPERATE_SOUTH_VARIANTS,
  // South Africa
  "fynbos":               FYNBOS_VARIANTS,
  "highveld":             HIGHVELD_VARIANTS,
  // New Zealand
  "aotearoa":             AOTEAROA_VARIANTS,
  // Europe & UK
  "nordic":               NORDIC_VARIANTS,
  "mediterranean":        MEDITERRANEAN_VARIANTS,
  "uk-moorland":          UK_MOORLAND_VARIANTS,
  "dark-forest":          DARK_FOREST_VARIANTS,
  // North America
  "pacific-nw":           PACIFIC_NW_VARIANTS,
  "california-sw":        CALIFORNIA_SW_VARIANTS,
  "rocky-mountain":       ROCKY_MOUNTAIN_VARIANTS,
  "great-plains":         GREAT_PLAINS_VARIANTS,
  "eastern-seaboard":     EASTERN_SEABOARD_VARIANTS,
  // Asia & Tropics
  "tropical-monsoon":     TROPICAL_MONSOON_VARIANTS,
  "indian-subcontinent":  INDIAN_SUBCONTINENT_VARIANTS,
  // Africa
  "savanna":              SAVANNA_VARIANTS,
  // Latin America
  "andes-amazon":         ANDES_AMAZON_VARIANTS,
  "patagonia":            PATAGONIA_VARIANTS,
  // East Asia
  "east-asian":           EAST_ASIAN_VARIANTS,
  // Middle East & N. Africa
  "desert-oasis":         DESERT_OASIS_VARIANTS,
  // Global
  "coastal":              COASTAL_VARIANTS,
  "earthy":               EARTHY_VARIANTS,
  // Canada
  "british-columbia":     BRITISH_COLUMBIA_VARIANTS,
  "alberta":              ALBERTA_VARIANTS,
  "ontario-quebec":       ONTARIO_QUEBEC_VARIANTS,
  "maritime-canada":      MARITIME_CANADA_VARIANTS,
  "canadian-arctic":      CANADIAN_ARCTIC_VARIANTS,
  // UK regions
  "welsh-valleys":        WELSH_VALLEYS_VARIANTS,
  "northern-ireland":     NORTHERN_IRELAND_VARIANTS,
  "lake-district":        LAKE_DISTRICT_VARIANTS,
  "scottish-highlands":   DARK_FOREST_VARIANTS,  // alias
};

/** Get the default (first) variant for a theme */
export function getDefaultVariant(themeId: string): ThemePaletteVariant | null {
  return THEME_PALETTE_VARIANTS[themeId]?.[0] ?? null;
}
