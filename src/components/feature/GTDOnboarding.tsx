/**
 * GTDOnboarding — 3-step intro shown the first time a user opens the Offload inbox.
 * Explains what Offload is, how it works in this platform, and gets them to capture their first thing.
 */
import { useState } from "react";
import FadeIn from "@/components/base/FadeIn";

const STEPS = [
  {
    id: "what",
    icon: "ri-brain-line",
    color: "#f97316",
    title: "Your brain is for having ideas, not holding them",
    body: "Offload is your rig's second brain. Capture every thought, task, and idea the moment it appears — then decide what to do with it later when you have time to think clearly.",
    tip: "Right now you're probably holding 20+ open loops in your head. That mental load slows you down and causes stress.",
  },
  {
    id: "how",
    icon: "ri-flow-chart",
    color: "var(--color-learn)",
    title: "How Offload works",
    body: "Press C anywhere to offload something to Watt. Later, open your inbox and decide: do it, add it to a project, ask Watt, buy it, or post to community.",
    tip: "Offload and Ask Watt are always in the top nav. Keyboard shortcut: C",
    steps: [
      { icon: "ri-inbox-archive-line", label: "Capture", desc: "Dump it in — don't decide yet" },
      { icon: "ri-git-branch-line", label: "Process", desc: "Decide where each item goes" },
      { icon: "ri-focus-3-line", label: "Do", desc: "Work from your Next Actions list" },
    ],
  },
  {
    id: "first",
    icon: "ri-rocket-line",
    color: "#22c55e",
    title: "Capture your first thing",
    body: "What's one thing on your mind right now about your rig? A part you need to buy, a question you have, a task you keep forgetting? Just type it — we'll figure out what to do with it together.",
    tip: "There's no wrong answer. The goal is just to get it out of your head.",
  },
];

interface GTDOnboardingProps {
  onComplete: () => void;
  onSkip: () => void;
}

export default function GTDOnboarding({ onComplete, onSkip }: GTDOnboardingProps) {
  const [step, setStep] = useState(0);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div
      className="fixed inset-0 z-[510] flex items-end sm:items-center justify-center"
      style={{ background: "rgba(10,25,15,0.6)", backdropFilter: "blur(8px)" }}
    >
      <FadeIn delay={0} duration={250}>
        <div
          className="w-full sm:max-w-md mx-0 sm:mx-4 rounded-t-3xl sm:rounded-3xl overflow-hidden"
          style={{ background: "#fff", border: "1px solid #e0dbd0" }}
        >
          {/* Progress dots */}
          <div className="flex items-center justify-center gap-2 pt-5 pb-2">
            {STEPS.map((s, i) => (
              <div
                key={s.id}
                className="transition-all duration-300"
                style={{
                  width: i === step ? "20px" : "8px",
                  height: "8px",
                  borderRadius: "4px",
                  background: i < step ? "#22c55e" : i === step ? current.color : "#e0dbd0",
                }}
              />
            ))}
          </div>

          <div className="px-6 pb-6 pt-2 flex flex-col gap-5">
            {/* Icon */}
            <div className="flex flex-col items-center text-center gap-3">
              <div
                className="w-16 h-16 flex items-center justify-center rounded-2xl"
                style={{ background: `${current.color}12`, border: `1px solid ${current.color}25` }}
              >
                <i className={`${current.icon} text-3xl`} style={{ color: current.color }} />
              </div>
              <div>
                <h2 className="text-lg font-extrabold mb-2" style={{ color: "#1c2b1e" }}>{current.title}</h2>
                <p className="text-sm leading-relaxed" style={{ color: "#6b7c6e" }}>{current.body}</p>
              </div>
            </div>

            {/* Step 2: visual flow */}
            {current.id === "how" && current.steps && (
              <div className="flex items-center gap-2">
                {current.steps.map((s, i) => (
                  <>
                    <div key={s.label} className="flex-1 flex flex-col items-center gap-1.5 p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #f0ece4" }}>
                      <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}>
                        <i className={`${s.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
                      </div>
                      <p className="text-[11px] font-bold text-center" style={{ color: "#1c2b1e" }}>{s.label}</p>
                      <p className="text-[9px] text-center" style={{ color: "#9a9a8a" }}>{s.desc}</p>
                    </div>
                    {i < current.steps!.length - 1 && (
                      <i key={`arrow-${i}`} className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "#c0c8be" }} />
                    )}
                  </>
                ))}
              </div>
            )}

            {/* Tip */}
            <div className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: `${current.color}08`, border: `1px solid ${current.color}20` }}>
              <i className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5" style={{ color: current.color }} />
              <p className="text-[11px] leading-relaxed" style={{ color: "#6b7c6e" }}>{current.tip}</p>
            </div>

            {/* Keyboard shortcut hint on step 2 */}
            {current.id === "how" && (
              <div className="flex items-center justify-center gap-3">
                {[
                  { key: "C", label: "Capture" },
                  { key: "I", label: "Inbox" },
                  { key: "R", label: "Review" },
                  { key: "F", label: "Focus" },
                ].map((k) => (
                  <div key={k.key} className="flex flex-col items-center gap-1">
                    <kbd className="w-7 h-7 flex items-center justify-center rounded-lg text-xs font-black" style={{ background: "#f0ece4", color: "#1c2b1e", border: "1px solid #d8d3c8", boxShadow: "0 2px 0 #c8c3b8" }}>{k.key}</kbd>
                    <span className="text-[9px]" style={{ color: "#9a9a8a" }}>{k.label}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Nav */}
            <div className="flex gap-3">
              <button
                onClick={onSkip}
                className="px-4 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ border: "1px solid #e8e3da", color: "#9a9a8a" }}
              >
                Skip intro
              </button>
              <button
                onClick={() => {
                  if (isLast) onComplete();
                  else setStep((v) => v + 1);
                }}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap flex items-center justify-center gap-2"
                style={{ background: current.color }}
              >
                {isLast ? (
                  <><i className="ri-inbox-archive-line" />Start capturing</>
                ) : (
                  <>Next <i className="ri-arrow-right-line" /></>
                )}
              </button>
            </div>
          </div>
        </div>
      </FadeIn>
    </div>
  );
}
