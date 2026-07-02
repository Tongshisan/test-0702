import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { trackEvent } from "@/lib/telemetry";
import { USE_CASE_SCENARIOS } from "@/mocks/useCaseFlows";
import { useScrollReveal } from "@/hooks/useScrollReveal";

export default function UseCaseCarousel() {
  const navigate = useNavigate();
  const [activeIndex, setActiveIndex] = useState(0);
  const [ref, visible] = useScrollReveal<HTMLDivElement>({ threshold: 0.1 });

  const scenario = USE_CASE_SCENARIOS[activeIndex];

  const handleCta = () => {
    trackEvent("use_case_cta_click", { scenarioId: scenario.id });
    navigate(scenario.ctaRoute);
  };

  return (
    <section className="w-full py-10 md:py-14" style={{ background: "var(--color-surface)" }}>
      <div className="max-w-[1400px] mx-auto px-4 md:px-6">
        {/* Section header */}
        <div className="text-center mb-8">
          <span
            className="inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1 rounded-full mb-3"
            style={{
              background: `color-mix(in srgb, ${scenario.color} 10%, var(--color-surface-muted))`,
              color: scenario.color,
            }}
          >
            <i className="ri-compass-3-line text-[10px]" />
            Pick Your Path
          </span>
          <h2 className="text-2xl md:text-3xl font-bold mb-2" style={{ color: "var(--color-ink)" }}>
            Where are you on your journey?
          </h2>
          <p className="text-sm max-w-lg mx-auto" style={{ color: "var(--color-ink-muted)" }}>
            Three common scenarios. Each gives you a curated path through the platform.
          </p>
        </div>

        {/* Scenario tabs — swipeable on mobile */}
        <div className="flex items-center justify-start md:justify-center gap-2 mb-6 overflow-x-auto pb-1 px-1 snap-x snap-mandatory scrollbar-hide">
          {USE_CASE_SCENARIOS.map((s, i) => (
            <button
              key={s.id}
              onClick={() => {
                setActiveIndex(i);
                trackEvent("use_case_tab_click", { scenarioId: s.id });
              }}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap transition-all snap-start flex-shrink-0"
              style={{
                background: activeIndex === i ? s.color : "var(--color-surface-raised)",
                color: activeIndex === i ? "#fff" : "var(--color-ink-muted)",
                border: activeIndex === i ? `1px solid ${s.color}` : "1px solid var(--color-border-light)",
              }}
            >
              <i className={`${s.icon} text-xs`} />
              {s.title}
            </button>
          ))}
        </div>

        {/* Scenario card */}
        <div
          ref={ref}
          className={`rounded-2xl border p-6 md:p-8 max-w-3xl mx-auto transition-all duration-500 ${
            visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
          style={{
            background: "var(--color-surface-raised)",
            borderColor: "var(--color-border-light)",
            borderLeftWidth: "3px",
            borderLeftColor: scenario.color,
          }}
        >
          <div className="flex items-start gap-4 mb-4">
            <div
              className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `color-mix(in srgb, ${scenario.color} 12%, transparent)` }}
            >
              <i className={`${scenario.icon} text-xl`} style={{ color: scenario.color }} />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-lg font-bold mb-1" style={{ color: "var(--color-ink)" }}>{scenario.title}</h3>
              <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>{scenario.tagline}</p>
              <span className="inline-block mt-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full" style={{ background: `color-mix(in srgb, ${scenario.color} 3%, transparent)`, color: scenario.color }}>
                {scenario.targetAudience}
              </span>
            </div>
          </div>

          {/* Journey steps */}
          <div className="space-y-3 mb-6">
            {scenario.journey.map((step, i) => (
              <div key={i} className="flex items-start gap-3">
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 text-[11px] font-bold mt-0.5"
                  style={{ background: `color-mix(in srgb, ${scenario.color} 7%, transparent)`, color: scenario.color }}
                >
                  {i + 1}
                </div>
                <p className="text-sm" style={{ color: "var(--color-ink)" }}>{step}</p>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleCta}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:-translate-y-0.5"
              style={{ background: scenario.color, boxShadow: `0 4px 20px color-mix(in srgb, ${scenario.color} 20%, transparent)` }}
            >
              <i className="ri-arrow-right-line text-xs" />
              {scenario.ctaLabel}
            </button>
            <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
              Est. {scenario.estimatedTime}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}