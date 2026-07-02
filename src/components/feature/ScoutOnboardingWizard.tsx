import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────

type BuildType = "van" | "caravan" | "cabin" | "marine" | "ute" | "shed" | null;
type KnowledgeLevel = "beginner" | "some" | "experienced" | null;
type PrimaryGoal = "design" | "learn" | "troubleshoot" | "upgrade" | null;

interface OnboardingState {
  buildType: BuildType;
  knowledgeLevel: KnowledgeLevel;
  primaryGoal: PrimaryGoal;
}

// ── Config ────────────────────────────────────────────────────────────────────

const BUILD_TYPES: { id: BuildType; label: string; icon: string; desc: string; color: string }[] = [
  { id: "van", label: "Van / Campervan", icon: "ri-car-line", desc: "Transit, Sprinter, HiAce, VW", color: "var(--color-warning)" },
  { id: "caravan", label: "Caravan / RV", icon: "ri-caravan-line", desc: "Towed or motorhome", color: "var(--color-warning-alt)" },
  { id: "cabin", label: "Off-Grid Cabin", icon: "ri-home-3-line", desc: "Shed, tiny home, property", color: "var(--color-success)" },
  { id: "marine", label: "Boat / Marine", icon: "ri-ship-line", desc: "Sailboat, powerboat, narrowboat", color: "#06b6d4" },
  { id: "ute", label: "4WD / ute", icon: "ri-truck-line", desc: "Canopy, tray, touring rig", color: "#dc2626" },
  { id: "shed", label: "Shed / Workshop", icon: "ri-tools-line", desc: "Rural property, workshop", color: "#a78bfa" },
];

const KNOWLEDGE_LEVELS: { id: KnowledgeLevel; label: string; desc: string; icon: string }[] = [
  { id: "beginner", label: "Just starting out", desc: "New to off-grid solar — I want to learn the basics", icon: "ri-seedling-line" },
  { id: "some", label: "Some experience", desc: "I understand the basics but need help sizing my system", icon: "ri-plant-line" },
  { id: "experienced", label: "Experienced builder", desc: "I've built systems before and want detailed tools", icon: "ri-tree-line" },
];

const PRIMARY_GOALS: { id: PrimaryGoal; label: string; desc: string; icon: string; route: string }[] = [
  { id: "design", label: "Design my system", desc: "Size battery, solar, inverter and get a component list", icon: "ri-stack-line", route: "/rigs" },
  { id: "learn", label: "Learn first", desc: "Understand the fundamentals before buying anything", icon: "ri-book-open-line", route: "/electrical-basics" },
  { id: "troubleshoot", label: "Fix a problem", desc: "Something isn't working right in my existing system", icon: "ri-tools-line", route: "/troubleshooting" },
  { id: "upgrade", label: "Upgrade my system", desc: "I want to add more solar, battery, or switch to lithium", icon: "ri-arrow-up-circle-line", route: "/upgrade-planner" },
];

const GOAL_ROUTES: Record<string, Record<string, string>> = {
  beginner: {
    design: "/electrical-basics",
    learn: "/electrical-basics",
    troubleshoot: "/troubleshooting",
    upgrade: "/electrical-basics",
  },
  some: {
    design: "/",
    learn: "/electrical-deep-dive",
    troubleshoot: "/troubleshooting",
    upgrade: "/upgrade-planner",
  },
  experienced: {
    design: "/",
    learn: "/electrical-deep-dive",
    troubleshoot: "/troubleshooting",
    upgrade: "/upgrade-planner",
  },
};

// ── Storage key ───────────────────────────────────────────────────────────────
const ONBOARDING_KEY = "scout_onboarding_done_v1";

// ── Component ─────────────────────────────────────────────────────────────────

interface ScoutOnboardingWizardProps {
  /** Called when the wizard finishes — receives the resolved destination route */
  onComplete?: (destination: string, goal: PrimaryGoal) => void;
}

