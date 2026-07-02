/**
 * loadProfileBackfill.ts
 *
 * One-time repair utility for existing users who completed the wizard
 * before the load_profiles save bug was fixed.
 *
 * Problem: Some users have a `saved_systems` row and a `system_loads` row
 * but NO matching `load_profiles` row — so their rig hub shows empty loads.
 *
 * Strategy:
 *   1. Fetch all saved_systems for the user.
 *   2. For each system, check if a load_profiles row exists.
 *   3. If not, check system_loads for a legacy row and migrate it.
 *   4. If no system_loads either, create a minimal placeholder profile.
 *
 * This runs once per user on the dashboard load. It's idempotent — safe
 * to call multiple times.
 *
 * Usage: call backfillLoadProfilesForUser(userId) after auth stabilises.
 */

import { supabase } from "@/lib/supabase";
import { normalizeLoadProfile } from "@/lib/loadsSchema";
import { loadAllLoadProfiles, saveAllLoadProfiles } from "@/pages/rig-hub/loads/data";
import type { LoadItem } from "@/pages/rig-hub/loads/data";

const BACKFILL_COMPLETED_KEY = "offgrid_load_profile_backfill_v1";

function hasBackfillRun(): boolean {
  try {
    return localStorage.getItem(BACKFILL_COMPLETED_KEY) === "1";
  } catch {
    return false;
  }
}

function markBackfillComplete(): void {
  try {
    localStorage.setItem(BACKFILL_COMPLETED_KEY, "1");
  } catch { /* ignore */ }
}

/**
 * Converts legacy system_loads format to LoadItem[] format.
 */
function normalizeLegacyLoads(raw: unknown[] | null | undefined, type: "dc" | "ac"): LoadItem[] {
  if (!raw || !Array.isArray(raw)) return [];
  return raw.map((l, idx) => {
    const item = l as Record<string, unknown>;
    return {
      id: `backfill-${type}-${idx}-${Date.now()}`,
      presetId: (item.id as string) ?? null,
      label: (item.name as string) ?? (item.label as string) ?? `Load ${idx + 1}`,
      icon: "ri-plug-line",
      watts: Number(item.watts) || 10,
      hoursPerDay: Number(item.hours_per_day ?? item.hoursPerDay) || 1,
      qty: Number(item.qty) || 1,
      type,
      category: type === "dc" ? "DC" : "AC",
      enabled: item.enabled !== false,
      notes: null,
    } satisfies LoadItem;
  });
}

/**
 * Main backfill entry point.
 * Call this once after a user authenticates.
 */
export async function backfillLoadProfilesForUser(userId: string): Promise<void> {
  if (hasBackfillRun()) return;

  try {
    // 1. Get all saved systems
    const { data: systems, error: sysErr } = await supabase
      .from("saved_systems")
      .select("id, name")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("created_at", { ascending: true });

    if (sysErr || !systems || systems.length === 0) {
      markBackfillComplete();
      return;
    }

    // 2. Get existing load profiles
    const { data: existingProfiles } = await supabase
      .from("load_profiles")
      .select("id, system_id")
      .eq("user_id", userId);

    const coveredSystemIds = new Set((existingProfiles ?? []).map((p) => p.system_id as string));

    // 3. Find systems WITHOUT load_profiles
    const orphanedSystems = systems.filter((s) => !coveredSystemIds.has(s.id as string));

    if (orphanedSystems.length === 0) {
      markBackfillComplete();
      return;
    }

    // 4. For each orphaned system, try to find a system_loads row
    const orphanIds = orphanedSystems.map((s) => s.id as string);

    const { data: legacyLoads } = await supabase
      .from("system_loads")
      .select("system_id, dc_loads, ac_loads")
      .eq("user_id", userId)
      .in("system_id", orphanIds);

    const legacyMap = new Map<string, { dc: unknown[]; ac: unknown[] }>();
    for (const row of legacyLoads ?? []) {
      legacyMap.set(row.system_id as string, {
        dc: (row.dc_loads as unknown[]) ?? [],
        ac: (row.ac_loads as unknown[]) ?? [],
      });
    }

    // 5. Also check localStorage as final fallback
    const localProfiles = loadAllLoadProfiles();
    const localMap = new Map(localProfiles.map((p) => [p.setupId, p]));

    const now = new Date().toISOString();
    const newProfileRows: Array<{
      id: string;
      user_id: string;
      system_id: string;
      name: string;
      dc_loads: LoadItem[];
      ac_loads: LoadItem[];
      updated_at: string;
    }> = [];

    let localChanges = false;

    for (const system of orphanedSystems) {
      const systemId = system.id as string;
      const legacy = legacyMap.get(systemId);
      const local = localMap.get(systemId);

      let dcLoads: LoadItem[] = [];
      let acLoads: LoadItem[] = [];
      let profileName = "Restored Profile";

      if (local) {
        // Best source: already-normalized local profile
        dcLoads = local.dcLoads;
        acLoads = local.acLoads;
        profileName = local.name;
      } else if (legacy) {
        // Secondary: legacy system_loads format
        dcLoads = normalizeLegacyLoads(legacy.dc, "dc");
        acLoads = normalizeLegacyLoads(legacy.ac, "ac");
        profileName = "Migrated from legacy";
      } else {
        // Tertiary: empty placeholder — at least creates the row so it can be populated
        profileName = "Empty profile (needs setup)";
      }

      const profileId = `backfill-${systemId}-${Date.now()}`;

      newProfileRows.push({
        id: profileId,
        user_id: userId,
        system_id: systemId,
        name: profileName,
        dc_loads: dcLoads,
        ac_loads: acLoads,
        updated_at: now,
      });

      // Also update localStorage if we have loads but it wasn't there
      if (!local && (dcLoads.length > 0 || acLoads.length > 0)) {
        const newProfile = normalizeLoadProfile({
          id: profileId,
          setupId: systemId,
          system_id: systemId,
          name: profileName,
          dc_loads: dcLoads,
          ac_loads: acLoads,
          updated_at: now,
        });
        localProfiles.push(newProfile);
        localChanges = true;
      }
    }

    // 6. Batch upsert to Supabase
    if (newProfileRows.length > 0) {
      await supabase
        .from("load_profiles")
        .upsert(newProfileRows, { onConflict: "id" });
    }

    // 7. Persist to localStorage if we added any
    if (localChanges) {
      saveAllLoadProfiles(localProfiles);
    }

    console.info(
      `[loadProfileBackfill] Backfilled ${newProfileRows.length} load profile(s) for user ${userId}`
    );

    markBackfillComplete();
  } catch (err) {
    // Don't throw — backfill failure is non-critical, the app continues working
    console.warn("[loadProfileBackfill] Backfill failed silently:", err);
  }
}

/**
 * Force re-run the backfill even if it's already been marked complete.
 * Useful for admins or after a known data issue.
 */
export function resetBackfillFlag(): void {
  try {
    localStorage.removeItem(BACKFILL_COMPLETED_KEY);
  } catch { /* ignore */ }
}