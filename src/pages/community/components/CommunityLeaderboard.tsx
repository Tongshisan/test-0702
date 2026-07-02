import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { computeReputation } from "@/pages/community/components/ReputationBadge";

interface LeaderEntry {
  userId: string | null;
  displayName: string;
  score: number;
  questionCount: number;
  answerCount: number;
  bestAnswerCount: number;
  upvotesReceived: number;
  topBadgeIcon: string;
  topBadgeColor: string;
  topBadgeLabel: string;
}

// Seed leaderboard for when there's no real data yet
const SEED_LEADERS: LeaderEntry[] = [
  { userId: null, displayName: "OffGridOliver", score: 647, questionCount: 12, answerCount: 47, bestAnswerCount: 8, upvotesReceived: 134, topBadgeIcon: "ri-shield-star-line", topBadgeColor: "#a78bfa", topBadgeLabel: "Veteran" },
  { userId: null, displayName: "SolarSarah", score: 418, questionCount: 6, answerCount: 31, bestAnswerCount: 5, upvotesReceived: 89, topBadgeIcon: "ri-medal-line", topBadgeColor: "#f59e0b", topBadgeLabel: "Expert" },
  { userId: null, displayName: "CabinBuilder", score: 311, questionCount: 8, answerCount: 22, bestAnswerCount: 4, upvotesReceived: 67, topBadgeIcon: "ri-medal-line", topBadgeColor: "#f59e0b", topBadgeLabel: "Expert" },
  { userId: null, displayName: "MarineMax", score: 197, questionCount: 5, answerCount: 14, bestAnswerCount: 2, upvotesReceived: 38, topBadgeIcon: "ri-checkbox-circle-fill", topBadgeColor: "var(--color-success)", topBadgeLabel: "Best Answer" },
  { userId: null, displayName: "VanLifeMike", score: 163, questionCount: 18, answerCount: 9, bestAnswerCount: 1, upvotesReceived: 42, topBadgeIcon: "ri-checkbox-circle-fill", topBadgeColor: "var(--color-success)", topBadgeLabel: "Best Answer" },
];

const RANK_COLORS = ["var(--color-warning)", "#94a3b8", "#b45309"];
const RANK_ICONS = ["ri-trophy-fill", "ri-medal-fill", "ri-award-fill"];

