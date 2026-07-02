/**
 * ChallengesPanel — Active community challenges + user progress
 *
 * Fetches from community_challenges + user_challenge_progress.
 * Shows current challenge progress rings and completion status.
 */

import { useChallenges } from "@/hooks/useChallenges";
import ProgressRing from "@/components/base/ProgressRing";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  aSoft: "color-mix(in srgb, var(--color-build) 6%, transparent)",
  aLight: "color-mix(in srgb, var(--color-build) 10%, transparent)",
  aText: "var(--color-build)",
  ok: "var(--color-success)",
};

export default function ChallengesPanel() {
  const { challenges, loading, completedCount, activeCount } = useChallenges();

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      </div>
    );
  }

  if (challenges.length === 0) return null;

  const activeChallenges = challenges.filter((c) => !c.isCompleted);

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
      <div className="p-4 border-b" style={{ borderColor: P.border }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: P.aLight }}>
              <i className="ri-trophy-line text-lg" style={{ color: P.a }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: P.ink }}>Challenges</p>
              <p className="text-[10px]" style={{ color: P.inkFaint }}>
                {completedCount} done · {activeCount} active
              </p>
            </div>
          </div>
          <a href="/challenges" className="text-[11px] font-bold cursor-pointer whitespace-nowrap" style={{ color: P.aText }}>
            All <i className="ri-arrow-right-line text-[9px]" />
          </a>
        </div>
      </div>

      <div className="flex flex-col gap-2 p-4">
        {activeChallenges.slice(0, 3).map((c) => (
          <div
            key={c.id}
            className="flex items-center gap-3 p-2.5 rounded-xl border"
            style={{ background: "var(--color-surface)", borderColor: P.border }}
          >
            <div className="flex-shrink-0">
              <ProgressRing
                value={c.progressPct}
                size={40}
                strokeWidth={4}
                color={c.badgeColor}
                trackColor={P.border}
                showPercent={false}
              />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <p className="text-[11px] font-bold" style={{ color: P.ink }}>{c.title}</p>
                <span
                  className="text-[8px] font-black px-1.5 py-0.5 rounded-full"
                  style={{ background: `${c.badgeColor}15`, color: c.badgeColor }}
                >
                  +{c.pointsReward} pts
                </span>
              </div>
              <p className="text-[10px]" style={{ color: P.inkMuted }}>{c.description}</p>
              <p className="text-[9px] mt-0.5" style={{ color: P.inkFaint }}>
                {c.currentValue} / {c.targetValue} {c.unit} · {c.progressPct}%
              </p>
            </div>
          </div>
        ))}

        {completedCount > 0 && (
          <div className="flex items-center gap-2 pt-1">
            <i className="ri-check-double-line text-xs" style={{ color: P.ok }} />
            <p className="text-[10px] font-semibold" style={{ color: P.ok }}>
              {completedCount} challenge{completedCount !== 1 ? "s" : ""} completed
            </p>
          </div>
        )}
      </div>
    </div>
  );
}