import { useEffect, useState } from "react";
import { useUserStage, type LifecycleStage } from "@/hooks/useUserStage";

interface AdaptiveProps {
  stage: LifecycleStage;
  children: React.ReactNode;
  showFor?: LifecycleStage[];
  hideFor?: LifecycleStage[];
  fallback?: React.ReactNode;
}

export default function AdaptiveUI({
  stage,
  children,
  showFor,
  hideFor,
  fallback = null,
}: AdaptiveProps) {
  const { stage: userStage, loading } = useUserStage();
  const [shouldShow, setShouldShow] = useState(true);

  useEffect(() => {
    if (loading) return;
    if (showFor && !showFor.includes(userStage)) {
      setShouldShow(false);
      return;
    }
    if (hideFor && hideFor.includes(userStage)) {
      setShouldShow(false);
      return;
    }
    setShouldShow(true);
  }, [userStage, loading, showFor, hideFor]);

  if (loading) return null;
  if (!shouldShow) return <>{fallback}</>;
  return <>{children}</>;
}

// Stage-aware feature gating hook
export function useStageGate(
  showFor?: LifecycleStage[],
  hideFor?: LifecycleStage[]
): boolean {
  const { stage, loading } = useUserStage();
  if (loading) return false;
  if (showFor && !showFor.includes(stage)) return false;
  if (hideFor && hideFor.includes(stage)) return false;
  return true;
}