/**
 * SkillLevelBadge — compact display of user's skill level + depth toggle.
 * Used in learn pages to show current depth and allow quick switching.
 */
import type { SkillLevel, ContentDepth } from "@/hooks/useSkillProfile";

interface Props {
  skillLevel: SkillLevel;
  currentDepth: ContentDepth;
  onDepthChange: (depth: ContentDepth) => void;
  compact?: boolean;
}

const SKILL_CONFIG: Record<SkillLevel, { label: string; color: string; icon: string }> = {
  beginner: { label: "Beginner", color: "#22c55e", icon: "ri-seedling-line" },
  intermediate: { label: "Intermediate", color: "#f97316", icon: "ri-tools-line" },
  advanced: { label: "Advanced", color: "#7c3aed", icon: "ri-settings-3-line" },
  expert: { label: "Expert", color: "#0284c7", icon: "ri-user-star-line" },
};

const DEPTH_OPTIONS: { value: ContentDepth; label: string }[] = [
  { value: "beginner", label: "Simple" },
  { value: "standard", label: "Standard" },
  { value: "advanced", label: "Advanced" },
  { value: "expert", label: "Expert" },
];

export default function SkillLevelBadge({ skillLevel, currentDepth, onDepthChange, compact = false }: Props) {
  const cfg = SKILL_CONFIG[skillLevel];

  if (compact) {
    return (
      <div className="flex items-center gap-1.5">
        <div
          className="flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full"
          style={{ background: `${cfg.color}12`, color: cfg.color, border: `1px solid ${cfg.color}20` }}
        >
          <i className={`${cfg.icon} text-[9px]`} />
          {cfg.label}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <div
        className="flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full"
        style={{ background: `${cfg.color}10`, color: cfg.color, border: `1px solid ${cfg.color}20` }}
      >
        <i className={`${cfg.icon} text-[9px]`} />
        {cfg.label}
      </div>
      <span className="text-[10px] text-stone-400">Content depth:</span>
      <div className="flex items-center gap-0.5 bg-stone-100 rounded-full p-0.5">
        {DEPTH_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => onDepthChange(opt.value)}
            className="text-[10px] font-semibold px-2.5 py-1 rounded-full transition-all cursor-pointer whitespace-nowrap"
            style={currentDepth === opt.value
              ? { background: "white", color: "#1c2b1e", boxShadow: "0 1px 3px color-mix(in srgb, #000 10%, transparent)" }
              : { color: "#78716c" }
            }
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}
