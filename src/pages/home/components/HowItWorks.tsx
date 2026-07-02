import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useScrollReveal } from "@/hooks/useScrollReveal";
const TEXT       = "var(--color-ink)";
const TEXT_MUTED = "var(--color-ink-muted)";
const TEXT_FAINT = "var(--color-ink-faint)";
const BG_ALT     = "var(--color-surface)";
const BORDER     = "var(--color-border-light)";
const WHITE      = "var(--color-card)";

// ── 7-step journey — one per pillar ──────────────────────────────────────────
const STEPS = [
  {
    num: "01",
    pillar: "Understand It",
    label: "Learn what you need, at your level",
    sub: "The only learning platform that knows your actual rig, your location, and your knowledge level. A 5-question skill assessment routes you to the right level — beginner, intermediate, or licensed electrician. Then the Off-Grid Advisor AI explains every section using your specific components, not generic examples.",
    icon: "ri-book-open-line",
    colorVar: "var(--color-learn)",
    to: "/electrical-basics",
    cta: "Start Learning — Personalised",
    detail: "No credit card required. Skill assessment takes 2 minutes. Content adapts to beginners, intermediate members, and licensed electricians.",
    highlights: [
      "5-question skill assessment — Beginner to Expert",
      "Location-aware — your region's regulations, not generic",
      "Rig-aware — your components explained back to you",
      "Off-Grid Advisor AI — 'Apply to My Rig' is unique here",
    ],
  },
  {
    num: "02",
    pillar: "Plan It",
    label: "Context-aware planning — everything interconnected",
    sub: "Your loads, location, solar hours, cable runs, and local regs all talk to each other. Change one thing and the whole plan updates. No guessing, no padding — your actual system, sized correctly from real data.",
    icon: "ri-tools-line",
    colorVar: "var(--color-build)",
    to: "/new-rig",
    cta: "Start your plan",
    detail: "Free tools. Takes about 10 minutes from zero to a fully sized, interconnected system plan.",
    highlights: [
      "Load calculator — your real daily draw, no padding",
      "Component wizard — pre-filtered to your numbers",
      "Cable & fuse checker — regulation-aware for your region",
      "Everything interconnected — change one, update all",
    ],
  },
  {
    num: "03",
    pillar: "Build It",
    label: "From shopping list to switched on",
    sub: "Every competitor stops at 'here's your shopping list.' We help you actually install the thing. Auto-generated wiring diagrams, step-by-step safety checks, progress tracking, and contextual help from Watt who knows your exact components.",
    icon: "ri-hammer-line",
    colorVar: "#c2410c",
    to: "/build-hub",
    cta: "Open Build Guide",
    detail: "Build Guide is free. Wiring diagrams and safety checks are generated from your plan.",
    highlights: [
      "Auto-generated wiring diagrams from your plan",
      "Pre-energisation safety checklist",
      "Progress tracking — % done, what's next",
      "Stuck? Ask Watt — he knows your components",
    ],
  },
  {
    num: "04",
    pillar: "Monitor It",
    label: "Track SOC, catch problems early",
    sub: "Track your SOC daily, connect live monitoring hardware, get AI-powered morning briefings, and catch problems before they become expensive. Your system is a living thing — treat it that way.",
    icon: "ri-pulse-line",
    colorVar: "var(--color-connect)",
    to: "/rigs",
    cta: "Open my dashboard",
    detail: "SOC tracking is free. Live monitoring and AI briefings are Pro features.",
    highlights: [
      "SOC check-ins and streak tracking",
      "Live monitoring — Victron VRM + Renogy ONE",
      "AI morning briefing — personalised daily summary",
      "Health score and alerts",
    ],
  },
  {
    num: "05",
    pillar: "Live With It",
    label: "Plan trips around your solar",
    sub: "Trip planner, solar-friendly campsite finder, and viability checks — know if your system can handle the route before you leave. Every stop shows real solar hours and community intel.",
    icon: "ri-map-2-line",
    colorVar: "var(--color-premium)",
    to: "/trip-planner",
    cta: "Plan a trip",
    detail: "Trip planner and campsite finder are free. AI trip builder is a Pro feature.",
    highlights: [
      "Trip planner — route + solar viability",
      "Campsite finder — solar-friendly stops",
      "Community campsite intel and reports",
      "AI trip builder — optimised itineraries",
    ],
  },
  {
    num: "06",
    pillar: "Connect",
    label: "Join a build-aware community",
    sub: "A build-aware knowledge network — not a forum. Ask a question and the community sees your exact rig.",
    icon: "ri-group-line",
    colorVar: "var(--color-connect)",
    to: "/community-rigs",
    cta: "Browse community",
    detail: "Community is free. Join discussions, share your rig, and get help from others.",
    highlights: [
      "Build-aware knowledge network",
      "Ask a question and the community sees your exact rig",
      "Join discussions, share your rig, and get help from others",
    ],
  },
  {
    num: "07",
    pillar: "Support",
    label: "Ask Watt",
    sub: "AI that knows your rig + system. Answers in seconds. Escalates to community or expert if needed.",
    icon: "ri-robot-2-line",
    colorVar: "var(--color-learn)",
    to: "/support-hub",
    cta: "Ask anything",
    detail: "Support is free. Get answers in seconds. Escalates to community or expert if needed.",
    highlights: [
      "AI that knows your rig + system",
      "Answers in seconds",
      "Escalates to community or expert if needed",
    ],
  },
];

