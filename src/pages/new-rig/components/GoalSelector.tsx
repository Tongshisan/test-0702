/**
 * GoalSelector — "What do you want to do with it?"
 *
 * Step 2 of the unified new-rig entry flow.
 * Decision-tree cards with imagery. Goals shown based on what the user said they have.
 * Each goal maps to a wizard mode + intent, which determines step order
 * and WHY context banners throughout the wizard.
 */

import { useState } from "react";
import { hapticManager } from "@/lib/hapticManager";
import { soundManager } from "@/lib/soundManager";
import type { HaveType } from "./HaveSelector";
import type { WizardIntent } from "@/lib/wizardIntentCopy";

export interface GoalOption {
  id: string;
  icon: string;
  color: string;
  title: string;
  desc: string;
  whyCapture: string;
  image: string;
  mode: "plan" | "gear" | "prebuilt";
  intent: WizardIntent;
}

const GOALS_BY_HAVE: Record<HaveType, GoalOption[]> = {
  nothing: [
    {
      id: "design",
      icon: "ri-ruler-line",
      color: "var(--color-learn)",
      title: "Figure out my power requirements",
      desc: "Tell us what you want to power and where you travel. We'll calculate your battery size, solar wattage, and daily demand — hard numbers to shop with. Component picking happens later in your Rig Hub.",
      whyCapture: "We need your loads and location to calculate exactly how much battery and solar you need. No guessing — you get real numbers, not a sales pitch.",
      image: "https://readdy.ai/api/search-image?query=clean%20minimal%20laptop%20screen%20showing%20a%20solar%20system%20calculator%20diagram%20with%20wire%20paths%20and%20component%20icons%2C%20bright%20modern%20workspace%20with%20natural%20light%2C%20planning%20and%20design%20feeling%2C%20fresh%20blue%20and%20white%20tones%2C%20documentary%20photography%20style%2C%20sophisticated%20color%20palette%2C%20no%20people&width=500&height=300&seq=goal-design-system&orientation=landscape",
      mode: "plan",
      intent: "plan_from_scratch",
    },
    {
      id: "learn",
      icon: "ri-book-open-line",
      color: "var(--color-learn)",
      title: "Learn as I go",
      desc: "Not sure where to start? We'll ask plain-English questions about your situation and explain what each answer means. You'll get a personalised sizing estimate at the end.",
      whyCapture: "We'll ask you a few easy questions to understand your situation. Every answer builds toward a sizing estimate that makes sense for your lifestyle.",
      image: "https://readdy.ai/api/search-image?query=person%20sitting%20thoughtfully%20inside%20a%20camper%20van%20reading%20a%20guidebook%20with%20warm%20morning%20light%20streaming%20through%20the%20window%2C%20planning%20and%20discovery%20feeling%2C%20cozy%20interior%20with%20soft%20earth%20tones%2C%20documentary%20photography%20style%2C%20sophisticated%20color%20palette%2C%20contemplative%20mood&width=500&height=300&seq=goal-figure-out&orientation=landscape",
      mode: "plan",
      intent: "build_new_rig",
    },
  ],
  some_gear: [
    {
      id: "check_compat",
      icon: "ri-shield-check-line",
      color: "var(--color-learn)",
      title: "Log my gear and check compatibility",
      desc: "Tell us what you have — brand, model, specs. We'll build your rig profile, flag known compatibility issues, and show exactly what's missing for a complete system.",
      whyCapture: "Exact models let us check compatibility, find gaps, and give you personalised monitoring. One log unlocks everything — trip planning, solar forecasts, maintenance.",
      image: "https://readdy.ai/api/search-image?query=close-up%20of%20lithium%20battery%20and%20solar%20charge%20controller%20connected%20with%20thick%20copper%20cables%20on%20a%20clean%20workbench%2C%20compatibility%20check%20feeling%2C%20warm%20workshop%20light%20with%20amber%20and%20steel%20tones%2C%20organized%20professional%20layout%2C%20documentary%20photography%20style%2C%20sophisticated%20color%20palette%2C%20no%20people&width=600&height=340&seq=goal-check-compat&orientation=landscape",
      mode: "gear",
      intent: "already_have_gear",
    },
    {
      id: "size_addition",
      icon: "ri-add-circle-line",
      color: "var(--color-warning)",
      title: "Plan an upgrade",
      desc: "Log your current system, then tell us what you're adding. We'll check if it fits and what else needs to change.",
      whyCapture: "Adding gear without knowing your existing system is how people buy the wrong thing. We need your current setup first.",
      image: "https://readdy.ai/api/search-image?query=hand%20holding%20a%20new%20solar%20panel%20being%20positioned%20next%20to%20an%20existing%20battery%20bank%20inside%20a%20camper%20van%2C%20upgrade%20and%20addition%20feeling%2C%20warm%20natural%20light%2C%20documentary%20photography%20style%2C%20earth%20tones%2C%20sophisticated%20color%20palette%2C%20close-up%20detail%20shot&width=600&height=340&seq=goal-size-addition&orientation=landscape",
      mode: "gear",
      intent: "upgrade_existing",
    },
  ],
  factory_built: [
    {
      id: "verify_spec",
      icon: "ri-file-list-3-line",
      color: "var(--color-build)",
      title: "Verify the factory spec",
      desc: "Import the known factory electrical spec for your brand and model. Confirm what's actually in it.",
      whyCapture: "Factory specs are often wrong or incomplete. We'll show you what the manufacturer claims — you tell us what's actually there.",
      image: "https://readdy.ai/api/search-image?query=factory%20brochure%20with%20technical%20specifications%20laid%20next%20to%20the%20actual%20caravan%20in%20a%20dealership%20lot%2C%20comparison%20and%20verification%20feeling%2C%20bright%20daylight%2C%20documentary%20photography%20style%2C%20professional%20and%20detailed%2C%20sophisticated%20color%20palette%2C%20no%20people&width=500&height=300&seq=goal-verify-spec&orientation=landscape",
      mode: "prebuilt",
      intent: "prebuilt_kit",
    },
    {
      id: "plan_upgrade",
      icon: "ri-arrow-up-circle-line",
      color: "var(--color-warning)",
      title: "Plan an upgrade",
      desc: "Import your factory spec, then plan what to add — bigger battery, more solar, a proper inverter.",
      whyCapture: "We need your factory baseline before we can tell you what's worth upgrading and what's already good enough.",
      image: "https://readdy.ai/api/search-image?query=factory%20camper%20trailer%20with%20solar%20panels%20on%20the%20roof%20and%20an%20open%20battery%20compartment%20showing%20upgrade%20potential%2C%20before-upgrade%20feeling%20with%20warm%20natural%20light%2C%20overlanding%20lifestyle%20photography%2C%20earth%20tones%2C%20documentary%20photography%20style%2C%20sophisticated%20color%20palette%2C%20no%20people&width=500&height=300&seq=goal-plan-upgrade&orientation=landscape",
      mode: "prebuilt",
      intent: "upgrade_existing",
    },
  ],
  fully_built: [
    {
      id: "plan_trip",
      icon: "ri-route-line",
      color: "var(--color-learn)",
      title: "Log my rig for trip planning",
      desc: "Record your system so our Trip Planner can give you real autonomy forecasts for any destination — not generic guesses.",
      whyCapture: "We need your exact system specs to calculate whether you'll run out of power on day 3 of a cloudy week in Tasmania. The wizard logs your rig — the Trip Planner does the route-aware math.",
      image: "https://readdy.ai/api/search-image?query=paper%20map%20spread%20across%20a%20wooden%20table%20inside%20a%20cozy%20camper%20van%20with%20a%20coffee%20cup%20and%20route%20marked%20in%20pencil%2C%20trip%20planning%20adventure%20feeling%2C%20warm%20morning%20light%2C%20documentary%20photography%20style%2C%20earth%20tones%2C%20sophisticated%20color%20palette%2C%20no%20people&width=600&height=340&seq=goal-plan-trip&orientation=landscape",
      mode: "gear",
      intent: "plan_trip",
    },
    {
      id: "log_monitor",
      icon: "ri-dashboard-line",
      color: "var(--color-learn)",
      title: "Log it for monitoring and diagnosis",
      desc: "Record your setup so our tools can give you smart advice, solar forecasts, trip planning, and surface known issues for your exact gear.",
      whyCapture: "Logging your exact gear unlocks everything — trip planning, solar forecasting, maintenance reminders, and diagnostics, all personalised to your rig.",
      image: "https://readdy.ai/api/search-image?query=tablet%20displaying%20colorful%20solar%20production%20charts%20and%20battery%20state%20of%20charge%20graphs%20mounted%20inside%20a%20modern%20camper%20van%2C%20smart%20monitoring%20dashboard%2C%20clean%20tech%20aesthetic%2C%20bright%20natural%20light%2C%20documentary%20photography%20style%2C%20sophisticated%20color%20palette%2C%20no%20people&width=600&height=340&seq=goal-log-monitor-built&orientation=landscape",
      mode: "gear",
      intent: "already_have_gear",
    },
  ],
};

