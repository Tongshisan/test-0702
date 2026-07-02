import { useState } from "react";
import type { TripViabilityResult, ViabilityRecommendation } from "@/lib/tripViability";
import { getStatusColor, getStatusLabel } from "@/lib/tripViability";

interface TripViabilityPanelProps {
  result: TripViabilityResult | null;
  isCalculating: boolean;
}

function BatteryBar({ soc, status, label }: { soc: number; status: string; label: string }) {
  const color = getStatusColor(status as TripViabilityResult["stops"][0]["status"]);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>{label}</span>
        <span className="text-[10px] font-black" style={{ color }}>{soc}%</span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${Math.max(0, Math.min(100, soc))}%`,
            background: color,
          }}
        />
      </div>
    </div>
  );
}

function RecommendationCard({ rec, index }: { rec: ViabilityRecommendation; index: number }) {
  const [expanded, setExpanded] = useState(false);

  const typeIcons: Record<string, string> = {
    add_panel: "ri-sun-line",
    add_battery: "ri-battery-charge-line",
    add_dcdc: "ri-flashlight-line",
    reduce_nights: "ri-time-line",
    add_charging_day: "ri-charging-pile-line",
    skip_stop: "ri-skip-forward-line",
    upgrade_efficiency: "ri-arrow-up-circle-line",
  };

  const typeColors: Record<string, string> = {
    add_panel: "var(--color-build, var(--color-warning))",
    add_battery: "var(--color-success)",
    add_dcdc: "#38bdf8",
    reduce_nights: "var(--color-warning)",
    add_charging_day: "#a78bfa",
    skip_stop: "var(--color-danger)",
    upgrade_efficiency: "var(--color-success)",
  };

  return (
    <div
      className="rounded-xl border overflow-hidden cursor-pointer transition-all"
      style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-center gap-3 p-3">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${typeColors[rec.type] ?? "var(--color-build, var(--color-warning))"} 7%, transparent)` }}
        >
          <i className={`${typeIcons[rec.type] ?? "ri-lightbulb-line"} text-sm`} style={{ color: typeColors[rec.type] ?? "var(--color-build, var(--color-warning))" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-bold leading-tight" style={{ color: "var(--color-ink)" }}>{rec.title}</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
            {rec.impactPct > 0 ? `+${rec.impactPct}% viability` : `${rec.impactPct}% viability`}
            {rec.costEstimate != null ? ` · ~$${rec.costEstimate} AUD` : " · Free"}
          </p>
        </div>
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs`} style={{ color: "var(--color-ink-faint)" }} />
      </div>
      {expanded && (
        <div className="px-3 pb-3">
          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{rec.description}</p>
        </div>
      )}
    </div>
  );
}

export default function TripViabilityPanel({ result, isCalculating }: TripViabilityPanelProps) {
  const [activeTab, setActiveTab] = useState<"timeline" | "recommendations">("timeline");

  if (isCalculating) {
    return (
      <div className="rounded-2xl border p-5 flex flex-col gap-3" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center gap-2">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "var(--color-build, var(--color-warning))" }} />
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Calculating trip viability...</p>
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
          <div className="h-full rounded-full animate-pulse" style={{ width: "60%", background: "var(--color-build, var(--color-warning))" }} />
        </div>
      </div>
    );
  }

  if (!result || result.stops.length === 0) {
    return (
      <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Trip Viability</p>
        <p className="text-[11px] mt-1" style={{ color: "var(--color-ink-muted)" }}>Add stops to see your power budget across the trip.</p>
      </div>
    );
  }

  const viabilityColor = result.overallViabilityPct >= 80 ? "var(--color-success)" : result.overallViabilityPct >= 60 ? "var(--color-warning)" : "var(--color-danger)";
  const viabilityLabel = result.overallViabilityPct >= 80 ? "Excellent" : result.overallViabilityPct >= 60 ? "Good" : result.overallViabilityPct >= 40 ? "Tight" : "Critical";

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)" }}>
      {/* Header */}
      <div className="p-4 border-b" style={{ borderColor: "var(--color-border-light)" }}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <i className="ri-battery-charge-line text-sm" style={{ color: viabilityColor }} />
            <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Trip Viability</p>
          </div>
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full" style={{ background: `${viabilityColor}12`, border: `1px solid ${viabilityColor}25` }}>
            <div className="w-1.5 h-1.5 rounded-full" style={{ background: viabilityColor }} />
            <span className="text-[10px] font-bold" style={{ color: viabilityColor }}>{viabilityLabel} · {result.overallViabilityPct}%</span>
          </div>
        </div>

        {/* Viability bar */}
        <div className="h-2.5 rounded-full overflow-hidden mb-3" style={{ background: "var(--color-surface-muted)" }}>
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${Math.min(100, result.overallViabilityPct)}%`,
              background: viabilityColor,
            }}
          />
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { label: "Surplus", value: result.summary.surplusDays, color: "var(--color-success)" },
            { label: "Comfortable", value: result.summary.comfortableDays, color: "#38bdf8" },
            { label: "Tight", value: result.summary.tightDays, color: "var(--color-warning)" },
            { label: "Critical", value: result.summary.criticalDays, color: "var(--color-danger)" },
          ].map((stat) => (
            <div key={stat.label} className="flex flex-col items-center gap-0.5 p-2 rounded-lg" style={{ background: "var(--color-surface)" }}>
              <span className="text-lg font-black" style={{ color: stat.color }}>{stat.value}</span>
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</span>
            </div>
          ))}
        </div>

        {/* Worst stop alert */}
        {result.worstStopSoc < 30 && (
          <div className="flex items-center gap-2.5 p-3 rounded-xl mt-3" style={{ background: "rgba(239,68,68,0.04)", border: "1px solid rgba(239,68,68,0.12)" }}>
            <i className="ri-alert-line text-sm flex-shrink-0" style={{ color: "var(--color-danger)" }} />
            <div>
              <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>Tightest stop: {result.worstStopName}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Battery drops to {result.worstStopSoc}% — see recommendations below</p>
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center border-b" style={{ borderColor: "var(--color-border-light)" }}>
        <button
          onClick={() => setActiveTab("timeline")}
          className="flex-1 py-2.5 text-[11px] font-bold cursor-pointer transition-all"
          style={{
            color: activeTab === "timeline" ? "var(--color-build, var(--color-warning))" : "var(--color-ink-muted)",
            borderBottom: activeTab === "timeline" ? "2px solid var(--color-build, var(--color-warning))" : "2px solid transparent",
          }}
        >
          <i className="ri-bar-chart-grouped-line mr-1" />Battery Timeline
        </button>
        <button
          onClick={() => setActiveTab("recommendations")}
          className="flex-1 py-2.5 text-[11px] font-bold cursor-pointer transition-all"
          style={{
            color: activeTab === "recommendations" ? "var(--color-build, var(--color-warning))" : "var(--color-ink-muted)",
            borderBottom: activeTab === "recommendations" ? "2px solid var(--color-build, var(--color-warning))" : "2px solid transparent",
          }}
        >
          <i className="ri-lightbulb-flash-line mr-1" />
          Recommendations
          {result.recommendations.length > 0 && (
            <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-build, var(--color-warning))", color: "#fff" }}>{result.recommendations.length}</span>
          )}
        </button>
      </div>

      {/* Tab content */}
      <div className="p-4">
        {activeTab === "timeline" ? (
          <div className="flex flex-col gap-3">
            {result.stops.map((stop, i) => {
              const color = getStatusColor(stop.status);
              return (
                <div key={stop.stopId} className="flex items-center gap-3">
                  {/* Stop number */}
                  <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 text-[10px] font-black" style={{ background: `${color}15`, color }}>
                    {i + 1}
                  </div>

                  {/* Battery bars */}
                  <div className="flex-1 flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{stop.stopName}</span>
                      <span className="text-[9px] font-semibold" style={{ color }}>{getStatusLabel(stop.status)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <BatteryBar soc={stop.startingSocPct} status={stop.status} label="Arrive" />
                      </div>
                      <i className="ri-arrow-right-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                      <div className="flex-1">
                        <BatteryBar soc={stop.minSocPct} status={stop.status} label="Lowest" />
                      </div>
                      <i className="ri-arrow-right-line text-[10px]" style={{ color: "var(--color-ink-faint)" }} />
                      <div className="flex-1">
                        <BatteryBar soc={stop.endingSocPct} status={stop.status} label="Depart" />
                      </div>
                    </div>
                    {/* Details */}
                    <div className="flex items-center gap-2 flex-wrap mt-0.5">
                      <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                        {stop.avgSunHours?.toFixed(1)}h sun · {stop.dailySolarYieldWh}Wh/day · {stop.coveragePct}% coverage
                      </span>
                      {stop.alternatorChargeWh > 0 && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(56,189,248,0.10)", color: "#0ea5e9" }}>
                          +{stop.alternatorChargeWh}Wh driving
                        </span>
                      )}
                    </div>
                    {/* Warnings */}
                    {stop.warnings.length > 0 && (
                      <div className="flex flex-col gap-0.5 mt-0.5">
                        {stop.warnings.map((w, wi) => (
                          <span key={wi} className="text-[9px]" style={{ color: "var(--color-danger)" }}>
                            <i className="ri-error-warning-line mr-1" />{w}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {result.recommendations.length === 0 ? (
              <div className="text-center py-6">
                <i className="ri-check-double-line text-2xl mb-2" style={{ color: "var(--color-success)" }} />
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No recommendations needed</p>
                <p className="text-[11px] mt-1" style={{ color: "var(--color-ink-muted)" }}>Your trip looks solid! All stops have comfortable battery levels.</p>
              </div>
            ) : (
              <>
                <p className="text-[11px] mb-2" style={{ color: "var(--color-ink-muted)" }}>
                  Based on your system and this trip, here are the best ways to improve your power situation:
                </p>
                {result.recommendations.map((rec, i) => (
                  <RecommendationCard key={i} rec={rec} index={i} />
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* Footer stats */}
      <div className="px-4 py-3 border-t flex items-center gap-4 flex-wrap" style={{ borderColor: "var(--color-border-light)", background: "var(--color-surface)" }}>
        <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
          <i className="ri-route-line mr-1" />{result.totalDistanceKm} km total
        </span>
        <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
          <i className="ri-sun-line mr-1" />{result.totalSolarYieldWh.toLocaleString()}Wh solar
        </span>
        <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
          <i className="ri-flashlight-line mr-1" />{result.totalDrivingChargeWh.toLocaleString()}Wh from driving
        </span>
        <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
          <i className="ri-plug-line mr-1" />{result.totalLoadWh.toLocaleString()}Wh consumed
        </span>
      </div>
    </div>
  );
}