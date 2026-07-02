/**
 * useActiveRig — Single source of truth for "which rig am I working on"
 *
 * Merged from: useActiveBuild + useActiveRig (old) + useActiveSetup
 *
 * Rules:
 * - localStorage first (fast, synchronous)
 * - Syncs to Supabase profiles.active_system_id (persistent across devices)
 * - Broadcasts offgrid:active-rig-changed so all consumers re-render
 * - Also fires legacy offgrid:active-build-changed for backwards compat
 * - Also fires legacy offgrid:setup-saved for backwards compat
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { loadAllSystemsAsync, getActiveSystemId, setActiveSystemId } from "@/lib/systemData";
import type { OffGridSystem } from "@/lib/systemData";

// ── Storage & event constants ─────────────────────────────────────────────────
const STORAGE_KEY = "offgrid_active_rig_id";
const LEGACY_STORAGE_KEY = "offgrid_active_system_id";
const LEGACY_SETUP_KEY = "offgrid_active_setup";
const CHANGE_EVENT = "offgrid:active-rig-changed";
const LEGACY_CHANGE_EVENT = "offgrid:active-build-changed";
const SAVE_EVENT = "offgrid:rig-saved";
const LEGACY_SAVE_EVENT = "offgrid:setup-saved";

// ── Migrate old localStorage keys on first load ───────────────────────────────
function migrateStorageKeys(): void {
  try {
    // Migrate offgrid_active_system_id → offgrid_active_rig_id
    if (!localStorage.getItem(STORAGE_KEY)) {
      const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacy) localStorage.setItem(STORAGE_KEY, legacy);
    }
    // Migrate offgrid_systems_v2 → offgrid_rigs_v2
    if (!localStorage.getItem("offgrid_rigs_v2")) {
      const legacy = localStorage.getItem("offgrid_systems_v2");
      if (legacy) localStorage.setItem("offgrid_rigs_v2", legacy);
    }
  } catch { /* ignore */ }
}

// ── Read active rig ID (checks new key first, falls back to legacy) ───────────
function readActiveRigId(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY)
      ?? localStorage.getItem(LEGACY_STORAGE_KEY)
      ?? getActiveSystemId();
  } catch { return null; }
}

// ── Write active rig ID (writes both new and legacy keys) ────────────────────
function writeActiveRigId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(STORAGE_KEY, id);
      localStorage.setItem(LEGACY_STORAGE_KEY, id); // legacy compat
    } else {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    }
    setActiveSystemId(id); // systemData.ts compat
  } catch { /* ignore */ }
}

// ── Broadcast rig change to all consumers ────────────────────────────────────
export function broadcastActiveRigChange(rigId: string | null): void {
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: { rigId } }));
  // Legacy compat — old consumers listen for these
  window.dispatchEvent(new CustomEvent(LEGACY_CHANGE_EVENT, { detail: { buildId: rigId } }));
}

// ── Broadcast rig saved ───────────────────────────────────────────────────────
export function notifyRigSaved(): void {
  window.dispatchEvent(new CustomEvent(SAVE_EVENT));
  window.dispatchEvent(new CustomEvent(LEGACY_SAVE_EVENT)); // legacy compat
}

// ── Set active rig globally (localStorage + Supabase + broadcast) ─────────────
export async function setActiveRigGlobal(
  rigId: string | null,
  userId?: string | null
): Promise<void> {
  writeActiveRigId(rigId);
  broadcastActiveRigChange(rigId);

  if (userId && rigId) {
    supabase
      .from("profiles")
      .update({ active_system_id: rigId, updated_at: new Date().toISOString() })
      .eq("id", userId)
      .then(() => {})
      .catch(() => {});
  }
}

// ── Legacy alias (used by many existing files) ────────────────────────────────
export const setActiveBuildGlobal = setActiveRigGlobal;
export const broadcastActiveBuildChange = broadcastActiveRigChange;

// ── Hook return type ──────────────────────────────────────────────────────────
export interface ActiveRigState {
  // Primary (new names)
  activeRigId: string | null;
  activeRig: OffGridSystem | null;
  allRigs: OffGridSystem[];
  loading: boolean;
  setActiveRig: (id: string) => Promise<void>;
  refreshRigs: () => Promise<void>;
  // Legacy aliases (backwards compat — remove in Phase 6)
  activeBuildId: string | null;
  activeBuild: OffGridSystem | null;
  allBuilds: OffGridSystem[];
  setActiveBuild: (id: string) => Promise<void>;
  refreshBuilds: () => Promise<void>;
  activeSystemId: string | null;
  setActive: (id: string | null) => Promise<void>;
}

