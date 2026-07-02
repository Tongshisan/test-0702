import type { Guide } from "@/pages/guides/guidesData";

function DifficultyBadge({ level }: { level: Guide["difficulty"] }) {
  const map = {
    Beginner: "text-[var(--color-success)] bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]",
    Intermediate: "text-[var(--color-warning)] bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",
    Advanced: "text-[var(--color-danger)] bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",
  };
  return <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${map[level]}`}>{level}</span>;
}

interface Props {
  guide: Guide;
  onOpen: () => void;
  completed: boolean;
}

export default function GuideCard({ guide, onOpen, completed }: Props) {
  const allItems = [...guide.tools, ...guide.materials];
  const dangerCount = guide.mistakes.filter(m => m.severity === "danger").length;
  const toolCount = guide.tools.length + guide.materials.length;

  return (
    <div
      className="bg-white border rounded-xl p-5 cursor-pointer transition-all group flex flex-col gap-4 relative"
      style={{ borderColor: completed ? "rgba(34,197,94,0.3)" : "#e0dbd0" }}
      onClick={onOpen}
    >
      {completed && (
        <div className="absolute top-3 right-3 w-5 h-5 flex items-center justify-center rounded-full border" style={{ background: "rgba(34,197,94,0.1)", borderColor: "rgba(34,197,94,0.25)" }}>
          <i className="ri-check-line text-[var(--color-success)] text-[10px]" />
        </div>
      )}

      <div className="flex items-start gap-4">
        <div className={`w-10 h-10 flex items-center justify-center ${guide.bg} rounded-xl border ${guide.border} flex-shrink-0`}>
          <i className={`${guide.icon} ${guide.color} text-lg`} />
        </div>
        <div className="flex-1 min-w-0 pr-4">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="text-sm font-bold leading-snug group-hover:text-[#f97316] transition-colors" style={{ color: "#1c2b1e" }}>{guide.title}</h3>
            {!completed && <i className="ri-arrow-right-line text-stone-300 group-hover:text-[#f97316] transition-colors flex-shrink-0 mt-0.5" />}
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "#7a8a7c" }}>{guide.subtitle}</p>
        </div>
      </div>

      {allItems.length > 0 && (
        <p className="text-[11px] leading-snug pl-1 overflow-hidden whitespace-nowrap text-ellipsis" style={{ color: "#a0a89e" }}>
          {allItems.join(", ")}
        </p>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <DifficultyBadge level={guide.difficulty} />
        <span className="text-[10px] flex items-center gap-1" style={{ color: "#a0a89e" }}><i className="ri-time-line text-[10px]" />{guide.time}</span>
        {toolCount > 0 && (
          <span className="text-[10px] flex items-center gap-1" style={{ color: "#a0a89e" }}>
            <i className="ri-hammer-line text-[10px]" />{toolCount} tools
          </span>
        )}
        <span className="text-[10px] flex items-center gap-1" style={{ color: "#a0a89e" }}><i className="ri-list-check-2 text-[10px]" />{guide.steps.length} steps</span>
        {dangerCount > 0 && (
          <span className="text-[10px] text-[var(--color-danger)] flex items-center gap-1">
            <i className="ri-fire-line text-[10px]" />{dangerCount} safety risk{dangerCount > 1 ? "s" : ""}
          </span>
        )}
        {guide.safetyNote && !dangerCount && (
          <span className="text-[10px] text-[var(--color-danger)] flex items-center gap-1"><i className="ri-error-warning-line text-[10px]" />Safety note</span>
        )}
        {completed && (
          <span className="text-[10px] text-[var(--color-success)] flex items-center gap-1 ml-auto"><i className="ri-check-double-line text-[10px]" />Done</span>
        )}
      </div>
    </div>
  );
}
