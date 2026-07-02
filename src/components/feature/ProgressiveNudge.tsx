/**
 * ProgressiveNudge — Single nudge at a time, never blocking
 *
 * Shows one actionable prompt explaining the value of missing data.
 * Dismissable without penalty. Next nudge appears on next visit.
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import type { RigHealthScore } from "@/hooks/useRigHealthScore";
import { safeParseJson } from "@/lib/safeStorage";

interface Nudge {
  id: string;
  title: string;
  description: string;
  actionLabel: string;
  actionPath: string;
  icon: string;
  color: string;
  pointsGain: number;
}

function generateNudges(score: RigHealthScore): Nudge[] {
  const nudges: Nudge[] = [];
  const incomplete = score.items.filter((i) => !i.isComplete);

  for (const item of incomplete) {
    switch (item.id) {
      case "battery":
        nudges.push({
          id: "add-battery",
          title: "Add your battery specs",
          description: `Score jumps from ${score.total}% to ${Math.min(100, score.total + item.maxPoints)}%. Unlock autonomy calculations and health monitoring.`,
          actionLabel: "Add battery",
          actionPath: "/rigs?tab=equipment",
          icon: "ri-battery-line",
          color: "#22c55e",
          pointsGain: item.maxPoints,
        });
        break;
      case "solar":
        nudges.push({
          id: "add-solar",
          title: "Log your solar panels",
          description: `Score jumps from ${score.total}% to ${Math.min(100, score.total + item.maxPoints)}%. Get generation estimates and trip viability.`,
          actionLabel: "Add solar",
          actionPath: "/rigs?tab=equipment",
          icon: "ri-sun-line",
          color: "#e8a020",
          pointsGain: item.maxPoints,
        });
        break;
      case "loads":
        nudges.push({
          id: "add-loads",
          title: "Enter your daily loads",
          description: `Score jumps from ${score.total}% to ${Math.min(100, score.total + item.maxPoints)}%. See energy balance and daily forecasts.`,
          actionLabel: "Add loads",
          actionPath: "/rigs",
          icon: "ri-plug-2-line",
          color: "#f97316",
          pointsGain: item.maxPoints,
        });
        break;
      case "mppt":
        nudges.push({
          id: "add-mppt",
          title: "Add your charge controller",
          description: `Score jumps from ${score.total}% to ${Math.min(100, score.total + item.maxPoints)}%. Unlock efficiency analysis.`,
          actionLabel: "Add MPPT",
          actionPath: "/rigs?tab=equipment",
          icon: "ri-charging-pile-line",
          color: "#1a5c3a",
          pointsGain: item.maxPoints,
        });
        break;
      case "location":
        nudges.push({
          id: "add-location",
          title: "Set your location",
          description: `Score jumps from ${score.total}% to ${Math.min(100, score.total + item.maxPoints)}%. Get solar forecasts and regional pricing.`,
          actionLabel: "Set location",
          actionPath: "/rigs",
          icon: "ri-map-pin-line",
          color: "#38bdf8",
          pointsGain: item.maxPoints,
        });
        break;
    }
  }

  return nudges;
}

const DISMISSED_NUDGES_KEY = "offgrid_dismissed_nudges";

function getDismissedNudges(): string[] {
  try {
    return safeParseJson(localStorage.getItem(DISMISSED_NUDGES_KEY), [] as unknown[]);
  } catch { return []; }
}

function dismissNudge(nudgeId: string): void {
  try {
    const dismissed = getDismissedNudges();
    if (!dismissed.includes(nudgeId)) {
      dismissed.push(nudgeId);
      localStorage.setItem(DISMISSED_NUDGES_KEY, JSON.stringify(dismissed.slice(-20)));
    }
  } catch { /* ignore */ }
}

interface Props {
  score: RigHealthScore;
}

export default function ProgressiveNudge({ score }: Props) {
  const navigate = useNavigate();
  const [currentNudge, setCurrentNudge] = useState<Nudge | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const nudges = generateNudges(score);
    const dismissedIds = getDismissedNudges();
    const available = nudges.filter((n) => !dismissedIds.includes(n.id));
    setCurrentNudge(available[0] ?? null);
    setDismissed(false);
  }, [score]);

  if (!currentNudge || dismissed) return null;

  return (
    <div
      className="rounded-xl border overflow-hidden mb-4"
      style={{ background: `${currentNudge.color}06`, borderColor: `${currentNudge.color}25` }}
    >
      <div className="p-3 flex items-start gap-3">
        <div
          className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `${currentNudge.color}12` }}
        >
          <i className={`${currentNudge.icon} text-sm`} style={{ color: currentNudge.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold mb-0.5" style={{ color: "#1c2b1e" }}>{currentNudge.title}</p>
          <p className="text-[11px] leading-snug" style={{ color: "#6b7c6e" }}>{currentNudge.description}</p>
          <div className="flex items-center gap-2 mt-2">
            <button
              onClick={() => navigate(currentNudge.actionPath)}
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: currentNudge.color }}
            >
              {currentNudge.actionLabel}
            </button>
            <button
              onClick={() => { dismissNudge(currentNudge.id); setDismissed(true); }}
              className="text-[11px] font-semibold cursor-pointer"
              style={{ color: "#a0b0a4" }}
            >
              Maybe later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}