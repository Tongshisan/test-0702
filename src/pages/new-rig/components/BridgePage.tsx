import React from "react";
import { hapticManager } from "@/lib/hapticManager";
import { soundManager } from "@/lib/soundManager";
import { type WizardIntent } from "@/lib/wizardIntentCopy";
import type { HaveType } from "./HaveSelector";

/* ── HaveType-aware Step 5 framing ────────────────────────────── */
interface StepPreview {
  icon: string;
  label: string;
  why: string;
  color: string;
}

function getStep5Preview(haveType: HaveType, intent: WizardIntent): StepPreview {
  const isPlan = intent === "plan_from_scratch" || intent === "build_new_rig";
  const isPrebuilt = intent === "prebuilt_kit";
  const isGear = intent === "already_have_gear" || intent === "upgrade_existing";

  if (isPlan) {
    return {
      icon: "ri-cpu-line",
      label: "Your components",
      why: "Search for your battery, solar panels, MPPT controller, and inverter by brand and model. We check compatibility across the full chain as you add each piece.",
      color: "var(--color-build)",
    };
  }
  if (isPrebuilt) {
    return {
      icon: "ri-cpu-line",
      label: "Your components",
      why: "Log the actual gear on your rig — what's fitted vs what the brochure says. We surface any compatibility gaps and flag common factory shortcuts.",
      color: "var(--color-build)",
    };
  }
  if (isGear) {
    return {
      icon: "ri-cpu-line",
      label: "Your components",
      why: "Search your exact battery, solar, controller, and inverter. We run 40+ compatibility checks — voltage match, charge rates, cable sizing — and show you any gaps.",
      color: "var(--color-build)",
    };
  }
  return {
    icon: "ri-cpu-line",
    label: "Your components",
    why: "Log your battery, solar panels, MPPT controller, and inverter. We check compatibility across the full Solar→MPPT→Battery→Inverter chain as you go.",
    color: "var(--color-build)",
  };
}

