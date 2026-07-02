/**
 * BirthMomentStep — "Your rig is born" handoff
 *
 * Celebratory completion moment with ~40% completeness score.
 * Lands the user in their Rig Hub with gentle nudges to finish details later.
 */

import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { SYSTEM_TYPE_META } from "@/lib/systemData";
import { useCountUp } from "@/hooks/useCountUp";
import CelebrationBurst from "@/components/base/CelebrationBurst";

interface BirthMomentStepProps {
  sizingResult: {
    batteryAh: number;
    solarW: number;
    dailyWh: number;
    sunHours: number;
  };
  selectedRegion: { label: string; id: string } | null;
  selectedSeasons: string[];
  selectedLoads: Set<string>;
  rigName: string;
  systemType: string;
  voltage: number;
  onSaveExit: () => void;
}

const COMPLETENESS_ITEMS = [
  { label: "Loads selected", done: true, weight: 20 },
  { label: "Location set", done: true, weight: 15 },
  { label: "Seasons chosen", done: true, weight: 15 },
  { label: "Rig type picked", done: true, weight: 15 },
  { label: "System sized", done: true, weight: 15 },
  { label: "Components added", done: false, weight: 10 },
  { label: "Cable sizes verified", done: false, weight: 5 },
  { label: "Trip planned", done: false, weight: 5 },
];

