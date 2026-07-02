/**
 * GuestJourney — The below-fold experience for first-time visitors
 *
 * Three life stages, not seven pillars:
 *   1. Dream It    — inspiration, what you can do, taste of the lifestyle
 *   2. Build It    — planning & tools, proof it works
 *   3. Live It     — community, monitoring, real trips
 *
 * Each stage is a rich, scroll-driven panel. Not a wall of features.
 * A single interactive journey instead of scattered modules.
 */

import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useScrollReveal } from "@/hooks/useScrollReveal";
import { useWatt } from "@/contexts/WattContext";

// ── Stage Data ──────────────────────────────────────────────────────────────
interface Stage {
  id: string;
  label: string;
  tagline: string;
  headline: string;
  body: string;
  icon: string;
  color: string;
  image: string;
  examples: { q: string; a: string }[];
  stats: { value: string; label: string }[];
  ctas: { label: string; to: string; primary?: boolean }[];
}

const STAGES: Stage[] = [
  {
    id: "dream",
    label: "Dream It",
    tagline: "See what's possible",
    headline: "Weeks off-grid. No generator. No anxiety.",
    body: "Browse real community builds, trip reports, and costs. See what's possible with the right setup — and what goes wrong when it's wrong.",
    icon: "ri-compass-3-line",
    color: "var(--color-learn)",
    image: "https://readdy.ai/api/search-image?query=aerial%20documentary%20view%20of%20a%20campervan%20parked%20beside%20a%20golden%20reflective%20river%20at%20sunset%20with%20warm%20amber%20hills%20in%20the%20background%2C%20solar%20panels%20glinting%20on%20roof%2C%20warm%20interior%20light%20glowing%20through%20windows%2C%20adventure%20travel%20photography%2C%20earthy%20warm%20tones%20of%20ochre%20amber%20and%20sage%20green%2C%20wide%20angle%2C%20sense%20of%20freedom%20and%20remote%20exploration%2C%20no%20cool%20blue%20or%20purple%20tones%2C%20natural%20film%20quality&width=800&height=600&seq=guest-journey-dream-river-02&orientation=landscape",
    examples: [
      { q: "What's a realistic budget for a van solar setup?", a: "Watt: Based on community data, a reliable 400W system with 200Ah LiFePO4 ranges $2,800-$4,200. Want a cost breakdown matched to your exact loads?" },
      { q: "Can I run AC off solar in a tiny home?", a: "Watt: Yes — but it changes everything. A 5,000BTU mini-split needs ~1,200Wh/day. With 4h sun, that's 400W minimum plus a 400Ah battery. Here's how 3 members in Queensland did it..." },
    ],
    stats: [],
    ctas: [
      { label: "Start Your Rig", to: "/new-rig", primary: true },
      { label: "See trip reports", to: "/community" },
    ],
  },
  {
    id: "build",
    label: "Build It",
    tagline: "Size it right, build it safe",
    headline: "A system that fits — not a guess with 30% padding.",
    body: "The only planner that knows your loads, your location's solar hours, your cable runs, and your local wiring regulations. Change one thing — the whole plan updates. Your cable run in Cairns is not the same as one in Cornwall.",
    icon: "ri-hammer-line",
    color: "var(--color-build)",
    image: "https://readdy.ai/api/search-image?query=overhead%20flat-lay%20of%20solar%20system%20components%20neatly%20arranged%20on%20a%20wooden%20workbench%2C%20lithium%20battery%2C%20MPPT%20charge%20controller%2C%20solar%20panels%2C%20crimping%20tools%2C%20cable%20and%20fuses%2C%20warm%20workshop%20light%2C%20organized%20DIY%20craftsmanship%2C%20earthy%20brown%20and%20green%20tones%2C%20no%20blue%2C%20documentary%20style&width=800&height=600&seq=guest-journey-build-workbench-01&orientation=landscape",
    examples: [
      { q: "What size battery do I actually need?", a: "Watt: Your 4 loads draw 1,250Wh/day. In Queensland (4.2 peak sun hours) with a 400W array, you need 150Ah LiFePO4 — not 200Ah with padding. Here's the exact math..." },
      { q: "Is 6mm cable safe for my 2000W inverter?", a: "Watt: No — at 12V that's 167A. For a 3m run, you need 50mm. Also: fuse within 150mm of battery positive. A 200A breaker. Without it, a short melts that cable in seconds." },
    ],
    stats: [],
    ctas: [
      { label: "Start Your Rig", to: "/new-rig", primary: true },
      { label: "Try a sample plan", to: "/new-rig" },
    ],
  },
  {
    id: "live",
    label: "Live It",
    tagline: "Know before you go",
    headline: "Plan trips around your solar. Not just distance.",
    body: "Trip planner checks every stop against your system's capacity. Campsite finder shows solar hours and builder reports. Morning briefings tell you if you're ready. And when something looks off, Watt notices before you do.",
    icon: "ri-sun-line",
    color: "var(--color-warning)",
    image: "https://readdy.ai/api/search-image?query=campervan%20at%20a%20remote%20desert%20campsite%20at%20sunset%2C%20solar%20panels%20catching%20last%20light%2C%20vast%20open%20landscape%20with%20warm%20amber%20sky%2C%20person%20sitting%20outside%20with%20coffee%2C%20authentic%20off-grid%20living%20moment%2C%20warm%20earthy%20tones%2C%20documentary%20lifestyle%20photography%2C%20no%20blue%20or%20purple%2C%20natural%20film%20grain&width=800&height=600&seq=guest-journey-live-desert-01&orientation=landscape",
    examples: [
      { q: "Will my system handle a week in the mountains?", a: "Watt: Route has 7 stops, averaging 4.2h sun. Your 400W array makes 1,680Wh/day. Your loads: 980Wh/day. Surplus: 700Wh/day. You're fine. No generator needed. Want me to flag any risky legs?" },
      { q: "My battery drained fast last night — why?", a: "Watt: Checking your 200Ah LiFePO4: fridge pulled 52Ah (up from 38Ah last week). MPPT only showing 180W input (should be 340W). Likely partial shading on your east panel. Want the fix?" },
    ],
    stats: [],
    ctas: [
      { label: "Plan a trip", to: "/trip-planner" },
      { label: "Find campsites", to: "/campsites" },
    ],
  },
];

