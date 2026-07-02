import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

// ── Forest & Earth tokens ─────────────────────────────────────────────────────
const T = {
  accent: "var(--color-learn)",
  accentHover: "color-mix(in srgb, var(--color-learn) 80%, black)",
  bg: "#f8f6f1",
  cardBg: "#ffffff",
  border: "#e0dbd0",
  text: "#1c2b1e",
  textMuted: "#6b7c6e",
  textFaint: "#a0b0a4",
};

// ── Step definitions ──────────────────────────────────────────────────────────

interface Step {
  id: string;
  icon: string;
  color: string;
  title: string;
  subtitle: string;
  body: string;
  cta: string;
  ctaIcon: string;
  route?: string;
  routeLabel?: string;
}

const STEPS_MEMBER: Step[] = [
  {
    id: "welcome",
    icon: "ri-home-3-line",
    color: "#4a8c5c",
    title: "Welcome home.",
    subtitle: "Home of Off-Grid · 3 quick steps",
    body: "You've found the place where off-grid members live. Here's what to do first — it takes about 3 minutes to get your system sized and your first wire diagram ready.",
    cta: "Show me",
    ctaIcon: "ri-arrow-right-line",
  },
  {
    id: "rig",
    icon: "ri-car-line",
    color: "#22c55e",
    title: "1. Create your rig",
    subtitle: "My Rigs · 30 seconds",
    body: "Name your build — van, camper, cabin, boat. Set your voltage (12V or 24V). That's it. Everything else — loads, components, wire diagrams — connects to this.",
    cta: "Create my rig now",
    ctaIcon: "ri-arrow-right-line",
    route: "/rigs",
    routeLabel: "Go to My Rigs →",
  },
  {
    id: "loads",
    icon: "ri-plug-line",
    color: "#06b6d4",
    title: "2. Add your loads",
    subtitle: "Load Planner · 2 minutes",
    body: "List every appliance — fridge, lights, laptop, water pump. We calculate your daily Wh, which sizes your battery, panels, and MPPT automatically. This is the most important step.",
    cta: "Open Load Planner",
    ctaIcon: "ri-arrow-right-line",
    route: "/rigs",
    routeLabel: "Open Load Planner →",
  },
  {
    id: "done",
    icon: "ri-check-double-line",
    color: "#22c55e",
    title: "You're set. Let's build.",
    subtitle: "Ready to go",
    body: "After loads, run the Component Wizard — it recommends your exact battery, panels, MPPT, and inverter, then generates your wire diagram and PDF. The community is there when you have questions.",
    cta: "Create my first rig",
    ctaIcon: "ri-arrow-right-line",
    route: "/rigs",
  },
];

const STEPS_GUEST: Step[] = [
  {
    id: "welcome",
    icon: "ri-home-3-line",
    color: "#4a8c5c",
    title: "Welcome home.",
    subtitle: "Home of Off-Grid",
    body: "You've found the place where off-grid members live. Vans, motorhomes, 4x4s, caravans — everything you need to plan, build, and live off-grid is right here.",
    cta: "Show me around",
    ctaIcon: "ri-arrow-right-line",
  },
  {
    id: "learn",
    icon: "ri-book-open-line",
    color: "#a78bfa",
    title: "Start here — understand before you build",
    subtitle: "Knowledge Base · Free",
    body: "The entire knowledge base is free — no account needed. Electrical 101 for beginners, a full technical Deep Dive, step-by-step How-To guides, Troubleshooting, FAQ, Glossary, and a Buyer's Guide.",
    cta: "Got it",
    ctaIcon: "ri-arrow-right-line",
    route: "/electrical-basics",
    routeLabel: "Start with Electrical 101 →",
  },
  {
    id: "tools",
    icon: "ri-tools-line",
    color: "#06b6d4",
    title: "Free tools — no account needed",
    subtitle: "Calculators & Checkers",
    body: "Load Planner, solar forecast, component wizard, cable & fuse sizer, panel checker, battery bank config — most tools work without signing up. Try them now.",
    cta: "Got it",
    ctaIcon: "ri-arrow-right-line",
    route: "/rigs",
    routeLabel: "Try Load Planner →",
  },
  {
    id: "community",
    icon: "ri-group-line",
    color: "#22c55e",
    title: "Real builders, real answers",
    subtitle: "Community · Real Builders",
    body: "Ask questions in Community Q&A, browse real builds for inspiration, and track component prices in the Price Tracker. No account needed to browse — just sign up to ask and share.",
    cta: "Got it",
    ctaIcon: "ri-arrow-right-line",
    route: "/community",
    routeLabel: "Browse Community Q&A →",
  },
  {
    id: "done",
    icon: "ri-rocket-2-line",
    color: "#f97316",
    title: "Join free — start building your system",
    subtitle: "Scout Plan · Free to start",
    body: "The Scout plan is completely free — create your build, run Load Planner, use the tools, and join the community. No credit card, no time limit. Sign up and start building.",
    cta: "Create Free Account",
    ctaIcon: "ri-arrow-right-line",
    route: "/auth",
  },
];

