/**
 * HealthScoreCelebration — Milestone celebrations for rig profile completion
 *
 * Sprint 9: Gamification layer. Celebrates 50%, 75%, 90%, 100% milestones.
 * Shows social proof and unlockable features.
 */

import { useState, useEffect } from "react";
import { safeParseJson } from "@/lib/safeStorage";

interface Milestone {
  threshold: number;
  label: string;
  message: string;
  icon: string;
  color: string;
  unlocks?: string;
}

const MILESTONES: Milestone[] = [
  { threshold: 50, label: "Halfway There", message: "Your rig profile is 50% complete!", icon: "ri-flag-line", color: "#eab308", unlocks: "Energy balance preview" },
  { threshold: 75, label: "Looking Good", message: "75% — your rig is really taking shape!", icon: "ri-star-line", color: "#22c55e", unlocks: "Trip planner access" },
  { threshold: 90, label: "Almost Perfect", message: "90% — just a few details left!", icon: "ri-vip-crown-line", color: "#059669", unlocks: "Advanced Watt features" },
  { threshold: 100, label: "Fully Loaded", message: "100% — your rig profile is complete!", icon: "ri-trophy-line", color: "#1a5c3a", unlocks: "Shareable build badge" },
];

const CELEBRATED_KEY = "offgrid_celebrated_milestones";

function getCelebrated(): number[] {
  try { return safeParseJson(localStorage.getItem(CELEBRATED_KEY), [] as unknown[]); } catch { return []; }
}

function markCelebrated(threshold: number): void {
  try {
    const celebrated = getCelebrated();
    if (!celebrated.includes(threshold)) {
      celebrated.push(threshold);
      localStorage.setItem(CELEBRATED_KEY, JSON.stringify(celebrated));
    }
  } catch { /* ignore */ }
}

interface Props {
  healthScore: number;
}

export default function HealthScoreCelebration({ healthScore }: Props) {
  const [activeMilestone, setActiveMilestone] = useState<Milestone | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const celebrated = getCelebrated();
    const milestone = MILESTONES.find((m) => healthScore >= m.threshold && !celebrated.includes(m.threshold));
    if (milestone) {
      setActiveMilestone(milestone);
      setVisible(true);
      markCelebrated(milestone.threshold);
      const timer = setTimeout(() => setVisible(false), 6000);
      return () => clearTimeout(timer);
    }
  }, [healthScore]);

  if (!visible || !activeMilestone) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[200] max-w-sm">
      <div
        className="rounded-xl border shadow-lg overflow-hidden"
        style={{ background: "#ffffff", borderColor: `${activeMilestone.color}30`, animation: "slideInRight 0.3s ease" }}
      >
        <div className="p-4 flex items-start gap-3">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: `${activeMilestone.color}12` }}
          >
            <i className={`${activeMilestone.icon} text-lg`} style={{ color: activeMilestone.color }} />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold mb-0.5" style={{ color: "#1c2b1e" }}>{activeMilestone.label}</p>
            <p className="text-xs" style={{ color: "#6b7c6e" }}>{activeMilestone.message}</p>
            {activeMilestone.unlocks && (
              <p className="text-[10px] font-bold mt-1" style={{ color: activeMilestone.color }}>
                <i className="ri-lock-unlock-line text-[9px] mr-0.5" />
                Unlocked: {activeMilestone.unlocks}
              </p>
            )}
          </div>
          <button onClick={() => setVisible(false)} className="w-6 h-6 flex items-center justify-center rounded cursor-pointer flex-shrink-0" style={{ color: "#a0b0a4" }}>
            <i className="ri-close-line text-xs" />
          </button>
        </div>
        <div className="h-1" style={{ background: activeMilestone.color, width: "100%" }}>
          <div className="h-full" style={{ background: "rgba(255,255,255,0.3)", animation: "shrink 6s linear forwards" }} />
        </div>
      </div>
    </div>
  );
}