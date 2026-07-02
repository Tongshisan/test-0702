import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { getContributorLevel } from "@/lib/communityPoints";
import { ContributionStreakCard } from "@/components/feature/ContributionStreakBadge";

const bg = "#f8f6f1";
const cardBg = "#ffffff";
const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const accent = "#1a5c3a";

const TIERS = [
  { name: "Scout",    pts: 0,    icon: "ri-seedling-line",    color: "var(--color-success)" },
  { name: "Spotter",  pts: 100,  icon: "ri-eye-line",         color: "#38bdf8" },
  { name: "Sleuth",   pts: 500,  icon: "ri-search-eye-line",  color: "#f97316" },
  { name: "Guardian", pts: 1000, icon: "ri-shield-user-line", color: "#e8a020" },
  { name: "Sentinel", pts: 2500, icon: "ri-star-line",        color: "#ef4444" },
];

const CONTRIBUTION_ACTIONS = [
  { label: "Answer a question", icon: "ri-question-answer-line", color: "var(--color-success)", route: "/community-hub?tab=qa", pts: "+12 pts" },
  { label: "Share your rig", icon: "ri-car-line", color: "#f97316", route: "/community-hub?tab=builds", pts: "+8 pts" },
  { label: "Report an issue", icon: "ri-shield-star-line", color: "#ef4444", route: "/report-issue", pts: "+20 pts" },
  { label: "Submit campsite intel", icon: "ri-tent-line", color: "#e8a020", route: "/campsites", pts: "+15 pts" },
  { label: "Report a price", icon: "ri-price-tag-3-line", color: "#a78bfa", route: "/price-tracker", pts: "+5 pts" },
  { label: "Vote on roadmap", icon: "ri-map-pin-time-line", color: "#ec4899", route: "/roadmap", pts: "+2 pts" },
];

interface ContribStats {
  points: number;
  level: string;
  answers: number;
  builds: number;
  reports: number;
  prices: number;
  campsites: number;
  experiences: number;
  recentPoints: { label: string; pts: number; date: string }[];
}

interface ContributionTabProps {
  userId: string;
}

