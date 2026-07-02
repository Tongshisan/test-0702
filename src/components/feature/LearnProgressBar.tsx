import { useRef, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { useLearnProgress } from "@/hooks/useLearnProgress";

// All learn pages in logical reading order
const STEPS = [
  { step: 1,  label: "Electrical 101",   short: "101",        to: "/electrical-basics",    icon: "ri-seedling-line" },
  { step: 2,  label: "Deep Dive",        short: "Deep Dive",  to: "/electrical-deep-dive", icon: "ri-microscope-line" },
  { step: 3,  label: "How-To Guides",    short: "Guides",     to: "/guides",               icon: "ri-hammer-line" },
  { step: 4,  label: "Troubleshooting",  short: "Troubleshoot", to: "/troubleshooting",    icon: "ri-tools-line" },
  { step: 5,  label: "FAQ",              short: "FAQ",        to: "/faq",                  icon: "ri-question-answer-line" },
  { step: 6,  label: "Glossary",         short: "Glossary",   to: "/glossary",             icon: "ri-file-list-3-line" },
  { step: 7,  label: "Buyer's Guide",    short: "Buyers",     to: "/buyers-guide",         icon: "ri-price-tag-3-line" },
  { step: 8,  label: "Regulations",      short: "Regs",       to: "/regulations",          icon: "ri-shield-check-line" },
  { step: 9,  label: "Learn Hub",        short: "Learn Hub",  to: "/learn-hub",            icon: "ri-links-line" },
];

interface Props {
  inline?: boolean;
}

export default function LearnProgressBar({ inline = false }: Props) {
  const { pathname } = useLocation();
  const { visited } = useLearnProgress();
  const currentIndex = STEPS.findIndex((s) => s.to === pathname);
  const currentStep = currentIndex >= 0 ? currentIndex + 1 : 0;
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!scrollRef.current || currentIndex < 0) return;
    const container = scrollRef.current;
    const activePill = container.querySelector("[data-active='true']") as HTMLElement | null;
    if (activePill) {
      const containerRect = container.getBoundingClientRect();
      const pillRect = activePill.getBoundingClientRect();
      const scrollLeft = container.scrollLeft + (pillRect.left - containerRect.left) - containerRect.width / 2 + pillRect.width / 2;
      container.scrollTo({ left: scrollLeft, behavior: "smooth" });
    }
  }, [currentIndex]);

  const prevStep = currentIndex > 0 ? STEPS[currentIndex - 1] : null;
  const nextStep = currentIndex >= 0 && currentIndex < STEPS.length - 1 ? STEPS[currentIndex + 1] : null;

  const pills = (
    <div className="flex items-center gap-2 w-full">
      {/* Prev arrow */}
      {prevStep ? (
        <Link
          to={prevStep.to}
          className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-full bg-[var(--color-surface-muted)] hover:bg-[var(--color-surface-muted)] text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)] transition-all cursor-pointer"
          title={`Previous: ${prevStep.label}`}
        >
          <i className="ri-arrow-left-s-line text-sm" />
        </Link>
      ) : (
        <div className="flex-shrink-0 w-7 h-7" />
      )}

      {/* Scrollable pill strip */}
      <div
        ref={scrollRef}
        className="flex items-center gap-1.5 overflow-x-auto flex-1 scrollbar-hide"
        style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
      >
        {STEPS.map((s) => {
          const isCurrent = s.step === currentStep;
          const isCompleted = currentStep > 0 && s.step < currentStep;

          return (
            <Link
              key={s.to}
              to={s.to}
              data-active={isCurrent ? "true" : "false"}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer flex-shrink-0 ${
                isCurrent
                  ? ""
                  : isCompleted
                  ? "text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"
                  : "text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)]"
              }`}
              style={
                isCurrent
                  ? {
                      backgroundColor: "var(--color-learn-10)",
                      border: "1px solid var(--color-learn-20)",
                      color: "var(--color-learn)",
                    }
                  : isCompleted
                  ? {
                      backgroundColor: "color-mix(in srgb, #000 4%, transparent)",
                      border: "1px solid color-mix(in srgb, #000 10%, transparent)",
                    }
                  : {
                      backgroundColor: "transparent",
                      border: "1px solid transparent",
                    }
              }
            >
              {/* Step number or check */}
              <span
                className="w-4 h-4 flex items-center justify-center rounded-full text-[9px] font-bold flex-shrink-0"
                style={
                  isCurrent
                    ? { backgroundColor: "var(--color-learn)", color: "#fff" }
                    : isCompleted
                    ? { backgroundColor: "color-mix(in srgb, #000 10%, transparent)", color: "color-mix(in srgb, #000 50%, transparent)" }
                    : { backgroundColor: "color-mix(in srgb, #000 5%, transparent)", color: "color-mix(in srgb, #000 25%, transparent)" }
                }
              >
                {visited.has(s.to) && !isCurrent ? <i className="ri-check-line text-[8px]" /> : s.step}
              </span>

              {/* Icon */}
              <div className="w-3.5 h-3.5 flex items-center justify-center">
                <i className={`${s.icon} text-[11px]`} />
              </div>

              {/* Label */}
              <span className="hidden md:inline">{s.label}</span>
              <span className="md:hidden">{s.short}</span>
            </Link>
          );
        })}
      </div>

      {/* Next arrow */}
      {nextStep ? (
        <Link
          to={nextStep.to}
          className="flex-shrink-0 w-7 h-7 flex items-center justify-center rounded-full bg-[var(--color-surface-muted)] hover:bg-[var(--color-surface-muted)] text-[var(--color-ink-faint)] hover:text-[var(--color-ink-muted)] transition-all cursor-pointer"
          title={`Next: ${nextStep.label}`}
        >
          <i className="ri-arrow-right-s-line text-sm" />
        </Link>
      ) : (
        <div className="flex-shrink-0 w-7 h-7" />
      )}
    </div>
  );

  if (inline) {
    return (
      <div className="w-full">
        {pills}
      </div>
    );
  }

  return (
    <div className="w-full border-b border-[var(--color-surface-border)] bg-[var(--color-surface)]/90 backdrop-blur-sm">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3">
        {pills}
      </div>
    </div>
  );
}
