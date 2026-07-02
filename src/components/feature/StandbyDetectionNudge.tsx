/**
 * StandbyDetectionNudge — Live monitoring standby detection nudge
 *
 * When live monitoring is connected and the detector sees standby-like patterns,
 * this surfaces a non-intrusive suggestion to activate standby mode.
 * Read-only — the user decides whether to act on it.
 */

import { useState } from "react";
import { useStandbyDetector } from "@/hooks/useStandbyDetector";

interface Props {
  systemId: string | null | undefined;
  /** Whether standby mode is currently active — hide nudge if already on */
  standbyActive: boolean;
  /** Called when user taps "Activate standby" */
  onActivateStandby: () => void;
}

export default function StandbyDetectionNudge({
  systemId,
  standbyActive,
  onActivateStandby,
}: Props) {
  const { detection, hasMonitoring } = useStandbyDetector(systemId);
  const [dismissed, setDismissed] = useState(false);

  // Hide if: no monitoring, standby already on, not detected, or user dismissed
  if (!hasMonitoring || standbyActive || !detection?.isStandbyDetected || dismissed) {
    return null;
  }

  // Only show medium or high confidence nudges — low confidence is too noisy
  if (detection.confidence === "low") return null;

  const confidenceColor =
    detection.confidence === "high" ? "var(--color-success)" : "var(--color-warning)";
  const confidenceBg =
    detection.confidence === "high"
      ? "color-mix(in srgb, var(--color-success) 6%, var(--color-card))"
      : "color-mix(in srgb, var(--color-warning) 6%, var(--color-card))";
  const confidenceBorder =
    detection.confidence === "high"
      ? "color-mix(in srgb, var(--color-success) 20%, var(--color-border))"
      : "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))";

  return (
    <div
      className="rounded-xl p-4 flex items-start gap-3"
      style={{
        background: confidenceBg,
        border: `1px solid ${confidenceBorder}`,
      }}
    >
      {/* Icon */}
      <div
        className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
        style={{ background: `color-mix(in srgb, ${confidenceColor} 12%, var(--color-card))` }}
      >
        <i className="ri-moon-line text-sm" style={{ color: confidenceColor }} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Standby pattern detected
          </p>
          <span
            className="text-[9px] font-bold px-1.5 py-0.5 rounded-full capitalize"
            style={{
              background: `color-mix(in srgb, ${confidenceColor} 12%, var(--color-card))`,
              color: confidenceColor,
            }}
          >
            {detection.confidence} confidence
          </span>
        </div>
        <p className="text-xs leading-relaxed mb-3" style={{ color: "var(--color-ink-muted)" }}>
          {detection.suggestion}
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={onActivateStandby}
            className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
            style={{
              background: confidenceColor,
              color: "#fff",
            }}
          >
            <i className="ri-moon-line mr-1.5" />
            Activate standby mode
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
            style={{ color: "var(--color-ink-faint)" }}
          >
            Dismiss
          </button>
        </div>
        <p className="text-[9px] mt-2" style={{ color: "var(--color-ink-faint)" }}>
          Based on {detection.readingCount} readings over {detection.hoursAnalysed}h ·
          Avg AC {detection.avgAcW}W · Total {detection.avgTotalW}W
        </p>
      </div>
    </div>
  );
}