export default function CommunityLeaderboard() {
  const [leaders, setLeaders] = useState<LeaderEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<"month" | "alltime">("month");

  useEffect(() => {
    let cancelled = false;

    async function fetchLeaders() {
      setLoading(true);

      if (period === "alltime") {
        // All-time: read directly from community_points_total on profiles (fast, pre-computed)
        const { data: profileData } = await supabase
          .from("profiles")
          .select("id, display_name, community_points_total, contributor_level")
          .not("community_points_total", "is", null)
          .gt("community_points_total", 0)
          .order("community_points_total", { ascending: false })
          .limit(5);

        if (cancelled) return;

        const profEntries = (profileData ?? []) as {
          id: string;
          display_name: string | null;
          community_points_total: number;
          contributor_level: string | null;
        }[];

        if (profEntries.length > 0) {
          const entries: LeaderEntry[] = profEntries.map((p) => {
            const level = p.contributor_level ?? "scout";
            const levelBadge = level === "pioneer"
              ? { icon: "ri-vip-crown-fill", color: "#f59e0b", label: "Pioneer" }
              : level === "expert"
                ? { icon: "ri-award-fill", color: "#f97316", label: "Expert" }
                : level === "contributor"
                  ? { icon: "ri-medal-line", color: "var(--color-success)", label: "Contributor" }
                  : { icon: "ri-compass-3-line", color: "#94a3b8", label: "Scout" };
            return {
              userId: p.id,
              displayName: p.display_name ?? "Anonymous",
              score: p.community_points_total,
              questionCount: 0,
              answerCount: 0,
              bestAnswerCount: 0,
              upvotesReceived: 0,
              topBadgeIcon: levelBadge.icon,
              topBadgeColor: levelBadge.color,
              topBadgeLabel: levelBadge.label,
            };
          });
          setLeaders(entries);
          setLoading(false);
          return;
        }
        // Fall through to computed method if no stored totals yet
      }

      // Monthly: compute from raw activity (no stored monthly total)
      const since = period === "month"
        ? new Date(Date.now() - 30 * 86400000).toISOString()
        : new Date(0).toISOString();

      const [questionsRes, answersRes, bestRes] = await Promise.all([
        supabase
          .from("community_questions")
          .select("user_id, display_name")
          .eq("status", "approved")
          .gte("created_at", since)
          .limit(500),
        supabase
          .from("community_answers")
          .select("user_id, display_name, upvotes")
          .gte("created_at", since)
          .limit(500),
        supabase
          .from("community_answers")
          .select("user_id")
          .eq("is_best_answer", true)
          .gte("created_at", since)
          .limit(500),
      ]);

      if (cancelled) return;

      const questions = (questionsRes.data ?? []) as { user_id: string | null; display_name: string | null }[];
      const answers = (answersRes.data ?? []) as { user_id: string | null; display_name: string | null; upvotes: number }[];
      const bests = (bestRes.data ?? []) as { user_id: string | null }[];

      const map = new Map<string, {
        userId: string | null;
        displayName: string;
        questionCount: number;
        answerCount: number;
        bestAnswerCount: number;
        upvotesReceived: number;
      }>();

      const getKey = (userId: string | null, displayName: string | null) =>
        userId ?? (displayName ?? "anon");

      questions.forEach((q) => {
        const key = getKey(q.user_id, q.display_name);
        const name = q.display_name ?? "Anonymous";
        const existing = map.get(key) ?? { userId: q.user_id, displayName: name, questionCount: 0, answerCount: 0, bestAnswerCount: 0, upvotesReceived: 0 };
        map.set(key, { ...existing, questionCount: existing.questionCount + 1 });
      });

      answers.forEach((a) => {
        const key = getKey(a.user_id, a.display_name);
        const name = a.display_name ?? "Anonymous";
        const existing = map.get(key) ?? { userId: a.user_id, displayName: name, questionCount: 0, answerCount: 0, bestAnswerCount: 0, upvotesReceived: 0 };
        map.set(key, { ...existing, answerCount: existing.answerCount + 1, upvotesReceived: existing.upvotesReceived + (a.upvotes ?? 0) });
      });

      bests.forEach((b) => {
        if (!b.user_id) return;
        const existing = map.get(b.user_id);
        if (existing) map.set(b.user_id, { ...existing, bestAnswerCount: existing.bestAnswerCount + 1 });
      });

      const entries: LeaderEntry[] = Array.from(map.values()).map((u) => {
        const rep = computeReputation({
          questionCount: u.questionCount,
          answerCount: u.answerCount,
          upvotesReceived: u.upvotesReceived,
          bestAnswerCount: u.bestAnswerCount,
          isSuspended: false,
          warningCount: 0,
        });
        const topBadge = rep.badges[rep.badges.length - 1];
        return {
          ...u,
          score: rep.score,
          topBadgeIcon: topBadge?.icon ?? "ri-user-3-line",
          topBadgeColor: topBadge?.color ?? "rgba(255,255,255,0.3)",
          topBadgeLabel: topBadge?.label ?? "",
        };
      });

      const sorted = entries.sort((a, b) => b.score - a.score).slice(0, 5);

      if (cancelled) return;

      // Only use seed data when there are genuinely no real users at all
      // (i.e. the DB tables are empty). If real users exist but have 0 monthly
      // activity, show an honest empty state instead of misleading seed data.
      const hasRealData = questionsRes.data !== null || answersRes.data !== null;
      setLeaders(sorted.length > 0 ? sorted : (hasRealData ? [] : SEED_LEADERS));
      setLoading(false);
    }

    fetchLeaders();
    return () => { cancelled = true; };
  }, [period]);

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <p className="text-[10px] font-black text-ink-faint uppercase tracking-widest">Top Contributors</p>
        <div className="flex items-center gap-0.5 rounded-lg p-0.5" style={{ background: "var(--color-surface-muted)" }}>
          {(["month", "alltime"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-2 py-0.5 rounded-md text-[9px] font-bold transition-all cursor-pointer whitespace-nowrap ${period === p ? "bg-white text-ink" : "text-ink-faint hover:text-ink-muted"}`}
              style={period === p ? { border: "1px solid #e0dbd0" } : {}}
            >
              {p === "month" ? "Month" : "All time"}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-6">
          <div className="w-4 h-4 border-2 border-[#d6cfc4] border-t-[var(--color-learn)] rounded-full animate-spin" />
        </div>
      ) : leaders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-6 gap-2 rounded-xl" style={{ border: "1px dashed #e0dbd0" }}>
          <i className="ri-trophy-line text-xl" style={{ color: "#d6cfc4" }} />
          <p className="text-xs text-center" style={{ color: "#a0b0a4" }}>No activity this month yet</p>
          <p className="text-[10px] text-center" style={{ color: "#b5c4b8" }}>Ask or answer a question to appear here</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {leaders.map((entry, idx) => (
            <div
              key={entry.userId ?? entry.displayName}
              className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl border transition-colors"
              style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)"; }}
            >
              {/* Rank */}
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                {idx < 3 ? (
                  <i
                    className={`${RANK_ICONS[idx]} text-sm`}
                    style={{ color: RANK_COLORS[idx] }}
                  />
                ) : (
                  <span className="text-[10px] font-black text-ink-faint">{idx + 1}</span>
                )}
              </div>

              {/* Avatar initial */}
              <div
                className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-black flex-shrink-0"
                style={{
                  backgroundColor: idx === 0 ? "rgba(249,115,22,0.15)" : idx === 1 ? "rgba(148,163,184,0.15)" : idx === 2 ? "rgba(180,83,9,0.15)" : "#f0ece4",
                  color: idx === 0 ? "#f97316" : idx === 1 ? "#94a3b8" : idx === 2 ? "#b45309" : "#6b7c6e",
                }}
              >
                {entry.displayName.slice(0, 2).toUpperCase()}
              </div>

              {/* Name + badge */}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-ink truncate leading-tight">{entry.displayName}</p>
                {entry.topBadgeLabel && (
                  <div className="flex items-center gap-1 mt-0.5">
                    <i className={`${entry.topBadgeIcon} text-[9px]`} style={{ color: entry.topBadgeColor }} />
                    <span className="text-[9px] text-ink-faint truncate">{entry.topBadgeLabel}</span>
                  </div>
                )}
              </div>

              {/* Score */}
              <div className="flex-shrink-0 text-right">
                <p className="text-xs font-black" style={{ color: idx === 0 ? "#f97316" : "#6b7c6e" }}>
                  {entry.score}
                </p>
                <p className="text-[8px] text-ink-faint">rep</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Legend */}
      <div className="mt-2 flex items-center gap-3 px-1">
        {[
          { icon: "ri-question-line", label: "Q +5", color: "#f97316" },
          { icon: "ri-chat-3-line", label: "A +10", color: "var(--color-learn)" },
          { icon: "ri-checkbox-circle-fill", label: "Best +25", color: "#0891b2" },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-1">
            <i className={`${item.icon} text-[9px]`} style={{ color: item.color }} />
            <span className="text-[9px] text-ink-faint">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
