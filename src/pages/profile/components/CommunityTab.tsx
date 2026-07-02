import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { getContributorLevel } from "@/lib/communityPoints";
import { ContributionStreakCard } from "@/components/feature/ContributionStreakBadge";

// Sentinel Program tiers — the single source of truth from communityPoints.ts
const SENTINEL_TIERS = [
  { name: "Scout",    pts: 0,    icon: "ri-compass-3-line",  color: "var(--color-ink-muted)" },
  { name: "Spotter",  pts: 100,  icon: "ri-eye-line",        color: "#8b5cf6" },
  { name: "Sleuth",   pts: 500,  icon: "ri-search-eye-line", color: "#06b6d4" },
  { name: "Guardian", pts: 1000, icon: "ri-shield-user-line",color: "var(--color-success)" },
  { name: "Sentinel", pts: 2500, icon: "ri-star-line",       color: "#f59e0b" },
];

const CONTRIBUTION_ACTIONS = [
  { label: "Answer a question", icon: "ri-question-answer-line", color: "var(--color-success)", route: "/community-hub?tab=qa", pts: "+12 pts" },
  { label: "Share your rig", icon: "ri-car-line", color: "#f97316", route: "/community-hub?tab=builds", pts: "+8 pts" },
  { label: "Report an issue", icon: "ri-shield-star-line", color: "#ef4444", route: "/report-issue", pts: "+20 pts" },
  { label: "Submit campsite intel", icon: "ri-tent-line", color: "#e8a020", route: "/campsites", pts: "+15 pts" },
  { label: "Report a price", icon: "ri-price-tag-3-line", color: "#a78bfa", route: "/price-tracker", pts: "+5 pts" },
  { label: "Vote on roadmap", icon: "ri-map-pin-time-line", color: "#ec4899", route: "/roadmap", pts: "+2 pts" },
];

const EARN_POINTS = [
  { action: "Ask a question", pts: "+5", icon: "ri-question-line", color: "var(--color-success)" },
  { action: "Post an answer", pts: "+10", icon: "ri-chat-3-line", color: "#38bdf8" },
  { action: "Receive an upvote", pts: "+3", icon: "ri-arrow-up-line", color: "var(--color-warning)" },
  { action: "Best answer marked", pts: "+25", icon: "ri-award-fill", color: "var(--color-warning)" },
  { action: "Report spec issue", pts: "+30", icon: "ri-database-2-line", color: "var(--color-warning)" },
  { action: "Report bug", pts: "+20", icon: "ri-bug-line", color: "#8b5cf6" },
  { action: "Peer review", pts: "+15", icon: "ri-search-eye-line", color: "#06b6d4" },
];

