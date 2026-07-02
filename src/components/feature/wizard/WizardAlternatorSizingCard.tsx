/**
 * WizardAlternatorSizingCard
 *
 * Smart DC-DC charger sizing with alternator health check.
 * Shows users the 50% rule, why it matters, and what happens if they break it.
 *
 * Only shown for vehicle-based builds (van, ute, caravan, RV, motorhome, etc.)
 * Not shown for stationary builds (cabin, shed) or marine (different charging logic).
 *
 * Features:
 *   - Alternator type selector (OEM standard, Smart/EFB, High-output aftermarket)
 *   - DCDC amperage recommendation following the 50% rule
 *   - Real charging time calculation: time to full charge from 50% state
 *   - Warning when selected DCDC exceeds safe alternator draw
 *   - Alternator health impact note for AGM-heavy vehicles with smart alternators
 */

import { useState } from "react";

interface WizardAlternatorSizingCardProps {
  batteryAh: number;
  voltage: number;
  systemType: string;
  className?: string;
}

type AlternatorProfile = {
  id: string;
  label: string;
  desc: string;
  outputA: number;
  isSmart: boolean;
  warningNote: string | null;
};

const ALTERNATOR_PROFILES: AlternatorProfile[] = [
  {
    id: "standard",
    label: "Standard OEM",
    desc: "Most cars, vans, and utes. 80–140A, no smart charging.",
    outputA: 110,
    isSmart: false,
    warningNote: null,
  },
  {
    id: "smart",
    label: "Smart / EFB alternator",
    desc: "Most post-2015 European vans (Sprinter, Transit, Ducato). Varies output based on engine load.",
    outputA: 120,
    isSmart: true,
    warningNote:
      "Smart alternators deliberately reduce output when they detect a 'full' start battery. A DC-DC charger isolates your house battery from this — it's the right tool for this job.",
  },
  {
    id: "heavy",
    label: "Heavy-duty / HD truck",
    desc: "Commercial chassis, school buses, motorhomes. 160–220A.",
    outputA: 180,
    isSmart: false,
    warningNote: null,
  },
  {
    id: "aftermarket",
    label: "High-output aftermarket",
    desc: "180–300A custom fit. For serious off-grid builds.",
    outputA: 250,
    isSmart: false,
    warningNote: null,
  },
];

const DCDC_SIZES = [20, 25, 30, 40, 50, 60];

// Vehicle types that have alternators (excludes stationary/marine)
const VEHICLE_TYPES = new Set([
  "van", "rv", "ute", "caravan", "motorhome", "camper_trailer",
  "slide_on", "truck_camper", "rooftop_tent", "skoolie", "truck"
]);

function fmtTime(hours: number): string {
  if (hours < 1) return `${Math.round(hours * 60)} min`;
  if (hours < 2) return `${hours.toFixed(1)} hr`;
  return `${Math.round(hours)} hrs`;
}

