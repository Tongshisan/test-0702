import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { getContributorLevel } from "@/lib/communityPoints";

interface PointEntry {
  id: string;
  action_type: string;
  points: number;
  note: string | null;
  created_at: string;
}

interface ReputationStats {
  total: number;
  level: string;
  questions: number;
  answers: number;
  bestAnswers: number;
  upvotesReceived: number;
}

const LEVEL_THRESHOLDS: Record<string, { min: number; max: number; color: string; icon: string; next?: string }> = {
  scout: { min: 0, max: 99, color: "#94a3b8", icon: "ri-compass-3-line", next: "contributor" },
  contributor: { min: 100, max: 499, color: "var(--color-success)", icon: "ri-medal-line", next: "expert" },
  expert: { min: 500, max: 1499, color: "var(--color-warning)", icon: "ri-award-fill", next: "pioneer" },
  pioneer: { min: 1500, max: 9999, color: "var(--color-warning)", icon: "ri-vip-crown-fill" },
};

const ACTION_LABELS: Record<string, { label: string; icon: string; color: string }> = {
  QUESTION_APPROVED: { label: "Question approved", icon: "ri-checkbox-circle-line", color: "var(--color-success)" },
  ANSWER_POSTED: { label: "Answer posted", icon: "ri-chat-3-line", color: "#38bdf8" },
  UPVOTE_RECEIVED: { label: "Upvote received", icon: "ri-arrow-up-line", color: "var(--color-warning)" },
  BEST_ANSWER_MARKED: { label: "Best answer", icon: "ri-award-fill", color: "var(--color-warning)" },
  ACCURACY_REPORT: { label: "Spec correction", icon: "ri-database-2-line", color: "var(--color-warning)" },
  FACT_CHALLENGE: { label: "Fact check challenge", icon: "ri-check-double-line", color: "var(--color-success)" },
  BUG_REPORT: { label: "Bug report", icon: "ri-bug-line", color: "#8b5cf6" },
  SECURITY_REPORT: { label: "Security report", icon: "ri-shield-keyhole-line", color: "var(--color-danger)" },
  PEER_REVIEW: { label: "Peer review", icon: "ri-search-eye-line", color: "#06b6d4" },
  CORRECTION_APPROVED: { label: "Correction approved", icon: "ri-checkbox-circle-line", color: "var(--color-success)" },
  FALSE_POSITIVE: { label: "False positive", icon: "ri-error-warning-line", color: "var(--color-danger)" },
};

