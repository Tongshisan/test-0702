/**
 * JourneyTimeline — The "Third Part" of the homepage
 *
 * Visual timeline: Discover → Plan → Build → First Power-Up → Explore → Live → Connect
 * Each stage expands to show: what you do, what the platform gives you, a real user quote
 * This turns "what tool do you want?" into "where are you in your journey?"
 */

import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useScrollReveal } from "@/hooks/useScrollReveal";
interface JourneyStage {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  colorVar: string;
  whatYouDo: string;
  whatPlatformGives: string[];
  userQuote: string;
  userName: string;
  userRig: string;
  cta: string;
  ctaPath: string;
}

const STAGES: JourneyStage[] = [
  {
    id: "understand",
    label: "Understand It",
    shortLabel: "Understand",
    icon: "ri-book-open-line",
    colorVar: "var(--color-learn)",
    whatYouDo: "Learn what you actually need to know — adapted to your rig, your location, and your skill level. Not generic chapters.",
    whatPlatformGives: [
      "Electrical 101 — beginner-friendly, no jargon, starts from zero",
      "Skill assessment — 5 questions that adapt all content to you",
      "Location-aware guides — regulations, solar hours, pricing for your region",
      "Browse community rigs — real specs, real photos, real costs",
    ],
    userQuote: "I spent weeks on forums before I found this. In 10 minutes I knew exactly what I needed.",
    userName: "Sarah T.",
    userRig: "Sprinter Van, 24V 300Ah",
    cta: "Start learning — free",
    ctaPath: "/electrical-basics",
  },
  {
    id: "plan",
    label: "Plan It",
    shortLabel: "Plan",
    icon: "ri-map-pin-line",
    colorVar: "var(--color-build)",
    whatYouDo: "Size your system with confidence. Your loads, location, solar hours, cable runs, and local regs all talk to each other.",
    whatPlatformGives: [
      "Load calculator — your real daily draw, not a guess",
      "Component wizard — battery, solar, MPPT, inverter matched to your numbers",
      "Cable & fuse checker — regulation-aware, not rule-of-thumb",
      "Cost estimator — know what you'll pay before you buy",
    ],
    userQuote: "The wizard told me 150Ah LiFePO4 — not 200Ah with padding. Saved me $400 and 15kg.",
    userName: "Matt K.",
    userRig: "Toyota HiLux, 12V 200Ah",
    cta: "Size my system — 60 seconds",
    ctaPath: "/new-rig",
  },
  {
    id: "build",
    label: "Build It",
    shortLabel: "Build",
    icon: "ri-hammer-line",
    colorVar: "var(--color-build)",
    whatYouDo: "From shopping list to switched on. Step-by-step installation with wiring diagrams, safety checks, and progress tracking.",
    whatPlatformGives: [
      "Build Guide — phased checklist from prep to commissioning",
      "Auto-generated wiring diagram from your component plan",
      "Pre-energisation safety checklist — never skip a critical check",
      "Rig Journal — log photos, notes, and milestones as you go",
    ],
    userQuote: "The build guide walked me through every step. When I got stuck on the fuse sizing, Watt answered in seconds.",
    userName: "Jake R.",
    userRig: "Off-Grid Cabin, 24V 400Ah",
    cta: "Open Build Guide",
    ctaPath: "/build-hub",
  },
  {
    id: "monitor",
    label: "Monitor It",
    shortLabel: "Monitor",
    icon: "ri-pulse-line",
    colorVar: "var(--color-connect)",
    whatYouDo: "Track SOC, catch problems early, get morning briefings. Your system's health at a glance — and Watt knows what's normal for yours.",
    whatPlatformGives: [
      "System health score — your baseline, 0-100, updated daily",
      "Live monitoring — Victron VRM + Renogy ONE integration",
      "AI morning briefing — personalised daily summary from your actual data",
      "Anomaly detection — alerts when something looks off",
    ],
    userQuote: "When my panels first showed 340W on the monitor, I cried. The morning briefing now tells me exactly what happened overnight.",
    userName: "Emma L.",
    userRig: "Caravan, 12V 120Ah",
    cta: "View my dashboard",
    ctaPath: "/rigs",
  },
  {
    id: "live",
    label: "Live With It",
    shortLabel: "Live",
    icon: "ri-sun-line",
    colorVar: "var(--color-premium)",
    whatYouDo: "Plan trips around your solar, not just distance. Find campsites from members who've been there. Know if you'll make it before you leave.",
    whatPlatformGives: [
      "Trip planner — multi-stop with solar viability per stop",
      "Campsite finder — solar-friendly with community intel",
      "'Will I make it?' — viability score before you leave",
      "Upgrade planner — plan expansions with compatibility checks",
    ],
    userQuote: "I planned a 3-week route through the Outback. The app said I'd be fine. I was. Zero generator use.",
    userName: "Dave M.",
    userRig: "4WD Camper, 12V 200Ah",
    cta: "Plan a trip",
    ctaPath: "/trip-planner",
  },
  {
    id: "community",
    label: "Community",
    shortLabel: "Community",
    icon: "ri-group-line",
    colorVar: "var(--color-connect)",
    whatYouDo: "A build-aware knowledge network — not a forum. Your rig is the context for every question and answer.",
    whatPlatformGives: [
      "Community Q&A — your rig is the context, not just your words",
      "Community Rigs — browse 10,000+ verified builds as templates",
      "Experience reports — share what worked and what didn't",
      "Price tracker — report prices, help others budget",
    ],
    userQuote: "I asked 3 questions when I started. Now I answer 3 a week. The community made me an expert.",
    userName: "Tom H.",
    userRig: "Boat, 12V 100Ah",
    cta: "Browse community",
    ctaPath: "/community-hub",
  },
  {
    id: "watt",
    label: "Ask Watt",
    shortLabel: "Ask Watt",
    icon: "ri-robot-2-line",
    colorVar: "var(--color-learn)",
    whatYouDo: "AI that knows your rig, your system, and where you are in the process. Answers in seconds. Expert validation under 4 hours.",
    whatPlatformGives: [
      "Watt knows your exact components — not generic answers",
      "Build-aware — knows what phase you're in and what you've done",
      "Escalation ladder — Community → Expert if Watt can't answer",
      "94% satisfaction — 12,847 questions answered",
    ],
    userQuote: "I asked Watt why my MPPT was showing 0W at 11am. He knew my panel specs and told me exactly what to check.",
    userName: "Lisa P.",
    userRig: "Van, 24V 300Ah",
    cta: "Ask Watt anything",
    ctaPath: "/support-hub",
  },
];

