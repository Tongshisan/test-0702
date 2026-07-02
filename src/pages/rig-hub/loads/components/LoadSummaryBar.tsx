import { useEffect, useState } from "react";
import { LoadItem } from "@/pages/rig-hub/loads/data";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";
import { computeTripAwareSolarW, getAcOverhead } from "@/lib/solarCapacity";

const LOADS_SUMMARY_KEY = "wc_load_summary_v1";

interface Props {
  dcLoads: LoadItem[];
  acLoads: LoadItem[];
  color: string;
  avgSunHours: number | null;
  voltage: string;
  autonomyDays?: number;
  /** Trip days from rig profile or wizard (2=weekend, 7=week, 365=full-time) */
  tripDays?: number;
}

function calcTotal(loads: LoadItem[]) {
  return loads
    .filter((l) => l.enabled)
    .reduce((sum, l) => sum + calcDailyWh(l), 0);
}

function calcPeak(loads: LoadItem[]) {
  return loads
    .filter((l) => l.enabled)
    .reduce((sum, l) => sum + l.watts * l.qty, 0);
}

// Detect loads that can't run simultaneously (high-wattage AC loads)
function detectConflicts(acLoads: LoadItem[]): string[] {
  const highWatt = acLoads
    .filter((l) => l.enabled && l.watts * l.qty >= 1000)
    .sort((a, b) => b.watts * b.qty - a.watts * a.qty);

  if (highWatt.length <= 1) return [];

  const conflicts: string[] = [];
  for (let i = 0; i < Math.min(highWatt.length, 3); i++) {
    for (let j = i + 1; j < Math.min(highWatt.length, 4); j++) {
      const combined = highWatt[i].watts * highWatt[i].qty + highWatt[j].watts * highWatt[j].qty;
      if (combined > 3500) {
        conflicts.push(`${highWatt[i].label} + ${highWatt[j].label} (${combined}W combined)`);
      }
    }
  }
  return conflicts.slice(0, 3);
}

