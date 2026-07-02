/**
 * WizardCalculationTraceability
 *
 * A transparent, educational breakdown of exactly how the wizard arrived
 * at the user's sizing numbers. Shows the math step-by-step, with formulas
 * and live values. This is the "Where do the numbers come from?" answer.
 * 
 * v2: Adds real-world derating factors — roof mount penalty, temperature loss,
 * dirty panels, and system efficiency — so users see the "effective" solar
 * needed vs the raw panel rating.
 */

import { useState } from "react";
import { computeDeratingFactors } from "@/lib/solarEngine";

interface LoadItem {
  id: string;
  label: string;
  watts: number;
  hours: number;
  isAc: boolean;
  dailyWh: number;
}

interface WizardCalculationTraceabilityProps {
  sizingResult: {
    batteryAh: number;
    solarW: number;
    dailyWh: number;
    sunHours: number;
  };
  activeLoads: LoadItem[];
  regionLabel: string;
  sunHours: number;
  voltage: number;
  seasonName: string | null;
  systemType: string;
}

export default function WizardCalculationTraceability({
  sizingResult,
  activeLoads,
  regionLabel,
  sunHours,
  voltage,
  seasonName,
  systemType,
}: WizardCalculationTraceabilityProps) {
  const [expanded, setExpanded] = useState(false);
  const [showFormula, setShowFormula] = useState<string | null>(null);

  const totalWatts = activeLoads.reduce((sum, l) => sum + l.watts, 0);
  const maxSingleLoad = Math.max(...activeLoads.map((l) => l.watts), 0);
  const totalDailyWh = activeLoads.reduce((sum, l) => sum + l.dailyWh, 0);
  const hasInverter = activeLoads.some((l) => l.isAc);

  // Apply duty cycle to loads that have it
  const loadsWithDuty = activeLoads.map((l) => ({
    ...l,
    effectiveWh: l.dailyWh * (l.dutyCycle ?? 1),
    dutyLabel: l.dutyCycle && l.dutyCycle < 1
      ? `${(l.dutyCycle * 100).toFixed(0)}% duty (${(l.dailyWh * l.dutyCycle).toFixed(0)}Wh real)`
      : null,
  }));

  // Derating factors — uses Pipeline C (computeDeratingFactors) the single source of truth
  // that uses actual user-configured inputs. For the traceability panel we use sensible
  // region-level defaults since we don't have mount/tilt/shade yet at this wizard stage.
  const deratingResult = computeDeratingFactors({
    system_type: systemType,
    voltage: voltage,
    avg_sun_hours: sunHours,
    selected_seasons: seasonName
      ? [seasonName.toLowerCase().replace(" season", "").split(" ")[0]]
      : [],
    autonomy_days: 2,
    mount_type: null,   // no mount configured yet — uses type-based default inside Pipeline C
    tilt_angle: null,
    roof_direction: null,
    shade_risk: "low",  // conservative default
  });
  // Convert Pipeline C total loss to a combined retention factor
  const pipelineCRetention = 1 - (deratingResult.totalSolarLossPercent / 100);
  // System efficiency already in Pipeline C. Use it directly — no separate 80% multiplier
  // because Pipeline C already accounts for all losses including wiring/conversion.
  const effectiveSystemEfficiency = Math.max(0.45, Math.min(0.90, pipelineCRetention));
  // Keep a compat object for the derating grid display
  const derating = {
    roofMountFactor: 1 - ((deratingResult.solarBreakdown.tempLoss ?? 0) / 100),
    temperatureFactor: 1 - ((deratingResult.solarBreakdown.tempLoss ?? 0) / 100),
    dirtyPanelFactor: 1 - (deratingResult.solarBreakdown.fixedFloor / 100),
  };

  // Step-by-step calculations
  const step1LoadCalc = loadsWithDuty;
  const step2TotalDailyWh = step1LoadCalc.reduce((sum, l) => sum + l.effectiveWh, 0);

  const step3BatteryKwh = (step2TotalDailyWh * 2) / 1000;
  const step3BatteryWh = step2TotalDailyWh * 2;

  // Use the sizing result from the wizard (computed via computeBatteryAh with
  // correct chemistry DoD + cold-weather capacity factor) rather than re-deriving
  // with hardcoded 90% DoD and 2-day autonomy, which would diverge.
  const step4BatteryAh = sizingResult.batteryAh;

  const step5SolarWhNeeded = step2TotalDailyWh / effectiveSystemEfficiency;
  const step5SolarW = Math.ceil(step5SolarWhNeeded / sunHours);

  const daysNoSun = Math.max(
    0.5,
    ((step4BatteryAh * voltage * 0.90) / Math.max(step2TotalDailyWh, 1))
  );

  const formulas = {
    dailyWh: {
      title: "Daily energy use",
      formula: "\u03a3 (watts \u00d7 hours per day) = Daily Wh",
      example: `${activeLoads.map((l) => `${l.watts}W \u00d7 ${l.hours}h`).join(" + ")} = ${step2TotalDailyWh}Wh`,
    },
    battery: {
      title: "Battery bank size",
      formula: "(Daily Wh \u00d7 autonomy days) / (voltage \u00d7 DoD) = Ah",
      example: `(${step2TotalDailyWh}Wh \u00d7 2 days) / (${voltage}V \u00d7 90%) = ${step4BatteryAh}Ah`,
    },
    solar: {
      title: "Solar array size",
      formula: "(Daily Wh / system efficiency) / sun hours = W",
      example: `(${step2TotalDailyWh}Wh / ${(effectiveSystemEfficiency * 100).toFixed(0)}%) / ${sunHours}h = ${step5SolarW}W`,
    },
    autonomy: {
      title: "Days without sun",
      formula: "(Ah \u00d7 V \u00d7 DoD) / Daily Wh = days",
      example: `(${step4BatteryAh}Ah \u00d7 ${voltage}V \u00d7 90%) / ${step2TotalDailyWh}Wh = ${daysNoSun.toFixed(1)} days`,
    },
  };

  return (
    <div
      className="rounded-2xl overflow-hidden mb-5"
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
        boxShadow: "var(--shadow-sm)",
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
            style={{
              background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))",
            }}
          >
            <i className="ri-calculator-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              How we calculated this
            </p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
              See the maths behind your {sizingResult.batteryAh}Ah / {sizingResult.solarW}W result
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

      {/* Expanded content */}
      {expanded && (
        <div className="px-4 md:px-5 pb-5">
          {/* Context strip */}
          <div
            className="rounded-xl p-3 mb-4"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
            }}
          >
            <div className="flex items-center gap-2 mb-1.5">
              <i className="ri-information-line text-xs" style={{ color: "var(--color-learn)" }} />
              <span className="text-[11px] font-bold" style={{ color: "var(--color-learn)" }}>
                Sizing context
              </span>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Built for a <strong>{systemType}</strong> in <strong>{regionLabel}</strong>
              {seasonName && <> sized for <strong>{seasonName}</strong></>}.
              {" "}Your system is <strong>{voltage}V</strong> with{" "}
              <strong>{sunHours}h</strong> peak sun per day.
            </p>
          </div>

          {/* Step 1: Load breakdown */}
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-2">
              <span
                className="w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-black flex-shrink-0"
                style={{
                  background: "color-mix(in srgb, var(--color-build) 15%, var(--color-surface))",
                  color: "var(--color-build)",
                }}
              >
                1
              </span>
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                Your loads
              </span>
              <span className="text-[10px] ml-auto" style={{ color: "var(--color-ink-faint)" }}>
                {activeLoads.length} items
              </span>
            </div>
            <div
              className="rounded-xl overflow-hidden"
              style={{
                border: "1px solid var(--color-border)",
              }}
            >
              {step1LoadCalc.map((load, i) => (
                <div
                  key={load.id}
                  className="flex items-center justify-between px-3 py-2"
                  style={{
                    background: i % 2 === 0 ? "var(--color-card)" : "var(--color-surface-alt)",
                    borderBottom: i < step1LoadCalc.length - 1 ? "1px solid var(--color-border)" : "none",
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded"
                      style={{
                        background: load.isAc
                          ? "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))"
                          : "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))",
                        color: load.isAc ? "var(--color-warning)" : "var(--color-learn)",
                      }}
                    >
                      {load.isAc ? "AC" : "DC"}
                    </span>
                    <span className="text-xs" style={{ color: "var(--color-ink)" }}>
                      {load.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                      {load.watts}W × {load.hours}h {load.dutyLabel && <span className="block text-[9px] italic" style={{ color: "var(--color-learn)" }}>{load.dutyLabel}</span>}
                    </span>
                    <span className="text-xs font-bold w-12 text-right" style={{ color: "var(--color-ink)" }}>
                      {load.effectiveWh >= 1000
                        ? `${(load.effectiveWh / 1000).toFixed(1)}kWh`
                        : `${Math.round(load.effectiveWh)}Wh`}
                    </span>
                  </div>
                </div>
              ))}
              {/* Total row */}
              <div
                className="flex items-center justify-between px-3 py-2"
                style={{
                  background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))",
                  borderTop: "2px solid var(--color-build)",
                }}
              >
                <span className="text-xs font-bold" style={{ color: "var(--color-build)" }}>
                  Total daily energy use
                </span>
                <span className="text-sm font-black" style={{ color: "var(--color-build)" }}>
                  {step2TotalDailyWh >= 1000
                    ? `${(step2TotalDailyWh / 1000).toFixed(1)} kWh`
                    : `${step2TotalDailyWh} Wh`}
                </span>
              </div>
            </div>
          </div>

          {/* Step 2: Battery */}
          <div className="mb-4">
            <button
              onClick={() => setShowFormula(showFormula === "battery" ? null : "battery")}
              className="w-full flex items-center gap-2 mb-2 text-left cursor-pointer hover:opacity-80 transition-all"
            >
              <span
                className="w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-black flex-shrink-0"
                style={{
                  background: "color-mix(in srgb, var(--color-learn) 15%, var(--color-surface))",
                  color: "var(--color-learn)",
                }}
              >
                2
              </span>
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                Battery bank
              </span>
              <span className="text-sm font-black ml-auto" style={{ color: "var(--color-learn)" }}>
                {sizingResult.batteryAh}Ah
              </span>
            </button>
            <div
              className="rounded-xl p-3"
              style={{
                background: "var(--color-surface-alt)",
                border: "1px solid var(--color-surface-border)",
              }}
            >
              <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
                We size for <strong>2 days</strong> of autonomy (no sun) with chemistry-aware DoD.{" "}
                LiFePO4 = 95% usable &middot; AGM = 50% &middot; Lead-acid = 30%.
                Your battery chemistry selection in the Components step drives this.
              </p>
              <div
                className="rounded-lg p-2.5 mb-2 font-mono text-[11px]"
                style={{
                  background: "var(--color-card)",
                  border: "1px solid var(--color-border)",
                  color: "var(--color-ink-muted)",
                }}
              >
                <div className="flex items-center justify-between mb-1">
                  <span>Daily Wh:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>{step2TotalDailyWh}Wh</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Autonomy days:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>× 2</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Total needed:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>{step3BatteryWh}Wh</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Voltage:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>{voltage}V</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Depth of discharge:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>90% (LiFePO4) — varies by chemistry</span>
                </div>
                <div className="h-px my-1.5" style={{ background: "var(--color-border)" }} />
                <div className="flex items-center justify-between">
                  <span className="font-bold" style={{ color: "var(--color-learn)" }}>Battery:</span>
                  <span className="font-black text-sm" style={{ color: "var(--color-learn)" }}>
                    {step3BatteryWh}Wh ÷ ({voltage}V × DoD) = {step4BatteryAh}Ah
                  </span>
                </div>
              </div>
              {showFormula === "battery" && (
                <p className="text-[10px] italic" style={{ color: "var(--color-ink-faint)" }}>
                  Formula: {formulas.battery.formula}
                </p>
              )}
            </div>
          </div>

          {/* Step 3: Solar with derating */}
          <div className="mb-4">
            <button
              onClick={() => setShowFormula(showFormula === "solar" ? null : "solar")}
              className="w-full flex items-center gap-2 mb-2 text-left cursor-pointer hover:opacity-80 transition-all"
            >
              <span
                className="w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-black flex-shrink-0"
                style={{
                  background: "color-mix(in srgb, var(--color-warning) 15%, var(--color-surface))",
                  color: "var(--color-warning)",
                }}
              >
                3
              </span>
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                Solar array
              </span>
              <span className="text-sm font-black ml-auto" style={{ color: "var(--color-warning)" }}>
                {sizingResult.solarW}W
              </span>
            </button>
            <div
              className="rounded-xl p-3"
              style={{
                background: "var(--color-surface-alt)",
                border: "1px solid var(--color-surface-border)",
              }}
            >
              <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
                We divide your daily energy by <strong>{sunHours}h</strong> of peak sun and a{" "}
                <strong>{(effectiveSystemEfficiency * 100).toFixed(0)}% real-world system efficiency</strong> factor.
                Real-world output is always lower than panel ratings.
              </p>

              {/* Derating breakdown */}
              <div
                className="rounded-lg p-2.5 mb-2"
                style={{
                  background: "var(--color-card)",
                  border: "1px solid var(--color-border)",
                }}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
                  Real-world derating
                </p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                  {deratingResult.solarBreakdown.tempLoss !== null && (() => {
                    const tLoss = deratingResult.solarBreakdown.tempLoss as number;
                    const isGain = tLoss < 0;
                    return (
                      <div className="flex items-center justify-between">
                        <span style={{ color: "var(--color-ink-muted)" }}>
                          Panel temp ({systemType} · {deratingResult.solarBreakdown.panelTech?.toUpperCase() ?? "PERC"})
                        </span>
                        <span className="font-bold" style={{ color: isGain ? "var(--color-success)" : "var(--color-warning)" }}>
                          {isGain ? `+${Math.abs(tLoss)}% gain` : `−${tLoss}%`}
                        </span>
                      </div>
                    );
                  })()}
                  {deratingResult.solarBreakdown.tiltLoss !== null && (
                    <div className="flex items-center justify-between">
                      <span style={{ color: "var(--color-ink-muted)" }}>Tilt angle loss</span>
                      <span className="font-bold" style={{ color: deratingResult.solarBreakdown.tiltLoss === 0 ? "var(--color-success)" : "var(--color-warning)" }}>−{deratingResult.solarBreakdown.tiltLoss}%</span>
                    </div>
                  )}
                  {deratingResult.solarBreakdown.azimuthLoss !== null && (
                    <div className="flex items-center justify-between">
                      <span style={{ color: "var(--color-ink-muted)" }}>Azimuth loss</span>
                      <span className="font-bold" style={{ color: "var(--color-warning)" }}>−{deratingResult.solarBreakdown.azimuthLoss}%</span>
                    </div>
                  )}
                  {deratingResult.solarBreakdown.shadeLoss !== null && (
                    <div className="flex items-center justify-between">
                      <span style={{ color: "var(--color-ink-muted)" }}>Shade risk</span>
                      <span className="font-bold" style={{ color: "var(--color-warning)" }}>−{deratingResult.solarBreakdown.shadeLoss}%</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span style={{ color: "var(--color-ink-muted)" }}>Soiling / dirt</span>
                    <span className="font-bold" style={{ color: "var(--color-warning)" }}>−{deratingResult.solarBreakdown.soilingLoss}%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span style={{ color: "var(--color-ink-muted)" }}>Fixed floor (MPPT, wiring, aging)</span>
                    <span className="font-bold" style={{ color: "var(--color-warning)" }}>−{deratingResult.solarBreakdown.fixedFloor}%</span>
                  </div>
                  <div className="col-span-2 h-px my-1" style={{ background: "var(--color-border)" }} />
                  <div className="col-span-2 flex items-center justify-between">
                    <span className="font-bold" style={{ color: "var(--color-ink)" }}>Combined real-world efficiency</span>
                    <span className="font-black text-sm" style={{ color: "var(--color-warning)" }}>
                      {(effectiveSystemEfficiency * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
              </div>

              <div
                className="rounded-lg p-2.5 mb-2 font-mono text-[11px]"
                style={{
                  background: "var(--color-card)",
                  border: "1px solid var(--color-border)",
                  color: "var(--color-ink-muted)",
                }}
              >
                <div className="flex items-center justify-between mb-1">
                  <span>Daily Wh needed:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>{step2TotalDailyWh}Wh</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Real-world efficiency:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>{(effectiveSystemEfficiency * 100).toFixed(0)}%</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Energy to harvest:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>{step5SolarWhNeeded.toFixed(0)}Wh</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Peak sun hours:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>{sunHours}h</span>
                </div>
                <div className="h-px my-1.5" style={{ background: "var(--color-border)" }} />
                <div className="flex items-center justify-between">
                  <span className="font-bold" style={{ color: "var(--color-warning)" }}>Solar:</span>
                  <span className="font-black text-sm" style={{ color: "var(--color-warning)" }}>
                    {step5SolarWhNeeded.toFixed(0)}Wh / {sunHours}h = {step5SolarW}W
                  </span>
                </div>
              </div>
              {showFormula === "solar" && (
                <p className="text-[10px] italic" style={{ color: "var(--color-ink-faint)" }}>
                  Formula: {formulas.solar.formula}
                </p>
              )}
            </div>
          </div>

          {/* Step 4: Autonomy */}
          <div className="mb-4">
            <button
              onClick={() => setShowFormula(showFormula === "autonomy" ? null : "autonomy")}
              className="w-full flex items-center gap-2 mb-2 text-left cursor-pointer hover:opacity-80 transition-all"
            >
              <span
                className="w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-black flex-shrink-0"
                style={{
                  background: "color-mix(in srgb, #22c55e 15%, var(--color-surface))",
                  color: "var(--color-success)",
                }}
              >
                4
              </span>
              <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                Days without sun
              </span>
              <span className="text-sm font-black ml-auto" style={{ color: "var(--color-success)" }}>
                {daysNoSun.toFixed(1)} days
              </span>
            </button>
            <div
              className="rounded-xl p-3"
              style={{
                background: "var(--color-surface-alt)",
                border: "1px solid var(--color-surface-border)",
              }}
            >
              <p className="text-[11px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
                How long your battery lasts with zero solar input.
                Based on usable capacity divided by daily drain.
              </p>
              <div
                className="rounded-lg p-2.5 mb-2 font-mono text-[11px]"
                style={{
                  background: "var(--color-card)",
                  border: "1px solid var(--color-border)",
                  color: "var(--color-ink-muted)",
                }}
              >
                <div className="flex items-center justify-between mb-1">
                  <span>Battery capacity:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>{step4BatteryAh}Ah</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Voltage:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>{voltage}V</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Usable capacity:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>90%</span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Usable energy:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>
                    {(step4BatteryAh * voltage * 0.90).toFixed(0)}Wh
                  </span>
                </div>
                <div className="flex items-center justify-between mb-1">
                  <span>Daily use:</span>
                  <span className="font-bold" style={{ color: "var(--color-ink)" }}>{step2TotalDailyWh}Wh</span>
                </div>
                <div className="h-px my-1.5" style={{ background: "var(--color-border)" }} />
                <div className="flex items-center justify-between">
                  <span className="font-bold" style={{ color: "var(--color-success)" }}>Autonomy:</span>
                  <span className="font-black text-sm" style={{ color: "var(--color-success)" }}>
                    {(step4BatteryAh * voltage * 0.90).toFixed(0)}Wh / {step2TotalDailyWh}Wh = {daysNoSun.toFixed(1)} days
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick stats strip */}
          <div className="grid grid-cols-3 gap-2">
            <div
              className="rounded-xl p-2.5 text-center"
              style={{
                background: "var(--color-surface-alt)",
                border: "1px solid var(--color-surface-border)",
              }}
            >
              <span className="text-lg font-black block" style={{ color: "var(--color-ink)" }}>
                {totalWatts}W
              </span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                total draw
              </span>
            </div>
            <div
              className="rounded-xl p-2.5 text-center"
              style={{
                background: "var(--color-surface-alt)",
                border: "1px solid var(--color-surface-border)",
              }}
            >
              <span className="text-lg font-black block" style={{ color: "var(--color-ink)" }}>
                {maxSingleLoad}W
              </span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                biggest load
              </span>
            </div>
            <div
              className="rounded-xl p-2.5 text-center"
              style={{
                background: "var(--color-surface-alt)",
                border: "1px solid var(--color-surface-border)",
              }}
            >
              <span className="text-lg font-black block" style={{ color: hasInverter ? "var(--color-warning)" : "var(--color-learn)" }}>
                {hasInverter ? "Yes" : "No"}
              </span>
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                inverter needed
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}