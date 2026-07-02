import { useState } from "react";
import { Link } from "react-router-dom";
import { useScrollReveal } from "@/hooks/useScrollReveal";

// ── Read palette colours from CSS vars (set by lib/palette.ts) ───────────────
function cv(name: string) { return `var(${name})`; }
const C_LEARN   = cv("--color-learn");
const C_BUILD   = cv("--color-build");
const C_CONNECT = cv("--color-connect");

const TEXT       = "var(--color-ink)";
const TEXT_MUTED = "var(--color-ink-muted)";
const TEXT_FAINT = "var(--color-ink-faint)";
const BG_ALT     = "var(--color-surface)";
const BORDER     = "var(--color-border-light)";

const PILLARS = [
  {
    id: "learn",
    icon: "ri-book-open-line",
    color: C_LEARN,
    label: "Learn",
    tagline: "From zero to confident",
    headline: "Everything you need — tailored to your equipment",
    desc: "18 chapters of electrical theory, 20+ practical guides, buyers guides, troubleshooting trees, and regulations — all filtered to the gear you're actually running. Written by members who made the mistakes so you don't have to.",
    links: [
      { label: "Electrical 101 — Start Here", to: "/electrical-basics", badge: "Beginner" },
      { label: "Buyers Guide — Matched to Your Setup", to: "/buyers-guide", badge: "Guide" },
      { label: "Troubleshooting", to: "/troubleshooting", badge: "Practical" },
      { label: "Regulations & Compliance", to: "/regulations", badge: "Reference" },
    ],
    cta: "Browse all guides",
    ctaTo: "/resource-hub",
  },
  {
    id: "community",
    icon: "ri-group-line",
    color: C_CONNECT,
    label: "Community",
    tagline: "Help from people running your gear",
    headline: "Get help from experienced members with the same equipment as you",
    desc: "Not generic forum advice. The community sees your exact build — your battery, your panels, your loads, your location. Ask a question and get answers from people who've built the same thing, in the same climate, with the same gear.",
    links: [
      { label: "Community Q&A", to: "/community", badge: "Active" },
      { label: "Community Rigs", to: "/community-rigs", badge: "New" },
      { label: "Price Tracker", to: "/price-tracker", badge: "Live" },
      { label: "Experience Reports", to: "/community", badge: "Real" },
    ],
    cta: "Find your people",
    ctaTo: "/community",
  },
  {
    id: "build",
    icon: "ri-settings-3-line",
    color: C_BUILD,
    label: "Build & Plan",
    tagline: "Plan your trip, not just your campsite",
    headline: "Your system decides where you can go — and how long you can stay",
    desc: "Load calculator, component wizard, cable sizer — all sized from your real data. Then plan trips around your solar yield, not just distance. Know your energy budget before you leave.",
    links: [
      { label: "Load Planner", to: "/rigs", badge: "Free" },
      { label: "Component Wizard", to: "/component-wizard", badge: "Free" },
      { label: "Trip Planner", to: "/trip-planner", badge: "Free" },
      { label: "Campsite Finder", to: "/campsites", badge: "Personalised" },
    ],
    cta: "Start building",
    ctaTo: "/rigs",
  },
];

export default function ThreePillars() {
  const [active, setActive] = useState("learn");
  const pillar = PILLARS.find((p) => p.id === active) ?? PILLARS[0];
  const [sectionRef, sectionVisible] = useScrollReveal<HTMLDivElement>({ threshold: 0.08 });

  return (
    <section className="px-6 py-14" style={{ background: BG_ALT, borderBottom: `1px solid ${BORDER}` }}>
      <div
        ref={sectionRef}
        className={`max-w-6xl mx-auto ${sectionVisible ? "reveal-visible" : "reveal-hidden"}`}
      >

        {/* Section label */}
        <div className="flex items-center gap-3 mb-10">
          <span className="inline-flex items-center gap-2 text-[10px] font-bold px-4 py-1.5 rounded-full tracking-widest uppercase" style={{ background: "color-mix(in srgb, var(--color-learn) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)", color: C_LEARN }}>
            <i className="ri-layout-grid-line" />
            What&apos;s Here
          </span>
          <div className="flex-1 h-px" style={{ background: BORDER }} />
          <p className="text-xs hidden sm:block" style={{ color: TEXT_FAINT }}>
            Three things that work together — learn, build, share
          </p>
        </div>

        {/* Tab row */}
        <div className="flex items-center gap-2 mb-8 rounded-2xl p-1.5 w-fit" style={{ background: "white", border: `1px solid ${BORDER}` }}>
          {PILLARS.map((p) => (
            <button
              key={p.id}
              onClick={() => setActive(p.id)}
              className="flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 cursor-pointer whitespace-nowrap"
              style={
                active === p.id
                  ? { background: p.color, color: "#fff", border: "1px solid transparent" }
                  : { color: TEXT_MUTED, border: "1px solid transparent", background: "transparent" }
              }
            >
              <div className="w-5 h-5 flex items-center justify-center">
                <i className={`${p.icon} text-sm`} style={{ color: active === p.id ? "#fff" : p.color }} />
              </div>
              {p.label}
            </button>
          ))}
        </div>

        {/* Content panel */}
        <div
          key={pillar.id}
          className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start"
          style={{ animation: "fadeSlideIn 0.25s ease-out" }}
        >
          {/* Left — description */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: pillar.color }}>
                {pillar.tagline}
              </span>
            </div>
            <h3 className="text-2xl font-extrabold mb-4 leading-snug" style={{ color: TEXT }}>
              {pillar.headline}
            </h3>
            <p className="text-sm leading-relaxed mb-6" style={{ color: TEXT_MUTED }}>
              {pillar.desc}
            </p>
            <Link
              to={pillar.ctaTo}
              className="inline-flex items-center gap-2 text-sm font-bold px-5 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: `color-mix(in srgb, ${pillar.color} 12%, transparent)`, border: `1px solid color-mix(in srgb, ${pillar.color} 30%, transparent)`, color: pillar.color }}
            >
              {pillar.cta}
              <i className="ri-arrow-right-line text-xs" />
            </Link>
          </div>

          {/* Right — links */}
          <div className="space-y-2">
            {pillar.links.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className="flex items-center justify-between w-full px-4 py-3.5 rounded-xl transition-all cursor-pointer group"
                style={{ background: "white", border: `1px solid ${BORDER}` }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${pillar.color} 40%, transparent)`; (e.currentTarget as HTMLElement).style.background = `color-mix(in srgb, ${pillar.color} 5%, white)`; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = BORDER; (e.currentTarget as HTMLElement).style.background = "white"; }}
              >
                <div className="flex items-center gap-3">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `color-mix(in srgb, ${pillar.color} 12%, transparent)` }}>
                    <i className={`${pillar.icon} text-xs`} style={{ color: pillar.color }} />
                  </div>
                  <span className="text-sm transition-colors" style={{ color: TEXT_MUTED }}>
                    {link.label}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: `color-mix(in srgb, ${pillar.color} 12%, transparent)`, color: pillar.color }}>
                    {link.badge}
                  </span>
                  <i className="ri-arrow-right-line text-xs" style={{ color: TEXT_FAINT }} />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </section>
  );
}
