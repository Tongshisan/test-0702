/**
 * LifeStageRouter — shows a contextual banner based on user's life stage.
 * Planning → what to buy, Building → how to wire, Living → optimise, Troubleshooting → fix it.
 */
import { Link } from "react-router-dom";
import type { LifeStage, SkillLevel } from "@/hooks/useSkillProfile";

interface Props {
  lifeStage: LifeStage;
  skillLevel: SkillLevel;
  onChangeStage: (stage: LifeStage) => void;
}

const STAGE_CONFIG: Record<LifeStage, {
  label: string;
  icon: string;
  color: string;
  bg: string;
  border: string;
  headline: string;
  sub: string;
  actions: { label: string; to: string; icon: string; primary?: boolean }[];
}> = {
  planning: {
    label: "Planning",
    icon: "ri-search-line",
    color: "#059669",
    bg: "rgba(5,150,105,0.06)",
    border: "rgba(5,150,105,0.18)",
    headline: "You're planning your build",
    sub: "Content is focused on what to buy, how to size it, and what to look for before you spend a cent.",
    actions: [
      { label: "Load Planner", to: "/rigs", icon: "ri-calculator-line", primary: true },
      { label: "Component Wizard", to: "/components", icon: "ri-cpu-line" },
      { label: "Buyers Guide", to: "/buyers-guide", icon: "ri-shopping-bag-3-line" },
    ],
  },
  building: {
    label: "Building",
    icon: "ri-hammer-line",
    color: "#d97706",
    bg: "rgba(217,119,6,0.06)",
    border: "rgba(217,119,6,0.18)",
    headline: "You're actively building",
    sub: "Content is focused on wiring, installation steps, configuration, and common mistakes to avoid.",
    actions: [
      { label: "How-To Guides", to: "/guides", icon: "ri-hammer-line", primary: true },
      { label: "Cable Checker", to: "/cable-checker", icon: "ri-git-branch-line" },
      { label: "Wiring Diagrams", to: "/solar-wiring", icon: "ri-share-line" },
    ],
  },
  living: {
    label: "Living with it",
    icon: "ri-sun-line",
    color: "#7c3aed",
    bg: "rgba(124,58,237,0.06)",
    border: "rgba(124,58,237,0.18)",
    headline: "Your system is running",
    sub: "Content is focused on monitoring, optimisation, normal operation, and getting the most from your system.",
    actions: [
      { label: "My Rigs", to: "/rigs", icon: "ri-cpu-line", primary: true },
      { label: "Trip Planner", to: "/trip-planner", icon: "ri-map-2-line" },
      { label: "Monitoring", to: "/monitoring-selector", icon: "ri-pulse-line" },
    ],
  },
  troubleshooting: {
    label: "Troubleshooting",
    icon: "ri-error-warning-line",
    color: "#dc2626",
    bg: "rgba(220,38,38,0.06)",
    border: "rgba(220,38,38,0.18)",
    headline: "Something needs fixing",
    sub: "Content is focused on diagnostic flows, common failure modes, and step-by-step fixes.",
    actions: [
      { label: "Troubleshooting", to: "/troubleshooting", icon: "ri-stethoscope-line", primary: true },
      { label: "Community Q&A", to: "/community", icon: "ri-question-answer-line" },
      { label: "Ask My System", to: "/rigs", icon: "ri-robot-line" },
    ],
  },
};

const ALL_STAGES: LifeStage[] = ["planning", "building", "living", "troubleshooting"];

export default function LifeStageRouter({ lifeStage, skillLevel: _skillLevel, onChangeStage }: Props) {
  const cfg = STAGE_CONFIG[lifeStage];

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{ background: cfg.bg, borderColor: cfg.border }}
    >
      <div className="px-4 py-3">
        {/* Stage selector tabs */}
        <div className="flex items-center gap-1 mb-3 flex-wrap">
          <span className="text-[10px] font-black uppercase tracking-wider text-stone-400 mr-2">I am</span>
          {ALL_STAGES.map((stage) => {
            const s = STAGE_CONFIG[stage];
            const isActive = stage === lifeStage;
            return (
              <button
                key={stage}
                onClick={() => onChangeStage(stage)}
                className="flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all cursor-pointer whitespace-nowrap"
                style={isActive
                  ? { background: cfg.color, borderColor: cfg.color, color: "white" }
                  : { background: "white", borderColor: "#e5e7eb", color: "#78716c" }
                }
              >
                <i className={`${s.icon} text-[10px]`} />
                {s.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="flex items-start gap-3">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
            style={{ background: `${cfg.color}15`, border: `1px solid ${cfg.color}25` }}
          >
            <i className={`${cfg.icon} text-sm`} style={{ color: cfg.color }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-stone-800 mb-0.5">{cfg.headline}</p>
            <p className="text-xs text-stone-500 leading-relaxed mb-3">{cfg.sub}</p>
            <div className="flex flex-wrap gap-2">
              {cfg.actions.map((action) => (
                <Link
                  key={action.to}
                  to={action.to}
                  className="flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap"
                  style={action.primary
                    ? { background: cfg.color, borderColor: cfg.color, color: "white" }
                    : { background: "white", borderColor: "#e5e7eb", color: "#57534e" }
                  }
                >
                  <i className={`${action.icon} text-[10px]`} />
                  {action.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