export default function ScoutOnboardingWizard({ onComplete }: ScoutOnboardingWizardProps = {}) {
  const { user, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [state, setState] = useState<OnboardingState>({
    buildType: null,
    knowledgeLevel: null,
    primaryGoal: null,
  });

  // Show only for newly signed-up users who haven't completed onboarding
  useEffect(() => {
    if (!user || !profile) return;
    // Already completed the full onboarding tour
    if (profile.onboarding_completed) return;
    // Already done this scout wizard in this session
    try {
      if (sessionStorage.getItem(ONBOARDING_KEY)) return;
    } catch { /* ignore */ }
    // Show after a short delay
    const t = setTimeout(() => setVisible(true), 800);
    return () => clearTimeout(t);
  }, [user, profile]);

  const dismiss = async (destination?: string, markComplete = false) => {
    setVisible(false);
    if (markComplete) {
      // Only set the session flag when the wizard was actually completed
      try { sessionStorage.setItem(ONBOARDING_KEY, "1"); } catch { /* ignore */ }
      // Mark onboarding complete in Supabase
      if (user) {
        await supabase.from("profiles").update({ onboarding_completed: true }).eq("id", user.id);
        refreshProfile();
      }
    }
    if (destination) navigate(destination);
  };

  const handleFinish = async () => {
    setSaving(true);
    const level = state.knowledgeLevel ?? "beginner";
    const goal = state.primaryGoal ?? "design";
    const destination = GOAL_ROUTES[level]?.[goal] ?? "/rigs";

    // Save knowledge level to profile
    if (user && state.knowledgeLevel) {
      await supabase
        .from("profiles")
        .update({ knowledge_level: state.knowledgeLevel, onboarding_completed: true })
        .eq("id", user.id);
      refreshProfile();
    }
    setSaving(false);
    if (onComplete) {
      // Parent handles routing — just close and mark done locally
      setVisible(false);
      try { sessionStorage.setItem(ONBOARDING_KEY, "1"); } catch { /* ignore */ }
      onComplete(destination, goal as PrimaryGoal);
    } else {
      dismiss(destination, true);
    }
  };

  if (!visible) return null;

  const steps = [
    { id: "build", title: "What are you building?", subtitle: "Step 1 of 3" },
    { id: "level", title: "How much do you know?", subtitle: "Step 2 of 3" },
    { id: "goal", title: "What's your main goal today?", subtitle: "Step 3 of 3" },
  ];

  const currentStep = steps[step];
  const canAdvance =
    (step === 0 && state.buildType !== null) ||
    (step === 1 && state.knowledgeLevel !== null) ||
    (step === 2 && state.primaryGoal !== null);

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 backdrop-blur-sm"
        style={{ background: "rgba(28,43,30,0.65)" }}
        onClick={() => dismiss(undefined, false)}
      />

      {/* Modal */}
      <div
        className="relative z-10 w-full max-w-lg rounded-2xl overflow-hidden"
        style={{ background: "#ffffff", border: "1px solid #e0dbd0" }}
      >
        {/* Progress bar */}
        <div className="h-1" style={{ background: "#e0dbd0" }}>
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${((step + 1) / 3) * 100}%`, background: "var(--color-learn)" }}
          />
        </div>

        {/* Header */}
        <div className="px-7 pt-7 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--color-learn)" }}>
                {currentStep.subtitle}
              </p>
              <h2 className="text-xl font-extrabold" style={{ color: "var(--color-ink)" }}>
                {currentStep.title}
              </h2>
            </div>
            <button
              onClick={() => dismiss(undefined, false)}
              className="w-7 h-7 flex items-center justify-center rounded-lg transition-colors cursor-pointer flex-shrink-0"
              style={{ color: "#a0b0a4" }}
            >
              <i className="ri-close-line text-base" />
            </button>
          </div>
        </div>

        {/* Step content */}
        <div className="px-7 pb-7">

          {/* Step 0 — Build type */}
          {step === 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {BUILD_TYPES.map((bt) => {
                const isSelected = state.buildType === bt.id;
                return (
                  <button
                    key={bt.id}
                    onClick={() => setState((s) => ({ ...s, buildType: bt.id }))}
                    className="relative flex flex-col items-start gap-2 p-4 rounded-xl border-2 text-left transition-all cursor-pointer"
                    style={isSelected
                      ? { borderColor: bt.color, background: `${bt.color}10` }
                      : { borderColor: "#e0dbd0", background: "#faf8f4" }
                    }
                  >
                    <div
                      className="w-9 h-9 flex items-center justify-center rounded-xl"
                      style={{ background: `${bt.color}15` }}
                    >
                      <i className={`${bt.icon} text-base`} style={{ color: bt.color }} />
                    </div>
                    <div>
                      <p className="text-xs font-bold leading-tight" style={{ color: "var(--color-ink)" }}>{bt.label}</p>
                      <p className="text-[10px] mt-0.5" style={{ color: "#7a8a7c" }}>{bt.desc}</p>
                    </div>
                    {isSelected && (
                      <div
                        className="absolute top-2 right-2 w-4 h-4 flex items-center justify-center rounded-full"
                        style={{ background: bt.color }}
                      >
                        <i className="ri-check-line text-white text-[9px]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Step 1 — Knowledge level */}
          {step === 1 && (
            <div className="flex flex-col gap-2.5">
              {KNOWLEDGE_LEVELS.map((kl) => {
                const isSelected = state.knowledgeLevel === kl.id;
                return (
                  <button
                    key={kl.id}
                    onClick={() => setState((s) => ({ ...s, knowledgeLevel: kl.id }))}
                    className="flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all cursor-pointer"
                    style={isSelected
                      ? { borderColor: "var(--color-learn)", background: "color-mix(in srgb, var(--color-learn) 6%, transparent)" }
                      : { borderColor: "#e0dbd0", background: "#faf8f4" }
                    }
                  >
                    <div
                      className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                      style={{ background: isSelected ? "color-mix(in srgb, var(--color-learn) 12%, transparent)" : "#f0ece4" }}
                    >
                      <i className={`${kl.icon} text-lg`} style={{ color: isSelected ? "var(--color-learn)" : "#a0b0a4" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{kl.label}</p>
                      <p className="text-xs mt-0.5" style={{ color: "#7a8a7c" }}>{kl.desc}</p>
                    </div>
                    {isSelected && (
                      <div
                        className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                        style={{ background: "var(--color-learn)" }}
                      >
                        <i className="ri-check-line text-white text-[10px]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Step 2 — Primary goal */}
          {step === 2 && (
            <div className="flex flex-col gap-2.5">
              {PRIMARY_GOALS.map((pg) => {
                const isSelected = state.primaryGoal === pg.id;
                return (
                  <button
                    key={pg.id}
                    onClick={() => setState((s) => ({ ...s, primaryGoal: pg.id }))}
                    className="flex items-center gap-4 p-4 rounded-xl border-2 text-left transition-all cursor-pointer"
                    style={isSelected
                      ? { borderColor: "var(--color-warning)", background: "rgba(249,115,22,0.06)" }
                      : { borderColor: "#e0dbd0", background: "#faf8f4" }
                    }
                  >
                    <div
                      className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                      style={{ background: isSelected ? "rgba(249,115,22,0.12)" : "#f0ece4" }}
                    >
                      <i className={`${pg.icon} text-lg`} style={{ color: isSelected ? "var(--color-warning)" : "#a0b0a4" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{pg.label}</p>
                      <p className="text-xs mt-0.5" style={{ color: "#7a8a7c" }}>{pg.desc}</p>
                    </div>
                    {isSelected && (
                      <div
                        className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                        style={{ background: "var(--color-warning)" }}
                      >
                        <i className="ri-check-line text-white text-[10px]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Navigation */}
          <div className="flex items-center justify-between mt-6 pt-5" style={{ borderTop: "1px solid #e0dbd0" }}>
            <div className="flex items-center gap-1.5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="rounded-full transition-all"
                  style={{
                    width: i === step ? "20px" : "6px",
                    height: "6px",
                    background: i <= step ? "var(--color-learn)" : "#e0dbd0",
                  }}
                />
              ))}
            </div>
            <div className="flex items-center gap-3">
              {step > 0 && (
                <button
                  onClick={() => setStep((s) => s - 1)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer whitespace-nowrap"
                  style={{ borderColor: "#e0dbd0", color: "#6b7c6e" }}
                >
                  <i className="ri-arrow-left-line text-xs" />
                  Back
                </button>
              )}
              {step < 2 ? (
                <button
                  onClick={() => setStep((s) => s + 1)}
                  disabled={!canAdvance}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-40"
                  style={{ background: "var(--color-learn)" }}
                >
                  Next
                  <i className="ri-arrow-right-line text-xs" />
                </button>
              ) : (
                <button
                  onClick={handleFinish}
                  disabled={!canAdvance || saving}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap disabled:opacity-40"
                  style={{ background: "var(--color-warning)" }}
                >
                  {saving ? (
                    <><i className="ri-loader-4-line animate-spin text-xs" />Setting up...</>
                  ) : (
                    <><i className="ri-rocket-2-line text-xs" />Let&apos;s go!</>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
