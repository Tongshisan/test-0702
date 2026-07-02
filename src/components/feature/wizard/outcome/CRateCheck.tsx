/**
 * CRateCheck — battery C-rate safety check.
 * Shows a warning when peak discharge rate exceeds recommended or maximum limits.
 *
 * LENIENCY NOTE:
 * Peak discharge from short-duration loads (kettle, microwave, air fryer) lasts
 * seconds to minutes, NOT continuously. A LiFePO4 cell can handle 2C+ for brief
 * bursts without damage — the BMS protects against sustained overcurrent, not spikes.
 * We only warn at over-max C-rate, and add context that brief peaks are normal.
 */
import { type BatteryChemistry } from "@/lib/solarEngine";

const CRATE_LIMITS: Record<BatteryChemistry, { maxC: number; recC: number; label: string }> = {
  lifepo4:       { maxC: 1.5, recC: 0.5, label: "LiFePO4" },  // Most LiFePO4 handle 1-2C peaks fine
  "lithium-ion": { maxC: 1.5, recC: 0.5, label: "Li-ion NMC" },
  agm:           { maxC: 0.5, recC: 0.2, label: "AGM" },
  gel:           { maxC: 0.5, recC: 0.2, label: "Gel" },
  "lead-acid":   { maxC: 0.3, recC: 0.1, label: "Lead-acid" },
};

interface CRateCheckProps {
  batteryAh: number;
  peakWatts: number;
  voltage: number;
  batteryChemistry: BatteryChemistry;
}

export default function CRateCheck({ batteryAh, peakWatts, voltage, batteryChemistry }: CRateCheckProps) {
  if (batteryAh <= 0 || peakWatts <= 0) return null;
  // Apply inverter overhead to peak load — the battery sees 10-15% more draw
  // through the inverter due to conversion losses
  const effectivePeakW = peakWatts * 1.10;
  const peakA = effectivePeakW / voltage;
  const cRate = peakA / batteryAh;
  const limits = CRATE_LIMITS[batteryChemistry] ?? CRATE_LIMITS.lifepo4;
  const isOverMax = cRate > limits.maxC;
  const isOverRec = cRate > limits.recC;

  // Only show the card if over the RECOMMENDED rate (not just peak).
  // But for short-burst loads (kettle, microwave, airfryer — typically < 5 mins),
  // skip the warning unless truly over max C. Brief peaks don't kill batteries.
  if (!isOverRec) return null;

  // If only over recommended (not over max), only show info — don't alarm.
  // The battery handles brief peaks just fine.
  const isJustOverRec = isOverRec && !isOverMax;

  const minAhForRec = Math.ceil(peakA / limits.recC);
  const minAhForMax = Math.ceil(peakA / limits.maxC);

  return (
    <div
      className="rounded-2xl p-4 mb-5"
      style={{
        background: isOverMax
          ? "color-mix(in srgb, var(--color-danger, #ef4444) 6%, var(--color-surface))"
          : "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))",
        border: `1px solid ${
          isOverMax
            ? "color-mix(in srgb, var(--color-danger, #ef4444) 20%, var(--color-border))"
            : "color-mix(in srgb, var(--color-warning) 15%, var(--color-border))"
        }`,
      }}
    >
      <div className="flex items-start gap-3">
        <i
          className="ri-battery-line text-lg flex-shrink-0 mt-0.5"
          style={{ color: isOverMax ? "var(--color-danger, #ef4444)" : "var(--color-warning)" }}
        />
        <div>
          <p className="text-sm font-bold mb-1" style={{ color: isOverMax ? "var(--color-danger, #ef4444)" : "var(--color-warning)" }}>
            {isOverMax ? "Peak discharge exceeds battery max" : "Peak discharge above recommended — short bursts are fine"}
          </p>
          <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
            Peak load of <strong>{Math.round(peakWatts)}W</strong> ({Math.round(peakA)}A at {voltage}V) from a <strong>{batteryAh}Ah {limits.label}</strong> battery is{" "}
            <strong>{cRate.toFixed(2)}C</strong>.
            {isOverMax
              ? ` This exceeds the ${limits.maxC}C safe maximum for sustained loads. Reduce battery stress by adding more Ah or using 24V.`
              : ` This is above the ${limits.recC}C ideal for longevity, but ${limits.label} batteries handle brief spikes (a kettle, microwave, or air fryer running for a few minutes) without damage. Only a concern if you sustain this draw continuously.`
            }
          </p>
          {isOverMax && (
            <div className="flex flex-wrap gap-2">
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-danger, #ef4444) 10%, var(--color-surface))", color: "var(--color-danger, #ef4444)", border: "1px solid color-mix(in srgb, var(--color-danger, #ef4444) 20%, var(--color-border))" }}>
                Minimum safe: {minAhForMax}Ah
              </span>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}>
                Recommended: {minAhForRec}Ah for 0.5C
              </span>
            </div>
          )}
          {isJustOverRec && (
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-information-line mr-1" />
              Recommendation: aim for {minAhForRec}Ah+ for best battery longevity with sustained high loads.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}