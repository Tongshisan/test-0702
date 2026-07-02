import { useState, useEffect, useRef } from "react";

interface TourStep {
  target: string; // CSS selector
  title: string;
  body: string;
  placement?: "top" | "bottom" | "left" | "right";
  icon?: string;
}

interface Props {
  steps: TourStep[];
  storageKey: string;
  accentColor?: string;
  onComplete?: () => void;
}

function getRect(selector: string): DOMRect | null {
  const el = document.querySelector(selector);
  return el ? el.getBoundingClientRect() : null;
}

export default function OnboardingTour({ steps, storageKey, accentColor = "var(--color-learn)", onComplete }: Props) {
  const [active, setActive] = useState(false);
  const [step, setStep] = useState(0);
  const [tooltipPos, setTooltipPos] = useState({ top: 0, left: 0 });
  const [highlightRect, setHighlightRect] = useState<DOMRect | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const seen = localStorage.getItem(storageKey);
    if (!seen) {
      // Small delay so page renders first
      const t = setTimeout(() => setActive(true), 800);
      return () => clearTimeout(t);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!active) return;
    const currentStep = steps[step];
    if (!currentStep) return;

    const updatePosition = () => {
      const rect = getRect(currentStep.target);
      if (!rect) return;
      setHighlightRect(rect);

      const placement = currentStep.placement ?? "bottom";
      const tooltipW = 280;
      const tooltipH = 140;
      const margin = 12;

      let top = 0;
      let left = 0;

      if (placement === "bottom") {
        top = rect.bottom + margin + window.scrollY;
        left = rect.left + rect.width / 2 - tooltipW / 2;
      } else if (placement === "top") {
        top = rect.top - tooltipH - margin + window.scrollY;
        left = rect.left + rect.width / 2 - tooltipW / 2;
      } else if (placement === "right") {
        top = rect.top + rect.height / 2 - tooltipH / 2 + window.scrollY;
        left = rect.right + margin;
      } else {
        top = rect.top + rect.height / 2 - tooltipH / 2 + window.scrollY;
        left = rect.left - tooltipW - margin;
      }

      // Clamp to viewport
      left = Math.max(12, Math.min(left, window.innerWidth - tooltipW - 12));
      setTooltipPos({ top, left });

      // Scroll target into view
      const el = document.querySelector(currentStep.target);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
    };

    updatePosition();
    window.addEventListener("resize", updatePosition);
    return () => window.removeEventListener("resize", updatePosition);
  }, [active, step, steps]);

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep((s) => s + 1);
    } else {
      handleDismiss();
    }
  };

  const handleDismiss = () => {
    localStorage.setItem(storageKey, "1");
    setActive(false);
    onComplete?.();
  };

  if (!active) return null;

  const currentStep = steps[step];

  return (
    <>
      {/* Backdrop with highlight cutout */}
      <div className="fixed inset-0 z-[900] pointer-events-none">
        <div className="absolute inset-0 bg-black/40" />
        {highlightRect && (
          <div
            className="absolute rounded-xl pointer-events-none"
            style={{
              top: highlightRect.top + window.scrollY - 4,
              left: highlightRect.left - 4,
              width: highlightRect.width + 8,
              height: highlightRect.height + 8,
              boxShadow: `0 0 0 9999px color-mix(in srgb, #000 45%, transparent), 0 0 0 2px ${accentColor}`,
              background: "transparent",
            }}
          />
        )}
      </div>

      {/* Click blocker */}
      <div className="fixed inset-0 z-[901]" onClick={handleDismiss} />

      {/* Tooltip */}
      <div
        ref={tooltipRef}
        className="fixed z-[902] w-[280px] rounded-2xl p-4 pointer-events-auto"
        style={{
          top: tooltipPos.top,
          left: tooltipPos.left,
          background: "#fff",
          border: `1px solid ${accentColor}30`,
          boxShadow: "0 12px 40px color-mix(in srgb, #000 18%, transparent)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Step indicator */}
        <div className="flex items-center gap-1.5 mb-3">
          {steps.map((_, i) => (
            <div
              key={i}
              className="h-1 rounded-full transition-all duration-300"
              style={{
                width: i === step ? 20 : 6,
                background: i <= step ? accentColor : "#e0dbd0",
              }}
            />
          ))}
          <span className="ml-auto text-[10px] font-bold" style={{ color: "#9aab9d" }}>
            {step + 1}/{steps.length}
          </span>
        </div>

        {/* Content */}
        <div className="flex items-start gap-2.5 mb-3">
          {currentStep.icon && (
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${accentColor}12` }}>
              <i className={`${currentStep.icon} text-sm`} style={{ color: accentColor }} />
            </div>
          )}
          <div>
            <p className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>{currentStep.title}</p>
            <p className="text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>{currentStep.body}</p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleDismiss}
            className="text-xs cursor-pointer transition-opacity hover:opacity-70 whitespace-nowrap"
            style={{ color: "#9aab9d" }}
          >
            Skip tour
          </button>
          <button
            onClick={handleNext}
            className="ml-auto flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: accentColor }}
          >
            {step < steps.length - 1 ? "Next" : "Got it"}
            <i className={`${step < steps.length - 1 ? "ri-arrow-right-line" : "ri-check-line"} text-xs`} />
          </button>
        </div>
      </div>
    </>
  );
}
