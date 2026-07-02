/**
 * bridge.ts — converts between LoadInstance[] (new system) and
 * the old wizard's (Set<string> selectedLoads + QuickLoad[] + loadEdits) format.
 *
 * Also converts LoadInstance.timeSlot → scheduledSegments so that
 * createAndSaveRig.ts can save time-of-day info to Supabase via load_profiles.
 */
import { type LoadInstance, type TimeSlot, TIME_SLOTS, LEGACY_SLOT_MAP } from "./types";
import { type SeasonKey } from "@/lib/seasonDetect";
import type { LoadItem } from "@/pages/rig-hub/loads/data";

// ── TimeSlot → scheduled segments ───────────────────────────────────────────

/**
 * Convert a TimeSlot to a scheduledSegments array suitable for
 * bridgeWizardLoadsToProfile / load_profiles.dc_loads[].scheduledSegments.
 *
 * Each slot maps to a { startHour, endHour } window:
 *   early-morning → 6–8
 *   morning       → 8–10
 *   midday        → 10–14
 *   afternoon     → 14–17
 *   evening       → 17–21
 *   night         → 21–6  (wraps midnight)
 *   all-day       → returns null (continuous, no specific segment)
 */
export function timeSlotToSegments(slot: TimeSlot): { startHour: number; endHour: number }[] | null {
  const def = TIME_SLOTS.find((s) => s.id === slot);
  if (!def || slot === "all-day") return null;
  return [{ startHour: def.windowStart, endHour: def.windowEnd }];
}

// ── LoadInstance[] → LoadItem[] ──────────────────────────────────────────────

type Season = SeasonKey;

// ── Segment duration helper (internal) ──────────────────────────────────────────

function segDuration(seg: { startHour: number; endHour: number }): number {
  if (seg.endHour === seg.startHour) return 24;
  return seg.endHour >= seg.startHour
    ? seg.endHour - seg.startHour
    : (24 - seg.startHour) + seg.endHour;
}

/**
 * Derive the canonical hoursPerDay from segments.
 * This is the authoritative hours value when segments are present.
 * Falls back to the passed-in hoursPerDay when segments are absent or
 * represent the all-day sentinel [0, 24].
 */
function hoursFromSegments(
  segs: { startHour: number; endHour: number }[] | null | undefined,
  fallback: number,
): number {
  if (!segs || segs.length === 0) return fallback;
  // All-day sentinel: single [0, 24] — keep the stored hoursPerDay for always-on loads
  if (segs.length === 1 && segs[0].startHour === 0 && segs[0].endHour === 24) return fallback;
  const total = segs.reduce((sum, s) => sum + segDuration(s), 0);
  // If segment total is within floating-point noise of fallback, keep fallback
  return Math.abs(total - fallback) < 1 / 3600 ? fallback : total;
}

/** Convert LoadInstance[] → the format needed by bridgeWizardLoadsToProfile */
export function instancesToLoadItems(instances: LoadInstance[]): { dcLoads: LoadItem[]; acLoads: LoadItem[] } {
  const dcLoads: LoadItem[] = [];
  const acLoads: LoadItem[] = [];

  for (const inst of instances) {
    if (!inst.enabled) continue;
    // Use segments directly when available, fall back to timeSlot→segments
    const segments = (inst.segments && inst.segments.length > 0)
      ? inst.segments.map((s) => ({ startHour: s.startHour, endHour: s.endHour }))
      : timeSlotToSegments(inst.timeSlot);

    // CRITICAL: derive hoursPerDay from segments so the Loads tab and Power Planner
    // always show the same hours. If the user dragged a segment to 2h, hoursPerDay
    // must be 2h in the DB — not whatever it was when the load was first added.
    const canonicalHours = hoursFromSegments(segments, inst.hoursPerDay);

    const item: LoadItem = {
      id: inst.id,
      presetId: inst.presetId,
      label: inst.label,
      icon: inst.icon,
      watts: inst.watts,
      hoursPerDay: canonicalHours,
      qty: inst.qty,
      type: inst.isAc ? "ac" : "dc",
      category: inst.category,
      enabled: inst.enabled,
      loadCycle: inst.dutyCycle < 1 ? inst.dutyCycle : undefined,
      notes: inst.notes,
      loadClass: inst.activeSeasons.length > 0 ? "seasonal" : "year-round",
      activeSeasons: inst.activeSeasons.length > 0 ? inst.activeSeasons as Season[] : undefined,
      priority: "flexible",
      usageMode: "continuous",
      // Key field: carry precise segment data into the loads page for timeline rendering
      scheduledSegments: segments ?? undefined,
      standbyWatts: inst.standbyWatts,
    } as LoadItem;
    if (inst.isAc) acLoads.push(item);
    else dcLoads.push(item);
  }

  return { dcLoads, acLoads };
}

