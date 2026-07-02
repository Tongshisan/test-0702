/**
 * completionStatus — writes completion_status fields back to a saved_system row.
 *
 * The P2 smart tips (cable runs, fuse sizing, busbar, monitoring) check
 * `system.completion_status` to decide whether to fire.
 * Tools like the cable checker and wire guide call these helpers when the
 * user completes a meaningful step.
 *
 * Shape stored in DB:
 * {
 *   cable_runs: { completed: boolean; completedAt?: string },
 *   fuse_sizing: { completed: boolean; completedAt?: string },
 *   busbar: { completed: boolean; completedAt?: string },
 *   monitoring: { completed: boolean; completedAt?: string },
 * }
 */

import { supabase } from "@/lib/supabase";
import { DEV_FORCE_LOGIN, DEV_USER_ID } from "@/lib/devAuth";

export type CompletionKey = "cable_runs" | "fuse_sizing" | "busbar" | "monitoring";

export interface CompletionEntry {
  completed: boolean;
  completedAt?: string;
}

export type CompletionStatus = Partial<Record<CompletionKey, CompletionEntry>>;

async function getCurrentUserId(): Promise<string | null> {
  if (DEV_FORCE_LOGIN) return DEV_USER_ID;
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user?.id ?? null;
}

/**
 * Load current completion_status for a system (or null if not set).
 */
export async function loadCompletionStatus(systemId: string): Promise<CompletionStatus | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const { data } = await supabase
    .from("saved_systems")
    .select("completion_status")
    .eq("id", systemId)
    .eq("user_id", userId)
    .maybeSingle();
  if (!data) return null;
  return (data as Record<string, unknown>).completion_status as CompletionStatus | null;
}

/**
 * Mark one or more completion keys as done for a system.
 * Merges with existing completion_status so other keys are preserved.
 */
export async function markCompletionKeys(
  systemId: string,
  keys: CompletionKey[],
): Promise<void> {
  const userId = await getCurrentUserId();
  if (!userId || !systemId) return;

  // Load existing status so we don't clobber other keys
  const existing = await loadCompletionStatus(systemId) ?? {};

  const now = new Date().toISOString();
  const updates: CompletionStatus = { ...existing };
  for (const key of keys) {
    updates[key] = { completed: true, completedAt: now };
  }

  const { error } = await supabase
    .from("saved_systems")
    .update({
      completion_status: updates,
      updated_at: now,
    })
    .eq("id", systemId)
    .eq("user_id", userId);

  if (error) {
    console.error("[completionStatus] Failed to update completion_status:", error.message);
  }
}

/**
 * Mark cable_runs + fuse_sizing as complete after a cable run is saved.
 * Called from the cable checker's SaveCableRunModal.
 */
export async function markCableCheckerComplete(systemId: string): Promise<void> {
  return markCompletionKeys(systemId, ["cable_runs", "fuse_sizing"]);
}

/**
 * Mark all wiring guide completion items when the safety checklist
 * is signed off (all critical items checked).
 */
export async function markWireGuideComplete(systemId: string): Promise<void> {
  return markCompletionKeys(systemId, ["cable_runs", "fuse_sizing", "busbar"]);
}