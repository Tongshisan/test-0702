/**
 * SkillAssessmentModal — 5-question adaptive quiz to detect skill level + life stage.
 * Shows on first /learn visit. Results stored in user_skill_profiles via useSkillProfile.
 */
import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import type { SkillLevel, LifeStage, ContentDepth } from "@/hooks/useSkillProfile";

interface Props {
  onComplete: (result: {
    skillLevel: SkillLevel;
    lifeStage: LifeStage;
    defaultDepth: ContentDepth;
    weakTopics: string[];
    strongTopics: string[];
  }) => void;
  onSkip: () => void;
}

interface Question {
  id: string;
  text: string;
  options: { label: string; value: string; icon: string }[];
}

const QUESTIONS: Question[] = [
  {
    id: "experience",
    text: "How would you describe your electrical experience?",
    options: [
      { label: "Complete beginner — I've never wired anything", value: "none", icon: "ri-seedling-line" },
      { label: "Some DIY — I've done basic 12V stuff", value: "some", icon: "ri-tools-line" },
      { label: "Confident — I've built systems before", value: "confident", icon: "ri-settings-3-line" },
      { label: "Professional — I'm a licensed electrician", value: "professional", icon: "ri-user-star-line" },
    ],
  },
  {
    id: "stage",
    text: "Where are you in your off-grid journey right now?",
    options: [
      { label: "Just researching — haven't bought anything yet", value: "planning", icon: "ri-search-line" },
      { label: "Actively building — components in hand", value: "building", icon: "ri-hammer-line" },
      { label: "System is running — living with it daily", value: "living", icon: "ri-sun-line" },
      { label: "Something's wrong — I need to fix it", value: "troubleshooting", icon: "ri-error-warning-line" },
    ],
  },
  {
    id: "ohms_law",
    text: "If a 12V battery powers a 60W fridge, what current does it draw?",
    options: [
      { label: "I'm not sure how to work that out", value: "unsure", icon: "ri-question-line" },
      { label: "About 5 amps (P = V × I)", value: "correct", icon: "ri-check-line" },
      { label: "About 720 amps", value: "wrong1", icon: "ri-close-line" },
      { label: "Depends on the cable size", value: "wrong2", icon: "ri-close-line" },
    ],
  },
  {
    id: "mppt",
    text: "What does an MPPT charge controller actually do?",
    options: [
      { label: "I don't know what MPPT stands for", value: "none", icon: "ri-question-line" },
      { label: "It charges the battery from solar panels", value: "basic", icon: "ri-battery-line" },
      { label: "It converts panel voltage to battery voltage efficiently", value: "good", icon: "ri-settings-line" },
      { label: "It tracks the maximum power point of the I-V curve to maximise harvest", value: "expert", icon: "ri-microscope-line" },
    ],
  },
  {
    id: "goal",
    text: "What's your main goal right now?",
    options: [
      { label: "Understand the basics before I spend any money", value: "learn_first", icon: "ri-book-open-line" },
      { label: "Size my system correctly for my specific setup", value: "size_system", icon: "ri-calculator-line" },
      { label: "Get component-specific guidance for my gear", value: "component_help", icon: "ri-cpu-line" },
      { label: "Diagnose or fix a problem with my existing system", value: "fix_problem", icon: "ri-stethoscope-line" },
    ],
  },
];

function mapAnswersToProfile(answers: Record<string, string>): {
  skillLevel: SkillLevel;
  lifeStage: LifeStage;
  defaultDepth: ContentDepth;
  weakTopics: string[];
  strongTopics: string[];
} {
  // Skill level from experience + knowledge questions
  const exp = answers["experience"] ?? "none";
  const ohms = answers["ohms_law"] ?? "unsure";
  const mppt = answers["mppt"] ?? "none";

  let skillScore = 0;
  if (exp === "some") skillScore += 1;
  if (exp === "confident") skillScore += 2;
  if (exp === "professional") skillScore += 3;
  if (ohms === "correct") skillScore += 1;
  if (mppt === "good") skillScore += 1;
  if (mppt === "expert") skillScore += 2;

  const skillLevel: SkillLevel =
    skillScore >= 5 ? "expert" :
    skillScore >= 3 ? "advanced" :
    skillScore >= 1 ? "intermediate" :
    "beginner";

  // Life stage from stage question + goal
  const stage = answers["stage"] ?? "planning";
  const goal = answers["goal"] ?? "learn_first";

  const lifeStage: LifeStage =
    stage === "troubleshooting" || goal === "fix_problem" ? "troubleshooting" :
    stage === "living" ? "living" :
    stage === "building" ? "building" :
    "planning";

  // Default depth
  const defaultDepth: ContentDepth =
    skillLevel === "expert" ? "expert" :
    skillLevel === "advanced" ? "advanced" :
    skillLevel === "intermediate" ? "standard" :
    "beginner";

  // Weak topics from knowledge gaps
  const weakTopics: string[] = [];
  const strongTopics: string[] = [];

  if (ohms === "unsure" || ohms === "wrong1" || ohms === "wrong2") {
    weakTopics.push("electrical-fundamentals");
  } else {
    strongTopics.push("electrical-fundamentals");
  }

  if (mppt === "none") {
    weakTopics.push("mppt-controllers", "solar-arrays");
  } else if (mppt === "expert") {
    strongTopics.push("mppt-controllers", "solar-arrays");
  }

  return { skillLevel, lifeStage, defaultDepth, weakTopics, strongTopics };
}

