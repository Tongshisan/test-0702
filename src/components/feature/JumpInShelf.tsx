/**
 * JumpInShelf — post-onboarding contextual action shelf
 *
 * Slides up from the bottom after the splash onboarding wizard completes.
 * Shows 4 personalised action cards based on build type + stage answers.
 * Dismissable. Stored in sessionStorage so it only shows once per session.
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { loadOnboardingData } from "@/components/feature/SetupOnboardingWizard";
import { usePalette } from "@/hooks/usePalette";

const SHELF_SHOWN_KEY = "offgrid_jump_in_shelf_shown";

function hasShelfBeenShown(): boolean {
  try { return sessionStorage.getItem(SHELF_SHOWN_KEY) === "1"; } catch { return false; }
}
function markShelfShown(): void {
  try { sessionStorage.setItem(SHELF_SHOWN_KEY, "1"); } catch { /* ignore */ }
}

interface ActionCard {
  icon: string;
  label: string;
  description: string;
  path: string;
  accent: string;
  primary?: boolean;
}

function getCardsForStage(
  stage: string | null,
  setupType: string | null,
): ActionCard[] {
  if (stage === "planning") {
    return [
      {
        icon: "ri-plug-2-line",
        label: "Load Planner",
        description: "List every appliance and get your daily Wh total",
        path: "/rigs",
        accent: "var(--color-learn)",
        primary: true,
      },
      {
        icon: "ri-cpu-line",
        label: "Component Wizard",
        description: "Get your battery, solar and MPPT sized correctly",
        path: "/components",
        accent: "#f97316",
      },
      {
        icon: "ri-book-open-line",
        label: "Beginner Guide",
        description: "Understand your system before you spend a cent",
        path: "/guides",
        accent: "#e8a020",
      },
      {
        icon: "ri-group-line",
        label: "Browse Builds",
        description: setupType ? `See real ${setupType.replace("campervan", "van")} builds` : "Browse real community builds",
        path: "/community-rigs",
        accent: "#38bdf8",
      },
    ];
  }

  if (stage === "mid-build") {
    return [
      {
        icon: "ri-hammer-line",
        label: "Build Wizard",
        description: "Step-by-step component selection and sizing",
        path: "/build-wizard",
        accent: "var(--color-learn)",
        primary: true,
      },
      {
        icon: "ri-git-branch-line",
        label: "Cable Checker",
        description: "Validate cable sizes and fuse ratings",
        path: "/cable-checker",
        accent: "#f97316",
      },
      {
        icon: "ri-question-answer-line",
        label: "Ask the Community",
        description: "Get advice from members with your exact setup",
        path: "/community",
        accent: "#e8a020",
      },
      {
        icon: "ri-cpu-line",
        label: "Check Sizing",
        description: "Run the component wizard to validate your build",
        path: "/components",
        accent: "#38bdf8",
      },
    ];
  }

  if (stage === "built") {
    return [
      {
        icon: "ri-heart-pulse-line",
        label: "System Health Check",
        description: "See what's undersized, what's wrong, and what to fix",
        path: "/rigs",
        accent: "var(--color-learn)",
        primary: true,
      },
      {
        icon: "ri-route-line",
        label: "Plan a Trip",
        description: "Check solar yield at your destination before you leave",
        path: "/trip-mode",
        accent: "#f97316",
      },
      {
        icon: "ri-arrow-up-circle-line",
        label: "Upgrade Planner",
        description: "See what to add next and the impact it will have",
        path: "/upgrades",
        accent: "#e8a020",
      },
      {
        icon: "ri-group-line",
        label: "Community",
        description: "Share your rig and help others do the same",
        path: "/community",
        accent: "#38bdf8",
      },
    ];
  }

  // No stage — generic onboarding
  return [
    {
      icon: "ri-plug-2-line",
      label: "Load Planner",
      description: "Start here — list your appliances",
      path: "/rigs",
      accent: "var(--color-learn)",
      primary: true,
    },
    {
      icon: "ri-book-open-line",
      label: "Beginner Guide",
      description: "Understand your system before you buy",
      path: "/guides",
      accent: "#e8a020",
    },
    {
      icon: "ri-group-line",
      label: "Community Builds",
      description: "Browse real systems from real members",
      path: "/community-rigs",
      accent: "#38bdf8",
    },
    {
      icon: "ri-cpu-line",
      label: "Component Wizard",
      description: "Get sized component recommendations",
      path: "/components",
      accent: "#f97316",
    },
  ];
}

