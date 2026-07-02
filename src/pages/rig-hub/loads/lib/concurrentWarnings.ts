import { LoadItem } from "@/pages/rig-hub/loads/data";

export interface ConcurrentWarning {
  loads: string[];        // load labels involved
  combinedWatts: number;
  peakWatts: number;
  type: "inverter" | "battery";
  threshold: number;
  severity: "warning" | "error";
  message: string;
}

/**
 * Detect concurrent load conflicts.
 * Checks all enabled AC loads (which go through the inverter) for combined peak draw.
 * Also checks DC loads for combined peak draw vs battery max discharge.
 */
export function detectConcurrentWarnings(
  dcLoads: LoadItem[],
  acLoads: LoadItem[],
  inverterWatts: number | null,
  batteryMaxDischargeWatts: number | null,
): ConcurrentWarning[] {
  const warnings: ConcurrentWarning[] = [];

  // ── AC loads vs inverter ──────────────────────────────────────────────────
  if (inverterWatts && inverterWatts > 0) {
    const enabledAc = acLoads.filter((l) => l.enabled);
    // Find high-draw cooking loads that are likely to run simultaneously
    const cookingLoads = enabledAc.filter((l) => l.concurrentGroup === "cooking");
    if (cookingLoads.length >= 2) {
      // Check all pairs
      for (let i = 0; i < cookingLoads.length; i++) {
        for (let j = i + 1; j < cookingLoads.length; j++) {
          const a = cookingLoads[i];
          const b = cookingLoads[j];
          const combinedPeak = (a.peakWatts ?? a.watts) + (b.peakWatts ?? b.watts);
          const combinedRunning = a.watts + b.watts;
          if (combinedPeak > inverterWatts) {
            warnings.push({
              loads: [a.label, b.label],
              combinedWatts: combinedRunning,
              peakWatts: combinedPeak,
              type: "inverter",
              threshold: inverterWatts,
              severity: combinedPeak > inverterWatts * 1.5 ? "error" : "warning",
              message: `${a.label} + ${b.label} = ${combinedPeak.toLocaleString()}W peak — exceeds your ${inverterWatts.toLocaleString()}W inverter`,
            });
          }
        }
      }
    }

    // Check total AC load vs inverter
    const totalAcPeak = enabledAc.reduce((s, l) => s + (l.peakWatts ?? l.watts), 0);
    const totalAcRunning = enabledAc.reduce((s, l) => s + l.watts, 0);
    if (totalAcPeak > inverterWatts && cookingLoads.length < 2) {
      // Only add if not already covered by pair warnings
      warnings.push({
        loads: enabledAc.map((l) => l.label),
        combinedWatts: totalAcRunning,
        peakWatts: totalAcPeak,
        type: "inverter",
        threshold: inverterWatts,
        severity: totalAcPeak > inverterWatts * 1.5 ? "error" : "warning",
        message: `Total AC peak draw ${totalAcPeak.toLocaleString()}W may exceed your ${inverterWatts.toLocaleString()}W inverter`,
      });
    }
  }

  // ── DC loads vs battery max discharge ────────────────────────────────────
  if (batteryMaxDischargeWatts && batteryMaxDischargeWatts > 0) {
    const enabledDc = dcLoads.filter((l) => l.enabled);
    const totalDcPeak = enabledDc.reduce((s, l) => s + (l.peakWatts ?? l.watts), 0);
    const totalDcRunning = enabledDc.reduce((s, l) => s + l.watts, 0);
    if (totalDcPeak > batteryMaxDischargeWatts) {
      warnings.push({
        loads: enabledDc.filter((l) => (l.peakWatts ?? l.watts) > 100).map((l) => l.label),
        combinedWatts: totalDcRunning,
        peakWatts: totalDcPeak,
        type: "battery",
        threshold: batteryMaxDischargeWatts,
        severity: totalDcPeak > batteryMaxDischargeWatts * 1.3 ? "error" : "warning",
        message: `DC peak draw ${totalDcPeak.toLocaleString()}W may exceed battery max discharge (${batteryMaxDischargeWatts.toLocaleString()}W)`,
      });
    }
  }

  return warnings;
}

/**
 * Get the worst-case simultaneous peak draw for AC loads (for inverter sizing).
 * Used in the Component Wizard.
 */
export function getWorstCasePeakWatts(acLoads: LoadItem[]): number {
  return acLoads
    .filter((l) => l.enabled)
    .reduce((s, l) => s + (l.peakWatts ?? l.watts), 0);
}

/**
 * Find concurrent group conflicts — loads in the same group that would exceed inverter capacity.
 * Returns groups where the combined peak draw exceeds the threshold.
 */
export function findConcurrentGroupConflicts(
  acLoads: LoadItem[],
  inverterWatts: number,
): Array<{
  group: string;
  loads: LoadItem[];
  combinedPeak: number;
  combinedContinuous: number;
}> {
  const enabled = acLoads.filter((l) => l.enabled && l.concurrentGroup);
  const byGroup = new Map<string, LoadItem[]>();

  for (const load of enabled) {
    const g = load.concurrentGroup!;
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g)!.push(load);
  }

  const conflicts: Array<{
    group: string;
    loads: LoadItem[];
    combinedPeak: number;
    combinedContinuous: number;
  }> = [];

  for (const [group, loads] of byGroup) {
    if (loads.length < 2) continue;
    const combinedPeak = loads.reduce((s, l) => s + (l.peakWatts ?? l.watts) * l.qty, 0);
    const combinedContinuous = loads.reduce((s, l) => s + (l.continuousWatts ?? l.watts) * l.qty, 0);
    if (combinedPeak > inverterWatts) {
      conflicts.push({ group, loads, combinedPeak, combinedContinuous });
    }
  }

  return conflicts.sort((a, b) => b.combinedPeak - a.combinedPeak);
}

/**
 * Check if critical loads would be affected by a load shedding decision.
 * Returns critical loads that share a concurrent group with flexible loads.
 */
export function findCriticalAtRisk(acLoads: LoadItem[]): LoadItem[] {
  const enabled = acLoads.filter((l) => l.enabled);
  const critical = enabled.filter((l) => l.priority === "critical");
  const flexible = enabled.filter((l) => l.priority === "flexible");

  const atRisk = new Set<string>();
  for (const c of critical) {
    if (!c.concurrentGroup) continue;
    for (const f of flexible) {
      if (f.concurrentGroup === c.concurrentGroup) {
        atRisk.add(c.id);
      }
    }
  }

  return critical.filter((l) => atRisk.has(l.id));
}

/**
 * Calculate effective daily Wh for a load item, accounting for usage mode.
 */
export function calcDailyWh(load: LoadItem): number {
  if (!load.enabled) return 0;
  const effectiveCycle = load.loadCycle ?? 1;
  if (load.usageMode === "cyclic" && load.cycleCount && load.cycleDurationMinutes) {
    const hoursPerDay = (load.cycleCount * load.cycleDurationMinutes) / 60;
    return load.watts * hoursPerDay * load.qty * effectiveCycle;
  }
  return load.watts * load.hoursPerDay * load.qty * effectiveCycle;
}

/**
 * Get effective hoursPerDay for a cyclic load (for display purposes).
 */
export function getEffectiveHours(load: LoadItem): number {
  if (load.usageMode === "cyclic" && load.cycleCount && load.cycleDurationMinutes) {
    return (load.cycleCount * load.cycleDurationMinutes) / 60;
  }
  return load.hoursPerDay;
}
