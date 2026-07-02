/**
 * MilestonesPanel — 7-phase rig journey with celebration UI
 *
 * Auto-detects milestones from wizard_progress, existing_components,
 * build_journal_entries, and SOC/monitoring history.
 */

import { useRigMilestones } from "@/hooks/useRigMilestones";
import { useEffect, useState } from "react";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aText: "#92400e",
  ok: "#15803d",
  okBg: "rgba(21,128,61,0.06)",
};

interface Props {
  compact?: boolean;
}

export default function MilestonesPanel({ compact }: Props) {
  const { milestones, progress, completedCount, loading, error } = useRigMilestones();
  const [justCelebrated, setJustCelebrated] = useState<string | null>(null);

  // Celebrate when a milestone is newly completed (simple: first render check)
  useEffect(() => {
    const newlyCompleted = milestones.find((m) => m.completed && !sessionStorage.getItem(`milestone_celebrated_${m.id}`));
    if (newlyCompleted) {
      sessionStorage.setItem(`milestone_celebrated_${newlyCompleted.id}`, "1");
      setJustCelebrated(newlyCompleted.id);
      const t = setTimeout(() => setJustCelebrated(null), 3000);
      return () => clearTimeout(t);
    }
  }, [milestones]);

  if (loading) {
    return (
      <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-flag-line text-xs" style={{ color: P.aText }} />
          </div>
          <p className="text-xs font-extrabold" style={{ color: P.ink }}>Build Journey</p>
        </div>
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center gap-2 mb-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-flag-line text-xs" style={{ color: P.aText }} />
          </div>
          <p className="text-xs font-extrabold" style={{ color: P.ink }}>Build Journey</p>
        </div>
        <p className="text-[10px]" style={{ color: P.inkMuted }}>Couldn&apos;t load milestones.</p>
      </div>
    );
  }

  const currentPhase = milestones.find((m) => !m.completed) ?? milestones[milestones.length - 1];

  return (
    <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
      <div className={`flex items-center ${compact ? 'mb-2' : 'justify-between mb-3'}`}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${P.a}15` }}>
            <i className="ri-flag-line text-xs" style={{ color: P.aText }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Build Journey</p>
            {!compact && <p className="text-[9px]" style={{ color: P.inkFaint }}>{completedCount} of {milestones.length} milestones</p>}
          </div>
        </div>
        <span className="text-[9px] font-black px-2 py-0.5 rounded-full" style={{ background: P.okBg, color: P.ok }}>{progress}%</span>
      </div>

      {/* Progress bar */}
      <div className="h-1.5 w-full rounded-full overflow-hidden mb-3" style={{ background: P.aSoft }}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${progress}%`, background: P.a }} />
      </div>

      {/* Phase icons */}
      <div className="flex items-center gap-1 mb-3">
        {milestones.map((m, i) => {
          const isCurrent = currentPhase?.id === m.id;
          const isCompleted = m.completed;
          return (
            <div key={m.id} className="flex-1 flex flex-col items-center gap-1 relative">
              {i > 0 && (
                <div className="absolute left-0 right-0 top-2.5 -translate-y-1/2 h-px -z-10" style={{ background: isCompleted ? P.ok : P.aSoft }} />
              )}
              <div
                className="w-5 h-5 flex items-center justify-center rounded-full transition-all"
                style={{
                  background: isCompleted ? P.ok : isCurrent ? `${P.a}20` : P.aSoft,
                  border: `1.5px solid ${isCompleted ? P.ok : isCurrent ? P.a : `${P.a}30`}`,
                }}
              >
                {isCompleted ? (
                  <i className="ri-check-line text-[8px] text-white" />
                ) : (
                  <i className={`${m.icon} text-[8px]`} style={{ color: isCurrent ? P.aText : P.inkFaint }} />
                )}
              </div>
              <p className="text-[8px] font-bold text-center" style={{ color: isCompleted ? P.ok : isCurrent ? P.aText : P.inkFaint }}>{m.phase}</p>
            </div>
          );
        })}
      </div>

      {/* Celebration toast */}
      {justCelebrated && (
        <div className="rounded-xl border p-3 mb-2 flex items-center gap-3" style={{ background: P.okBg, borderColor: `${P.ok}30` }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: `${P.ok}15` }}>
            <i className="ri-trophy-line text-sm" style={{ color: P.ok }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ok }}>
              Milestone unlocked: {milestones.find((m) => m.id === justCelebrated)?.title}
            </p>
            <p className="text-[10px]" style={{ color: P.inkMuted }}>
              {milestones.find((m) => m.id === justCelebrated)?.celebration}
            </p>
          </div>
        </div>
      )}

      {/* Current phase detail */}
      {currentPhase && !currentPhase.completed && (
        <div className="flex items-start gap-2.5 p-2.5 rounded-xl border" style={{ background: `${P.a}04`, borderColor: `${P.a}25` }}>
          <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `${currentPhase.color}15` }}>
            <i className={`${currentPhase.icon} text-[10px]`} style={{ color: currentPhase.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[11px] font-bold" style={{ color: P.ink }}>{currentPhase.title}</p>
            <p className="text-[10px]" style={{ color: P.inkMuted }}>{currentPhase.description}</p>
            {!compact && <p className="text-[9px] mt-0.5" style={{ color: P.inkFaint }}>Detected from: {currentPhase.detectedFrom}</p>}
          </div>
        </div>
      )}
    </div>
  );
}