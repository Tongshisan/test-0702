import { useState, useEffect, useMemo } from "react";
import { type SeasonKey, getCurrentSeasonForHemisphere, getSeasonName } from "@/lib/seasonDetect";

const DEFAULT_STEP_ORDER = ["mode", "location", "season", "type", "loads", "setup", "aha"];

const DEFAULT_LABELS: Record<string, string> = {
  mode: "Intent",
  triad: "Start",
  location: "Location",
  type: "Rig",
  rigType: "Rig",
  setup: "Components",
  components: "Components",
  season: "Season",
  seasonLifestyle: "Season",
  lifestyle: "Lifestyle",
  loads: "Loads",
  quickLoads: "Loads",
  brand: "Brand",
  model: "Model",
  confirmSpec: "Spec",
  confirmName: "Confirm",
  aha: "Result",
  saving: "Result",
};

interface WizardHeaderProps {
  step: string;
  stepOrder?: string[];
  stepLabels?: Record<string, string>;
  selectedSeasons?: SeasonKey[];
  isGuestFlow?: boolean;
  firstStepHidden?: boolean;
  mode?: string;
  /** Selected region — drives hemisphere-correct season badge */
  selectedRegion?: { label: string; lat?: number | null } | null;
}

export default function WizardHeader({
  step,
  stepOrder: customStepOrder,
  stepLabels,
  selectedSeasons = [],
  isGuestFlow = false,
  firstStepHidden = false,
  mode,
  selectedRegion = null,
}: WizardHeaderProps) {
  const stepOrder = customStepOrder ?? DEFAULT_STEP_ORDER;
  const labelMap = stepLabels ? { ...DEFAULT_LABELS, ...stepLabels } : DEFAULT_LABELS;

  const stepIndex = stepOrder.indexOf(step === "saving" ? "aha" : step);
  const totalSteps = stepOrder.length;
  const isModeStep = step === "mode" || step === "triad";
  const effectiveStepIndex = stepIndex - (firstStepHidden ? 1 : 0);
  const effectiveTotalSteps = totalSteps - (firstStepHidden ? 1 : 0);
  const showStepCount = effectiveStepIndex >= 0 && effectiveTotalSteps > 0;

  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Hemisphere-correct season badge — based on the SELECTED region's lat, not the local device
  const seasonBadge = useMemo(() => {
    if (!selectedRegion) return null;
    const season = getCurrentSeasonForHemisphere(selectedRegion.lat ?? null);
    const seasonName = getSeasonName(season);
    const regionShort = selectedRegion.label.split(",")[0];
    return { season, seasonName, regionShort };
  }, [selectedRegion]);

  // Dynamic tagline — changes with selected season to match the visual tone
  const tagline = useMemo(() => {
    if (selectedSeasons.length === 1) {
      const s = selectedSeasons[0];
      switch (s) {
        case "summer": return "Tell us about your summer rig";
        case "winter": return "Tell us about your winter rig";
        case "autumn": return "Tell us about your autumn rig";
        case "spring": return "Tell us about your spring rig";
      }
    }
    if (selectedSeasons.length > 1) {
      return `Tell us about your ${selectedSeasons.length}-season rig`;
    }
    return "Tell us about your Rig";
  }, [selectedSeasons]);

  // Mode step: hero already covers everything — header is just a ghost spacer
  if (isModeStep) {
    return (
      <div
        className="sticky top-0 z-50 transition-all duration-500"
        style={{
          background: scrolled
            ? "color-mix(in srgb, var(--color-surface) 97%, transparent)"
            : "transparent",
          borderBottom: scrolled
            ? "1px solid color-mix(in srgb, var(--color-learn) 35%, transparent)"
            : "1px solid transparent",
          boxShadow: scrolled
            ? "0 4px 24px color-mix(in srgb, var(--color-ink) 8%, transparent)"
            : "none",
        }}
      >
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-2" />
      </div>
    );
  }

  return (
    <div
      className="sticky top-0 z-50 backdrop-blur-xl transition-all duration-500"
      style={{
        background: scrolled
          ? "color-mix(in srgb, var(--color-surface) 97%, transparent)"
          : "color-mix(in srgb, var(--color-surface) 88%, transparent)",
        borderBottom: scrolled
          ? "1px solid color-mix(in srgb, var(--color-learn) 35%, transparent)"
          : "1px solid var(--color-border)",
        boxShadow: scrolled
          ? "0 4px 24px color-mix(in srgb, var(--color-ink) 8%, transparent)"
          : "none",
      }}
    >
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-2.5 md:py-3">
        {/* Cinematic progress trail */}
        <div className="flex items-center gap-0 mb-3 px-1">
          {stepOrder.map((s, i) => {
            const isDone = i < stepIndex;
            const isActive = i === stepIndex;
            return (
              <div key={s} className="flex items-center flex-1">
                {/* Dot */}
                <div className="flex flex-col items-center gap-2 flex-shrink-0">
                  <div
                    className="w-7 h-7 md:w-8 md:h-8 rounded-full transition-all duration-500 flex items-center justify-center"
                    style={{
                      background: isDone
                        ? "var(--color-learn)"
                        : isActive
                          ? "var(--color-learn)"
                          : "var(--color-card)",
                      border: isDone || isActive
                        ? `2px solid var(--color-learn)`
                        : `2px solid var(--color-border)`,
                      boxShadow: isActive
                        ? "0 0 0 5px color-mix(in srgb, var(--color-learn) 18%, transparent)"
                        : isDone
                          ? "0 0 0 3px color-mix(in srgb, var(--color-learn) 12%, transparent)"
                          : "0 1px 3px color-mix(in srgb, var(--color-ink) 4%, transparent)",
                      transform: isActive ? "scale(1.15)" : "scale(1)",
                    }}
                  >
                    {isDone && (
                      <i className="ri-check-line text-white text-[10px] font-bold" />
                    )}
                    {!isDone && !isActive && (
                      <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-muted)" }}>{i + 1}</span>
                    )}
                    {isActive && (
                      <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
                    )}
                  </div>
                  <span
                    className={`text-[9px] font-bold uppercase tracking-wider hidden sm:block transition-colors duration-300 whitespace-nowrap overflow-hidden text-ellipsis ${isActive ? "step-label-glow" : ""}`}
                    style={{
                      color: isActive ? "var(--color-ink)" : isDone ? "var(--color-ink)" : "var(--color-ink-muted)",
                    }}
                  >
                    {labelMap[s] ?? s}
                  </span>
                </div>
                {/* Connector line */}
                {i < stepOrder.length - 1 && (
                  <div className="flex-1 h-[2px] mx-1 md:mx-1.5 rounded-full transition-all duration-500" style={{ background: isDone ? "var(--color-learn)" : "var(--color-border-light)" }} />
                )}
              </div>
            );
          })}
        </div>

        {/* Step title — removed; step components own their own headings */}
      </div>
    </div>
  );
}