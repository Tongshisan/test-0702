/**
 * SetupOnboardingWizard — v5
 *
 * Streamlined to 2 questions (setup type + stage) + done.
 * Voltage is now auto-inferred from build type (cabin/tiny-home → 24V, else 12V).
 * After these two questions we generate a rich sample system for them automatically.
 */

import { useState, useEffect, useCallback } from "react";
import { safeParseJson } from "@/lib/safeStorage";

// ── Storage keys ──────────────────────────────────────────────────────────────
export const ONBOARDING_KEY = "offgrid_onboarding_v1";
export const ONBOARDING_DONE_KEY = "offgrid_onboarding_done";

export interface OnboardingData {
  setupType: string | null;
  setupLabel: string | null;
  stage: string | null;
  stageLabel: string | null;
  voltageV: number | null;
  completedAt: string | null;
}

const EMPTY_DATA: OnboardingData = {
  setupType: null,
  setupLabel: null,
  stage: null,
  stageLabel: null,
  voltageV: null,
  completedAt: null,
};

export function loadOnboardingData(): OnboardingData {
  try {
    const raw = localStorage.getItem(ONBOARDING_KEY);
    if (!raw) return EMPTY_DATA;
    return { ...EMPTY_DATA, ...(safeParseJson(raw, {} as Partial<OnboardingData>)) };
  } catch {
    return EMPTY_DATA;
  }
}

export function saveOnboardingData(data: Partial<OnboardingData>): void {
  try {
    const existing = loadOnboardingData();
    localStorage.setItem(ONBOARDING_KEY, JSON.stringify({ ...existing, ...data }));
  } catch { /* ignore */ }
}