function getStepsForIntent(intent: WizardIntent, haveType: HaveType): StepPreview[] {
  const isPrebuilt = intent === "prebuilt_kit";
  const isNothing = haveType === "nothing";

  const rigTypeStep: StepPreview = {
    icon: "ri-car-line",
    label: "Your rig type",
    why: "Van, RV, cabin, boat, ute — your rig type sets voltage, default loads, and physical limits. Everything else builds from this.",
    color: "var(--color-learn)",
  };

  const locationStep: StepPreview = {
    icon: "ri-map-pin-line",
    label: "Where you travel",
    why: "Your latitude is the #1 factor in solar sizing. Same rig, different region = completely different numbers.",
    color: "var(--color-learn)",
  };

  const seasonStep: StepPreview = {
    icon: "ri-calendar-line",
    label: "When you travel",
    why: "We size for your worst season + longest trip. A rig sized for summer weekends will die in winter full-time.",
    color: "var(--color-build)",
  };

  const loadsStep: StepPreview = {
    icon: "ri-plug-2-line",
    label: "What you want to power",
    why: "Your loads drive every number — battery size, solar wattage, inverter rating. We handle duty cycles automatically.",
    color: "var(--color-success)",
  };

  const wiringStep = getStep5Preview(haveType, intent);

  const brandStep: StepPreview = {
    icon: "ri-building-line",
    label: "Your manufacturer",
    why: "Pick your brand and model. We match it to known factory specs in our crowd-verified database.",
    color: "var(--color-community)",
  };

  const modelStep: StepPreview = {
    icon: "ri-file-list-3-line",
    label: "Your model",
    why: "Select the closest model and year. We'll show the known factory electrical spec for confirmation.",
    color: "var(--color-community)",
  };

  const confirmSpecStep: StepPreview = {
    icon: "ri-checkbox-circle-line",
    label: "Confirm factory spec",
    why: "Tap any item to edit if your unit differs from the factory default. We size everything based on YOUR actual spec, not the brochure.",
    color: "var(--color-community)",
  };

  const outcomeMap: Record<WizardIntent, StepPreview> = {
    plan_from_scratch: {
      icon: "ri-calculator-line",
      label: "Your system requirements",
      why: "Battery Ah, solar W, daily demand — calculated from your loads and region. Bring these numbers to Rig Hub when you're ready to pick components.",
      color: "var(--color-learn)",
    },
    build_new_rig: {
      icon: "ri-calculator-line",
      label: "Your system requirements",
      why: "Battery Ah, solar W, daily demand — calculated from your loads and region. Bring these numbers to Rig Hub when you're ready to pick components.",
      color: "var(--color-learn)",
    },
    already_have_gear: {
      icon: "ri-shield-check-line",
      label: "Compatibility snapshot",
      why: "What's logged, what works, what needs attention. Full chain analysis runs in your Rig Hub.",
      color: "var(--color-success)",
    },
    upgrade_existing: {
      icon: "ri-arrow-up-circle-line",
      label: "Gap analysis",
      why: "What's missing, by how much, and the smartest upgrade order to close the gap.",
      color: "var(--color-build)",
    },
    prebuilt_kit: {
      icon: "ri-file-list-3-line",
      label: "Factory spec confirmed",
      why: "Factory claim vs your confirmed spec, with impact analysis for anything that differs.",
      color: "var(--color-community)",
    },
    plan_trip: {
      icon: "ri-route-line",
      label: "Rig profile ready",
      why: "Your rig is logged. The Trip Planner uses your real battery, solar, and loads to forecast autonomy — this wizard hands you the bridge.",
      color: "var(--color-travel)",
    },
    get_help: {
      icon: "ri-customer-service-line",
      label: "Rig profile ready",
      why: "Known issues for your exact gear surfaced, then a bridge to deeper diagnostics with Watt.",
      color: "var(--color-danger)",
    },
  };

  const outcome = outcomeMap[intent] ?? {
    icon: "ri-check-double-line",
    label: "Your result",
    why: "",
    color: "var(--color-learn)",
  };

  if (isPrebuilt) {
    return [rigTypeStep, locationStep, seasonStep, brandStep, modelStep, confirmSpecStep, loadsStep, { ...outcome }];
  }
  if (isNothing) {
    // "Nothing yet" path — skip the components step, go straight to outcome after loads.
    // Override outcome label/why to reflect that this is a sizing estimate, not a complete design.
    const nothingOutcome: StepPreview = {
      icon: "ri-calculator-line",
      label: "Your system requirements",
      why: "Battery Ah, solar W, and daily demand — calculated from your loads and region. Bring these numbers to Rig Hub when you're ready to pick actual components.",
      color: "var(--color-learn)",
    };
    return [rigTypeStep, locationStep, seasonStep, loadsStep, nothingOutcome];
  }
  return [rigTypeStep, locationStep, seasonStep, loadsStep, wiringStep, { ...outcome }];
}

/* ── Platform-wide data usage examples ──────────────────────────────────────── */
interface PlatformUseItem {
  icon: string;
  label: string;
  desc: string;
  color: string;
}

function getPlatformUses(intent: WizardIntent): PlatformUseItem[] {
  const base: PlatformUseItem[] = [
    {
      icon: "ri-route-line",
      label: "Trip planner",
      desc: "Your location + loads = real autonomy forecasts for any destination, not guesses.",
      color: "var(--color-travel)",
    },
    {
      icon: "ri-sun-line",
      label: "Solar forecast",
      desc: "Your region + rig type = accurate monthly yield predictions, not generic averages.",
      color: "var(--color-build)",
    },
    {
      icon: "ri-robot-line",
      label: "Watt AI",
      desc: "Watt knows your exact components and loads — no re-explaining every time you ask a question.",
      color: "var(--color-learn)",
    },
    {
      icon: "ri-tools-line",
      label: "Wire guide",
      desc: "Your voltage + loads = correct cable and fuse sizes for every run in your rig.",
      color: "var(--color-success)",
    },
    {
      icon: "ri-group-2-line",
      label: "Community comparison",
      desc: "Compare your setup against similar rigs in your region — see what others actually run.",
      color: "var(--color-community)",
    },
    {
      icon: "ri-bar-chart-box-line",
      label: "Health score",
      desc: "Your components + usage = a live health score that tracks your system over time.",
      color: "var(--color-warning)",
    },
  ];

  if (intent === "plan_trip") return [base[0], base[2], base[1], base[3], base[4], base[5]];
  if (intent === "get_help") return [base[2], base[4], base[0], base[1], base[3], base[5]];
  if (intent === "upgrade_existing") return [base[3], base[2], base[0], base[1], base[4], base[5]];
  return base;
}

