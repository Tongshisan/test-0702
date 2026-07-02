import { useMemo } from "react";
import { recommendedInverterW } from "./utils";

interface InverterSizingInsightProps {
  /**
   * Canonical peak load watts (battery-side, from calculateRig).
   * Same number shown in the summary card for one-number-everywhere consistency.
   */
  currentPeak: number;
  /**
   * Optimised peak after auto-stagger (battery-side for apples-to-apples comparison).
   */
  staggeredPeak: number;
  /** System voltage for amp calculation */
  voltage: number;
  /** Optional user-configured inverter capacity */
  capacityWatts?: number;
}

export default function InverterSizingInsight({
  currentPeak,
  staggeredPeak,
  voltage,
  capacityWatts,
}: InverterSizingInsightProps) {
  const currentInverter = useMemo(() => recommendedInverterW(currentPeak), [currentPeak]);
  const staggeredInverter = useMemo(() => recommendedInverterW(staggeredPeak), [staggeredPeak]);

  // Always round to whole watts — floating point peaks (e.g. 1181.703W from AC overhead) look wrong
  const currentPeakRounded = Math.round(currentPeak);
  const staggeredPeakRounded = Math.round(staggeredPeak);

  const currentAmps = useMemo(() => Math.round(currentPeakRounded / voltage), [currentPeakRounded, voltage]);
  const staggeredAmps = useMemo(() => Math.round(staggeredPeakRounded / voltage), [staggeredPeakRounded, voltage]);

  const diffW = Math.max(0, currentInverter - staggeredInverter);
  const diffA = Math.max(0, currentAmps - staggeredAmps);

  if (currentPeakRounded <= 0) return null;

  const needsUpgrade = capacityWatts != null && currentPeakRounded > capacityWatts;
  // Only show the stagger card if it actually saves something meaningful (>50W)
  const staggerSavesMeaningfully = diffW > 0 || currentInverter !== staggeredInverter;

  return (
    <div
      className="rounded-2xl p-4 mb-4"
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
      }}
    >
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))" }}
        >
          <i className="ri-flashlight-line text-xs" style={{ color: "var(--color-learn)" }} />
        </div>
        <div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Inverter sizing insight
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            How load timing affects the inverter and cables you need
          </p>
        </div>
      </div>

      {/* Two cards side by side — only show stagger card if it actually saves something */}
      <div className={`grid grid-cols-1 ${staggerSavesMeaningfully ? "sm:grid-cols-2" : ""} gap-3 mb-3`}>
        {/* Concurrent peak card */}
        <div
          className="rounded-xl p-3 border"
          style={{
            background: "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))",
            borderColor: needsUpgrade
              ? "color-mix(in srgb, var(--color-warning) 25%, var(--color-border))"
              : "var(--color-border)",
          }}
        >
          <div className="flex items-center gap-1.5 mb-2">
            <i className="ri-stack-line text-[10px]" style={{ color: "var(--color-warning)" }} />
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>
              {staggerSavesMeaningfully ? "Run together" : "Concurrent peak"}
            </span>
          </div>
          <p className="text-lg font-black mb-0.5" style={{ color: "var(--color-ink)" }}>
            {currentPeakRounded >= 1000
              ? `${(currentPeakRounded / 1000).toFixed(1)}kW`
              : `${currentPeakRounded}W`}
          </p>
          <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-faint)" }}>
            {currentAmps}A @ {voltage}V inverter output
          </p>
          <div
            className="rounded-lg px-2.5 py-1.5 inline-block"
            style={{
              background: needsUpgrade
                ? "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))"
                : "var(--color-surface-muted)",
              border: needsUpgrade
                ? "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))"
                : "1px solid var(--color-border)",
            }}
          >
            <span className="text-[10px] font-bold" style={{ color: needsUpgrade ? "var(--color-warning)" : "var(--color-ink-muted)" }}>
              Needs {currentInverter.toLocaleString()}W inverter
            </span>
          </div>
          {needsUpgrade && capacityWatts != null && (
            <p className="text-[9px] mt-1.5" style={{ color: "var(--color-warning)" }}>
              <i className="ri-error-warning-line mr-0.5" />
              Exceeds your {capacityWatts.toLocaleString()}W capacity
            </p>
          )}
        </div>

        {/* Staggered peak card — only shown when stagger actually improves things */}
        {staggerSavesMeaningfully && (
          <div
            className="rounded-xl p-3 border"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-surface))",
              borderColor: "color-mix(in srgb, var(--color-learn) 15%, var(--color-border))",
            }}
          >
            <div className="flex items-center gap-1.5 mb-2">
              <i className="ri-arrow-left-right-line text-[10px]" style={{ color: "var(--color-learn)" }} />
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-muted)" }}>
                Smart stagger
              </span>
            </div>
            <p className="text-lg font-black mb-0.5" style={{ color: "var(--color-learn)" }}>
              {staggeredPeakRounded >= 1000
                ? `${(staggeredPeakRounded / 1000).toFixed(1)}kW`
                : `${staggeredPeakRounded}W`}
            </p>
            <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-faint)" }}>
              {staggeredAmps}A @ {voltage}V inverter output
            </p>
            <div
              className="rounded-lg px-2.5 py-1.5 inline-block"
              style={{
                background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))",
                border: "1px solid color-mix(in srgb, var(--color-learn) 20%, var(--color-border))",
              }}
            >
              <span className="text-[10px] font-bold" style={{ color: "var(--color-learn)" }}>
                Needs {staggeredInverter.toLocaleString()}W inverter
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Bottom insight bar */}
      <div
        className="rounded-xl p-3 flex items-start gap-2.5"
        style={{
          background: diffW > 0
            ? "color-mix(in srgb, var(--color-success) 5%, var(--color-surface))"
            : "var(--color-surface-muted)",
          border: diffW > 0
            ? "1px solid color-mix(in srgb, var(--color-success) 15%, var(--color-border))"
            : "1px solid var(--color-border)",
        }}
      >
        <div
          className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
          style={{
            background: diffW > 0
              ? "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))"
              : "var(--color-surface-muted)",
          }}
        >
          <i
            className={diffW > 0 ? "ri-check-line text-xs" : "ri-equalizer-line text-xs"}
            style={{ color: diffW > 0 ? "var(--color-success)" : "var(--color-ink-faint)" }}
          />
        </div>
        <div className="flex-1 min-w-0">
          {diffW > 0 ? (
            <>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                Save {diffW.toLocaleString()}W ({diffA}A) by staggering
              </p>
              <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Running kettle, toaster, and coffee one after the other instead of all at 7am is how most people actually live. The timeline below lets you drag loads to different times — or hit <strong>Auto-Stagger</strong> to let the app do it for you.
              </p>
            </>
          ) : (
            <>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                Already well-staggered
              </p>
              <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Your loads are already spread across the day. No further staggering needed.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}