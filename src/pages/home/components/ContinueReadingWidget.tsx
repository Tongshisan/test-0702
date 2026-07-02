import { Link } from "react-router-dom";
import { useLearnProgress } from "@/hooks/useLearnProgress";
import { useMemo } from "react";
import { safeParseJson } from "@/lib/safeStorage";

// All semantic — no hardcoded hex. Rotates through palette slots.
const LEARN_PAGES_META = [
  { path: "/electrical-basics", label: "Electrical 101", icon: "ri-seedling-line", color: "var(--color-success)", desc: "Fundamentals of DC systems" },
  { path: "/electrical-deep-dive", label: "Deep Dive", icon: "ri-microscope-line", color: "var(--color-primary)", desc: "Advanced technical reference" },
  { path: "/guides", label: "How-To Guides", icon: "ri-hammer-line", color: "var(--color-accent)", desc: "Step-by-step wiring guides" },
  { path: "/troubleshooting", label: "Troubleshooting", icon: "ri-tools-line", color: "var(--color-ink-muted)", desc: "Diagnose system problems" },
  { path: "/faq", label: "FAQ", icon: "ri-question-answer-line", color: "var(--color-cool)", desc: "68+ questions answered" },
  { path: "/glossary", label: "Glossary", icon: "ri-book-open-line", color: "var(--color-secondary)", desc: "150+ terms defined" },
  { path: "/buyers-guide", label: "Buyer's Guide", icon: "ri-price-tag-3-line", color: "var(--color-warning)", desc: "What to buy & avoid" },
  { path: "/regulations", label: "Regulations", icon: "ri-shield-check-line", color: "var(--color-deep)", desc: "AU/NZ/US compliance" },
  { path: "/resource-hub", label: "Resource Hub", icon: "ri-links-line", color: "var(--color-warm)", desc: "Videos, tools & links" },
];

function useTotalSectionsRead() {
  return useMemo(() => {
    try {
      let total = 0;
      const prefix = "learn_section_read_v1_";
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix)) {
          const raw = localStorage.getItem(key);
          if (raw) {
            const sections = safeParseJson(raw, [] as string[]);
            total += sections.length;
          }
        }
      }
      return total;
    } catch {
      return 0;
    }
  }, []);
}

