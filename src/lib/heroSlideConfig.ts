/**
 * Seasonal Hero Slide System
 *
 * Slides are selected based on:
 *   1. The user's active palette (region)
 *   2. The seasons they've selected in their setup
 *   3. Their build type (van, cabin, boat, caravan, etc.)
 *
 * Season distribution rules (always 4 slides shown):
 *   1 season  → all 4 slides from that season
 *   2 seasons → 2 slides from each season
 *   3 seasons → 1 slide from each + 1 extra from a randomly chosen season
 *   4 seasons → 1 slide from each season
 *
 * Slide types:
 *   'static' → admin-curated image with overlay text/data
 *   'build'  → themed build photo (van/cabin/boat/caravan) matching palette + season
 *
 * Admin slides (from DB) take priority over the fallback heroSlides.ts library.
 * If no admin slides exist for a palette+season combo, falls back to heroSlides.ts.
 */

export interface AdminHeroSlide {
  id: string;
  title: string;
  slide_type: "static" | "build";
  palette_id: string | null;
  season: string | null;
  build_types: string[];
  image_url: string;
  image_prompt: string | null;
  overlay_eyebrow: string | null;
  overlay_headline: string | null;
  overlay_sub: string | null;
  overlay_cta_label: string | null;
  overlay_cta_path: string | null;
  data_badges: DataBadge[];
  is_active: boolean;
  sort_order: number;
  claude_brief: string | null;
}

export interface DataBadge {
  icon: string;
  label: string;
  value: string;
}

export type Season = "summer" | "autumn" | "winter" | "spring";

export const SEASON_LABELS: Record<Season, string> = {
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
  spring: "Spring",
};

export const SEASON_ICONS: Record<Season, string> = {
  summer: "ri-sun-fill",
  autumn: "ri-leaf-line",
  winter: "ri-snowy-line",
  spring: "ri-plant-line",
};

export const SEASON_COLORS: Record<Season, string> = {
  summer: "#f97316",
  autumn: "#eab308",
  winter: "#38bdf8",
  spring: "#22c55e",
};

const ALL_SEASONS: Season[] = ["summer", "autumn", "winter", "spring"];

/**
 * Given a list of selected seasons, return a 4-slot array of seasons
 * following the distribution rules.
 */
export function buildSeasonSlots(selectedSeasons: Season[]): Season[] {
  const count = selectedSeasons.length;

  if (count === 0) {
    // No seasons selected — use all 4
    return [...ALL_SEASONS];
  }

  if (count === 1) {
    // All 4 from the single season
    return [selectedSeasons[0], selectedSeasons[0], selectedSeasons[0], selectedSeasons[0]];
  }

  if (count === 2) {
    // 2 from each
    return [selectedSeasons[0], selectedSeasons[0], selectedSeasons[1], selectedSeasons[1]];
  }

  if (count === 3) {
    // 1 from each + 1 extra from a randomly chosen season
    const randomExtra = selectedSeasons[Math.floor(Math.random() * 3)];
    const slots = [...selectedSeasons, randomExtra] as Season[];
    // Shuffle so the extra isn't always last
    return slots.sort(() => Math.random() - 0.5);
  }

  // 4 seasons — 1 from each
  return [...selectedSeasons] as Season[];
}

/**
 * Filter admin slides for a given palette + season + build type.
 * Slides with null palette_id match any palette.
 * Slides with null season match any season.
 * Slides with empty build_types match any build type.
 */
export function filterSlidesForSlot(
  slides: AdminHeroSlide[],
  paletteId: string,
  season: Season,
  buildType: string | null,
): AdminHeroSlide[] {
  return slides.filter((s) => {
    const paletteMatch = !s.palette_id || s.palette_id === paletteId;
    const seasonMatch = !s.season || s.season === season;
    const buildMatch =
      !s.build_types ||
      s.build_types.length === 0 ||
      !buildType ||
      s.build_types.includes(buildType);
    return paletteMatch && seasonMatch && buildMatch;
  });
}

/**
 * Pick one slide for a slot, preferring:
 *   1. Exact palette + season + build type match
 *   2. Palette + season match (any build type)
 *   3. Season match only (any palette)
 *   4. Any active slide
 */
export function pickSlideForSlot(
  slides: AdminHeroSlide[],
  paletteId: string,
  season: Season,
  buildType: string | null,
  usedIds: Set<string>,
): AdminHeroSlide | null {
  const tryPick = (candidates: AdminHeroSlide[]): AdminHeroSlide | null => {
    const unused = candidates.filter((s) => !usedIds.has(s.id));
    if (unused.length > 0) return unused[Math.floor(Math.random() * unused.length)];
    // Allow reuse if nothing else available
    if (candidates.length > 0) return candidates[Math.floor(Math.random() * candidates.length)];
    return null;
  };

  // Tier 1: exact match
  const tier1 = filterSlidesForSlot(slides, paletteId, season, buildType);
  const pick1 = tryPick(tier1);
  if (pick1) return pick1;

  // Tier 2: palette + season, any build
  const tier2 = slides.filter(
    (s) => (!s.palette_id || s.palette_id === paletteId) && (!s.season || s.season === season),
  );
  const pick2 = tryPick(tier2);
  if (pick2) return pick2;

  // Tier 3: season only
  const tier3 = slides.filter((s) => !s.season || s.season === season);
  const pick3 = tryPick(tier3);
  if (pick3) return pick3;

  // Tier 4: anything
  return tryPick(slides);
}

/**
 * Build the final 4-slide sequence from admin slides + season slots.
 * Returns null entries where no admin slide is available (caller falls back to heroSlides.ts).
 */
export function buildSeasonalSlideSequence(
  adminSlides: AdminHeroSlide[],
  paletteId: string,
  selectedSeasons: Season[],
  buildType: string | null,
): Array<AdminHeroSlide | null> {
  const slots = buildSeasonSlots(selectedSeasons);
  const usedIds = new Set<string>();
  const result: Array<AdminHeroSlide | null> = [];

  for (const season of slots) {
    const slide = pickSlideForSlot(adminSlides, paletteId, season, buildType, usedIds);
    if (slide) usedIds.add(slide.id);
    result.push(slide);
  }

  return result;
}