export default function ContributionTab({ userId }: ContributionTabProps) {
  const navigate = useNavigate();
  const [stats, setStats] = useState<ContribStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      const [prof, ans, rigs, bugs, prices, camps, exp, pts] = await Promise.all([
        supabase.from("profiles").select("community_points_total, contributor_level").eq("id", userId).maybeSingle(),
        supabase.from("community_answers").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("community_rigs").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("bug_reports").select("id", { count: "exact", head: true }).eq("reported_by", userId),
        supabase.from("component_prices").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("campsite_submissions").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("experience_reports").select("id", { count: "exact", head: true }).eq("user_id", userId),
        supabase.from("community_points").select("points, action, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(5),
      ]);

      const p = prof.data as { community_points_total?: number; contributor_level?: string } | null;
      const totalPts = p?.community_points_total ?? 0;

      const recentPoints = ((pts.data ?? []) as { points: number; action: string; created_at: string }[]).map((r) => ({
        label: r.action.replace(/_/g, " "),
        pts: r.points,
        date: new Date(r.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" }),
      }));

      setStats({
        points: totalPts,
        level: p?.contributor_level ?? getContributorLevel(totalPts),
        answers: ans.count ?? 0,
        builds: rigs.count ?? 0,
        reports: bugs.count ?? 0,
        prices: prices.count ?? 0,
        campsites: camps.count ?? 0,
        experiences: exp.count ?? 0,
        recentPoints,
      });
      setLoading(false);
    };
    load();
  }, [userId]);

  if (loading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 rounded-2xl animate-pulse" style={{ background: "#f0ece4" }} />
        ))}
      </div>
    );
  }

  if (!stats) return null;

  const currentTierIdx = TIERS.findIndex((t) => t.name.toLowerCase() === stats.level.toLowerCase());
  const currentTier = TIERS[currentTierIdx] ?? TIERS[0];
  const nextTier = currentTierIdx < TIERS.length - 1 ? TIERS[currentTierIdx + 1] : null;
  const progressToNext = nextTier
    ? Math.min(100, Math.round(((stats.points - currentTier.pts) / (nextTier.pts - currentTier.pts)) * 100))
    : 100;

  const contributionItems = [
    { label: "Answers given", value: stats.answers, icon: "ri-chat-3-line", color: "var(--color-success)", route: "/community-hub?tab=qa" },
    { label: "Rigs shared", value: stats.builds, icon: "ri-car-line", color: "#f97316", route: "/community-hub?tab=builds" },
    { label: "Issues reported", value: stats.reports, icon: "ri-shield-star-line", color: "#ef4444", route: "/report-issue" },
    { label: "Prices reported", value: stats.prices, icon: "ri-price-tag-3-line", color: "#a78bfa", route: "/price-tracker" },
    { label: "Campsites added", value: stats.campsites, icon: "ri-tent-line", color: "#e8a020", route: "/campsites" },
    { label: "Experience reports", value: stats.experiences, icon: "ri-book-open-line", color: "#38bdf8", route: "/community-hub?tab=feed" },
  ];

  const totalContributions = stats.answers + stats.builds + stats.reports + stats.prices + stats.campsites + stats.experiences;

  return (
    <div className="flex flex-col gap-5">

      {/* ── Tier card ── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <div className="px-5 py-4" style={{ background: `linear-gradient(135deg, ${currentTier.color}10, ${currentTier.color}05)`, borderBottom: `1px solid ${border}` }}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: `${currentTier.color}15`, border: `1px solid ${currentTier.color}25` }}>
              <i className={`${currentTier.icon} text-2xl`} style={{ color: currentTier.color }} />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-0.5">
                <p className="text-lg font-black" style={{ color: text }}>{currentTier.name}</p>
                <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: `${currentTier.color}15`, color: currentTier.color }}>
                  CURRENT TIER
                </span>
              </div>
              <p className="text-sm font-bold" style={{ color: textMuted }}>{stats.points.toLocaleString()} contribution points</p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                to={`/contributor/${userId}`}
                className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ color: "#38bdf8" }}
              >
                <i className="ri-verified-badge-line text-xs" />
                Public profile
              </Link>
              <Link
                to="/contribute"
                className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ color: accent }}
              >
                How to earn more <i className="ri-arrow-right-line text-xs" />
              </Link>
            </div>
          </div>
        </div>

        {/* Progress to next tier */}
        {nextTier && (
          <div className="px-5 py-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold" style={{ color: textMuted }}>Progress to {nextTier.name}</p>
              <p className="text-xs font-bold" style={{ color: nextTier.color }}>{nextTier.pts.toLocaleString()} pts needed</p>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${progressToNext}%`, background: `linear-gradient(to right, ${currentTier.color}, ${nextTier.color})` }}
              />
            </div>
            <div className="flex items-center justify-between mt-2">
              <p className="text-[10px]" style={{ color: textFaint }}>{currentTier.name} ({currentTier.pts.toLocaleString()} pts)</p>
              <p className="text-[10px]" style={{ color: textFaint }}>{nextTier.name} ({nextTier.pts.toLocaleString()} pts)</p>
            </div>
          </div>
        )}

        {/* Tier ladder */}
        <div className="px-5 pb-4">
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {TIERS.map((tier, i) => {
              const isReached = stats.points >= tier.pts;
              const isCurrent = tier.name.toLowerCase() === stats.level.toLowerCase();
              return (
                <div
                  key={tier.name}
                  className="flex flex-col items-center gap-1 flex-shrink-0 px-3 py-2 rounded-xl"
                  style={{
                    background: isCurrent ? `${tier.color}12` : isReached ? `${tier.color}06` : bg,
                    border: `1px solid ${isCurrent ? tier.color : isReached ? `${tier.color}30` : border}`,
                    opacity: isReached ? 1 : 0.5,
                  }}
                >
                  <i className={`${tier.icon} text-sm`} style={{ color: tier.color }} />
                  <p className="text-[9px] font-bold" style={{ color: isCurrent ? tier.color : textFaint }}>{tier.name}</p>
                  {i < TIERS.length - 1 && (
                    <i className="ri-arrow-right-line text-[8px] absolute" style={{ color: textFaint, display: "none" }} />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ── Contribution breakdown ── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <div className="px-5 py-4 flex items-center justify-between" style={{ borderBottom: `1px solid #f0ece4`, background: "#faf8f4" }}>
          <div>
            <p className="text-sm font-black" style={{ color: text }}>Your contributions</p>
            <p className="text-[10px]" style={{ color: textFaint }}>{totalContributions} total across all areas</p>
          </div>
          <Link
            to="/security/hall-of-fame"
            className="flex items-center gap-1.5 text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{ color: accent }}
          >
            <i className="ri-trophy-line text-xs" />
            Hall of Fame
          </Link>
        </div>
        <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {contributionItems.map((item) => (
            <button
              key={item.label}
              onClick={() => navigate(item.route)}
              className="flex flex-col items-center gap-2 p-3 rounded-xl text-center cursor-pointer transition-all"
              style={{ background: `${item.color}06`, border: `1px solid ${item.color}15` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${item.color}40`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `${item.color}15`; }}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${item.color}12` }}>
                <i className={`${item.icon} text-sm`} style={{ color: item.color }} />
              </div>
              <span className="text-xl font-black" style={{ color: text }}>{item.value}</span>
              <span className="text-[9px] font-bold uppercase tracking-wider leading-tight" style={{ color: textFaint }}>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Recent points ── */}
      {stats.recentPoints.length > 0 && (
        <div className="rounded-2xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
          <div className="px-5 py-4" style={{ borderBottom: `1px solid #f0ece4`, background: "#faf8f4" }}>
            <p className="text-sm font-black" style={{ color: text }}>Recent points earned</p>
          </div>
          <div className="divide-y" style={{ borderColor: "#f0ece4" }}>
            {stats.recentPoints.map((item, i) => (
              <div key={i} className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${accent}10` }}>
                    <i className="ri-add-circle-line text-sm" style={{ color: accent }} />
                  </div>
                  <p className="text-sm capitalize" style={{ color: text }}>{item.label}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-black" style={{ color: "var(--color-success)" }}>+{item.pts} pts</span>
                  <span className="text-[10px]" style={{ color: textFaint }}>{item.date}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Contribution streak ── */}
      <ContributionStreakCard onContribute={() => navigate("/community-hub?tab=qa")} />

      {/* ── Quick actions ── */}
      <div className="rounded-2xl overflow-hidden" style={{ background: cardBg, border: `1px solid ${border}` }}>
        <div className="px-5 py-4" style={{ borderBottom: `1px solid #f0ece4`, background: "#faf8f4" }}>
          <p className="text-sm font-black" style={{ color: text }}>Contribute now</p>
          <p className="text-[10px]" style={{ color: textFaint }}>Quick actions to earn points</p>
        </div>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {CONTRIBUTION_ACTIONS.map((action) => (
            <button
              key={action.label}
              onClick={() => navigate(action.route)}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-left cursor-pointer transition-all"
              style={{ background: bg, border: `1px solid ${border}` }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = action.color; (e.currentTarget as HTMLElement).style.background = `${action.color}04`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; (e.currentTarget as HTMLElement).style.background = bg; }}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${action.color}12` }}>
                <i className={`${action.icon} text-sm`} style={{ color: action.color }} />
              </div>
              <span className="flex-1 text-sm font-semibold" style={{ color: text }}>{action.label}</span>
              <span className="text-[10px] font-black" style={{ color: action.color }}>{action.pts}</span>
            </button>
          ))}
        </div>
      </div>

    </div>
  );
}
