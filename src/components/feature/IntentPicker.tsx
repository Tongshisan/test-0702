/**
 * IntentPicker — Onboarding gateway for GUESTS / first-time users only.
 *
 * Logged-in users with existing builds are redirected to /rigs.
 * Every intent card now redirects to /new-rig — the single unified rig creation flow.
 * Guests get a sample-data-rich demo rig. Signed-in users get a properly saved rig.
 */

import { useState, useCallback, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { loadAllSystemsAsync } from "@/lib/systemData";

interface IntentCard {
  id: string;
  pillar: string;
  headline: string;
  sub: string;
  icon: string;
  color: string;
  forWho: string;
  cta: string;
  /** WHY rig data matters for this intent */
  whyRigDataMatters: string;
  /** What this intent unlocks when rig data is connected */
  unlocks: string[];
}

interface Props {
  onSelect?: (intent: string) => void;
}

export default function IntentPicker({ onSelect }: Props) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  // Redirect logged-in users with existing builds straight to /rigs
  useEffect(() => {
    if (!user) return;
    loadAllSystemsAsync().then((builds) => {
      if (builds.length > 0) navigate("/rigs", { replace: true });
    });
  }, [user, navigate]);

  const intents: IntentCard[] = [
    {
      id: "build_new",
      pillar: "build",
      headline: "I'm planning a new build",
      sub: "Van, caravan, boat, cabin — starting from scratch. We'll size your entire system in 60 seconds.",
      icon: "ri-tools-line",
      color: "var(--color-success)",
      forWho: "New members",
      cta: "Start planning",
      whyRigDataMatters: "Without your rig profile, every tool gives you generic answers. With it, we pre-fill your exact voltage, suggest region-specific components, and warn you before you buy something incompatible.",
      unlocks: ["Auto component sizing", "Wire diagram", "Shopping list", "Build cost estimate"],
    },
    {
      id: "build_existing",
      pillar: "build",
      headline: "I have a build and want to log it",
      sub: "Already got panels, battery, and an inverter? Log what you have and we'll check compatibility and flag issues.",
      icon: "ri-arrow-up-circle-line",
      color: "var(--color-success)",
      forWho: "Existing rig owners",
      cta: "Log my build",
      whyRigDataMatters: "Your rig profile is the memory every tool uses. Cable sizer, trip planner, Watt AI — they all reference your exact battery, panels, and wiring. No re-entering specs every time.",
      unlocks: ["Compatibility check", "Health score", "Upgrade recommendations", "Maintenance reminders"],
    },
    {
      id: "live_track",
      pillar: "live",
      headline: "I want to track my system daily",
      sub: "Morning briefings, SOC check-ins, energy balance. Connect your Victron or Renogy for automatic tracking.",
      icon: "ri-battery-2-charge-line",
      color: "var(--color-warning)",
      forWho: "Daily trackers",
      cta: "Set up tracking",
      whyRigDataMatters: "Tracking needs a baseline. We compare your live data against your rig's design capacity — so we can tell you 'your battery is draining 20% faster than expected' instead of just showing a number.",
      unlocks: ["Morning briefings", "SOC alerts", "Solar forecasting", "Anomaly detection"],
    },
    {
      id: "travel_campsites",
      pillar: "travel",
      headline: "I'm travelling and need campsite intel",
      sub: "Find campsites scored for YOUR build. Plan trips around sun hours and weather. Never worry about power again.",
      icon: "ri-map-pin-line",
      color: "var(--color-learn)",
      forWho: "Travellers",
      cta: "Find campsites",
      whyRigDataMatters: "A campsite that works for a 200Ah van might fail for a 100Ah rooftop tent. Your rig profile lets us score every campsite for YOUR exact battery and solar capacity — not generic 'good for solar' ratings.",
      unlocks: ["Campsite scoring for your rig", "Trip viability check", "Solar forecast per stop", "Community reports"],
    },
    {
      id: "community_learn",
      pillar: "community",
      headline: "I want to learn from other members",
      sub: "Browse Q&A, published builds, experience reports. Filter by your build type — see only what's relevant.",
      icon: "ri-group-line",
      color: "var(--color-build)",
      forWho: "Community-first",
      cta: "Browse community",
      whyRigDataMatters: "Generic advice is dangerous in off-grid. 'You need 200W of solar' is wrong if you're in Scotland in winter. With your rig profile, we filter community answers to people with the same rig type, region, and season as you.",
      unlocks: ["Filtered Q&A by rig type", "Published build comparisons", "Experience reports", "Brand reputation data"],
    },
    {
      id: "troubleshoot",
      pillar: "help",
      headline: "Something's not working — I need help",
      sub: "Battery draining too fast? Inverter tripping? Solar not charging? We'll diagnose based on your actual setup.",
      icon: "ri-questionnaire-line",
      color: "var(--color-learn)",
      forWho: "Need help now",
      cta: "Troubleshoot",
      whyRigDataMatters: "'Why is my battery dead?' has 50 different answers depending on your battery size, solar wattage, and loads. Without your rig profile, we're guessing. With it, Watt can narrow it down in 3 questions.",
      unlocks: ["Watt AI diagnosis", "Fault code lookup", "Community help match", "Step-by-step fixes"],
    },
  ];

  const handleSelect = useCallback((intent: IntentCard) => {
    setSelected(intent.id);
    onSelect?.(intent.id);
    // All roads lead to /new-rig — the unified rig creation flow
    setTimeout(() => navigate("/new-rig"), 300);
  }, [navigate, onSelect]);

  const handleSkip = useCallback(() => {
    navigate("/rigs");
  }, [navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center p-6" style={{ background: "var(--color-surface)" }}>
      <div className="w-full max-w-4xl">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-2 text-[10px] font-black px-4 py-1.5 rounded-full tracking-widest uppercase mb-4" style={{ background: "color-mix(in srgb, var(--color-success) 15%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 30%, transparent)", color: "var(--color-success)" }}>
            <i className="ri-compass-3-line" />
            Welcome to DIY Off-Grid Advisor
          </div>
          <h1 className="text-2xl md:text-4xl font-black leading-tight mb-3" style={{ color: "var(--color-ink)" }}>
            What brings you here today?
          </h1>
          <p className="text-sm max-w-md mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            Pick the path that matches where you are. We&apos;ll personalise everything for your exact situation.
          </p>
        </div>

        {/* WHY RIG DATA MATTERS */}
        <div
          className="rounded-2xl p-4 md:p-5 mb-6"
          style={{
            background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))",
            border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))",
          }}
        >
          <div className="flex items-start gap-3">
            <div
              className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}
            >
              <i className="ri-database-2-line text-sm" style={{ color: "var(--color-learn)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                Your rig profile powers every tool we have
              </p>
              <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
                This isn&apos;t a generic calculator. Your rig type, location, season, and loads determine every recommendation — from wire sizes to campsite scores. The more detail you add, the smarter every tool becomes.
              </p>
              <div className="flex items-center gap-1.5 flex-wrap">
                {["Solar Sizer", "Wire Diagram", "Trip Planner", "Campsite Scoring", "Watt AI", "Maintenance"].map((tool) => (
                  <span
                    key={tool}
                    className="text-[9px] font-bold px-2 py-0.5 rounded-full"
                    style={{ background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))", color: "var(--color-learn)" }}
                  >
                    {tool}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Intent cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-8">
          {intents.map((intent) => {
            const isHovered = hovered === intent.id;
            const isSelected = selected === intent.id;
            return (
              <button
                key={intent.id}
                onClick={() => handleSelect(intent)}
                onMouseEnter={() => setHovered(intent.id)}
                onMouseLeave={() => setHovered(null)}
                className="relative flex flex-col text-left rounded-2xl border-2 p-5 transition-all cursor-pointer"
                style={{
                  background: isSelected ? `color-mix(in srgb, ${intent.color} 6%, transparent)` : isHovered ? `color-mix(in srgb, ${intent.color} 2%, transparent)` : "var(--color-card)",
                  borderColor: isSelected ? intent.color : isHovered ? `color-mix(in srgb, ${intent.color} 25%, transparent)` : "var(--color-border)",
                  transform: isHovered && !isSelected ? "translateY(-2px)" : "translateY(0)",
                  opacity: selected && !isSelected ? 0.5 : 1,
                }}
              >
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `color-mix(in srgb, ${intent.color} 8%, transparent)` }}>
                    <i className={`${intent.icon} text-sm`} style={{ color: intent.color }} />
                  </div>
                  <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: intent.color }}>
                    {intent.forWho}
                  </span>
                </div>

                <h3 className="text-sm font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>
                  {intent.headline}
                </h3>
                <p className="text-[11px] leading-relaxed mb-3 flex-1" style={{ color: "var(--color-ink-muted)" }}>
                  {intent.sub}
                </p>

                {/* WHY RIG DATA MATTERS */}
                {isHovered && (
                  <div
                    className="rounded-lg p-2.5 mb-3 text-[10px] leading-relaxed"
                    style={{
                      background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))",
                      border: "1px solid color-mix(in srgb, var(--color-learn) 10%, var(--color-border))",
                    }}
                  >
                    <p className="font-bold mb-0.5" style={{ color: "var(--color-learn)" }}>
                      <i className="ri-lightbulb-line mr-1" />
                      Why your rig profile matters:
                    </p>
                    <p style={{ color: "var(--color-ink-muted)" }}>{intent.whyRigDataMatters}</p>
                  </div>
                )}

                {/* Unlocks */}
                <div className="flex items-center gap-1 flex-wrap mb-3">
                  {intent.unlocks.map((u) => (
                    <span
                      key={u}
                      className="text-[8px] font-bold px-1.5 py-0.5 rounded"
                      style={{ background: `color-mix(in srgb, ${intent.color} 6%, transparent)`, color: intent.color }}
                    >
                      {u}
                    </span>
                  ))}
                </div>

                <div
                  className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold text-white transition-all"
                  style={{ background: intent.color }}
                >
                  {isSelected ? (
                    <><i className="ri-arrow-right-line text-[10px]" />Heading to rig creator...</>
                  ) : (
                    <>{intent.cta} <i className="ri-arrow-right-line text-[10px]" /></>
                  )}
                </div>

                {isSelected && (
                  <div className="absolute top-3 right-3 w-5 h-5 flex items-center justify-center rounded-full" style={{ background: intent.color }}>
                    <i className="ri-check-line text-white text-[10px]" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Skip option */}
        <div className="text-center">
          <button
            onClick={handleSkip}
            className="text-xs font-semibold transition-colors cursor-pointer"
            style={{ color: "var(--color-ink-faint)" }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-muted)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; }}
          >
            Skip — take me to my dashboard
          </button>
        </div>
      </div>
    </div>
  );
}