export default function JumpInShelf() {
  const navigate = useNavigate();
  const palette = usePalette();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Only show once per session, and only if onboarding was just completed
  useEffect(() => {
    if (hasShelfBeenShown()) return;

    const onboardingDone = localStorage.getItem("offgrid_onboarding_done") === "1";
    const justOnboarded = sessionStorage.getItem("offgrid_just_onboarded") === "1";

    if (!onboardingDone || !justOnboarded) return;

    markShelfShown();
    // Slide up after a short delay so the page has settled
    const t = setTimeout(() => setVisible(true), 800);
    return () => clearTimeout(t);
  }, []);

  // Also listen for the custom event fired after onboarding completes
  useEffect(() => {
    const handler = () => {
      if (hasShelfBeenShown()) return;
      markShelfShown();
      sessionStorage.setItem("offgrid_just_onboarded", "1");
      setTimeout(() => setVisible(true), 1200);
    };
    window.addEventListener("offgrid:onboarding-complete", handler);
    return () => window.removeEventListener("offgrid:onboarding-complete", handler);
  }, []);

  const handleDismiss = () => {
    setDismissed(true);
    setTimeout(() => setVisible(false), 300);
  };

  const handleNavigate = (path: string) => {
    handleDismiss();
    navigate(path);
  };

  if (!visible && !dismissed) return null;

  const data = loadOnboardingData();
  const cards = getCardsForStage(data.stage, data.setupType);

  const stageLabel = data.stageLabel ?? "your build";
  const setupLabel = data.setupLabel;

  // Stage-aware headline
  const headline = data.stage === "planning"
    ? "Let's start your build"
    : data.stage === "mid-build"
    ? "Pick up where you left off"
    : data.stage === "built"
    ? "Let's optimise what you've got"
    : "Where would you like to start?";

  const subline = setupLabel
    ? `${setupLabel} · ${stageLabel}`
    : stageLabel;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[9999] flex justify-center px-4 pb-4"
      style={{
        transform: visible && !dismissed ? "translateY(0)" : "translateY(110%)",
        transition: "transform 0.5s cubic-bezier(0.34, 1.2, 0.64, 1)",
        pointerEvents: visible && !dismissed ? "auto" : "none",
      }}
    >
      <div
        className="w-full max-w-2xl rounded-2xl overflow-hidden"
        style={{
          background: "rgba(10,18,12,0.97)",
          backdropFilter: "blur(28px)",
          border: "1px solid rgba(255,255,255,0.10)",
          boxShadow: "0 -8px 60px color-mix(in srgb, #000 50%, transparent)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b" style={{ borderColor: "rgba(255,255,255,0.07)" }}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 18%, transparent)" }}>
              <i className="ri-rocket-2-line text-sm" style={{ color: "var(--color-learn, #4a8c5c)" }} />
            </div>
            <div>
              <p className="text-sm font-bold text-white leading-tight">{headline}</p>
              {subline && (
                <p className="text-[10px] leading-tight" style={{ color: "rgba(255,255,255,0.35)" }}>{subline}</p>
              )}
            </div>
          </div>
          <button
            onClick={handleDismiss}
            className="w-7 h-7 flex items-center justify-center rounded-full cursor-pointer transition-all flex-shrink-0"
            style={{ background: "rgba(255,255,255,0.05)", color: "rgba(255,255,255,0.35)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.7)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.35)"; }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Action cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3">
          {cards.map((card, i) => (
            <button
              key={i}
              onClick={() => handleNavigate(card.path)}
              className="flex flex-col items-start gap-2 p-3 rounded-xl cursor-pointer transition-all text-left"
              style={{
                background: card.primary
                  ? `color-mix(in srgb, ${card.accent} 18%, rgba(255,255,255,0.04))`
                  : "rgba(255,255,255,0.04)",
                border: card.primary
                  ? `1px solid color-mix(in srgb, ${card.accent} 40%, transparent)`
                  : "1px solid rgba(255,255,255,0.07)",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = `color-mix(in srgb, ${card.accent} 22%, rgba(255,255,255,0.06))`;
                (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${card.accent} 50%, transparent)`;
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = card.primary
                  ? `color-mix(in srgb, ${card.accent} 18%, rgba(255,255,255,0.04))`
                  : "rgba(255,255,255,0.04)";
                (e.currentTarget as HTMLElement).style.borderColor = card.primary
                  ? `color-mix(in srgb, ${card.accent} 40%, transparent)`
                  : "rgba(255,255,255,0.07)";
              }}
            >
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${card.accent} 20%, rgba(255,255,255,0.05))` }}>
                <i className={`${card.icon} text-sm`} style={{ color: card.accent }} />
              </div>
              <div>
                <p className="text-xs font-bold leading-tight text-white">{card.label}</p>
                <p className="text-[10px] leading-snug mt-0.5" style={{ color: "rgba(255,255,255,0.4)" }}>{card.description}</p>
              </div>
              {card.primary && (
                <div className="flex items-center gap-1 text-[10px] font-bold" style={{ color: card.accent }}>
                  Start here <i className="ri-arrow-right-line text-[9px]" />
                </div>
              )}
            </button>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 pb-3 flex items-center justify-between">
          <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.2)" }}>
            You can find all tools in the navigation any time
          </p>
          <button
            onClick={handleDismiss}
            className="text-[10px] cursor-pointer transition-all whitespace-nowrap"
            style={{ color: "rgba(255,255,255,0.25)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.5)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.25)"; }}
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}
