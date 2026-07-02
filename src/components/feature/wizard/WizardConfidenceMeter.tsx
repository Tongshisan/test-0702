/**
 * WizardConfidenceMeter
 *
 * A transparent visual breakdown of how confident the wizard is in its sizing result.
 * Goes beyond a simple "High/Medium/Low" badge — shows each input factor,
 * whether it came from real data, user entry, or a fallback assumption,
 * and what percentage of confidence each factor contributes.
 *
 * This answers the user question: "Should I trust this number?"
 *
 * v2: Visual ring + expandable factor breakdown + "What would make this better"
 */

import { useState, useEffect } from "react";
import { type SeasonKey } from "@/lib/seasonDetect";

interface ConfidenceFactor {
  id: string;
  label: string;
  icon: string;
  maxPts: number;
  pts: number;
  source: "era5_satellite" | "community_measured" | "user_entered" | "rig_type_default" | "assumed" | "fallback";
  detail: string;
  improveTip?: string;
}

interface WizardConfidenceMeterProps {
  selectedRegion: { label: string; id: string } | null;
  selectedSeasons: SeasonKey[];
  selectedLoads: Set<string>;
  systemType: string;
  voltage: number;
  /** Whether the user explicitly set their season durations */
  hasSeasonDurations: boolean;
  /** Whether we have real ERA5 temp data */
  hasRealTempData: boolean;
  /** Whether we have real ERA5 PSH data */
  hasRealPshData: boolean;
  /** Whether user configured mount/tilt/shade */
  hasLocationProfile: boolean;
  /** Autonomy days — if still default 2 that's a gap */
  autonomyDays: number;
  className?: string;
}

const SOURCE_COLORS: Record<string, string> = {
  era5_satellite: "var(--color-success)",
  community_measured: "var(--color-success)",
  user_entered: "var(--color-learn)",
  rig_type_default: "var(--color-warning)",
  assumed: "var(--color-warning)",
  fallback: "var(--color-danger)",
};

const SOURCE_LABELS: Record<string, string> = {
  era5_satellite: "ERA5 satellite data",
  community_measured: "Community measured",
  user_entered: "You told us",
  rig_type_default: "Rig type default",
  assumed: "Assumed",
  fallback: "Global fallback",
};

const SOURCE_ICONS: Record<string, string> = {
  era5_satellite: "ri-earth-line",
  community_measured: "ri-group-line",
  user_entered: "ri-user-line",
  rig_type_default: "ri-settings-3-line",
  assumed: "ri-question-line",
  fallback: "ri-global-line",
};

function ConfidenceRing({ score, maxScore }: { score: number; maxScore: number }) {
  const [animated, setAnimated] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setAnimated(true), 300);
    return () => clearTimeout(t);
  }, []);

  const pct = Math.round((score / maxScore) * 100);
  const size = 80;
  const strokeWidth = 8;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (circumference * (animated ? pct : 0)) / 100;

  const color = pct >= 80 ? "var(--color-success)" : pct >= 60 ? "var(--color-warning)" : "var(--color-danger)";
  const label = pct >= 80 ? "High confidence" : pct >= 60 ? "Good confidence" : "Moderate";

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="rotate-[-90deg]">
          {/* Track */}
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="var(--color-surface-muted)" strokeWidth={strokeWidth} />
          {/* Progress */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{ transition: "stroke-dashoffset 1s ease-out, stroke 0.3s" }}
          />
        </svg>
        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-black leading-none" style={{ color }}>
            {pct}
          </span>
          <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>/ 100</span>
        </div>
      </div>
      <span className="text-[10px] font-bold" style={{ color }}>{label}</span>
    </div>
  );
}

