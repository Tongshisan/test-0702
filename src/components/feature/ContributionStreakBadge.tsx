/**
 * ContributionStreakBadge — Tracks consecutive days with at least one contribution.
 * Reads from community_points table. Shows streak count + fire animation.
 * Compact variant for use in navbar/profile. Full variant for contribute page.
 */

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { safeParseJson } from "@/lib/safeStorage";

interface StreakInfo {
  currentStreak: number;
  longestStreak: number;
  lastContributionDate: string | null;
  contributedToday: boolean;
  totalDays: number;
}

const STREAK_CACHE_KEY = "offgrid_contrib_streak_cache";
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function getCachedStreak(userId: string): StreakInfo | null {
  try {
    const raw = localStorage.getItem(`${STREAK_CACHE_KEY}_${userId}`);
    if (!raw) return null;
    const { data, ts } = safeParseJson(raw, null) as { data: StreakInfo; ts: number } | null ?? { data: null, ts: 0 };
    if (Date.now() - ts > CACHE_TTL_MS) return null;
    return data;
  } catch { return null; }
}

function setCachedStreak(userId: string, data: StreakInfo) {
  try { localStorage.setItem(`${STREAK_CACHE_KEY}_${userId}`, JSON.stringify({ data, ts: Date.now() })); } catch { /* ignore */ }
}

async function computeStreak(userId: string): Promise<StreakInfo> {
  // Fetch all contribution dates (distinct days)
  const { data } = await supabase
    .from("community_points")
    .select("created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (!data || data.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastContributionDate: null, contributedToday: false, totalDays: 0 };
  }

  // Get unique dates (YYYY-MM-DD)
  const uniqueDates = [...new Set(
    (data as { created_at: string }[]).map((r) => r.created_at.slice(0, 10))
  )].sort((a, b) => b.localeCompare(a)); // newest first

  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);

  const contributedToday = uniqueDates[0] === today;
  const lastContributionDate = uniqueDates[0] ?? null;

  // Compute current streak
  let currentStreak = 0;
  let checkDate = contributedToday ? today : yesterday;

  for (const date of uniqueDates) {
    if (date === checkDate) {
      currentStreak++;
      // Move to previous day
      const d = new Date(checkDate);
      d.setDate(d.getDate() - 1);
      checkDate = d.toISOString().slice(0, 10);
    } else if (date < checkDate) {
      break;
    }
  }

  // Compute longest streak
  let longestStreak = 0;
  let runStreak = 1;
  for (let i = 1; i < uniqueDates.length; i++) {
    const prev = new Date(uniqueDates[i - 1]);
    const curr = new Date(uniqueDates[i]);
    const diffDays = Math.round((prev.getTime() - curr.getTime()) / 86400000);
    if (diffDays === 1) {
      runStreak++;
      longestStreak = Math.max(longestStreak, runStreak);
    } else {
      runStreak = 1;
    }
  }
  longestStreak = Math.max(longestStreak, currentStreak, uniqueDates.length > 0 ? 1 : 0);

  return {
    currentStreak,
    longestStreak,
    lastContributionDate,
    contributedToday,
    totalDays: uniqueDates.length,
  };
}

export function useContributionStreak() {
  const { user } = useAuth();
  const [streak, setStreak] = useState<StreakInfo | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const cached = getCachedStreak(user.id);
    if (cached) { setStreak(cached); setLoading(false); return; }
    setLoading(true);
    const result = await computeStreak(user.id);
    setCachedStreak(user.id, result);
    setStreak(result);
    setLoading(false);
  }, [user]);

  useEffect(() => { refresh(); }, [refresh]);

  return { streak, loading, refresh };
}

// ── Compact badge (for navbar / profile header) ───────────────────────────────
interface CompactProps {
  className?: string;
}

