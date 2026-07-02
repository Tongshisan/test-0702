import { Link } from "react-router-dom";
import type { RigContext as BuildContext } from "@/hooks/useRigContext";
import type { SkillProfile } from "@/hooks/useSkillProfile";
import ProgressRing from "./ProgressRing";

const SKILL_COLORS: Record<string, string> = {
  beginner: "#22c55e",
  intermediate: "#f97316",
  advanced: "#7c3aed",
  expert: "#0284c7",
};

const STAGE_LABELS: Record<string, string> = {
  planning: "Planning a build",
  building: "Actively building",
  living: "Living with it",
  troubleshooting: "Troubleshooting",
};

interface Props {
  context: BuildContext;
  visitedCount: number;
  totalModules: number;
  onStartBuild: () => void;
  skillProfile?: SkillProfile;
}

export default function RigContextHero({ context, visitedCount, totalModules, onStartBuild, skillProfile }: Props) {
  const progress = totalModules > 0 ? Math.round((visitedCount / totalModules) * 100) : 0;

  const skillColor = skillProfile ? SKILL_COLORS[skillProfile.skillLevel] ?? "var(--color-learn)" : "var(--color-learn)";
  const stageLabel = skillProfile ? STAGE_LABELS[skillProfile.lifeStage] ?? "" : "";

  // Guest state — no build, show sample
  if (!context.hasSetup) {
    return (
      <div className="relative overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <div className="absolute inset-0 opacity-[0.03]" style={{ backgroundImage: "radial-gradient(circle at 2px 2px, #1c2b1e 1px, transparent 0)", backgroundSize: "24px 24px" }} />
        <div className="relative px-6 py-8 md:px-10 md:py-10 flex flex-col md:flex-row items-center gap-6 md:gap-10">
          <div className="flex-shrink-0">
            <ProgressRing progress={progress} size={100} strokeWidth={7} color="var(--color-learn)" label={`${visitedCount} of ${totalModules}`} sublabel="modules started" />
          </div>
          <div className="flex-1 text-center md:text-left">
            <h1 className="text-xl md:text-2xl font-black text-stone-800 mb-2">Your Off-Grid Education</h1>
            <p className="text-sm text-stone-500 leading-relaxed max-w-lg">
              Adaptive learning that adjusts to your skill level and where you are in your build journey. Start with Electrical 101 — no engineering degree required.
            </p>
            {skillProfile?.assessmentCompleted && (
              <div className="flex items-center gap-2 mt-3 justify-center md:justify-start flex-wrap">
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${skillColor}12`, color: skillColor, border: `1px solid ${skillColor}20` }}>
                  {skillProfile.skillLevel.charAt(0).toUpperCase() + skillProfile.skillLevel.slice(1)}
                </span>
                {stageLabel && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200">
                    {stageLabel}
                  </span>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3 mt-4 justify-center md:justify-start">
              <Link
                to="/electrical-basics"
                className="flex items-center gap-1.5 text-white text-xs font-bold px-5 py-2.5 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-learn)" }}
              >
                <i className="ri-seedling-line" />
                Start Electrical 101
              </Link>
              <button
                onClick={onStartBuild}
                className="flex items-center gap-1.5 text-xs font-bold px-5 py-2.5 rounded-full transition-all cursor-pointer whitespace-nowrap border border-stone-200 text-stone-600 hover:border-stone-300"
              >
                <i className="ri-stack-line" />
                Create a Build First
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Has build — show personalized hero
  const setupLabel = context.setupType
    ? context.setupType.charAt(0).toUpperCase() + context.setupType.slice(1)
    : "Build";

  return (
    <div className="relative overflow-hidden rounded-2xl border border-stone-200 bg-white">
      <div className="absolute top-0 right-0 w-64 h-64 opacity-[0.04]" style={{ background: "radial-gradient(circle, var(--color-learn) 0%, transparent 70%)", transform: "translate(30%, -30%)" }} />
      <div className="relative px-6 py-6 md:px-8 md:py-8">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-4 md:gap-6">
          <div className="flex-shrink-0">
            <ProgressRing progress={progress} size={90} strokeWidth={6} color="var(--color-learn)" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h1 className="text-lg md:text-xl font-black text-stone-800">Your {setupLabel} Learning Path</h1>
              {skillProfile?.assessmentCompleted && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${skillColor}12`, color: skillColor, border: `1px solid ${skillColor}20` }}>
                  {skillProfile.skillLevel.charAt(0).toUpperCase() + skillProfile.skillLevel.slice(1)}
                </span>
              )}
              {skillProfile?.assessmentCompleted && stageLabel && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200">
                  {stageLabel}
                </span>
              )}
              {context.systemVoltage && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200">
                  {context.systemVoltage}V
                </span>
              )}
              {context.batteryChemistry && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                  {context.batteryChemistry}
                </span>
              )}
            </div>
            <p className="text-xs text-stone-500 leading-relaxed">
              {context.setupName
                ? `Learning content personalized for "${context.setupName}" — ${visitedCount} of ${totalModules} modules explored.`
                : `Learning content filtered for your ${context.systemVoltage}V ${context.batteryChemistry ?? ""} ${setupLabel.toLowerCase()}.`}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              {context.components.slice(0, 3).map((c) => (
                <span key={c.id} className="flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full bg-stone-50 text-stone-500 border border-stone-200">
                  <i className="ri-cpu-line text-[9px]" />
                  {c.brand} {c.model}
                </span>
              ))}
              {context.components.length > 3 && (
                <span className="text-[10px] text-stone-400">+{context.components.length - 3} more</span>
              )}
            </div>
          </div>
          <div className="flex-shrink-0 flex flex-col gap-2">
            <Link
              to="/electrical-basics"
              className="flex items-center gap-1.5 text-white text-xs font-bold px-4 py-2 rounded-full transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-book-open-line" />
              Continue Learning
            </Link>
            <Link
              to="/rigs"
              className="flex items-center gap-1.5 text-xs font-semibold px-4 py-2 rounded-full transition-all cursor-pointer whitespace-nowrap border border-stone-200 text-stone-500 hover:border-stone-300"
            >
              <i className="ri-dashboard-3-line" />
              View Build
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}