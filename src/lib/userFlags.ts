// ── Unified User Flags (Dismissed States) ───────────────────────────────────
// Reads from Supabase user_preferences.dismissed_flags first.
// Falls back to localStorage for unauthenticated or offline use.
// On login/online, any localStorage flags are merged up to the cloud.

import { supabase } from "@/lib/supabase";
import { safeJsonParse } from "@/lib/storageSchemas";
import { DismissedIdsSchema } from "@/lib/storageSchemas";

export type DismissedFlags = {
  watt_moment_dismissed?: string[];
  watt_predictive_dismissed?: string[];
  watt_deep_dismissed_v2?: string[];
  watt_nudge_dismissed?: string[];
  watt_decay_dismissed?: string[];
  watt_briefing_dismissed?: string[];
  watt_ambient_dismissed?: string[];
  offgrid_theme_suggestion_dismissed?: boolean;
  offgrid_pwa_dismissed?: boolean;
  [key: string]: unknown;
};

const LOCAL_PREFIX = "offgrid_flag_";

// ── Read from localStorage fallback ──────────────────────────────────────────
function readLocalFlag(key: string): unknown {
  const raw = localStorage.getItem(`${LOCAL_PREFIX}${key}`);
  if (!raw) return undefined;
  return safeJsonParse(raw, DismissedIdsSchema, undefined);
}

function writeLocalFlag(key: string, value: unknown): void {
  try { localStorage.setItem(`${LOCAL_PREFIX}${key}`, JSON.stringify(value)); }
  catch { /* ignore */ }
}

// ── Load all dismissed flags from Supabase ─────────────────────────────────
export async function loadUserFlags(userId: string): Promise<DismissedFlags> {
  try {
    const { data, error } = await supabase
      .from("user_preferences")
      .select("dismissed_flags")
      .eq("user_id", userId)
      .maybeSingle();
    if (error || !data?.dismissed_flags) return {};
    return (data.dismissed_flags as DismissedFlags) ?? {};
  } catch {
    return {};
  }
}

// ── Save all dismissed flags to Supabase ───────────────────────────────────
export async function saveUserFlags(userId: string, flags: DismissedFlags): Promise<void> {
  try {
    const { data: existing } = await supabase
      .from("user_preferences")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();
    if (existing?.id) {
      await supabase
        .from("user_preferences")
        .update({ dismissed_flags: flags, updated_at: new Date().toISOString() })
        .eq("id", existing.id as string);
    } else {
      await supabase
        .from("user_preferences")
        .insert({ user_id: userId, dismissed_flags: flags });
    }
  } catch { /* ignore */ }
}

// ── Merge localStorage flags up to cloud (call on login) ──────────────────
export async function mergeLocalFlagsToCloud(userId: string): Promise<void> {
  const cloudFlags = await loadUserFlags(userId);
  const localMoment = readLocalFlag("watt_moment_dismissed") as string[] | undefined;
  const localPredictive = readLocalFlag("watt_predictive_dismissed") as string[] | undefined;
  const localDeep = readLocalFlag("watt_deep_dismissed_v2") as string[] | undefined;
  const localNudge = readLocalFlag("watt_nudge_dismissed") as string[] | undefined;
  const localDecay = readLocalFlag("watt_decay_dismissed") as string[] | undefined;
  const localBriefing = readLocalFlag("watt_briefing_dismissed") as string[] | undefined;
  const localAmbient = readLocalFlag("watt_ambient_dismissed") as string[] | undefined;

  const merged: DismissedFlags = { ...cloudFlags };
  if (localMoment) merged.watt_moment_dismissed = [...new Set([...(merged.watt_moment_dismissed ?? []), ...localMoment])];
  if (localPredictive) merged.watt_predictive_dismissed = [...new Set([...(merged.watt_predictive_dismissed ?? []), ...localPredictive])];
  if (localDeep) merged.watt_deep_dismissed_v2 = [...new Set([...(merged.watt_deep_dismissed_v2 ?? []), ...localDeep])];
  if (localNudge) merged.watt_nudge_dismissed = [...new Set([...(merged.watt_nudge_dismissed ?? []), ...localNudge])];
  if (localDecay) merged.watt_decay_dismissed = [...new Set([...(merged.watt_decay_dismissed ?? []), ...localDecay])];
  if (localBriefing) merged.watt_briefing_dismissed = [...new Set([...(merged.watt_briefing_dismissed ?? []), ...localBriefing])];
  if (localAmbient) merged.watt_ambient_dismissed = [...new Set([...(merged.watt_ambient_dismissed ?? []), ...localAmbient])];

  await saveUserFlags(userId, merged);
}

// ── Get a specific flag set (cloud first, local fallback) ───────────────────
export async function getDismissedSet(userId: string | null, key: keyof DismissedFlags): Promise<Set<string>> {
  if (userId) {
    const flags = await loadUserFlags(userId);
    const arr = flags[key] as string[] | undefined;
    if (arr) return new Set(arr);
  }
  // Fallback to localStorage
  const local = readLocalFlag(key) as string[] | undefined;
  return new Set(local ?? []);
}

// ── Save a specific flag set (cloud + local) ───────────────────────────────
export async function saveDismissedSet(userId: string | null, key: keyof DismissedFlags, set: Set<string>): Promise<void> {
  const arr = [...set];
  writeLocalFlag(key, arr);
  if (userId) {
    const flags = await loadUserFlags(userId);
    flags[key] = arr;
    await saveUserFlags(userId, flags);
  }
}

// ── Simple boolean flag helpers ─────────────────────────────────────────────
export function getLocalBoolFlag(key: string): boolean {
  try { return localStorage.getItem(key) === "1"; } catch { return false; }
}

export function setLocalBoolFlag(key: string, value: boolean): void {
  try { localStorage.setItem(key, value ? "1" : "0"); } catch { /* ignore */ }
}