function timeAgo(d: string) {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

interface CommunityStats {
  points: number;
  level: string;
  answers: number;
  rigs: number;
  reports: number;
  prices: number;
  campsites: number;
  experiences: number;
  questions: number;
  bestAnswers: number;
  upvotesReceived: number;
  recentPoints: { label: string; pts: number; date: string }[];
}

interface CommunityTabProps {
  userId: string;
}

export default function CommunityTab({ userId }: CommunityTabProps) {
  const navigate = useNavigate();
  const [stats, setStats] = useState<CommunityStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const [prof, ans, rigs, bugs, prices, camps, exp, pts, qRes, bestRes] = await Promise.all([
        supabase.from("profiles").select("community_points_total, contributor_level, upvotes_received_total").eq("id", userId).maybeSingle(),
        supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("community_rigs").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("bug_reports").select("id", { count: "exact", head: true }).eq("reported_by", userId),
        supabase.from("component_prices").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("campsite_submissions").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("experience_reports").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("community_points").select("points, action_type, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(8),
        supabase.from("community_questions").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("status", "approved"),
        supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("is_best_answer", true),
      ]);

      const p = prof.data as { community_points_total?: number; contributor_level?: string; upvotes_received_total?: number } | null;
      const totalPts = p?.community_points_total ?? 0;

      const recentPoints = ((pts.data ?? []) as { points: number; action_type: string; created_at: string }[]).map((r) => ({
        label: r.action_type.replace(/_/g, " ").toLowerCase(),
        pts: r.points,
        date: new Date(r.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" }),
      }));

      setStats({
        points: totalPts,
        level: p?.contributor_level ?? getContributorLevel(totalPts),
        answers: ans.count ?? 0,
        rigs: rigs.count ?? 0,
        reports: bugs.count ?? 0,
        prices: prices.count ?? 0,
        campsites: camps.count ?? 0,
        experiences: exp.count ?? 0,
        questions: qRes.count ?? 0,
        bestAnswers: bestRes.count ?? 0,
        upvotesReceived: p?.upvotes_received_total ?? 0,
        recentPoints,
      });
      setLoading(false);
    };
    load();
  }, [userId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "var(--color-border)", borderTopColor: "var(--color-learn)" }} />
      </div>
    );
  }

  if (!stats) return null;

  const currentTierIdx = SENTINEL_TIERS.findIndex((t) => t.name.toLowerCase() === stats.level.toLowerCase());
  const currentTier = SENTINEL_TIERS[currentTierIdx] ?? SENTINEL_TIERS[0];
  const nextTier = currentTierIdx < SENTINEL_TIERS.length - 1 ? SENTINEL_TIERS[currentTierIdx + 1] : null;
  const progressToNext = nextTier
    ? Math.min(100, Math.round(((stats.points - currentTier.pts) / (nextTier.pts - currentTier.pts)) * 100))
    : 100;

  const totalContributions = stats.answers + stats.rigs + stats.reports + stats.prices + stats.campsites + stats.experiences;

  return (
    <div className="flex flex-col gap-5">
      {/* ── Tier card — main identity ── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
        <div className="px-5 py-4" style={{ background: `color-mix(in srgb, ${currentTier.color} 6%, var(--color-surface))`, borderBottom: "1px solid var(--color-border)" }}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: `color-mix(in srgb, ${currentTier.color} 15%, transparent)`, border: `1px solid color-mix(in srgb, ${currentTier.color} 25%, transparent)` }}>
              <i className={`${currentTier.icon} text-2xl`} style={{ color: currentTier.color }} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-0.5">
                <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{currentTier.name}</p>
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${currentTier.color} 15%, transparent)`, color: currentTier.color }}>
                  CURRENT TIER
                </span>
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>{stats.points.toLocaleString()} community points</p>
            </div>
            <div className="flex items-center gap-3">
              <Link to={`/contributor/${userId}`} className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: "#38bdf8" }}>
                <i className="ri-verified-badge-line text-xs" />Public profile
              </Link>
              <Link to="/contribute" className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
                How to earn more <i className="ri-arrow-right-line text-xs" />
              </Link>
            </div>
          </div>
        </div>

        {/* Progress to next tier */}
        {nextTier && (
          <div className="px-5 py-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>Progress to {nextTier.name}</p>
              <p className="text-xs font-bold" style={{ color: nextTier.color }}>{nextTier.pts.toLocaleString()} pts needed</p>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface)" }}>
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${progressToNext}%`, background: currentTier.color }} />
            </div>
            <div className="flex items-center justify-between mt-2">
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{currentTier.name} ({currentTier.pts.toLocaleString()} pts)</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{nextTier.name} ({nextTier.pts.toLocaleString()} pts)</p>
            </div>
          </div>
        )}

        {/* Tier ladder */}
        <div className="px-5 pb-4">
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {SENTINEL_TIERS.map((tier, i) => {
              const isReached = stats.points >= tier.pts;
              const isCurrent = tier.name.toLowerCase() === stats.level.toLowerCase();
              return (
                <div
                  key={tier.name}
                  className="flex flex-col items-center gap-1 flex-shrink-0 px-3 py-2 rounded-xl"
                  style={{
                    background: isCurrent ? `color-mix(in srgb, ${tier.color} 8%, transparent)` : isReached ? `color-mix(in srgb, ${tier.color} 4%, transparent)` : "var(--color-surface)",
                    border: `1px solid ${isCurrent ? tier.color : isReached ? `color-mix(in srgb, ${tier.color} 30%, transparent)` : "var(--color-border)"}`,
                    opacity: isReached ? 1 : 0.5,
                  }}
                >
                  <i className={`${tier.icon} text-sm`} style={{ color: tier.color }} />
                  <p className="text-[9px] font-bold" style={{ color: isCurrent ? tier.color : "var(--color-ink-faint)" }}>{tier.name}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Stats grid ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Questions", value: stats.questions, icon: "ri-question-line", color: "var(--color-learn)" },
          { label: "Answers", value: stats.answers, icon: "ri-chat-3-line", color: "#38bdf8" },
          { label: "Best Answers", value: stats.bestAnswers, icon: "ri-award-fill", color: "var(--color-warning)" },
          { label: "Upvotes", value: stats.upvotesReceived, icon: "ri-arrow-up-line", color: "var(--color-warning)" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-4 flex flex-col gap-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${s.color} 12%, transparent)` }}>
              <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
            </div>
            <p className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>{s.value}</p>
            <p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>{s.label}</p>
          </div>
        ))}
        {[
          { label: "Rigs shared", value: stats.rigs, icon: "ri-car-line", color: "#f97316" },
          { label: "Campsites", value: stats.campsites, icon: "ri-tent-line", color: "#e8a020" },
          { label: "Prices reported", value: stats.prices, icon: "ri-price-tag-3-line", color: "#a78bfa" },
          { label: "Issues reported", value: stats.reports, icon: "ri-shield-star-line", color: "#ef4444" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-4 flex flex-col gap-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${s.color} 12%, transparent)` }}>
              <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
            </div>
            <p className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>{s.value}</p>
            <p className="text-[10px] uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* ── Recent points history ── */}
      {stats.recentPoints.length > 0 && (
        <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: "1px solid var(--color-border)", background: "var(--color-surface)" }}>
            <div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Recent activity</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{totalContributions} total contributions across all areas</p>
            </div>
            <Link to="/security/hall-of-fame" className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-learn)" }}>
              <i className="ri-trophy-line text-xs" />Hall of Fame
            </Link>
          </div>
          <div className="divide-y" style={{ borderColor: "var(--color-border)" }}>
            {stats.recentPoints.map((item, i) => (
              <div key={i} className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, var(--color-learn) 10%, transparent)` }}>
                    <i className="ri-add-circle-line text-sm" style={{ color: "var(--color-learn)" }} />
                  </div>
                  <p className="text-sm capitalize" style={{ color: "var(--color-ink)" }}>{item.label}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-black" style={{ color: "var(--color-success)" }}>+{item.pts} pts</span>
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{item.date}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Contribution streak ── */}
      <ContributionStreakCard onContribute={() => navigate("/community-hub?tab=qa")} />

      {/* ── Quick earn actions ── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
        <div className="px-5 py-4" style={{ borderBottom: "1px solid var(--color-border)", background: "var(--color-surface)" }}>
          <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Earn points</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Quick actions to level up your community tier</p>
        </div>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CONTRIBUTION_ACTIONS.map((action) => (
            <button
              key={action.label}
              onClick={() => navigate(action.route)}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-left cursor-pointer transition-all"
              style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${action.color} 12%, transparent)` }}>
                <i className={`${action.icon} text-sm`} style={{ color: action.color }} />
              </div>
              <span className="flex-1 text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{action.label}</span>
              <span className="text-[10px] font-black" style={{ color: action.color }}>{action.pts}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── How to earn ── */}
      <div className="rounded-2xl p-5" style={{ background: "var(--color-surface)", border: "1px solid var(--color-border)" }}>
        <div className="flex items-center justify-between mb-3">
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>How to Earn Points</p>
          <div className="flex items-center gap-2">
            <button onClick={() => navigate("/report-issue")} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)" }}>
              <i className="ri-shield-star-line" />Sentinel Program
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {EARN_POINTS.map((item) => (
            <div key={item.action} className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${item.color} 12%, transparent)` }}>
                <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.action}</p>
                  <span className="text-[10px] font-black" style={{ color: item.color }}>{item.pts}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}