function timeAgo(d: string) {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

interface Props {
  userId: string;
}

export default function ReputationTab({ userId }: Props) {
  const navigate = useNavigate();
  const [stats, setStats] = useState<ReputationStats | null>(null);
  const [history, setHistory] = useState<PointEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [profRes, histRes, qRes, aRes, bestRes] = await Promise.all([
        supabase.from("profiles").select("community_points_total, contributor_level, upvotes_received_total").eq("id", userId).maybeSingle(),
        supabase.from("community_points").select("id, action_type, points, note, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(20),
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "approved"),
        supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("is_best_answer", true),
      ]);

      const prof = profRes.data as { community_points_total?: number | null; contributor_level?: string | null; upvotes_received_total?: number | null } | null;
      const total = prof?.community_points_total ?? 0;
      const level = prof?.contributor_level ?? getContributorLevel(total);

      setStats({
        total,
        level,
        questions: qRes.count ?? 0,
        answers: aRes.count ?? 0,
        bestAnswers: bestRes.count ?? 0,
        // Prefer stored total (fast, no N rows fetched); falls back to 0 for users pre-dating the column
        upvotesReceived: prof?.upvotes_received_total ?? 0,
      });
      setHistory((histRes.data as PointEntry[]) ?? []);
      setLoading(false);
    };
    load();
  }, [userId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 border-brand/20 border-t-brand rounded-full animate-spin" />
      </div>
    );
  }

  if (!stats) return null;

  // Show upvotes notice if user has community activity but 0 stored upvotes
  // (can happen for users who had upvotes before the upvotes_received_total column was added)
  const showUpvotesNotice = stats.upvotesReceived === 0 && (stats.answers > 0 || stats.questions > 0);

  const levelInfo = LEVEL_THRESHOLDS[stats.level] ?? LEVEL_THRESHOLDS.scout;
  const nextLevel = levelInfo.next ? LEVEL_THRESHOLDS[levelInfo.next] : null;
  const rawProgressPct = nextLevel
    ? Math.min(((stats.total - levelInfo.min) / (nextLevel.min - levelInfo.min)) * 100, 100)
    : 100;
  // Give a tiny 2% starter fill so the bar never looks completely dead for new users
  const progressPct = rawProgressPct === 0 ? 2 : rawProgressPct;
  const pointsToNext = nextLevel ? Math.max(nextLevel.min - stats.total, 0) : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Top action bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <p className="text-sm font-semibold" style={{ color: "var(--color-ink-muted)" }}>
          Your community reputation
        </p>
        <button
          onClick={() => navigate("/community")}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
          style={{ background: "color-mix(in srgb, var(--color-learn) 0.08)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.2)", color: "var(--color-learn)" }}
        >
          <i className="ri-group-line text-sm" />
          Go to Community
          <i className="ri-arrow-right-line text-xs" />
        </button>
      </div>

      {/* Upvotes data notice — shown for users with community activity but 0 stored upvotes */}
      {showUpvotesNotice && (
        <div
          className="flex items-start gap-3 px-4 py-3 rounded-xl"
          style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.15)" }}
        >
          <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
            <i className="ri-information-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "#9aab9d" }}>
            <span className="font-bold" style={{ color: "var(--color-warning)" }}>Upvote count updating</span> — your upvotes received will appear here shortly as your data syncs. This only affects the display; your reputation points are accurate.
          </p>
        </div>
      )}

      {/* Level card */}
      <div
        className="rounded-2xl p-6 relative overflow-hidden"
        style={{ background: `${levelInfo.color}08`, border: `1px solid ${levelInfo.color}25` }}
      >
        <div
          className="absolute inset-0 opacity-5 pointer-events-none"
          style={{ backgroundImage: `radial-gradient(circle at 80% 50%, ${levelInfo.color} 0%, transparent 60%)` }}
        />
        <div className="relative z-10 flex items-start gap-5 flex-wrap">
          <div
            className="w-16 h-16 flex items-center justify-center rounded-2xl flex-shrink-0"
            style={{ background: `${levelInfo.color}15`, border: `1px solid ${levelInfo.color}30` }}
          >
            <i className={`${levelInfo.icon} text-2xl`} style={{ color: levelInfo.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <span
                className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full"
                style={{ color: levelInfo.color, background: `${levelInfo.color}15`, border: `1px solid ${levelInfo.color}25` }}
              >
                {stats.level}
              </span>
              {stats.level === "pioneer" && (
                <span className="text-[10px] font-black text-[var(--color-warning)] px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                  Max level
                </span>
              )}
            </div>
            <p className="text-3xl font-black" style={{ color: "var(--color-ink)" }}>
              {stats.total.toLocaleString()}
              <span className="text-sm font-normal ml-2" style={{ color: "var(--color-ink-faint)" }}>reputation points</span>
            </p>
            {nextLevel && (
              <div className="mt-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px]" style={{ color: "#9aab9d" }}>
                    Progress to <span className="font-bold capitalize" style={{ color: levelInfo.next ? LEVEL_THRESHOLDS[levelInfo.next].color : "#9aab9d" }}>{levelInfo.next}</span>
                  </span>
                  <span className="text-[11px] font-bold" style={{ color: "var(--color-ink-muted)" }}>
                    {pointsToNext} pts to go
                  </span>
                </div>
                <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${progressPct}%`, backgroundColor: levelInfo.color }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Level ladder */}
      <div className="rounded-2xl p-5" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: "#9aab9d" }}>Reputation Levels</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.entries(LEVEL_THRESHOLDS).map(([lvl, info]) => {
            const isActive = stats.level === lvl;
            const isPast = stats.total >= info.min;
            return (
              <div
                key={lvl}
                className="flex flex-col items-center gap-2 p-3 rounded-xl border text-center"
                style={isActive
                  ? { background: `${info.color}10`, borderColor: `${info.color}30` }
                  : isPast
                    ? { background: "color-mix(in srgb, var(--color-learn) 0.04)", borderColor: "color-mix(in srgb, var(--color-learn) 0.12)" }
                    : { background: "#f8f6f1", borderColor: "#e0dbd0" }
                }
              >
                <div
                  className="w-9 h-9 flex items-center justify-center rounded-xl"
                  style={{ background: isPast ? `${info.color}15` : "#e0dbd0" }}
                >
                  <i className={`${info.icon} text-base`} style={{ color: isPast ? info.color : "#b5c4b8" }} />
                </div>
                <div>
                  <p className="text-xs font-black capitalize" style={{ color: isPast ? "var(--color-ink)" : "#b5c4b8" }}>{lvl}</p>
                  <p className="text-[9px]" style={{ color: "#9aab9d" }}>{info.min}+ pts</p>
                </div>
                {isActive && (
                  <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${info.color}20`, color: info.color }}>
                    YOU ARE HERE
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Questions", value: stats.questions, icon: "ri-question-line", color: "var(--color-learn)" },
          { label: "Answers", value: stats.answers, icon: "ri-chat-3-line", color: "#38bdf8" },
          { label: "Best Answers", value: stats.bestAnswers, icon: "ri-award-fill", color: "var(--color-warning)" },
          { label: "Upvotes Received", value: stats.upvotesReceived, icon: "ri-arrow-up-line", color: "var(--color-warning)" },
        ].map((s) => (
          <div
            key={s.label}
            className="rounded-xl p-4 flex flex-col gap-2"
            style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}
          >
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${s.color}12` }}>
              <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
            </div>
            <p className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>{s.value}</p>
            <p className="text-[10px] uppercase tracking-wide" style={{ color: "#9aab9d" }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Points history */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "#9aab9d" }}>
          Recent Points History
        </p>
        {history.length === 0 ? (
          <div
            className="rounded-2xl p-6"
            style={{ border: "1px solid #e0dbd0", background: "#f8f6f1" }}
          >
            <div className="flex flex-col items-center text-center mb-5">
              <div className="w-12 h-12 flex items-center justify-center rounded-2xl mb-3" style={{ background: "color-mix(in srgb, var(--color-learn) 0.08)" }}>
                <i className="ri-seedling-line text-xl" style={{ color: "var(--color-learn)" }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Start building your reputation</p>
              <p className="text-xs mt-1 max-w-xs" style={{ color: "#9aab9d" }}>
                Every question, answer, and upvote earns you points. Here&apos;s how to get started:
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { icon: "ri-question-line", color: "var(--color-success)", pts: "+5", action: "Ask a question", desc: "Head to the community and ask your first question" },
                { icon: "ri-chat-3-line", color: "#38bdf8", pts: "+10", action: "Post an answer", desc: "Help someone out — every answer earns 10 points" },
                { icon: "ri-arrow-up-line", color: "var(--color-warning)", pts: "+3", action: "Get upvoted", desc: "Write a great answer and earn upvotes from the community" },
              ].map((item) => (
                <button
                  key={item.action}
                  onClick={() => navigate("/community")}
                  className="flex flex-col gap-2 p-4 rounded-xl transition-colors cursor-pointer text-left"
                  style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}
                >
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${item.color}12` }}>
                      <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
                    </div>
                    <span className="text-sm font-black" style={{ color: item.color }}>{item.pts}</span>
                  </div>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.action}</p>
                  <p className="text-[10px] leading-relaxed" style={{ color: "#9aab9d" }}>{item.desc}</p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {history.map((entry) => {
              const meta = ACTION_LABELS[entry.action_type] ?? { label: entry.action_type, icon: "ri-star-line", color: "#94a3b8" };
              return (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 px-4 py-3 rounded-xl"
                  style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}
                >
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${meta.color}12` }}
                  >
                    <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{meta.label}</p>
                    {entry.note && (
                      <p className="text-[11px] truncate" style={{ color: "#9aab9d" }}>{entry.note}</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end flex-shrink-0">
                    <span className="text-sm font-black" style={{ color: meta.color }}>+{entry.points}</span>
                    <span className="text-[10px]" style={{ color: "#b5c4b8" }}>{timeAgo(entry.created_at)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* How to earn more */}
      <div className="rounded-2xl p-5" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#9aab9d" }}>How to Earn Points</p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate("/report-issue")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)" }}
            >
              <i className="ri-shield-star-line" />Sentinel Program
            </button>
            <button
              onClick={() => navigate("/sentinel/analytics")}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "#2d6a4f10", border: "1px solid #2d6a4f20", color: "#2d6a4f" }}
            >
              <i className="ri-bar-chart-box-line" />Analytics
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {[
            { action: "Ask a question", pts: "+5", note: "When approved by a mod", icon: "ri-question-line", color: "var(--color-success)" },
            { action: "Post an answer", pts: "+10", note: "On any approved question", icon: "ri-chat-3-line", color: "#38bdf8" },
            { action: "Receive an upvote", pts: "+3", note: "Per upvote on your answer", icon: "ri-arrow-up-line", color: "var(--color-warning)" },
            { action: "Best answer marked", pts: "+25", note: "When OP selects your answer", icon: "ri-award-fill", color: "var(--color-warning)" },
            { action: "Report spec issue", pts: "+30", note: "Verified product spec correction", icon: "ri-database-2-line", color: "var(--color-warning)" },
            { action: "Challenge fact", pts: "+40", note: "Fact check challenge submitted", icon: "ri-check-double-line", color: "var(--color-success)" },
            { action: "Report bug", pts: "+20", note: "Verified platform bug report", icon: "ri-bug-line", color: "#8b5cf6" },
            { action: "Peer review", pts: "+15", note: "Review another's submission", icon: "ri-search-eye-line", color: "#06b6d4" },
          ].map((item) => (
            <div key={item.action} className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${item.color}12` }}>
                <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.action}</p>
                  <span className="text-[10px] font-black" style={{ color: item.color }}>{item.pts}</span>
                </div>
                <p className="text-[10px]" style={{ color: "#9aab9d" }}>{item.note}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