export default function LoadSummaryBar({ dcLoads, acLoads, color, avgSunHours, voltage, autonomyDays = 2, tripDays }: Props) {
  const [showTripComparison, setShowTripComparison] = useState(false);

  const dcWh = calcTotal(dcLoads);
  const acWh = calcTotal(acLoads);

  // Apply AC overhead (DB-average inverter efficiency 91.6%) to AC loads
  const acOverhead = getAcOverhead();
  const totalWh = dcWh + (acWh * acOverhead);
  const totalKwh = totalWh / 1000;

  const dcPeakWatts = calcPeak(dcLoads);
  const acPeakWatts = calcPeak(acLoads);
  const peakWatts = dcPeakWatts + acPeakWatts;

  const conflictingLoads = detectConflicts(acLoads);

  const voltNum = parseInt(voltage || "12");
  const sunH = avgSunHours ?? 5;

  // Trip-aware solar using computeTripAwareSolarW — same formula as wizard
  // Default autonomyDays: weekend=1, week=2, full-time=2
  const effectiveTripDays = tripDays ?? 365; // default to full-time if not provided
  const effectiveAutonomyDays = autonomyDays;
  // Dummy batteryAh — only affects medium-trip path, which doesn't use it in the simplified formula
  const tripAwarePanelWatts = avgSunHours && avgSunHours > 0
    ? Math.ceil(computeTripAwareSolarW(totalWh, 200, voltNum, sunH, 0.80, effectiveTripDays, effectiveAutonomyDays) / 50) * 50
    : null;

  // Full-time reference (always sizes for 365-day continuous use)
  const fullTimePanelWatts = avgSunHours && avgSunHours > 0
    ? Math.ceil(computeTripAwareSolarW(totalWh, 200, voltNum, sunH, 0.80, 365, 2) / 50) * 50
    : null;

  const battAh = voltNum > 0 && totalWh > 0
    ? Math.ceil((totalWh * autonomyDays / 0.95 / voltNum) / 10) * 10
    : null;

  const enabledDc = dcLoads.filter((l) => l.enabled).length;
  const enabledAc = acLoads.filter((l) => l.enabled).length;
  const totalDc = dcLoads.length;
  const totalAc = acLoads.length;

  const allEnabled = [...dcLoads, ...acLoads].filter((l) => l.enabled);
  const topLoad = allEnabled.length > 0
    ? allEnabled.reduce((max, l) => (l.watts * l.qty > max.watts * max.qty ? l : max), allEnabled[0])
    : null;

  const tripLabel = effectiveTripDays <= 3 ? "Weekend" : effectiveTripDays <= 10 ? "Week" : "Full-time";
  const hasTripMode = tripDays != null && tripDays < 365;
  const solarSavingsW = (fullTimePanelWatts ?? 0) - (tripAwarePanelWatts ?? 0);
  const solarSavingsPct = fullTimePanelWatts ? Math.round((solarSavingsW / fullTimePanelWatts) * 100) : 0;

  // Write summary to localStorage for wire calc to read
  useEffect(() => {
    try {
      const summary = {
        totalDailyWh: totalWh,
        totalDailyWatts: totalWh / 24,
        peakWatts,
        acPeakWatts,
        dcPeakWatts,
        acDailyWh: acWh,
        dcDailyWh: dcWh,
        autonomyDays,
        avgSunHours: avgSunHours ?? 5,
        conflictingLoads,
        topLoadLabel: topLoad?.label ?? null,
        topLoadWatts: topLoad ? topLoad.watts * topLoad.qty : 0,
        topLoadType: topLoad?.type ?? null,
      };
      localStorage.setItem(LOADS_SUMMARY_KEY, JSON.stringify(summary));
    } catch { /* ignore */ }
  }, [totalWh, peakWatts, acPeakWatts, dcPeakWatts, acWh, dcWh, autonomyDays, avgSunHours, conflictingLoads, topLoad]);

  return (
    <div className="rounded-2xl p-6 bg-card border border-surface-border">
      <h3 className="text-sm font-bold text-ink mb-4 flex items-center gap-2">
        <div className="w-5 h-5 flex items-center justify-center">
          <i className="ri-bar-chart-line text-sm" style={{ color }} />
        </div>
        Load Summary
        <span className="text-[10px] text-ink-faint font-normal ml-1">(enabled loads only)</span>
      </h3>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <div className="bg-surface rounded-xl p-3 border border-surface-border">
          <p className="text-[10px] text-ink-faint uppercase tracking-wider mb-1">DC Loads</p>
          <p className="text-lg font-bold text-ink">{dcWh >= 1000 ? `${(dcWh / 1000).toFixed(2)}kWh` : `${Math.round(dcWh)}Wh`}</p>
          <p className="text-[10px] text-ink-faint">{enabledDc}/{totalDc} active</p>
        </div>
        <div className="bg-surface rounded-xl p-3 border border-surface-border">
          <p className="text-[10px] text-ink-faint uppercase tracking-wider mb-1">AC Loads</p>
          <p className="text-lg font-bold text-ink">{acWh >= 1000 ? `${(acWh / 1000).toFixed(2)}kWh` : `${Math.round(acWh)}Wh`}</p>
          <p className="text-[10px] text-ink-faint">{enabledAc}/{totalAc} active · +8% inverter loss</p>
        </div>
        <div className="bg-surface rounded-xl p-3 border border-surface-border">
          <p className="text-[10px] text-ink-faint uppercase tracking-wider mb-1">Total Daily</p>
          <p className="text-lg font-bold" style={{ color }}>{totalKwh >= 1 ? `${totalKwh.toFixed(2)}kWh` : `${Math.round(totalWh)}Wh`}</p>
          <p className="text-[10px] text-ink-faint">inc. AC overhead</p>
        </div>
        <div className="bg-surface rounded-xl p-3 border border-surface-border">
          <p className="text-[10px] text-ink-faint uppercase tracking-wider mb-1">Peak Draw</p>
          <p className="text-lg font-bold text-ink">{Math.round(peakWatts)}W</p>
          <p className="text-[10px] text-ink-faint">all loads on</p>
        </div>
      </div>

      {totalWh > 0 && (
        <>
          {/* Solar sizing — trip-aware vs full-time side by side */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
            {tripAwarePanelWatts !== null && (
              <div className="flex items-center gap-3 bg-surface rounded-xl p-3 border border-surface-border">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${color}20` }}>
                  <i className="ri-sun-line text-sm" style={{ color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[10px] text-ink-faint uppercase tracking-wider">
                      {hasTripMode ? `${tripLabel}-mode Solar` : "Suggested Solar"}
                    </p>
                    {hasTripMode && solarSavingsPct > 0 && (
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${color}15`, color }}>
                        {solarSavingsPct}% smaller
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-ink">{tripAwarePanelWatts}W minimum</p>
                  <p className="text-[10px] text-ink-faint">
                    {avgSunHours}h/day · 80% eff. · {hasTripMode ? `${tripLabel.toLowerCase()} trips` : "full-time"}
                  </p>
                </div>
              </div>
            )}
            {battAh !== null && (
              <div className="flex items-center gap-3 bg-surface rounded-xl p-3 border border-surface-border">
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${color}20` }}>
                  <i className="ri-battery-charge-line text-sm" style={{ color }} />
                </div>
                <div>
                  <p className="text-[10px] text-ink-faint uppercase tracking-wider">Suggested Battery</p>
                  <p className="text-sm font-bold text-ink">{battAh}Ah @ {voltNum}V</p>
                  <p className="text-[10px] text-ink-faint">{autonomyDays}d autonomy · 95% DoD (LiFePO4)</p>
                </div>
              </div>
            )}
          </div>

          {/* Trip vs full-time comparison toggle */}
          {hasTripMode && fullTimePanelWatts !== null && tripAwarePanelWatts !== null && (
            <div className="mb-3">
              <button
                onClick={() => setShowTripComparison((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left cursor-pointer transition-all hover:opacity-80"
                style={{ background: `${color}08`, border: `1px solid ${color}20` }}
              >
                <div className="flex items-center gap-2">
                  <i className="ri-scales-line text-xs" style={{ color }} />
                  <span className="text-[11px] font-bold" style={{ color }}>
                    Show me full-time sizing
                  </span>
                </div>
                <i className={`${showTripComparison ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color }} />
              </button>

              {showTripComparison && (
                <div className="mt-2 rounded-xl overflow-hidden border border-surface-border">
                  <table className="w-full text-[10px]">
                    <thead>
                      <tr style={{ background: "var(--color-surface)", borderBottom: "1px solid #e8e3da" }}>
                        <th className="text-left px-3 py-2 font-bold text-ink-faint">Mode</th>
                        <th className="text-right px-3 py-2 font-bold text-ink-faint">Solar W</th>
                        <th className="text-right px-3 py-2 font-bold text-ink-faint">vs full-time</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr style={{ borderBottom: "1px solid #e8e3da" }}>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-1.5">
                            <i className="ri-calendar-check-line text-[9px]" style={{ color }} />
                            <span className="font-bold" style={{ color }}>{tripLabel} (your trips)</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-bold" style={{ color }}>{tripAwarePanelWatts}W</td>
                        <td className="px-3 py-2 text-right">
                          <span className="font-bold text-[9px] px-1.5 py-0.5 rounded" style={{ background: `${color}12`, color }}>
                            -{solarSavingsPct}%
                          </span>
                        </td>
                      </tr>
                      <tr>
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-1.5">
                            <i className="ri-home-line text-[9px] text-ink-muted" />
                            <span className="font-medium text-ink-muted">Full-time off-grid</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-ink">{fullTimePanelWatts}W</td>
                        <td className="px-3 py-2 text-right">
                          <span className="text-[9px] text-ink-faint">baseline</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <div className="px-3 py-2" style={{ background: "var(--color-surface)", borderTop: "1px solid #e8e3da" }}>
                    <p className="text-[9px] text-ink-faint">
                      {tripLabel} sizing assumes you arrive full and return to a plug. Full-time sizing keeps you net-positive indefinitely.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Conflict warnings */}
      {conflictingLoads.length > 0 && (
        <div className="mt-3 rounded-xl p-3" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
          <p className="text-xs font-semibold mb-1.5 flex items-center gap-1.5" style={{ color: "var(--color-warning)" }}>
            <i className="ri-alert-line" />
            Cannot run simultaneously (inverter may be undersized):
          </p>
          <div className="space-y-0.5">
            {conflictingLoads.map((c, i) => (
              <p key={i} className="text-xs text-ink-muted">• {c}</p>
            ))}
          </div>
        </div>
      )}

      {/* Priority breakdown */}
      {totalWh > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2">
          {([
            { key: "critical", label: "Critical", icon: "ri-shield-check-line", color: "var(--color-danger)", bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)", border: "color-mix(in srgb, var(--color-danger) 20%, transparent)" },
            { key: "flexible", label: "Flexible", icon: "ri-settings-3-line", color: "var(--color-warning)", bg: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "color-mix(in srgb, var(--color-warning) 20%, transparent)" },
            { key: "opportunistic", label: "Opportunistic", icon: "ri-leaf-line", color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "color-mix(in srgb, var(--color-success) 20%, transparent)" },
          ] as const).map(({ key, label, icon, color: c, bg, border }) => {
            const allLoads = [...dcLoads, ...acLoads];
            const groupLoads = allLoads.filter((l) => l.enabled && (l.priority ?? "flexible") === key);
            const groupWh = groupLoads.reduce((s, l) => s + calcDailyWh(l), 0);
            return (
              <div key={key} className="rounded-xl p-2.5" style={{ background: bg, border: `1px solid ${border}` }}>
                <div className="flex items-center gap-1.5 mb-1">
                  <div className="w-4 h-4 flex items-center justify-center">
                    <i className={`${icon} text-xs`} style={{ color: c }} />
                  </div>
                  <span className="text-[10px] font-bold" style={{ color: c }}>{label}</span>
                </div>
                <p className="text-sm font-bold text-ink">
                  {groupWh >= 1000 ? `${(groupWh / 1000).toFixed(1)}kWh` : `${Math.round(groupWh)}Wh`}
                </p>
                <p className="text-[9px] text-ink-faint">{groupLoads.length} load{groupLoads.length !== 1 ? "s" : ""}</p>
              </div>
            );
          })}
        </div>
      )}

      {totalWh === 0 && (
        <p className="text-xs text-ink-faint text-center py-2">
          {(dcLoads.length + acLoads.length) > 0
            ? "Enable some loads above to see sizing recommendations."
            : "Add loads above to see sizing recommendations."}
        </p>
      )}
    </div>
  );
}
