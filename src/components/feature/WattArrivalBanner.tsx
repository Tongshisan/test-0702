/**
 * WattArrivalBanner — shown on destination pages after Watt onboarding completes
 *
 * Reads sessionStorage for arrival context set by WattOnboardingFlow.
 * Shows "Welcome to the community, [name]" with a nudge to explore.
 * Auto-dismisses after 8 seconds or on manual close.
 */

import { useState, useEffect } from "react";

interface ArrivalData {
  name: string;
  intent: string;
  destination: string;
}

const INTENT_NUDGES: Record<string, { icon: string; message: string; color: string }> = {
  planning: {
    icon: "ri-calculator-line",
    message: "Your load calculator is ready — add your appliances and I\'ll size your battery and solar.",
    color: "var(--color-build)",
  },
  building: {
    icon: "ri-hammer-line",
    message: "Your build guide is ready — work through the steps and I\'ll flag anything that looks off.",
    color: "#c2410c",
  },
  living: {
    icon: "ri-pulse-line",
    message: "Your dashboard is live — I\'ll track your system and tell you when something needs attention.",
    color: "var(--color-connect)",
  },
};

export default function WattArrivalBanner() {
  const [arrival, setArrival] = useState<ArrivalData | null>(null);
  const [visible, setVisible] = useState(false);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    try {
      const name = sessionStorage.getItem("watt_arrival_name");
      const intent = sessionStorage.getItem("watt_arrival_intent");
      const destination = sessionStorage.getItem("watt_arrival_destination");

      if (name && intent && destination) {
        // Only show on the correct destination page
        const currentPath = window.location.pathname;
        const isCorrectPage = destination === "/" ? currentPath === "/" : currentPath.startsWith(destination);

        if (isCorrectPage) {
          setArrival({ name, intent, destination });
          // Small delay for page to settle
          setTimeout(() => setVisible(true), 400);
          // Clear so it doesn't show again on refresh
          sessionStorage.removeItem("watt_arrival_name");
          sessionStorage.removeItem("watt_arrival_intent");
          sessionStorage.removeItem("watt_arrival_destination");
          // Auto-dismiss after 10s
          setTimeout(() => handleDismiss(), 10000);
        }
      }
    } catch { /* ignore */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDismiss = () => {
    setExiting(true);
    setTimeout(() => {
      setVisible(false);
      setExiting(false);
      setArrival(null);
    }, 400);
  };

  if (!arrival || !visible) return null;

  const nudge = INTENT_NUDGES[arrival.intent] ?? INTENT_NUDGES.planning;

  return (
    <div
      className="fixed bottom-6 left-1/2 z-[200] w-full max-w-md px-4"
      style={{
        transform: "translateX(-50%)",
        transition: "opacity 0.4s ease, transform 0.4s ease",
        opacity: exiting ? 0 : 1,
        pointerEvents: exiting ? "none" : "auto",
      }}
    >
      <div
        className="rounded-2xl overflow-hidden shadow-2xl"
        style={{
          background: "rgba(12,24,14,0.97)",
          border: "1px solid rgba(168,213,181,0.25)",
          backdropFilter: "blur(16px)",
        }}
      >
        {/* Top strip — welcome */}
        <div
          className="px-5 py-3 flex items-center gap-3"
          style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}
        >
          <div
            className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: "linear-gradient(135deg, var(--color-build) 0%, #1a5c3a 100%)" }}
          >
            <i className="ri-robot-line text-sm text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white leading-tight">
              Welcome to the community, {arrival.name}.
            </p>
            <p className="text-[10px] mt-0.5" style={{ color: "rgba(168,213,181,0.7)" }}>
              You&apos;re in good company — thousands of members have been right here.
            </p>
          </div>
          <button
            onClick={handleDismiss}
            className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer transition-all"
            style={{ color: "rgba(255,255,255,0.35)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.7)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "rgba(255,255,255,0.35)"; }}
          >
            <i className="ri-close-line text-xs" />
          </button>
        </div>

        {/* Bottom strip — Watt nudge */}
        <div className="px-5 py-3 flex items-start gap-3">
          <div
            className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
            style={{ background: `color-mix(in srgb, ${nudge.color} 15%, transparent)` }}
          >
            <i className={`${nudge.icon} text-xs`} style={{ color: nudge.color }} />
          </div>
          <p className="text-xs leading-relaxed flex-1" style={{ color: "rgba(255,255,255,0.70)" }}>
            {nudge.message}
          </p>
        </div>

        {/* Progress bar — auto-dismiss indicator */}
        <div className="h-0.5 w-full" style={{ background: "rgba(255,255,255,0.06)" }}>
          <div
            className="h-full rounded-full"
            style={{
              background: nudge.color,
              animation: "arrivalProgress 10s linear forwards",
            }}
          />
        </div>
      </div>

      <style>{`
        @keyframes arrivalProgress {
          from { width: 100%; }
          to   { width: 0%; }
        }
      `}</style>
    </div>
  );
}
