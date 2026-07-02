/**
 * CompanionHome — BI Command Center for logged-in users
 *
 * Replaces the old vertical-scroll layout with a sidebar + dense grid layout.
 * Data is fetched via useRigBriefing, rendered via DashboardGrid.
 * Sidebar and top bar are now managed by GlobalAppShell.
 */

import { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";

import { useRigBriefing } from "@/hooks/useRigBriefing";
import DashboardGrid from "./DashboardGrid";
import DashboardSkeleton from "@/components/base/DashboardSkeleton";
import { useDashboardIntro } from "@/hooks/useSearchExperiment";
import AITripBuilder from "@/pages/trip-planner/components/AITripBuilder";
import ContinueWhereLeftOff from "@/components/feature/ContinueWhereLeftOff";
import { SafeRender } from "@/components/base/SafeRender";
import { useRegisterPageHelp } from "@/contexts/PageHelpContext";
import { pageHelpContent } from "@/lib/pageHelpContent";

// ── Wizard Continuation Banner ────────────────────────────────────────────
function WizardContinuationBanner({ onDismiss }: { onDismiss: () => void }) {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const continueIntent = searchParams.get("continueIntent");
  const rigId = searchParams.get("rigId");
  const fromWizard = searchParams.get("fromWizard") === "true";

  if (!fromWizard && !continueIntent) return null;

  const intentConfig: Record<string, { icon: string; heading: string; body: string; cta: string; route: string; color: string }> = {
    plan_trip: {
      icon: "ri-route-line",
      heading: "Your rig is ready — let's plan your trip",
      body: "Your system has been sized. Now find campsites and check if your solar can handle the route.",
      cta: "Open Trip Planner",
      route: `/trip-planner${rigId ? `?rigId=${rigId}` : ""}`,
      color: "var(--color-warning)",
    },
    get_help: {
      icon: "ri-robot-2-line",
      heading: "Ask Watt about your rig",
      body: "Your system is configured. Watt now knows your components, location, and loads.",
      cta: "Ask Watt",
      route: "/watt",
      color: "var(--color-build)",
    },
    build_new: {
      icon: "ri-hammer-line",
      heading: "Rig created — review your plan",
      body: "Your initial rig sizing is done. Head to the Rig Hub to add components and refine your rig.",
      cta: "Open Rig Hub",
      route: rigId ? `/rigs/${rigId}` : "/rigs",
      color: "var(--color-learn)",
    },
    default: {
      icon: "ri-check-double-line",
      heading: "Your rig has been created",
      body: "Head to the Rig Hub to manage components, check system health, and plan trips.",
      cta: "Open Rig Hub",
      route: rigId ? `/rigs/${rigId}` : "/rigs",
      color: "var(--color-learn)",
    },
  };

  const key = continueIntent && intentConfig[continueIntent] ? continueIntent : "default";
  const cfg = intentConfig[key];

  return (
    <div
      className="mx-4 mt-3 rounded-2xl border overflow-hidden flex items-start gap-3 p-4"
      style={{
        background: `color-mix(in srgb, ${cfg.color} 4%, var(--color-surface))`,
        borderColor: `color-mix(in srgb, ${cfg.color} 20%, var(--color-border))`,
      }}
    >
      <div
        className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
        style={{ background: `color-mix(in srgb, ${cfg.color} 12%, transparent)` }}
      >
        <i className={`${cfg.icon} text-base`} style={{ color: cfg.color }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>{cfg.heading}</p>
        <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>{cfg.body}</p>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate(cfg.route)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: cfg.color }}
          >
            <i className={cfg.icon} />
            {cfg.cta}
          </button>
          <button
            onClick={onDismiss}
            className="text-xs font-semibold cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Dismiss
          </button>
        </div>
      </div>
      <button onClick={onDismiss} className="flex-shrink-0 w-6 h-6 flex items-center justify-center rounded-full cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
        <i className="ri-close-line text-xs" />
      </button>
    </div>
  );
}