// ── Main hook ─────────────────────────────────────────────────────────────────
export function useActiveRig(): ActiveRigState {
  const { user, authReady } = useAuth();
  const [activeRigId, setActiveRigId] = useState<string | null>(() => {
    migrateStorageKeys();
    return readActiveRigId();
  });
  const [allRigs, setAllRigs] = useState<OffGridSystem[]>([]);
  const [loading, setLoading] = useState(true);
  // Ref to deduplicate overlapping refreshRigs() calls across multiple
  // useActiveRig consumers (navbar, hero, sidebar, etc.)
  const refreshPromiseRef = useRef<Promise<OffGridSystem[]> | null>(null);

  const refreshRigs = useCallback(async () => {
    // If auth is not ready AND user is not set, skip. But if user is set, run
    // anyway — authReady might lag behind user state when profile fetch is slow.
    if (!authReady && !user) return;

    // If another instance is already refreshing, await that same promise
    // instead of firing a duplicate Supabase query.
    if (refreshPromiseRef.current) {
      try {
        const rigs = await refreshPromiseRef.current;
        setAllRigs(rigs);
        const storedId = readActiveRigId();

        // Priority 1: localStorage
        let validId = rigs.find((r) => r.id === storedId)?.id ?? null;

        // Priority 2: Supabase profile.active_system_id
        if (!validId && user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("active_system_id")
            .eq("id", user.id)
            .maybeSingle();
          validId = rigs.find((r) => r.id === profile?.active_system_id)?.id ?? null;
        }

        // Priority 3: first rig
        validId = validId ?? rigs[0]?.id ?? null;

        if (validId !== storedId) writeActiveRigId(validId);
        setActiveRigId(validId);
      } catch {
        setAllRigs([]);
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);

    // Pass explicit null when guest so systemData.ts skips getSession() entirely.
    const userId = user ? user.id : null;

    const promise = loadAllSystemsAsync(userId);
    refreshPromiseRef.current = promise;

    try {
      let rigs: OffGridSystem[];
      try {
        rigs = await promise;
      } catch (innerErr) {
        // The hasAuth crash happens here when Supabase auth internals throw.
        // Recover gracefully by returning empty array so UI doesn't crash.
        console.warn("[useActiveRig] loadAllSystemsAsync threw (possible hasAuth crash):", innerErr);
        rigs = [];
      }
      setAllRigs(rigs);
      const storedId = readActiveRigId();

      // Priority 1: localStorage (user explicitly switched)
      let validId = rigs.find((r) => r.id === storedId)?.id ?? null;

      // Priority 2: Supabase profile.active_system_id (cross-device sync)
      if (!validId && user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("active_system_id")
          .eq("id", user.id)
          .maybeSingle();
        validId = rigs.find((r) => r.id === profile?.active_system_id)?.id ?? null;
      }

      // Priority 3: first rig (fallback)
      validId = validId ?? rigs[0]?.id ?? null;

      if (validId !== storedId) writeActiveRigId(validId);
      setActiveRigId(validId);
    } catch (err) {
      console.warn("[useActiveRig] refreshRigs failed:", err);
      setAllRigs([]);
    } finally {
      setLoading(false);
      refreshPromiseRef.current = null;
    }
  }, [authReady, user]);

  useEffect(() => { refreshRigs(); }, [refreshRigs]);

  // Listen for rig changes (new event)
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ rigId: string | null }>).detail;
      setActiveRigId(detail.rigId);
    };
    window.addEventListener(CHANGE_EVENT, handler);
    return () => window.removeEventListener(CHANGE_EVENT, handler);
  }, []);

  // Listen for legacy build-changed event
  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<{ buildId: string | null }>).detail;
      setActiveRigId(detail.buildId);
    };
    window.addEventListener(LEGACY_CHANGE_EVENT, handler);
    return () => window.removeEventListener(LEGACY_CHANGE_EVENT, handler);
  }, []);

  // Listen for rig-saved / setup-saved events
  useEffect(() => {
    const handler = () => refreshRigs();
    window.addEventListener(SAVE_EVENT, handler);
    window.addEventListener(LEGACY_SAVE_EVENT, handler);
    return () => {
      window.removeEventListener(SAVE_EVENT, handler);
      window.removeEventListener(LEGACY_SAVE_EVENT, handler);
    };
  }, [refreshRigs]);

  const setActiveRig = useCallback(async (id: string) => {
    await setActiveRigGlobal(id, user?.id);
    setActiveRigId(id);
  }, [user?.id]);

  const activeRig = allRigs.find((r) => r.id === activeRigId) ?? allRigs[0] ?? null;

  return {
    // Primary
    activeRigId: activeRig?.id ?? null,
    activeRig,
    allRigs,
    loading,
    setActiveRig,
    refreshRigs,
    // Legacy aliases
    activeBuildId: activeRig?.id ?? null,
    activeBuild: activeRig,
    allBuilds: allRigs,
    setActiveBuild: setActiveRig,
    refreshBuilds: refreshRigs,
    activeSystemId: activeRig?.id ?? null,
    setActive: setActiveRig,
  };
}

// ── Legacy hook aliases (so old imports still work) ───────────────────────────
export function useActiveBuild() { return useActiveRig(); }

// ── ActiveSetupInfo type (for useActiveSetup consumers) ──────────────────────
export interface PlanningDestination {
  locationName: string;
  paletteId: string;
  regionLabel: string;
  regionCode: string;
  expiresAt?: string | null;
}

export interface ActiveSetupInfo {
  id: string | null;
  name: string | null;
  system_type: string | null;
  system_label: string | null;
  voltage_num: number | null;
  location_country: string | null;
  location_name: string | null;
  planning_destination: PlanningDestination | null;
  ready: boolean;
}

// ── notifySetupSaved alias ────────────────────────────────────────────────────
export { notifyRigSaved as notifySetupSaved };