const FOUNDATIONS = [
  {
    id: "community",
    label: "Community",
    icon: "ri-group-line",
    color: "var(--color-connect)",
    desc: "A build-aware knowledge network — not a forum. Ask a question and the community sees your exact rig.",
    to: "/community-rigs",
    cta: "Browse community",
  },
  {
    id: "watt",
    label: "Ask Watt",
    icon: "ri-robot-2-line",
    color: "var(--color-learn)",
    desc: "AI that knows your rig + system. Answers in seconds. Escalates to community or expert if needed.",
    to: "/support-hub",
    cta: "Ask anything",
  },
];

export default function HowItWorks() {
  const navigate = useNavigate();
  const [activeStep, setActiveStep] = useState(0);
  const [headerRef, headerVisible] = useScrollReveal<HTMLDivElement>({ threshold: 0.1 });
  const [bodyRef, bodyVisible] = useScrollReveal<HTMLDivElement>({ threshold: 0.05 });

  const step = STEPS[activeStep];

  return (
    <section
      className="w-full py-20"
      style={{ background: BG_ALT, borderBottom: `1px solid ${BORDER}` }}
    >
      <div className="max-w-[1200px] mx-auto px-6">

        {/* Header */}
        <div
          ref={headerRef}
          className={`${headerVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} transition-all duration-700 text-center mb-14`}
        >
          <span
            className="inline-flex items-center gap-2 text-[10px] font-bold px-4 py-1.5 rounded-full mb-4 tracking-widest uppercase"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 10%, transparent)",
              border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)",
              color: "var(--color-learn)",
            }}
          >
            <i className="ri-route-line" />
            The Full Off-Grid Journey
          </span>
          <h2 className="text-3xl font-extrabold mb-3" style={{ color: TEXT }}>
            Seven pillars. Two foundations.
          </h2>
          <p className="text-sm max-w-lg mx-auto" style={{ color: TEXT_MUTED }}>
            Understand, plan, monitor, and travel — all context-aware, all interconnected. Underpinned by a build-aware community and a support engine that knows your system.
          </p>
          <p className="text-xs mt-2" style={{ color: TEXT_FAINT }}>
            Start with Plan — the other pillars open up as you go.
          </p>
        </div>

        {/* Interactive step layout */}
        <div
          ref={bodyRef}
          className={`flex flex-col lg:flex-row gap-4 ${bodyVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"} transition-all duration-500`}
        >

          {/* Left — step selector */}
          <div className="flex flex-col gap-2 lg:w-[300px] flex-shrink-0">
            {STEPS.map((s, i) => (
              <button
                key={s.num}
                onClick={() => setActiveStep(i)}
                className="flex items-center gap-4 p-4 rounded-xl text-left transition-all duration-200 cursor-pointer w-full"
                style={{
                  background: activeStep === i ? WHITE : "transparent",
                  border: activeStep === i
                    ? `1px solid color-mix(in srgb, ${s.colorVar} 30%, transparent)`
                    : "1px solid transparent",
                }}
                onMouseEnter={(e) => {
                  if (activeStep !== i) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.5)";
                }}
                onMouseLeave={(e) => {
                  if (activeStep !== i) (e.currentTarget as HTMLElement).style.background = "transparent";
                }}
              >
                <div
                  className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0 transition-all duration-200"
                  style={{
                    background: activeStep === i
                      ? s.colorVar
                      : `color-mix(in srgb, ${s.colorVar} 12%, transparent)`,
                  }}
                >
                  <i
                    className={`${s.icon} text-base`}
                    style={{ color: activeStep === i ? WHITE : s.colorVar }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className="text-[9px] font-black uppercase tracking-widest mb-0.5"
                    style={{ color: activeStep === i ? s.colorVar : TEXT_FAINT }}
                  >
                    Step {s.num} · {s.pillar}
                  </p>
                  <p
                    className="text-sm font-semibold leading-tight"
                    style={{ color: activeStep === i ? TEXT : TEXT_MUTED }}
                  >
                    {s.label}
                  </p>
                </div>
                {activeStep === i && (
                  <div className="ml-auto flex-shrink-0 w-5 h-5 flex items-center justify-center">
                    <i className="ri-arrow-right-s-line text-sm" style={{ color: s.colorVar }} />
                  </div>
                )}
              </button>
            ))}
          </div>

          {/* Right — step detail panel */}
          <div
            key={step.num}
            className="flex-1 rounded-2xl p-8 flex flex-col"
            style={{
              background: WHITE,
              border: `1px solid ${BORDER}`,
              animation: "fadeSlideIn 0.2s ease-out",
            }}
          >
            {/* Step number + icon */}
            <div className="flex items-start justify-between mb-6">
              <div
                className="w-16 h-16 flex items-center justify-center rounded-2xl"
                style={{ background: `color-mix(in srgb, ${step.colorVar} 10%, transparent)` }}
              >
                <i className={`${step.icon} text-3xl`} style={{ color: step.colorVar }} />
              </div>
              <span
                className="text-5xl font-black leading-none"
                style={{ color: `color-mix(in srgb, ${step.colorVar} 15%, transparent)` }}
              >
                {step.num}
              </span>
            </div>

            {/* Pillar label */}
            <div className="flex items-center gap-2 mb-2">
              <span
                className="text-[9px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full"
                style={{
                  background: `color-mix(in srgb, ${step.colorVar} 12%, transparent)`,
                  color: step.colorVar,
                  border: `1px solid color-mix(in srgb, ${step.colorVar} 20%, transparent)`,
                }}
              >
                {step.pillar}
              </span>
              <p
                className="text-[10px] font-black uppercase tracking-widest"
                style={{ color: step.colorVar }}
              >
                Step {step.num}
              </p>
            </div>

            <h3 className="text-2xl font-extrabold mb-3" style={{ color: TEXT }}>
              {step.label}
            </h3>
            <p className="text-sm leading-relaxed mb-6" style={{ color: TEXT_MUTED }}>
              {step.sub}
            </p>

            {/* Highlights */}
            <div className="flex flex-col gap-2 mb-8">
              {step.highlights.map((h) => (
                <div key={h} className="flex items-center gap-3">
                  <div
                    className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                    style={{ background: `color-mix(in srgb, ${step.colorVar} 12%, transparent)` }}
                  >
                    <i className="ri-check-line text-[10px]" style={{ color: step.colorVar }} />
                  </div>
                  <span className="text-sm" style={{ color: TEXT_MUTED }}>{h}</span>
                </div>
              ))}
            </div>

            {/* Detail note */}
            <div
              className="flex items-center gap-2 px-4 py-3 rounded-xl mb-6"
              style={{
                background: `color-mix(in srgb, ${step.colorVar} 6%, transparent)`,
                border: `1px solid color-mix(in srgb, ${step.colorVar} 15%, transparent)`,
              }}
            >
              <i className="ri-information-line text-sm flex-shrink-0" style={{ color: step.colorVar }} />
              <p className="text-xs" style={{ color: TEXT_MUTED }}>{step.detail}</p>
            </div>

            {/* CTA */}
            <div className="mt-auto flex items-center gap-3 flex-wrap">
              <button
                onClick={() => {
                  navigate(step.to);
                }}
                className="inline-flex items-center gap-2 text-white text-sm font-bold px-6 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap"
                style={{ background: step.colorVar }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
              >
                {step.cta}
                <i className="ri-arrow-right-line text-xs" />
              </button>
              {activeStep < STEPS.length - 1 && (
                <button
                  onClick={() => setActiveStep(activeStep + 1)}
                  className="inline-flex items-center gap-2 text-sm font-semibold px-6 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap"
                  style={{ border: `1px solid ${BORDER}`, color: TEXT_MUTED, background: "transparent" }}
                  onMouseEnter={(e) => {
                    (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${step.colorVar} 40%, transparent)`;
                    (e.currentTarget as HTMLElement).style.color = TEXT;
                  }}
                  onMouseLeave={(e) => {
                    (e.currentTarget as HTMLElement).style.borderColor = BORDER;
                    (e.currentTarget as HTMLElement).style.color = TEXT_MUTED;
                  }}
                >
                  Next: {STEPS[activeStep + 1].pillar}
                  <i className="ri-arrow-right-line text-xs" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Step progress dots */}
        <div className="flex items-center justify-center gap-2 mt-8">
          {STEPS.map((s, i) => (
            <button
              key={s.num}
              onClick={() => setActiveStep(i)}
              className="transition-all duration-200 cursor-pointer rounded-full"
              style={{
                width: activeStep === i ? "24px" : "8px",
                height: "8px",
                background: activeStep === i ? s.colorVar : BORDER,
              }}
            />
          ))}
        </div>

        {/* Foundation strip */}
        <div className="mt-12 max-w-3xl mx-auto">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="h-px flex-1" style={{ background: "linear-gradient(to right, transparent, #d0c9bc)" }} />
            <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: "#a0a89e" }}>Two Foundations — Everything Sits On These</span>
            <div className="h-px flex-1" style={{ background: "linear-gradient(to left, transparent, #d0c9bc)" }} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {FOUNDATIONS.map((f) => (
              <Link
                key={f.id}
                to={f.to}
                className="flex items-center gap-4 p-4 rounded-2xl border text-left transition-all cursor-pointer group"
                style={{
                  background: WHITE,
                  borderColor: BORDER,
                }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = f.color;
                  (e.currentTarget as HTMLElement).style.background = `color-mix(in srgb, ${f.color} 4%, white)`;
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = BORDER;
                  (e.currentTarget as HTMLElement).style.background = WHITE;
                }}
              >
                <div
                  className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                  style={{ background: `color-mix(in srgb, ${f.color} 12%, transparent)` }}
                >
                  <i className={`${f.icon} text-lg`} style={{ color: f.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h4 className="text-sm font-bold" style={{ color: TEXT }}>{f.label}</h4>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${f.color} 10%, transparent)`, color: f.color, border: `1px solid color-mix(in srgb, ${f.color} 20%, transparent)` }}>
                      {f.cta}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: TEXT_MUTED }}>{f.desc}</p>
                </div>
                <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "#a0a89e" }} />
              </Link>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(6px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </section>
  );
}
