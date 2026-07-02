import { useState } from "react";
import { Link } from "react-router-dom";
import { usePalette } from "@/hooks/usePalette";
import { useScrollReveal } from "@/hooks/useScrollReveal";

// ── Types ─────────────────────────────────────────────────────────────────────

interface DifferenceItem {
  oldLabel: string;
  oldQuote: string;
  oldResult: string;
  newLabel: string;
  newQuote: string;
  newResult: string;
}

interface Pillar {
  id: string;
  icon: string;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
  tagline: string;
  headline: string;
  body: string;
  features: { icon: string; title: string; desc: string }[];
  cta: string;
  ctaTo: string;
  image: string;
  imageAlt: string;
  differences: DifferenceItem[];
}

// ── Data — 7 pillars, Plan first (default active) ────────────────────────────

const PILLARS_RAW: Omit<Pillar, "color" | "bgColor" | "borderColor">[] = [
  {
    id: "plan",
    icon: "ri-tools-line",
    label: "Plan It",
    tagline: "Context-aware, not guessing",
    headline: "Your system planned from real context — everything interconnected.",
    body: "Generic tools give you a number with 30% padding. We know your exact loads, your location's solar hours, your cable runs, your fuse ratings, and your local regulations — and they all talk to each other. Change your battery size and the cable checker updates. Add a load and the component wizard re-filters. It's not a calculator — it's a living plan built around your actual rig.",
    features: [
      { icon: "ri-calculator-line", title: "Load Planner — Your Real Daily Draw", desc: "Add every appliance, set hours per day, get your exact watt-hour requirement. No guessing, no padding." },
      { icon: "ri-cpu-line", title: "Component Wizard — Pre-Filtered to Your Numbers", desc: "Every product shown has already been screened against your calculations. No incompatible gear, no expensive mistakes." },
      { icon: "ri-git-branch-line", title: "Cable & Fuse Checker — Regulation-Aware", desc: "Not just a size — the right size for your run length, ambient temp, install zone, and local wiring standards." },
      { icon: "ri-links-line", title: "Everything Interconnected — Change One, Update All", desc: "Your loads, location, solar hours, cable runs, and regs all talk to each other. One source of truth for your whole system." },
    ],
    cta: "Start your plan — free",
    ctaTo: "/new-rig",
    image: "https://readdy.ai/api/search-image?query=documentary%20style%20photo%20of%20a%20campervan%20parked%20at%20a%20remote%20forest%20clearing%20surrounded%20by%20tall%20eucalyptus%20trees%2C%20solar%20panels%20on%20roof%20catching%20afternoon%20light%20through%20the%20canopy%2C%20earthy%20green%20and%20brown%20tones%2C%20dappled%20forest%20light%2C%20sense%20of%20deep%20wilderness%20and%20self-sufficiency%2C%20authentic%20outdoor%20scene%2C%20natural%20film-like%20quality%2C%20no%20AI%20gloss&width=800&height=600&seq=vp-plan-forest-trip-05&orientation=landscape",
    imageAlt: "Planning a trip with an off-grid solar system",
    differences: [
      {
        oldLabel: "Generic calculators / online tools",
        oldQuote: "\"How big a battery do I need?\"",
        oldResult: "→ \"200Ah should be fine, add 20% buffer.\" No knowledge of your fridge wattage, your location's sun hours, your cable losses, your charge sources, or your local regulations. An educated guess with fat thrown in.",
        newLabel: "Here",
        newQuote: "\"How big a battery do I need?\"",
        newResult: "→ We know your 6 loads (187Wh/day), your location (3.4 peak sun hours), your MPPT efficiency, your alternator input, and your Queensland wiring regs. Answer: 150Ah LiFePO4. Not 200Ah with padding — 150Ah because that's what your system actually needs.",
      },
    ],
  },
  {
    id: "understand",
    icon: "ri-book-open-line",
    label: "Understand It",
    tagline: "Adapts to you — not the other way around",
    headline: "Content that knows your rig, your location, and your knowledge level.",
    body: "Most learning platforms give everyone the same content. Here, a 5-question skill assessment routes you to the right level — beginner, intermediate, or licensed electrician. Then the content adapts to your actual rig: your battery chemistry, your location's regulations, your vehicle type. The Off-Grid Advisor AI explains sections using your specific components, not generic examples.",
    features: [
      { icon: "ri-user-settings-line", title: "Skill Assessment — Routes You to the Right Level", desc: "5 questions. Beginner to Expert. Content adapts immediately — no wading through basics you already know." },
      { icon: "ri-map-pin-line", title: "Location-Aware — Your Region's Regulations", desc: "Wiring standards, compliance requirements, and safety rules for your country and setup type. Not generic — your regs." },
      { icon: "ri-cpu-line", title: "Rig-Aware — Your Components Explained", desc: "The Off-Grid Advisor AI explains sections using your actual battery, panels, and loads. 'Apply to My Rig' is unique to this platform." },
      { icon: "ri-book-2-line", title: "18 Chapters + 20+ Practical Guides", desc: "From Ohm's Law to wiring diagrams, buyers guides, troubleshooting trees — all filtered to the gear you're actually running." },
    ],
    cta: "Start learning — it's free",
    ctaTo: "/electrical-basics",
    image: "https://readdy.ai/api/search-image?query=documentary%20style%20photo%20of%20a%20person%20studying%20hand-drawn%20wiring%20diagrams%20and%20solar%20system%20notes%20spread%20across%20a%20wooden%20workbench%20in%20a%20garage%20workshop%2C%20natural%20daylight%20from%20a%20window%2C%20worn%20notebook%20with%20pencil%20sketches%2C%20genuine%20working%20environment%2C%20earthy%20tones%2C%20forest%20green%20and%20brown%20earth%20tones%2C%20no%20artificial%20lighting&width=800&height=600&seq=vp-understand-workshop-real-03&orientation=landscape",
    imageAlt: "Learning off-grid electrical in a workshop",
    differences: [
      {
        oldLabel: "YouTube / Reddit / Facebook groups",
        oldQuote: "\"What size cable do I need for my fridge?\"",
        oldResult: "→ 47 comments. Half say 6mm², half say 10mm². Nobody knows your run length, your fuse rating, your ambient temp, or your install location. You pick one and hope.",
        newLabel: "Here",
        newQuote: "\"What cable do I need for my fridge?\"",
        newResult: "→ We know your fridge draw (4.2A), your run length (3.8m), your ambient temp (Queensland summer), your install zone (engine bay adjacent). Answer: 6mm² with a 15A fuse at the battery. Specific. Correct. Yours.",
      },
    ],
  },
  {
    id: "build",
    icon: "ri-hammer-line",
    label: "Build It",
    tagline: "From shopping list to switched on",
    headline: "Physical construction with help at every step — wiring, safety, progress tracking.",
    body: "Every competitor stops at 'here's your shopping list.' We help you actually install the thing. Auto-generated wiring diagrams, step-by-step safety checks, progress tracking, and contextual help from Watt who knows your exact components. The scariest part of off-grid building, made manageable.",
    features: [
      { icon: "ri-git-branch-line", title: "Auto-Generated Wiring Diagrams", desc: "From your plan, we generate a diagram showing exactly how YOUR components connect. No generic templates — your system, your layout." },
      { icon: "ri-shield-check-line", title: "Safety Checks — Pre-Energisation", desc: "Step-by-step safety verification before you power up. Continuity, polarity, insulation resistance — all with your specific voltages and currents." },
      { icon: "ri-progress-4-line", title: "Progress Tracking — Know Where You Are", desc: "Check off each step as you complete it. See % done, what's next, and what's blocking. Never lose track mid-build." },
      { icon: "ri-robot-2-line", title: "Stuck? Ask Watt — He Knows Your Components", desc: "'My cable won't fit' → Watt knows your cable size, your run length, and your conduit. Contextual help that actually understands your rig." },
    ],
    cta: "Open Build Guide",
    ctaTo: "/build-hub",
    image: "https://readdy.ai/api/search-image?query=close%20up%20of%20hands%20carefully%20connecting%20red%20and%20black%20battery%20cables%20to%20a%20lithium%20battery%20in%20a%20van%20conversion%2C%20crimping%20tool%20nearby%2C%20warm%20workshop%20light%2C%20organized%20wiring%20loom%2C%20professional%20but%20DIY%20craftsmanship%2C%20photorealistic%2C%20earthy%20warm%20tones%2C%20simple%20workshop%20background&width=800&height=600&seq=vp-build-wiring-2026&orientation=landscape",
    imageAlt: "Installing battery cables in a van conversion",
    differences: [
      {
        oldLabel: "YouTube install videos",
        oldQuote: "\"How do I wire my solar panels?\"",
        oldResult: "→ 3-hour video. Generic van. Different panels, different charge controller, different battery. You pause, guess, and hope you got it right.",
        newLabel: "Here",
        newQuote: "\"How do I wire MY solar panels?\"",
        newResult: "→ Wiring diagram generated from YOUR plan: 2× 200W panels in series → Victron 100/30 MPPT → 200Ah LiFePO₄. Step 1: Cover panels. Step 2: Connect positive to MPPT PV+. Each step references your actual components.",
      },
    ],
  },
  {
    id: "monitor",
    icon: "ri-pulse-line",
    label: "Monitor It",
    tagline: "Your system, always in view",
    headline: "Track SOC, catch problems early, get morning briefings.",
    body: "Most people install their system and hope for the best. Here, you track your SOC daily, connect live monitoring hardware, get AI-powered morning briefings, and catch problems before they become expensive. Your system is a living thing — treat it that way.",
    features: [
      { icon: "ri-battery-2-charge-line", title: "SOC Check-Ins and Streak Tracking", desc: "Log your state of charge daily. Build a streak. See patterns that tell you when something's wrong before it fails." },
      { icon: "ri-wifi-line", title: "Live Monitoring — Victron VRM + Renogy ONE", desc: "Connect your monitoring hardware and see real-time data: voltage, current, SOC, solar input, and load draw." },
      { icon: "ri-sun-line", title: "AI Morning Briefing — Personalised Daily Summary", desc: "Wake up to a briefing built from your actual system data, your location's forecast, and your planned loads for the day." },
      { icon: "ri-heart-pulse-line", title: "Health Score and Alerts", desc: "Your system gets a health score based on real data. Alerts fire when something looks wrong — before you're stranded." },
    ],
    cta: "Open my dashboard",
    ctaTo: "/rigs",
    image: "https://readdy.ai/api/search-image?query=person%20checking%20solar%20monitoring%20app%20on%20phone%20inside%20a%20cozy%20van%20interior%2C%20warm%20morning%20light%20through%20windows%2C%20battery%20gauge%20showing%20healthy%20charge%2C%20relaxed%20off-grid%20living%2C%20earthy%20warm%20interior%20tones%2C%20authentic%20lifestyle%20moment%2C%20natural%20light%2C%20no%20artificial%20glow%2C%20earthy%20brown%20and%20green%20tones&width=800&height=600&seq=vp-monitor-van-interior-2026&orientation=landscape",
    imageAlt: "Monitoring off-grid solar system on a phone inside a van",
    differences: [
      {
        oldLabel: "No monitoring / guessing",
        oldQuote: "\"Is my battery okay? I think it charged yesterday...\"",
        oldResult: "→ You don't know your SOC. You don't know if your panels are underperforming. You find out when the fridge stops working at 11pm in the middle of nowhere.",
        newLabel: "Here",
        newQuote: "\"How's my system doing today?\"",
        newResult: "→ SOC: 87%. Solar input: 340W (good for 3.2 peak sun hours today). Fridge draw: 42Ah overnight. Forecast: 4.1 hours tomorrow. You're fine. Go explore.",
      },
    ],
  },
  {
    id: "live",
    icon: "ri-map-2-line",
    label: "Live With It",
    tagline: "Know before you go",
    headline: "Plan trips around your solar, not just distance.",
    body: "Most off-gridders plan a trip and hope their system keeps up. Here, you check viability before you leave — solar hours at each stop, your system's autonomy for the route, and community intel from members who've been there. No surprises.",
    features: [
      { icon: "ri-route-line", title: "Trip Planner — Route + Solar Viability", desc: "Plan your route stop by stop. See solar hours, shade risk, and whether your system can handle each leg." },
      { icon: "ri-map-pin-line", title: "Campsite Finder — Solar-Friendly Stops", desc: "Community-sourced campsites with real solar intel — sun hours, shade, orientation, and builder reports." },
      { icon: "ri-robot-line", title: "AI Trip Builder — Optimised Itineraries", desc: "Tell it your destination and dates. It builds a route optimised for solar charging, campsite quality, and your system's capacity." },
      { icon: "ri-alert-line", title: "Weather Alerts and Forecast Integration", desc: "Real-time weather overlaid on your trip plan. Know when a cloudy stretch will affect your charging before it happens." },
    ],
    cta: "Plan a trip",
    ctaTo: "/trip-planner",
    image: "https://readdy.ai/api/search-image?query=campervan%20parked%20at%20a%20remote%20scenic%20campsite%20with%20solar%20panels%20on%20roof%2C%20vast%20open%20landscape%20with%20mountains%20in%20background%2C%20golden%20hour%20light%2C%20adventure%20travel%2C%20off-grid%20freedom%2C%20earthy%20warm%20tones%2C%20authentic%20outdoor%20scene%2C%20wide%20angle%20photorealistic%2C%20warm%20amber%20and%20green%20tones&width=800&height=600&seq=vp-live-campsite-2026&orientation=landscape",
    imageAlt: "Campervan at a remote campsite with solar panels",
    differences: [
      {
        oldLabel: "Planning without data",
        oldQuote: "\"Will my system handle a week in the mountains?\"",
        oldResult: "→ You guess based on last time. You pack extra fuel for the generator just in case. You spend the whole trip watching the battery gauge and rationing the fridge.",
        newLabel: "Here",
        newQuote: "\"Will my system handle a week in the mountains?\"",
        newResult: "→ Route: 7 stops. Average 4.2 peak sun hours. Your 400W array generates 1,680Wh/day. Your loads: 980Wh/day. Surplus: 700Wh/day. You're fine. No generator needed.",
      },
    ],
  },
  {
    id: "connect",
    icon: "ri-group-line",
    label: "Connect",
    tagline: "A build-aware community — not a forum",
    headline: "Get help from people running your exact gear, in live rooms and daily rituals.",
    body: "Not generic forum advice. The community sees your exact build — your battery, your panels, your loads, your location. Ask a question and get answers from people who've built the same thing, in the same climate, with the same gear. Join live rooms, find builder matchmaking, and participate in daily rituals.",
    features: [
      { icon: "ri-group-line", title: "Build-Aware Q&A — Your Exact Rig Visible", desc: "Ask a question and the community sees your battery, panels, loads, and location. No more 'it depends' — get specific answers for your setup." },
      { icon: "ri-live-line", title: "Live Rooms — Real-Time Member Hangouts", desc: "Join live video rooms with members running similar setups. Troubleshoot together, share wins, and build relationships." },
      { icon: "ri-price-tag-3-line", title: "Price Tracker — Real Community Prices", desc: "Track real component prices submitted by the community. Know when to buy, when to wait, and what's fair." },
      { icon: "ri-user-star-line", title: "Member Matchmaking — Find Your People", desc: "Get matched with members who have the same gear, same climate, same experience level. Learn from people who've solved your exact problems." },
    ],
    cta: "Join the community",
    ctaTo: "/community-hub",
    image: "https://readdy.ai/api/search-image?query=group%20of%20campervan%20builders%20gathered%20around%20a%20campfire%20at%20dusk%20sharing%20stories%20and%20advice%2C%20warm%20firelight%20illuminating%20faces%2C%20outdoor%20camping%20scene%20with%20vans%20in%20background%2C%20community%20atmosphere%2C%20earthy%20warm%20tones%2C%20authentic%20documentary%20style&width=800&height=600&seq=vp-connect-community-2026&orientation=landscape",
    imageAlt: "Community of off-grid members around a campfire",
    differences: [
      {
        oldLabel: "Generic Facebook groups / forums",
        oldQuote: "\"What inverter should I buy?\"",
        oldResult: "→ 200 comments. Half recommend brands you've never heard of. Nobody knows your budget, your loads, your battery chemistry, or your install space. You scroll for hours and end up more confused.",
        newLabel: "Here",
        newQuote: "\"What inverter should I buy for MY setup?\"",
        newResult: "→ We see your 200Ah LiFePO₄, your 400W array, your 1500W peak load, and your $800 budget. The community recommends 3 options that actually fit — with real-world reviews from members who installed them.",
      },
    ],
  },
  {
    id: "support",
    icon: "ri-robot-2-line",
    label: "Support",
    tagline: "AI that knows your rig — answers in seconds",
    headline: "Ask Watt understands your system. Escalates to expert when needed.",
    body: "Generic chatbots give generic answers. Watt knows your exact components, your location's regulations, and your system's history. Ask 'why is my battery draining fast?' and Watt checks your loads, your solar input, your recent SOC trends, and the weather forecast — then gives you a specific answer, not a generic checklist.",
    features: [
      { icon: "ri-robot-2-line", title: "Ask Watt — AI That Knows Your Rig", desc: "Watt has context on your components, your location, and your system history. Answers are specific to YOUR rig, not copy-pasted from a knowledge base." },
      { icon: "ri-time-line", title: "Seconds to Answer — Hours for Community — <4hrs Expert", desc: "Watt answers in seconds. Community typically responds in hours. Expert layer guarantees validated answers within 4 hours." },
      { icon: "ri-customer-service-2-line", title: "1-on-1 Consultation — Book When You Need It", desc: "Complex issue? Book a 30-minute 1-on-1 with an expert who reviews your rig beforehand. No generic advice — they know your system before the call starts." },
      { icon: "ri-shield-check-line", title: "94% Satisfaction — Escalation When Needed", desc: "Watt handles 80% of questions instantly. When he can't, he escalates to community or expert with full context — no repeating yourself." },
    ],
    cta: "Ask Watt anything",
    ctaTo: "/support-hub",
    image: "https://readdy.ai/api/search-image?query=person%20using%20a%20tablet%20device%20inside%20a%20modern%20campervan%20getting%20technical%20support%2C%20warm%20interior%20lighting%2C%20screen%20showing%20chat%20interface%2C%20relaxed%20problem-solving%20atmosphere%2C%20earthy%20warm%20tones%2C%20authentic%20lifestyle%20photography&width=800&height=600&seq=vp-support-watt-2026&orientation=landscape",
    imageAlt: "Getting AI support inside a campervan",
    differences: [
      {
        oldLabel: "Generic chatbots / Google search",
        oldQuote: "\"Why is my battery draining so fast?\"",
        oldResult: "→ Generic checklist: 'Check your loads, check your panels, check your battery health.' You go through each item, find nothing obvious, and still don't know why. Hours wasted.",
        newLabel: "Here",
        newQuote: "\"Why is MY battery draining so fast?\"",
        newResult: "→ Watt checks your 200Ah LiFePO₄, sees your fridge is drawing 52Ah/day (up from 38Ah last week), notes your MPPT is only showing 180W input (should be 340W), and flags a partial shading issue on your east panel. Specific. Actionable. Yours.",
      },
    ],
  },
];

