/**
 * CommunityShowcase — "You're Not Building Alone"
 *
 * Rotating 4-panel section hitting all four emotions:
 *   Panel 1 — BELONGING   "These are my people"
 *   Panel 2 — CREDIBILITY "Real builds, real people"
 *   Panel 3 — FOMO        "Active right now"
 *   Panel 4 — SAFETY      "You'll never be stuck"
 *
 * Auto-rotates every 4.5s. Manual dot override. Live stats from Supabase.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useScrollReveal } from "@/hooks/useScrollReveal";

const ACCENT = "var(--color-learn)";
const BUILD = "var(--color-build)";
const CONNECT = "var(--color-connect)";
const TEXT = "var(--color-ink)";
const TEXT_MUTED = "var(--color-ink-muted)";
const TEXT_FAINT = "var(--color-ink-faint)";
const BORDER = "var(--color-border-light)";
const BG = "var(--color-surface-subtle)";

// ── Mock community members for the Belonging panel ────────────────────────────
const COMMUNITY_MEMBERS = [
  {
    name: "Matt K.",
    location: "Perth, WA",
    rig: "Troopy Overland",
    avatar: "https://readdy.ai/api/search-image?query=friendly%20Australian%20man%20in%20his%2030s%20outdoors%20near%20a%204WD%20vehicle%2C%20casual%20outdoor%20clothing%2C%20warm%20natural%20light%2C%20genuine%20smile%2C%20earthy%20tones%2C%20portrait%20style&width=80&height=80&seq=member-matt-au-2026&orientation=squarish",
    quote: "Finally found people who actually understand what I'm building. No more generic forum advice.",
    tags: ["4WD", "LiFePO4", "Victron"],
    voltage: "12V",
  },
  {
    name: "Sarah T.",
    location: "Oxford Canal, UK",
    rig: "Narrowboat Liveaboard",
    avatar: "https://readdy.ai/api/search-image?query=friendly%20British%20woman%20in%20her%2040s%20near%20a%20canal%20narrowboat%2C%20casual%20clothing%2C%20warm%20afternoon%20light%2C%20genuine%20smile%2C%20earthy%20tones%2C%20portrait%20style&width=80&height=80&seq=member-sarah-uk-2026&orientation=squarish",
    quote: "The community saw my exact setup and gave me answers that actually applied to my boat.",
    tags: ["Narrowboat", "Marine", "Renogy"],
    voltage: "12V",
  },
  {
    name: "Jake R.",
    location: "Bozeman, Montana",
    rig: "Off-Grid Cabin",
    avatar: "https://readdy.ai/api/search-image?query=friendly%20American%20man%20in%20his%2040s%20outdoors%20near%20a%20log%20cabin%20in%20Montana%2C%20flannel%20shirt%2C%20warm%20natural%20light%2C%20genuine%20smile%2C%20earthy%20tones%2C%20portrait%20style&width=80&height=80&seq=member-jake-us-2026&orientation=squarish",
    quote: "847 members with similar setups. I found three people running the exact same battery bank.",
    tags: ["Cabin", "Battle Born", "800W Solar"],
    voltage: "12V",
  },
];

// ── Mock recent activity for the FOMO panel ───────────────────────────────────
const RECENT_ACTIVITY = [
  { user: "Lukas B.", action: "asked about cable sizing for a 400W array", time: "2 min ago", icon: "ri-question-line", color: ACCENT },
  { user: "Emma W.", action: "shared her Sprinter build — 525W solar, full Victron", time: "8 min ago", icon: "ri-tools-line", color: BUILD },
  { user: "Tom H.", action: "got an expert answer on AS/NZS 3001 compliance", time: "14 min ago", icon: "ri-user-star-line", color: "var(--color-build)" },
  { user: "Priya S.", action: "completed her first SOC check-in streak — 7 days", time: "22 min ago", icon: "ri-fire-line", color: "var(--color-warning)" },
  { user: "Chris M.", action: "found a solar-friendly campsite near Kakadu", time: "31 min ago", icon: "ri-map-pin-line", color: CONNECT },
  { user: "Anna K.", action: "asked Watt about battery drain — got an answer in 8 seconds", time: "45 min ago", icon: "ri-robot-2-line", color: ACCENT },
];

// ── Featured build for the Credibility panel ──────────────────────────────────
const FEATURED_BUILD = {
  name: "Jake R.",
  location: "Bozeman, Montana",
  buildName: "Montana Off-Grid Cabin",
  image: "https://readdy.ai/api/search-image?query=rustic%20off-grid%20log%20cabin%20in%20Montana%20wilderness%20with%20solar%20panels%20on%20metal%20roof%2C%20dense%20pine%20forest%20surrounding%2C%20snow-capped%20mountains%20in%20background%2C%20clear%20blue%20sky%2C%20warm%20afternoon%20light%2C%20remote%20homestead%2C%20photorealistic%20wide%20angle&width=800&height=500&seq=featured-build-cabin-2026&orientation=landscape",
  specs: { solar: "800W", battery: "300Ah LiFePO4", autonomy: "4 days", cost: "$4,200 USD" },
  upvotes: 203,
  views: 4120,
  tags: ["cabin", "off-grid", "battle-born", "montana"],
  quote: "The community helped me size this correctly. First attempt, no mistakes.",
};

// ── Panel definitions ─────────────────────────────────────────────────────────
const PANELS = [
  { id: "belonging",   label: "Belonging",   icon: "ri-heart-line",       color: ACCENT },
  { id: "credibility", label: "Credibility", icon: "ri-shield-check-line", color: BUILD },
  { id: "fomo",        label: "Active Now",  icon: "ri-live-line",         color: "var(--color-build)" },
  { id: "safety",      label: "Support",     icon: "ri-lifebuoy-line",     color: CONNECT },
];

// ── Live stats hook ───────────────────────────────────────────────────────────
function useLiveStats() {
  const [stats, setStats] = useState({ questions: 0, answers: 0, builds: 0, campsites: 0 });

  useEffect(() => {
    supabase.functions.invoke("community-stats").then(({ data }) => {
      if (data) {
        setStats({
          questions: data.questionCount ?? data.answersThisWeek ?? 0,
          answers: data.answersThisWeek ?? 0,
          builds: data.buildsThisMonth ?? 0,
          campsites: data.solarScoredCampsites ?? 0,
        });
      }
    }).catch(() => {/* ignore */});
  }, []);

  return stats;
}