// ── Helpers ─────────────────────────────────────────────────────────────────
function useTypewriter(texts: string[], speed = 50, pause = 2500) {
  const [display, setDisplay] = useState("");
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<"typing" | "deleting" | "waiting">("typing");

  useEffect(() => {
    const full = texts[idx] ?? "";
    let timer: ReturnType<typeof setTimeout>;

    if (phase === "typing") {
      if (display.length < full.length) {
        timer = setTimeout(() => setDisplay(full.slice(0, display.length + 1)), speed);
      } else {
        timer = setTimeout(() => setPhase("waiting"), pause);
      }
    } else if (phase === "waiting") {
      timer = setTimeout(() => setPhase("deleting"), 400);
    } else if (phase === "deleting") {
      if (display.length > 0) {
        timer = setTimeout(() => setDisplay(display.slice(0, -1)), speed / 2);
      } else {
        setIdx((i) => (i + 1) % texts.length);
        setPhase("typing");
      }
    }

    return () => clearTimeout(timer);
  }, [display, idx, phase, texts, speed, pause]);

  return display;
}

// ── DemoBubble ──────────────────────────────────────────────────────────────
function DemoBubble({ example, color }: { example: { q: string; a: string }; color: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="rounded-xl border overflow-hidden transition-all cursor-pointer"
      style={{
        background: "var(--color-card)",
        borderColor: open ? `color-mix(in srgb, ${color} 25%, transparent)` : "var(--color-border)",
      }}
      onClick={() => setOpen(!open)}
    >
      {/* Question row */}
      <div className="flex items-start gap-3 p-4">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
          <i className="ri-question-line text-xs" style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold leading-snug" style={{ color: "var(--color-ink)" }}>{example.q}</p>
          {!open && (
            <p className="text-xs mt-1" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-robot-2-line text-[10px] mr-1" style={{ color }} />
              Click to see Watt's answer
            </p>
          )}
        </div>
        <i className={`${open ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0`} style={{ color: "var(--color-ink-faint)" }} />
      </div>

      {/* Answer row */}
      {open && (
        <div className="px-4 pb-4 pt-0">
          <div className="flex items-start gap-3 rounded-xl p-4" style={{ background: `color-mix(in srgb, ${color} 5%, var(--color-surface-alt))`, border: `1px solid color-mix(in srgb, ${color} 12%, var(--color-border))` }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}>
              <i className="ri-robot-2-line text-xs" style={{ color }} />
            </div>
            <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {example.a}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Single Stage Panel ──────────────────────────────────────────────────────
function StagePanel({ stage, index }: { stage: Stage; index: number }) {
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.12 });
  const imageRef = useRef<HTMLImageElement>(null);
  const [imageLoaded, setImageLoaded] = useState(false);

  const isEven = index % 2 === 0;

  return (
    <div ref={ref} className="py-14 md:py-20 px-4 md:px-6" style={{ background: index === 1 ? "var(--color-card)" : "var(--color-surface)", borderBottom: "1px solid var(--color-border)" }}>
      <div className={`max-w-6xl mx-auto transition-all duration-700 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}>
        {/* Stage label */}
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `color-mix(in srgb, ${stage.color} 12%, transparent)` }}>
            <i className={`${stage.icon} text-lg`} style={{ color: stage.color }} />
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: stage.color }}>
              Stage {index + 1} of 3
            </p>
            <h2 className="text-2xl md:text-3xl font-extrabold" style={{ color: "var(--color-ink)" }}>
              {stage.label} — <span style={{ color: stage.color }}>{stage.tagline}</span>
            </h2>
          </div>
        </div>

        {/* Content grid */}
        <div className={`grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-12 items-center ${isEven ? "" : "lg:flex-row-reverse"}`}>
          {/* Image side */}
          <div className={`${isEven ? "lg:order-1" : "lg:order-2"}`}>
            <div className="relative rounded-2xl overflow-hidden" style={{ aspectRatio: "4/3", background: "var(--color-border)" }}>
              <img
                ref={imageRef}
                src={stage.image}
                alt={stage.headline}
                className="w-full h-full object-cover object-top"
                style={{ opacity: imageLoaded ? 1 : 0, transition: "opacity 0.6s ease" }}
                onLoad={() => setImageLoaded(true)}
              />
              {/* Stats overlay */}
              {stage.stats.length > 0 && (
                <div className="absolute bottom-0 left-0 right-0 p-4 md:p-5" style={{ background: "linear-gradient(to top, rgba(0,0,0,0.6) 0%, rgba(0,0,0,0) 100%)" }}>
                  <div className="flex items-center gap-4 md:gap-6">
                    {stage.stats.map((s) => (
                      <div key={s.label}>
                        <p className="text-sm md:text-base font-black text-white">{s.value}</p>
                        <p className="text-[10px] text-white/60">{s.label}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Text side */}
          <div className={`${isEven ? "lg:order-2" : "lg:order-1"}`}>
            <h3 className="text-xl md:text-2xl font-extrabold leading-snug mb-3" style={{ color: "var(--color-ink)" }}>
              {stage.headline}
            </h3>
            <p className="text-sm leading-relaxed mb-6" style={{ color: "var(--color-ink-muted)" }}>
              {stage.body}
            </p>

            {/* Interactive examples */}
            <div className="flex flex-col gap-2.5 mb-6">
              {stage.examples.map((ex, i) => (
                <DemoBubble key={i} example={ex} color={stage.color} />
              ))}
            </div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              {stage.ctas.map((cta) => (
                <button
                  key={cta.label}
                  onClick={() => {
                    if (cta.to === "/support-hub") {
                      openWatt();
                    } else {
                      navigate(cta.to);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-2 text-sm font-bold px-6 py-3 rounded-xl transition-all cursor-pointer whitespace-nowrap"
                  style={
                    cta.primary
                      ? { background: stage.color, color: "#fff" }
                      : { background: "var(--color-card)", color: "var(--color-ink)", border: "1px solid var(--color-border)" }
                  }
                >
                  {cta.label}
                  <i className="ri-arrow-right-line text-xs" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Social Proof Strip ────────────────────────────────────────────────────────
function SocialProofStrip() {
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.2 });
  return (
    <section ref={ref} className="py-10 px-4 md:px-6" style={{ background: "var(--color-surface)", borderBottom: "1px solid var(--color-border)" }}>
      <div className={`max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 transition-all duration-700 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}>
        <div className="flex items-center gap-3">
          <div className="flex -space-x-2">
            {["https://readdy.ai/api/search-image?query=headshot%20portrait%20of%20a%20young%20woman%20with%20short%20hair%20smiling%20naturally%2C%20warm%20outdoor%20light%2C%20neutral%20background%2C%20documentary%20style%2C%20earthy%20warm%20tones&width=80&height=80&seq=avatar-1&orientation=squarish",
              "https://readdy.ai/api/search-image?query=headshot%20portrait%20of%20a%20middle-aged%20man%20with%20beard%20and%20cap%2C%20natural%20smile%2C%20warm%20outdoor%20light%2C%20neutral%20background%2C%20documentary%20style%2C%20earthy%20warm%20tones&width=80&height=80&seq=avatar-2&orientation=squarish",
              "https://readdy.ai/api/search-image?query=headshot%20portrait%20of%20a%20young%20man%20with%20glasses%20and%20stubble%2C%20friendly%20expression%2C%20warm%20natural%20light%2C%20neutral%20background%2C%20documentary%20style%2C%20earthy%20warm%20tones&width=80&height=80&seq=avatar-3&orientation=squarish",
            ].map((src, i) => (
              <img key={i} src={src} alt="" loading="lazy" decoding="async" className="w-8 h-8 rounded-full object-cover border-2 border-white" />
            ))}
          </div>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            <span className="font-bold" style={{ color: "var(--color-ink)" }}>Builders from 8+ countries</span> already using the platform
          </p>
        </div>
        <div className="flex items-center gap-6">
          {[
            { icon: "ri-tools-line", label: "System planner" },
            { icon: "ri-route-line", label: "Trip planning" },
            { icon: "ri-community-line", label: "Community" },
            { icon: "ri-robot-2-line", label: "AI advisor" },
          ].map((item) => (
            <div key={item.label} className="flex items-center gap-1.5">
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={`${item.icon} text-[10px]`} style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <span className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ── Why This Beats the Alternatives ─────────────────────────────────────────
function WhyHereStrip() {
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.15 });
  return (
    <section ref={ref} className="py-8 px-4 md:px-6" style={{ background: "var(--color-card)", borderBottom: "1px solid var(--color-border)" }}>
      <div className={`max-w-5xl mx-auto transition-all duration-700 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}>
        <div className="flex flex-col md:flex-row items-center justify-center gap-6 md:gap-10 text-center md:text-left">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)" }}>
              <i className="ri-chat-delete-line text-xs" style={{ color: "var(--color-danger)" }} />
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-ink)" }}>Better than forums.</strong>{" "}
              Answers tied to your exact setup — not "it depends" and 47 opinion threads.
            </p>
          </div>
          <div className="hidden md:block w-px h-8" style={{ background: "var(--color-border)" }} />
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 8%, transparent)" }}>
              <i className="ri-robot-2-line text-xs" style={{ color: "var(--color-build)" }} />
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-ink)" }}>Smarter than raw AI.</strong>{" "}
              Watt knows your rig, your region, and your loads — no hallucinated fuse sizes.
            </p>
          </div>
          <div className="hidden md:block w-px h-8" style={{ background: "var(--color-border)" }} />
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)" }}>
              <i className="ri-shield-check-line text-xs" style={{ color: "var(--color-success)" }} />
            </div>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              <strong style={{ color: "var(--color-ink)" }}>Safer than winging it.</strong>{" "}
              Real members, real wiring rules, real math — not vibes-based electrical advice.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ── Trust Closer ────────────────────────────────────────────────────────────
function TrustCloser() {
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.15 });

  return (
    <section ref={ref} className="py-16 md:py-20 px-4 md:px-6" style={{ background: "var(--color-surface)" }}>
      <div className={`max-w-3xl mx-auto text-center transition-all duration-700 ${visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} motion-reduce:transition-none motion-reduce:opacity-100 motion-reduce:translate-y-0`}>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-6" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
          <i className="ri-robot-2-line text-2xl" style={{ color: "var(--color-build)" }} />
        </div>
        <h2 className="text-2xl md:text-3xl font-extrabold mb-3" style={{ color: "var(--color-ink)" }}>
          Start free. Use the tools before you commit.
        </h2>
        <p className="text-sm md:text-base leading-relaxed mb-8 max-w-lg mx-auto" style={{ color: "var(--color-ink-muted)" }}>
          Ask a question, browse community rigs, or build a full system plan — whatever feels right today. Deeper features unlock when you're ready.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            onClick={() => openWatt()}
            className="inline-flex items-center justify-center gap-2 text-white font-bold text-sm px-7 py-3.5 rounded-xl transition-all cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-robot-2-line" />
            Ask Watt anything
          </button>
          <button
            onClick={() => navigate("/new-rig")}
            className="inline-flex items-center justify-center gap-2 font-semibold text-sm px-7 py-3.5 rounded-xl transition-all cursor-pointer whitespace-nowrap border"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)", background: "var(--color-card)" }}
          >
            Start my rig plan
            <i className="ri-arrow-right-line text-xs" />
          </button>
        </div>
      </div>
    </section>
  );
}

// ── Main Export ─────────────────────────────────────────────────────────────
export default function GuestJourney() {
  return (
    <div>
      <WhyHereStrip />
      <SocialProofStrip />
      {STAGES.map((stage, i) => (
        <StagePanel key={stage.id} stage={stage} index={i} />
      ))}
      <TrustCloser />
    </div>
  );
}