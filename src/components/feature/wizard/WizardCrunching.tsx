/**
 * WizardCrunching — Loads → Results interstitial
 * Fun, anticipatory "crunching" animation with playful copy.
 * Gives the sizing engine a moment to feel magical.
 */

import { useState, useEffect } from "react";
import { useWizardPersonalTouch } from "@/hooks/useWizardPersonalTouch";

const MESSAGES = [
  "Consulting 312 van rigs...",
  "Crunching sun hours...",
  "Running the maths on microwave dinners...",
  "Checking what the community runs...",
  "Calculating battery drain at 2am...",
  "Factoring in winter gloom...",
  "Asking the solar gods...",
  "Sizing your inverter muscle...",
  "Almost there...",
];

interface WizardCrunchingProps {
  regionLabel?: string;
  rigLabel?: string;
  sizingResult?: {
    batteryAh: number;
    solarW: number;
    dailyWh: number;
    sunHours: number;
  };
  selectedSeasons?: string[];
  selectedLoads?: string[];
}

export default function WizardCrunching({ regionLabel, rigLabel, sizingResult, selectedSeasons, selectedLoads }: WizardCrunchingProps) {
  const [progress, setProgress] = useState(0);
  const [messageIndex, setMessageIndex] = useState(0);
  const [fadeOut, setFadeOut] = useState(false);

  const { sentence, loading: sentenceLoading, fetch: fetchSentence } = useWizardPersonalTouch();

  // Fetch the AI personal touch as soon as sizing data is available
  useEffect(() => {
    if (sizingResult && regionLabel && rigLabel) {
      fetchSentence({
        batteryAh: sizingResult.batteryAh,
        solarW: sizingResult.solarW,
        dailyWh: sizingResult.dailyWh,
        sunHours: sizingResult.sunHours,
        regionLabel,
        rigLabel,
        seasonLabel: selectedSeasons?.join(", ") ?? "year-round",
        selectedLoads: selectedLoads ?? [],
      });
    }
  }, [sizingResult, regionLabel, rigLabel, selectedSeasons, selectedLoads, fetchSentence]);

  useEffect(() => {
    // Progress fills over ~1.8s
    const pInterval = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) { clearInterval(pInterval); return 100; }
        return p + 2;
      });
    }, 36);

    // Cycle messages every 400ms
    const mInterval = setInterval(() => {
      setMessageIndex((i) => (i + 1) % MESSAGES.length);
    }, 400);

    // Start fade out near end
    const fadeTimer = setTimeout(() => setFadeOut(true), 1600);

    return () => {
      clearInterval(pInterval);
      clearInterval(mInterval);
      clearTimeout(fadeTimer);
    };
  }, []);

  const msg = regionLabel && rigLabel
    ? MESSAGES[messageIndex].replace("van rigs", `${rigLabel} rigs in ${regionLabel}`)
    : MESSAGES[messageIndex];

  return (
    <div
      className={`fixed inset-0 z-[60] flex items-center justify-center transition-opacity duration-500 ${fadeOut ? "opacity-0 pointer-events-none" : "opacity-100"}`}
      style={{ background: "var(--color-surface)" }}
    >
      <div className="text-center px-6 max-w-sm">
        {/* Animated sun icon */}
        <div className="relative w-20 h-20 mx-auto mb-6">
          <div
            className="absolute inset-0 rounded-full"
            style={{
              background: "color-mix(in srgb, var(--color-build) 12%, var(--color-surface))",
              border: "2px solid color-mix(in srgb, var(--color-build) 25%, var(--color-surface-border))",
              animation: "pulse 1.5s ease-in-out infinite",
            }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <i className="ri-sun-line text-3xl" style={{ color: "var(--color-build)" }} />
          </div>
        </div>

        {/* Playful message */}
        <p
          className="text-sm font-bold mb-4 min-h-[1.5rem] transition-all duration-300"
          style={{ color: "var(--color-ink)" }}
        >
          {msg}
        </p>

        {/* AI Personal Touch — revealed when ready */}
        {sentence && (
          <div
            className="rounded-xl p-3 mb-4 transition-all duration-500"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-surface))",
              animation: "metricSlideUp 0.5s cubic-bezier(0.22, 1, 0.36, 1) both",
            }}
          >
            <p className="text-[11px] font-bold italic leading-relaxed" style={{ color: "var(--color-learn)" }}>
              &ldquo;{sentence}&rdquo;
            </p>
            <div className="flex items-center justify-center gap-1 mt-1.5">
              <i className="ri-sparkling-line text-[9px]" style={{ color: "var(--color-learn)" }} />
              <span className="text-[9px] font-bold" style={{ color: "var(--color-learn)" }}>
                Personalised for you
              </span>
            </div>
          </div>
        )}

        {/* Progress bar */}
        <div className="w-full h-2 rounded-full overflow-hidden mb-3" style={{ background: "var(--color-surface-border)" }}>
          <div
            className="h-full rounded-full transition-all duration-100"
            style={{
              width: `${progress}%`,
              background: "linear-gradient(90deg, var(--color-build), var(--color-learn))",
            }}
          />
        </div>

        <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
          Sizing your rig
        </p>
      </div>
    </div>
  );
}