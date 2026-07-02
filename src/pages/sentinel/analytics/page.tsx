import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import PageShell from "@/components/feature/PageShell";
import SentinelBadge from "@/pages/profile/components/SentinelBadge";

const bg = "#f8f6f1";
const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";
const accent = "#2d6a4f";

interface AnalyticsData {
  totalPoints: number;
  totalContributions: number;
  submissionsByType: Record<string, number>;
  approvalsReceived: number;
  peerReviewsGiven: number;
  weeklyTrend: { week: string; points: number; count: number }[];
  rank: number;
  topPercentile: number;
}

export default function SentinelAnalyticsPage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  const userPoints = (profile as { community_points_total?: number } | null)?.community_points_total ?? 0;
  const userLevel = (profile as { contributor_level?: string } | null)?.contributor_level ?? "scout";

  useEffect(() => {
    if (!user) { navigate("/"); return; }

    const fetchAnalytics = async () => {
      setLoading(true);

      const [pointsRes, allPointsRes, submissionsRes] = await Promise.all([
        supabase.from("community_points").select("action_type, points, created_at").eq("user_id", user.id).order("created_at", { ascending: true }),
        supabase.from("profiles").select("community_points_total").order("community_points_total", { ascending: false }),
        supabase.from("community_points").select("action_type, count").eq("user_id", user.id),
      ]);

      const entries = (pointsRes.data ?? []) as { action_type: string; points: number; created_at: string }[];
      const allUsers = (allPointsRes.data ?? []) as { community_points_total: number }[];

      // Calculate rank
      const rank = allUsers.findIndex((u) => u.community_points_total <= userPoints) + 1;
      const topPercentile = allUsers.length > 0 ? Math.round((rank / allUsers.length) * 100) : 0;

      // Weekly trend (last 8 weeks)
      const now = new Date();
      const weeks: AnalyticsData["weeklyTrend"] = [];
      for (let i = 7; i >= 0; i--) {
        const weekStart = new Date(now);
        weekStart.setDate(weekStart.getDate() - i * 7);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekEnd.getDate() + 7);
        const weekEntries = entries.filter((e) => {
          const d = new Date(e.created_at);
          return d >= weekStart && d < weekEnd;
        });
        weeks.push({
          week: weekStart.toLocaleDateString("en-AU", { month: "short", day: "numeric" }),
          points: weekEntries.reduce((s, e) => s + e.points, 0),
          count: weekEntries.length,
        });
      }

      // Submissions by type
      const submissionsByType: Record<string, number> = {};
      entries.forEach((e) => {
        submissionsByType[e.action_type] = (submissionsByType[e.action_type] ?? 0) + 1;
      });

      setData({
        totalPoints: userPoints,
        totalContributions: entries.length,
        submissionsByType,
        approvalsReceived: submissionsByType["CORRECTION_APPROVED"] ?? 0,
        peerReviewsGiven: submissionsByType["PEER_REVIEW"] ?? 0,
        weeklyTrend: weeks,
        rank,
        topPercentile,
      });
      setLoading(false);
    };
    fetchAnalytics();
  }, [user, userPoints, navigate]);

  return (
    <PageShell seoTitle="Sentinel Analytics | DIY Off-Grid Advisor" seoDescription="Sentinel programme analytics dashboard.">
      <div>
        <div className="max-w-4xl mx-auto px-6 py-12">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-10 h-10 flex items-center justify-center rounded-2xl" style={{ background: `${accent}12`, border: `1px solid ${accent}25` }}>
              <i className="ri-bar-chart-box-line text-lg" style={{ color: accent }} />
            </div>
            <div>
              <h1 className="text-2xl font-black" style={{ color: text }}>Contributor Analytics</h1>
              <p className="text-sm" style={{ color: textMuted }}>Your Sentinel Program impact at a glance</p>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-20">
              <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: textFaint }} />
            </div>
          ) : !data ? null : (
            <div className="flex flex-col gap-6">
              {/* Top stats row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Total Points", value: data.totalPoints.toLocaleString(), icon: "ri-star-line", color: "#f59e0b" },
                  { label: "Contributions", value: data.totalContributions.toString(), icon: "ri-file-list-3-line", color: accent },
                  { label: "Rank", value: `#${data.rank}`, icon: "ri-trophy-line", color: "var(--color-warning)" },
                  { label: "Top", value: `Top ${data.topPercentile}%`, icon: "ri-percent-line", color: "var(--color-success)" },
                ].map((s) => (
                  <div key={s.label} className="rounded-2xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
                    <div className="w-8 h-8 flex items-center justify-center rounded-lg mb-2" style={{ background: `${s.color}12` }}>
                      <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
                    </div>
                    <p className="text-xl font-black" style={{ color: text }}>{s.value}</p>
                    <p className="text-[10px] uppercase tracking-wide" style={{ color: textFaint }}>{s.label}</p>
                  </div>
                ))}
              </div>

              {/* Badge + tier info */}
              <div className="rounded-2xl p-5 flex items-center gap-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <SentinelBadge points={userPoints} level={userLevel} contributionCount={data.totalContributions} size="lg" />
                <div className="flex-1">
                  <p className="text-sm font-bold" style={{ color: text }}>Your Sentinel Tier</p>
                  <p className="text-xs" style={{ color: textMuted }}>
                    {data.approvalsReceived} corrections approved · {data.peerReviewsGiven} peer reviews given
                  </p>
                </div>
                <button
                  onClick={() => navigate("/security/hall-of-fame")}
                  className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                  style={{ background: `${accent}10`, border: `1px solid ${accent}20`, color: accent }}
                >
                  Hall of Fame
                </button>
              </div>

              {/* Weekly trend chart (simple bar visualization) */}
              <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>8-Week Activity</p>
                <div className="flex items-end gap-2 h-32">
                  {data.weeklyTrend.map((w, i) => {
                    const maxPoints = Math.max(...data.weeklyTrend.map((t) => t.points), 1);
                    const heightPct = (w.points / maxPoints) * 100;
                    return (
                      <div key={i} className="flex-1 flex flex-col items-center gap-1">
                        <div className="w-full rounded-t-lg transition-all" style={{ height: `${Math.max(heightPct, 4)}%`, background: w.points > 0 ? accent : "#e0dbd0" }} />
                        <span className="text-[9px]" style={{ color: textFaint }}>{w.week}</span>
                        {w.count > 0 && <span className="text-[8px] font-bold" style={{ color: accent }}>{w.count}</span>}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Submissions by type */}
              <div className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-4" style={{ color: textFaint }}>Contributions by Type</p>
                <div className="flex flex-col gap-2">
                  {Object.entries(data.submissionsByType).map(([type, count]) => {
                    const meta = TYPE_META[type] ?? { label: type, color: "#6b7280" };
                    const maxCount = Math.max(...Object.values(data.submissionsByType));
                    const pct = (count / maxCount) * 100;
                    return (
                      <div key={type} className="flex items-center gap-3">
                        <span className="text-xs font-semibold w-32 flex-shrink-0" style={{ color: textMuted }}>{meta.label}</span>
                        <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                          <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: meta.color }} />
                        </div>
                        <span className="text-xs font-bold w-8 text-right" style={{ color: text }}>{count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick actions */}
              <div className="flex items-center gap-3 flex-wrap">
                <button
                  onClick={() => navigate("/report-issue")}
                  className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                  style={{ background: accent }}
                >
                  <i className="ri-add-line text-sm" />Submit Report
                </button>
                {userPoints >= 500 && (
                  <button
                    onClick={() => navigate("/sentinel/peer-review")}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "#06b6d410", border: "1px solid #06b6d425", color: "#06b6d4" }}
                  >
                    <i className="ri-search-eye-line text-sm" />Peer Review
                  </button>
                )}
                {userPoints >= 1000 && (
                  <button
                    onClick={() => navigate("/sentinel/guardian-approvals")}
                    className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap"
                    style={{ background: "#22c55e10", border: "1px solid #22c55e25", color: "var(--color-success)" }}
                  >
                    <i className="ri-shield-check-line text-sm" />Guardian Approvals
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </PageShell>
  );
}

const TYPE_META: Record<string, { label: string; color: string }> = {
  ACCURACY_REPORT: { label: "Spec Corrections", color: "var(--color-warning)" },
  FACT_CHALLENGE: { label: "Fact Checks", color: "var(--color-success)" },
  BUG_REPORT: { label: "Bug Reports", color: "#8b5cf6" },
  SECURITY_REPORT: { label: "Security Reports", color: "#ef4444" },
  PEER_REVIEW: { label: "Peer Reviews", color: "#06b6d4" },
  CORRECTION_APPROVED: { label: "Corrections Approved", color: "var(--color-success)" },
  QUESTION_APPROVED: { label: "Questions", color: "#2d6a4f" },
  ANSWER_POSTED: { label: "Answers", color: "#38bdf8" },
  UPVOTE_RECEIVED: { label: "Upvotes", color: "var(--color-warning)" },
  BEST_ANSWER_MARKED: { label: "Best Answers", color: "#f59e0b" },
};