export default function ContinueReadingWidget() {
  const { visited, visitedCount, totalCount } = useLearnProgress();
  const totalSectionsRead = useTotalSectionsRead();

  if (visitedCount === 0) return null;

  const unvisited = LEARN_PAGES_META.filter((p) => !visited.has(p.path));
  const visitedPages = LEARN_PAGES_META.filter((p) => visited.has(p.path));
  const nextPage = unvisited[0] ?? null;
  const progressPct = Math.round((visitedCount / totalCount) * 100);

  const AMBER = "var(--color-accent)";
  const TEXT = "var(--color-ink)";
  const TEXT_MUTED = "var(--color-ink-muted)";
  const TEXT_FAINT = "var(--color-ink-faint)";
  const BG_ALT = "var(--color-surface-subtle)";
  const BORDER = "var(--color-surface-border)";
  const WHITE = "var(--color-surface)";

  return (
    <section className="py-10 px-6" style={{ background: BG_ALT }}>
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row items-start md:items-center gap-6 mb-6">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-accent) 12%, transparent)" }}>
                <i className="ri-book-read-line text-xs" style={{ color: AMBER }} />
              </div>
              <p className="text-xs font-black uppercase tracking-widest" style={{ color: TEXT_FAINT }}>Your Learning Progress</p>
            </div>
            <h2 className="text-xl font-black" style={{ color: TEXT }}>
              {visitedCount === totalCount
                ? "You've completed the full learn section!"
                : "Continue where you left off"}
            </h2>
            <p className="text-sm mt-1" style={{ color: TEXT_MUTED }}>
              {visitedCount === totalCount
                ? "All 9 learn modules visited. Revisit any time to refresh your knowledge."
                : `${visitedCount} of ${totalCount} modules visited — ${unvisited.length} remaining`}
            </p>
            {totalSectionsRead > 0 && (
              <div className="flex items-center gap-2 mt-2">
                <div className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 15%, transparent)" }}>
                  <i className="ri-check-line text-[var(--color-success)] text-[9px]" />
                </div>
                <p className="text-xs" style={{ color: TEXT_MUTED }}>
                  <span className="font-semibold" style={{ color: "var(--color-success)" }}>{totalSectionsRead}</span> section{totalSectionsRead !== 1 ? "s" : ""} read across the curriculum
                </p>
              </div>
            )}
          </div>

          <div className="flex-shrink-0 w-full md:w-48">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold" style={{ color: TEXT_MUTED }}>{progressPct}% complete</span>
              <span className="text-xs" style={{ color: TEXT_FAINT }}>{visitedCount}/{totalCount}</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: BORDER }}>
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{ width: `${progressPct}%`, background: "linear-gradient(90deg, var(--color-success), var(--color-accent))" }}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {nextPage && (
            <Link
              to={nextPage.path}
              className="flex items-center gap-4 p-4 rounded-xl border-2 transition-all cursor-pointer group"
              style={{ background: WHITE, borderColor: `color-mix(in srgb, ${nextPage.color} 40%, transparent)` }}
            >
              <div className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${nextPage.color} 12%, transparent)` }}>
                <i className={`${nextPage.icon} text-lg`} style={{ color: nextPage.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: nextPage.color }}>Up Next</span>
                </div>
                <p className="text-sm font-bold" style={{ color: TEXT }}>{nextPage.label}</p>
                <p className="text-xs" style={{ color: TEXT_MUTED }}>{nextPage.desc}</p>
              </div>
              <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 transition-all group-hover:translate-x-0.5" style={{ background: `color-mix(in srgb, ${nextPage.color} 15%, transparent)` }}>
                <i className="ri-arrow-right-line text-sm" style={{ color: nextPage.color }} />
              </div>
            </Link>
          )}

          {visitedPages.slice(-2).reverse().map((page) => (
            <Link
              key={page.path}
              to={page.path}
              className="flex items-center gap-4 p-4 rounded-xl border transition-all cursor-pointer group"
              style={{ background: WHITE, borderColor: BORDER }}
            >
              <div className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0 relative" style={{ background: `color-mix(in srgb, ${page.color} 10%, transparent)` }}>
                <i className={`${page.icon} text-lg`} style={{ color: page.color }} />
                <div className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center rounded-full border-2" style={{ background: "var(--color-success)", borderColor: WHITE }}>
                  <i className="ri-check-line text-white text-[8px]" />
                </div>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: TEXT_FAINT }}>Visited</span>
                </div>
                <p className="text-sm font-bold" style={{ color: TEXT }}>{page.label}</p>
                <p className="text-xs" style={{ color: TEXT_MUTED }}>{page.desc}</p>
              </div>
              <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 opacity-0 group-hover:opacity-100 transition-all" style={{ background: BG_ALT }}>
                <i className="ri-arrow-right-line text-sm" style={{ color: TEXT_MUTED }} />
              </div>
            </Link>
          ))}

          {visitedPages.length < 2 && (
            <Link
              to="/electrical-basics"
              className="flex items-center gap-4 p-4 rounded-xl border border-dashed transition-all cursor-pointer group"
              style={{ background: "color-mix(in srgb, var(--color-accent) 3%, transparent)", borderColor: "color-mix(in srgb, var(--color-accent) 25%, transparent)" }}
            >
              <div className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-accent) 8%, transparent)" }}>
                <i className="ri-graduation-cap-line text-lg" style={{ color: AMBER }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold" style={{ color: TEXT }}>Start from the beginning</p>
                <p className="text-xs" style={{ color: TEXT_MUTED }}>Electrical 101 — the best starting point</p>
              </div>
              <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0 transition-all group-hover:translate-x-0.5" style={{ background: "color-mix(in srgb, var(--color-accent) 10%, transparent)" }}>
                <i className="ri-arrow-right-line text-sm" style={{ color: AMBER }} />
              </div>
            </Link>
          )}
        </div>

        <div className="mt-5 flex flex-wrap gap-2 overflow-hidden">
          {LEARN_PAGES_META.map((page) => {
            const isVisited = visited.has(page.path);
            return (
              <Link
                key={page.path}
                to={page.path}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                style={isVisited
                  ? { background: `color-mix(in srgb, ${page.color} 10%, transparent)`, borderColor: `color-mix(in srgb, ${page.color} 30%, transparent)`, color: page.color }
                  : { background: WHITE, borderColor: BORDER, color: TEXT_MUTED }
                }
              >
                <i className={`${page.icon} text-[11px]`} />
                {page.label}
                {isVisited && <i className="ri-check-line text-[10px]" />}
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}