// ── Colour palette keys ───────────────────────────────────────────────────────
const PILLAR_COLOR_KEYS: Record<string, string> = {
  understand: "learn",
  plan: "build",
  build: "build",
  monitor: "connect",
  live: "premium",
  connect: "connect",
  support: "learn",
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function ValueProposition() {
  const palette = usePalette();
  const [activePillar, setActivePillar] = useState<string>("plan");
  const [headerRef, headerVisible] = useScrollReveal<HTMLDivElement>({ threshold: 0.1 });
  const [contentRef, contentVisible] = useScrollReveal<HTMLDivElement>({ threshold: 0.05 });

  // Map raw pillar data to palette colours
  const pillars: Pillar[] = PILLARS_RAW.map((p) => {
    const key = PILLAR_COLOR_KEYS[p.id] ?? "build";
    const raw = (palette as Record<string, string>)[key] ?? palette.build;
    let r = 26, g = 92, b = 58;
    try {
      if (raw.startsWith("#") && raw.length === 7) {
        r = parseInt(raw.slice(1, 3), 16);
        g = parseInt(raw.slice(3, 5), 16);
        b = parseInt(raw.slice(5, 7), 16);
      }
    } catch { /* ignore */ }
    return {
      ...p,
      color: raw,
      bgColor: `rgba(${r},${g},${b},0.07)`,
      borderColor: `rgba(${r},${g},${b},0.18)`,
    };
  });

  const pillar = pillars.find((p) => p.id === activePillar) ?? pillars[0];

  return (
    <section className="py-20 px-4" style={{ background: "var(--color-surface-muted)" }}>
      <div className="max-w-6xl mx-auto">

        {/* Section header */}
        <div
          ref={headerRef}
          className={`${headerVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"} transition-all duration-700 text-center mb-14`}
        >
          <div
            className="inline-flex items-center gap-2 text-[10px] font-bold px-4 py-1.5 rounded-full mb-5 tracking-widest uppercase"
            style={{ background: "color-mix(in srgb, var(--color-build) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-build) 18%, transparent)", color: "var(--color-build)" }}
          >
            <div className="w-3.5 h-3.5 flex items-center justify-center">
              <i className="ri-layout-grid-line" />
            </div>
            What You Get
          </div>
          <h2 className="text-3xl md:text-4xl font-extrabold leading-tight mb-4" style={{ color: "var(--color-ink)" }}>
            Seven pillars. 40+ tools. One source of truth.
            <br />
            <span style={{ color: "var(--color-build)" }}>Everything built around your actual rig.</span>
          </h2>
          <p className="text-base max-w-xl mx-auto leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Understand, plan, build, monitor, travel, connect, and get support — all context-aware, all interconnected. Change one thing and the whole platform updates.
          </p>
        </div>

        {/* Pillar tabs */}
        <div className="flex items-center justify-center gap-2 mb-10 flex-wrap">
          {pillars.map((p) => (
            <button
              key={p.id}
              onClick={() => setActivePillar(p.id)}
              className="flex items-center gap-2.5 px-5 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 cursor-pointer whitespace-nowrap"
              style={
                activePillar === p.id
                  ? { background: p.color, color: "#fff", border: `1px solid ${p.color}` }
                  : { background: "var(--color-card)", color: "var(--color-ink-muted)", border: "1px solid var(--color-border-light)" }
              }
            >
              <div className="w-4 h-4 flex items-center justify-center">
                <i className={`${p.icon} text-sm`} style={{ color: activePillar === p.id ? "#fff" : p.color }} />
              </div>
              {p.label}
            </button>
          ))}
        </div>

        {/* Content panel */}
        <div
          ref={contentRef}
          key={pillar.id}
          className={`${contentVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"} transition-all duration-500 rounded-2xl overflow-hidden`}
          style={{ border: "1px solid var(--color-border-light)" }}
        >
          {/* Top row: image + main content */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
            {/* Left — image */}
            <div className="relative min-h-[280px] lg:min-h-[420px] overflow-hidden">
              <img
                src={pillar.image}
                alt={pillar.imageAlt}
                className="w-full h-full object-cover object-top"
                style={{ minHeight: "280px" }}
              />
              <div
                className="absolute inset-0"
                style={{ background: "linear-gradient(to right, rgba(10,20,12,0.0) 60%, rgba(10,20,12,0.35) 100%)" }}
              />
              {/* Pillar badge on image */}
              <div
                className="absolute top-5 left-5 flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold"
                style={{ background: "color-mix(in srgb, #000 45%, transparent)", backdropFilter: "blur(8px)", border: "1px solid color-mix(in srgb, #fff 15%, transparent)", color: "white" }}
              >
                <div className="w-3.5 h-3.5 flex items-center justify-center">
                  <i className={`${pillar.icon} text-xs`} style={{ color: "var(--color-success)" }} />
                </div>
                {pillar.tagline}
              </div>
            </div>

            {/* Right — content */}
            <div className="p-8 md:p-10 flex flex-col justify-center" style={{ background: "white" }}>
              <div
                className="inline-flex items-center gap-2 text-[10px] font-bold px-3 py-1 rounded-full mb-4 w-fit tracking-widest uppercase"
                style={{ background: pillar.bgColor, border: `1px solid ${pillar.borderColor}`, color: pillar.color }}
              >
                <div className="w-3 h-3 flex items-center justify-center">
                  <i className={`${pillar.icon} text-[10px]`} />
                </div>
                {pillar.label}
              </div>

              <h3 className="text-xl md:text-2xl font-extrabold leading-snug mb-3" style={{ color: "var(--color-ink)" }}>
                {pillar.headline}
              </h3>
              <p className="text-sm leading-relaxed mb-6" style={{ color: "var(--color-ink-muted)" }}>
                {pillar.body}
              </p>

              {/* Features */}
              <div className="space-y-3 mb-7">
                {pillar.features.map((f) => (
                  <div
                    key={f.title}
                    className="flex items-start gap-3 p-3 rounded-xl"
                    style={{ background: pillar.bgColor, border: `1px solid ${pillar.borderColor}` }}
                  >
                    <div
                      className="w-8 h-8 flex items-center justify-center rounded-lg shrink-0"
                      style={{ background: `${pillar.color}20` }}
                    >
                      <i className={`${f.icon} text-sm`} style={{ color: pillar.color }} />
                    </div>
                    <div>
                      <p className="text-sm font-semibold mb-0.5" style={{ color: "var(--color-ink)" }}>{f.title}</p>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{f.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <Link
                to={pillar.ctaTo}
                className="inline-flex items-center gap-2 text-sm font-bold px-5 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap w-fit text-white"
                style={{ background: pillar.color }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
              >
                {pillar.cta}
                <div className="w-4 h-4 flex items-center justify-center">
                  <i className="ri-arrow-right-line text-xs" />
                </div>
              </Link>
            </div>
          </div>

          {/* Bottom row: The Difference — full width */}
          <DifferencePanel pillar={pillar} />
        </div>
      </div>
    </section>
  );
}

// ── The Difference Panel ──────────────────────────────────────────────────────

function DifferencePanel({ pillar }: { pillar: Pillar }) {
  const diff = pillar.differences;
  if (!diff || diff.length === 0) return null;

  const item = diff[0];

  let r = 26, g = 92, b = 58;
  try {
    const c = pillar.color;
    if (c.startsWith("#") && c.length === 7) {
      r = parseInt(c.slice(1, 3), 16);
      g = parseInt(c.slice(3, 5), 16);
      b = parseInt(c.slice(5, 7), 16);
    }
  } catch { /* ignore */ }
  const alpha = (a: number) => `rgba(${r},${g},${b},${a})`;

  return (
    <div className="border-t" style={{ borderColor: "var(--color-border-light)", background: "var(--color-surface)" }}>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-0">

        {/* Label column */}
        <div className="flex flex-col justify-center px-8 py-7 lg:border-r" style={{ borderColor: "var(--color-border-light)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
            The Difference
          </p>
          <h4 className="text-base font-extrabold leading-snug mb-2" style={{ color: "var(--color-ink)" }}>
            Generic answers vs.<br />
            <span style={{ color: pillar.color }}>answers built for you.</span>
          </h4>
          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Every other platform gives you the same answer as everyone else. We give you the answer for your system, your location, your loads.
          </p>
        </div>

        {/* Old way */}
        <div className="px-7 py-7 lg:border-r" style={{ borderColor: "var(--color-border-light)" }}>
          <div className="flex items-center gap-2 mb-3">
            <div className="w-5 h-5 flex items-center justify-center rounded-full shrink-0" style={{ background: "color-mix(in srgb, var(--color-danger) 12%, transparent)" }}>
              <i className="ri-close-line text-xs" style={{ color: "var(--color-danger)" }} />
            </div>
            <span className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>{item.oldLabel}</span>
          </div>
          <div className="rounded-xl p-4" style={{ background: "color-mix(in srgb, var(--color-danger) 4%, transparent)", border: "1px solid color-mix(in srgb, var(--color-danger) 12%, transparent)" }}>
            <p className="text-xs leading-relaxed italic mb-2" style={{ color: "var(--color-ink-muted)" }}>{item.oldQuote}</p>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>{item.oldResult}</p>
          </div>
        </div>

        {/* New way */}
        <div className="px-7 py-7">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-5 h-5 flex items-center justify-center rounded-full shrink-0" style={{ background: alpha(0.15) }}>
              <i className="ri-check-line text-xs" style={{ color: pillar.color }} />
            </div>
            <span className="text-xs font-bold" style={{ color: pillar.color }}>{item.newLabel}</span>
          </div>
          <div className="rounded-xl p-4" style={{ background: alpha(0.06), border: `1px solid ${alpha(0.18)}` }}>
            <p className="text-xs leading-relaxed italic mb-2" style={{ color: "var(--color-ink-muted)" }}>{item.newQuote}</p>
            <p className="text-xs leading-relaxed font-medium" style={{ color: pillar.color }}>{item.newResult}</p>
          </div>
        </div>

      </div>
    </div>
  );
}
