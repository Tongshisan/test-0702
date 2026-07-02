/**
 * WhatIfScenario
 *
 * Toggle any load on/off and see instant recalculation of:
 *   - Total daily Wh
 *   - Autonomy days
 *   - Inverter peak draw
 *   - Battery SOC at end of day
 *
 * This is the "aha moment" feature — "What if I add an aircon?"
 */

import { useState, useMemo, useCallback } from "react";
import {
  LoadItem,
  SavedLoadProfile,
} from "@/pages/rig-hub/loads/data";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";

interface Props {
  profile: SavedLoadProfile;
  color: string;
  batteryAh: number;
  voltage: number;
  solarWatts: number;
  avgSunHours: number | null;
  autonomyDays: number;
  onToggleLoad: (loadId: string, enabled: boolean) => void;
  onResetToBaseline?: () => void;
}

interface ScenarioResult {
  totalDcWh: number;
  totalAcWh: number;
  totalWh: number;
  peakDcWatts: number;
  peakAcWatts: number;
  autonomyDays: number;
  endOfDaySoc: number;
  solarWh: number;
  netWh: number;
}

function calculateScenario(
  dcLoads: LoadItem[],
  acLoads: LoadItem[],
  batteryAh: number,
  voltage: number,
  solarWatts: number,
  avgSunHours: number | null,
): ScenarioResult {
  const enabledDc = dcLoads.filter((l) => l.enabled);
  const enabledAc = acLoads.filter((l) => l.enabled);

  const totalDcWh = enabledDc.reduce((s, l) => s + calcDailyWh(l), 0);
  const totalAcWh = enabledAc.reduce((s, l) => s + calcDailyWh(l), 0);
  const totalWh = totalDcWh + totalAcWh;

  const peakDcWatts = enabledDc.reduce((s, l) => s + (l.peakWatts ?? l.watts) * l.qty, 0);
  const peakAcWatts = enabledAc.reduce((s, l) => s + (l.peakWatts ?? l.watts) * l.qty, 0);

  const batteryWh = batteryAh * voltage;
  const autonomyDays = totalWh > 0 ? batteryWh / totalWh : 0;

  const solarWh = (avgSunHours ?? 4.5) * solarWatts * 0.75;
  const netWh = solarWh - totalWh;

  const socChange = (netWh / batteryWh) * 100;
  const endOfDaySoc = Math.max(0, Math.min(100, 100 + socChange));

  return {
    totalDcWh,
    totalAcWh,
    totalWh,
    peakDcWatts,
    peakAcWatts,
    autonomyDays,
    endOfDaySoc,
    solarWh,
    netWh,
  };
}