/* ── Intent headline copy ────────────────────────────────────────────────────── */
function getIntentHeadline(
  intent: WizardIntent,
  haveType: HaveType,
  isExistingUser = false,
  allRigsCount = 0,
): { title: string; subtitle: string; ctaLabel: string; stepCount: number } {
  const haveLabel = haveType === "nothing"
    ? "starting from scratch"
    : haveType === "some_gear"
      ? "with some gear already"
      : haveType === "factory_built"
        ? "with a factory-built rig"
        : "with a fully built rig";

  // Actual wizard step count (including the saving step)
  const BASE_STEPS = 7;  // rig type + location + season + loads + components + outcome + saving
  const NOTHING_STEPS = 5; // rig type + location + season + loads + outcome + saving (no components)
  const PREBUILT_STEPS = 9; // + brand + model + confirmSpec
  const nextRigNum = allRigsCount + 1;

  const map: Record<WizardIntent, { title: string; subtitle: string; ctaLabel: string; stepCount: number }> = {
    plan_from_scratch: {
      title: isExistingUser ? "Set up your new rig" : "Let's figure out your power needs",
      subtitle: isExistingUser
        ? `Answer ${haveType === "nothing" ? NOTHING_STEPS : BASE_STEPS} quick questions and we'll ${haveType === "nothing" ? "calculate your system requirements for rig" : "calculate your battery, solar, and daily demand for rig"} #${nextRigNum}.${haveType === "nothing" ? " Pick components later in your Rig Hub." : ""}`
        : `You're ${haveLabel}. Answer ${haveType === "nothing" ? NOTHING_STEPS : BASE_STEPS} questions and we'll ${haveType === "nothing" ? "calculate your system requirements — battery Ah, solar W, daily demand." : "give you real numbers — battery Ah, solar W, daily demand — with traceable math."}${haveType === "nothing" ? " Pick components later with real numbers in your Rig Hub." : ""}`,
      ctaLabel: isExistingUser ? "Start" : "Calculate my requirements",
      stepCount: haveType === "nothing" ? NOTHING_STEPS : BASE_STEPS,
    },
    build_new_rig: {
      title: isExistingUser ? "Add a new rig" : "Let's size your rig",
      subtitle: isExistingUser
        ? `${haveType === "nothing" ? NOTHING_STEPS : BASE_STEPS} questions. ${haveType === "nothing" ? "Calculate your system requirements — then pick components in your Rig Hub." : "We'll calculate your battery, solar, and inverter needs — all traceable."}`
        : `You're ${haveLabel}. Answer ${haveType === "nothing" ? NOTHING_STEPS : BASE_STEPS} questions and get ${haveType === "nothing" ? "your system requirements calculated — battery Ah, solar W, daily demand. Pick components later in your Rig Hub with real numbers." : "a complete solar sizing — battery, solar, inverter, all of it."}`,
      ctaLabel: "Start sizing",
      stepCount: haveType === "nothing" ? NOTHING_STEPS : BASE_STEPS,
    },
    already_have_gear: {
      title: "Let's log your gear",
      subtitle: `You're ${haveLabel}. Tell us what you have and we'll build your rig profile and flag any known compatibility issues. Full chain analysis runs in Rig Hub.`,
      ctaLabel: "Log my gear",
      stepCount: BASE_STEPS,
    },
    upgrade_existing: {
      title: "Let's find your gaps",
      subtitle: `You're ${haveLabel}. Tell us your loads and current gear and we'll show exactly what's missing and the smartest upgrade order.`,
      ctaLabel: "Find my gaps",
      stepCount: BASE_STEPS,
    },
    prebuilt_kit: {
      title: "Let's import your factory spec",
      subtitle: `You're ${haveLabel}. Pick your brand and model, confirm the spec, and we'll show you where the factory numbers match reality — and where they don't.`,
      ctaLabel: "Import my spec",
      stepCount: PREBUILT_STEPS,
    },
    plan_trip: {
      title: "Let's log your rig for trip planning",
      subtitle: `You're ${haveLabel}. We need your rig data first — then the trip planner can give you honest autonomy forecasts for any destination.`,
      ctaLabel: "Log my rig",
      stepCount: BASE_STEPS,
    },
    get_help: {
      title: "Let's diagnose your setup",
      subtitle: `You're ${haveLabel}. Tell us your gear and loads and we'll surface known issues for your exact components, then hand you off to Watt for deeper diagnostics.`,
      ctaLabel: "Start diagnosis",
      stepCount: BASE_STEPS,
    },
  };

  return map[intent] ?? {
    title: "Let's build your rig",
    subtitle: "Answer a few questions and get a complete solar sizing.",
    ctaLabel: "Start",
    stepCount: BASE_STEPS,
  };
}