export default function JourneyTimeline() {
  const navigate = useNavigate();
  const { user } = useAuth();
  // Watt integration removed — using /try-it for focused wizard experience
  const [activeStage, setActiveStage] = useState<string>("discover");
  const [mounted, setMounted] = useState(false);
  const [headerRef, headerVisible] = useScrollReveal<HTMLDivElement>({ threshold: 0.1 });
  const timelineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 100);
    return () => clearTimeout(t);
  }, []);

  const active = STAGES.find((s) => s.id === activeStage) ?? STAGES[0];

  // Scroll active stage into view on mobile
  useEffect(() => {
    const el = timelineRef.current;
    if (!el) return;
    const activeBtn = el.querySelector(`[data-stage="${activeStage}"]`);
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  }, [activeStage]);

  return (
    <section className="py-16 md:py-24 px-4" style={{ background: "var(--color-surface-muted)", borderTop: "1px solid var(--color-border-light)", borderBottom: "1px solid var(--color-border-light)" }}>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div
          ref={headerRef}
          className={`text-center mb-12 md:mb-16 transition-all duration-700 ${headerVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"}`}
        >
          <span
            className="inline-flex items-center gap-2 text-[10px] font-black px-4 py-1.5 rounded-full tracking-widest uppercase mb-4"
            style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)", color: "var(--color-learn)" }}
          >
            <i className="ri-route-line" />
            Your Complete Journey
          </span>
          <h2 className="text-3xl md:text-4xl font-black leading-tight mb-3" style={{ color: "var(--color-ink)" }}>
            Five pillars. Two foundations.
            <br />
            <span style={{ color: "var(--color-learn)" }}>Your complete off-grid journey.</span>
          </h2>
          <p className="text-sm md:text-base max-w-xl mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            Understand it → Plan it → Build it → Monitor it → Live with it. Underpinned by Community and Ask Watt at every step.
          </p>
        </div>

        {/* Timeline strip */}
        <div
          ref={timelineRef}
          className={`relative mb-10 transition-all duration-700 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
        >
          {/* Connecting line (desktop) */}
          <div className="hidden md:block absolute top-6 left-[calc(100%/14)] right-[calc(100%/14)] h-0.5" style={{ background: "var(--color-border-light)" }} />

          {/* Stage buttons */}
          <div className="flex items-start justify-between gap-2 overflow-x-auto md:overflow-visible pb-2 md:pb-0" style={{ scrollbarWidth: "none" }}>
            {STAGES.map((stage, i) => {
              const isActive = activeStage === stage.id;
              const isPast = STAGES.findIndex((s) => s.id === activeStage) > i;
              return (
                <button
                  key={stage.id}
                  data-stage={stage.id}
                  onClick={() => setActiveStage(stage.id)}
                  className="flex flex-col items-center gap-2 min-w-[72px] md:min-w-0 flex-1 cursor-pointer group"
                >
                  {/* Circle */}
                  <div
                    className="w-12 h-12 flex items-center justify-center rounded-full transition-all duration-300 relative z-10"
                    style={{
                      background: isActive
                        ? stage.colorVar
                        : isPast
                          ? `color-mix(in srgb, ${stage.colorVar} 20%, white)`
                          : "white",
                      border: `2px solid ${isActive ? stage.colorVar : isPast ? stage.colorVar : "var(--color-border-light)"}`,

                      transform: isActive ? "scale(1.1)" : "scale(1)",
                    }}
                  >
                    <i
                      className={`${stage.icon} text-lg`}
                      style={{ color: isActive ? "white" : isPast ? stage.colorVar : "var(--color-ink-faint)" }}
                    />
                  </div>
                  {/* Label */}
                  <span
                    className="text-[10px] md:text-xs font-bold text-center transition-all duration-200 whitespace-nowrap"
                    style={{
                      color: isActive ? stage.colorVar : isPast ? "var(--color-ink-muted)" : "var(--color-ink-faint)",
                      fontWeight: isActive ? 800 : isPast ? 600 : 400,
                    }}
                  >
                    {stage.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active stage detail panel */}
        <div
          key={active.id}
          className={`rounded-2xl overflow-hidden border transition-all duration-500 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}
          style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)", animation: "fadeSlideUp 0.4s ease-out" }}
        >
          {/* Top bar */}
          <div
            className="px-6 py-4 flex items-center gap-3"
            style={{ background: `color-mix(in srgb, ${active.colorVar} 6%, transparent)`, borderBottom: `1px solid color-mix(in srgb, ${active.colorVar} 12%, transparent)` }}
          >
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg"
              style={{ background: active.colorVar }}
            >
              <i className={`${active.icon} text-sm text-white`} />
            </div>
            <div>
              <span
                className="text-[9px] font-black uppercase tracking-widest"
                style={{ color: active.colorVar }}
              >
                Stage {STAGES.findIndex((s) => s.id === active.id) + 1} of {STAGES.length}
              </span>
              <h3 className="text-lg font-extrabold" style={{ color: "var(--color-ink)" }}>
                {active.label}
              </h3>
            </div>
          </div>

          <div className="p-6 md:p-8">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* What you do */}
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
                  What you do
                </p>
                <p className="text-sm leading-relaxed mb-4" style={{ color: "var(--color-ink)" }}>
                  {active.whatYouDo}
                </p>
                <button
                  onClick={() => {
                    navigate(active.ctaPath);
                  }}
                  className="inline-flex items-center gap-2 text-sm font-bold px-5 py-2.5 rounded-xl text-white cursor-pointer whitespace-nowrap transition-all"
                  style={{ background: active.colorVar }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                >
                  {active.cta}
                  <i className="ri-arrow-right-line text-xs" />
                </button>
              </div>

              {/* What the platform gives you */}
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
                  What the platform gives you
                </p>
                <div className="flex flex-col gap-2.5">
                  {active.whatPlatformGives.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-2.5">
                      <div
                        className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5"
                        style={{ background: `color-mix(in srgb, ${active.colorVar} 12%, transparent)` }}
                      >
                        <i className="ri-check-line text-[10px]" style={{ color: active.colorVar }} />
                      </div>
                      <span className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* User quote */}
              <div
                className="rounded-xl p-5"
                style={{ background: `color-mix(in srgb, ${active.colorVar} 4%, var(--color-surface-muted))`, border: `1px solid color-mix(in srgb, ${active.colorVar} 10%, var(--color-border-light))` }}
              >
                <div className="flex items-center gap-1 mb-3">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <i key={star} className="ri-star-fill text-[10px]" style={{ color: "var(--color-warning)" }} />
                  ))}
                </div>
                <p className="text-sm leading-relaxed italic mb-4" style={{ color: "var(--color-ink)" }}>
                  "{active.userQuote}"
                </p>
                <div className="flex items-center gap-2.5">
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-full text-xs font-bold text-white"
                    style={{ background: active.colorVar }}
                  >
                    {active.userName.charAt(0)}
                  </div>
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{active.userName}</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{active.userRig}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom trust strip */}
        <div className={`flex flex-wrap items-center justify-center gap-6 mt-10 text-xs ${mounted ? "opacity-100" : "opacity-0"} transition-opacity duration-700 delay-300`}>
          {[
            { icon: "ri-shield-check-line", text: "Your build is the thread that connects everything" },
            { icon: "ri-loop-left-line", text: "The community gets stronger every time someone contributes" },
            { icon: "ri-user-heart-line", text: "From dream to daily life — and everything you give back" },
          ].map((item) => (
            <span key={item.text} className="flex items-center gap-1.5">
              <i className={`${item.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
              <span style={{ color: "var(--color-ink-muted)" }}>{item.text}</span>
            </span>
          ))}
        </div>
      </div>

      <style>{`
        @keyframes fadeSlideUp {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </section>
  );
}