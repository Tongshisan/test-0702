/**
 * WizardDcdcRecommendationChip
 *
 * Compact inline DC-DC charger recommendation for the loads step.
 * Shows the recommended DC-DC size for the rig type based on
 * typical alternator output — no deep-dive, just the number.
 *
 * Full alternator education lives in the rig hub, not the wizard.
 */

interface Props {
  batteryAh: number;
  voltage: number;
  systemType: string;
  className?: string;
}

// Average alternator output by rig type (A)
const TYPICAL_ALTERNATOR_A: Record<string, number> = {
  van:           120,
  rv:            150,
  caravan:       0,   // towed — no alternator (unless via tow vehicle)
  truck:         90,
  camper_trailer: 0,  // towed
  rooftop_tent:  90,
  marine:        100,
  skoolie:       160,
};

const VEHICLE_TYPES = new Set([
  "van", "rv", "truck", "rooftop_tent", "marine", "skoolie",
]);

const DCDC_SIZES = [20, 25, 30, 40, 50, 60];

function fmtTime(hours: number): string {
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  return `${Math.round(hours * 10) / 10}h`;
}

export default function WizardDcdcRecommendationChip({
  batteryAh,
  voltage,
  systemType,
  className = "",
}: Props) {
  if (!VEHICLE_TYPES.has(systemType)) return null;

  const altA = TYPICAL_ALTERNATOR_A[systemType] ?? 100;
  if (altA === 0) return null;

  const maxSafeDcdcA = Math.floor(altA * 0.5);
  const recommendedDcdcA = DCDC_SIZES.filter((a) => a <= maxSafeDcdcA).pop() ?? 20;

  // Rough charging time from 50% to full
  const usableWh = batteryAh * voltage * 0.9;
  const chargeFromHalfWh = usableWh * 0.5;
  const chargePowerW = recommendedDcdcA * voltage * 0.93;
  const chargeTimeH = chargePowerW > 0 ? chargeFromHalfWh / chargePowerW : 0;

  return (
    <div
      className={`rounded-xl px-4 py-3 flex items-center gap-3 ${className}`}
      style={{
        background: "color-mix(in srgb, #6b8e5a 6%, var(--color-surface))",
        border: "1px solid color-mix(in srgb, #6b8e5a 18%, var(--color-border))",
      }}
    >
      <div
        className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
        style={{ background: "color-mix(in srgb, #6b8e5a 12%, var(--color-surface))" }}
      >
        <i className="ri-car-line text-sm" style={{ color: "#6b8e5a" }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
          DC-DC charger from alternator
        </p>
        <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
          Recommend <strong style={{ color: "#6b8e5a" }}>{recommendedDcdcA}A</strong> DC-DC for a typical {systemType} alternator (~{altA}A).
          {chargeTimeH > 0 && (
            <> Charges from 50% in ~<strong style={{ color: "#6b8e5a" }}>{fmtTime(chargeTimeH)}</strong> of highway driving.</>
          )}
        </p>
      </div>
      <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
        <span className="text-lg font-black leading-none" style={{ color: "#6b8e5a" }}>{recommendedDcdcA}A</span>
        <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>DC-DC</span>
      </div>
    </div>
  );
}