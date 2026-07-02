import { useState, useEffect } from "react";
import { getActivePalette, PALETTE_STORAGE_KEY, PALETTES, applyPalette, type SitePalette } from "@/lib/palette";
import { safeJsonParse } from "@/lib/storageSchemas";
import { z } from "zod";

const PLANNING_DEST_KEY = "offgrid_active_setup";
const PlanningDestSchema = z.object({
  planning_destination: z.object({
    paletteId: z.string().optional(),
    expiresAt: z.string().nullable().optional(),
  }).passthrough().optional(),
}).passthrough();

function getPlanningPalette(): SitePalette | null {
  const info = safeJsonParse(localStorage.getItem(PLANNING_DEST_KEY), PlanningDestSchema, null);
  if (!info) return null;
  const dest = info.planning_destination;
  if (!dest?.paletteId) return null;
  // Check expiry
  if (dest.expiresAt && new Date(dest.expiresAt) < new Date()) return null;
  return PALETTES.find((p) => p.id === dest.paletteId) ?? null;
}

function getEffectivePalette(): SitePalette {
  return getPlanningPalette() ?? getActivePalette();
}

/**
 * Returns the currently active palette and re-renders whenever it changes.
 * Priority: planning destination palette > user-saved palette
 */
export function usePalette(): SitePalette {
  const [palette, setPalette] = useState<SitePalette>(getEffectivePalette);

  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key !== PALETTE_STORAGE_KEY && e.key !== PLANNING_DEST_KEY) return;
      const effective = getEffectivePalette();
      applyPalette(effective);
      setPalette(effective);
    }
    function syncAuto() {
      const effective = getEffectivePalette();
      applyPalette(effective);
      setPalette(effective);
    }
    window.addEventListener("storage", sync);
    window.addEventListener("offgrid:palette-auto-applied", syncAuto);
    window.addEventListener("offgrid:setup-saved", syncAuto);
    window.addEventListener("offgrid:planning-dest-changed", syncAuto);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("offgrid:palette-auto-applied", syncAuto);
      window.removeEventListener("offgrid:setup-saved", syncAuto);
      window.removeEventListener("offgrid:planning-dest-changed", syncAuto);
    };
  }, []);

  return palette;
}

/** Call this after saving/clearing a planning destination so usePalette refreshes */
export function notifyPlanningDestChanged(): void {
  const effective = getEffectivePalette();
  applyPalette(effective);
  window.dispatchEvent(new CustomEvent("offgrid:planning-dest-changed"));
}
