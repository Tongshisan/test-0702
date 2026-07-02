/**
 * NewRigPage — The full /new-rig flow
 *
 * Supports two modes:
 *   1. Fresh creation (default)
 *   2. Edit existing rig via ?editSystemId=xxx&entryStep=components (skips to specific step)
 */

import { useState, useCallback, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "@/contexts/ToastContext";
import { hapticManager } from "@/lib/hapticManager";
import PageShell from "@/components/feature/PageShell";
import NewRigWizard from "@/components/feature/NewRigWizard";
import HaveSelector, { type HaveType } from "./components/HaveSelector";
import GoalSelector, { type GoalOption } from "./components/GoalSelector";
import BridgePage from "./components/BridgePage";
import { StandaloneHelpTab, WIZARD_HELP_CONTENT } from "@/components/feature/wizard/WizardHelpTab";
import type { NewRigStep } from "@/components/feature/NewRigWizard";
import type { OffGridSystem } from "@/lib/systemData";
import { loadAllSystemsAsync } from "@/lib/systemData";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { useAuth } from "@/contexts/AuthContext";
import { useDraftRig } from "@/hooks/useDraftRig";
import { useActiveRig } from "@/hooks/useActiveRig";
import type { WizardIntent } from "@/lib/wizardIntentCopy";
import { useWizardAnalytics } from "@/hooks/useWizardAnalytics";

type PageStage = "have" | "goal" | "bridge" | "wizard";

/** Intent → post-wizard destination for new/guest users */
const INTENT_DESTINATIONS: Record<WizardIntent, string> = {
  plan_from_scratch: "/rigs",
  build_new_rig: "/rigs",
  already_have_gear: "/rigs",
  upgrade_existing: "/rigs",
  prebuilt_kit: "/rigs",
  plan_trip: "/trip-planner",
  get_help: "/diagnose",
};

/** Stash intent banner acknowledgement */
function markIntentAck(rigId: string) {
  try {
    localStorage.setItem(`offgrid_intent_ack_${rigId}`, Date.now().toString());
  } catch { /* noop */ }
}

export default function NewRigPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { loadDraft, deleteDraft } = useDraftRig();
  const { allRigs } = useActiveRig();
  const { trackWizardExitPath, trackGoalSelectorSkipped, trackBridgePageAbandoned } = useWizardAnalytics();

  // Existing users skip GoalSelector — they already know what they want
  const isExistingUser = allRigs.length > 0;
  // Power users (3+ rigs) skip BridgePage too — straight to wizard
  const isPowerUser = allRigs.length >= 3;

  const [stage, setStage] = useState<PageStage>("have");
  const [haveType, setHaveType] = useState<HaveType | null>(null);
  const [selectedGoal, setSelectedGoal] = useState<GoalOption | null>(null);

  // Draft resume detection — surfaced before the entry funnel
  const [draftInfo, setDraftInfo] = useState<{
    step: string;
    savedAt: string;
    mode: string;
    selectedType: string | null;
  } | null>(null);

  // Edit-mode support via URL params
  const editSystemId = searchParams.get("editSystemId");
  const entryStepParam = searchParams.get("entryStep") as NewRigStep | null;
  const modeParam = searchParams.get("mode") as "plan" | "gear" | "prebuilt" | null;
  const [editSystem, setEditSystem] = useState<OffGridSystem | null>(null);
  const [editLoading, setEditLoading] = useState(!!editSystemId);

  // Skip entry funnel when mode is passed via URL (e.g. Browse Components First)
  useEffect(() => {
    if (!modeParam || selectedGoal) return;
    const goal = GOAL_BY_MODE[modeParam];
    if (goal) {
      setSelectedGoal(goal);
      setHaveType(HAVE_BY_MODE[modeParam] ?? "nothing");
      setStage("wizard");
    }
  }, [modeParam, selectedGoal]);

  // Load existing system when editSystemId param is present
  useEffect(() => {
    if (!editSystemId) return;
    setEditLoading(true);
    loadAllSystemsAsync(user?.id ?? null).then((systems) => {
      const found = systems.find((s) => s.id === editSystemId) ?? null;
      setEditSystem(found);
      if (found) {
        // Skip the entry flow and go straight to wizard
        setStage("wizard");
        // Pick a mode based on rig origin
        setSelectedGoal({
          id: "build_new_rig",
          label: "Edit existing rig",
          icon: "ri-pencil-line",
          mode: found.rigOrigin === "prebuilt" ? "prebuilt" : found.rigOrigin === "gear" ? "gear" : "plan",
          intent: "build_new_rig",
          description: "Edit your existing rig configuration",
        } as GoalOption);
      }
      setEditLoading(false);
    }).catch(() => setEditLoading(false));
  }, [editSystemId, user?.id]);

  // Detect unfinished wizard drafts on mount — show resume card before the funnel
  useEffect(() => {
    if (editSystemId) return;
    const detect = async () => {
      let draft = null;
      if (user) {
        draft = await loadDraft();
      } else {
        try {
          const raw = localStorage.getItem("offgrid_guest_wizard_draft");
          if (raw) draft = JSON.parse(raw);
        } catch { /* noop */ }
      }
      if (draft && draft.step && draft.step !== "saving" && draft.step !== "outcome") {
        setDraftInfo({
          step: draft.step,
          savedAt: draft.savedAt || new Date().toISOString(),
          mode: draft.mode || "plan",
          selectedType: draft.selectedType || null,
        });
      }
    };
    detect();
  }, [editSystemId, user, loadDraft]);

  const handleHaveSelect = useCallback((have: HaveType) => {
    if (have === "factory_built") {
      showToast("Factory-built rig import is coming soon — we're validating community specs first", "info");
      return;
    }
    hapticManager.trigger("pageTransition");
    setHaveType(have);

    if (isExistingUser) {
      // Existing user — pick a default goal based on haveType and skip the GoalSelector
      const defaultGoal = EXISTING_USER_DEFAULT_GOALS[have];
      if (defaultGoal) {
        trackGoalSelectorSkipped(have, defaultGoal.id);
        setSelectedGoal(defaultGoal);
        if (isPowerUser) {
          // Power user (3+ rigs) — skip BridgePage entirely, go straight to wizard
          setStage("wizard");
        } else {
          setStage("bridge");
        }
      } else {
        setStage("goal");
      }
    } else {
      setStage("goal");
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [isExistingUser, trackGoalSelectorSkipped, showToast]);

  const handleGoalSelect = useCallback((goal: GoalOption) => {
    hapticManager.trigger("pageTransition");
    setSelectedGoal(goal);
    setStage("bridge");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleBridgeStart = useCallback(() => {
    hapticManager.trigger("pageTransition");
    setStage("wizard");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleComplete = useCallback((newRigId?: string) => {
    const intent = selectedGoal?.intent as WizardIntent | undefined;
    const existingUser = allRigs.length > 0;

    if (existingUser) {
      // Existing user → dashboard with intent banner
      const params = new URLSearchParams();
      if (intent) params.set("intentBanner", intent);
      if (newRigId) params.set("rigId", newRigId);
      const dest = `/?${params.toString()}`;
      trackWizardExitPath(dest, intent, true);
      // Use replace:true so back button goes to pre-wizard state, not wizard last step
      navigate(dest, { replace: true });
    } else {
      // New user → always land at / with banner (not direct tool routing)
      const params = new URLSearchParams();
      if (intent) params.set("intentBanner", intent);
      if (newRigId) params.set("rigId", newRigId);
      const dest = `/?${params.toString()}`;
      trackWizardExitPath(dest, intent, false);
      navigate(dest, { replace: true });
    }
  }, [navigate, selectedGoal?.intent, allRigs.length, trackWizardExitPath]);

  const handleResumeDraft = useCallback(() => {
    if (!draftInfo) return;
    const have = HAVE_BY_MODE[draftInfo.mode] ?? "nothing";
    const goal = GOAL_BY_MODE[draftInfo.mode];
    if (!goal) return;
    setHaveType(have);
    setSelectedGoal(goal);
    setStage("wizard");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [draftInfo]);

  const handleDiscardDraft = useCallback(async () => {
    if (user) {
      await deleteDraft();
    }
    try {
      localStorage.removeItem("offgrid_guest_wizard_draft");
    } catch { /* noop */ }
    setDraftInfo(null);
  }, [user, deleteDraft]);

  // Loading existing system
  if (editLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--color-surface)" }}>
        <i className="ri-loader-4-line text-3xl animate-spin" style={{ color: "var(--color-ink-faint)" }} />
      </div>
    );
  }

  // Wizard — full screen, no chrome
  if (stage === "wizard" && selectedGoal) {
    return (
      <PageShell
        seoTitle="Create a New Rig — Off-Grid Solar Sizer"
        seoDescription="Start your off-grid rig from scratch, log existing gear, or import a prebuilt factory spec."
        seoKeywords="new rig, create solar system, off-grid setup, van solar, prebuilt import"
        canonical="/new-rig"
        showFooter={false}
        contentPadding="py-0"
        fullWidth
      >
        <NewRigWizard
          onComplete={handleComplete}
          initialMode={selectedGoal.mode}
          initialIntent={selectedGoal.intent}
          haveType={haveType}
          existingSystem={editSystem}
          entryStep={entryStepParam}
          onBackToEntry={() => {
            if (editSystemId) {
              navigate(-1);
            } else {
              setStage("bridge");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }
          }}
        />
      </PageShell>
    );
  }

  // Entry flow — centered, clean
  return (
    <PageShell
      seoTitle="Create a New Rig — Off-Grid Solar Sizer"
      seoDescription="Start your off-grid rig from scratch, log existing gear, or import a prebuilt factory spec."
      seoKeywords="new rig, create solar system, off-grid setup, van solar, prebuilt import"
      canonical="/new-rig"
      showFooter={false}
      contentPadding="py-0"
      fullWidth
    >
      <div className="min-h-screen relative" style={{ background: "var(--color-surface)" }}>
        {/* Ambient blobs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div
            className="absolute top-0 left-0 w-[500px] h-[500px] rounded-full pointer-events-none -translate-x-1/3 -translate-y-1/3"
            style={{
              background:
                "radial-gradient(circle, color-mix(in srgb, var(--color-learn) 10%, transparent) 0%, transparent 65%)",
            }}
          />
          <div
            className="absolute bottom-0 right-0 w-[600px] h-[600px] rounded-full pointer-events-none translate-x-1/4 translate-y-1/4"
            style={{
              background:
                "radial-gradient(circle, color-mix(in srgb, var(--color-build) 8%, transparent) 0%, transparent 60%)",
            }}
          />
        </div>

        {/* Step indicator */}
        <div className="relative z-10 flex justify-center pt-6">
          <StepIndicator stage={stage} skipGoal={isExistingUser} />
        </div>

        {/* Content */}
        <div className="relative z-10">
          {stage === "have" && (
            <>
              {/* Permanent help tab for entry step */}
              <StandaloneHelpTab content={WIZARD_HELP_CONTENT("triad")} />
              {draftInfo && (
                <div className="w-full max-w-3xl mx-auto px-4 md:px-6 pt-6 pb-2">
                  <div
                    className="rounded-2xl border overflow-hidden"
                    style={{ background: "var(--color-card)", borderColor: "color-mix(in srgb, var(--color-learn) 19%, transparent)" }}
                  >
                    {/* Coloured header bar */}
                    <div className="px-5 py-3 flex items-center gap-3" style={{ background: "color-mix(in srgb, var(--color-learn) 7%, transparent)" }}>
                      <div
                        className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
                        style={{ background: "color-mix(in srgb, var(--color-learn) 9%, transparent)" }}
                      >
                        <i className="ri-history-line text-sm" style={{ color: "var(--color-learn)" }} />
                      </div>
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                        {draftInfo.selectedType
                          ? `You were building a ${SYSTEM_TYPE_META[draftInfo.selectedType]?.label.split(" / ")[0] ?? "new"} rig`
                          : "You have an unfinished build"}
                      </p>
                      {draftInfo.savedAt && (
                        <span className="ml-auto text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                          {formatRelativeTime(draftInfo.savedAt)}
                        </span>
                      )}
                    </div>
                    {/* Context body */}
                    <div className="px-5 py-4">
                      <p className="text-xs leading-relaxed mb-1" style={{ color: "var(--color-ink-muted)" }}>
                        You got to the{" "}
                        <strong style={{ color: "var(--color-ink)" }}>
                          {WIZARD_STEP_LABELS[draftInfo.step] ?? draftInfo.step}
                        </strong>{" "}
                        step. Your location, loads, and gear are all saved — pick up exactly where you left off.
                      </p>
                      <p className="text-[10px] mb-4" style={{ color: "var(--color-ink-faint)" }}>
                        Would you like to continue where you left off, or start fresh?
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          onClick={handleResumeDraft}
                          className="px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer transition-all hover:opacity-90 whitespace-nowrap"
                          style={{ background: "var(--color-learn)" }}
                        >
                          <i className="ri-arrow-right-circle-line mr-1" />
                          Continue where I left off
                        </button>
                        <button
                          onClick={handleDiscardDraft}
                          className="px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-all hover:opacity-80 whitespace-nowrap border"
                          style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}
                        >
                          Start fresh
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              <HaveSelector onSelect={handleHaveSelect} />
            </>
          )}
          {stage === "goal" && haveType && (
            <>
              {/* Permanent help tab for goal step */}
              <StandaloneHelpTab content={WIZARD_HELP_CONTENT("triad")} />
              <GoalSelector
                haveType={haveType}
                onSelect={handleGoalSelect}
                onBack={() => {
                  setStage("have");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            </>
          )}
          {stage === "bridge" && selectedGoal && haveType && (
            <BridgePage
              goal={selectedGoal}
              haveType={haveType}
              onStart={handleBridgeStart}
              isExistingUser={isExistingUser}
              allRigsCount={allRigs.length}
              onBack={() => {
                if (isExistingUser) {
                  setStage("have");
                } else {
                  setStage("goal");
                }
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
        </div>
      </div>
    </PageShell>
  );
}

/* ── Default goals for existing users (skip GoalSelector) ──────── */
const EXISTING_USER_DEFAULT_GOALS: Record<HaveType, GoalOption> = {
  nothing: {
    id: "design",
    icon: "ri-ruler-line",
    color: "var(--color-learn)",
    title: "Design my system",
    desc: "Tell us what you want to power and we\u2019ll size it for you.",
    whyCapture: "We need your loads and location to calculate exactly how much battery and solar you need.",
    image: "",
    mode: "plan",
    intent: "plan_from_scratch",
  },
  some_gear: {
    id: "check_compat",
    icon: "ri-shield-check-line",
    color: "var(--color-learn)",
    title: "Check if it all works together",
    desc: "Log your exact gear \u2014 we\u2019ll flag anything that doesn\u2019t play nice.",
    whyCapture: "Exact models let us check known compatibility issues.",
    image: "",
    mode: "gear",
    intent: "already_have_gear",
  },
  factory_built: {
    id: "verify_spec",
    icon: "ri-file-list-3-line",
    color: "var(--color-build)",
    title: "Verify the factory spec",
    desc: "Import the known factory electrical spec for your brand and model.",
    whyCapture: "Factory specs are often wrong or incomplete.",
    image: "",
    mode: "prebuilt",
    intent: "prebuilt_kit",
  },
  fully_built: {
    id: "log_monitor",
    icon: "ri-dashboard-line",
    color: "var(--color-learn)",
    title: "Log it for monitoring",
    desc: "Record your system so our tools can give you smart advice.",
    whyCapture: "Logging your exact gear unlocks everything \u2014 trip planning, solar forecasting, maintenance reminders.",
    image: "",
    mode: "gear",
    intent: "already_have_gear",
  },
};

/* ── Step indicator ─────────────────────────────────────────────── */
function StepIndicator({ stage, skipGoal }: { stage: PageStage; skipGoal: boolean }) {
  const steps = skipGoal
    ? [
        { key: "have", label: "What you have" },
        { key: "bridge", label: "Your plan" },
        { key: "wizard", label: "Build your rig" },
      ]
    : [
        { key: "have", label: "What you have" },
        { key: "goal", label: "Your goal" },
        { key: "bridge", label: "Your plan" },
        { key: "wizard", label: "Build your rig" },
      ];

  // Map bridge/wizard to correct index when goal is skipped
  const mappedStage = skipGoal && stage === "bridge" ? "bridge" : stage;
  const activeIdx = steps.findIndex((s) => s.key === mappedStage);

  return (
    <div className="flex items-center gap-2">
      {steps.map((step, i) => {
        const isDone = i < activeIdx;
        const isActive = i === activeIdx;
        return (
          <div key={step.key} className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <div
                className="w-6 h-6 flex items-center justify-center rounded-full text-[10px] font-black transition-all duration-300"
                style={{
                  background: isDone || isActive ? "var(--color-learn)" : "var(--color-border)",
                  color: isDone || isActive ? "white" : "var(--color-ink-faint)",
                }}
              >
                {isDone ? <i className="ri-check-line text-[10px]" /> : i + 1}
              </div>
              <span
                className="text-[11px] font-bold hidden sm:block"
                style={{
                  color: isActive ? "var(--color-learn)" : isDone ? "var(--color-ink-faint)" : "var(--color-ink-faint)",
                }}
              >
                {step.label}
              </span>
            </div>
            {i < steps.length - 1 && (
              <div
                className="w-6 h-px transition-all duration-300"
                style={{ background: isDone ? "var(--color-learn)" : "var(--color-border)" }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ── Draft resume helpers ───────────────────────────────────────── */
const WIZARD_STEP_LABELS: Record<string, string> = {
  location: "choosing your travel region",
  season: "setting travel seasons",
  rigType: "picking your rig type",
  pluggedIn: "selecting your electrical loads",
  rigComponents: "configuring rig components",
  components: "configuring components",
  brand: "choosing your manufacturer",
  model: "choosing your model",
  confirmSpec: "confirming factory spec",
  outcome: "reviewing your design",
  saving: "saving your rig",
};

const HAVE_BY_MODE: Record<string, HaveType> = {
  plan: "nothing",
  gear: "some_gear",
  prebuilt: "factory_built",
};

const GOAL_BY_MODE: Record<string, GoalOption> = {
  plan: {
    id: "build_new_rig",
    label: "Build a new rig",
    icon: "ri-tools-line",
    mode: "plan",
    intent: "build_new_rig",
    description: "Continue your system design",
  } as GoalOption,
  gear: {
    id: "already_have_gear",
    label: "Continue with your gear",
    icon: "ri-tools-line",
    mode: "gear",
    intent: "already_have_gear",
    description: "Check compatibility and find gaps",
  } as GoalOption,
  prebuilt: {
    id: "prebuilt_kit",
    label: "Continue factory import",
    icon: "ri-roadster-line",
    mode: "prebuilt",
    intent: "prebuilt_kit",
    description: "Verify your factory spec",
  } as GoalOption,
};

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (minutes < 2) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 2) return "1h ago";
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}