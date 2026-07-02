import { Link } from "react-router-dom";
import type { RigReadinessResult as BuildReadinessResult } from "@/hooks/useRigReadiness";

interface Props {
  readiness: BuildReadinessResult;
  onTakeAssessment?: () => void;
}

const GRADE_ICONS: Record<BuildReadinessResult["grade"], string> = {
  "not-started": "ri-seedling-line",
  "learning": "ri-book-open-line",
  "building-knowledge": "ri-tools-line",
  "nearly-ready": "ri-rocket-line",
  "ready": "ri-shield-check-line",
};

const GRADE_BG: Record<BuildReadinessResult["grade"], string> = {
  "not-started": "bg-stone-50 border-stone-200",
  "learning": "bg-[var(--color-warning)]/8 border-[var(--color-warning)]/20",
  "building-knowledge": "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",
  "nearly-ready": "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]",
  "ready": "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]",
};

const BREAKDOWN_LABELS = {
  skillAssessment: "Skill Assessment",
  learnProgress: "Learning Progress",
  rigCompleteness: "Rig Completeness",
  regulationAwareness: "Regulation Awareness",
};

const BREAKDOWN_ICONS = {
  skillAssessment: "ri-user-star-line",
  learnProgress: "ri-book-2-line",
  rigCompleteness: "ri-stack-line",
  regulationAwareness: "ri-shield-check-line",
};

export default function RigReadinessCard({ readiness, onTakeAssessment }: Props) {
  const { score, grade, label, color, breakdown, topImprovement } = readiness;
  const bgClass = GRADE_BG[grade];

  return (
    <div className={`rounded-xl border ${bgClass} overflow-hidden`}>
      <div className="px-4 py-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: `${color}15` }}
            >
              <i className={`${GRADE_ICONS[grade]} text-sm`} style={{ color }} />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-stone-400">Build Readiness</p>
              <p className="text-xs font-bold text-stone-800">{label}</p>
            </div>
          </div>
          {/* Score ring */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <div className="relative w-12 h-12">
              <svg viewBox="0 0 40 40" className="w-12 h-12 -rotate-90">
                <circle cx="20" cy="20" r="16" fill="none" stroke="#e8e4dc" strokeWidth="4" />
                <circle
                  cx="20" cy="20" r="16" fill="none"
                  stroke={color}
                  strokeWidth="4"
                  strokeDasharray={`${(score / 100) * 100.5} 100.5`}
                  strokeLinecap="round"
                />
              </svg>
              <span
                className="absolute inset-0 flex items-center justify-center text-xs font-black"
                style={{ color }}
              >
                {score}
              </span>
            </div>
          </div>
        </div>

        {/* Breakdown bars */}
        <div className="space-y-2 mb-3">
          {(Object.entries(breakdown) as [keyof typeof breakdown, number][]).map(([key, pts]) => (
            <div key={key} className="flex items-center gap-2">
              <i className={`${BREAKDOWN_ICONS[key]} text-[10px] text-stone-400 flex-shrink-0`} />
              <span className="text-[10px] text-stone-500 flex-shrink-0 w-32">{BREAKDOWN_LABELS[key]}</span>
              <div className="flex-1 h-1 rounded-full bg-stone-100 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${(pts / 25) * 100}%`, background: pts >= 20 ? color : pts >= 10 ? "#f59e0b" : "#e5e7eb" }}
                />
              </div>
              <span className="text-[10px] tabular-nums text-stone-400 flex-shrink-0 w-6 text-right">{pts}/25</span>
            </div>
          ))}
        </div>

        {/* Top improvement */}
        {topImprovement && (
          <div
            className="flex items-start gap-2 rounded-lg px-3 py-2 mt-1"
            style={{ background: `${color}08`, border: `1px solid ${color}18` }}
          >
            <i className="ri-arrow-up-circle-line text-[11px] flex-shrink-0 mt-0.5" style={{ color }} />
            <p className="text-[10px] text-stone-600 leading-relaxed">{topImprovement}</p>
          </div>
        )}

        {/* Ready badge */}
        {grade === "ready" && (
          <div className="flex items-center gap-2 mt-2 bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] rounded-lg px-3 py-2">
            <i className="ri-shield-check-fill text-[var(--color-success)] text-sm" />
            <p className="text-xs font-bold text-[var(--color-success)]">You&apos;re Build Ready — Wire Safely!</p>
          </div>
        )}

        {/* CTAs */}
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          {grade === "not-started" && onTakeAssessment && (
            <button
              onClick={onTakeAssessment}
              className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap border transition-all"
              style={{ background: `${color}12`, color, borderColor: `${color}25` }}
            >
              <i className="ri-user-star-line" />
              Take Assessment
            </button>
          )}
          {(grade === "learning" || grade === "building-knowledge") && (
            <Link
              to="/electrical-basics"
              className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap border transition-all"
              style={{ background: `${color}12`, color, borderColor: `${color}25` }}
            >
              <i className="ri-book-open-line" />
              Keep Learning
            </Link>
          )}
          {grade === "nearly-ready" && (
            <Link
              to="/regulations"
              className="flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap border transition-all"
              style={{ background: `${color}12`, color, borderColor: `${color}25` }}
            >
              <i className="ri-shield-check-line" />
              Check Regulations
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