const SKILL_LABELS: Record<SkillLevel, { label: string; color: string; icon: string; desc: string }> = {
  beginner: { label: "Beginner", color: "#22c55e", icon: "ri-seedling-line", desc: "We'll explain everything from scratch — no jargon, no assumptions." },
  intermediate: { label: "Intermediate", color: "#f97316", icon: "ri-tools-line", desc: "You know the basics. We'll skip the hand-holding and get practical." },
  advanced: { label: "Advanced", color: "#7c3aed", icon: "ri-settings-3-line", desc: "Technical depth, standards references, and edge cases — that's your level." },
  expert: { label: "Expert", color: "#0284c7", icon: "ri-user-star-line", desc: "Reference mode: tables, formulas, and standards. No analogies needed." },
};

const STAGE_LABELS: Record<LifeStage, { label: string; icon: string }> = {
  planning: { label: "Planning", icon: "ri-search-line" },
  building: { label: "Building", icon: "ri-hammer-line" },
  living: { label: "Living with it", icon: "ri-sun-line" },
  troubleshooting: { label: "Troubleshooting", icon: "ri-error-warning-line" },
};

export default function SkillAssessmentModal({ onComplete, onSkip }: Props) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof mapAnswersToProfile> | null>(null);

  const currentQ = QUESTIONS[step];
  const isLast = step === QUESTIONS.length - 1;
  const progress = ((step) / QUESTIONS.length) * 100;

  const handleSelect = (value: string) => {
    setSelected(value);
  };

  const handleNext = useCallback(async () => {
    if (!selected) return;
    const newAnswers = { ...answers, [currentQ.id]: selected };
    setAnswers(newAnswers);
    setSelected(null);

    if (isLast) {
      setLoading(true);
      try {
        // Try Claude assessment first
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;

        const response = await fetch(
          `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/skill-assessment`,
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
              ...(token ? { authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ answers: newAnswers }),
          }
        );

        if (response.ok) {
          const aiResult = await response.json();
          const mapped = {
            skillLevel: (aiResult.skill_level ?? "beginner") as SkillLevel,
            lifeStage: (aiResult.life_stage ?? "planning") as LifeStage,
            defaultDepth: (aiResult.default_depth ?? "standard") as ContentDepth,
            weakTopics: aiResult.weak_topics ?? [],
            strongTopics: aiResult.strong_topics ?? [],
          };
          setResult(mapped);
        } else {
          // Fallback to local mapping
          setResult(mapAnswersToProfile(newAnswers));
        }
      } catch {
        setResult(mapAnswersToProfile(newAnswers));
      } finally {
        setLoading(false);
      }
    } else {
      setStep((s) => s + 1);
    }
  }, [selected, answers, currentQ, isLast]);

  const handleConfirm = () => {
    if (result) onComplete(result);
  };

  // Result screen
  if (result) {
    const skillInfo = SKILL_LABELS[result.skillLevel];
    const stageInfo = STAGE_LABELS[result.lifeStage];

    return (
      <div className="fixed inset-0 z-[600] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
        <div className="relative z-10 w-full max-w-md bg-white rounded-2xl overflow-hidden border border-stone-200">
          {/* Top accent */}
          <div className="h-1.5" style={{ background: skillInfo.color }} />

          <div className="px-8 py-8">
            {/* Icon */}
            <div
              className="w-16 h-16 flex items-center justify-center rounded-2xl mb-5 mx-auto"
              style={{ background: `${skillInfo.color}12`, border: `1px solid ${skillInfo.color}25` }}
            >
              <i className={`${skillInfo.icon} text-3xl`} style={{ color: skillInfo.color }} />
            </div>

            <h2 className="text-xl font-black text-stone-800 text-center mb-1">
              You're a <span style={{ color: skillInfo.color }}>{skillInfo.label}</span>
            </h2>
            <p className="text-sm text-stone-500 text-center mb-6 leading-relaxed">
              {skillInfo.desc}
            </p>

            {/* Profile summary */}
            <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 mb-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-stone-500">Skill level</span>
                <span className="text-xs font-bold" style={{ color: skillInfo.color }}>{skillInfo.label}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-stone-500">You're currently</span>
                <span className="flex items-center gap-1.5 text-xs font-bold text-stone-700">
                  <i className={`${stageInfo.icon} text-[10px]`} />
                  {stageInfo.label}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-stone-500">Default content depth</span>
                <span className="text-xs font-bold text-stone-700 capitalize">{result.defaultDepth}</span>
              </div>
              {result.weakTopics.length > 0 && (
                <div>
                  <span className="text-xs text-stone-500 block mb-1.5">We'll focus on</span>
                  <div className="flex flex-wrap gap-1.5">
                    {result.weakTopics.map((t) => (
                      <span key={t} className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]">
                        {t.replace(/-/g, " ")}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <p className="text-xs text-stone-400 text-center mb-5">
              You can change this any time from your profile. The platform adapts as you learn.
            </p>

            <button
              onClick={handleConfirm}
              className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-opacity hover:opacity-90"
              style={{ background: skillInfo.color }}
            >
              Start Learning — Personalised for Me
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[600] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onSkip} />
      <div className="relative z-10 w-full max-w-lg bg-white rounded-2xl overflow-hidden border border-stone-200">
        {/* Progress bar */}
        <div className="h-1 bg-stone-100">
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${progress}%`, background: "var(--color-learn)" }}
          />
        </div>

        <div className="px-8 py-8">
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest text-stone-400 mb-1">
                Question {step + 1} of {QUESTIONS.length}
              </p>
              <h2 className="text-lg font-black text-stone-800 leading-snug">
                {currentQ.text}
              </h2>
            </div>
            <button
              onClick={onSkip}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-stone-300 hover:text-stone-500 transition-colors cursor-pointer flex-shrink-0 ml-4"
            >
              <i className="ri-close-line text-base" />
            </button>
          </div>

          {/* Options */}
          <div className="space-y-2.5 mb-8">
            {currentQ.options.map((opt) => {
              const isSelected = selected === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => handleSelect(opt.value)}
                  className="w-full flex items-center gap-4 px-4 py-3.5 rounded-xl border-2 text-left transition-all cursor-pointer"
                  style={isSelected
                    ? { borderColor: "var(--color-learn)", background: "rgba(45,106,79,0.06)" }
                    : { borderColor: "#e5e7eb", background: "white" }
                  }
                >
                  <div
                    className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                    style={{
                      background: isSelected ? "rgba(45,106,79,0.12)" : "#f5f5f4",
                    }}
                  >
                    <i
                      className={`${opt.icon} text-sm`}
                      style={{ color: isSelected ? "var(--color-learn)" : "#a8a29e" }}
                    />
                  </div>
                  <span
                    className="text-sm font-semibold flex-1"
                    style={{ color: isSelected ? "#1c2b1e" : "#57534e" }}
                  >
                    {opt.label}
                  </span>
                  <div
                    className="w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all"
                    style={isSelected
                      ? { borderColor: "var(--color-learn)", background: "var(--color-learn)" }
                      : { borderColor: "#d6d3d1" }
                    }
                  >
                    {isSelected && <i className="ri-check-line text-[10px] text-white" />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleNext}
              disabled={!selected || loading}
              className="flex-1 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-opacity disabled:opacity-40"
              style={{ background: "var(--color-learn)" }}
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <i className="ri-loader-4-line animate-spin" />
                  Analysing...
                </span>
              ) : isLast ? "See My Profile" : "Next Question"}
            </button>
            <button
              onClick={onSkip}
              className="text-xs text-stone-400 hover:text-stone-600 transition-colors cursor-pointer whitespace-nowrap"
            >
              Skip for now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