// Human-readable labels for the have types
const HAVE_LABELS: Record<HaveType, string> = {
  nothing: "starting from scratch",
  some_gear: "you have some gear",
  factory_built: "you have a factory-built rig",
  fully_built: "your rig is fully built",
};

const GOAL_METRICS: Record<string, string> = {
  design: "AI Sizer",
  learn: "Guided",
  check_compat: "Live Check",
  size_addition: "Upgrade",
  verify_spec: "Verify",
  plan_upgrade: "Upgrade",
  plan_trip: "Route",
  log_monitor: "Monitor",
};

interface Props {
  haveType: HaveType;
  onSelect: (goal: GoalOption) => void;
  onBack: () => void;
}

export default function GoalSelector({ haveType, onSelect, onBack }: Props) {
  const [hovered, setHovered] = useState<string | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const goals = GOALS_BY_HAVE[haveType] ?? [];
  const hasReducedMotion = typeof window !== "undefined"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  return (
    <div className="w-full max-w-3xl mx-auto px-4 md:px-6 py-8 md:py-12">
      {/* Back */}
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-xs font-semibold mb-6 cursor-pointer transition-all whitespace-nowrap hover:opacity-100"
        style={{ color: "var(--color-ink-muted, #4a5d4e)" }}
      >
        <i className="ri-arrow-left-line" /> Back
      </button>

      {/* Header */}
      <div className="mb-8">
        <h1
          className="text-2xl md:text-3xl font-black mb-3 leading-tight"
          style={{ color: "var(--color-ink, #1c2b1e)", letterSpacing: "-0.02em" }}
        >
          What do you want to do?
        </h1>
        <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted, #4a5d4e)" }}>
          You said you're{" "}
          <strong style={{ color: "var(--color-ink, #1c2b1e)" }}>{HAVE_LABELS[haveType]}</strong>.
          {" "}Pick the path that matches what you're trying to achieve.
        </p>
        <p className="text-xs mt-2 inline-flex items-center gap-1.5" style={{ color: "var(--color-ink-faint, #8a9a8e)" }}>
          <i className="ri-information-line" />
          Why we ask: Exact answers let us skip generic advice and get straight to what you need.
        </p>
      </div>

      {/* Section header hint — helps with Hick's Law grouping */}
      {goals.length > 2 && (
        <div className="flex items-center gap-2 mb-2">
          <div className="h-px flex-1" style={{ background: "var(--color-border)" }} />
          <p className="text-[10px] font-bold uppercase tracking-wider px-2" style={{ color: "var(--color-ink-faint)" }}>
            {haveType === "fully_built" ? "What do you need?" : "What's your goal?"}
          </p>
          <div className="h-px flex-1" style={{ background: "var(--color-border)" }} />
        </div>
      )}

      {/* Goal cards — unified vertical layout */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8"
        role="listbox"
        aria-label={`Goal options for ${HAVE_LABELS[haveType]}`}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault();
            setFocusedIndex((prev) => Math.min(prev + 1, goals.length - 1));
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault();
            setFocusedIndex((prev) => Math.max(prev - 1, 0));
          }
        }}
      >
        {goals.map((goal, index) => {
          const isHovered = hovered === goal.id || focusedIndex === index;
          const isLastCentered = goals.length === 3 && index === 2;

          return (
            <button
              key={goal.id}
              onClick={() => {
                hapticManager.trigger("buttonPress");
                soundManager.play("buttonClick");
                window.setTimeout(() => onSelect(goal), 80);
              }}
              onMouseEnter={() => setHovered(goal.id)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setFocusedIndex(index)}
              onBlur={() => setFocusedIndex(-1)}
              role="option"
              aria-selected={false}
              aria-label={`${goal.title} — ${goal.desc}`}
              tabIndex={focusedIndex === -1 && index === 0 ? 0 : focusedIndex === index ? 0 : -1}
              className={`group flex flex-col text-left rounded-2xl border-2 overflow-hidden cursor-pointer transition-all ${!hasReducedMotion ? "card-hover-lift" : ""} ${isLastCentered ? "sm:col-span-2 sm:max-w-md sm:mx-auto" : ""}`}
              style={{
                background: "var(--color-card, #faf8f4)",
                borderColor: isHovered ? `color-mix(in srgb, ${goal.color} 31%, transparent)` : "var(--color-border, #e8e4dc)",
                outline: focusedIndex === index ? `2px solid ${goal.color}` : undefined,
                outlineOffset: "2px",
              }}
            >
              {/* Image area — taller with centered crop */}
              <div className="relative w-full h-[180px] overflow-hidden flex-shrink-0">
                <img
                  src={goal.image}
                  alt={goal.title}
                  className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
                  loading="lazy"
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background: `linear-gradient(to top, color-mix(in srgb, ${goal.color} 80%, transparent) 0%, transparent 55%)`,
                  }}
                />

                {/* Selection circle — decorative, appears on hover */}
                <div
                  className="absolute top-3 right-3 z-20 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all"
                  style={{
                    opacity: isHovered ? 1 : 0,
                    borderColor: isHovered ? "rgba(255,255,255,0.6)" : "rgba(255,255,255,0.3)",
                  }}
                >
                  <i className="ri-check-line text-white text-xs" />
                </div>

                {/* Title on image */}
                <div className="absolute bottom-3 left-4 right-12 z-20">
                  <p className="text-sm font-bold text-white leading-snug" style={{ textShadow: "0 1px 3px rgba(0,0,0,0.5)" }}>{goal.title}</p>
                </div>
              </div>

              {/* Body */}
              <div className="flex flex-col flex-1 p-4 gap-2.5">
                {/* Metric badge + desc */}
                <div className="flex items-start justify-between gap-3">
                  <p
                    className="text-xs leading-relaxed flex-1"
                    style={{ color: "var(--color-ink-muted, #4a5d4e)" }}
                  >
                    {goal.desc}
                  </p>
                  <span
                    className="text-[10px] font-semibold px-2 py-1 rounded-full flex-shrink-0 mt-0.5"
                    style={{
                      background: `color-mix(in srgb, ${goal.color} 7%, transparent)`,
                      color: goal.color,
                      border: `1px solid color-mix(in srgb, ${goal.color} 15%, transparent)`,
                    }}
                  >
                    {GOAL_METRICS[goal.id] ?? "Next"}
                  </span>
                </div>

                {/* CTA row */}
                <div className="flex items-center justify-between pt-2.5 border-t" style={{ borderColor: "var(--color-border-light, #f0ece4)" }}>
                  <span
                    className="text-[10px] font-semibold uppercase tracking-wider"
                    style={{ color: "var(--color-ink-faint, #8a9a8e)" }}
                  >
                    Next
                  </span>
                  <div
                    className="w-7 h-7 flex items-center justify-center rounded-full border transition-all duration-200"
                    style={{
                      borderColor: isHovered ? goal.color : "var(--color-border, #e8e4dc)",
                      background: isHovered ? goal.color : "transparent",
                    }}
                  >
                    <i
                      className="ri-arrow-right-line text-xs transition-transform duration-200 group-hover:translate-x-0.5"
                      style={{ color: isHovered ? "var(--color-card)" : "var(--color-ink-muted, #4a5d4e)" }}
                    />
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom hint */}
      <p className="text-center text-xs" style={{ color: "var(--color-ink-faint, #8a9a8e)" }}>
        You can always change direction once you're inside.
      </p>
    </div>
  );
}