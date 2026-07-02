/**
 * useCelebrationBurst — Reusable confetti + haptic + sound celebration
 *
 * Extracted from FirstRigCelebration so any component can trigger
 * a milestone celebration without the modal chrome.
 */

import { useCallback, useRef } from "react";
import { fireConfetti } from "@/components/feature/CelebrationConfetti";
import { hapticManager } from "@/lib/hapticManager";
import { soundManager } from "@/lib/soundManager";

export function useCelebrationBurst() {
  const hasReducedMotion = useRef(
    typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  const trigger = useCallback(() => {
    hapticManager.trigger("milestone");
    soundManager.playSequence(["notification", "success"], 200);

    if (!hasReducedMotion.current) {
      const w = window.innerWidth;
      const h = window.innerHeight;
      fireConfetti(w / 2, h / 3);
      setTimeout(() => fireConfetti(w * 0.3, h / 2), 400);
      setTimeout(() => fireConfetti(w * 0.7, h / 2), 700);
    }
  }, []);

  return { trigger };
}