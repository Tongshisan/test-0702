import { useState, useEffect } from "react";
import { getSlidesForPalette } from "@/lib/heroSlides";
import { loadSampleBuildsAsync } from "@/lib/systemData";
import { loadSavedPaletteId } from "@/lib/palette";

/**
 * Maps PreBuildState BUILD_TYPES ids → heroSlides buildTypes tags.
 * The slide system uses different tag names to the sample_systems system_type.
 */
const BUILD_TYPE_TO_SLIDE_TAG: Record<string, string> = {
  van:    "van",
  rv:     "caravan",
  cabin:  "cabin",
  marine: "boat",
  ute:    "vehicle",
  shed:   "cabin",   // no shed-specific slides — cabin is closest
};

/**
 * Returns a map of buildTypeId → image URL.
 *
 * Priority order:
 *   1. Regional slide image matching the active palette + build type
 *      (these are curated per-region so a Tropical North user sees Reef/Daintree)
 *   2. DB sample_systems image_url (generic fallback)
 *   3. null (caller renders icon placeholder)
 */
export function usePaletteAwareSampleImages(
  paletteId?: string,
): Record<string, string | null> {
  const [imageMap, setImageMap] = useState<Record<string, string | null>>({});

  useEffect(() => {
    const effectivePaletteId = paletteId ?? loadSavedPaletteId();

    // Build regional image map from heroSlides — one image per build type
    const regionalMap: Record<string, string> = {};
    const buildTypeIds = Object.keys(BUILD_TYPE_TO_SLIDE_TAG);

    buildTypeIds.forEach((btId) => {
      const slideTag = BUILD_TYPE_TO_SLIDE_TAG[btId];
      // Get slides weighted to this build type (matching slides come first)
      const slides = getSlidesForPalette(effectivePaletteId, slideTag);
      // Pick the first slide that actually matches this build type
      const match = slides.find((s) => s.buildTypes.includes(slideTag));
      if (match) {
        regionalMap[btId] = match.src;
      }
    });

    // Fill any gaps from DB (types with no regional slide match)
    const missingTypes = buildTypeIds.filter((id) => !regionalMap[id]);

    if (missingTypes.length === 0) {
      // All covered by regional slides — no DB call needed
      setImageMap(regionalMap);
      return;
    }

    // Fetch DB images only to fill gaps
    loadSampleBuildsAsync()
      .then((samples) => {
        const dbMap: Record<string, string | null> = {};
        for (const s of samples) {
          if (!dbMap[s.systemType] && s.imageUrl) {
            dbMap[s.systemType] = s.imageUrl;
          }
        }

        // Merge: regional takes priority, DB fills gaps
        const merged: Record<string, string | null> = { ...regionalMap };
        missingTypes.forEach((btId) => {
          // Map btId back to system_type used in DB
          const dbKey = btId === "marine" ? "marine" : btId;
          merged[btId] = dbMap[dbKey] ?? null;
        });

        setImageMap(merged);
      })
      .catch(() => {
        // DB failed — use regional only (some may be null)
        const fallback: Record<string, string | null> = {};
        buildTypeIds.forEach((id) => {
          fallback[id] = regionalMap[id] ?? null;
        });
        setImageMap(fallback);
      });
  }, [paletteId]);

  return imageMap;
}
