// ── Streak Data — Unified Cloud + LocalStorage ────────────────────────────────
// Primary: Supabase user_streaks table.
// Fallback: localStorage (offgrid_streak_data).
// On login/online, local streak data is synced to the cloud.

import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

export interface StreakData {
  currentStreak: number;
  longestStreak: number;
  lastCheckIn: string | null; // date string
  weekendModeUntil: string | null; // date string
  recoveryAvailableUntil: string | null; // date string
  totalCheckIns: number;
}

const LOCAL_KEY = "offgrid_streak_data";
const DEFAULT_DATA: StreakData = {
  currentStreak: 0,
  longestStreak: 0,
  lastCheckIn: null,
  weekendModeUntil: null,
  recoveryAvailableUntil: null,
  totalCheckIns: 0,
};

// ── Load from localStorage ───────────────────────────────────────────────────
export function getLocalStreakData(): StreakData {
  const raw = localStorage.getItem(LOCAL_KEY);
  const parsed = safeParseJson(raw, null) as Partial<StreakData> | null;
  return { ...DEFAULT_DATA, ...(parsed ?? {}) };
}

export function saveLocalStreakData(data: StreakData): void {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(data)); } catch { /* ignore */ }
}

// ── Load from Supabase ───────────────────────────────────────────────────────
export async function loadStreakFromCloud(userId: string): Promise<StreakData | null> {
  try {
    const { data, error } = await supabase
      .from("user_streaks")
      .select("current_streak, longest_streak, last_check_in, weekend_mode_until, recovery_available_until, total_check_ins")
      .eq("user_id", userId)
      .eq("streak_type", "daily_checkin")
      .maybeSingle();
    if (error || !data) return null;
    return {
      currentStreak: data.current_streak as number,
      longestStreak: data.longest_streak as number,
      lastCheckIn: data.last_check_in ? new Date(data.last_check_in as string).toDateString() : null,
      weekendModeUntil: data.weekend_mode_until ? new Date(data.weekend_mode_until as string).toDateString() : null,
      recoveryAvailableUntil: data.recovery_available_until ? new Date(data.recovery_available_until as string).toDateString() : null,
      totalCheckIns: data.total_check_ins as number,
    };
  } catch { return null; }
}

// ── Save to Supabase ───────────────────────────────────────────────────────
export async function saveStreakToCloud(userId: string, data: StreakData): Promise<void> {
  try {
    await supabase.from("user_streaks").upsert({
      user_id: userId,
      streak_type: "daily_checkin",
      current_streak: data.currentStreak,
      longest_streak: data.longestStreak,
      last_check_in: data.lastCheckIn,
      weekend_mode_until: data.weekendModeUntil,
      recovery_available_until: data.recoveryAvailableUntil,
      total_check_ins: data.totalCheckIns,
    }, { onConflict: "user_id,streak_type" });
  } catch { /* ignore */ }
}

// ── Unified load (cloud first, merge with local) ────────────────────────────
export async function loadStreakData(userId: string | null): Promise<StreakData> {
  const local = getLocalStreakData();
  if (!userId) return local;
  const cloud = await loadStreakFromCloud(userId);
  if (!cloud) return local;
  // Merge: take whichever has the higher total check-ins (more authoritative)
  if (cloud.totalCheckIns >= local.totalCheckIns) {
    // Sync cloud data down to local
    saveLocalStreakData(cloud);
    return cloud;
  }
  // Local is more recent — sync up
  await saveStreakToCloud(userId, local);
  return local;
}

// ── Unified save (cloud + local) ─────────────────────────────────────────────
export async function saveStreakData(userId: string | null, data: StreakData): Promise<void> {
  saveLocalStreakData(data);
  if (userId) {
    await saveStreakToCloud(userId, data);
  }
}

// ── Sync local up to cloud on login ──────────────────────────────────────────
export async function syncLocalStreakToCloud(userId: string): Promise<void> {
  const local = getLocalStreakData();
  const cloud = await loadStreakFromCloud(userId);
  if (!cloud || local.totalCheckIns > cloud.totalCheckIns) {
    await saveStreakToCloud(userId, local);
  } else {
    saveLocalStreakData(cloud);
  }
}