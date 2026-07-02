/**
 * SolarGapAnalysis — shows actual solar production vs daily energy need
 *
 * Uses the full physics engine (computeArrayDerating) for every active solar array.
 * When 2+ arrays exist, applies topology mismatch via computeMultiArrayTopology.
 * Replaces the old flat 30% derate with real temperature, tilt, shading, and soiling losses.
 */

import { useMemo } from "react";
import type { AtomicInventory } from "@/lib/atomicComponents";
import {
  computeArrayDerating,
  computeMultiArrayTopology,
  type ArrayDeratingResult,
  type PanelTechnology,
} from "@/lib/solarEngine";

interface Props {
  inventory: AtomicInventory;
  systemVoltage: number;
  /** Daily energy consumption in Wh (from loads step) */
  dailyWh: number;
  /** Peak sun hours per day (from location profile) */
  sunHours: number;
  /** System type for context messaging */
  systemType?: string;
}

const PSH_SEASON_DEFAULTS: Record<string, number> = {
  summer: 6.0,
  autumn: 4.0,
  winter: 2.5,
  spring: 4.5,
};

export default function SolarGapAnalysis({ inventory, systemVoltage, dailyWh, sunHours, systemType }: Props) {
  const activeArrays = useMemo(
    () => (inventory.solarArrays ?? []).filter((a) => a.isActive !== false),
    [inventory.solarArrays],
  );
  const totalSolarW = activeArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
  const hasSolar = totalSolarW > 0;
  const hasDailyNeed = dailyWh > 0;

  // Compute per-array derating using full physics engine
  const arrayDeratings = useMemo(() => {
    if (!hasSolar) return [];
    return activeArrays.map((arr) => {
      return computeArrayDerating(
        {
          wattsPerPanel: arr.wattsPerPanel,
          qty: arr.qty,
          voc: arr.voc,
          vmp: arr.vmp,
          isc: arr.isc,
          imp: arr.imp,
          seriesCount: arr.seriesCount ?? 1,
          parallelCount: arr.parallelCount ?? 1,
          panelTechnology: (arr.panelTechnology ?? "perc") as PanelTechnology,
          mountType: arr.mountType ?? "standoff-brackets",
          tiltAngle: arr.tiltAngle,
          azimuth: arr.azimuth,
          shadeRisk: arr.shadeRisk ?? "light",
          soilingLevel: arr.soilingLevel ?? "average",
          panelAge: arr.panelAge ?? "new",
        },
        {
          systemType: systemType ?? "van",
          latitude: null,
          avgSunHours: sunHours,
          systemVoltage,
        },
      );
    });
  }, [activeArrays, sunHours, systemVoltage, systemType, hasSolar]);

  // Aggregate per-array results
  const aggregateDerating = useMemo(() => {
    if (arrayDeratings.length === 0) return null;
    if (arrayDeratings.length === 1) return arrayDeratings[0];

    const totalW = activeArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
    const totalRealisticKwh = arrayDeratings.reduce((s, d) => s + d.realisticKwh, 0);
    const weightedRetention = arrayDeratings.reduce((s, d, i) => {
      const w = activeArrays[i].wattsPerPanel * activeArrays[i].qty;
      return s + d.retainedPct * w;
    }, 0);
    return {
      realisticKwh: totalRealisticKwh,
      retainedPct: totalW > 0 ? weightedRetention / totalW : 1,
      panelTotalLossPct: totalW > 0 ? Math.round((1 - weightedRetention / totalW) * 100) : 0,
      instantPeakW: Math.round(totalW * (totalW > 0 ? weightedRetention / totalW : 1)),
      totalW,
      breakdown: arrayDeratings[0].breakdown,
    };
  }, [arrayDeratings, activeArrays]);

  // Compute topology mismatch when 2+ arrays exist
  const topologyMismatch = useMemo(() => {
    if (activeArrays.length < 2) return null;
    const a = activeArrays[0];
    const b = activeArrays[1];
    if (!a.vmp || !b.vmp) return null;

    const results = computeMultiArrayTopology(
      {
        stcVmp: a.vmp * (a.seriesCount ?? 1),
        stcImp: (a.imp ?? 0) * (a.parallelCount ?? 1),
        stcPmax: a.wattsPerPanel * a.qty,
        stcVoc: (a.voc ?? 0) * (a.seriesCount ?? 1),
        panelTechnology: (a.panelTechnology ?? "perc") as PanelTechnology,
        mountType: a.mountType,
      },
      {
        stcVmp: b.vmp * (b.seriesCount ?? 1),
        stcImp: (b.imp ?? 0) * (b.parallelCount ?? 1),
        stcPmax: b.wattsPerPanel * b.qty,
        stcVoc: (b.voc ?? 0) * (b.seriesCount ?? 1),
        panelTechnology: (b.panelTechnology ?? "perc") as PanelTechnology,
        mountType: b.mountType,
      },
      null,
      ["summer"],
      sunHours,
    );
    const result = results[0];
    if (!result) return null;
    return {
      parallelLoss: result.parallel.lossPct,
      seriesLoss: result.series.lossPct,
      bestSingle: result.bestOption,
      bestLossPct: result.bestLossPct,
      separateDailyWh: result.separate.dailyWh,
      bestDailyWh: result[result.bestOption].dailyWh,
    };
  }, [activeArrays, sunHours]);

  const { dailyProduction, coverage, gap, recommendation, averageDeratePct } = useMemo(() => {
    if (!hasSolar || !hasDailyNeed || !aggregateDerating) {
      return { dailyProduction: 0, coverage: 0, gap: 0, recommendation: null, averageDeratePct: 0 };
    }

    // Base daily production from per-array physics
    let dailyProduction = Math.round(aggregateDerating.realisticKwh * 1000);

    // Apply topology mismatch if applicable
    let mismatchApplied = false;
    if (topologyMismatch && topologyMismatch.bestLossPct > 0) {
      dailyProduction = Math.round(dailyProduction * (1 - topologyMismatch.bestLossPct / 100));
      mismatchApplied = true;
    }

    const coverage = dailyWh > 0 ? Math.round((dailyProduction / dailyWh) * 100) : 0;
    const gap = Math.max(0, dailyWh - dailyProduction);
    const averageDeratePct = aggregateDerating.panelTotalLossPct;

    let recommendation: string | null = null;
    if (coverage < 50) {
      recommendation = `You need ~${Math.ceil(gap / sunHours / (aggregateDerating.retainedPct) / 50) * 50}W more solar to cover your daily loads.`;
    } else if (coverage < 80) {
      recommendation = `Add ~${Math.ceil(gap / sunHours / (aggregateDerating.retainedPct) / 50) * 50}W portable panels or reduce loads by ${Math.round(gap)}Wh/day.`;
    } else if (coverage < 100) {
      recommendation = "Nearly there — a small portable panel or driving day will bridge the gap.";
    } else {
      recommendation = "Your solar covers your daily loads. Good sizing!";
    }

    return { dailyProduction, coverage, gap, recommendation, averageDeratePct };
  }, [hasSolar, hasDailyNeed, aggregateDerating, dailyWh, sunHours, topologyMismatch]);

  // Derate factors summary for display
  const derateFactors = useMemo(() => {
    if (!aggregateDerating) return "";
    const breakdown = aggregateDerating.breakdown;
    const topLosses = breakdown
      .filter((b) => b.val > 0 && !b.label.toLowerCase().includes("inverter") && !b.label.toLowerCase().includes("mppt"))
      .sort((a, b) => b.val - a.val)
      .slice(0, 3);
    return topLosses.map((b) => `${b.label}: ${Math.round(b.val)}%`).join(" · ");
  }, [aggregateDerating]);

  if (!hasDailyNeed) return null;

  const coverageColor = coverage >= 100 ? "var(--color-success)" : coverage >= 80 ? "var(--color-build)" : coverage >= 50 ? "var(--color-warning)" : "var(--color-danger)";
  const coverageBg = coverage >= 100 ? "color-mix(in srgb, var(--color-success) 8%, var(--color-surface))" : coverage >= 80 ? "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" : coverage >= 50 ? "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))" : "color-mix(in srgb, var(--color-danger) 8%, var(--color-surface))";
  const coverageBorder = coverage >= 100 ? "color-mix(in srgb, var(--color-success) 20%, var(--color-border))" : coverage >= 80 ? "color-mix(in srgb, var(--color-build) 20%, var(--color-border))" : coverage >= 50 ? "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" : "color-mix(in srgb, var(--color-danger) 20%, var(--color-border))";

  return (
    <div className="rounded-2xl border p-4 space-y-3" style={{ background: coverageBg, borderColor: coverageBorder }}>
      <div className="flex items-center gap-2">
        <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: `${coverageColor}15` }}>
          <i className="ri-sun-line text-xs" style={{ color: coverageColor }} />
        </div>
        <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Solar Gap Analysis</p>
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${coverageColor}15`, color: coverageColor }}>
          {coverage >= 100 ? "Covers loads" : coverage >= 80 ? "Nearly there" : coverage >= 50 ? "Needs more" : "Significant gap"}
        </span>
        {topologyMismatch && topologyMismatch.bestLossPct > 0 && (
          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-card))", color: "var(--color-warning)" }}>
            <i className="ri-links-line mr-0.5" />
            {topologyMismatch.bestLossPct.toFixed(1)}% mismatch
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg p-2.5" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <p className="text-[8px] font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--color-ink-faint)" }}>Daily Need</p>
          <p className="text-base font-black" style={{ color: "var(--color-ink)" }}>
            {dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(1)}kWh` : `${Math.round(dailyWh)}Wh`}
          </p>
          <p className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>{sunHours}h sun · {systemType ?? "rig"}</p>
        </div>
        <div className="rounded-lg p-2.5" style={{ background: "var(--color-card)", border: `1px solid ${coverageColor}30` }}>
          <p className="text-[8px] font-bold uppercase tracking-wider mb-0.5" style={{ color: coverageColor }}>Actual Production</p>
          <p className="text-base font-black" style={{ color: coverageColor }}>
            {dailyProduction >= 1000 ? `${(dailyProduction / 1000).toFixed(1)}kWh` : `${Math.round(dailyProduction)}Wh`}
          </p>
          <p className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
            {totalSolarW}W · {averageDeratePct}% real-world derate{derateFactors ? ` (${derateFactors})` : ""}
          </p>
        </div>
      </div>

      {/* Coverage bar */}
      {hasSolar && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-muted)" }}>Coverage</span>
            <span className="text-[9px] font-black" style={{ color: coverageColor }}>{coverage}%</span>
          </div>
          <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${Math.min(coverage, 100)}%`, background: coverageColor }}
            />
          </div>
        </div>
      )}

      {/* Recommendation */}
      {recommendation && (
        <div className="flex items-start gap-2 rounded-lg p-2.5" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <i className="ri-lightbulb-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-learn)" }} />
          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{recommendation}</p>
        </div>
      )}

      {/* Per-array derating summary */}
      {arrayDeratings.length > 1 && (
        <div className="rounded-lg p-2.5 space-y-1" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <p className="text-[8px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Per-array derating</p>
          {arrayDeratings.map((d, idx) => {
            const arr = activeArrays[idx];
            return (
              <div key={arr?.id ?? idx} className="flex items-center gap-2 text-[9px]">
                <span className="w-20 truncate font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                  {arr?.name ?? `Array ${idx + 1}`}
                </span>
                <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.round(d.retainedPct * 100)}%`,
                      background: d.retainedPct >= 0.75 ? "var(--color-success)" : d.retainedPct >= 0.6 ? "var(--color-warning)" : "var(--color-danger)",
                    }}
                  />
                </div>
                <span className="w-8 text-right font-bold" style={{ color: "var(--color-ink)" }}>
                  {Math.round(d.retainedPct * 100)}%
                </span>
                <span className="w-16 text-right" style={{ color: "var(--color-ink-faint)" }}>
                  {Math.round(d.realisticKwh * 1000)}Wh
                </span>
              </div>
            );
          })}
        </div>
      )}

      {!hasSolar && (
        <div className="flex items-start gap-2 rounded-lg p-2.5" style={{ background: "var(--color-card)", border: "1px solid var(--color-border)" }}>
          <i className="ri-sun-cloudy-line text-[10px] flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
          <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Add solar panels to see how much energy you&apos;ll generate vs your daily need of {dailyWh >= 1000 ? `${(dailyWh / 1000).toFixed(1)}kWh` : `${Math.round(dailyWh)}Wh`}.
          </p>
        </div>
      )}
    </div>
  );
}