function getIntentColor(intent: WizardIntent): string {
  const map: Record<WizardIntent, string> = {
    plan_from_scratch: "var(--color-learn)",
    build_new_rig: "var(--color-build)",
    already_have_gear: "var(--color-success)",
    upgrade_existing: "var(--color-build)",
    prebuilt_kit: "var(--color-community)",
    plan_trip: "var(--color-travel)",
    get_help: "var(--color-danger)",
  };
  return map[intent] ?? "var(--color-learn)";
}

/* ── Main component ──────────────────────────────────────────────────────────── */
export default function BridgePage({ goal, haveType, onStart, onBack, isExistingUser = false, allRigsCount = 0 }: BridgePageProps) {
  const steps = getStepsForIntent(goal.intent, haveType);
  const { title, subtitle, ctaLabel, stepCount } = getIntentHeadline(goal.intent, haveType, isExistingUser, allRigsCount);
  const intentColor = getIntentColor(goal.intent);
  const platformUses = getPlatformUses(goal.intent);
  const lastStep = steps[steps.length - 1];
  // Outcome image removed — replaced with clean UI-rendered preview card
  const outcomePreview = getOutcomePreviewCard(goal.intent, haveType, lastStep.label, lastStep.why);

  return (
    <div className="px-4 py-8 md:py-12">
      <div className="w-full max-w-3xl mx-auto">
        {/* Back */}
        <button
          onClick={() => {
            hapticManager.trigger("buttonPress");
            onBack();
          }}
          className="flex items-center gap-1.5 text-xs font-semibold mb-6 cursor-pointer hover:opacity-70 transition-all whitespace-nowrap"
          style={{ color: "var(--color-ink-muted)" }}
        >
          <i className="ri-arrow-left-line" /> {isExistingUser ? "Change rig type" : "Change goal"}
        </button>

        {/* ── Selected state continuity strip with goal image ───────────────────────── */}
        <div
          className="rounded-2xl border overflow-hidden mb-6"
          style={{
            background: "var(--color-card)",
            borderColor: `color-mix(in srgb, ${intentColor} 25%, var(--color-border))`,
          }}
        >
          <div className="flex flex-col sm:flex-row">
            {/* Goal image thumbnail */}
            <div className="relative w-full sm:w-32 h-32 sm:h-auto flex-shrink-0 overflow-hidden">
              <img
                src={goal.image}
                alt={goal.title}
                className="w-full h-full object-cover object-top"
                loading="lazy"
              />
              <div
                className="absolute inset-0"
                style={{ background: `linear-gradient(to right, transparent 60%, var(--color-card) 100%)` }}
              />
            </div>

            {/* Goal info */}
            <div className="flex-1 px-5 py-4 flex items-center gap-3">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `color-mix(in srgb, ${intentColor} 14%, var(--color-surface))` }}
              >
                <i className={`${goal.icon ?? "ri-hammer-line"} text-base`} style={{ color: intentColor }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                  {goal.title}
                </p>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  {haveType === "nothing" ? "Starting from scratch" : haveType === "some_gear" ? "You have some gear" : haveType === "factory_built" ? "Factory-built rig" : "Fully built rig"}
                  {" · "}
                  {stepCount <= 6 ? "~4 minutes" : "~5 minutes"}
                </p>
              </div>
              <div
                className="text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full flex-shrink-0 hidden sm:block"
                style={{
                  background: `color-mix(in srgb, ${intentColor} 10%, var(--color-surface))`,
                  color: intentColor,
                }}
              >
                {goal.mode}
              </div>
            </div>
          </div>

          {/* Why we capture data */}
          <div
            className="px-5 py-3 flex items-start gap-2.5"
            style={{
              background: `color-mix(in srgb, ${intentColor} 4%, var(--color-surface))`,
              borderTop: `1px solid color-mix(in srgb, ${intentColor} 12%, var(--color-border))`,
            }}
          >
            <i className="ri-information-line text-[11px] mt-0.5 flex-shrink-0" style={{ color: intentColor }} />
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {goal.whyCapture}
            </p>
          </div>
        </div>

        {/* Headline */}
        <h1
          className="text-2xl md:text-3xl font-black mb-2 leading-tight"
          style={{ color: "var(--color-ink)", letterSpacing: "-0.02em" }}
        >
          {title}
        </h1>
        <p className="text-sm leading-relaxed mb-8" style={{ color: "var(--color-ink-muted)" }}>
          {subtitle}
        </p>

        {/* Steps preview — visual connected timeline */}
        <div
          className="rounded-2xl border overflow-hidden mb-6"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
        >
          <div
            className="px-5 py-3.5 border-b"
            style={{
              background: `color-mix(in srgb, ${intentColor} 5%, var(--color-surface))`,
              borderColor: `color-mix(in srgb, ${intentColor} 18%, var(--color-border))`,
            }}
          >
            <p
              className="text-[11px] font-bold uppercase tracking-wider"
              style={{ color: intentColor }}
            >
              <i className="ri-list-check-2 mr-1.5" />
              Your path — {stepCount <= 6 ? "~4 min" : "~5 min"}
            </p>
          </div>

          <div className="px-5 py-5">
            <div className="relative">
              {steps.map((step, i) => {
                const isOutcome = i === steps.length - 1;
                const isLast = i === steps.length - 1;
                // Consistent neutral color for all step numbers — fixes the "4 looks out of place" issue
                const stepNumColor = "var(--color-ink)";
                const stepNumBg = "color-mix(in srgb, var(--color-ink) 8%, var(--color-surface))";
                const stepNumBorder = "var(--color-border)";

                return (
                  <div key={i} className="flex items-start gap-4 relative">
                    {/* Timeline column */}
                    <div className="flex flex-col items-center flex-shrink-0" style={{ width: "36px" }}>
                      {/* Number or icon circle */}
                      {isOutcome ? (
                        <div
                          className="w-9 h-9 flex items-center justify-center rounded-xl z-10"
                          style={{
                            background: `color-mix(in srgb, ${step.color} 16%, var(--color-surface))`,
                            border: `2px solid ${step.color}`,
                          }}
                        >
                          <i className={`${step.icon} text-sm`} style={{ color: step.color }} />
                        </div>
                      ) : (
                        <div
                          className="w-9 h-9 flex items-center justify-center rounded-full text-xs font-black z-10"
                          style={{
                            background: stepNumBg,
                            color: stepNumColor,
                            border: `2px solid ${stepNumBorder}`,
                          }}
                        >
                          {i + 1}
                        </div>
                      )}

                      {/* Connector line */}
                      {!isLast && (
                        <div
                          className="w-0.5 flex-1 min-h-[24px] mt-1"
                          style={{
                            background: `linear-gradient(to bottom, var(--color-border) 0%, var(--color-border) 100%)`,
                          }}
                        />
                      )}
                    </div>

                    {/* Step content */}
                    <div className={`flex-1 min-w-0 pb-5 ${isLast ? "pb-0" : ""}`}>
                      <div className="flex items-center gap-2 mb-1">
                        {!isOutcome && (
                          <i className={`${step.icon} text-[11px]`} style={{ color: step.color }} />
                        )}
                        <p
                          className="text-sm font-bold"
                          style={{ color: isOutcome ? step.color : "var(--color-ink)" }}
                        >
                          {isOutcome ? "→ " : ""}{step.label}
                        </p>
                      </div>
                      {step.why && (
                        <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                          {step.why}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Platform-wide data usage — elevated visual treatment ─────────────────── */}
        <div
          className="rounded-2xl border overflow-hidden mb-6"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
        >
          {/* Header */}
          <div
            className="px-5 py-4 border-b"
            style={{ borderColor: "var(--color-border-light)" }}
          >
            <div className="flex items-center gap-2 mb-1">
              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg"
                style={{ background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))" }}
              >
                <i className="ri-database-2-line text-[11px]" style={{ color: "var(--color-learn)" }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                Everything this powers
              </p>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Every answer you give feeds into every tool on the platform. You answer once — everything else just works.
            </p>
          </div>

          {/* Platform tools — improved visual grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 -m-px rounded-xl overflow-hidden border border-[var(--color-border-light)]">
            {platformUses.map((use) => (
              <div
                key={use.label}
                className="flex flex-col items-center text-center gap-2.5 px-4 py-5 border border-[var(--color-border-light)] transition-all duration-200 hover:bg-black/[0.02]"
              >
                <div
                  className="w-11 h-11 flex items-center justify-center rounded-xl"
                  style={{ background: `color-mix(in srgb, ${use.color} 12%, var(--color-surface))` }}
                >
                  <i className={`${use.icon} text-lg`} style={{ color: use.color }} />
                </div>
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{use.label}</p>
                <p className="text-[10px] leading-relaxed max-w-[140px]" style={{ color: "var(--color-ink-muted)" }}>{use.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Outcome preview — what the wizard produces (immediate) ─────────── */}
        <div
          className="rounded-2xl border overflow-hidden mb-6"
          style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
        >
          <div
            className="px-5 py-3 border-b"
            style={{
              background: `color-mix(in srgb, ${intentColor} 5%, var(--color-surface))`,
              borderColor: `color-mix(in srgb, ${intentColor} 15%, var(--color-border))`,
            }}
          >
            <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: intentColor }}>
              <i className="ri-eye-line mr-1.5" />
              What the wizard produces
            </p>
          </div>
          {outcomePreview}
        </div>

        {/* Honest handoff note for trip/help intents */}
        {(goal.intent === "plan_trip" || goal.intent === "get_help") && (
          <div
            className="rounded-xl p-4 mb-6 flex items-start gap-3"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-border))",
            }}
          >
            <i className="ri-information-line text-sm mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
            <div>
              <p className="text-xs font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>
                Honest handoff
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                {goal.intent === "plan_trip"
                  ? "This wizard logs your rig data. The actual trip planning — route-aware stops, weather-integrated autonomy, campsite matching — happens in the Trip Planner. We'll bridge you there at the end."
                  : "This wizard logs your rig and surfaces known issues for your exact gear. Deep diagnostics and step-by-step fixes happen with Watt AI. We'll bridge you there at the end."}
              </p>
            </div>
          </div>
        )}

        {/* CTA */}
        <button
          onClick={() => {
            hapticManager.trigger("buttonPress");
            soundManager.play("buttonClick");
            onStart();
          }}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-xl text-base font-black text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
          style={{
            background: intentColor,
            boxShadow: `0 4px 20px color-mix(in srgb, ${intentColor} 28%, transparent)`,
          }}
        >
          {ctaLabel} <i className="ri-arrow-right-line" />
        </button>

        <p className="text-center text-[10px] mt-3" style={{ color: "var(--color-ink-faint)" }}>
          You can save and exit at any point — your progress is auto-saved
        </p>
      </div>
    </div>
  );
}

