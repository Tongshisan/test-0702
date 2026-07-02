/**
 * LoadSheddingAdvisor
 *
 * When projected SOC drops below threshold, suggest which flexible/
 * opportunistic loads to drop to extend autonomy.
 *
 * Turns Load Planner from a planner into an operational companion.
 */

import { useState, useMemo } from "react";
import {
  LoadItem,
  LoadPriority,
  SavedLoadProfile,
} from "@/pages/rig-hub/loads/data";
import { calcDailyWh } from "@/pages/rig-hub/loads/lib/concurrentWarnings";

interface SheddingSuggestion {
  loadId: string;
  label: string;
  icon: string;
  currentWh: number;
  savedWh: number;
  priority: LoadPriority;
  category: string;
  impact: "high" | "medium" | "low";
  reason: string;
}

interface Props {
  profile: SavedLoadProfile;
  color: string;
  currentSoc?: number;
  targetSoc?: number;
  batteryAh: number;
  voltage: number;
  solarWatts?: number;
  avgSunHours?: number | null;
  onToggleLoad: (loadId: string, enabled: boolean) => void;
}

function computeProjectedSoc(
  dcLoads: LoadItem[],
  acLoads: LoadItem[],
  batteryAh: number,
  voltage: number,
  solarWatts: number,
  avgSunHours: number | null,
): number {
  const batteryWh = batteryAh * voltage;
  if (batteryWh <= 0) return 100;

  const totalLoadWh = [...dcLoads, ...acLoads]
    .filter((l) => l.enabled)
    .reduce((s, l) => s + calcDailyWh(l), 0);

  const solarWh = (solarWatts || 0) * (avgSunHours ?? 4);
  const netWh = solarWh - totalLoadWh;
  const socDelta = (netWh / batteryWh) * 100;

  // Start from 100% (fully charged morning), apply delta
  return Math.max(0, Math.min(100, 100 + socDelta));
}

function generateSheddingSuggestions(
  dcLoads: LoadItem[],
  acLoads: LoadItem[],
  currentSoc: number,
  targetSoc: number,
  batteryAh: number,
  voltage: number,
): SheddingSuggestion[] {
  const allLoads = [...dcLoads, ...acLoads].filter((l) => l.enabled);
  const batteryWh = batteryAh * voltage;
  const socGap = targetSoc - currentSoc; // How much SOC we need to recover
  const whGap = (socGap / 100) * batteryWh;

  const suggestions: SheddingSuggestion[] = [];

  for (const load of allLoads) {
    const loadWh = calcDailyWh(load);
    const priority = load.priority ?? "flexible";

    // Never suggest shedding critical loads
    if (priority === "critical") continue;

    let impact: "high" | "medium" | "low";
    let reason: string;

    if (priority === "opportunistic") {
      impact = loadWh > whGap * 0.3 ? "high" : "medium";
      reason = "Opportunistic load — can be deferred to when SOC recovers";
    } else {
      // flexible
      impact = loadWh > whGap * 0.2 ? "high" : "medium";
      reason = "Flexible load — reduce hours or turn off to extend autonomy";
    }

    // High-draw loads in cooking group are prime candidates
    if (load.concurrentGroup === "cooking" && load.watts > 1000) {
      impact = "high";
      reason = "High-draw cooking load — biggest impact per hour shed";
    }

    // Climate loads are good candidates in extreme weather
    if (load.concurrentGroup === "climate" && load.watts > 500) {
      impact = "high";
      reason = "High-draw climate load — consider alternatives (blankets, fans)";
    }

    suggestions.push({
      loadId: load.id,
      label: load.label,
      icon: load.icon,
      currentWh: loadWh,
      savedWh: loadWh,
      priority,
      category: load.category,
      impact,
      reason,
    });
  }

  // Sort by impact (high first) then by savedWh (most savings first)
  return suggestions.sort((a, b) => {
    const impactOrder = { high: 0, medium: 1, low: 2 };
    if (impactOrder[a.impact] !== impactOrder[b.impact]) {
      return impactOrder[a.impact] - impactOrder[b.impact];
    }
    return b.savedWh - a.savedWh;
  });
}

