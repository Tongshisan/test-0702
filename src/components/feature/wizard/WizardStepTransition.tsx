/**
 * WizardStepTransition
 *
 * Wrapper that shows a skeleton for a brief moment on every wizard step mount,
 * then cross-fades in the real content with a staggered top-left → bottom-right
 * cascade animation. Works for both instant local data and async data fetches.
 *
 * Usage:
 *   <WizardStepTransition skeleton={<MyStepSkeleton />}>
 *     <MyStepContent />
 *   </WizardStepTransition>
 *
 * How the timing works:
 *   0ms       → skeleton visible, content hidden
 *   120ms     → content starts fading in (just enough for the skeleton to register)
 *   120-700ms → cascade items reveal with staggered delays
 *   500ms+    → skeleton starts fading out (after first content blocks are visible)
 */

import { useState, useEffect, type ReactNode } from "react";

interface Props {
  /** The skeleton layout — should mirror the real content shape */
  skeleton: ReactNode;
  /** The real content to reveal */
  children: ReactNode;
  /**
   * How many ms to hold the skeleton before content starts appearing.
   * Default 100ms — just enough to be perceived without feeling slow.
   * Set higher (e.g. 200-300ms) for async data loads.
   */
  holdMs?: number;
  /** Optional extra className on the wrapper div */
  className?: string;
}

type Phase = "skeleton" | "revealing" | "revealed";

export default function WizardStepTransition({
  skeleton,
  children,
  holdMs = 100,
  className = "",
}: Props) {
  const [phase, setPhase] = useState<Phase>("skeleton");

  useEffect(() => {
    setPhase("skeleton"); // reset on each mount so every step gets the transition
    const t1 = setTimeout(() => setPhase("revealing"), holdMs);
    // After all cascade animations are done (max ~700ms), clean up the skeleton overlay
    const t2 = setTimeout(() => setPhase("revealed"), holdMs + 750);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []); // intentionally no deps — runs once on mount

  return (
    <div className={`relative ${className}`}>
      {/* Skeleton layer — sits on top until phase = revealed */}
      {phase !== "revealed" && (
        <div
          className={`absolute inset-0 z-10 transition-opacity duration-300 pointer-events-none ${
            phase === "revealing" ? "opacity-0" : "opacity-100"
          }`}
          aria-hidden="true"
        >
          {skeleton}
        </div>
      )}

      {/* Real content — fades in once phase moves past skeleton */}
      <div
        className={`relative z-20 transition-opacity duration-200 ${
          phase === "skeleton" ? "opacity-0" : "opacity-100"
        }`}
      >
        {children}
      </div>
    </div>
  );
}