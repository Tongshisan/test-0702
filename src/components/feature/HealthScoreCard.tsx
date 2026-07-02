/**
 * HealthScoreCard — Circular progress ring with expandable breakdown
 *
 * Shows health score with color coding and "what's missing" list.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { RigHealthScore } from "@/hooks/useRigHealthScore";

interface Props {
  score: RigHealthScore;
  compact?: boolean;
}

function ProgressRing({ percentage, color, size = 64, strokeWidth = 5 }: { percentage: number; color: string; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="color-mix(in srgb, #000 6%, transparent)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{ transition: "stroke-dashoffset 0.5s ease" }}
      />
    </svg>
  );
}

export default function HealthScoreCard({ score, compact = false }: Props) {
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(false);

  if (compact) {
    return (
      <div className="flex items-center gap-3">
        <div className="relative">
          <ProgressRing percentage={score.total} color={score.color} size={48} strokeWidth={4} />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-xs font-black" style={{ color: score.color }}>{score.total}</span>
          </div>
        </div>
        <div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{score.label}</p>
          <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{score.grade} grade</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
      <div className="p-4">
        <div className="flex items-center gap-4">
          <div className="relative flex-shrink-0">
            <ProgressRing percentage={score.total} color={score.color} size={72} strokeWidth={6} />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-lg font-black" style={{ color: score.color }}>{score.total}%</span>
            </div>
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-0.5">
              <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Health Score</p>
              <span
                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                style={{ background: `${score.color}12`, color: score.color, border: `1px solid ${score.color}30` }}
              >
                {score.grade}
              </span>
            </div>
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{score.label}</p>
            {score.nextBestAction && (
              <button
                onClick={() => navigate(score.nextBestAction!.action)}
                className="mt-1.5 text-[10px] font-bold cursor-pointer"
                style={{ color: "var(--color-learn)" }}
              >
                <i className="ri-arrow-up-line text-[9px] mr-0.5" />
                {score.nextBestAction.label} — +{score.nextBestAction.pointsGain}%
              </button>
            )}
          </div>
          <button
            onClick={() => setExpanded(!expanded)}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ color: "#a0b0a4" }}
          >
            <i className={`ri-${expanded ? "arrow-up-s" : "arrow-down-s"}-line`} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="border-t px-4 py-3" style={{ borderColor: "#f0ece4" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "#a0a89e" }}>Breakdown</p>
          <div className="flex flex-col gap-1.5">
            {score.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <i
                    className={`${item.isComplete ? "ri-check-line" : "ri-close-line"} text-xs`}
                    style={{ color: item.isComplete ? "var(--color-success)" : "var(--color-ink-faint)" }}
                  />
                  <span className="text-xs" style={{ color: item.isComplete ? "#1c2b1e" : "#a0b0a4" }}>{item.label}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px]" style={{ color: "#a0b0a4" }}>{item.unlocks}</span>
                  <span className="text-xs font-bold" style={{ color: item.isComplete ? "var(--color-success)" : "var(--color-ink-faint)" }}>
                    {item.points}/{item.maxPoints}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}