// ── Panel: Belonging ──────────────────────────────────────────────────────────
function BelongingPanel({ stats }: { stats: ReturnType<typeof useLiveStats> }) {
  return (
    <div className="flex flex-col h-full">
      <div className="mb-5">
        <p className="text-2xl md:text-3xl font-extrabold leading-tight mb-2" style={{ color: TEXT }}>
          These are your people.
          <br />
          <span style={{ color: ACCENT }}>They get it.</span>
        </p>
        <p className="text-sm leading-relaxed" style={{ color: TEXT_MUTED }}>
          Not a generic forum. A community of members who've been exactly where you are — same gear, same climate, same questions.
        </p>
      </div>

      {/* Member cards */}
      <div className="flex flex-col gap-3 flex-1">
        {COMMUNITY_MEMBERS.map((m) => (
          <div
            key={m.name}
            className="flex items-start gap-3 p-3 rounded-xl"
            style={{ background: "white", border: `1px solid ${BORDER}` }}
          >
            <div className="w-10 h-10 rounded-full overflow-hidden flex-shrink-0">
              <img src={m.avatar} alt={m.name} className="w-full h-full object-cover object-top" loading="lazy" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                <span className="text-xs font-bold" style={{ color: TEXT }}>{m.name}</span>
                <span className="text-[10px]" style={{ color: TEXT_FAINT }}>{m.location}</span>
                <span
                  className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: `color-mix(in srgb, ${ACCENT} 10%, transparent)`, color: ACCENT }}
                >
                  {m.rig}
                </span>
              </div>
              <p className="text-xs leading-relaxed italic" style={{ color: TEXT_MUTED }}>&ldquo;{m.quote}&rdquo;</p>
              <div className="flex flex-wrap gap-1 mt-1.5">
                {m.tags.map((t) => (
                  <span key={t} className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: TEXT_FAINT }}>
                    {t}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Stat */}
      <div className="mt-4 flex items-center gap-2 pt-4" style={{ borderTop: `1px solid ${BORDER}` }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${ACCENT} 10%, transparent)` }}>
          <i className="ri-group-line text-sm" style={{ color: ACCENT }} />
        </div>
        <p className="text-xs" style={{ color: TEXT_MUTED }}>
          <span className="font-bold" style={{ color: TEXT }}>
            {stats.builds > 0 ? `${stats.builds}+ members` : "Thousands of members"}
          </span>{" "}
          have shared their rigs. Find people running your exact gear.
        </p>
        <Link
          to="/community-rigs"
          className="ml-auto flex items-center gap-1 text-xs font-bold whitespace-nowrap cursor-pointer"
          style={{ color: ACCENT }}
        >
          Browse <i className="ri-arrow-right-line text-xs" />
        </Link>
      </div>
    </div>
  );
}

// ── Panel: Credibility ────────────────────────────────────────────────────────
function CredibilityPanel() {
  return (
    <div className="flex flex-col h-full">
      <div className="mb-4">
        <p className="text-2xl md:text-3xl font-extrabold leading-tight mb-2" style={{ color: TEXT }}>
          Real builds.
          <br />
          <span style={{ color: BUILD }}>Real people. Verified.</span>
        </p>
        <p className="text-sm leading-relaxed" style={{ color: TEXT_MUTED }}>
          Every build is submitted by the builder, reviewed by the community, and verified against real specs. No marketing fluff.
        </p>
      </div>

      {/* Featured build card */}
      <div className="rounded-2xl overflow-hidden flex-1" style={{ border: `1px solid ${BORDER}` }}>
        <div className="relative h-44 overflow-hidden">
          <img
            src={FEATURED_BUILD.image}
            alt={FEATURED_BUILD.buildName}
            className="w-full h-full object-cover object-top"
          />
          <div className="absolute inset-0" style={{ background: "linear-gradient(to top, color-mix(in srgb, var(--color-ink) 70%, transparent) 0%, transparent 55%)" }} />
          <div className="absolute top-3 left-3">
            <span
              className="flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full"
              style={{ background: "color-mix(in srgb, var(--color-card) 92%, transparent)", color: BUILD }}
            >
              <i className="ri-shield-check-line text-[10px]" />
              Community Verified
            </span>
          </div>
          <div className="absolute bottom-3 left-3 right-3">
            <p className="text-sm font-bold text-white">{FEATURED_BUILD.buildName}</p>
            <p className="text-[11px] text-white/70">{FEATURED_BUILD.name} · {FEATURED_BUILD.location}</p>
          </div>
        </div>

        <div className="p-4">
          {/* Specs grid */}
          <div className="grid grid-cols-4 gap-2 mb-3">
            {Object.entries(FEATURED_BUILD.specs).map(([k, v]) => (
              <div key={k} className="text-center p-2 rounded-lg" style={{ background: BG }}>
                <p className="text-xs font-black" style={{ color: BUILD }}>{v}</p>
                <p className="text-[9px] capitalize" style={{ color: TEXT_FAINT }}>{k}</p>
              </div>
            ))}
          </div>

          {/* Quote */}
          <p className="text-xs italic leading-relaxed mb-3" style={{ color: TEXT_MUTED }}>
            &ldquo;{FEATURED_BUILD.quote}&rdquo;
          </p>

          {/* Footer */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-xs" style={{ color: TEXT_FAINT }}>
                <i className="ri-arrow-up-line text-[10px]" />{FEATURED_BUILD.upvotes}
              </span>
              <span className="flex items-center gap-1 text-xs" style={{ color: TEXT_FAINT }}>
                <i className="ri-eye-line text-[10px]" />{FEATURED_BUILD.views.toLocaleString()}
              </span>
            </div>
            <Link
              to="/community-rigs"
              className="flex items-center gap-1 text-xs font-bold cursor-pointer"
              style={{ color: BUILD }}
            >
              View build <i className="ri-arrow-right-line text-xs" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Panel: FOMO ───────────────────────────────────────────────────────────────
function FomoPanel({ stats }: { stats: ReturnType<typeof useLiveStats> }) {
  const [visibleCount, setVisibleCount] = useState(3);

  useEffect(() => {
    const t = setInterval(() => {
      setVisibleCount((c) => Math.min(c + 1, RECENT_ACTIVITY.length));
    }, 800);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="flex flex-col h-full">
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <div
            className="w-2 h-2 rounded-full flex-shrink-0"
            style={{ background: "var(--color-build)", animation: "pulse-dot 2s cubic-bezier(0.4,0,0.6,1) infinite" }}
          />
          <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-build)" }}>Live Activity</span>
        </div>
        <p className="text-2xl md:text-3xl font-extrabold leading-tight mb-2" style={{ color: TEXT }}>
          Happening right now.
          <br />
          <span style={{ color: "var(--color-build)" }}>Don&apos;t miss it.</span>
        </p>
        <p className="text-sm leading-relaxed" style={{ color: TEXT_MUTED }}>
          {stats.answers > 0 ? `${stats.answers} questions answered this week.` : "Questions answered every day."} The community is always active.
        </p>
      </div>

      {/* Activity feed */}
      <div className="flex flex-col gap-2 flex-1">
        {RECENT_ACTIVITY.slice(0, visibleCount).map((item, i) => (
          <div
            key={i}
            className="flex items-start gap-3 p-3 rounded-xl transition-all"
            style={{
              background: "white",
              border: `1px solid ${BORDER}`,
              opacity: i < visibleCount ? 1 : 0,
              transform: i < visibleCount ? "translateY(0)" : "translateY(8px)",
              transition: "opacity 0.4s ease, transform 0.4s ease",
            }}
          >
            <div
              className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: `color-mix(in srgb, ${item.color} 12%, transparent)` }}
            >
              <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs leading-snug" style={{ color: TEXT }}>
                <span className="font-bold">{item.user}</span>{" "}
                <span style={{ color: TEXT_MUTED }}>{item.action}</span>
              </p>
              <p className="text-[10px] mt-0.5" style={{ color: TEXT_FAINT }}>{item.time}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${BORDER}` }}>
        <Link
          to="/community-hub"
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-sm font-bold cursor-pointer transition-all"
          style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)", border: "1px solid color-mix(in srgb, var(--color-build) 20%, transparent)" }}
        >
          <i className="ri-group-line" />
          Join the community
          <i className="ri-arrow-right-line text-xs" />
        </Link>
      </div>
    </div>
  );
}