export default function LoadSheddingAdvisor({
  profile,
  color,
  currentSoc: currentSocProp,
  targetSoc: targetSocProp,
  batteryAh,
  voltage,
  solarWatts = 0,
  avgSunHours = null,
  onToggleLoad,
}: Props) {
  const computedSoc = useMemo(
    () => computeProjectedSoc(profile.dcLoads, profile.acLoads, batteryAh, voltage, solarWatts, avgSunHours),
    [profile, batteryAh, voltage, solarWatts, avgSunHours]
  );
  const currentSoc = currentSocProp ?? computedSoc;
  const targetSoc = targetSocProp ?? Math.max(20, currentSoc - 15);

  const [appliedSheds, setAppliedSheds] = useState<Set<string>>(new Set());
  const [showAll, setShowAll] = useState(false);

  const suggestions = useMemo(
    () => generateSheddingSuggestions(profile.dcLoads, profile.acLoads, currentSoc, targetSoc, batteryAh, voltage),
    [profile, currentSoc, targetSoc, batteryAh, voltage]
  );

  const totalSavings = useMemo(() => {
    return suggestions
      .filter((s) => appliedSheds.has(s.loadId))
      .reduce((sum, s) => sum + s.savedWh, 0);
  }, [suggestions, appliedSheds]);

  const batteryWh = batteryAh * voltage;
  const socRecovery = totalSavings > 0 ? (totalSavings / batteryWh) * 100 : 0;
  const projectedSoc = Math.min(100, currentSoc + socRecovery);

  const handleShed = (suggestion: SheddingSuggestion) => {
    if (appliedSheds.has(suggestion.loadId)) {
      // Re-enable
      onToggleLoad(suggestion.loadId, true);
      setAppliedSheds((prev) => {
        const next = new Set(prev);
        next.delete(suggestion.loadId);
        return next;
      });
    } else {
      // Shed
      onToggleLoad(suggestion.loadId, false);
      setAppliedSheds((prev) => new Set(prev).add(suggestion.loadId));
    }
  };

  const handleShedAll = () => {
    for (const suggestion of suggestions) {
      if (!appliedSheds.has(suggestion.loadId)) {
        onToggleLoad(suggestion.loadId, false);
      }
    }
    setAppliedSheds(new Set(suggestions.map((s) => s.loadId)));
  };

  const handleRestoreAll = () => {
    for (const loadId of appliedSheds) {
      onToggleLoad(loadId, true);
    }
    setAppliedSheds(new Set());
  };

  const visibleSuggestions = showAll ? suggestions : suggestions.slice(0, 5);

  if (suggestions.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        {/* Math transparency */}
        <div className="flex flex-wrap items-center gap-2 px-4 py-3 rounded-xl bg-surface-subtle border border-surface-border">
          <span className="text-[10px] font-semibold text-ink-muted"><i className="ri-information-line mr-1 text-[#e8a020]" />Based on:</span>
          <span className="text-[10px] text-ink-muted bg-[var(--color-card)] border border-surface-border px-2 py-0.5 rounded-lg">{batteryAh}Ah × {voltage}V = {((batteryAh * voltage) / 1000).toFixed(1)}kWh</span>
          <span className="text-[10px] text-ink-muted bg-[var(--color-card)] border border-surface-border px-2 py-0.5 rounded-lg">{solarWatts}W solar × {avgSunHours ?? 0}h</span>
        </div>
        <div className="flex flex-col items-center justify-center py-12 text-center">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl border mb-4" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
            <i className="ri-check-line text-xl" style={{ color: "var(--color-success)" }} />
          </div>
          <p className="text-sm font-semibold text-ink mb-1">No shedding needed</p>
          <p className="text-xs text-ink-muted max-w-sm">
            Your current SOC is healthy and all loads are critical or well within your battery capacity.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Math transparency banner */}
      <div className="flex flex-wrap items-center gap-2 px-4 py-3 rounded-xl bg-surface-subtle border border-surface-border">
        <span className="text-[10px] font-semibold text-ink-muted">
          <i className="ri-information-line mr-1 text-[#e8a020]" />Based on:
        </span>
        <span className="text-[10px] text-ink-muted bg-[var(--color-card)] border border-surface-border px-2 py-0.5 rounded-lg">
          {batteryAh}Ah × {voltage}V = {((batteryAh * voltage) / 1000).toFixed(1)}kWh
        </span>
        <span className="text-[10px] text-ink-muted bg-[var(--color-card)] border border-surface-border px-2 py-0.5 rounded-lg">
          {solarWatts}W solar × {avgSunHours ?? 0}h = {Math.round((solarWatts ?? 0) * (avgSunHours ?? 0) * 0.75)}Wh generated
        </span>
        <span className="text-[10px] text-ink-muted bg-[var(--color-card)] border border-surface-border px-2 py-0.5 rounded-lg">
          {Math.round([...profile.dcLoads, ...profile.acLoads].filter(l => l.enabled).reduce((s, l) => s + calcDailyWh(l), 0))}Wh consumed
        </span>
        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border`} style={
          (solarWatts ?? 0) * (avgSunHours ?? 0) * 0.75 >= [...profile.dcLoads, ...profile.acLoads].filter(l => l.enabled).reduce((s, l) => s + calcDailyWh(l), 0)
            ? { background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)", color: "var(--color-success)" }
            : { background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)", color: "var(--color-warning)" }
        }>
          Net: {Math.round((solarWatts ?? 0) * (avgSunHours ?? 0) * 0.75 - [...profile.dcLoads, ...profile.acLoads].filter(l => l.enabled).reduce((s, l) => s + calcDailyWh(l), 0))}Wh
        </span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 mb-0.5">
            <i className="ri-scissors-line text-sm" style={{ color }} />
            <h2 className="text-sm font-bold text-ink">Load Shedding Advisor</h2>
          </div>
          <p className="text-xs text-ink-muted">
            Projected end-of-day SOC: {currentSoc.toFixed(0)}% · Target: {targetSoc}%
          </p>
        </div>
        {appliedSheds.size > 0 && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
            <i className="ri-check-line text-xs" style={{ color: "var(--color-success)" }} />
            <span className="text-xs" style={{ color: "var(--color-success)" }}>
              {appliedSheds.size} load{appliedSheds.size !== 1 ? "s" : ""} shed · +{socRecovery.toFixed(1)}% SOC
            </span>
          </div>
        )}
      </div>

      {/* Impact summary */}
      {appliedSheds.size > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          <div className="rounded-xl p-3 border border-surface-border bg-[var(--color-card)]">
            <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider mb-1">Energy Saved</p>
            <p className="text-lg font-bold text-[var(--color-success)]">
              {totalSavings >= 1000 ? `${(totalSavings / 1000).toFixed(1)}kWh` : `${Math.round(totalSavings)}Wh`}
            </p>
            <p className="text-[10px] text-ink-faint">Per day</p>
          </div>
          <div className="rounded-xl p-3 border border-surface-border bg-[var(--color-card)]">
            <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider mb-1">SOC Recovery</p>
            <p className="text-lg font-bold text-[var(--color-success)]">+{socRecovery.toFixed(1)}%</p>
            <p className="text-[10px] text-ink-faint">Projected: {projectedSoc.toFixed(0)}%</p>
          </div>
          <div className="rounded-xl p-3 border border-surface-border bg-[var(--color-card)]">
            <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider mb-1">Autonomy Gain</p>
            <p className="text-lg font-bold text-ink">
              {totalSavings > 0 && batteryWh > 0
                ? `+${(totalSavings / (batteryWh * 0.01)).toFixed(1)}h`
                : "0h"}
            </p>
            <p className="text-[10px] text-ink-faint">Extra runtime</p>
          </div>
        </div>
      )}

      {/* Bulk actions */}
      <div className="flex gap-2">
        <button
          onClick={handleShedAll}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
          style={{ borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)", color: "var(--color-danger)", background: "color-mix(in srgb, var(--color-danger) 6%, transparent)" }}
        >
          <i className="ri-scissors-line text-xs" />
          Shed All Flexible
        </button>
        {appliedSheds.size > 0 && (
          <button
            onClick={handleRestoreAll}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border border-surface-border text-ink-muted hover:text-ink transition-all cursor-pointer whitespace-nowrap"
          >
            <i className="ri-restart-line text-xs" />
            Restore All
          </button>
        )}
      </div>

      {/* Suggestions list */}
      <div className="border border-surface-border rounded-xl overflow-hidden bg-[var(--color-card)]">
        <div className="px-4 py-3 border-b border-surface-border bg-surface-subtle">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold text-ink-faint uppercase tracking-wider">
              Suggested Loads to Shed ({suggestions.length} total)
            </p>
            {suggestions.length > 5 && (
              <button
                onClick={() => setShowAll((v) => !v)}
                className="text-[10px] text-ink-muted hover:text-ink transition-colors cursor-pointer"
              >
                {showAll ? "Show less" : `Show all ${suggestions.length}`}
              </button>
            )}
          </div>
        </div>

        {visibleSuggestions.map((suggestion) => {
          const isShed = appliedSheds.has(suggestion.loadId);
          const impactColors = {
            high: { bg: "#ef4444", light: "#fef2f2", border: "#fecaca", text: "#dc2626" },
            medium: { bg: "#f59e0b", light: "#fffbeb", border: "#fde68a", text: "#d97706" },
            low: { bg: "#10b981", light: "#f0fdf4", border: "#bbf7d0", text: "#059669" },
          };
          const ic = impactColors[suggestion.impact];

          return (
            <div
              key={suggestion.loadId}
              className={`flex items-center gap-3 px-4 py-3 border-b border-[var(--color-surface-border)] transition-colors ${
                isShed ? "opacity-50 bg-[var(--color-surface)]" : "hover:bg-[var(--color-surface)]"
              }`}
            >
              {/* Impact indicator */}
              <div className="w-1 h-8 rounded-full flex-shrink-0" style={{ backgroundColor: ic.bg }} />

              {/* Load info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <i className={`${suggestion.icon} text-[10px]`} style={{ color: ic.bg }} />
                  <span className={`text-xs font-semibold truncate ${isShed ? "text-ink-faint line-through" : "text-ink"}`}>
                    {suggestion.label}
                  </span>
                  <span className="text-[9px] text-ink-faint px-1.5 py-0.5 rounded-full bg-surface-muted">{suggestion.priority}</span>
                </div>
                <p className="text-[10px] text-ink-muted mt-0.5">{suggestion.reason}</p>
              </div>

              {/* Savings */}
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="text-[10px] text-ink-muted">
                  {suggestion.savedWh >= 1000
                    ? `${(suggestion.savedWh / 1000).toFixed(1)}kWh`
                    : `${Math.round(suggestion.savedWh)}Wh`}
                </span>
                <button
                  onClick={() => handleShed(suggestion)}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    isShed
                      ? "border border-surface-border text-ink-muted hover:text-ink"
                      : "text-white hover:opacity-90"
                  }`}
                  style={isShed ? {} : { backgroundColor: ic.bg }}
                >
                  {isShed ? (
                    <><i className="ri-restart-line" />Restore</>
                  ) : (
                    <><i className="ri-scissors-line" />Shed</>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Insight */}
      {projectedSoc < targetSoc && appliedSheds.size > 0 && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
          <i className="ri-error-warning-line text-xs mt-0.5" style={{ color: "var(--color-warning)" }} />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>Still below target</p>
            <p className="text-[11px]" style={{ color: "var(--color-warning)" }}>
              Even with {appliedSheds.size} loads shed, projected SOC is {projectedSoc.toFixed(0)}% vs {targetSoc}% target.
              Consider also reducing hours on remaining flexible loads, or adding solar/battery capacity.
            </p>
          </div>
        </div>
      )}

      {projectedSoc >= targetSoc && appliedSheds.size > 0 && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl border" style={{ background: "color-mix(in srgb, var(--color-success) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
          <i className="ri-check-line text-xs mt-0.5" style={{ color: "var(--color-success)" }} />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>Target reached</p>
            <p className="text-[11px]" style={{ color: "var(--color-success)" }}>
              With {appliedSheds.size} loads shed, projected SOC recovers to {projectedSoc.toFixed(0)}%.
              Your system can handle the remaining critical loads safely.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}