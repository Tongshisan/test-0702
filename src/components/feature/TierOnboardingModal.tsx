/**
 * TierOnboardingModal — Tier-specific first-run experience
 *
 * Each tier gets a distinct onboarding flow that surfaces the most relevant
 * features for their tier level. Shown once per tier change (not on every login).
 *
 * STORAGE_KEY stores an object: { lastSeenTier: string | null, seenAt: string | null }
 * Only shows when the user's current tier differs from lastSeenTier.
 */

import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useUserTier } from "@/hooks/useUserTier";
import { useAnalytics } from "@/hooks/useAnalytics";

interface Step {
  title: string;
  body: string;
  icon: string;
  iconColor: string;
  cta: { label: string; to: string };
  tip?: string;
}

const FLOWS: Record<string, Step[]> = {
  scout: [
    {
      title: "Welcome, Scout",
      body: "Start by calculating your energy needs. Add every appliance you plan to run — fridge, lights, inverter, phone chargers — and get your true daily Wh budget.",
      icon: "ri-plug-2-line",
      iconColor: "#38bdf8",
      cta: { label: "Open Load Planner", to: "/rigs" },
      tip: "Tip: Start with your 3 biggest loads. The rest you can add later.",
    },
    {
      title: "Save Your Load Profile",
      body: "Once your loads look right, save them as a profile. You can create different profiles for summer vs winter, or van vs cabin.",
      icon: "ri-save-3-line",
      iconColor: "var(--color-success)",
      cta: { label: "Save Profile", to: "/rigs" },
      tip: "Scouts get 1 saved profile. Upgrade to Builder for 5.",
    },
    {
      title: "Explore the Basics",
      body: "Head to Electrical 101 for a plain-English walkthrough of voltage, amps, watts, and how they all fit together in your system.",
      icon: "ri-book-open-line",
      iconColor: "#1a5c3a",
      cta: { label: "Start Learning", to: "/electrical-basics" },
    },
  ],
  builder: [
    {
      title: "Welcome, Builder",
      body: "You now have access to the Component Wizard. Answer 5 questions about your setup and get exact battery, panel, MPPT and inverter recommendations.",
      icon: "ri-cpu-line",
      iconColor: "var(--color-warning)",
      cta: { label: "Launch Component Wizard", to: "/components" },
      tip: "Pro tip: Run the Load Planner first so the wizard has your daily Wh figure.",
    },
    {
      title: "Create Your First Rig",
      body: "A rig is your complete off-grid system record — battery, solar, inverter, loads, and everything in between. Set one up in under 2 minutes.",
      icon: "ri-tools-line",
      iconColor: "#1a5c3a",
      cta: { label: "Create a Rig", to: "/new-rig" },
      tip: "Builders can save up to 5 rigs. Vanlifers get unlimited.",
    },
    {
      title: "Build Your Wire Diagram",
      body: "Generate a professional wiring diagram for your system. Visualise every connection, fuse, and cable run before you pick up a crimper.",
      icon: "ri-git-branch-line",
      iconColor: "#a78bfa",
      cta: { label: "Start Wiring Diagram", to: "/installation" },
    },
  ],
  traveller: [
    {
      title: "Welcome, Traveller",
      body: "Connect your Victron, Renogy or other monitoring device to see real-time battery SOC, solar yield, and load data from anywhere.",
      icon: "ri-wifi-line",
      iconColor: "var(--color-success)",
      cta: { label: "Connect Monitoring", to: "/monitoring-connect" },
      tip: "Don't have a monitor yet? The Monitoring Selector will recommend the best one for your setup.",
    },
    {
      title: "Plan Your First Trip",
      body: "Enter your destination and trip duration. Trip Mode fetches real sun hours for that location and tells you if your battery will last.",
      icon: "ri-road-map-line",
      iconColor: "#e8a020",
      cta: { label: "Try Trip Mode", to: "/trip-mode" },
      tip: "Travellers get unlimited trip planning. Save every route and compare them later.",
    },
    {
      title: "Find Campsites",
      body: "Discover campsites scored by solar potential, facilities, and legal status. Filter by what matters to you — shower, pet-friendly, or epic views.",
      icon: "ri-tent-line",
      iconColor: "var(--color-warning)",
      cta: { label: "Find Campsites", to: "/campsites" },
    },
  ],
  vanlifer: [
    {
      title: "Welcome to Vanlifer",
      body: "You now have access to every premium feature on the platform. AI trip debriefs, convoy mode, unlimited systems, priority Watt queue, and more.",
      icon: "ri-vip-crown-line",
      iconColor: "var(--color-warning-alt)",
      cta: { label: "Explore Features", to: "/learn-hub" },
      tip: "Your Morning Briefing Pro is waiting — a personalised daily digest of weather, solar and trip intel.",
    },
    {
      title: "Unlimited Everything",
      body: "Unlimited systems, trips, location profiles, and journal entries. No caps, no limits — this is your full-time rig life platform.",
      icon: "ri-infinity-line",
      iconColor: "var(--color-warning)",
      cta: { label: "Add Your Rig", to: "/new-rig" },
    },
    {
      title: "Priority Watt Access",
      body: "Jump to the front of the AI queue. Your questions get answered first, every time. No limits, no throttling.",
      icon: "ri-flashlight-line",
      iconColor: "#a78bfa",
      cta: { label: "Ask Watt", to: "/watt" },
    },
  ],
  fleet: [
    {
      title: "Welcome, Fleet Manager",
      body: "Manage multiple rigs from a single dashboard. Switch between vehicles, see aggregated health scores, and monitor your entire fleet at a glance.",
      icon: "ri-stack-line",
      iconColor: "#1e6b7a",
      cta: { label: "View Fleet Dashboard", to: "/fleet" },
      tip: "Fleet tier includes white-label PDF reports for your clients.",
    },
    {
      title: "Team Management",
      body: "Invite team members with role-based access. Viewers see data, managers can edit, admins control everything.",
      icon: "ri-team-line",
      iconColor: "var(--color-success)",
      cta: { label: "Invite Team", to: "/fleet?tab=team" },
    },
    {
      title: "Shared Component Library",
      body: "Build a shared library of components across your fleet. Update once, apply everywhere. Perfect for standardising installs.",
      icon: "ri-database-2-line",
      iconColor: "#8b5cf6",
      cta: { label: "Build Library", to: "/fleet?tab=components" },
    },
  ],
};