// ── Panel: Safety ─────────────────────────────────────────────────────────────
function SafetyPanel() {
  const LAYERS = [
    {
      num: "1",
      label: "Ask Watt",
      time: "Seconds",
      icon: "ri-robot-2-line",
      color: ACCENT,
      desc: "AI that knows your exact rig, components, and location. Answers in seconds, not hours.",
      examples: ["What cable size for my fridge?", "Why is my SOC dropping overnight?"],
    },
    {
      num: "2",
      label: "Community",
      time: "Hours",
      icon: "ri-group-line",
      color: CONNECT,
      desc: "The community sees your exact build attached to your question. No generic advice.",
      examples: ["Anyone tried this inverter in a van?", "Best angle for Pacific NW?"],
    },
    {
      num: "3",
      label: "Expert Layer",
      time: "&lt;4 hrs",
      icon: "ri-user-star-line",
      color: "var(--color-build)",
      desc: "Licensed electricians validate safety-critical answers. Every response is traceable.",
      examples: ["Is my wiring AS/NZS 3001 compliant?", "Safe to parallel these batteries?"],
    },
  ];

  return (
    <div className="flex flex-col h-full">
      <div className="mb-5">
        <p className="text-2xl md:text-3xl font-extrabold leading-tight mb-2" style={{ color: TEXT }}>
          You&apos;ll never be
          <br />
          <span style={{ color: CONNECT }}>stuck alone.</span>
        </p>
        <p className="text-sm leading-relaxed" style={{ color: TEXT_MUTED }}>
          Three layers of help. Every question starts with Watt. If you need more, the community sees your rig. Safety-critical? An expert validates it.
        </p>
      </div>

      <div className="flex flex-col gap-3 flex-1">
        {LAYERS.map((layer, i) => (
          <div
            key={layer.num}
            className="flex items-start gap-3 p-3 rounded-xl"
            style={{ background: "white", border: `1px solid ${BORDER}` }}
          >
            <div className="flex flex-col items-center gap-1 flex-shrink-0">
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl"
                style={{ background: `color-mix(in srgb, ${layer.color} 12%, transparent)` }}
              >
                <i className={`${layer.icon} text-sm`} style={{ color: layer.color }} />
              </div>
              {i < LAYERS.length - 1 && (
                <div className="w-px h-3" style={{ background: BORDER }} />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span className="text-xs font-bold" style={{ color: TEXT }}>{layer.label}</span>
                <span
                  className="text-[9px] font-black px-2 py-0.5 rounded-full"
                  style={{ background: `color-mix(in srgb, ${layer.color} 10%, transparent)`, color: layer.color }}
                  dangerouslySetInnerHTML={{ __html: layer.time }}
                />
              </div>
              <p className="text-xs leading-relaxed mb-1.5" style={{ color: TEXT_MUTED }}>{layer.desc}</p>
              <div className="flex flex-wrap gap-1">
                {layer.examples.map((ex) => (
                  <span key={ex} className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: TEXT_FAINT }}>
                    &ldquo;{ex}&rdquo;
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-4" style={{ borderTop: `1px solid ${BORDER}` }}>
        <Link
          to="/support-hub"
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl text-sm font-bold cursor-pointer transition-all"
          style={{ background: `color-mix(in srgb, ${ACCENT} 10%, transparent)`, color: ACCENT, border: `1px solid color-mix(in srgb, ${ACCENT} 20%, transparent)` }}
        >
          <i className="ri-robot-2-line" />
          Ask your first question — free
          <i className="ri-arrow-right-line text-xs" />
        </Link>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function CommunityShowcase() {
  const [activePanel, setActivePanel] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.1 });
  const stats = useLiveStats();
  const autoPlayRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startAutoPlay = useCallback(() => {
    if (autoPlayRef.current) clearInterval(autoPlayRef.current);
    autoPlayRef.current = setInterval(() => {
      setActivePanel((p) => (p + 1) % PANELS.length);
    }, 4500);
  }, []);

  useEffect(() => {
    if (isAutoPlaying) {
      startAutoPlay();
    } else {
      if (autoPlayRef.current) clearInterval(autoPlayRef.current);
    }
    return () => { if (autoPlayRef.current) clearInterval(autoPlayRef.current); };
  }, [isAutoPlaying, startAutoPlay]);

  function handleDotClick(i: number) {
    setActivePanel(i);
    setIsAutoPlaying(false);
    // Resume auto-play after 8s of inactivity
    setTimeout(() => setIsAutoPlaying(true), 8000);
  }

  const panel = PANELS[activePanel];

  return (
    <section className="py-16 px-4" style={{ background: BG, borderBottom: `1px solid ${BORDER}` }}>
      <style>{`
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes panel-in {
          from { opacity: 0; transform: translateX(12px); }
          to { opacity: 1; transform: translateX(0); }
        }
        .panel-animate { animation: panel-in 0.4s cubic-bezier(0.22, 1, 0.36, 1) forwards; }
      `}</style>

      <div className="max-w-6xl mx-auto" ref={ref}>
        {/* Section header */}
        <div className={`text-center mb-10 transition-all duration-700 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}>
          <span
            className="inline-flex items-center gap-2 text-[10px] font-black px-4 py-1.5 rounded-full tracking-widest uppercase mb-3"
            style={{ background: `color-mix(in srgb, ${ACCENT} 8%, transparent)`, border: `1px solid color-mix(in srgb, ${ACCENT} 18%, transparent)`, color: ACCENT }}
          >
            <i className="ri-group-line" />
            Community
          </span>
          <h2 className="text-3xl md:text-4xl font-extrabold leading-tight mb-3" style={{ color: TEXT }}>
            You&apos;re not building alone.
          </h2>
          <p className="text-base max-w-lg mx-auto" style={{ color: TEXT_MUTED }}>
            A build-aware community, not a forum. Real members, real rigs, real answers.
          </p>
        </div>

        {/* Main layout: left panel selector + right content */}
        <div className={`grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 transition-all duration-700 delay-100 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}>

          {/* Left: panel selector */}
          <div className="flex flex-row lg:flex-col gap-2">
            {PANELS.map((p, i) => {
              const isActive = activePanel === i;
              return (
                <button
                  key={p.id}
                  onClick={() => handleDotClick(i)}
                  className="flex items-center gap-3 px-4 py-3 rounded-2xl border text-left transition-all cursor-pointer flex-1 lg:flex-none"
                  style={{
                    background: isActive ? "white" : "transparent",
                    borderColor: isActive ? p.color : "transparent",
                    borderWidth: "1.5px",
                  }}
                >
                  <div
                    className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                    style={{ background: isActive ? `color-mix(in srgb, ${p.color} 12%, transparent)` : `color-mix(in srgb, ${p.color} 6%, transparent)` }}
                  >
                    <i className={`${p.icon} text-sm`} style={{ color: p.color }} />
                  </div>
                  <div className="hidden lg:block">
                    <p className="text-sm font-bold" style={{ color: isActive ? TEXT : TEXT_MUTED }}>{p.label}</p>
                    {isActive && (
                      <div className="mt-1 h-0.5 rounded-full" style={{ background: p.color, width: "100%" }} />
                    )}
                  </div>
                  {/* Mobile: just show label */}
                  <span className="lg:hidden text-xs font-bold" style={{ color: isActive ? TEXT : TEXT_MUTED }}>{p.label}</span>
                </button>
              );
            })}

            {/* Auto-play indicator — desktop only */}
            <div className="hidden lg:flex items-center gap-2 mt-4 px-2">
              <div className="flex gap-1">
                {PANELS.map((_, i) => (
                  <div
                    key={i}
                    className="rounded-full transition-all duration-300"
                    style={{
                      width: activePanel === i ? "16px" : "5px",
                      height: "5px",
                      background: activePanel === i ? panel.color : BORDER,
                    }}
                  />
                ))}
              </div>
              <span className="text-[9px]" style={{ color: TEXT_FAINT }}>
                {isAutoPlaying ? "Auto" : "Manual"}
              </span>
            </div>
          </div>

          {/* Right: active panel content */}
          <div
            key={activePanel}
            className="panel-animate rounded-2xl p-6 md:p-8 min-h-[480px] flex flex-col"
            style={{ background: "white", border: `1.5px solid ${panel.color}30` }}
          >
            {activePanel === 0 && <BelongingPanel stats={stats} />}
            {activePanel === 1 && <CredibilityPanel />}
            {activePanel === 2 && <FomoPanel stats={stats} />}
            {activePanel === 3 && <SafetyPanel />}
          </div>
        </div>

        {/* Bottom CTA strip */}
        <div
          className={`mt-8 rounded-2xl p-6 flex flex-col md:flex-row items-center gap-5 transition-all duration-700 delay-200 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}
          style={{ background: "white", border: `1px solid ${BORDER}` }}
        >
          <div className="flex items-center gap-4 flex-1">
            <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `color-mix(in srgb, ${ACCENT} 10%, transparent)` }}>
              <i className="ri-group-line text-xl" style={{ color: ACCENT }} />
            </div>
            <div>
              <p className="text-sm font-bold mb-0.5" style={{ color: TEXT }}>
                Join the home of off-grid
              </p>
              <p className="text-xs" style={{ color: TEXT_MUTED }}>
                No credit card needed. Your rig, your community, your home base.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3 flex-shrink-0 flex-wrap">
            <Link
              to="/signup"
              className="flex items-center gap-2 text-white text-sm font-bold px-5 py-2.5 rounded-full cursor-pointer whitespace-nowrap transition-all"
              style={{ background: ACCENT }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.85"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
            >
              <i className="ri-leaf-line" />
              Join free
            </Link>
            <Link
              to="/community-hub"
              className="flex items-center gap-2 text-sm font-semibold px-5 py-2.5 rounded-full cursor-pointer whitespace-nowrap transition-all"
              style={{ border: `1px solid ${BORDER}`, color: TEXT_MUTED, background: BG }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${ACCENT} 40%, transparent)`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = BORDER; }}
            >
              Browse community
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
