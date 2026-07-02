/**
 * useFirstVisit — tracks whether a user has visited a page before
 *
 * Storage strategy:
 * - Guests: localStorage (per-device, persists across sessions)
 * - Members: Supabase user_preferences (cross-device sync)
 *
 * Keys are scoped by pathname, with optional sub-keys for modals/tabs.
 * Once dismissed, an intro is NEVER shown again unless the user resets.
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

const STORAGE_PREFIX = "offgrid_page_intro_";

interface FirstVisitState {
  /** true = already seen, false = first visit, null = still loading */
  hasSeen: boolean | null;
  markSeen: () => void;
  reset: () => void;
}

function getStorageKey(pagePath: string, subKey?: string): string {
  const clean = pagePath.replace(/\//g, "_").replace(/^_/, "").replace(/_$/, "");
  return `${STORAGE_PREFIX}${clean}${subKey ? `_${subKey}` : ""}`;
}

export function useFirstVisit(pagePath: string, subKey?: string): FirstVisitState {
  const [hasSeen, setHasSeen] = useState<boolean | null>(null);
  const storageKey = getStorageKey(pagePath, subKey);

  // Check localStorage immediately (fast path)
  useEffect(() => {
    try {
      const localValue = localStorage.getItem(storageKey);
      if (localValue === "1") {
        setHasSeen(true);
        return;
      }
    } catch { /* ignore */ }
    setHasSeen(false);
  }, [storageKey]);

  const markSeen = useCallback(() => {
    setHasSeen(true);
    try {
      localStorage.setItem(storageKey, "1");
    } catch { /* ignore */ }
  }, [storageKey]);

  const reset = useCallback(() => {
    setHasSeen(false);
    try {
      localStorage.removeItem(storageKey);
    } catch { /* ignore */ }
  }, [storageKey]);

  return { hasSeen, markSeen, reset };
}

/**
 * Hook for members that syncs with Supabase user_preferences.
 * Falls back to localStorage for guests.
 */
export function useFirstVisitSynced(
  pagePath: string,
  userId: string | null,
  subKey?: string
): FirstVisitState {
  const [hasSeen, setHasSeen] = useState<boolean | null>(null);
  const storageKey = getStorageKey(pagePath, subKey);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      // Fast path: check localStorage first
      try {
        const localValue = localStorage.getItem(storageKey);
        if (localValue === "1") {
          if (!cancelled) setHasSeen(true);
          return;
        }
      } catch { /* ignore */ }

      // If logged in, also check Supabase for cross-device sync
      if (userId) {
        try {
          const { data } = await supabase
            .from("user_preferences")
            .select("seen_page_intros")
            .eq("user_id", userId)
            .maybeSingle();

          const seenIntros = (data?.seen_page_intros as string[] | null) ?? [];
          if (seenIntros.includes(storageKey)) {
            // Sync to localStorage for next time
            try {
              localStorage.setItem(storageKey, "1");
            } catch { /* ignore */ }
            if (!cancelled) setHasSeen(true);
            return;
          }
        } catch { /* ignore — localStorage is the fallback */ }
      }

      if (!cancelled) setHasSeen(false);
    }

    check();
    return () => { cancelled = true; };
  }, [storageKey, userId]);

  const markSeen = useCallback(async () => {
    setHasSeen(true);
    try {
      localStorage.setItem(storageKey, "1");
    } catch { /* ignore */ }

    if (userId) {
      try {
        const { data } = await supabase
          .from("user_preferences")
          .select("seen_page_intros")
          .eq("user_id", userId)
          .maybeSingle();

        const existing = (data?.seen_page_intros as string[] | null) ?? [];
        if (!existing.includes(storageKey)) {
          await supabase
            .from("user_preferences")
            .upsert(
              {
                user_id: userId,
                seen_page_intros: [...existing, storageKey],
                updated_at: new Date().toISOString(),
              },
              { onConflict: "user_id" }
            );
        }
      } catch { /* ignore */ }
    }
  }, [storageKey, userId]);

  const reset = useCallback(async () => {
    setHasSeen(false);
    try {
      localStorage.removeItem(storageKey);
    } catch { /* ignore */ }

    if (userId) {
      try {
        const { data } = await supabase
          .from("user_preferences")
          .select("seen_page_intros")
          .eq("user_id", userId)
          .maybeSingle();

        const existing = (data?.seen_page_intros as string[] | null) ?? [];
        const filtered = existing.filter((k) => k !== storageKey);
        await supabase
          .from("user_preferences")
          .upsert(
            {
              user_id: userId,
              seen_page_intros: filtered,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id" }
          );
      } catch { /* ignore */ }
    }
  }, [storageKey, userId]);

  return { hasSeen, markSeen, reset };
}

/**
 * Bulk reset all page intros — useful for "Replay first-time tips" in settings.
 */
export function resetAllPageIntros(): void {
  try {
    const keys = Object.keys(localStorage).filter((k) =>
      k.startsWith(STORAGE_PREFIX)
    );
    keys.forEach((k) => localStorage.removeItem(k));
  } catch { /* ignore */ }
}