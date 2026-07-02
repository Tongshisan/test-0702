/**
 * RigJourneyTimeline — Emotional milestone tracker for rigs
 *
 * Shows the user's rig journey through key phases with celebrations,
 * progress tracking, and emotional connection to their rig.
 * NOW WITH REAL DATA — auto-detected from wizard progress, components,
 * build status, journal entries, and SOC check-ins.
 */

import { useState, useCallback } from "react";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useRigMilestones, markMilestoneComplete, type RigMilestone } from "@/hooks/useRigMilestones";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";
import CelebrationBurst from "@/components/base/CelebrationBurst";
import { useToast } from "@/contexts/ToastContext";

// ── Milestone Node ──────────────────────────────────────────────────────────
function MilestoneNode({
  milestone,
  isLast,
  onCelebrate,
}: {
  milestone: RigMilestone;
  isLast: boolean;
  onCelebrate: (m: RigMilestone) => void;
}) {
  const [showCelebration, setShowCelebration] = useState(false);

  const handleCelebrate = useCallback(() => {
    if (milestone.completed && milestone.celebration) {
      setShowCelebration(true);
      onCelebrate(milestone);
      setTimeout(() => setShowCelebration(false), 3000);
    }
  }, [milestone, onCelebrate]);

  return (
    <div className="flex items-start gap-3 relative">
      {/* Timeline line */}
      {!isLast && (
        <div
          className="absolute left-[19px] top-10 w-[2px] h-[calc(100%-24px)]"
          style={{
            background: milestone.completed
              ? `linear-gradient(to bottom, ${milestone.color}, ${milestone.color}40)`
              : "var(--color-surface-border)",
          }}
        />
      )}

      {/* Node */}
      <button
        onClick={handleCelebrate}
        className="relative z-10 w-10 h-10 flex items-center justify-center rounded-full flex-shrink-0 cursor-pointer transition-all"
        style={{
          background: milestone.completed ? `${milestone.color}20` : "var(--color-bg)",
          border: `2px solid ${milestone.completed ? milestone.color : "var(--color-surface-border)"}`,
          boxShadow: milestone.completed ? `0 0 0 4px ${milestone.color}10` : "none",
        }}
      >
        {milestone.completed ? (
          <i className={`${milestone.icon} text-sm`} style={{ color: milestone.color }} />
        ) : (
          <i className={`${milestone.icon} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
        )}
      </button>

      {/* Content */}
      <div className="flex-1 pb-6">
        <div className="flex items-center gap-2 mb-0.5">
          <span
            className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full"
            style={{
              background: milestone.completed ? `${milestone.color}15` : "var(--color-bg)",
              color: milestone.completed ? milestone.color : "var(--color-ink-faint)",
            }}
          >
            {milestone.phase}
          </span>
          {milestone.completed && milestone.date && (
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {milestone.date}
            </span>
          )}
        </div>
        <h4
          className="text-sm font-bold"
          style={{ color: milestone.completed ? "var(--color-ink)" : "var(--color-ink-faint)" }}
        >
          {milestone.title}
        </h4>
        <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
          {milestone.description}
        </p>

        {/* Detected from badge */}
        {milestone.completed && milestone.detectedFrom !== "pending" && milestone.detectedFrom !== "default" && (
          <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-fingerprint-line mr-1" />
            Detected from {milestone.detectedFrom.replace(/_/g, " ")}
          </p>
        )}

        {/* Celebration popup */}
        {showCelebration && milestone.celebration && (
          <div
            className="mt-2 px-3 py-2 rounded-lg text-xs font-bold animate-pulse"
            style={{
              background: `${milestone.color}15`,
              color: milestone.color,
              border: `1px solid ${milestone.color}30`,
            }}
          >
            <i className="ri-sparkling-line mr-1" />
            {milestone.celebration}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Progress Ring ─────────────────────────────────────────────────────────────
function ProgressRing({ progress, color }: { progress: number; color: string }) {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <div className="relative w-20 h-20 flex items-center justify-center">
      <svg width="80" height="80" viewBox="0 0 80 80" className="-rotate-90">
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke="var(--color-surface-border)"
          strokeWidth="6"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 1s ease-out" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-lg font-bold" style={{ color }}>{progress}%</span>
        <span className="text-[8px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Done</span>
      </div>
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────
export default function RigJourneyTimeline({ className = "" }: { className?: string }) {
  const { activeRig } = useActiveRig();
  const { user } = useAuth();
  const palette = usePalette();
  const { showToast } = useToast();
  const { milestones, progress, completedCount, totalCount, loading } = useRigMilestones();
  const [celebratingMilestone, setCelebratingMilestone] = useState<RigMilestone | null>(null);

  const meta = activeRig ? (SYSTEM_TYPE_META[activeRig.type] ?? SYSTEM_TYPE_META.van) : SYSTEM_TYPE_META.van;
  const color = meta.color;
  const rigName = activeRig ? getDisplayName(activeRig) : "Your Rig";

  const handleCelebrate = useCallback((milestone: RigMilestone) => {
    if (milestone.completed && milestone.celebration) {
      setCelebratingMilestone(milestone);
      showToast(
        `${milestone.title}: ${milestone.celebration}`,
        "success",
        4000
      );
      setTimeout(() => setCelebratingMilestone(null), 4000);
    }
  }, [showToast]);

  const handleMarkComplete = useCallback(async (id: string) => {
    if (!user || !activeRig?.id) return;
    const { error } = await markMilestoneComplete(user.id, activeRig.id, id);
    if (!error) {
      window.dispatchEvent(new CustomEvent("offgrid:rig-saved"));
      showToast("Milestone marked complete!", "success", 3000);
    } else {
      showToast("Couldn't save milestone", "error", 3000);
    }
  }, [user, activeRig?.id, showToast]);

  if (loading) {
    return (
      <div className={`rounded-2xl p-6 ${className}`} style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full animate-pulse" style={{ background: "var(--color-bg)" }} />
          <div className="flex-1 space-y-2">
            <div className="h-4 rounded animate-pulse" style={{ background: "var(--color-bg)", width: "60%" }} />
            <div className="h-3 rounded animate-pulse" style={{ background: "var(--color-bg)", width: "40%" }} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl overflow-hidden ${className}`} style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
      {/* Header */}
      <div className="px-5 py-4 flex items-center gap-4" style={{ background: `linear-gradient(135deg, ${color}08 0%, white 50%)` }}>
        <ProgressRing progress={progress} color={color} />
        <div className="flex-1">
          <h3 className="text-base font-bold" style={{ color: "var(--color-ink)" }}>
            {rigName} Journey
          </h3>
          <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
            {completedCount} of {totalCount} milestones complete
            {completedCount > 0 && completedCount < totalCount && " — keep going!"}
            {completedCount === totalCount && " — you're living the dream!"}
          </p>
          <div className="flex items-center gap-1.5 mt-2">
            <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-bg)" }}>
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${progress}%`, background: `linear-gradient(90deg, ${color}, ${palette.accent})` }}
              />
            </div>
            <span className="text-[10px] font-bold" style={{ color }}>{progress}%</span>
          </div>
        </div>
      </div>

      {/* Timeline */}
      <div className="px-5 py-4">
        {milestones.map((milestone, i) => (
          <MilestoneNode
            key={milestone.id}
            milestone={milestone}
            isLast={i === milestones.length - 1}
            onCelebrate={handleCelebrate}
          />
        ))}
      </div>

      {/* Mark next incomplete */}
      {milestones.some((m) => !m.completed) && (
        <div className="px-5 pb-4">
          {(() => {
            const next = milestones.find((m) => !m.completed);
            if (!next) return null;
            return (
              <button
                onClick={() => handleMarkComplete(next.id)}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-all"
                style={{
                  background: `${color}12`,
                  color,
                  border: `1px solid ${color}25`,
                }}
              >
                <i className="ri-check-line" />
                Mark &quot;{next.title}&quot; Complete
              </button>
            );
          })()}
        </div>
      )}

      {/* Celebration burst overlay */}
      {celebratingMilestone && (
        <CelebrationBurst
          trigger={true}
          onComplete={() => setCelebratingMilestone(null)}
          particleCount={50}
        />
      )}
    </div>
  );
}