interface Props {
  isPreview?: boolean;
}

export default function CompanionHome({ isPreview = false }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const briefing = useRigBriefing();
  const { markIntroSeen } = useDashboardIntro();
  const { openWatt } = useWatt();
  const [searchParams, setSearchParams] = useSearchParams();

  // Wizard continuation banner state
  const [showContinuationBanner, setShowContinuationBanner] = useState(() => {
    return searchParams.get("fromWizard") === "true" || !!searchParams.get("continueIntent");
  });

  // Register daily dashboard help drawer
  useRegisterPageHelp(pageHelpContent.dailyDashboard, "var(--color-build)");

  const handleDismissBanner = () => {
    setShowContinuationBanner(false);
    const next = new URLSearchParams(searchParams);
    next.delete("fromWizard");
    next.delete("continueIntent");
    next.delete("rigId");
    setSearchParams(next, { replace: true });
  };

  // Mark intro seen when landing on the dashboard (so old logic doesn't re-trigger)
  useEffect(() => {
    if (user && !isPreview) markIntroSeen();
  }, [user, isPreview, markIntroSeen]);

  // Auto-dismiss after 10 seconds
  useEffect(() => {
    if (!showContinuationBanner) return;
    const t = setTimeout(handleDismissBanner, 10000);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showContinuationBanner]);

  // Watt proactive open for get_help intent (10.4)
  useEffect(() => {
    const intent = searchParams.get("intentBanner");
    const fromWizard = searchParams.get("fromWizard");
    if (intent !== "get_help" || !fromWizard) return;
    // Open Watt with rig context after a short delay so page settles
    const timer = setTimeout(() => {
      const rigName = briefing?.rig?.name ?? "your new rig";
      openWatt({
        question: `I just finished setting up ${rigName}. What should I check first to make sure everything is working correctly?`,
      });
    }, 2500);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // AI trip builder modal
  const [showAIBuilder, setShowAIBuilder] = useState(false);

  return (
    <div className="flex flex-col" style={{ background: "var(--color-surface)" }}>
      {/* Wizard continuation banner */}
      {showContinuationBanner && !isPreview && (
        <WizardContinuationBanner onDismiss={handleDismissBanner} />
      )}

      {/* Returning user: continue where left off */}
      {!showContinuationBanner && !isPreview && (
        <ContinueWhereLeftOff />
      )}

      {/* ── Dashboard: skeleton while loading, then fade in everything at once ── */}
      {briefing.loading ? (
        <DashboardSkeleton />
      ) : (
        <div style={{ animation: "fadeInUp 0.5s ease-out forwards" }}>
          <SafeRender
            name="DashboardGrid"
            fallback={
              <div className="flex flex-col items-center justify-center py-20 px-6">
                <div
                  className="w-16 h-16 flex items-center justify-center rounded-2xl mb-5"
                  style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}
                >
                  <i className="ri-dashboard-line text-2xl" style={{ color: "var(--color-warning)" }} />
                </div>
                <h2 className="text-base font-bold mb-2" style={{ color: "var(--color-ink)" }}>Dashboard couldn&apos;t load</h2>
                <p className="text-sm text-center mb-6 max-w-xs" style={{ color: "var(--color-ink-muted)" }}>
                  Something went wrong loading your dashboard. Your data is safe.
                </p>
                <button
                  onClick={() => window.location.reload()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer"
                  style={{ background: "var(--color-primary)" }}
                >
                  <i className="ri-refresh-line" />
                  Refresh the page
                </button>
              </div>
            }
          >
            <DashboardGrid briefing={briefing} isPreview={isPreview} />
          </SafeRender>
        </div>
      )}

      {/* AI Trip Builder Modal */}
      {showAIBuilder && (
        <AITripBuilder
          onTripCreated={async (tripId) => {
            setShowAIBuilder(false);
            navigate(`/trip-planner?trip=${tripId}`);
          }}
          onClose={() => setShowAIBuilder(false)}
        />
      )}

      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}