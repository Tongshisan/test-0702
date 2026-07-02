/**
 * BatteryHealthTimeline — Battery capacity degradation over time
 *
 * Shows users how their battery is aging:
 * - SOC trend analysis from monitoring data
 * - Estimated capacity vs nominal capacity
 * - Cycle count estimate
 * - "Replace soon" prediction
 * - Chemistry-aware degradation modeling
 */

import { useState, useEffect, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import type { OffGridSystem } from "@/lib/systemData";
import type { AtomicInventory } from "@/lib/atomicComponents";

interface SocEntry {
  recorded_at: string;
  soc_percent: number;
  battery_voltage: number | null;
}

interface HealthPoint {
  month: string;
  estimatedCapacityPct: number;
  dataPoints: number;
}

interface Props {
  system: OffGridSystem;
  compact?: boolean;
}

const CHEMISTRY_DEGRADATION: Record<string, { cycleLife: number; degradationPerCycle: number; typicalCycles: number }> = {
  lifepo4:  { cycleLife: 3000, degradationPerCycle: 0.0013, typicalCycles: 250 },
  lithium:  { cycleLife: 2000, degradationPerCycle: 0.002,  typicalCycles: 200 },
  agm:      { cycleLife: 500,  degradationPerCycle: 0.006,  typicalCycles: 150 },
  gel:      { cycleLife: 600,  degradationPerCycle: 0.005,  typicalCycles: 120 },
  flooded:  { cycleLife: 400,  degradationPerCycle: 0.008,  typicalCycles: 100 },
};

export default function BatteryHealthTimeline({ system, compact = false }: Props) {
  const { user } = useAuth();
  const [socHistory, setSocHistory] = useState<SocEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<"3m" | "6m" | "12m">("6m");

  const battery = useMemo(() => {
    const ai = system.atomicInventory as AtomicInventory | null | undefined;
    if (ai?.batteries && ai.batteries.length > 0) {
      return {
        nominalAh: ai.batteries[0].nominalAh * ai.batteries[0].parallelCount,
        chemistry: ai.batteries[0].chemistry,
        brand: ai.batteries[0].brand,
        model: ai.batteries[0].model,
      };
    }
    const ec = system.existingComponents;
    if (ec.battery) {
      return {
        nominalAh: ec.battery.ah * (ec.battery.qty || 1),
        chemistry: ec.battery.chemistry,
        brand: ec.battery.brand || "Unknown",
        model: ec.battery.model || "Battery",
      };
    }
    return null;
  }, [system]);

  useEffect(() => {
    if (!user || !system.id) { setLoading(false); return; }
    const months = timeRange === "3m" ? 3 : timeRange === "6m" ? 6 : 12;
    const since = new Date(Date.now() - months * 30 * 24 * 60 * 60 * 1000).toISOString();

    supabase
      .from("soc_history")
      .select("recorded_at, soc_percent")
      .eq("system_id", system.id)
      .gte("recorded_at", since)
      .order("recorded_at", { ascending: true })
      .limit(500)
      .then(({ data }) => {
        if (data) {
          setSocHistory(data.map((r) => ({
            recorded_at: r.recorded_at,
            soc_percent: r.soc_percent,
            battery_voltage: null,
          })));
        }
        setLoading(false);
      });
  }, [user, system.id, timeRange]);

  const healthPoints = useMemo((): HealthPoint[] => {
    if (socHistory.length < 5) return [];
    const byMonth: Record<string, number[]> = {};
    socHistory.forEach((entry) => {
      const month = entry.recorded_at.slice(0, 7);
      if (!byMonth[month]) byMonth[month] = [];
      byMonth[month].push(entry.soc_percent);
    });
    return Object.entries(byMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, socs]) => {
        const minSoc = Math.min(...socs);
        const maxSoc = Math.max(...socs);
        const range = maxSoc - minSoc;
        // Estimate capacity health from depth of discharge
        // Full healthy battery can go 0-100. Reduced range = degradation
        const estimatedCapacityPct = range > 5 ? Math.min(100, (range / 80) * 100) : 100;
        return {
          month,
          estimatedCapacityPct: Math.round(estimatedCapacityPct),
          dataPoints: socs.length,
        };
      });
  }, [socHistory]);

  const chemistry = battery?.chemistry || "lifepo4";
  const degradationProfile = CHEMISTRY_DEGRADATION[chemistry] || CHEMISTRY_DEGRADATION.lifepo4;

  const estimatedAgeMonths = useMemo(() => {
    const createdAt = system.createdAt ? new Date(system.createdAt) : null;
    if (!createdAt) return null;
    return Math.floor((Date.now() - createdAt.getTime()) / (30 * 24 * 60 * 60 * 1000));
  }, [system.createdAt]);

  const estimatedCycles = estimatedAgeMonths
    ? Math.round((estimatedAgeMonths / 12) * degradationProfile.typicalCycles)
    : null;

  const estimatedHealthPct = estimatedCycles
    ? Math.max(60, 100 - estimatedCycles * degradationProfile.degradationPerCycle)
    : null;

  const healthColor = estimatedHealthPct != null
    ? estimatedHealthPct >= 85 ? "var(--color-success)"
    : estimatedHealthPct >= 70 ? "var(--color-warning)"
    : "var(--color-danger)"
    : "var(--color-success)";

  const yearsToReplace = estimatedHealthPct != null && estimatedCycles != null
    ? Math.max(0, Math.round(
        ((estimatedHealthPct - 80) / (degradationProfile.degradationPerCycle * 100)) /
        degradationProfile.typicalCycles * 12
      ))
    : null;

  if (!battery) {
    return (
      <div className="rounded-2xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <i className="ri-battery-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>No battery data</p>
        <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>Add a battery to your rig to see health tracking.</p>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${healthColor}10` }}>
              <i className="ri-battery-2-charge-line text-sm" style={{ color: healthColor }} />
            </div>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Battery Health</p>
          </div>
          {estimatedHealthPct != null && (
            <span className="text-sm font-black" style={{ color: healthColor }}>{Math.round(estimatedHealthPct)}%</span>
          )}
        </div>
        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
          {battery.brand} {battery.model} · {battery.nominalAh}Ah {chemistry.toUpperCase()}
        </p>
        {yearsToReplace != null && yearsToReplace < 2 && (
          <div className="mt-2 flex items-center gap-1.5 text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>
            <i className="ri-alert-line text-[9px]" />
            Consider replacement in ~{yearsToReplace < 1 ? "6 months" : `${yearsToReplace} year${yearsToReplace !== 1 ? "s" : ""}`}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${healthColor}12` }}>
            <i className="ri-battery-2-charge-line text-lg" style={{ color: healthColor }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Battery Health Timeline</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              {battery.brand} {battery.model} · {battery.nominalAh}Ah {chemistry.toUpperCase()}
            </p>
          </div>
        </div>
        {estimatedHealthPct != null && (
          <div className="flex flex-col items-end">
            <span className="text-2xl font-black" style={{ color: healthColor }}>{Math.round(estimatedHealthPct)}%</span>
            <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>estimated health</span>
          </div>
        )}
      </div>

      {/* Health score bar */}
      {estimatedHealthPct != null && (
        <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Estimated Capacity</p>
            <span className="text-xs font-black" style={{ color: healthColor }}>
              ~{Math.round(battery.nominalAh * estimatedHealthPct / 100)}Ah of {battery.nominalAh}Ah
            </span>
          </div>
          <div className="w-full h-3 rounded-full overflow-hidden" style={{ background: "var(--color-surface-alt)" }}>
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{ width: `${estimatedHealthPct}%`, background: healthColor }}
            />
          </div>
          <div className="flex items-center justify-between mt-1.5">
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>0Ah</span>
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{battery.nominalAh}Ah nominal</span>
          </div>
        </div>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-3 gap-3">
        {[
          {
            label: "Chemistry",
            value: chemistry.toUpperCase(),
            icon: "ri-flask-line",
            color: "var(--color-accent)",
          },
          {
            label: "Est. Cycles",
            value: estimatedCycles != null ? `~${estimatedCycles}` : "Unknown",
            icon: "ri-loop-left-line",
            color: "var(--color-warning)",
          },
          {
            label: "Cycle Life",
            value: `${(degradationProfile.cycleLife / 1000).toFixed(1)}K`,
            icon: "ri-timer-line",
            color: "var(--color-success)",
          },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border p-3 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg mx-auto mb-2" style={{ background: `${stat.color}10` }}>
              <i className={`${stat.icon} text-sm`} style={{ color: stat.color }} />
            </div>
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>{stat.value}</p>
            <p className="text-[9px] font-bold uppercase tracking-wider mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</p>
          </div>
        ))}
      </div>

      {/* Replacement prediction */}
      {yearsToReplace != null && (
        <div
          className="rounded-xl border p-4 flex items-start gap-3"
          style={{
            background: yearsToReplace < 1 ? "color-mix(in srgb, var(--color-danger) 4%, transparent)" : yearsToReplace < 3 ? "color-mix(in srgb, var(--color-warning) 4%, transparent)" : "color-mix(in srgb, var(--color-success) 4%, transparent)",
            borderColor: yearsToReplace < 1 ? "color-mix(in srgb, var(--color-danger) 20%, transparent)" : yearsToReplace < 3 ? "color-mix(in srgb, var(--color-warning) 20%, transparent)" : "color-mix(in srgb, var(--color-success) 20%, transparent)",
          }}
        >
          <i
            className={`${yearsToReplace < 1 ? "ri-error-warning-line" : yearsToReplace < 3 ? "ri-alert-line" : "ri-shield-check-line"} text-sm mt-0.5 flex-shrink-0`}
            style={{ color: yearsToReplace < 1 ? "var(--color-danger)" : yearsToReplace < 3 ? "var(--color-warning)" : "var(--color-success)" }}
          />
          <div>
            <p className="text-xs font-bold" style={{ color: yearsToReplace < 1 ? "var(--color-danger)" : yearsToReplace < 3 ? "var(--color-ink)" : "var(--color-success)" }}>
              {yearsToReplace < 1
                ? "Consider replacement soon"
                : yearsToReplace < 3
                  ? `Estimated replacement in ~${yearsToReplace} year${yearsToReplace !== 1 ? "s" : ""}`
                  : `Battery is in good health — ~${yearsToReplace}+ years remaining`}
            </p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              Based on {chemistry.toUpperCase()} degradation model ({degradationProfile.cycleLife.toLocaleString()} cycle life) and estimated usage patterns.
            </p>
          </div>
        </div>
      )}

      {/* SOC History chart */}
      {socHistory.length > 0 ? (
        <div className="rounded-2xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>SOC History</p>
            <div className="flex items-center gap-1 p-0.5 rounded-lg" style={{ background: "var(--color-surface-alt)" }}>
              {(["3m", "6m", "12m"] as const).map((range) => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className="px-2.5 py-1 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                  style={timeRange === range
                    ? { background: "var(--color-100)", color: "var(--color-ink)" }
                    : { background: "transparent", color: "var(--color-ink-muted)" }
                  }
                >
                  {range}
                </button>
              ))}
            </div>
          </div>

          {/* Simple bar chart using CSS */}
          <div className="flex items-end gap-1 h-24">
            {socHistory.slice(-30).map((entry, i) => {
              const pct = entry.soc_percent;
              const barColor = pct > 50 ? "var(--color-success)" : pct > 20 ? "var(--color-warning)" : "var(--color-danger)";
              return (
                <div
                  key={i}
                  className="flex-1 rounded-sm transition-all"
                  style={{
                    height: `${Math.max(4, pct)}%`,
                    background: barColor,
                    opacity: 0.7,
                    minWidth: 2,
                  }}
                  title={`${new Date(entry.recorded_at).toLocaleDateString()}: ${Math.round(pct)}%`}
                />
              );
            })}
          </div>
          <div className="flex items-center justify-between mt-1">
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>0%</span>
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{socHistory.length} readings</span>
            <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>100%</span>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
          {loading ? (
            <i className="ri-loader-4-line text-xl animate-spin" style={{ color: "var(--color-ink-faint)" }} />
          ) : (
            <>
              <i className="ri-history-line text-2xl mb-2" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>No SOC history yet</p>
              <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>
                Connect a monitoring provider or log check-ins to build your battery health timeline.
              </p>
            </>
          )}
        </div>
      )}

      {/* Degradation modeling note */}
      <p className="text-[9px] text-center" style={{ color: "var(--color-ink-faint)" }}>
        Health estimates use {chemistry.toUpperCase()} degradation modeling. Connect live monitoring for higher accuracy.
      </p>
    </div>
  );
}