/* ── Props ─────────────────────────────────────────────────────────────── */
interface BridgePageProps {
  goal: {
    intent: WizardIntent;
    title: string;
    icon?: string;
    image: string;
    whyCapture: string;
    mode: string;
  };
  haveType: HaveType;
  onStart: () => void;
  onBack: () => void;
  isExistingUser?: boolean;
  allRigsCount?: number;
}

/* ── Outcome preview — what the wizard produces (immediate) ─────────── */

function getOutcomePreviewCard(intent: WizardIntent, haveType: HaveType, label: string, why: string) {
  const isNothing = haveType === "nothing";
  const isGear = haveType === "some_gear";
  const isPrebuilt = intent === "prebuilt_kit";

  if (isNothing) {
    return (
      <div className="px-5 py-5">
        <p className="text-xs font-bold mb-3" style={{ color: "var(--color-ink)" }}>
          {label}
        </p>
        <div className="grid grid-cols-3 gap-3 mb-3">
          <div className="rounded-xl p-3 border text-center" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-build) 6%, var(--color-surface))" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-build)" }}>Battery</p>
            <p className="text-lg font-black leading-none" style={{ color: "var(--color-ink)" }}>~200<span className="text-xs font-bold">Ah</span></p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>12V lithium</p>
          </div>
          <div className="rounded-xl p-3 border text-center" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-travel) 6%, var(--color-surface))" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-travel)" }}>Solar</p>
            <p className="text-lg font-black leading-none" style={{ color: "var(--color-ink)" }}>~400<span className="text-xs font-bold">W</span></p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>roof + portable</p>
          </div>
          <div className="rounded-xl p-3 border text-center" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-learn) 6%, var(--color-surface))" }}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-learn)" }}>Daily</p>
            <p className="text-lg font-black leading-none" style={{ color: "var(--color-ink)" }}>~2.4<span className="text-xs font-bold">kWh</span></p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>from your loads</p>
          </div>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          {why}
        </p>
        <div className="mt-3 px-3 py-2 rounded-lg border" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-ink) 3%, var(--color-surface))" }}>
          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-arrow-right-line mr-1" />
            These are calculated numbers based on your loads and region. When you're ready, bring them to your <strong style={{ color: "var(--color-ink)" }}>Rig Hub</strong> to pick actual components.
          </p>
        </div>
      </div>
    );
  }

  if (isGear) {
    return (
      <div className="px-5 py-5">
        <p className="text-xs font-bold mb-3" style={{ color: "var(--color-ink)" }}>
          {label}
        </p>
        <div className="space-y-2 mb-3">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg border" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))" }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))" }}>
              <i className="ri-check-line text-sm" style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Battery + Solar</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Logged and voltage-matched</p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>OK</span>
          </div>
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg border" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface))" }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))" }}>
              <i className="ri-check-line text-sm" style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>MPPT Controller</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Charge rate within spec</p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>OK</span>
          </div>
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg border" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))" }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))" }}>
              <i className="ri-alert-line text-sm" style={{ color: "var(--color-warning)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Inverter</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>3000W load exceeds 2000W rating</p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, var(--color-surface))", color: "var(--color-warning)" }}>Check</span>
          </div>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          {why}
        </p>
        <div className="mt-3 px-3 py-2 rounded-lg border" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-ink) 3%, var(--color-surface))" }}>
          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-arrow-right-line mr-1" />
            Full chain analysis (cable sizing, fuse ratings, derating) runs in your <strong style={{ color: "var(--color-ink)" }}>Rig Hub</strong> once your rig is saved.
          </p>
        </div>
      </div>
    );
  }

  if (isPrebuilt) {
    return (
      <div className="px-5 py-5">
        <p className="text-xs font-bold mb-3" style={{ color: "var(--color-ink)" }}>
          {label}
        </p>
        <div className="flex items-center gap-3 mb-3 px-3 py-3 rounded-lg border" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-community) 6%, var(--color-surface))" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-community) 12%, var(--color-surface))" }}>
            <i className="ri-file-list-3-line text-base" style={{ color: "var(--color-community)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Factory spec imported</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>12 items matched to your model</p>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>12/12</span>
        </div>
        <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          {why}
        </p>
        <div className="mt-3 px-3 py-2 rounded-lg border" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-ink) 3%, var(--color-surface))" }}>
          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-arrow-right-line mr-1" />
            Tap any item to edit if your unit differs. We size everything based on <strong style={{ color: "var(--color-ink)" }}>your actual spec</strong>, not the brochure.
          </p>
        </div>
      </div>
    );
  }

  // Default: fully_built / trip / help
  return (
    <div className="px-5 py-5">
      <p className="text-xs font-bold mb-3" style={{ color: "var(--color-ink)" }}>
        {label}
      </p>
      <div className="flex items-center gap-3 mb-3 px-3 py-3 rounded-lg border" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-travel) 6%, var(--color-surface))" }}>
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-travel) 12%, var(--color-surface))" }}>
          <i className="ri-check-double-line text-base" style={{ color: "var(--color-travel)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Rig profile ready</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>All components logged and validated</p>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, var(--color-surface))", color: "var(--color-success)" }}>Ready</span>
      </div>
      <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
        {why}
      </p>
      <div className="mt-3 px-3 py-2 rounded-lg border" style={{ borderColor: "var(--color-border-light)", background: "color-mix(in srgb, var(--color-ink) 3%, var(--color-surface))" }}>
        <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-arrow-right-line mr-1" />
          {intent === "plan_trip"
            ? "Your rig is logged. The Trip Planner uses your real battery, solar, and loads to forecast autonomy."
            : intent === "get_help"
              ? "Known issues surfaced. For deeper diagnostics, hand off to Watt AI."
              : "Your profile is saved. All platform tools now use your real data."}
        </p>
      </div>
    </div>
  );
}