export default function WizardAlternatorSizingCard({
  batteryAh,
  voltage,
  systemType,
  className = "",
}: WizardAlternatorSizingCardProps) {
  const [selectedAltId, setSelectedAltId] = useState<string>("standard");
  const [expanded, setExpanded] = useState(false);

  // Only show for vehicle builds
  if (!VEHICLE_TYPES.has(systemType)) return null;

  const alt = ALTERNATOR_PROFILES.find((p) => p.id === selectedAltId) ?? ALTERNATOR_PROFILES[0];

  // 50% rule: DCDC should not exceed 50% of alternator output
  const maxSafeDcdcA = Math.floor(alt.outputA * 0.5);
  const recommendedDcdcA = DCDC_SIZES.filter((a) => a <= maxSafeDcdcA).pop() ?? 20;

  // Charging time from 50% to full
  const usableWh = batteryAh * voltage * 0.9;
  const chargeFromHalfWh = usableWh * 0.5;
  const chargePowerW = recommendedDcdcA * voltage * 0.93; // 93% DCDC efficiency
  const chargeTimeH = chargePowerW > 0 ? chargeFromHalfWh / chargePowerW : 0;

  // How many km/h of driving at typical highway speed (100km/h)
  const kmsToCharge = Math.round(chargeTimeH * 100);

  // Alternator load percentage with recommended DCDC
  const altLoadPct = Math.round(((recommendedDcdcA * voltage) / (alt.outputA * 14.4)) * 100);
  const isHighLoad = altLoadPct > 45;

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
        className="w-full flex items-center justify-between p-4 md:p-5 text-left cursor-pointer transition-all hover:opacity-80"
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: "color-mix(in srgb, #6b8e5a 10%, var(--color-surface))" }}
          >
            <i className="ri-car-line text-sm" style={{ color: "#6b8e5a" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              Alternator / DC-DC sizing
            </p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
              {recommendedDcdcA}A DC-DC recommended · charges in ~{fmtTime(chargeTimeH)} of driving
            </p>
          </div>
        </div>
        <div
          className="w-8 h-8 flex items-center justify-center rounded-full transition-transform duration-300"
          style={{
            background: "var(--color-surface-alt)",
            transform: expanded ? "rotate(180deg)" : "rotate(0deg)",
          }}
        >
          <i className="ri-arrow-down-s-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
        </div>
      </button>

      {expanded && (
        <div className="px-4 md:px-5 pb-5">
          {/* The 50% rule explainer */}
          <div
            className="rounded-xl p-3 mb-4"
            style={{
              background: "color-mix(in srgb, #6b8e5a 5%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, #6b8e5a 15%, var(--color-surface))",
            }}
          >
            <div className="flex items-start gap-2.5">
              <i className="ri-information-line text-sm mt-0.5 flex-shrink-0" style={{ color: "#6b8e5a" }} />
              <div>
                <p className="text-xs font-bold mb-1" style={{ color: "#6b8e5a" }}>The 50% rule</p>
                <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  Your DC-DC charger should never draw more than 50% of your alternator&apos;s rated output.
                  The other 50% is needed for engine systems: ECU, ignition, lights, AC fans, power steering, dash electronics.
                  Overloading the alternator causes premature failure — replacements cost $400–1200.
                </p>
              </div>
            </div>
          </div>

          {/* Alternator selector */}
          <div className="mb-4">
            <label className="text-[10px] font-bold uppercase tracking-wider mb-2 block" style={{ color: "var(--color-ink-faint)" }}>
              What alternator does your vehicle have?
            </label>
            <div className="grid grid-cols-1 gap-2">
              {ALTERNATOR_PROFILES.map((profile) => (
                <button
                  key={profile.id}
                  onClick={() => setSelectedAltId(profile.id)}
                  className={`flex items-start gap-3 p-3 rounded-xl text-left transition-all cursor-pointer ${selectedAltId === profile.id ? "ring-2" : ""}`}
                  style={{
                    background: selectedAltId === profile.id
                      ? "color-mix(in srgb, #6b8e5a 8%, var(--color-surface))"
                      : "var(--color-surface-alt)",
                    border: `1.5px solid ${selectedAltId === profile.id ? "#6b8e5a" : "var(--color-surface-border)"}`,
                    ringColor: "#6b8e5a",
                  }}
                >
                  <div
                    className="w-6 h-6 rounded-full flex-shrink-0 mt-0.5 flex items-center justify-center"
                    style={{
                      background: selectedAltId === profile.id ? "#6b8e5a" : "var(--color-border)",
                    }}
                  >
                    {selectedAltId === profile.id && (
                      <i className="ri-check-line text-white text-[9px]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{profile.label}</span>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "#6b8e5a12", color: "#6b8e5a" }}>
                        ~{profile.outputA}A
                      </span>
                      {profile.isSmart && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "#f9731612", color: "var(--color-warning)" }}>
                          Smart
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{profile.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Smart alternator warning */}
          {alt.warningNote && (
            <div
              className="rounded-xl p-3 mb-4"
              style={{ background: "#f9731608", border: "1px solid #f9731620" }}
            >
              <div className="flex items-start gap-2">
                <i className="ri-alert-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-warning)" }}>{alt.warningNote}</p>
              </div>
            </div>
          )}

          {/* Recommendation result */}
          <div
            className="rounded-xl p-4 mb-4"
            style={{
              background: "color-mix(in srgb, #6b8e5a 6%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, #6b8e5a 18%, var(--color-surface))",
            }}
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#6b8e5a" }}>Your recommendation</span>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-3">
              <div className="text-center">
                <p className="text-2xl font-black leading-none" style={{ color: "var(--color-ink)" }}>{recommendedDcdcA}A</p>
                <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>DC-DC charger</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-black leading-none" style={{ color: "var(--color-ink)" }}>{fmtTime(chargeTimeH)}</p>
                <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>50% → full</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-black leading-none" style={{ color: "var(--color-ink)" }}>~{kmsToCharge}km</p>
                <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>highway driving</p>
              </div>
            </div>

            {/* Alternator load bar */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Alternator load with {recommendedDcdcA}A DC-DC</span>
                <span
                  className="text-[9px] font-bold"
                  style={{ color: isHighLoad ? "var(--color-warning)" : "var(--color-success)" }}
                >
                  {altLoadPct}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${altLoadPct}%`,
                    background: isHighLoad ? "var(--color-warning)" : "var(--color-success)",
                  }}
                />
              </div>
              <div className="flex items-center justify-between mt-0.5">
                <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>0%</span>
                <span className="text-[8px]" style={{ color: "var(--color-warning)" }}>50% limit</span>
                <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>100%</span>
              </div>
            </div>
          </div>

          {/* Why not just go bigger? */}
          <div
            className="rounded-xl p-3"
            style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}
          >
            <p className="text-[10px] font-bold mb-1" style={{ color: "var(--color-ink)" }}>Why not use a bigger DC-DC?</p>
            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              The fastest safe way to charge from alternator is {recommendedDcdcA}A. Going bigger than {maxSafeDcdcA}A
              {" "}draws over 50% of your {alt.outputA}A alternator — this strains bearings, reduces belt life,
              and can trigger over-temperature cutoffs. A {recommendedDcdcA}A charger running 2–4h of highway driving
              is often enough to fully recover from a night of use.
            </p>
            <p className="text-[10px] mt-1.5 font-semibold" style={{ color: "#6b8e5a" }}>
              <i className="ri-lightbulb-line mr-1" />
              Pro tip: pair with solar — each hour of sun is extra charge with zero alternator load.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}