export default function WizardConfidenceMeter({
  selectedRegion,
  selectedSeasons,
  selectedLoads,
  systemType,
  voltage,
  hasSeasonDurations,
  hasRealTempData,
  hasRealPshData,
  hasLocationProfile,
  autonomyDays,
  className = "",
}: WizardConfidenceMeterProps) {
  const [expanded, setExpanded] = useState(false);

  const factors: ConfidenceFactor[] = [
    {
      id: "region",
      label: "Location / sun hours",
      icon: "ri-map-pin-line",
      maxPts: 25,
      pts: selectedRegion && selectedRegion.id !== "other"
        ? (hasRealPshData ? 25 : 18)
        : selectedRegion?.id === "other" ? 12 : 0,
      source: hasRealPshData ? "era5_satellite" : selectedRegion ? "rig_type_default" : "fallback",
      detail: selectedRegion
        ? hasRealPshData
          ? `${selectedRegion.label} — ERA5 satellite PSH data`
          : `${selectedRegion.label} — regional average PSH`
        : "No region selected — using global 5h average",
      improveTip: !hasRealPshData ? "ERA5 data is fetched automatically when you select a specific region" : undefined,
    },
    {
      id: "seasons",
      label: "Seasonal calibration",
      icon: "ri-calendar-line",
      maxPts: 20,
      pts: selectedSeasons.length === 0 ? 0
        : selectedSeasons.length === 1 ? (hasSeasonDurations ? 18 : 13)
        : (hasSeasonDurations ? 20 : 14),
      source: hasSeasonDurations ? "user_entered" : selectedSeasons.length > 0 ? "rig_type_default" : "fallback",
      detail: selectedSeasons.length === 0
        ? "No seasons selected — wizard can't calibrate for seasonal variance"
        : hasSeasonDurations
          ? `${selectedSeasons.length} season${selectedSeasons.length > 1 ? "s" : ""} with trip durations — worst-case fully calibrated`
          : `${selectedSeasons.length} season${selectedSeasons.length > 1 ? "s" : ""} selected — durations defaulted`,
      improveTip: !hasSeasonDurations ? "Set your trip duration per season in the Season step to get accurate autonomy sizing" : undefined,
    },
    {
      id: "loads",
      label: "Load definition",
      icon: "ri-plug-2-line",
      maxPts: 25,
      pts: selectedLoads.size === 0 ? 0
        : selectedLoads.size < 3 ? 10
        : selectedLoads.size < 6 ? 17
        : 25,
      source: "user_entered",
      detail: selectedLoads.size === 0
        ? "No loads selected"
        : `${selectedLoads.size} loads selected — all use real-world duty cycles and seasonal hours`,
      improveTip: selectedLoads.size < 3 ? "Add more loads for a more accurate total Wh/day estimate" : undefined,
    },
    {
      id: "temp",
      label: "Temperature derating",
      icon: "ri-temp-hot-line",
      maxPts: 15,
      pts: hasRealTempData ? 15 : 5,
      source: hasRealTempData ? "era5_satellite" : "assumed",
      detail: hasRealTempData
        ? "ERA5 real ambient temperature — panel heat rise accurately modelled"
        : "Default 35°C ambient assumed — actual panel losses may differ",
      improveTip: !hasRealTempData ? "Select a specific region to get ERA5 climate data" : undefined,
    },
    {
      id: "mount",
      label: "Panel mount / shade",
      icon: "ri-home-2-line",
      maxPts: 10,
      pts: hasLocationProfile ? 10 : 3,
      source: hasLocationProfile ? "user_entered" : "rig_type_default",
      detail: hasLocationProfile
        ? "Actual mount type, tilt, and shade risk configured"
        : `Using ${systemType} default mount type — actual losses may differ by ±8%`,
      improveTip: !hasLocationProfile ? "Set mount type and shade risk in Rig Hub → Location Profile after saving" : undefined,
    },
    {
      id: "voltage",
      label: "System voltage",
      icon: "ri-battery-2-charge-line",
      maxPts: 5,
      pts: voltage ? 5 : 2,
      source: voltage ? "user_entered" : "rig_type_default",
      detail: voltage ? `${voltage}V system — battery Ah and cable sizing accurate` : "Voltage not set",
    },
  ];

  const totalScore = factors.reduce((sum, f) => sum + f.pts, 0);
  const maxScore = factors.reduce((sum, f) => sum + f.maxPts, 0);
  const pct = Math.round((totalScore / maxScore) * 100);

  const gapsToFill = factors.filter((f) => f.improveTip);
  const highConfidenceFactors = factors.filter((f) => f.pts >= f.maxPts * 0.8);

  return (
    <div
      className={`rounded-2xl overflow-hidden ${className}`}
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
      }}
    >
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-4 p-4 md:p-5 text-left cursor-pointer transition-all hover:opacity-80"
      >
        {/* Ring */}
        <ConfidenceRing score={totalScore} maxScore={maxScore} />

        {/* Summary */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
            Sizing confidence
          </p>
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            {highConfidenceFactors.length}/{factors.length} factors are from real data.
            {gapsToFill.length > 0 && (
              <> {gapsToFill.length} assumption{gapsToFill.length > 1 ? "s" : ""} could be improved.</>
            )}
          </p>
          {gapsToFill.length > 0 && !expanded && (
            <p className="text-[10px] mt-1 font-semibold" style={{ color: "var(--color-warning)" }}>
              Tap to see what&apos;s assumed and how to improve
            </p>
          )}
        </div>

        <div
          className="w-8 h-8 flex items-center justify-center rounded-full transition-transform duration-300 flex-shrink-0"
          style={{
            background: "var(--color-surface-alt)",
            transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
          }}
        >
          <i className="ri-arrow-down-s-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
        </div>
      </button>

      {/* Expanded factor list */}
      {expanded && (
        <div className="px-4 md:px-5 pb-5">
          <div className="space-y-2.5">
            {factors.map((factor) => {
              const factorPct = Math.round((factor.pts / factor.maxPts) * 100);
              const color = SOURCE_COLORS[factor.source];

              return (
                <div
                  key={factor.id}
                  className="rounded-xl p-3"
                  style={{
                    background: "var(--color-surface-alt)",
                    border: "1px solid var(--color-surface-border)",
                  }}
                >
                  {/* Factor row */}
                  <div className="flex items-start gap-3">
                    <div
                      className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                      style={{ background: `${color}12` }}
                    >
                      <i className={`${factor.icon} text-xs`} style={{ color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{factor.label}</span>
                        <span
                          className="inline-flex items-center gap-0.5 text-[8px] font-bold px-1.5 py-0.5 rounded-full"
                          style={{ background: `${color}12`, color }}
                        >
                          <i className={`${SOURCE_ICONS[factor.source]} text-[8px]`} />
                          {SOURCE_LABELS[factor.source]}
                        </span>
                      </div>

                      {/* Progress bar */}
                      <div className="w-full h-1.5 rounded-full overflow-hidden mb-1" style={{ background: "var(--color-border)" }}>
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{ width: `${factorPct}%`, background: color }}
                        />
                      </div>

                      <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                        {factor.detail}
                      </p>

                      {/* Improvement tip */}
                      {factor.improveTip && (
                        <div
                          className="flex items-start gap-1.5 mt-2 px-2 py-1.5 rounded-lg"
                          style={{
                            background: "#f9731608",
                            border: "1px solid #f9731620",
                          }}
                        >
                          <i className="ri-arrow-up-circle-line text-[9px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                          <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-warning)" }}>
                            <strong>To improve: </strong>{factor.improveTip}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Score */}
                    <div className="flex-shrink-0 text-right">
                      <span className="text-sm font-black" style={{ color }}>{factor.pts}</span>
                      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>/{factor.maxPts}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* What this means */}
          <div
            className="mt-3 rounded-xl p-3"
            style={{
              background: pct >= 80
                ? "color-mix(in srgb, #22c55e 5%, var(--color-surface))"
                : pct >= 60
                  ? "color-mix(in srgb, #f97316 5%, var(--color-surface))"
                  : "color-mix(in srgb, #ef4444 5%, var(--color-surface))",
              border: `1px solid ${pct >= 80 ? "#22c55e20" : pct >= 60 ? "#f9731620" : "#ef444420"}`,
            }}
          >
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {pct >= 80 && (
                <>Your sizing is based on high-quality real data. The numbers you see are close to what you&apos;ll experience in the field.</>
              )}
              {pct >= 60 && pct < 80 && (
                <>Your sizing is solid but some factors are estimated. The result is a good starting point — adding your actual mount type and shade data will tighten the numbers.</>
              )}
              {pct < 60 && (
                <>Your sizing uses several fallback assumptions. It&apos;s directionally correct but could be 20-30% off. Adding your region, seasons, and actual loads will significantly improve accuracy.</>
              )}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}