export default function WhatIfScenario({
  profile,
  color,
  batteryAh,
  voltage,
  solarWatts,
  avgSunHours,
  autonomyDays: targetAutonomy,
  onToggleLoad,
  onResetToBaseline,
}: Props) {
  const hasDisabledLoads = useMemo(
    () => [...profile.dcLoads, ...profile.acLoads].some((l) => !l.enabled),
    [profile.dcLoads, profile.acLoads]
  );
  const [showDetails, setShowDetails] = useState(false);

  const allLoads = useMemo(() => [...profile.dcLoads, ...profile.acLoads], [profile]);

  const scenario = useMemo(
    () => calculateScenario(profile.dcLoads, profile.acLoads, batteryAh, voltage, solarWatts, avgSunHours),
    [profile.dcLoads, profile.acLoads, batteryAh, voltage, solarWatts, avgSunHours]
  );

  const baseline = useMemo(() => {
    const allEnabledDc = profile.dcLoads.map((l) => ({ ...l, enabled: true }));
    const allEnabledAc = profile.acLoads.map((l) => ({ ...l, enabled: true }));
    return calculateScenario(allEnabledDc, allEnabledAc, batteryAh, voltage, solarWatts, avgSunHours);
  }, [profile.dcLoads, profile.acLoads, batteryAh, voltage, solarWatts, avgSunHours]);

  const handleToggle = useCallback((loadId: string, currentEnabled: boolean) => {
    onToggleLoad(loadId, !currentEnabled);
  }, [onToggleLoad]);

  const formatWh = (wh: number) => wh >= 1000 ? `${(wh / 1000).toFixed(1)}kWh` : `${Math.round(wh)}Wh`;
  const formatW = (w: number) => w >= 1000 ? `${(w / 1000).toFixed(1)}kW` : `${Math.round(w)}W`;

  return (
    <div className="flex flex-col gap-5">
      {/* Simulation mode banner */}
      <div className="flex items-center gap-3 px-4 py-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
          <i className="ri-flask-line text-sm" style={{ color: "var(--color-warning)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>Simulation Mode</p>
          <p className="text-[11px]" style={{ color: "var(--color-warning)", opacity: 0.8 }}>Toggling loads here updates your live profile. Use the Load Library tab to make permanent changes.</p>
        </div>
      </div>

      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-0.5">
          <i className="ri-flask-line text-sm" style={{ color }} />
          <h2 className="text-sm font-bold text-[#1c2b1e]">What-If Scenario</h2>
        </div>
        {/* Math transparency */}
        <div className="flex flex-wrap items-center gap-2 mt-1">
          <span className="text-[10px] text-[#6b7c6e] bg-[#f0ece4] border border-[#e8e3da] px-2 py-1 rounded-lg">
            <i className="ri-battery-charge-line mr-1" />{batteryAh}Ah × {voltage}V = {((batteryAh * voltage) / 1000).toFixed(1)}kWh battery
          </span>
          <span className="text-[10px] text-[#6b7c6e] bg-[#f0ece4] border border-[#e8e3da] px-2 py-1 rounded-lg">
            <i className="ri-sun-line mr-1" />{solarWatts}W × {avgSunHours ?? 4.5}h × 75% = {Math.round((solarWatts ?? 0) * (avgSunHours ?? 4.5) * 0.75)}Wh solar
          </span>
          <span className="text-[10px] text-[#6b7c6e] bg-[#f0ece4] border border-[#e8e3da] px-2 py-1 rounded-lg">
            <i className="ri-calendar-line mr-1" />{targetAutonomy}-day autonomy target
          </span>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl p-3 border" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Daily Total</p>
          <p className="text-lg font-bold" style={{ color: "var(--color-ink)" }}>{formatWh(scenario.totalWh)}</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {scenario.totalWh < baseline.totalWh
              ? `-${formatWh(baseline.totalWh - scenario.totalWh)} vs all on`
              : scenario.totalWh > baseline.totalWh
                ? `+${formatWh(scenario.totalWh - baseline.totalWh)} vs all on`
                : "Same as all on"}
          </p>
        </div>

        <div className="rounded-xl p-3 border" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Autonomy</p>
          <p className="text-lg font-bold" style={{ color: "var(--color-ink)" }}>{scenario.autonomyDays.toFixed(1)} days</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {scenario.autonomyDays >= targetAutonomy
              ? `✓ Meets ${targetAutonomy}-day target`
              : `⚠ Below ${targetAutonomy}-day target`}
          </p>
        </div>

        <div className="rounded-xl p-3 border" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>Peak Draw</p>
          <p className="text-lg font-bold" style={{ color: "var(--color-ink)" }}>{formatW(scenario.peakDcWatts + scenario.peakAcWatts)}</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            DC: {formatW(scenario.peakDcWatts)} · AC: {formatW(scenario.peakAcWatts)}
          </p>
        </div>

        <div className="rounded-xl p-3 border" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>End-of-Day SOC</p>
          <p className={`text-lg font-bold`} style={{ color: scenario.endOfDaySoc >= 50 ? "var(--color-success)" : scenario.endOfDaySoc >= 20 ? "var(--color-warning)" : "var(--color-danger)" }}>
            {scenario.endOfDaySoc.toFixed(0)}%
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {scenario.netWh >= 0
              ? `+${formatWh(scenario.netWh)} solar surplus`
              : `${formatWh(Math.abs(scenario.netWh))} deficit`}
          </p>
        </div>
      </div>

      {/* Load toggles */}
      <div className="border rounded-xl overflow-hidden" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}>
        <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Toggle Loads</p>
            <div className="flex items-center gap-2">
              {hasDisabledLoads && onResetToBaseline && (
                <button
                  onClick={onResetToBaseline}
                  className="flex items-center gap-1 text-[10px] font-semibold px-2.5 py-1 rounded-lg border transition-all cursor-pointer whitespace-nowrap"
                  style={{ borderColor: "color-mix(in srgb, var(--color-success) 25%, var(--color-border))", color: "var(--color-success)", background: "color-mix(in srgb, var(--color-success) 6%, transparent)" }}
                >
                  <i className="ri-restart-line text-[9px]" />
                  Reset all on
                </button>
              )}
              <button
                onClick={() => setShowDetails((v) => !v)}
                className="text-[10px] hover:text-ink transition-colors cursor-pointer whitespace-nowrap"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {showDetails ? "Hide details" : "Show details"}
              </button>
            </div>
          </div>
        </div>

        {allLoads.map((load) => {
          const loadWh = calcDailyWh(load);
          const impactPct = scenario.totalWh > 0 ? (loadWh / scenario.totalWh) * 100 : 0;
          const isEnabled = load.enabled;
          const loadColor = load.type === "dc" ? "#34d399" : "#fbbf24";

          return (
            <div
              key={load.id}
              className={`flex items-center gap-3 px-4 py-3 border-b transition-colors ${
                isEnabled ? "hover:bg-[var(--color-surface-subtle)]" : "opacity-50 hover:opacity-70"
              }`}
              style={{ borderColor: "var(--color-surface-border)" }}
            >
              {/* Toggle switch */}
              <button
                onClick={() => handleToggle(load.id, isEnabled)}
                className="w-10 h-5 rounded-full transition-all cursor-pointer flex-shrink-0 relative"
                style={{
                  backgroundColor: isEnabled ? `${loadColor}40` : "var(--color-surface-border)",
                }}
              >
                <div
                  className="absolute top-0.5 w-4 h-4 rounded-full transition-all"
                  style={{
                    left: isEnabled ? "calc(100% - 18px)" : "2px",
                    backgroundColor: isEnabled ? loadColor : "var(--color-ink-faint)",
                  }}
                />
              </button>

              {/* Load info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <i className={`${load.icon} text-[10px]`} style={{ color: loadColor }} />
                  <span className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{load.label}</span>
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-faint)" }}>{load.type.toUpperCase()}</span>
                </div>
                {showDetails && (
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{load.watts}W</span>
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{load.hoursPerDay}h/day</span>
                    <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{formatWh(loadWh)}/day</span>
                    {impactPct > 5 && (
                      <span className="text-[10px] text-[var(--color-warning)]">{impactPct.toFixed(0)}% of total</span>
                    )}
                  </div>
                )}
              </div>

              {/* Impact badge */}
              <div className="flex items-center gap-1.5 flex-shrink-0">
                <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                  {isEnabled ? formatWh(loadWh) : "Off"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Insight */}
      {scenario.autonomyDays < targetAutonomy && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
          <i className="ri-error-warning-line text-xs mt-0.5" style={{ color: "var(--color-warning)" }} />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>Autonomy below target</p>
            <p className="text-[11px]" style={{ color: "var(--color-warning)" }}>
              With current loads enabled, you get {scenario.autonomyDays.toFixed(1)} days autonomy vs your {targetAutonomy}-day target.
              {scenario.totalWh > 0 && ` You need ${formatWh((targetAutonomy * scenario.totalWh) - (batteryAh * voltage))} more battery capacity, or reduce loads by ${formatWh(scenario.totalWh - ((batteryAh * voltage) / targetAutonomy))}.`}
            </p>
          </div>
        </div>
      )}

      {scenario.endOfDaySoc < 20 && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
          <i className="ri-error-warning-line text-xs mt-0.5" style={{ color: "var(--color-danger)" }} />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Critical: SOC will drop below 20%</p>
            <p className="text-[11px]" style={{ color: "var(--color-danger)" }}>
              With current loads, your battery would reach {scenario.endOfDaySoc.toFixed(0)}% by end of day.
              Consider shedding opportunistic loads or adding solar capacity.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}