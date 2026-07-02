import { useMemo } from "react";
import { Link } from "react-router-dom";
import type { RigContext as BuildContext } from "@/hooks/useRigContext";
import type { SkillProfile } from "@/hooks/useSkillProfile";
import { LEARN_MODULES } from "@/mocks/learnDashboard";
import { BookmarkButton } from "./BookmarksShelf";
import OfflineBadge from "./OfflineBadge";
import { safeParseJson } from "@/lib/safeStorage";

interface Props {
  context: BuildContext;
  visitedPages: Set<string>;
  skillProfile?: SkillProfile;
}

// Recommended learning sequence for path numbers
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

// Get real section-level progress from localStorage
function getRealProgress(page: string): number {
  try {
    const key = `learn_section_read_v1_${page.replace(/\//g, "_")}`;
    const raw = localStorage.getItem(key);
    if (!raw) return 0;
    const read = safeParseJson(raw, [] as string[]);
    // Estimate: each learn page has ~8-20 sections. Use a reasonable denominator.
    const sectionCounts: Record<string, number> = {
      "/electrical-basics": 17,
      "/electrical-deep-dive": 24,
      "/guides": 12,
      "/troubleshooting": 15,
      "/faq": 72,
      "/buyers-guide": 8,
      "/regulations": 10,
      "/glossary": 150,
    };
    const total = sectionCounts[page] ?? 10;
    return Math.min(Math.round((read.length / total) * 100), 100);
  } catch {
    return 0;
  }
}

export default function ModuleGrid({ context, visitedPages, skillProfile }: Props) {
  const filteredModules = useMemo(() => {
    const isExpert = skillProfile?.skillLevel === "expert" || skillProfile?.skillLevel === "advanced";
    const weakTopics = skillProfile?.weakTopics ?? [];
    return LEARN_MODULES.map((mod) => {
      let isRelevant = true;
      let relevanceReason = "";

      if (context.systemVoltage) {
        if (mod.id === "voltage-upgrade" && context.systemVoltage !== "12V") {
          isRelevant = false;
          relevanceReason = "Only for 12V builds";
        }
      }

      if (context.batteryChemistry) {
        if (mod.id === "lithium-upgrade" && context.batteryChemistry === "LiFePO4") {
          isRelevant = false;
          relevanceReason = "You already have lithium";
        }
      }

      const isVisited = visitedPages.has(mod.to);
      const progress = getRealProgress(mod.to);
      const pathIndex = PATH_ORDER.indexOf(mod.id);
      const isWeakTopic = weakTopics.some((t) => mod.id.includes(t.replace(/-/g, "-")) || t.includes(mod.id));
      // Expert users: show deep-dive first, basics second
      const expertPriority = isExpert && mod.id === "electrical-deep-dive" ? -1 : 0;

      return { ...mod, isRelevant, relevanceReason, isVisited, progress, pathIndex, isWeakTopic, expertPriority };
    });
  }, [context.systemVoltage, context.batteryChemistry, visitedPages]);

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-bold text-stone-800">All Learning Modules</h2>
        <span className="text-[10px] text-stone-400">
          {filteredModules.filter((m) => m.isRelevant).length} relevant to your build
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredModules.map((mod) => (
          <Link
            key={mod.id}
            to={mod.to}
            className={`group rounded-xl border p-4 flex flex-col gap-3 transition-all cursor-pointer ${
              mod.isRelevant
                ? "bg-white border-stone-200 hover:border-stone-300"
                : "bg-stone-50/50 border-stone-100 opacity-60"
            }`}
          >
            <div className="flex items-start gap-3">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 relative"
                style={{ background: mod.isVisited ? "var(--color-learn-10)" : "color-mix(in srgb, #0000.03)" }}
              >
                <i
                  className={`${mod.icon} text-base`}
                  style={{ color: mod.isVisited ? "var(--color-learn)" : "#a0b0a4" }}
                />
                {mod.pathIndex >= 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center rounded-full bg-stone-100 text-stone-500 text-[8px] font-bold border border-stone-200">
                    {mod.pathIndex + 1}
                  </span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-xs font-bold text-stone-800">{mod.label}</p>
                  {mod.isVisited && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]">
                      {mod.progress > 0 ? `${mod.progress}%` : "Started"}
                    </span>
                  )}
                  {mod.isWeakTopic && !mod.isVisited && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                      Flagged for you
                    </span>
                  )}
                  {!mod.isRelevant && (
                    <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-400 border border-stone-200">
                      Not relevant
                    </span>
                  )}
                </div>
                <p className="text-[10px] text-stone-400 mt-0.5">{mod.sub}</p>
              </div>
              <BookmarkButton
                item={{ id: mod.id, to: mod.to, label: mod.label, sub: mod.sub, icon: mod.icon }}
              />
            </div>

            <p className="text-xs text-stone-500 leading-relaxed line-clamp-2">{mod.description}</p>

            <div className="flex items-center gap-2 mt-auto pt-2" style={{ borderTop: "1px solid color-mix(in srgb, #0000.04)" }}>
              <div className="flex-1">
                <div className="h-1 rounded-full overflow-hidden bg-stone-100">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${mod.progress}%`,
                      background: mod.isVisited ? "var(--color-learn)" : "#e0dbd0",
                    }}
                  />
                </div>
              </div>
              <span className="text-[9px] text-stone-400 font-mono">{mod.progress}%</span>
              <span className="text-[9px] text-stone-300">·</span>
              <span className="text-[9px] text-stone-400">{mod.sectionCount} sections</span>
              <span className="text-[9px] text-stone-300">·</span>
              <span className="text-[9px] text-stone-400">{mod.readTime}</span>
              <OfflineBadge page={mod.to} />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}