export function isOnboardingDone(): boolean {
  try {
    return localStorage.getItem(ONBOARDING_DONE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markOnboardingDone(): void {
  try {
    localStorage.setItem(ONBOARDING_DONE_KEY, "1");
    saveOnboardingData({ completedAt: new Date().toISOString() });
  } catch { /* ignore */ }
}

// Infer voltage from build type
export function inferVoltageFromSetupType(setupType: string | null): number {
  if (setupType === "cabin" || setupType === "tiny-home") return 24;
  return 12;
}

// ── Setup types ───────────────────────────────────────────────────────────────
interface SetupTypeOption {
  id: string;
  label: string;
  icon: string;
  description: string;
  emoji: string;
  colour: string;
}

const SETUP_TYPES: SetupTypeOption[] = [
  { id: "campervan", label: "Van / Campervan", icon: "ri-bus-line",      description: "Converted van or campervan build", emoji: "🚐", colour: "#f97316" },
  { id: "caravan",   label: "Caravan / Trailer",icon: "ri-caravan-line", description: "Towed caravan or trailer setup",    emoji: "🏕️", colour: "#e8a020" },
  { id: "boat",      label: "Boat / Marine",    icon: "ri-sailboat-line",description: "Sailboat, motorboat or houseboat",  emoji: "⛵", colour: "#38bdf8" },
  { id: "cabin",     label: "Cabin / Property", icon: "ri-home-3-line",  description: "Remote cabin, homestead or property",emoji: "🏡",colour: "#22c55e" },
  { id: "ute",       label: "Ute / 4WD",        icon: "ri-truck-line",   description: "Dual battery ute or 4WD setup",    emoji: "🛻", colour: "#dc2626" },
  { id: "tiny-home", label: "Tiny Home",         icon: "ri-building-line",description: "Tiny house or compact dwelling",   emoji: "🏠", colour: "#a78bfa" },
];

// ── Build stages ──────────────────────────────────────────────────────────────
interface StageOption {
  id: string;
  label: string;
  sublabel: string;
  icon: string;
  colour: string;
  hint: string;
}

const STAGES: StageOption[] = [
  {
    id: "planning",
    label: "Still planning",
    sublabel: "Researching & learning",
    icon: "ri-search-eye-line",
    colour: "#f97316",
    hint: "We'll start you with Load Planner and help you size your system",
  },
  {
    id: "mid-build",
    label: "Mid-build",
    sublabel: "Already started",
    icon: "ri-hammer-line",
    colour: "#e8a020",
    hint: "We'll show the Build Wizard and help you check component sizing",
  },
  {
    id: "built",
    label: "Already built",
    sublabel: "Want to optimise",
    icon: "ri-settings-3-line",
    colour: "var(--color-learn)",
    hint: "We'll run a health check on your system and suggest improvements",
  },
];

// ── Props ─────────────────────────────────────────────────────────────────────
interface Props {
  visible: boolean;
  regionLabel: string | null;
  onComplete: (data: OnboardingData) => void;
  onSkip: () => void;
  /** If true, show the "looks like you're new here" framing */
  isNewUser?: boolean;
}

// ── Component ─────────────────────────────────────────────────────────────────
export default function SetupOnboardingWizard({ visible, regionLabel, onComplete, onSkip, isNewUser = false }: Props) {
  const [step, setStep] = useState<"setup-type" | "stage" | "done">("setup-type");
  const [selectedType, setSelectedType] = useState<SetupTypeOption | null>(null);
  const [selectedStage, setSelectedStage] = useState<StageOption | null>(null);
  const [animIn, setAnimIn] = useState(false);
  const [stepTransition, setStepTransition] = useState(false);

  useEffect(() => {
    if (visible) {
      const t = setTimeout(() => setAnimIn(true), 40);
      return () => clearTimeout(t);
    } else {
      setAnimIn(false);
    }
  }, [visible]);

  // Restore partial progress
  useEffect(() => {
    const saved = loadOnboardingData();
    if (saved.setupType) {
      const found = SETUP_TYPES.find((s) => s.id === saved.setupType);
      if (found) setSelectedType(found);
    }
    if (saved.stage) {
      const found = STAGES.find((s) => s.id === saved.stage);
      if (found) setSelectedStage(found);
    }
  }, []);

  const goToStep = useCallback((next: "setup-type" | "stage" | "done") => {
    setStepTransition(true);
    setTimeout(() => {
      setStep(next);
      setStepTransition(false);
    }, 220);
  }, []);

  const handleSelectType = useCallback((type: SetupTypeOption) => {
    setSelectedType(type);
    const inferredVoltage = inferVoltageFromSetupType(type.id);
    saveOnboardingData({ setupType: type.id, setupLabel: type.label, voltageV: inferredVoltage });
    setTimeout(() => goToStep("stage"), 180);
  }, [goToStep]);

  const handleSelectStage = useCallback((stage: StageOption) => {
    setSelectedStage(stage);
    saveOnboardingData({ stage: stage.id, stageLabel: stage.label });
    setTimeout(() => goToStep("done"), 180);
  }, [goToStep]);

  const handleComplete = useCallback(() => {
    const data = loadOnboardingData();
    markOnboardingDone();
    onComplete(data);
  }, [onComplete]);

  const handleSkip = useCallback(() => {
    markOnboardingDone();
    onSkip();
  }, [onSkip]);

  if (!visible) return null;

  const stepIndex = step === "setup-type" ? 0 : step === "stage" ? 1 : 2;
  const totalSteps = 3;

  return (
    <div
      className="fixed inset-0 z-[99998] flex items-center justify-center"
      style={{
        opacity: animIn ? 1 : 0,
        transition: "opacity 0.4s ease",
        pointerEvents: animIn ? "auto" : "none",
      }}
    >
      <div className="absolute inset-0" style={{ background: "color-mix(in srgb, #000 15%, transparent)" }} onClick={handleSkip} />

      <div
        className="relative z-10 w-full mx-4"
        style={{
          maxWidth: step === "setup-type" ? "520px" : "420px",
          transform: animIn ? "translateY(0) scale(1)" : "translateY(24px) scale(0.96)",
          transition: "transform 0.45s cubic-bezier(0.34, 1.3, 0.64, 1), max-width 0.3s ease",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: "rgba(10,18,12,0.96)",
            backdropFilter: "blur(32px)",
            border: "1px solid rgba(255,255,255,0.10)",
            boxShadow: "0 40px 100px color-mix(in srgb, #000 80%, transparent)",
          }}
        >
          {/* Progress bar */}
          <div className="h-0.5" style={{ background: "rgba(255,255,255,0.06)" }}>
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${((stepIndex + 1) / totalSteps) * 100}%`, background: "var(--color-learn, #4a8c5c)" }}
            />
          </div>

          {/* Step dots */}
          <div className="flex items-center justify-between px-5 pt-4 pb-0">
            <div className="flex items-center gap-2">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="rounded-full transition-all duration-300"
                  style={{
                    width: i === stepIndex ? "20px" : "6px",
                    height: "6px",
                    background: i <= stepIndex ? "var(--color-learn, #4a8c5c)" : "rgba(255,255,255,0.12)",
                  }}
                />
              ))}
              <span className="text-[10px] ml-1" style={{ color: "rgba(255,255,255,0.25)" }}>
                {stepIndex + 1} of {totalSteps}
              </span>
            </div>
            <button
              onClick={handleSkip}
              className="w-7 h-7 flex items-center justify-center rounded-full cursor-pointer transition-all"
              style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.3)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.6)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.3)"; }}
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>

          {/* Step content */}
          <div
            style={{
              opacity: stepTransition ? 0 : 1,
              transform: stepTransition ? "translateY(8px)" : "translateY(0)",
              transition: "opacity 0.22s ease, transform 0.22s ease",
            }}
          >
            {step === "setup-type" && (
              <SetupTypeStep
                regionLabel={regionLabel}
                selected={selectedType}
                onSelect={handleSelectType}
                onSkip={handleSkip}
                isNewUser={isNewUser}
              />
            )}
            {step === "stage" && (
              <StageStep
                setupType={selectedType}
                selected={selectedStage}
                onSelect={handleSelectStage}
                onBack={() => goToStep("setup-type")}
                onSkip={handleSkip}
              />
            )}
            {step === "done" && (
              <DoneStep
                setupType={selectedType}
                stage={selectedStage}
                regionLabel={regionLabel}
                onComplete={handleComplete}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Step 1: Setup Type ────────────────────────────────────────────────────────
function SetupTypeStep({
  regionLabel,
  selected,
  onSelect,
  onSkip,
  isNewUser,
}: {
  regionLabel: string | null;
  selected: SetupTypeOption | null;
  onSelect: (t: SetupTypeOption) => void;
  onSkip: () => void;
  isNewUser: boolean;
}) {
  return (
    <div className="px-5 pb-5 pt-4">
      <div className="mb-4">
        {isNewUser && (
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full mb-3 text-[10px] font-bold"
            style={{ background: "rgba(168,213,181,0.12)", color: "rgba(168,213,181,0.8)", border: "1px solid rgba(168,213,181,0.2)" }}
          >
            <i className="ri-hand-heart-line text-xs" />
            Looks like you&apos;re new here — welcome!
          </div>
        )}
        <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: "var(--color-learn, #4a8c5c)" }}>
          {regionLabel ? `Building in ${regionLabel}` : "Just 2 quick questions"}
        </p>
        <h2 className="text-white font-bold text-lg leading-snug">
          What are you building?
        </h2>
        <p className="text-xs mt-1 leading-relaxed" style={{ color: "rgba(255,255,255,0.4)" }}>
          We&apos;ll build you a personalised sample system and set up the right tools for your build type.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-4">
        {SETUP_TYPES.map((type) => {
          const isSelected = selected?.id === type.id;
          return (
            <button
              key={type.id}
              onClick={() => onSelect(type)}
              className="flex flex-col items-center gap-2 px-2 py-3.5 rounded-xl cursor-pointer transition-all text-center"
              style={{
                background: isSelected
                  ? `color-mix(in srgb, ${type.colour} 22%, rgba(255,255,255,0.04))`
                  : "rgba(255,255,255,0.04)",
                border: isSelected
                  ? `1.5px solid ${type.colour}60`
                  : "1.5px solid rgba(255,255,255,0.07)",
                transform: isSelected ? "scale(1.03)" : "scale(1)",
              }}
              onMouseEnter={(e) => {
                if (!isSelected) {
                  (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.08)";
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.15)";
                }
              }}
              onMouseLeave={(e) => {
                if (!isSelected) {
                  (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)";
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.07)";
                }
              }}
            >
              <span className="text-2xl leading-none">{type.emoji}</span>
              <div>
                <p className="text-[11px] font-semibold leading-tight" style={{ color: isSelected ? "white" : "rgba(255,255,255,0.7)" }}>
                  {type.label.split(" / ")[0]}
                </p>
                {type.label.includes(" / ") && (
                  <p className="text-[9px] leading-tight mt-0.5" style={{ color: "rgba(255,255,255,0.3)" }}>
                    {type.label.split(" / ")[1]}
                  </p>
                )}
              </div>
              {isSelected && (
                <div className="w-4 h-4 flex items-center justify-center rounded-full" style={{ background: type.colour }}>
                  <i className="ri-check-line text-[9px] text-white" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.2)" }}>
          You can change this any time in settings
        </p>
        <button
          onClick={onSkip}
          className="text-[11px] cursor-pointer transition-all whitespace-nowrap"
          style={{ color: "rgba(255,255,255,0.25)" }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.45)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.25)"; }}
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}

// ── Step 2: Stage ─────────────────────────────────────────────────────────────
function StageStep({
  setupType,
  selected,
  onSelect,
  onBack,
  onSkip,
}: {
  setupType: SetupTypeOption | null;
  selected: StageOption | null;
  onSelect: (s: StageOption) => void;
  onBack: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="px-5 pb-5 pt-4">
      <div className="flex items-center gap-2 mb-4">
        <button
          onClick={onBack}
          className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
          style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}
        >
          <i className="ri-arrow-left-line text-xs" />
        </button>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "var(--color-learn, #4a8c5c)" }}>
            {setupType ? `${setupType.emoji} ${setupType.label}` : "Your build"} · Last question
          </p>
          <h2 className="text-white font-bold text-base leading-snug">
            Where are you in the process?
          </h2>
        </div>
      </div>

      <div className="flex flex-col gap-2 mb-4">
        {STAGES.map((stage) => {
          const isSelected = selected?.id === stage.id;
          return (
            <button
              key={stage.id}
              onClick={() => onSelect(stage)}
              className="flex items-center gap-3 px-4 py-3.5 rounded-xl cursor-pointer transition-all text-left w-full"
              style={{
                background: isSelected
                  ? `color-mix(in srgb, ${stage.colour} 18%, rgba(255,255,255,0.04))`
                  : "rgba(255,255,255,0.04)",
                border: isSelected ? `1.5px solid color-mix(in srgb, ${stage.colour} 55%, transparent)` : "1.5px solid rgba(255,255,255,0.07)",
              }}
              onMouseEnter={(e) => {
                if (!isSelected) {
                  (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.08)";
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.15)";
                }
              }}
              onMouseLeave={(e) => {
                if (!isSelected) {
                  (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.04)";
                  (e.currentTarget as HTMLElement).style.borderColor = "rgba(255,255,255,0.07)";
                }
              }}
            >
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: isSelected ? `color-mix(in srgb, ${stage.colour} 30%, transparent)` : "rgba(255,255,255,0.06)" }}
              >
                <i className={`${stage.icon} text-base`} style={{ color: isSelected ? stage.colour : "rgba(255,255,255,0.4)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold leading-tight" style={{ color: isSelected ? "white" : "rgba(255,255,255,0.75)" }}>
                  {stage.label}
                </p>
                <p className="text-[10px] mt-0.5 leading-tight" style={{ color: "rgba(255,255,255,0.35)" }}>
                  {isSelected ? stage.hint : stage.sublabel}
                </p>
              </div>
              {isSelected && (
                <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: stage.colour }}>
                  <i className="ri-check-line text-[10px] text-white" />
                </div>
              )}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-end">
        <button
          onClick={onSkip}
          className="text-[11px] cursor-pointer transition-all whitespace-nowrap"
          style={{ color: "rgba(255,255,255,0.25)" }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.45)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.25)"; }}
        >
          Skip for now
        </button>
      </div>
    </div>
  );
}

// ── Step 3: Done ──────────────────────────────────────────────────────────────
function DoneStep({
  setupType,
  stage,
  regionLabel,
  onComplete,
}: {
  setupType: SetupTypeOption | null;
  stage: StageOption | null;
  regionLabel: string | null;
  onComplete: () => void;
}) {
  useEffect(() => {
    const t = setTimeout(onComplete, 2000);
    return () => clearTimeout(t);
  }, [onComplete]);

  const summaryItems = [
    regionLabel && { icon: "ri-map-pin-line", label: regionLabel, colour: "var(--color-learn, #4a8c5c)" },
    setupType && { icon: setupType.icon, label: setupType.label, colour: setupType.colour },
    stage && { icon: stage.icon, label: stage.label, colour: stage.colour },
  ].filter(Boolean) as { icon: string; label: string; colour: string }[];

  return (
    <div className="px-5 pb-6 pt-4 text-center">
      <div
        className="w-14 h-14 flex items-center justify-center rounded-full mx-auto mb-4"
        style={{
          background: "color-mix(in srgb, var(--color-learn, #4a8c5c) 20%, transparent)",
          border: "1.5px solid color-mix(in srgb, var(--color-learn, #4a8c5c) 40%, transparent)",
          animation: "doneCheckIn 0.4s cubic-bezier(0.34, 1.5, 0.64, 1) both",
        }}
      >
        <style>{`
          @keyframes doneCheckIn {
            from { opacity: 0; transform: scale(0.6); }
            to   { opacity: 1; transform: scale(1); }
          }
        `}</style>
        <i className="ri-magic-line text-2xl" style={{ color: "var(--color-learn, #4a8c5c)" }} />
      </div>

      <h2 className="text-white font-bold text-base mb-1">
        Building your personalised sample...
      </h2>
      <p className="text-xs mb-4 leading-relaxed" style={{ color: "rgba(255,255,255,0.45)" }}>
        We&apos;re creating a realistic sample {setupType?.label?.toLowerCase() ?? "build"} with components, locations, and a live health score — so you can see exactly what the platform can do.
      </p>

      {summaryItems.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2 mb-4">
          {summaryItems.map((item, i) => (
            <div
              key={i}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
              style={{
                background: `color-mix(in srgb, ${item.colour} 15%, rgba(255,255,255,0.04))`,
                border: `1px solid color-mix(in srgb, ${item.colour} 30%, transparent)`,
              }}
            >
              <i className={`${item.icon} text-[10px]`} style={{ color: item.colour }} />
              <span className="text-[11px] font-medium" style={{ color: "rgba(255,255,255,0.75)" }}>{item.label}</span>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-center gap-1.5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="rounded-full"
            style={{
              width: "5px",
              height: "5px",
              background: "var(--color-learn, #4a8c5c)",
              opacity: 0.6,
              animation: `dotPulse 1.2s ease-in-out ${i * 0.2}s infinite`,
            }}
          />
        ))}
        <style>{`
          @keyframes dotPulse {
            0%, 80%, 100% { opacity: 0.2; transform: scale(0.8); }
            40% { opacity: 0.8; transform: scale(1.1); }
          }
        `}</style>
      </div>
    </div>
  );
}
