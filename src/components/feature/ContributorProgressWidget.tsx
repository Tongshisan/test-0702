/**
 * ContributorProgressWidget — Shows a user's contributor level, points, and progress to next tier.
 * Can be embedded in profile pages, community Q&A, and the home dashboard.
 *
 * Sizes:
 *   compact — small inline strip (for profile headers, community posts)
 *   card    — full card with progress bar and breakdown (for profile page)
 *   banner  — wide banner for dashboard
 */

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { SENTINEL_TIERS, getContributorLevel } from "@/lib/communityPoints";

type WidgetSize = "compact" | "card" | "banner";

interface ContributorProgressWidgetProps {
  size?: WidgetSize;
  /** Override user ID to show another user's stats (read-only) */
  userId?: string;
  /** Points total (if already loaded) */
  pointsTotal?: number;
  /** Contributor level (if already loaded) */
  level?: string;
  className?: string;
}

export default function ContributorProgressWidget({
  size = "card",
  pointsTotal,
  level,
  className = "",
}: ContributorProgressWidgetProps) {
  const { profile } = useAuth();
  const navigate = useNavigate();

  const pts = pointsTotal ?? (profile?.community_points_total as number | null) ?? 0;
  const contributorLevel = level ?? (profile?.contributor_level as string | null) ?? getContributorLevel(pts);

  const tierMeta = useMemo(
    () => SENTINEL_TIERS.find((t) => t.key === contributorLevel) ?? SENTINEL_TIERS[SENTINEL_TIERS.length - 1],
    [contributorLevel]
  );

  const nextTier = useMemo(
    () => SENTINEL_TIERS.find((t) => t.minPts > pts),
    [pts]
  );

  const progressPct = nextTier
    ? Math.min(100, Math.round((pts / nextTier.minPts) * 100))
    : 100;

  const ptsToNext = nextTier ? nextTier.minPts - pts : 0;

  // ── Compact ───────────────────────────────────────────────────────────────
  if (size === "compact") {
    if (contributorLevel === "scout" && pts === 0) return null;
    return (
      <button
        onClick={() => navigate("/contribute")}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80 ${className}`}
        style={{
          background: `${tierMeta.color}10`,
          color: tierMeta.color,
          border: `1px solid ${tierMeta.color}25`,
        }}
        title={`${pts.toLocaleString()} contribution points · ${tierMeta.label} tier`}
      >
        <i className={`${tierMeta.icon} text-[9px]`} />
        {tierMeta.label}
        <span className="opacity-70">· {pts.toLocaleString()} pts</span>
      </button>
    );
  }

  // ── Banner ────────────────────────────────────────────────────────────────
  if (size === "banner") {
    return (
      <div
        className={`flex items-center gap-4 px-5 py-4 rounded-2xl ${className}`}
        style={{
          background: `linear-gradient(135deg, ${tierMeta.color}08, ${tierMeta.color}04)`,
          border: `1px solid ${tierMeta.color}20`,
        }}
      >
        {/* Tier icon */}
        <div
          className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0"
          style={{ background: `${tierMeta.color}15` }}
        >
          <i className={`${tierMeta.icon} text-xl`} style={{ color: tierMeta.color }} />
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>
              {tierMeta.label} Contributor
            </span>
            <span className="text-xs font-bold px-2 py-0.5 rounded-full"
              style={{ background: `${tierMeta.color}12`, color: tierMeta.color }}>
              {pts.toLocaleString()} pts
            </span>
          </div>
          {/* Progress bar */}
          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "color-mix(in srgb, #000 8%, transparent)" }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%`, background: tierMeta.color }}
              />
            </div>
            {nextTier ? (
              <span className="text-[10px] flex-shrink-0" style={{ color: "#a0b0a4" }}>
                {ptsToNext.toLocaleString()} pts to {nextTier.label}
              </span>
            ) : (
              <span className="text-[10px] flex-shrink-0 font-bold" style={{ color: tierMeta.color }}>
                Max tier reached!
              </span>
            )}
          </div>
        </div>

        {/* CTA */}
        <button
          onClick={() => navigate("/contribute")}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
          style={{ background: `${tierMeta.color}12`, color: tierMeta.color, border: `1px solid ${tierMeta.color}25` }}
        >
          <i className="ri-add-circle-line text-xs" />
          Earn more
        </button>
      </div>
    );
  }

  // ── Card (default) ────────────────────────────────────────────────────────
  return (
    <div
      className={`rounded-2xl overflow-hidden ${className}`}
      style={{ border: "1px solid #e0dbd0", background: "#fff" }}
    >
      {/* Header */}
      <div
        className="px-5 py-4 flex items-center gap-3"
        style={{
          background: `linear-gradient(135deg, ${tierMeta.color}08, ${tierMeta.color}04)`,
          borderBottom: "1px solid #f0ece4",
        }}
      >
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `${tierMeta.color}15` }}
        >
          <i className={`${tierMeta.icon} text-lg`} style={{ color: tierMeta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>
            {tierMeta.label} Contributor
          </p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
            {pts.toLocaleString()} community points
          </p>
        </div>
        <button
          onClick={() => navigate("/contribute")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: tierMeta.color }}
        >
          How to earn →
        </button>
      </div>

      {/* Progress */}
      <div className="px-5 py-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0b0a4" }}>
            Progress to {nextTier?.label ?? "Max"}
          </span>
          <span className="text-[10px] font-bold" style={{ color: tierMeta.color }}>
            {progressPct}%
          </span>
        </div>
        <div className="h-2 rounded-full overflow-hidden mb-2" style={{ background: "#f0ece4" }}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${progressPct}%`, background: tierMeta.color }}
          />
        </div>
        {nextTier ? (
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>
            <span className="font-bold" style={{ color: "#6b7c6e" }}>{ptsToNext.toLocaleString()} pts</span> to reach {nextTier.label}
          </p>
        ) : (
          <p className="text-[10px] font-bold" style={{ color: tierMeta.color }}>
            You&apos;ve reached the highest contributor tier!
          </p>
        )}

        {/* Tier ladder */}
        <div className="flex items-center gap-1 mt-4">
          {SENTINEL_TIERS.slice().reverse().map((tier) => {
            const isReached = pts >= tier.minPts;
            const isCurrent = tier.key === contributorLevel;
            return (
              <div key={tier.key} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-full"
                  style={{
                    background: isCurrent ? tier.color : isReached ? `${tier.color}25` : "#f0ece4",
                    border: isCurrent ? `2px solid ${tier.color}` : "none",
                  }}
                >
                  <i
                    className={`${tier.icon} text-[9px]`}
                    style={{ color: isCurrent ? "#fff" : isReached ? tier.color : "#c0c8c2" }}
                  />
                </div>
                <span
                  className="text-[8px] font-bold text-center"
                  style={{ color: isCurrent ? tier.color : "#c0c8c2" }}
                >
                  {tier.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* How to earn points */}
      <div className="px-5 pb-4">
        <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#a0b0a4" }}>
          Ways to earn points
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {[
            { label: "Answer a question", pts: 10, icon: "ri-question-answer-line", color: "#22c55e" },
            { label: "Best answer marked", pts: 25, icon: "ri-trophy-line", color: "#e8a020" },
            { label: "Report a bug", pts: 20, icon: "ri-shield-star-line", color: "#ef4444" },
            { label: "Spec correction", pts: 30, icon: "ri-database-2-line", color: "#6366f1" },
          ].map((item) => (
            <div key={item.label}
              className="flex items-center gap-2 px-2.5 py-2 rounded-lg"
              style={{ background: `${item.color}06`, border: `1px solid ${item.color}12` }}>
              <i className={`${item.icon} text-xs flex-shrink-0`} style={{ color: item.color }} />
              <div className="min-w-0">
                <p className="text-[9px] font-semibold truncate" style={{ color: "#6b7c6e" }}>{item.label}</p>
                <p className="text-[9px] font-black" style={{ color: item.color }}>+{item.pts} pts</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}