export default function BirthMomentStep({
  sizingResult,
  selectedRegion,
  selectedSeasons,
  selectedLoads,
  rigName,
  systemType,
  voltage,
  onSaveExit,
}: BirthMomentStepProps) {
  const navigate = useNavigate();
  const [celebrate, setCelebrate] = useState(true);
  const [showContent, setShowContent] = useState(false);

  const meta = SYSTEM_TYPE_META[systemType];
  const buildLabel = meta?.label.split(" / ")[0] ?? "Rig";
  const days = Math.max(
    1,
    Math.floor((sizingResult.batteryAh * voltage * 0.9) / Math.max(sizingResult.dailyWh, 1)),
  );

  const completeness = useMemo(() => {
    const total = COMPLETENESS_ITEMS.reduce((s, i) => s + i.weight, 0);
    const earned = COMPLETENESS_ITEMS.filter((i) => i.done).reduce((s, i) => s + i.weight, 0);
    return Math.round((earned / total) * 100);
  }, []);

  const batteryCount = useCountUp(sizingResult.batteryAh, 1200, 300);
  const solarCount = useCountUp(sizingResult.solarW, 1200, 450);

  useEffect(() => {
    const t = setTimeout(() => setShowContent(true), 300);
    return () => clearTimeout(t);
  }, []);

  const seasonLabel =
    selectedSeasons.length > 0
      ? selectedSeasons.length === 1
        ? selectedSeasons[0].charAt(0).toUpperCase() + selectedSeasons[0].slice(1)
        : `${selectedSeasons.length} seasons`
      : "Year-round";

  return (
    <div className="wizard-step-enter">
      <CelebrationBurst
        trigger={celebrate}
        onComplete={() => setCelebrate(false)}
        particleCount={20}
      />

      {/* Hero */}
      <div
        className={`relative rounded-2xl overflow-hidden mb-6 transition-all duration-700 ${showContent ? "result-reveal" : "opacity-0"}`}
      >
        <div className="relative w-full" style={{ aspectRatio: "16 / 8", maxHeight: "240px" }}>
          <div
            className="absolute inset-0 flex items-center justify-center"
            style={{
              background: "linear-gradient(135deg, color-mix(in srgb, var(--color-learn) 20%, var(--color-surface)) 0%, color-mix(in srgb, var(--color-build) 15%, var(--color-surface)) 100%)",
            }}
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6">
            <div
              className="w-16 h-16 flex items-center justify-center rounded-full mb-4 seal-slam"
              style={{
                background: "var(--color-success)",
                boxShadow: "0 0 0 8px rgba(34,197,94,0.15)",
              }}
            >
              <i className="ri-check-double-line text-3xl text-white" />
            </div>
            <h2
              className="text-2xl md:text-3xl font-black text-white leading-tight mb-2"
              style={{ textShadow: "0 2px 12px color-mix(in srgb, #000 20%, transparent)" }}
            >
              {rigName} is born!
            </h2>
            <p className="text-sm text-white/80">
              Your {buildLabel.toLowerCase()} power system — sized for {selectedRegion?.label ?? "your region"} in{" "}
              {seasonLabel.toLowerCase()}
            </p>
          </div>
        </div>
      </div>

      {/* Completeness ring */}
      <div
        className={`rounded-2xl p-5 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-1" : "opacity-0"}`}
        style={{
          background: "var(--color-card)",
          border: "1px solid var(--color-border)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <div className="flex items-center gap-4">
          <div className="relative w-20 h-20 flex-shrink-0">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="var(--color-surface-border)"
                strokeWidth="3"
              />
              <path
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                fill="none"
                stroke="var(--color-learn)"
                strokeWidth="3"
                strokeDasharray={`${completeness}, 100`}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-lg font-black" style={{ color: "var(--color-learn)" }}>
                {completeness}%
              </span>
            </div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
              Rig profile started
            </p>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              You&apos;ve got the foundation — loads, location, and sizing. Add components, cables, and trips
              to unlock the full toolkit.
            </p>
          </div>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-3 md:gap-4 mb-5">
        <div
          className={`rounded-2xl p-4 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-1" : "opacity-0"}`}
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-border)",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(34,197,94,0.1)" }}>
              <i className="ri-battery-line text-sm" style={{ color: "var(--color-success)" }} />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              Battery
            </span>
          </div>
          <p className="text-2xl md:text-3xl font-black" style={{ color: "var(--color-ink)" }}>
            {batteryCount}
            <span className="text-base md:text-lg font-bold ml-0.5" style={{ color: "var(--color-success)" }}>
              Ah
            </span>
          </p>
          <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
            {days} day{days !== 1 ? "s" : ""} without sun
          </p>
        </div>
        <div
          className={`rounded-2xl p-4 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-1" : "opacity-0"}`}
          style={{
            background: "var(--color-card)",
            border: "1px solid var(--color-border)",
            boxShadow: "var(--shadow-sm)",
          }}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "rgba(249,115,22,0.1)" }}>
              <i className="ri-sun-line text-sm" style={{ color: "var(--color-warning)" }} />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>
              Solar
            </span>
          </div>
          <p className="text-2xl md:text-3xl font-black" style={{ color: "var(--color-ink)" }}>
            {solarCount}
            <span className="text-base md:text-lg font-bold ml-0.5" style={{ color: "var(--color-warning)" }}>
              W
            </span>
          </p>
          <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
            Sized for {sizingResult.sunHours}h sun / day
          </p>
        </div>
      </div>

      {/* Daily energy */}
      <div
        className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-2" : "opacity-0"}`}
        style={{
          background: "var(--color-card)",
          border: "1px solid var(--color-border)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <i className="ri-flashlight-line text-sm" style={{ color: "var(--color-build)" }} />
            <span className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>
              Daily energy
            </span>
          </div>
          <span className="text-lg font-black" style={{ color: "var(--color-build)" }}>
            {sizingResult.dailyWh >= 1000
              ? `${(sizingResult.dailyWh / 1000).toFixed(1)} kWh`
              : `${sizingResult.dailyWh} Wh`}
          </span>
        </div>
        <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
          From {selectedLoads.size} selected loads in {buildLabel.toLowerCase()}
        </p>
      </div>

      {/* What's complete vs what to finish */}
      <div
        className={`rounded-2xl overflow-hidden mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-2" : "opacity-0"}`}
        style={{
          background: "var(--color-card)",
          border: "1px solid var(--color-border)",
          boxShadow: "var(--shadow-sm)",
        }}
      >
        <div className="p-4">
          <p className="text-sm font-bold mb-3" style={{ color: "var(--color-ink)" }}>
            Rig profile checklist
          </p>
          <div className="space-y-2">
            {COMPLETENESS_ITEMS.map((item) => (
              <div key={item.label} className="flex items-center gap-2.5">
                <div
                  className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                  style={{
                    background: item.done ? "var(--color-success)" : "var(--color-surface-border)",
                  }}
                >
                  <i
                    className={`${item.done ? "ri-check-line" : "ri-circle-line"} text-white text-[10px]`}
                  />
                </div>
                <span
                  className="text-xs"
                  style={{
                    color: item.done ? "var(--color-ink)" : "var(--color-ink-muted)",
                    textDecoration: item.done ? "none" : "none",
                  }}
                >
                  {item.label}
                </span>
                {item.done && (
                  <span
                    className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: "#22c55e15", color: "var(--color-success)" }}
                  >
                    Done
                  </span>
                )}
                {!item.done && (
                  <span
                    className="ml-auto text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: "var(--color-surface)", color: "var(--color-ink-faint)" }}
                  >
                    Later
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Nudges */}
      <div
        className={`rounded-2xl p-4 mb-5 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-3" : "opacity-0"}`}
        style={{
          background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))",
          border: "1px solid color-mix(in srgb, var(--color-learn) 15%, var(--color-surface))",
        }}
      >
        <p className="text-xs font-bold mb-2" style={{ color: "var(--color-learn)" }}>
          <i className="ri-lightbulb-line mr-1" />
          What to add next
        </p>
        <div className="space-y-2">
          {[
            { icon: "ri-battery-line", text: "Add your exact battery and panel models" },
            { icon: "ri-tools-line", text: "Run the cable sizer for verified gauges" },
            { icon: "ri-route-line", text: "Plan your first trip with real autonomy" },
          ].map((nudge) => (
            <div key={nudge.text} className="flex items-center gap-2">
              <i className={`${nudge.icon} text-xs`} style={{ color: "var(--color-learn)" }} />
              <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
                {nudge.text}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div
        className={`flex flex-col gap-3 transition-all duration-700 ${showContent ? "metric-reveal metric-reveal-delay-3" : "opacity-0"}`}
      >
        <button
          onClick={() => navigate("/rigs")}
          className="w-full flex items-center justify-center gap-2 px-6 py-4 rounded-xl text-base font-black text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
          style={{
            background: "var(--color-learn)",
            boxShadow: "0 4px 20px color-mix(in srgb, var(--color-learn) 30%, transparent)",
          }}
        >
          <i className="ri-dashboard-line text-lg" />
          Go to Rig Hub
        </button>
        <button
          onClick={onSaveExit}
          className="w-full flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
          style={{
            borderColor: "var(--color-border)",
            color: "var(--color-ink-muted)",
            background: "var(--color-card)",
          }}
        >
          <i className="ri-save-3-line" />
          Save &amp; Exit
        </button>
      </div>
    </div>
  );
}

