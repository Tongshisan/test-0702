/**
 * useLoadScheduleOverrides
 *
 * Manages ephemeral day overrides for the 6-hour load planner.
 * - Primary storage: Supabase `load_schedule_overrides` table (syncs across devices)
 * - Fallback: localStorage (when not logged in or Supabase unavailable)
 * - Overrides are keyed by rigId + loadId + date
 * - Auto-clears expired overrides (previous days)
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export type OverrideAction = "reschedule" | "skip" | "snooze";

export interface LoadOverride {
  loadId: string;
  action: OverrideAction;
  newStartHour?: number;
  newEndHour?: number;
  originalStartHour?: number;
  originalEndHour?: number;
}

// ── localStorage key ──────────────────────────────────────────────────────────

function localKey(rigId: string): string {
  const date = new Date().toISOString().split("T")[0];
  return `day_overrides_${rigId}_${date}`;
}

function readLocal(rigId: string): LoadOverride[] {
  try {
    return JSON.parse(localStorage.getItem(localKey(rigId)) ?? "[]") as LoadOverride[];
  } catch {
    return [];
  }
}

function writeLocal(rigId: string, overrides: LoadOverride[]): void {
  try {
    localStorage.setItem(localKey(rigId), JSON.stringify(overrides));
    // Prune yesterday's keys
    const today = new Date().toISOString().split("T")[0];
    const prefix = `day_overrides_${rigId}_`;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix) && !k.endsWith(today)) {
        localStorage.removeItem(k);
      }
    }
  } catch { /* ignore */ }
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useLoadScheduleOverrides(rigId: string | null) {
  const { user } = useAuth();
  const [overrides, setOverrides] = useState<LoadOverride[]>([]);
  const [syncing, setSyncing] = useState(false);
  const today = new Date().toISOString().split("T")[0];

  // ── Load overrides on mount / rigId change ────────────────────────────────
  useEffect(() => {
    if (!rigId) {
      setOverrides([]);
      return;
    }

    if (!user) {
      // Logged-out: use localStorage only
      setOverrides(readLocal(rigId));
      return;
    }

    // Logged-in: load from Supabase
    setSyncing(true);
    supabase
      .from("load_schedule_overrides")
      .select("load_id, action, new_start_hour, new_end_hour, original_start_hour, original_end_hour")
      .eq("rig_id", rigId)
      .eq("user_id", user.id)
      .eq("date", today)
      .then(({ data, error }) => {
        if (error || !data) {
          // Fallback to localStorage on error
          setOverrides(readLocal(rigId));
        } else {
          const mapped: LoadOverride[] = data.map((row) => ({
            loadId: row.load_id as string,
            action: row.action as OverrideAction,
            newStartHour: (row.new_start_hour as number | null) ?? undefined,
            newEndHour: (row.new_end_hour as number | null) ?? undefined,
            originalStartHour: (row.original_start_hour as number | null) ?? undefined,
            originalEndHour: (row.original_end_hour as number | null) ?? undefined,
          }));
          setOverrides(mapped);
          // Also write to localStorage so it's available instantly on next load
          writeLocal(rigId, mapped);
        }
      })
      .finally(() => setSyncing(false));
  }, [rigId, user, today]);

  // ── Upsert an override ────────────────────────────────────────────────────
  const upsertOverride = useCallback(
    async (override: LoadOverride) => {
      if (!rigId) return;

      // Optimistic update
      setOverrides((prev) => {
        const filtered = prev.filter(
          (o) => !(o.loadId === override.loadId && o.action === override.action)
        );
        return [...filtered, override];
      });

      if (!user) {
        // Logged-out: just persist to localStorage
        const next = readLocal(rigId).filter(
          (o) => !(o.loadId === override.loadId && o.action === override.action)
        );
        writeLocal(rigId, [...next, override]);
        return;
      }

      // Logged-in: upsert to Supabase
      await supabase
        .from("load_schedule_overrides")
        .upsert(
          {
            rig_id: rigId,
            user_id: user.id,
            load_id: override.loadId,
            date: today,
            action: override.action,
            new_start_hour: override.newStartHour ?? null,
            new_end_hour: override.newEndHour ?? null,
            original_start_hour: override.originalStartHour ?? null,
            original_end_hour: override.originalEndHour ?? null,
          },
          { onConflict: "rig_id,load_id,date,action" }
        )
        .then(({ error }) => {
          if (error) {
            // On error write to localStorage as fallback
            const next = readLocal(rigId).filter(
              (o) => !(o.loadId === override.loadId && o.action === override.action)
            );
            writeLocal(rigId, [...next, override]);
          } else {
            // Success: also update localStorage cache
            const next = readLocal(rigId).filter(
              (o) => !(o.loadId === override.loadId && o.action === override.action)
            );
            writeLocal(rigId, [...next, override]);
          }
        });
    },
    [rigId, user, today]
  );

  // ── Remove a specific override ────────────────────────────────────────────
  const removeOverride = useCallback(
    async (loadId: string, action?: OverrideAction) => {
      if (!rigId) return;

      setOverrides((prev) =>
        action
          ? prev.filter((o) => !(o.loadId === loadId && o.action === action))
          : prev.filter((o) => o.loadId !== loadId)
      );

      if (!user) {
        const next = readLocal(rigId).filter((o) =>
          action ? !(o.loadId === loadId && o.action === action) : o.loadId !== loadId
        );
        writeLocal(rigId, next);
        return;
      }

      const query = supabase
        .from("load_schedule_overrides")
        .delete()
        .eq("rig_id", rigId)
        .eq("user_id", user.id)
        .eq("load_id", loadId)
        .eq("date", today);

      if (action) {
        await query.eq("action", action);
      } else {
        await query;
      }
    },
    [rigId, user, today]
  );

  // ── Reset all overrides for today ─────────────────────────────────────────
  const resetAll = useCallback(async () => {
    if (!rigId) return;
    setOverrides([]);
    writeLocal(rigId, []);

    if (!user) return;

    await supabase
      .from("load_schedule_overrides")
      .delete()
      .eq("rig_id", rigId)
      .eq("user_id", user.id)
      .eq("date", today);
  }, [rigId, user, today]);

  // ── Convenience getters ───────────────────────────────────────────────────
  const getOverride = useCallback(
    (loadId: string, action: OverrideAction): LoadOverride | undefined =>
      overrides.find((o) => o.loadId === loadId && o.action === action),
    [overrides]
  );

  const isSkipped = useCallback(
    (loadId: string): boolean => overrides.some((o) => o.loadId === loadId && o.action === "skip"),
    [overrides]
  );

  const getReschedule = useCallback(
    (loadId: string): { newStartHour: number; newEndHour: number } | null => {
      const o = overrides.find((o) => o.loadId === loadId && o.action === "reschedule");
      if (!o?.newStartHour || !o?.newEndHour) return null;
      return { newStartHour: o.newStartHour, newEndHour: o.newEndHour };
    },
    [overrides]
  );

  return {
    overrides,
    syncing,
    upsertOverride,
    removeOverride,
    resetAll,
    getOverride,
    isSkipped,
    getReschedule,
  };
}