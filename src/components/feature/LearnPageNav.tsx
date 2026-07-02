import { useEffect, useRef, useState } from "react";

// ─────────────────────────────────────────────────────────────────────────────
// LearnPageNav — sticky "What's on this page" strip
// Two modes:
//   "filter"  — horizontal pill buttons that call onFilter (Guides, FAQ, etc.)
//   "anchor"  — horizontal pill buttons that scroll to section IDs
// ─────────────────────────────────────────────────────────────────────────────

export interface LearnNavItem {
  id: string;
  label: string;
  icon?: string;
  count?: number;
}

interface LearnPageNavProps {
  items: LearnNavItem[];
  mode: "filter" | "anchor";
  /** filter mode: currently active filter id */
  activeId?: string;
  /** filter mode: called when a pill is clicked */
  onFilter?: (id: string) => void;
  /** @deprecated — now uses var(--color-learn) automatically */
  accentColor?: string;
}

export default function LearnPageNav({
  items,
  mode,
  activeId: activeIdProp,
  onFilter,
}: LearnPageNavProps) {
  // Always use the palette's learn colour — ignores the deprecated accentColor prop
  const accentColor = "var(--color-learn)";
  const [stuck, setStuck] = useState(false);
  const [activeAnchor, setActiveAnchor] = useState<string>(items[0]?.id ?? "");
  const sentinelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll the active pill into view whenever the active item changes
  useEffect(() => {
    if (!scrollRef.current) return;
    const container = scrollRef.current;
    const currentActiveId = mode === "filter" ? activeIdProp : activeAnchor;
    const activePill = container.querySelector(`[data-nav-id="${currentActiveId}"]`) as HTMLElement | null;
    if (activePill) {
      const containerRect = container.getBoundingClientRect();
      const pillRect = activePill.getBoundingClientRect();
      const scrollLeft =
        container.scrollLeft +
        (pillRect.left - containerRect.left) -
        containerRect.width / 2 +
        pillRect.width / 2;
      container.scrollTo({ left: scrollLeft, behavior: "smooth" });
    }
  }, [activeAnchor, activeIdProp, mode]);

  // Detect when the strip becomes sticky
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting),
      { threshold: 0, rootMargin: "-72px 0px 0px 0px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  // Anchor mode: highlight active section on scroll
  useEffect(() => {
    if (mode !== "anchor") return;
    const handleScroll = () => {
      for (let i = items.length - 1; i >= 0; i--) {
        const el = document.getElementById(items[i].id);
        if (el && el.getBoundingClientRect().top <= 130) {
          setActiveAnchor(items[i].id);
          return;
        }
      }
      setActiveAnchor(items[0]?.id ?? "");
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [mode, items]);

  const handleAnchorClick = (id: string) => {
    setActiveAnchor(id);
    const el = document.getElementById(id);
    if (el) {
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 110, behavior: "smooth" });
    }
  };

  const isActive = (id: string) =>
    mode === "filter" ? activeIdProp === id : activeAnchor === id;

  return (
    <>
      {/* Sentinel — sits just above where the strip should stick */}
      <div ref={sentinelRef} className="h-0 w-full" />

      {/* The strip */}
      <div
        className={`sticky top-[72px] z-30 transition-all duration-200 ${
          stuck
            ? "bg-[var(--color-surface)]/95 backdrop-blur-md border-b border-[var(--color-surface-border)] -mx-6 px-6"
            : "bg-transparent"
        }`}
      >
        <div
          ref={scrollRef}
          className="flex items-center gap-2 py-3 overflow-x-auto scrollbar-hide"
          style={{ scrollbarWidth: "none" }}
        >
          {/* "What's on this page" label — only when not stuck */}
          {!stuck && (
            <span className="text-[10px] font-semibold text-[var(--color-ink-faint)] uppercase tracking-wider whitespace-nowrap flex-shrink-0 mr-1">
              On this page:
            </span>
          )}

          {items.map((item) => {
            const active = isActive(item.id);
            return (
              <button
                key={item.id}
                data-nav-id={item.id}
                onClick={() => (mode === "filter" ? onFilter?.(item.id) : handleAnchorClick(item.id))}
                className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap flex-shrink-0 ${
                  active
                    ? ""
                    : "text-[var(--color-ink-faint)] border-[var(--color-surface-border)] bg-[var(--color-surface)] hover:text-[var(--color-ink-muted)] hover:border-[var(--color-surface-border)] hover:bg-[var(--color-surface-muted)]"
                }`}
                style={
                  active
                    ? {
                        backgroundColor: `${accentColor}15`,
                        borderColor: `${accentColor}40`,
                        color: accentColor,
                      }
                    : {}
                }
              >
                {item.icon && (
                  <div className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0">
                    <i className={`${item.icon} text-[11px]`} />
                  </div>
                )}
                <span>{item.label}</span>
                {item.count !== undefined && (
                  <span
                    className="text-[9px] font-bold px-1.5 py-0.5 rounded-full ml-0.5"
                    style={
                      active
                        ? { backgroundColor: `${accentColor}20`, color: accentColor }
                        : { backgroundColor: "color-mix(in srgb, #000 6%, transparent)", color: "color-mix(in srgb, #000 40%, transparent)" }
                    }
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