/** Convert LoadInstance[] to timeOverrides format for createAndSaveRig.ts */
export function instancesToTimeOverrides(
  instances: LoadInstance[],
): Record<string, { segments: { startHour: number; endHour: number }[] }> {
  const overrides: Record<string, { segments: { startHour: number; endHour: number }[] }> = {};
  for (const inst of instances) {
    if (!inst.enabled) continue;
    // Prefer precise segments over timeSlot mapping
    if (inst.segments && inst.segments.length > 0) {
      overrides[inst.presetId] = {
        segments: inst.segments.map((s) => ({ startHour: s.startHour, endHour: s.endHour })),
      };
    } else {
      const segs = timeSlotToSegments(inst.timeSlot);
      if (segs) {
        overrides[inst.presetId] = { segments: segs };
      }
    }
  }
  return overrides;
}

/** Convert LoadItem[] (from Supabase load_profiles) → LoadInstance[] */
export function loadItemsToInstances(dcLoads: LoadItem[], acLoads: LoadItem[]): LoadInstance[] {
  const all = [...dcLoads, ...acLoads];
  return all.map((item) => {
    // Recover segments from scheduledSegments (precise) or derive from timeSlot (coarse)
    const rawSegs = (item as LoadItem & { scheduledSegments?: { startHour: number; endHour: number }[] }).scheduledSegments;
    let segments = rawSegs?.map((s) => ({ startHour: s.startHour, endHour: s.endHour })) ?? [];
    let timeSlot: TimeSlot = "all-day";

    // Try to derive timeSlot from first segment for backward compat
    if (segments.length > 0) {
      const startHour = segments[0].startHour;
      const matchedSlot = TIME_SLOTS.find((s) => s.id !== "all-day" && s.windowStart === Math.floor(startHour));
      if (matchedSlot) timeSlot = matchedSlot.id;
    }

    // Also check legacy slot name stored directly
    const legacySlot = (item as LoadItem & { timeSlot?: string }).timeSlot;
    if (legacySlot && LEGACY_SLOT_MAP[legacySlot]) {
      timeSlot = LEGACY_SLOT_MAP[legacySlot];
      // If we have no precise segments but have a legacy slot, derive from slot
      if (!segments.length) {
        segments = timeSlotToSegments(timeSlot) ?? [];
      }
    }

    // CRITICAL: recompute hoursPerDay from segments to fix any stale DB values.
    const canonicalHours = hoursFromSegments(segments, item.hoursPerDay);

    // Normalize startHour===endHour sentinel to a proper all-day [0,24] segment.
    // This is the canonical representation for always-on loads like Starlink
    // (stored as [8,8] meaning "wraps full 24h starting at 8am").
    // Without this, TimelinePreview renders a dot instead of a full bar.
    const normalizedSegments = segments.map((s) =>
      s.startHour === s.endHour ? { startHour: 0, endHour: 24 } : s
    );

    return {
      id: item.id,
      presetId: item.presetId ?? item.id,
      label: item.label,
      icon: item.icon ?? "ri-plug-line",
      watts: item.watts,
      hoursPerDay: canonicalHours,
      dutyCycle: item.loadCycle ?? 1,
      isAc: item.type === "ac",
      qty: item.qty ?? 1,
      category: item.category,
      enabled: item.enabled ?? true,
      activeSeasons: (item.activeSeasons ?? []) as SeasonKey[],
      segments: normalizedSegments,
      timeSlot,
      notes: item.notes,
      standbyWatts: item.standbyWatts,
    };
  });
}