export function ContributionStreakBadge({ className = "" }: CompactProps) {
  const { streak, loading } = useContributionStreak();

  if (loading || !streak || streak.currentStreak === 0) return null;

  const isHot = streak.currentStreak >= 7;

  return (
    <div
      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full ${className}`}
      style={{
        background: isHot ? "rgba(249,115,22,0.1)" : "rgba(251,191,36,0.1)",
        border: `1px solid ${isHot ? "rgba(249,115,22,0.25)" : "rgba(251,191,36,0.25)"}`,
      }}
      title={`${streak.currentStreak}-day contribution streak`}
    >
      <i className="ri-fire-line text-[11px]" style={{ color: isHot ? "var(--color-warning)" : "#fbbf24" }} />
      <span className="text-[11px] font-black" style={{ color: isHot ? "var(--color-warning)" : "#fbbf24" }}>
        {streak.currentStreak}d
      </span>
    </div>
  );
}

// ── Full streak card (for contribute page / profile) ──────────────────────────
interface FullProps {
  onContribute?: () => void;
}

export function ContributionStreakCard({ onContribute }: FullProps) {
  const { streak, loading } = useContributionStreak();

  if (loading) {
    return (
      <div className="rounded-2xl p-5 animate-pulse" style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}>
        <div className="h-4 w-32 rounded mb-3" style={{ background: "#f0ece4" }} />
        <div className="h-8 w-16 rounded" style={{ background: "#f0ece4" }} />
      </div>
    );
  }

  const s = streak ?? { currentStreak: 0, longestStreak: 0, contributedToday: false, totalDays: 0, lastContributionDate: null };
  const isHot = s.currentStreak >= 7;
  const fireColor = isHot ? "var(--color-warning)" : "#fbbf24";

  const MILESTONES = [3, 7, 14, 30, 60, 90];

  return (
    <div className="rounded-2xl p-5" style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: `${fireColor}12` }}>
            <i className="ri-fire-line text-base" style={{ color: fireColor }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Contribution Streak</p>
            <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
              {s.currentStreak > 0 ? `${s.currentStreak} days in a row` : "Contribute today to start your streak"}
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-2xl font-black" style={{ color: fireColor }}>{s.currentStreak}</p>
          <p className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>days</p>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        {[
          { label: "Current", value: s.currentStreak, icon: "ri-fire-line", color: fireColor },
          { label: "Best", value: s.longestStreak, icon: "ri-trophy-line", color: "#e8a020" },
          { label: "Total days", value: s.totalDays, icon: "ri-calendar-check-line", color: "var(--color-success)" },
        ].map((stat) => (
          <div key={stat.label} className="flex flex-col items-center gap-1 p-2.5 rounded-xl" style={{ background: `${stat.color}06`, border: `1px solid ${stat.color}12` }}>
            <i className={`${stat.icon} text-sm`} style={{ color: stat.color }} />
            <span className="text-base font-black" style={{ color: "#1c2b1e" }}>{stat.value}</span>
            <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>{stat.label}</span>
          </div>
        ))}
      </div>

      {/* Today status */}
      {s.contributedToday ? (
        <div className="flex items-center gap-2 px-3 py-2 rounded-xl mb-3" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
          <i className="ri-check-double-line text-sm" style={{ color: "var(--color-success)" }} />
          <span className="text-xs font-bold" style={{ color: "var(--color-success)" }}>Contributed today — streak safe!</span>
        </div>
      ) : (
        <button
          onClick={onContribute}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap mb-3"
          style={{ background: fireColor }}
        >
          <i className="ri-fire-line" /> Contribute today to keep your streak
        </button>
      )}

      {/* Milestone progress */}
      <div>
        <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: "#a0b0a4" }}>Milestones</p>
        <div className="flex gap-1.5">
          {MILESTONES.map((m) => {
            const reached = s.currentStreak >= m;
            return (
              <div key={m} className="flex-1 flex flex-col items-center gap-1" title={`${m} days`}>
                <div className="w-full h-1.5 rounded-full" style={{ background: reached ? fireColor : "#e0dbd0", opacity: reached ? 1 : 0.5 }} />
                <span className="text-[8px] font-bold" style={{ color: reached ? fireColor : "#a0b0a4" }}>{m}d</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
