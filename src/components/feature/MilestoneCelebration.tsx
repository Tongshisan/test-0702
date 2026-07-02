/**
 * MilestoneCelebration — Wires CelebrationBurst into the build journey
 *
 * Triggers confetti + toast when a build milestone is completed.
 * Integrates with BuildJourneyTimeline and can be used standalone.
 */

import { useState, useCallback, useEffect } from "react";
import CelebrationBurst from "@/components/base/CelebrationBurst";
import { useToast } from "@/contexts/ToastContext";

interface MilestoneCelebrationProps {
  milestoneName: string;
  celebration: string;
  trigger: boolean;
  onComplete?: () => void;
}

export default function MilestoneCelebration({
  milestoneName,
  celebration,
  trigger,
  onComplete,
}: MilestoneCelebrationProps) {
  const { showToast } = useToast();
  const [hasFired, setHasFired] = useState(false);

  useEffect(() => {
    if (trigger && !hasFired) {
      setHasFired(true);
      showToast(
        `🏆 ${milestoneName}: ${celebration}`,
        "success",
        5000
      );
    }
  }, [trigger, hasFired, milestoneName, celebration, showToast]);

  const handleComplete = useCallback(() => {
    onComplete?.();
  }, [onComplete]);

  return (
    <CelebrationBurst
      trigger={trigger && !hasFired}
      onComplete={handleComplete}
      particleCount={40}
    />
  );
}

// ── Hook for milestone tracking ────────────────────────────────────────────
export function useMilestoneTracker() {
  const [completedMilestones, setCompletedMilestones] = useState<Set<string>>(new Set());
  const [lastCompleted, setLastCompleted] = useState<string | null>(null);

  const markComplete = useCallback((id: string, name: string, celebration: string) => {
    setCompletedMilestones((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setLastCompleted(id);
  }, []);

  const isComplete = useCallback((id: string) => completedMilestones.has(id), [completedMilestones]);

  const reset = useCallback(() => {
    setCompletedMilestones(new Set());
    setLastCompleted(null);
  }, []);

  return { completedMilestones, lastCompleted, markComplete, isComplete, reset };
}