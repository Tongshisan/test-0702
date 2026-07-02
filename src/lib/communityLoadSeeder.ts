/**
 * communityLoadSeeder — seeds the most common loads for a build type.
 *
 * Now powered by the Load Intelligence Engine (loadIntelligence.ts).
 * Uses SMART_DEFAULTS as the single source of truth for curated load lists.
 */

import {
  DC_LOAD_PRESETS,
  AC_LOAD_PRESETS,
  loadAllLoadProfilesAsync,
  upsertLoadProfileAsync,
  type LoadItem,
  type SavedLoadProfile,
} from "@/pages/rig-hub/loads/data";
import { getCuratedDcIds, getCuratedAcIds } from "@/lib/loadIntelligence";

function makeLoadItem(preset: { id: string; label: string; icon: string; watts: number; continuousWatts?: number; peakWatts?: number; loadCycle?: number; hoursPerDay: number; qty: number; type: "dc" | "ac"; category: string; notes?: string; priority?: string; usageMode?: string; cycleCount?: number; cycleDurationMinutes?: number; concurrentGroup?: string }): LoadItem {
  return {
    id: `${preset.id}-seed-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    presetId: preset.id,
    label: preset.label,
    icon: preset.icon,
    watts: preset.watts,
    continuousWatts: preset.continuousWatts,
    peakWatts: preset.peakWatts,
    loadCycle: preset.loadCycle,
    hoursPerDay: preset.hoursPerDay,
    qty: preset.qty,
    type: preset.type,
    category: preset.category,
    enabled: true,
    notes: preset.notes,
    priority: preset.priority as "critical" | "flexible" | "opportunistic" | undefined,
    usageMode: preset.usageMode as "continuous" | "cyclic" | undefined,
    cycleCount: preset.cycleCount,
    cycleDurationMinutes: preset.cycleDurationMinutes,
    concurrentGroup: preset.concurrentGroup as import("@/pages/rig-hub/loads/data").ConcurrentGroup | undefined,
  };
}

export async function seedCommunityLoads(systemId: string, buildType: string): Promise<void> {
  try {
    // Check if a profile already exists for this system
    const existing = await loadAllLoadProfilesAsync(systemId);
    if (existing.length > 0) return; // already has loads — don't overwrite

    // Use the Load Intelligence Engine for curated defaults
    const dcIds = getCuratedDcIds(buildType);
    const acIds = getCuratedAcIds(buildType);

    const dcLoads: LoadItem[] = dcIds
      .map((id) => DC_LOAD_PRESETS.find((p) => p.id === id))
      .filter((p): p is (typeof DC_LOAD_PRESETS)[number] => p !== undefined)
      .map(makeLoadItem);

    const acLoads: LoadItem[] = acIds
      .map((id) => AC_LOAD_PRESETS.find((p) => p.id === id))
      .filter((p): p is (typeof AC_LOAD_PRESETS)[number] => p !== undefined)
      .map(makeLoadItem);

    const profile: SavedLoadProfile = {
      id: `lp-community-${systemId}`,
      setupId: systemId,
      name: "Community starter pack",
      dcLoads,
      acLoads,
      savedAt: new Date().toISOString(),
    };

    await upsertLoadProfileAsync(profile);
  } catch {
    // Silent fail — loads can be added manually
  }
}
