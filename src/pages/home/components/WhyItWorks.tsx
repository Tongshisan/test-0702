import { usePalette } from "@/hooks/usePalette";
import { useScrollReveal } from "@/hooks/useScrollReveal";

const FEATURES_BASE = [
  {
    icon: "ri-book-open-line",
    title: "Understands your rig, not just your question",
    desc: "Content adapts to your skill level, your rig type, and your location. Not generic chapters — your system explained back to you.",
    colorKey: "learn" as const,
  },
  {
    icon: "ri-hammer-line",
    title: "Guides you through the physical build",
    desc: "From shopping list to switched on. Wiring diagrams, safety checks, and step-by-step installation — with Watt on call at every step.",
    colorKey: "build" as const,
  },
  {
    icon: "ri-pulse-line",
    title: "Monitors your system, not just your SOC",
    desc: "Anomaly detection, trend alerts, and daily briefings that know what's normal for YOUR rig. Not a generic dashboard.",
    colorKey: "connect" as const,
  },
  {
    icon: "ri-robot-2-line",
    title: "Ask Watt — AI that knows your rig",
    desc: "Watt knows your components, your cable runs, your location, and your installation phase. Answers in seconds. Expert validation under 4 hours.",
    colorKey: "learn" as const,
  },
  {
    icon: "ri-map-pin-line",
    title: "Built for your location",
    desc: "Solar hours, regulations, pricing — all localised to where you actually are. AU, UK, US, CA, NZ, ZA and growing.",
    colorKey: "build" as const,
  },
  {
    icon: "ri-group-line",
    title: "Community that knows your gear",
    desc: "10,000+ members. Your rig is the context for every question and answer. Not a forum — a build-aware knowledge network.",
    colorKey: "connect" as const,
  },
];

export default function WhyItWorks() {
  const palette = usePalette();
  const FEATURES = FEATURES_BASE.map((f) => ({ ...f, color: palette[f.colorKey] }));
  const { ref: sectionRef, revealed } = useScrollReveal();

  return (
    <section
      ref={sectionRef as React.RefObject<HTMLElement>}
      className="w-full py-20 scroll-reveal"
      style={{ background: "white", opacity: revealed ? 1 : 0, transform: revealed ? "translateY(0)" : "translateY(24px)", transition: "opacity 0.6s ease, transform 0.6s ease" }}
    >
      <div className="max-w-[1200px] mx-auto px-6">
        {/* Header */}
        <div className="text-center mb-14">
          <p
            className="text-xs font-bold uppercase tracking-widest mb-2"
            style={{ color: palette.build }}
          >
            Why it works
          </p>
          <h2
            className="text-3xl font-extrabold"
            style={{ color: "var(--color-ink)" }}
          >
            Built for real members — not engineers, not forums
          </h2>
        </div>

        {/* 6-card grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f, i) => (
            <div
              key={f.title}
              className="flex gap-5 p-6 rounded-2xl transition-all duration-200 cursor-default"
              style={{
                background: "var(--color-surface-muted)",
                border: "1px solid var(--color-border-light)",
                opacity: revealed ? 1 : 0,
                transform: revealed ? "translateY(0)" : "translateY(20px)",
                transition: `opacity 0.5s ease ${i * 0.1}s, transform 0.5s ease ${i * 0.1}s, border 0.2s, background 0.2s`,
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.border = `1px solid ${f.color}30`;
                (e.currentTarget as HTMLElement).style.background = `${f.color}05`;
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.border = "1px solid var(--color-border-light)";
                (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)";
              }}
            >
              <div
                className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `${f.color}15` }}
              >
                <i className={`${f.icon} text-xl`} style={{ color: f.color }} />
              </div>
              <div>
                <h3
                  className="text-sm font-bold mb-1.5"
                  style={{ color: "var(--color-ink)" }}
                >
                  {f.title}
                </h3>
                <p
                  className="text-sm leading-relaxed"
                  style={{ color: "var(--color-ink-muted)" }}
                >
                  {f.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
