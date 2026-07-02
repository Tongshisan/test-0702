import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";

// ── Pillar definitions ────────────────────────────────────────────────────────
// Colors use CSS vars so they respond to the active theme palette

interface Goal {
  id: string;
  icon: string;
  label: string;
  sub: string;
  pillar: string;
  pillarLabel: string;
  colorVar: string;
}

interface Recommendation {
  icon: string;
  label: string;
  desc: string;
  to: string;
  cta: string;
  primary?: boolean;
}

const GOALS: Goal[] = [
  {
    id: "planning",
    icon: "ri-map-pin-line",
    label: "I'm planning a new build",
    sub: "Van, caravan, boat, or cabin — starting from scratch",
    pillar: "build",
    pillarLabel: "Build it",
    colorVar: "var(--color-build)",
  },
  {
    id: "sizing",
    icon: "ri-calculator-line",
    label: "I need to size my components",
    sub: "Battery, solar panels, cable, inverter — what size do I need?",
    pillar: "build",
    pillarLabel: "Build it",
    colorVar: "var(--color-build)",
  },
  {
    id: "learning",
    icon: "ri-book-open-line",
    label: "I want to understand how it works",
    sub: "New to off-grid — want to learn before buying anything",
    pillar: "learn",
    pillarLabel: "Learn it",
    colorVar: "var(--color-learn)",
  },
  {
    id: "troubleshooting",
    icon: "ri-tools-line",
    label: "Something isn't working",
    sub: "Diagnosing a problem with my existing system",
    pillar: "live",
    pillarLabel: "Live with it",
    colorVar: "var(--color-connect)",
  },
  {
    id: "travel",
    icon: "ri-map-2-line",
    label: "I'm planning a trip",
    sub: "Want to know if my system can handle the route and find campsites",
    pillar: "travel",
    pillarLabel: "Travel with it",
    colorVar: "var(--color-premium)",
  },
  {
    id: "community",
    icon: "ri-group-line",
    label: "I want to connect with other members",
    sub: "Ask questions, see real builds, and share my own",
    pillar: "community",
    pillarLabel: "Community",
    colorVar: "var(--color-connect)",
  },
];

const RECOMMENDATIONS: Record<string, Recommendation[]> = {
  planning: [
    {
      icon: "ri-stack-line",
      label: "Dashboard",
      desc: "Create your build profile — vehicle type, voltage, location. Everything flows from here.",
      to: "/rigs",
      cta: "Start your rig plan",
      primary: true,
    },
    {
      icon: "ri-plug-2-line",
      label: "Load Planner",
      desc: "Add every appliance you plan to run. This gives you your daily Wh — the number that sizes everything else.",
      to: "/rigs",
      cta: "Calculate loads",
    },
    {
      icon: "ri-seedling-line",
      label: "Electrical 101",
      desc: "New to off-grid? Read this first. Plain language, no engineering degree required.",
      to: "/electrical-basics",
      cta: "Start learning",
    },
  ],
  sizing: [
    {
      icon: "ri-cpu-line",
      label: "Component Wizard",
      desc: "Tell it your loads and location — it recommends battery, solar, MPPT, and inverter sizes.",
      to: "/component-wizard",
      cta: "Open wizard",
      primary: true,
    },
    {
      icon: "ri-git-branch-line",
      label: "Cable & Fuse Checker",
      desc: "Get the correct cable size, fuse rating, and voltage drop for any DC wiring run.",
      to: "/cable-checker",
      cta: "Check cables",
    },
    {
      icon: "ri-stack-line",
      label: "Battery Bank Config",
      desc: "Series vs parallel wiring, capacity, and BMS sizing for your battery bank.",
      to: "/battery-bank",
      cta: "Configure bank",
    },
  ],
  learning: [
    {
      icon: "ri-seedling-line",
      label: "Electrical 101",
      desc: "The best place to start. Covers volts, amps, watts, batteries, solar, and cable sizing in plain language.",
      to: "/electrical-basics",
      cta: "Start here",
      primary: true,
    },
    {
      icon: "ri-microscope-line",
      label: "Electrical Deep Dive",
      desc: "The complete technical reference — formulas, cable tables, battery chemistry, and worked examples.",
      to: "/electrical-deep-dive",
      cta: "Go deeper",
    },
    {
      icon: "ri-hammer-line",
      label: "How-To Guides",
      desc: "Step-by-step installation guides for every part of the system.",
      to: "/guides",
      cta: "Browse guides",
    },
  ],
  troubleshooting: [
    {
      icon: "ri-question-answer-line",
      label: "Community Dashboard",
      desc: "Ask the community — real members who've seen your exact problem will answer. Your build is the context.",
      to: "/community-hub",
      cta: "Ask the community",
      primary: true,
    },
    {
      icon: "ri-tools-line",
      label: "Troubleshooting Guide",
      desc: "Diagnose common problems — battery not charging, MPPT not working, inverter faults.",
      to: "/troubleshooting",
      cta: "Diagnose issue",
    },
    {
      icon: "ri-customer-service-2-line",
      label: "Book a Consultation",
      desc: "Free 30-minute session with an expert. Bring your wiring diagram.",
      to: "/support-hub",
      cta: "Book free session",
    },
  ],
  travel: [
    {
      icon: "ri-map-2-line",
      label: "Trip Planner",
      desc: "Plan your route, check solar viability for each stop, and see if your system can handle the trip.",
      to: "/trip-planner",
      cta: "Plan a trip",
      primary: true,
    },
    {
      icon: "ri-map-pin-line",
      label: "Campsite Finder",
      desc: "Solar-friendly campsites with community intel — sun hours, shade, and real reports from members.",
      to: "/campsites",
      cta: "Find campsites",
    },
    {
      icon: "ri-dashboard-line",
      label: "My Systems",
      desc: "Check your current system capacity before you leave — know your autonomy days for the route.",
      to: "/my-systems",
      cta: "Check my system",
    },
  ],
  community: [
    {
      icon: "ri-question-answer-line",
      label: "Community Q&A",
      desc: "Ask anything — your build is attached automatically. Get answers from members with the same gear.",
      to: "/community",
      cta: "Ask a question",
      primary: true,
    },
    {
      icon: "ri-gallery-line",
      label: "Community Builds",
      desc: "Browse real builds from real people — specs, photos, costs, and lessons learned.",
      to: "/community-rigs",
      cta: "Browse builds",
    },
    {
      icon: "ri-price-tag-3-line",
      label: "Price Tracker",
      desc: "Community-sourced component prices. See what others are actually paying right now.",
      to: "/price-tracker",
      cta: "Check prices",
    },
  ],
};

