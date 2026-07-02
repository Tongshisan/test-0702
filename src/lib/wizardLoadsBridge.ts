/**
 * wizardLoadsBridge.ts
 *
 * Bridges wizard loads (QuickLoad + TimeOverride + LoadEdit) to the /loads page
 * SavedLoadProfile format, preserving segment timing as scheduledSegments on each LoadItem.
 *
 * Flow:
 *  1. Wizard finalises → createAndSaveRig() calls bridgeWizardLoadsToProfile()
 *  2. LoadItem.scheduledSegments stores the dragged timeline segments
 *  3. /loads Hourly tab reads scheduledSegments and renders them in TimelinePreview
 *     (same component as the wizard — consistent visual experience)
 */

import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type SeasonKey } from "@/lib/seasonDetect";
import type { LoadItem } from "@/pages/rig-hub/loads/data";
import { getLoadColor } from "@/lib/loadColors";
import {
  getSeasonAwareDefaults,
  scaleSegmentsToHours,
  getLoadDefaults,
  totalDuration,
} from "@/components/feature/wizard/loads/utils";

interface WizardLoadBridgeInput {
  load: QuickLoad;
  timeOverrides: Record<string, { segments: { startHour: number; endHour: number }[] }>;
  loadEdits: Record<string, { watts?: number; dutyCycle?: number; variantLabel?: string; hours?: number }>;
  selectedSeasons: SeasonKey[];
}

/**
 * Convert a single wizard QuickLoad into a /loads LoadItem,
 * carrying over any dragged time segment positions as scheduledSegments.
 */
export function bridgeWizardLoad({
  load,
  timeOverrides,
  loadEdits,
  selectedSeasons,
}: WizardLoadBridgeInput): LoadItem {
  const edit = loadEdits[load.id];
  const override = timeOverrides[load.id];

  // Determine effective segments for this load
  let segments: { startHour: number; endHour: number }[] | null = null;
  if (override?.segments && override.segments.length > 0) {
    segments = override.segments;
  } else if (edit?.hours != null) {
    // User changed duration — scale default segments to match
    const defaults = selectedSeasons.length > 0
      ? getSeasonAwareDefaults(load.id, selectedSeasons)
      : getLoadDefaults(load.id);
    segments = scaleSegmentsToHours(defaults, edit.hours);
  } else {
    // Use season-aware defaults
    const defaults = selectedSeasons.length > 0
      ? getSeasonAwareDefaults(load.id, selectedSeasons)
      : getLoadDefaults(load.id);
    segments = defaults.segments;
  }

  // Compute effective hours from segments
  const hoursPerDay = segments
    ? segments.reduce((sum, seg) => {
        const dur = seg.endHour >= seg.startHour
          ? seg.endHour - seg.startHour
          : (24 - seg.startHour) + seg.endHour;
        return sum + dur;
      }, 0)
    : (edit?.hours ?? load.hours);

  // Pull seasonalDefaults + timesPer from the DB-enriched preset (AppliancePreset extends LoadPreset)
  const presetAsDb = load as unknown as {
    seasonalDefaults?: Record<string, { times_per_day: number; hours_per_use: number }>;
    timesPer?: "day" | "week" | "season";
  };

  return {
    id: `${load.id}-wiz-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    presetId: load.id,
    label: edit?.variantLabel ?? load.label,
    icon: load.icon,
    watts: edit?.watts ?? load.watts,
    hoursPerDay: Math.max(0.01, hoursPerDay),
    qty: 1,
    type: load.isAc ? "ac" : "dc",
    category: load.isAc ? "AC" : "DC",
    enabled: true,
    loadCycle: edit?.dutyCycle ?? load.dutyCycle,
    priority: load.tier === "essential" ? "critical" : load.tier === "comfort" ? "flexible" : "opportunistic",
    usageMode: "continuous",
    notes: load.realityNote,
    // Key bridge field: carry wizard timeline positions into the loads page
    scheduledSegments: segments ?? null,
  } as LoadItem;
}

/**
 * Convert a full set of active wizard loads to /loads format LoadItem arrays.
 * Splits into DC and AC.
 */
export function bridgeWizardLoadsToProfile(
  activeLoads: QuickLoad[],
  timeOverrides: Record<string, { segments: { startHour: number; endHour: number }[] }>,
  loadEdits: Record<string, { watts?: number; dutyCycle?: number; variantLabel?: string; hours?: number }>,
  selectedSeasons: SeasonKey[],
): { dcLoads: LoadItem[]; acLoads: LoadItem[] } {
  const dcLoads: LoadItem[] = [];
  const acLoads: LoadItem[] = [];

  for (const load of activeLoads) {
    const item = bridgeWizardLoad({ load, timeOverrides, loadEdits, selectedSeasons });
    if (load.isAc) acLoads.push(item);
    else dcLoads.push(item);
  }

  return { dcLoads, acLoads };
}

/**
 * Get the canonical colour for a load id — same source as the wizard timeline.
 * Used so the /loads page Hourly tab renders with the same colours.
 */
export { getLoadColor };