// ── Props ─────────────────────────────────────────────────────────────────────

interface OnboardingModalProps {
  /** Force the modal open in guest mode (no login required) */
  guestMode?: boolean;
  /** Called when the modal closes in guest mode */
  onGuestClose?: () => void;
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function OnboardingModal({ guestMode = false, onGuestClose }: OnboardingModalProps) {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const [animating, setAnimating] = useState(false);

  // Member mode — auto-show if onboarding not completed
  useEffect(() => {
    if (guestMode) return;
    if (!user || !profile) return;
    // Skip onboarding tour entirely if user already has rigs or completed the wizard
    // This handles users whose onboarding_completed flag was never set when their rig was created
    const hasRigs =
      (profile.rig_count ?? 0) > 0 ||
      (profile.active_rig_id && profile.active_rig_id.length > 0) ||
      ((profile.wizard_completed_systems as string[] | null)?.length ?? 0) > 0 ||
      (profile.wizard_completed_rigs as string[] | null)?.length > 0;
    if (hasRigs) return;
    if (!profile.onboarding_completed) {
      const t = setTimeout(() => setVisible(true), 1200);
      return () => clearTimeout(t);
    }
  }, [user, profile, guestMode]);

  // Guest mode — show immediately when prop is set
  useEffect(() => {
    if (guestMode) {
      setStep(0);
      setVisible(true);
    }
  }, [guestMode]);

  const steps = guestMode || !user ? STEPS_GUEST : STEPS_MEMBER;

  // Mark tour as seen in Supabase — called as soon as the user interacts
  // (advances past step 0 or closes). This way the tour never re-fires even
  // if the user hasn't built a setup yet. The profile dashboard handles the
  // "getting started" nudge from that point on.
  const markTourSeen = () => {
    if (guestMode || !user) return;
    supabase
      .from("profiles")
      .update({ onboarding_completed: true })
      .eq("id", user.id)
      .then(() => {});
  };

  const dismiss = (goToRoute?: string) => {
    setVisible(false);
    setStep(0);

    if (guestMode) {
      onGuestClose?.();
      if (goToRoute) navigate(goToRoute);
      return;
    }

    markTourSeen();
    if (goToRoute) navigate(goToRoute);
  };

  const goNext = () => {
    const isLast = step >= steps.length - 1;
    if (isLast) {
      dismiss(steps[step].route);
      return;
    }
    // Mark tour seen as soon as they advance past the welcome step
    if (step === 0) markTourSeen();
    setAnimating(true);
    setTimeout(() => { setStep((s) => s + 1); setAnimating(false); }, 180);
  };

  const goTo = (i: number) => {
    if (i === step) return;
    setAnimating(true);
    setTimeout(() => { setStep(i); setAnimating(false); }, 180);
  };

  if (!visible) return null;

  const current = steps[step];
  const isLast = step === steps.length - 1;

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 backdrop-blur-sm"
        style={{ background: "rgba(28,43,30,0.6)" }}
        onClick={() => dismiss()}
      />

      {/* Modal */}
      <div
        className="relative z-10 w-full max-w-lg rounded-2xl overflow-hidden"
        style={{ background: T.cardBg, border: `1px solid ${T.border}` }}
      >
        {/* Progress bar */}
        <div className="h-1" style={{ background: T.border }}>
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${((step + 1) / steps.length) * 100}%`, backgroundColor: T.accent }}
          />
        </div>

        {/* Close */}
        <button
          onClick={() => dismiss()}
          className="absolute top-4 right-4 w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer z-10"
          style={{ color: T.textFaint }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `${T.accent}08`; (e.currentTarget as HTMLElement).style.color = T.text; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; (e.currentTarget as HTMLElement).style.color = T.textFaint; }}
        >
          <i className="ri-close-line text-base" />
        </button>

        {/* Guest badge */}
        {guestMode && (
          <div className="absolute top-4 left-4 z-10">
            <span
              className="text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full"
              style={{ background: `${T.accent}10`, color: T.accent, border: `1px solid ${T.accent}20` }}
            >
              Guest Preview
            </span>
          </div>
        )}

        {/* Content */}
        <div
          className="px-8 py-8 transition-opacity duration-180"
          style={{ opacity: animating ? 0 : 1 }}
        >
          {/* Icon */}
          <div
            className="w-14 h-14 flex items-center justify-center rounded-2xl mb-5 border"
            style={{ backgroundColor: `${current.color}12`, borderColor: `${current.color}25` }}
          >
            <i className={`${current.icon} text-2xl`} style={{ color: current.color }} />
          </div>

          {/* Step label */}
          <p
            className="text-[10px] font-black uppercase tracking-widest mb-2"
            style={{ color: T.accent }}
          >
            {current.subtitle}
          </p>

          {/* Title */}
          <h2 className="text-xl font-extrabold mb-3 leading-tight" style={{ color: T.text }}>
            {current.title}
          </h2>

          {/* Body */}
          <p className="text-sm leading-relaxed mb-6" style={{ color: T.textMuted }}>
            {current.body}
          </p>

          {/* Route shortcut */}
          {current.route && !isLast && (
            <button
              onClick={() => { dismiss(current.route); }}
              className="flex items-center gap-2 text-xs font-semibold mb-6 transition-colors cursor-pointer"
              style={{ color: T.accent }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.7"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
            >
              <i className="ri-external-link-line text-[10px]" />
              {current.routeLabel}
            </button>
          )}

          {/* Step dots */}
          <div className="flex items-center gap-1.5 mb-6 flex-wrap">
            {steps.map((_, i) => (
              <button
                key={i}
                onClick={() => goTo(i)}
                className="transition-all cursor-pointer rounded-full flex-shrink-0"
                style={{
                  width: i === step ? "20px" : "6px",
                  height: "6px",
                  backgroundColor: i === step
                    ? T.accent
                    : i < step
                    ? `${T.accent}40`
                    : T.border,
                }}
              />
            ))}
            <span className="text-[9px] ml-1" style={{ color: T.textFaint }}>{step + 1} / {steps.length}</span>
          </div>

          {/* CTA */}
          <div className="flex items-center gap-3">
            <button
              onClick={goNext}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all cursor-pointer whitespace-nowrap"
              style={{ background: T.accent }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = T.accentHover; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = T.accent; }}
            >
              {current.cta}
              <i className={`${current.ctaIcon} text-sm`} />
            </button>
            {!isLast && (
              <button
                onClick={() => dismiss()}
                className="text-xs transition-colors cursor-pointer whitespace-nowrap"
                style={{ color: T.textFaint }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = T.textMuted; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = T.textFaint; }}
              >
                Skip tour
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
