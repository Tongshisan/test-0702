import { useState, useEffect } from "react";
import type { CommunityRigAverage } from "@/mocks/communityAutonomy";

interface CommunityComparisonProps {
  communityAvg: CommunityRigAverage | null;
  sizingResult: { batteryAh: number; solarW: number; dailyWh: number };
  voltage: number;
}

export default function CommunityComparison({
  communityAvg,
  sizingResult,
  voltage,
}: CommunityComparisonProps) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 800);
    return () => clearTimeout(t);
  }, []);

  if (!communityAvg) return null;

  const myDays = Math.max(0.5, ((sizingResult.batteryAh * voltage * 0.9) / Math.max(sizingResult.dailyWh, 1)));
  const diff = myDays - communityAvg.avgAutonomyDays;
  const isAbove = diff > 0.3;
  const isBelow = diff < -0.3;
  const diffText = isAbove ? `+${diff.toFixed(1)} days` : isBelow ? `${diff.toFixed(1)} days` : "Right on avg";
  const diffColor = isAbove ? "#22c55e" : isBelow ? "#f97316" : "var(--color-learn)";

  return (
    <div
      className={`rounded-2xl p-4 md:p-5 mb-5 transition-all duration-700 ${visible ? "metric-reveal" : "opacity-0"}`}
      style={{ background: "var(--color-card)", border: "1px solid var(--color-border)", boxShadow: "var(--shadow-sm)" }}
    >
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))" }}
        >
          <i className="ri-bar-chart-box-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>Community comparison</p>
          <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
            You&apos;re in the{" "}
            <strong style={{ color: "var(--color-learn)" }}>{communityAvg.percentileLabel}</strong>{" "}
            of {communityAvg.sampleSize} similar rigs in your region for autonomy.
          </p>
          <div className="flex items-center gap-2">
            <div className="flex-1 h-2 rounded-full overflow-hidden flex" style={{ background: "var(--color-surface-border)" }}>
              <div className="h-full rounded-l-full" style={{ width: "25%", background: "#ef444440" }} />
              <div className="h-full" style={{ width: "35%", background: "#f9731640" }} />
              <div className="h-full" style={{ width: "30%", background: "#22c55e40" }} />
              <div className="h-full rounded-r-full" style={{ width: "10%", background: "#22c55e60" }} />
            </div>
            <span className="text-[10px] font-bold flex-shrink-0" style={{ color: diffColor }}>{diffText}</span>
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Low</span>
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Typical</span>
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>High</span>
          </div>
        </div>
      </div>
    </div>
  );
}