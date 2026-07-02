import { Link } from "react-router-dom";
import { LEARN_MODULES } from "@/mocks/learnDashboard";

interface Props {
  visitedPages: Set<string>;
}

// Recommended learning sequence
const PATH_ORDER = [
  "electrical-basics",
  "guides",
  "electrical-deep-dive",
  "troubleshooting",
  "faq",
  "buyers-guide",
  "regulations",
  "glossary",
  "resource-hub",
];

export default function LearningPathStrip({ visitedPages }: Props) {
  const pathModules = PATH_ORDER.map((id) => LEARN_MODULES.find((m) => m.id === id)).filter(Boolean);

  if (pathModules.length === 0) return null;

  const completedCount = pathModules.filter((m) => visitedPages.has(m!.to)).length;

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-stone-800">Recommended Path</h2>
        <span className="text-[10px] text-stone-400">{completedCount} of {pathModules.length} completed</span>
      </div>
      <div className="flex items-center gap-1 overflow-x-auto pb-2" style={{ scrollbarWidth: "none" }}>
        {pathModules.map((mod, i) => {
          const isVisited = visitedPages.has(mod!.to);
          const isNext = !isVisited && (i === 0 || visitedPages.has(pathModules[i - 1]!.to));
          return (
            <div key={mod!.id} className="flex items-center gap-1 flex-shrink-0">
              <Link
                to={mod!.to}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
                  isVisited
                    ? "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]/50 border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]"
                    : isNext
                      ? "bg-white border-stone-300 text-stone-700 hover:border-stone-400"
                      : "bg-stone-50/50 border-stone-100 text-stone-400"
                }`}
              >
                <span
                  className={`w-5 h-5 flex items-center justify-center rounded-full text-[9px] font-bold flex-shrink-0 ${
                    isVisited
                      ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]"
                      : isNext
                        ? "bg-stone-100 text-stone-600"
                        : "bg-stone-100 text-stone-400"
                  }`}
                >
                  {isVisited ? <i className="ri-check-line" /> : i + 1}
                </span>
                <span className="text-xs font-medium">{mod!.label}</span>
                {isNext && (
                  <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200">
                    Next
                  </span>
                )}
              </Link>
              {i < pathModules.length - 1 && (
                <i className={`ri-arrow-right-line text-xs flex-shrink-0 ${isVisited ? "text-[var(--color-success)]" : "text-stone-200"}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}