import { useState, useEffect } from "react";
import type { SeasonKey } from "@/lib/seasonDetect";
import { cm } from "../wizardUtils";

interface ConfidenceBadgeProps {
  selectedRegion: { label: string; id: string } | null;
  selectedSeasons: SeasonKey[];
  selectedLoads: Set<string>;
}

export default function ConfidenceBadge({
  selectedRegion,
  selectedSeasons,
  selectedLoads,
}: ConfidenceBadgeProps) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setVisible(true), 1000);
    return () => clearTimeout(t);
  }, []);

  let confidence = 0;
  if (selectedRegion && selectedRegion.id !== "other") confidence += 30;
  else if (selectedRegion) confidence += 20;
  if (selectedSeasons.length >= 1) confidence += 20;
  if (selectedSeasons.length >= 2) confidence += 10;
  if (selectedLoads.size >= 3) confidence += 20;
  if (selectedLoads.size >= 6) confidence += 10;
  confidence = Math.min(100, confidence);

  const confidenceLabel = confidence >= 85 ? "High" : confidence >= 60 ? "Good" : "Moderate";
  const confidenceColor = confidence >= 85 ? "#22c55e" : confidence >= 60 ? "#f97316" : "#ef4444";

  const breakdown = [
    { label: "Region data", points: selectedRegion?.id === "other" ? 20 : 30, active: !!selectedRegion },
    { label: "Seasons", points: selectedSeasons.length >= 2 ? 30 : selectedSeasons.length >= 1 ? 20 : 0, active: selectedSeasons.length >= 1 },
    { label: "Loads", points: selectedLoads.size >= 6 ? 30 : selectedLoads.size >= 3 ? 20 : 0, active: selectedLoads.size >= 3 },
  ];

  return (
    <div className={`flex items-center justify-center mb-5 transition-all duration-700 ${visible ? "metric-reveal" : "opacity-0"}`}>
      <div
        className="flex items-center gap-3 px-4 py-2.5 rounded-full"
        style={{
          background: cm(confidenceColor, 8),
          border: `1px solid ${cm(confidenceColor, 20)}`,
        }}
      >
        <i className="ri-shield-check-line text-xs" style={{ color: confidenceColor }} />
        <span className="text-xs font-bold" style={{ color: confidenceColor }}>
          {confidenceLabel} confidence sizing
        </span>
        <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
          {selectedRegion?.id === "other"
            ? "Global sun averages — select a region for higher confidence"
            : `Based on ${selectedRegion?.label} sun data + ${selectedSeasons.length} season${selectedSeasons.length !== 1 ? "s" : ""} + ${selectedLoads.size} loads`}
        </span>
        <span
          className="text-[9px] px-1.5 py-0.5 rounded-full"
          style={{ background: cm(confidenceColor, 12), color: confidenceColor, cursor: "help" }}
          title={breakdown.filter((b) => b.active).map((b) => `${b.label}: ${b.points}pts`).join(" · ")}
        >
          {confidence}%
        </span>
      </div>
    </div>
  );
}