// ── Pillar colour map (for the 5-pillar system label strip) ──────────────────
const PILLAR_STRIP = [
  { label: "Learn it", colorVar: "var(--color-learn)", icon: "ri-book-open-line" },
  { label: "Build it", colorVar: "var(--color-build)", icon: "ri-tools-line" },
  { label: "Live with it", colorVar: "var(--color-connect)", icon: "ri-pulse-line" },
  { label: "Travel with it", colorVar: "var(--color-premium)", icon: "ri-map-2-line" },
  { label: "Community", colorVar: "var(--color-connect)", icon: "ri-group-line" },
];

function getPreviewUrl(to: string, isGuest: boolean, pillar: string): string {
  if (!isGuest) return to;
  // Build pillar pages work without preview — they create the build
  if (pillar === "build") return to;
  // All other pillars show sample data in preview mode
  return `${to}?preview=true`;
}

export default function DecisionTree() {
  const { user } = useAuth();
  const isGuest = !user;
  const [selected, setSelected] = useState<string | null>(null);

  const recs = selected ? RECOMMENDATIONS[selected] : null;
  const selectedGoal = selected ? GOALS.find((g) => g.id === selected) : null;

  return (
    <section className="py-16 px-4" style={{ background: "var(--color-surface-muted)" }}>
      <div className="max-w-5xl mx-auto">

        {/* Header */}
        <div className="text-center mb-10">
          <span className="text-[10px] font-black uppercase tracking-widest text-stone-400">Quick Start</span>
          <h2 className="text-2xl md:text-3xl font-black text-stone-800 mt-2 mb-2">Where do you want to start?</h2>
          <p className="text-sm text-stone-500 max-w-lg mx-auto leading-relaxed">
            Every path leads to the right pillar — pick the one that fits where you are right now.
          </p>

          {/* 5-pillar strip */}
          <div className="flex flex-wrap items-center justify-center gap-2 mt-5">
            {PILLAR_STRIP.map((p) => (
              <span
                key={p.label}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold"
                style={{
                  background: `color-mix(in srgb, ${p.colorVar} 10%, transparent)`,
                  border: `1px solid color-mix(in srgb, ${p.colorVar} 20%, transparent)`,
                  color: p.colorVar,
                }}
              >
                <i className={`${p.icon} text-[9px]`} />
                {p.label}
              </span>
            ))}
          </div>
        </div>

        {/* Goal grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-8">
          {GOALS.map((goal) => {
            const isSelected = selected === goal.id;
            return (
              <button
                key={goal.id}
                onClick={() => setSelected(isSelected ? null : goal.id)}
                className="flex items-start gap-3 p-4 rounded-xl border text-left transition-all cursor-pointer relative"
                style={{
                  background: isSelected
                    ? `color-mix(in srgb, ${goal.colorVar} 6%, white)`
                    : "white",
                  borderColor: isSelected
                    ? goal.colorVar
                    : "var(--color-border-light)",
                  outline: isSelected ? `2px solid color-mix(in srgb, ${goal.colorVar} 40%, transparent)` : "none",
                  outlineOffset: "2px",
                }}
                aria-pressed={isSelected}
              >
                <div
                  className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
                  style={{
                    background: `color-mix(in srgb, ${goal.colorVar} 12%, transparent)`,
                    border: `1px solid color-mix(in srgb, ${goal.colorVar} 20%, transparent)`,
                  }}
                >
                  <i className={`${goal.icon} text-base`} style={{ color: goal.colorVar }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-stone-800 leading-snug">{goal.label}</p>
                  <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">{goal.sub}</p>
                </div>
                {isSelected && (
                  <div
                    className="absolute bottom-2.5 right-2.5 w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                    style={{ background: goal.colorVar }}
                  >
                    <i className="ri-check-line text-white text-[10px]" />
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {/* Recommendations panel */}
        {recs && selectedGoal && (
          <div
            className="rounded-2xl p-6 border transition-all"
            style={{
              background: `color-mix(in srgb, ${selectedGoal.colorVar} 4%, white)`,
              borderColor: `color-mix(in srgb, ${selectedGoal.colorVar} 20%, transparent)`,
            }}
          >
            <div className="flex items-center gap-2 mb-5">
              <div
                className="w-6 h-6 flex items-center justify-center rounded-lg"
                style={{ background: `color-mix(in srgb, ${selectedGoal.colorVar} 15%, transparent)` }}
              >
                <i className={`${selectedGoal.icon} text-xs`} style={{ color: selectedGoal.colorVar }} />
              </div>
              <p className="text-sm font-bold text-stone-800">
                Here&apos;s where to start
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {recs.map((rec) => (
                <div
                  key={rec.to}
                  className="bg-white rounded-xl p-4 border flex flex-col"
                  style={{
                    borderColor: rec.primary
                      ? `color-mix(in srgb, ${selectedGoal.colorVar} 40%, transparent)`
                      : "var(--color-border-light)",
                    outline: rec.primary ? `1px solid color-mix(in srgb, ${selectedGoal.colorVar} 20%, transparent)` : "none",
                  }}
                >
                  {rec.primary && (
                    <span
                      className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full w-fit mb-3"
                      style={{
                        background: `color-mix(in srgb, ${selectedGoal.colorVar} 12%, transparent)`,
                        color: selectedGoal.colorVar,
                      }}
                    >
                      Start here
                    </span>
                  )}
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg mb-3 flex-shrink-0"
                    style={{ background: `color-mix(in srgb, ${selectedGoal.colorVar} 10%, transparent)` }}
                  >
                    <i className={`${rec.icon} text-sm`} style={{ color: selectedGoal.colorVar }} />
                  </div>
                  <p className="text-sm font-bold text-stone-800 mb-1">{rec.label}</p>
                  <p className="text-[11px] text-stone-500 leading-relaxed flex-1 mb-4">{rec.desc}</p>
                  <Link
                    to={getPreviewUrl(rec.to, isGuest, selectedGoal.pillar)}
                    className="flex items-center justify-between w-full px-3 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap"
                    style={{
                      background: rec.primary
                        ? selectedGoal.colorVar
                        : `color-mix(in srgb, ${selectedGoal.colorVar} 10%, transparent)`,
                      color: rec.primary ? "white" : selectedGoal.colorVar,
                      border: `1px solid color-mix(in srgb, ${selectedGoal.colorVar} ${rec.primary ? "0%" : "25%"}, transparent)`,
                    }}
                  >
                    {rec.cta}
                    <i className="ri-arrow-right-line text-xs" />
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fallback — no selection */}
        {!selected && (
          <div className="text-center py-4">
            <p className="text-xs text-stone-400">
              Not sure? Start with{" "}
              <Link
                to="/electrical-basics"
                className="font-semibold underline underline-offset-2"
                style={{ color: "var(--color-learn)" }}
              >
                Electrical 101
              </Link>{" "}
              — it covers everything you need to know before buying anything. Free, no account needed.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
