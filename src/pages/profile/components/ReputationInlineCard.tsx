import { useNavigate } from "react-router-dom";
import { getContributorLevel } from "@/lib/communityPoints";

const LEVEL_THRESHOLDS: Record<string, { min: number; max: number; color: string; bg: string; border: string; icon: string; next?: string }> = {
  scout: { min: 0, max: 99, color: "#6b7c6e", bg: "rgba(107,124,110,0.08)", border: "rgba(107,124,110,0.2)", icon: "ri-compass-3-line", next: "contributor" },
  contributor: { min: 100, max: 499, color: "var(--color-learn)", bg: "color-mix(in srgb, var(--color-learn) 8%, transparent)", border: "color-mix(in srgb, var(--color-learn) 20%, transparent)", icon: "ri-medal-line", next: "expert" },
  expert: { min: 500, max: 1499, color: "#e8a020", bg: "rgba(232,160,32,0.08)", border: "rgba(232,160,32,0.2)", icon: "ri-award-fill", next: "pioneer" },
  pioneer: { min: 1500, max: 9999, color: "#f43f5e", bg: "rgba(244,63,94,0.08)", border: "rgba(244,63,94,0.2)", icon: "ri-vip-crown-fill" },
};

interface Props {
  totalPoints: number;
  level: string;
  questions: number;
  answers: number;
  bestAnswers: number;
  upvotes: number;
  onViewFull: () => void;
}

export default function ReputationInlineCard({ totalPoints, level, questions, answers, bestAnswers, upvotes, onViewFull }: Props) {
  const navigate = useNavigate();
  const computedLevel = level || getContributorLevel(totalPoints);
  const levelInfo = LEVEL_THRESHOLDS[computedLevel] ?? LEVEL_THRESHOLDS.scout;
  const nextLevel = levelInfo.next ? LEVEL_THRESHOLDS[levelInfo.next] : null;
  const progressPct = nextLevel
    ? Math.min(((totalPoints - levelInfo.min) / (nextLevel.min - levelInfo.min)) * 100, 100)
    : 100;
  const pointsToNext = nextLevel ? Math.max(nextLevel.min - totalPoints, 0) : 0;

  return (
    <div className="rounded-2xl border border-[var(--color-surface-border)] bg-[var(--color-card)] overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-5 py-4 border-b border-[var(--color-surface-border)]">
        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: levelInfo.bg }}>
          <i className={`${levelInfo.icon} text-sm`} style={{ color: levelInfo.color }} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Reputation</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Community standing</p>
        </div>
        <button
          onClick={onViewFull}
          className="flex items-center gap-1 text-[10px] font-bold cursor-pointer transition-colors whitespace-nowrap"
          style={{ color: levelInfo.color }}
        >
          Full history
          <i className="ri-arrow-right-line text-[10px]" />
        </button>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {/* Level + points */}
        <div className="flex items-center gap-4">
          <div className="flex flex-col items-center gap-1 flex-shrink-0">
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: levelInfo.bg, border: `1px solid ${levelInfo.border}` }}>
              <i className={`${levelInfo.icon} text-2xl`} style={{ color: levelInfo.color }} />
            </div>
            <span className="text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full" style={{ background: levelInfo.bg, color: levelInfo.color }}>
              {computedLevel}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>
              {totalPoints.toLocaleString()}
              <span className="text-xs font-normal ml-1.5" style={{ color: "var(--color-ink-faint)" }}>pts</span>
            </p>
            {nextLevel && (
              <div className="mt-2">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    Next: <span className="font-bold capitalize" style={{ color: LEVEL_THRESHOLDS[levelInfo.next!]?.color }}>{levelInfo.next}</span>
                  </span>
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>{pointsToNext} to go</span>
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-border)" }}>
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{ width: `${Math.max(progressPct, 2)}%`, backgroundColor: levelInfo.color }}
                  />
                </div>
              </div>
            )}
            {!nextLevel && (
              <p className="text-xs font-bold mt-1" style={{ color: levelInfo.color }}>Max level reached!</p>
            )}
          </div>
        </div>

        {/* Stat pills */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: "Questions", value: questions, icon: "ri-question-line", color: "#2d6a4f" },
            { label: "Answers", value: answers, icon: "ri-chat-3-line", color: "#38bdf8" },
            { label: "Best", value: bestAnswers, icon: "ri-award-fill", color: "#e8a020" },
            { label: "Upvotes", value: upvotes, icon: "ri-arrow-up-line", color: "#f43f5e" },
          ].map((s) => (
            <div
              key={s.label}
              className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)]"
            >
              <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
              <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>{s.value}</p>
              <p className="text-[9px] uppercase tracking-wide" style={{ color: "var(--color-ink-faint)" }}>{s.label}</p>
            </div>
          ))}
        </div>

        {/* CTA */}
        <button
          onClick={() => navigate("/community")}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl border border-[var(--color-surface-border)] bg-[var(--color-surface)] transition-colors cursor-pointer text-xs font-semibold whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-group-line text-xs" />
          Go to Community
          <i className="ri-arrow-right-line text-xs" />
        </button>
      </div>
    </div>
  );
}
