import { useState, useEffect, useRef, useCallback } from "react";

export interface LearnSidebarSection {
  id: string;
  label: string;
  icon: string;
  group?: string;
}

interface Props {
  sections: LearnSidebarSection[];
  /** Optional filter categories — if provided, shows filter tabs above section list */
  filters?: { id: string; label: string; icon: string }[];
  activeFilter?: string;
  onFilterChange?: (id: string) => void;
  /** Page title shown at top of sidebar */
  pageTitle?: string;
  /** Reading progress 0–100 */
  readProgress?: number;
  /** Override the scroll-based active section (e.g. for category-based navigation) */
  activeOverride?: string;
}

export default function LearnSidebar({
  sections,
  filters,
  activeFilter,
  onFilterChange,
  pageTitle,
  readProgress = 0,
  activeOverride,
}: Props) {
  const [activeSection, setActiveSection] = useState<string>(sections[0]?.id ?? "");
  const [mobileOpen, setMobileOpen] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const activeLinkRef = useRef<HTMLButtonElement>(null);

  // Track active section on scroll
  useEffect(() => {
    const handleScroll = () => {
      for (let i = sections.length - 1; i >= 0; i--) {
        const el = document.getElementById(sections[i].id);
        if (el && el.getBoundingClientRect().top <= 120) {
          setActiveSection(sections[i].id);
          return;
        }
      }
      if (sections.length > 0) setActiveSection(sections[0].id);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [sections]);

  // Scroll active link into view in sidebar
  useEffect(() => {
    if (activeLinkRef.current && sidebarRef.current) {
      const sidebar = sidebarRef.current;
      const link = activeLinkRef.current;
      const sidebarRect = sidebar.getBoundingClientRect();
      const linkRect = link.getBoundingClientRect();
      if (linkRect.top < sidebarRect.top + 40 || linkRect.bottom > sidebarRect.bottom - 40) {
        link.scrollIntoView({ block: "nearest", behavior: "smooth" });
      }
    }
  }, [activeSection]);

  const scrollTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - 100;
      window.scrollTo({ top, behavior: "smooth" });
    }
    setMobileOpen(false);
  }, []);

  // Group sections if they have group labels
  const grouped = sections.reduce<{ group: string; items: LearnSidebarSection[] }[]>((acc, s) => {
    const g = s.group ?? "";
    const existing = acc.find((a) => a.group === g);
    if (existing) { existing.items.push(s); }
    else { acc.push({ group: g, items: [s] }); }
    return acc;
  }, []);

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Progress bar */}
      <div className="px-4 pt-4 pb-3 border-b border-stone-200">
        {pageTitle && (
          <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 mb-2">{pageTitle}</p>
        )}
        <div className="flex items-center gap-2">
          <div className="flex-1 h-1 bg-stone-200 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${readProgress}%`, background: "var(--color-learn)" }}
            />
          </div>
          <span className="text-[10px] text-stone-400 font-mono flex-shrink-0">{readProgress}%</span>
        </div>
      </div>

      {/* Filter tabs */}
      {filters && filters.length > 0 && (
        <div className="px-3 py-3 border-b border-stone-200 flex flex-col gap-1">
          {filters.map((f) => (
            <button
              key={f.id}
              onClick={() => onFilterChange?.(f.id)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer text-left whitespace-nowrap"
              style={activeFilter === f.id
                ? { background: "var(--color-learn-10)", color: "var(--color-learn)", border: "1px solid var(--color-learn-20)" }
                : { color: "#6b7280", background: "transparent", border: "1px solid transparent" }
              }
            >
              <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                <i className={`${f.icon} text-[11px]`} />
              </div>
              {f.label}
            </button>
          ))}
        </div>
      )}

      {/* Section list */}
      <div ref={sidebarRef} className="flex-1 overflow-y-auto py-2 px-2">
        {grouped.map(({ group, items }) => (
          <div key={group} className="mb-1">
            {group && (
              <p className="text-[9px] font-bold uppercase tracking-widest text-stone-400 px-3 pt-3 pb-1">{group}</p>
            )}
            {items.map((s) => {
              const isActive = (activeOverride ?? activeSection) === s.id;
              return (
                <button
                  key={s.id}
                  ref={isActive ? activeLinkRef : undefined}
                  onClick={() => scrollTo(s.id)}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-all cursor-pointer group"
                  style={isActive
                    ? { background: "var(--color-learn-10)", color: "var(--color-learn)" }
                    : { color: "#6b7280" }
                  }
                >
                  <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                    <i className={`${s.icon} text-[11px]`} />
                  </div>
                  <span className="text-xs font-medium leading-tight truncate">{s.label}</span>
                  {isActive && (
                    <div className="w-1 h-1 rounded-full flex-shrink-0 ml-auto" style={{ background: "var(--color-learn)" }} />
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sticky sidebar */}
      <aside className="hidden lg:flex flex-col w-56 flex-shrink-0">
        <div className="sticky top-[76px] h-[calc(100vh-80px)] bg-white border border-stone-200 rounded-xl overflow-hidden flex flex-col">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile floating button */}
      <div className="lg:hidden fixed bottom-6 left-4 z-40">
        <button
          onClick={() => setMobileOpen(true)}
          className="flex items-center gap-2 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-lg cursor-pointer whitespace-nowrap"
          style={{ background: "var(--color-learn)" }}
        >
          <i className="ri-list-check-2 text-sm" />
          Contents
          <span className="bg-white/20 rounded-full px-1.5 py-0.5 text-[10px]">{readProgress}%</span>
        </button>
      </div>

      {/* Mobile bottom sheet */}
      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative bg-white rounded-t-2xl max-h-[70vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-stone-200">
              <p className="text-sm font-bold text-stone-800">On This Page</p>
              <button onClick={() => setMobileOpen(false)} className="w-7 h-7 flex items-center justify-center rounded-lg bg-stone-100 cursor-pointer">
                <i className="ri-close-line text-stone-500 text-sm" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 p-3">
              {sections.map((s) => {
                const isActive = (activeOverride ?? activeSection) === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => scrollTo(s.id)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer mb-1"
                    style={isActive
                      ? { background: "var(--color-learn-10)", color: "var(--color-learn)" }
                      : { color: "#6b7280" }
                    }
                  >
                    <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                      <i className={`${s.icon} text-xs`} />
                    </div>
                    <span className="text-sm font-medium">{s.label}</span>
                    {isActive && <i className="ri-arrow-right-line text-xs ml-auto" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
