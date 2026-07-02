/**
 * rigCategories — 7 merged functional rig categories
 *
 * Based on electrical profile, mobility, and load behaviour.
 * Replaces the 16 legacy types for image generation and recommendation grouping.
 *
 * | Category | Legacy Types | Why merged |
 * |----------|-------------|-----------|
 * | Van / RV | van, rv, motorhome, ute, truck_camper, slide_on | Identical 12V loads, alternator charging, vehicle mobility |
 * | Camper Trailer | camper_trailer, caravan | Tow-behind, no alternator, same 12V loads |
 * | Cabin / Tiny Home | cabin, tiny_home, skoolie | Full household, 24V, stationary/semi-mobile |
 * | Workshop / Shed | shed | Tool-based loads, 24V, stationary |
 * | Boat / Marine | marine | Nav, bilge, windlass — unique marine loads |
 * | Floating Home | houseboat, narrowboat | Floating cabin, full household, no sailing gear |
 * | Rooftop Tent | rooftop_tent | Minimal 12V, ultra-light, overland |
 */

export interface RigCategory {
  key: string;
  label: string;
  types: string[];
  promptDesc: string;
}

export const RIG_CATEGORIES: RigCategory[] = [
  {
    key: "van_rv",
    label: "Van / RV",
    types: ["van", "rv", "motorhome", "ute", "truck_camper", "slide_on"],
    promptDesc:
      "converted camper van or motorhome with solar panels mounted on the roof, parked in a scenic wilderness camping area",
  },
  {
    key: "camper_trailer",
    label: "Camper Trailer / Caravan",
    types: ["camper_trailer", "caravan"],
    promptDesc:
      "tow-behind camper trailer with solar panels on the roof, set up at a beautiful campsite",
  },
  {
    key: "cabin_tiny_home",
    label: "Cabin / Tiny Home",
    types: ["cabin", "tiny_home", "skoolie"],
    promptDesc:
      "rustic off-grid cabin with solar panels on the south-facing roof, surrounded by natural forest",
  },
  {
    key: "shed_workshop",
    label: "Workshop / Shed",
    types: ["shed"],
    promptDesc:
      "off-grid workshop shed with solar panels on the roof, in a rural countryside setting",
  },
  {
    key: "marine",
    label: "Boat / Marine",
    types: ["marine"],
    promptDesc:
      "sailing yacht with solar panels mounted on the stern arch, anchored in a calm turquoise bay",
  },
  {
    key: "floating_home",
    label: "Floating Home",
    types: ["houseboat", "narrowboat"],
    promptDesc:
      "charming floating houseboat with solar panels on the cabin roof, moored on calm serene water",
  },
  {
    key: "rooftop_tent",
    label: "Rooftop Tent",
    types: ["rooftop_tent"],
    promptDesc:
      "rugged overland vehicle with a rooftop tent and solar panels on the roof rack, in remote backcountry wilderness",
  },
];

export const SEASONS = ["summer", "autumn", "winter", "spring"] as const;
export type Season = (typeof SEASONS)[number];

export const SEASON_PROMPTS: Record<string, string> = {
  summer:
    "bright warm midday sun, lush green vegetation, vivid deep blue sky, high contrast sharp shadows, vibrant summer daylight with no warm amber sunset tones",
  autumn:
    "golden afternoon light, amber and copper coloured foliage, misty atmosphere, fallen leaves on ground, harvest season warmth",
  winter:
    "pale diffused overcast light, frost on ground, bare deciduous trees, cool grey sky, muted blue-grey tones with absolutely no warm amber or orange",
  spring:
    "soft golden morning light, fresh new green growth, blooming wildflowers, renewal atmosphere, gentle warmth",
};

export function getRigCategory(rigType: string): RigCategory | undefined {
  return RIG_CATEGORIES.find((c) => c.types.includes(rigType));
}

export function getRigCategoryKey(rigType: string): string | undefined {
  return getRigCategory(rigType)?.key;
}

export function getRigCategoryLabel(rigType: string): string | undefined {
  return getRigCategory(rigType)?.label;
}

/** Build a DALL-E 3 prompt for a category + season */
export function buildDallePrompt(categoryKey: string, season: string): string {
  const category = RIG_CATEGORIES.find((c) => c.key === categoryKey);
  if (!category) throw new Error(`Unknown category: ${categoryKey}`);

  const seasonEnv = SEASON_PROMPTS[season] ?? SEASON_PROMPTS.spring;

  return `Photorealistic wide-angle landscape photograph of a ${category.promptDesc} during ${season}. ${seasonEnv}. Off-grid solar power lifestyle, sustainable living. Natural muted sophisticated color palette. No text, no logos, no people visible. High detail, cinematic composition, professional travel photography quality.`;
}

/** Build a Pollinations/readdy prompt for legacy region-specific generation */
export function buildLegacyPrompt(
  regionName: string,
  season: string,
  rigType: string,
): string {
  const category = getRigCategory(rigType);
  const rig =
    category?.promptDesc ??
    `${rigType.replace(/_/g, " ")} with solar panels`;

  const seasonEnv = SEASON_PROMPTS[season] ?? SEASON_PROMPTS.spring;

  return `cinematic wide photograph of a ${rig} in the ${regionName} region during ${season}, ${seasonEnv}, unmistakably ${regionName} landscape with correct local flora and terrain, photorealistic off-grid lifestyle photography, muted sophisticated color palette, no text no logos`;
}