const STORAGE_KEY = "offgrid_tier_onboarding_seen";
const SESSION_KEY = "offgrid_tier_onboarding_session_open";

interface SeenState {
  lastSeenTier: string | null;
  seenAt: string | null;
  dismissedAt: string | null;
}

function readSeenState(): SeenState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { lastSeenTier: null, seenAt: null, dismissedAt: null };
    const parsed = JSON.parse(raw);
    return {
      lastSeenTier: parsed.lastSeenTier ?? null,
      seenAt: parsed.seenAt ?? null,
      dismissedAt: parsed.dismissedAt ?? null,
    };
  } catch {
    return { lastSeenTier: null, seenAt: null, dismissedAt: null };
  }
}

function writeSeenState(tier: string, dismissed = false): void {
  try {
    const existing = readSeenState();
    const payload: SeenState = {
      lastSeenTier: tier,
      seenAt: existing.seenAt ?? new Date().toISOString(),
      dismissedAt: dismissed ? new Date().toISOString() : existing.dismissedAt,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch { /* ignore */ }
}

/** Check if user dismissed this tier within the last 30 days */
function wasRecentlyDismissed(tier: string): boolean {
  const seen = readSeenState();
  if (seen.lastSeenTier !== tier) return false;
  if (!seen.dismissedAt) return false;
  const dismissedMs = new Date(seen.dismissedAt).getTime();
  const nowMs = Date.now();
  const daysSince = (nowMs - dismissedMs) / 86400000;
  return daysSince < 30;
}

/** Check if already opened in this browser session (survives refresh but not new tab) */
function isAlreadyOpenThisSession(): boolean {
  try {
    return sessionStorage.getItem(SESSION_KEY) === "1";
  } catch {
    return false;
  }
}

function markOpenThisSession(): void {
  try {
    sessionStorage.setItem(SESSION_KEY, "1");
  } catch { /* ignore */ }
}

export default function TierOnboardingModal() {
  const { user } = useAuth();
  const { tier, isLoading } = useUserTier();
  const navigate = useNavigate();
  const { trackFeature } = useAnalytics();

  const [open, setOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [stableTier, setStableTier] = useState<string | null>(null);
  const stableTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce tier changes to prevent "Scout" flash before webhook updates role to vanlifer
  useEffect(() => {
    if (stableTimerRef.current) clearTimeout(stableTimerRef.current);
    if (!tier || isLoading) {
      setStableTier(null);
      return;
    }
    stableTimerRef.current = setTimeout(() => {
      setStableTier(tier);
    }, 800);
    return () => { if (stableTimerRef.current) clearTimeout(stableTimerRef.current); };
  }, [tier, isLoading]);

  useEffect(() => {
    if (isLoading || !stableTier || !user) return;

    // Already opened this session? Don't show again (handles 429 retry reloads)
    if (isAlreadyOpenThisSession()) return;

    const seen = readSeenState();

    // Case 1: This exact tier was already seen AND not recently dismissed → skip
    const shouldShow =
      seen.lastSeenTier !== stableTier ||     // New tier since last time
      !wasRecentlyDismissed(stableTier);     // Or dismissed >30 days ago

    if (shouldShow) {
      markOpenThisSession();
      setOpen(true);
      trackFeature("tier_onboarding_shown", stableTier);
    }
  }, [stableTier, isLoading, user, trackFeature]);

  const flow = stableTier ? (FLOWS[stableTier] ?? FLOWS.scout) : [];
  const step = flow[stepIndex];
  const isLast = stepIndex >= flow.length - 1;

  if (!open || !step) return null;

  const handleNext = () => {
    if (isLast) {
      handleClose(false);
    } else {
      setStepIndex((i) => i + 1);
    }
  };

  const handleClose = (dismissed = true) => {
    setOpen(false);
    if (stableTier) {
      writeSeenState(stableTier, dismissed);
    }
    trackFeature(dismissed ? "tier_onboarding_completed" : "tier_onboarding_skipped", stableTier ?? "unknown");
  };

  const handleSkip = () => {
    handleClose(true);
    trackFeature("tier_onboarding_skipped", stableTier ?? "unknown");
  };

  const handleCTA = () => {
    handleClose(false);
    navigate(step.cta.to);
    trackFeature("tier_onboarding_cta_clicked", `${stableTier ?? "unknown"}_${step.cta.label}`);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 55%, transparent)", backdropFilter: "blur(8px)" }} onClick={(e) => { if (e.target === e.currentTarget) handleSkip(); }}>
      <div className="w-full max-w-lg rounded-3xl overflow-hidden" style={{ background: "#fff", maxHeight: "85vh", overflowY: "auto" }}>
        {/* Progress */}
        <div className="flex items-center gap-1 px-6 pt-5">
          {flow.map((_, i) => (
            <div key={i} className="h-1 flex-1 rounded-full transition-all" style={{ background: i <= stepIndex ? "var(--color-learn)" : "#e0dbd0" }} />
          ))}
        </div>

        {/* Header */}
        <div className="px-6 pt-5 pb-2">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: `${step.iconColor}12` }}>
              <i className={`${step.icon} text-xl`} style={{ color: step.iconColor }} />
            </div>
            <div className="flex-1">
              <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{step.title}</p>
            </div>
            <button onClick={handleSkip} className="w-8 h-8 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0" style={{ background: "#f0ece4" }}>
              <i className="ri-close-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-3">
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{step.body}</p>
          {step.tip && (
            <div className="flex items-start gap-2 mt-4 px-3 py-2.5 rounded-xl" style={{ background: "rgba(30,108,122,0.06)", border: "1px solid rgba(30,108,122,0.15)" }}>
              <i className="ri-lightbulb-line text-xs mt-0.5" style={{ color: "var(--color-learn)" }} />
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{step.tip}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 pt-2 flex items-center gap-3">
          <button
            onClick={handleCTA}
            className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-learn)" }}
          >
            {step.cta.label}
            <i className="ri-arrow-right-line" />
          </button>
          <button
            onClick={handleNext}
            className="px-5 py-3 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
            style={{ background: "#f0ece4", color: "#6b7c6e" }}
          >
            {isLast ? "Done" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}