/**
 * WizardLoadAuditPanel
 *
 * A transparent per-load breakdown that goes beyond the basic Wh/day number.
 * Shows:
 *   - Duty cycle explanation ("fridge compressor runs 40% of the time")
 *   - Surge/startup multiplier for inverter sizing
 *   - AC inverter overhead penalty (battery draws 10% more than the load demands)
 *   - Seasonal hour variance ("winter: 7h, summer: 3h")
 *   - Reality notes from the load definition
 *   - Total breakdown: raw Wh vs effective Wh after duty cycle
 *
 * This is the "sanity check" layer that builds user trust in the wizard numbers.
 * Collapsed by default — advanced users can expand each load for detail.
 */

import { useState } from "react";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type SeasonKey } from "@/lib/seasonDetect";
import { type LoadEdit } from "./loads/types";
import { getLoadColor } from "@/lib/loadColors";
import { getAcOverhead } from "@/lib/solarCapacity";

interface LoadAuditEntry {
  load: QuickLoad;
  edit?: LoadEdit;
  effectiveWh: number;
  rawWh: number;
  acOverheadWh: number;
  /** effectiveWh + acOverheadWh = total battery draw. Used for % calculations. */
  totalBatteryWh: number;
  peakWatts: number;
  surgeWatts: number;
  percentOfTotal: number;
}

interface WizardLoadAuditPanelProps {
  activeLoads: QuickLoad[];
  loadEdits: Record<string, LoadEdit>;
  selectedSeasons: SeasonKey[];
  totalDailyWh: number;
  /** Buffered total (raw + safety margin) — shown in audit footer to match the daily use estimate */
  totalWithBuffer?: number;
  voltage: number;
  className?: string;
}

const SEASON_LABELS: Record<SeasonKey, string> = {
  summer: "Summer",
  autumn: "Autumn",
  winter: "Winter",
  spring: "Spring",
};

const SURGE_LABELS: Record<string, string> = {
  fridge:     "5× startup surge (compressor inrush)",
  microwave:  "3× startup surge (magnetron warmup)",
  ac:         "3× startup surge (compressor motor)",
  pump:       "3× startup surge (pump motor)",
  compressor: "3× startup surge (air compressor)",
  winch:      "Extreme startup draw — size inverter very generously",
};

const AC_OVERHEAD_NOTE = "Battery draws ~10% more than the load wattage when running via an inverter (typical 8-12% conversion loss)";

function getSurgeMultiplier(loadId: string): number {
  if (["fridge"].includes(loadId)) return 5;
  if (["microwave", "ac", "pump", "compressor", "airfryer", "induction"].includes(loadId)) return 3;
  if (["winch", "welder"].includes(loadId)) return 6;
  if (["kettle", "toaster", "coffee"].includes(loadId)) return 1.5;
  return 1.2;
}

function getEffectiveHours(load: QuickLoad, season: SeasonKey | null, edit?: LoadEdit): number {
  const baseHours = edit?.hours ?? load.hours;
  if (season && load.seasonalHours?.[season] !== undefined) {
    return load.seasonalHours[season] as number;
  }
  return baseHours;
}

function getWorstSeasonHours(load: QuickLoad, seasons: SeasonKey[], edit?: LoadEdit): { season: SeasonKey | null; hours: number } {
  const baseHours = edit?.hours ?? load.hours;
  if (!seasons.length || !load.seasonalHours) return { season: null, hours: baseHours };

  let worstSeason: SeasonKey | null = null;
  let worstHours = -Infinity;
  for (const s of seasons) {
    const h = load.seasonalHours[s] ?? baseHours;
    if (h > worstHours) { worstHours = h; worstSeason = s; }
  }
  return { season: worstSeason, hours: worstHours };
}

function getBestSeasonHours(load: QuickLoad, seasons: SeasonKey[], edit?: LoadEdit): { season: SeasonKey | null; hours: number } {
  const baseHours = edit?.hours ?? load.hours;
  if (!seasons.length || !load.seasonalHours) return { season: null, hours: baseHours };

  let bestSeason: SeasonKey | null = null;
  let bestHours = Infinity;
  for (const s of seasons) {
    const h = load.seasonalHours[s] ?? baseHours;
    if (h < bestHours) { bestHours = h; bestSeason = s; }
  }
  return { season: bestSeason, hours: bestHours };
}

function DutyBadge({ pct, color }: { pct: number; color: string }) {
  return (
    <div
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold"
      style={{ background: `${color}12`, color, border: `1px solid ${color}20` }}
    >
      <div className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
      {pct}% duty
    </div>
  );
}

function SeasonalHoursBar({ load, seasons, edit }: { load: QuickLoad; seasons: SeasonKey[]; edit?: LoadEdit }) {
  if (!load.seasonalHours || seasons.length < 2) return null;

  const baseHours = edit?.hours ?? load.hours;
  const allSeasons: SeasonKey[] = ["summer", "autumn", "winter", "spring"];
  const seasonColors: Record<SeasonKey, string> = {
    summer: "#c8860a",
    autumn: "#a0522d",
    winter: "#5a7a96",
    spring: "#6b8e5a",
  };
  const maxH = Math.max(...allSeasons.map((s) => load.seasonalHours?.[s] ?? baseHours), 0.1);

  return (
    <div className="mt-2">
      <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5" style={{ color: "var(--color-ink-faint)" }}>
        Hours by season
      </p>
      <div className="grid grid-cols-4 gap-1">
        {allSeasons.map((s) => {
          const h = load.seasonalHours?.[s] ?? baseHours;
          const isActive = seasons.includes(s);
          const pct = Math.round((h / maxH) * 100);
          return (
            <div key={s} className="flex flex-col items-center gap-1">
              <div className="w-full h-10 rounded-md overflow-hidden flex flex-col justify-end" style={{ background: "var(--color-surface-muted)" }}>
                <div
                  className="w-full rounded-sm transition-all duration-500"
                  style={{
                    height: `${pct}%`,
                    background: isActive ? seasonColors[s] : `${seasonColors[s]}30`,
                    minHeight: h > 0 ? "2px" : "0",
                  }}
                />
              </div>
              <span className="text-[8px] font-bold" style={{ color: isActive ? seasonColors[s] : "var(--color-ink-faint)" }}>
                {s.slice(0, 3).toUpperCase()}
              </span>
              <span className="text-[9px] font-semibold" style={{ color: isActive ? "var(--color-ink)" : "var(--color-ink-faint)" }}>
                {h}h
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function WizardLoadAuditPanel({
  activeLoads,
  loadEdits,
  selectedSeasons,
  totalDailyWh,
  totalWithBuffer,
  voltage,
  className = "",
}: WizardLoadAuditPanelProps) {
  // Collapsed by default — users can expand for detail when needed
  const [expanded, setExpanded] = useState(false);
  const [expandedLoadId, setExpandedLoadId] = useState<string | null>(null);

  if (activeLoads.length === 0) return null;

  // Build audit entries
  const entries: LoadAuditEntry[] = activeLoads.map((load) => {
    const edit = loadEdits[load.id];
    const watts = edit?.watts ?? load.watts;
    const duty = edit?.dutyCycle ?? load.dutyCycle ?? 1;
    const { hours } = getWorstSeasonHours(load, selectedSeasons, edit);

    const rawWh = watts * hours;
    const effectiveWh = rawWh * duty;
    // AC overhead from the single source of truth (solarCapacity.getAcOverhead)
    // Default 1.10 (10% overhead) when no inverter is known
    const acOverheadMultiplier = getAcOverhead();
    const acOverheadWh = load.isAc ? effectiveWh * (acOverheadMultiplier - 1) : 0;
    // effectiveWh + acOverheadWh = total battery draw (matches getDailyWh formula)
    const totalBatteryWh = effectiveWh + acOverheadWh;
    const peakWatts = load.isAc ? Math.ceil(watts * getAcOverhead()) : watts;
    const surgeWatts = Math.round(watts * getSurgeMultiplier(load.id));
    const percentOfTotal = totalDailyWh > 0 ? Math.round((totalBatteryWh / totalDailyWh) * 100) : 0;

    return { load, edit, effectiveWh, rawWh, acOverheadWh, totalBatteryWh, peakWatts, surgeWatts, percentOfTotal };
  }).sort((a, b) => b.effectiveWh - a.effectiveWh);

  const topOffender = entries[0];
  const acLoads = entries.filter((e) => e.load.isAc);
  const dcLoads = entries.filter((e) => !e.load.isAc);
  const totalAcWh = acLoads.reduce((s, e) => s + e.effectiveWh, 0);
  const totalDcWh = dcLoads.reduce((s, e) => s + e.effectiveWh, 0);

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
            style={{
              background: "color-mix(in srgb, var(--color-build) 10%, var(--color-surface))",
            }}
          >
            <i className="ri-list-check-2 text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              Load audit — {activeLoads.length} loads
            </p>
            <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
              {dcLoads.length} DC · {acLoads.length} AC ·{" "}
              Biggest drain: <strong>{topOffender.load.label}</strong> ({Math.round(topOffender.percentOfTotal)}%)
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

      {/* Collapsed mini-chart — always visible when panel is closed */}
      {!expanded && (
        <div className="px-4 pb-4">
          {/* Horizontal percentage bar */}
          <div className="w-full h-2.5 rounded-full overflow-hidden flex" style={{ background: "var(--color-surface-muted)" }}>
            {entries.slice(0, 8).map((e) => {
              const color = getLoadColor(e.load.id);
              return (
                <div
                  key={e.load.id}
                  style={{ width: `${e.percentOfTotal}%`, background: color, minWidth: e.percentOfTotal > 0 ? "2px" : "0" }}
                  title={`${e.load.label}: ${e.percentOfTotal}%`}
                />
              );
            })}
          </div>
          {/* Legend */}
          <div className="flex flex-wrap gap-2 mt-2">
            {entries.slice(0, 5).map((e) => {
              const color = getLoadColor(e.load.id);
              return (
                <span key={e.load.id} className="inline-flex items-center gap-1 text-[9px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                  <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: color }} />
                  {e.load.label} {e.percentOfTotal}%
                </span>
              );
            })}
            {entries.length > 5 && (
              <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>+{entries.length - 5} more</span>
            )}
          </div>
        </div>
      )}

      {/* Expanded content */}
      {expanded && (
        <div className="px-4 md:px-5 pb-5">
          {/* DC vs AC split */}
          {acLoads.length > 0 && (
            <div
              className="rounded-xl p-3 mb-4"
              style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}
            >
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ background: "var(--color-learn)" }} />
                  <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>DC loads</span>
                  <span className="text-[11px]" style={{ color: "var(--color-learn)" }}>
                    {totalDcWh >= 1000 ? `${(totalDcWh / 1000).toFixed(1)}kWh` : `${Math.round(totalDcWh)}Wh`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full" style={{ background: "var(--color-warning)" }} />
                  <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>AC loads (via inverter)</span>
                  <span className="text-[11px]" style={{ color: "var(--color-warning)" }}>
                    {totalAcWh >= 1000 ? `${(totalAcWh / 1000).toFixed(1)}kWh` : `${Math.round(totalAcWh)}Wh`}
                  </span>
                </div>
                <div
                  className="text-[10px] px-2 py-0.5 rounded-full"
                  style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" }}
                >
                  AC draws ~{Math.round((getAcOverhead() - 1) * 100)}% more from battery (inverter overhead)
                </div>
              </div>
            </div>
          )}

          {/* Per-load list */}
          <div className="space-y-1.5">
            {entries.map((entry) => {
              const isOpen = expandedLoadId === entry.load.id;
              const duty = entry.edit?.dutyCycle ?? entry.load.dutyCycle ?? 1;
              const hasDutyCycle = duty < 1;
              const hasSurge = getSurgeMultiplier(entry.load.id) > 1.5;
              const worst = getWorstSeasonHours(entry.load, selectedSeasons, entry.edit);
              const best = getBestSeasonHours(entry.load, selectedSeasons, entry.edit);
              const hasSeasonalVariance = worst.hours !== best.hours && worst.season !== null;
              const barPct = Math.min(100, entry.percentOfTotal);

              return (
                <div
                  key={entry.load.id}
                  className="rounded-xl overflow-hidden"
                  style={{ border: "1px solid var(--color-border)", background: "var(--color-card)" }}
                >
                  {/* Row header */}
                  <button
                    onClick={() => setExpandedLoadId(isOpen ? null : entry.load.id)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-left cursor-pointer transition-all hover:opacity-80"
                  >
                    {/* % bar */}
                    <div className="w-10 flex-shrink-0">
                      <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                        <div className="h-full rounded-full" style={{ width: `${barPct}%`, background: getLoadColor(entry.load.id) }} />
                      </div>
                      <span className="text-[9px] font-bold mt-0.5 block" style={{ color: "var(--color-ink-faint)" }}>{entry.percentOfTotal}%</span>
                    </div>

                    {/* Load name */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{entry.load.label}</span>
                        {entry.load.isAc && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))", color: "var(--color-warning)" }}>AC</span>
                        )}
                        {hasDutyCycle && <DutyBadge pct={Math.round(duty * 100)} color="var(--color-learn)" />}
                        {hasSeasonalVariance && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded" style={{ background: "#c8860a10", color: "#c8860a" }}>
                            Seasonal
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                          {entry.edit?.watts ?? entry.load.watts}W ×{" "}
                          {worst.hours < 1
                            ? `${Math.round(worst.hours * 60)} min`
                            : worst.hours === Math.floor(worst.hours)
                              ? `${worst.hours}h`
                              : `${Math.floor(worst.hours)}h ${Math.round((worst.hours % 1) * 60)}m`
                          }
                          {hasDutyCycle && ` × ${Math.round(duty * 100)}%`}
                        </span>
                      </div>
                    </div>

                    {/* Daily Wh — shows total battery draw (includes AC overhead) */}
                    <div className="flex-shrink-0 text-right">
                      <span className="text-sm font-black" style={{ color: "var(--color-ink)" }}>
                        {entry.totalBatteryWh >= 1000 ? `${(entry.totalBatteryWh / 1000).toFixed(1)}kWh` : `${Math.round(entry.totalBatteryWh)}Wh`}
                      </span>
                      <span className="text-[10px] block" style={{ color: "var(--color-ink-faint)" }}>/day</span>
                    </div>

                    <i
                      className={`ri-arrow-down-s-line text-sm flex-shrink-0 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
                      style={{ color: "var(--color-ink-faint)" }}
                    />
                  </button>

                  {/* Expanded detail */}
                  {isOpen && (
                    <div
                      className="px-3 pb-3 pt-0"
                      style={{ borderTop: "1px solid var(--color-border-light)" }}
                    >
                      {/* Reality note */}
                      {entry.load.realityNote && (
                        <div
                          className="rounded-lg p-2.5 mt-3 mb-2"
                          style={{
                            background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))",
                            border: "1px solid color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
                          }}
                        >
                          <div className="flex items-start gap-1.5">
                            <i className="ri-lightbulb-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-learn)" }} />
                            <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                              <strong>Reality check: </strong>{entry.load.realityNote}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Math breakdown */}
                      <div className="rounded-lg p-2.5 mb-2 font-mono text-[10px]" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
                        <div className="flex items-center justify-between mb-1">
                          <span style={{ color: "var(--color-ink-muted)" }}>Wattage:</span>
                          <span className="font-bold" style={{ color: "var(--color-ink)" }}>{entry.edit?.watts ?? entry.load.watts}W</span>
                        </div>
                        <div className="flex items-center justify-between mb-1">
                          <span style={{ color: "var(--color-ink-muted)" }}>Duration/day (worst season):</span>
                          <span className="font-bold" style={{ color: "var(--color-ink)" }}>
                            {worst.hours < 1
                              ? `${Math.round(worst.hours * 60)} min`
                              : worst.hours === Math.floor(worst.hours)
                                ? `${worst.hours}h`
                                : `${Math.floor(worst.hours)}h ${Math.round((worst.hours % 1) * 60)}m`
                            }
                          </span>
                        </div>
                        {hasDutyCycle && (
                          <div className="flex items-center justify-between mb-1">
                            <span style={{ color: "var(--color-ink-muted)" }}>Duty cycle:</span>
                            <span className="font-bold" style={{ color: "var(--color-learn)" }}>× {duty} ({Math.round(duty * 100)}%)</span>
                          </div>
                        )}
                        <div className="flex items-center justify-between mb-1">
                          <span style={{ color: "var(--color-ink-muted)" }}>Raw Wh:</span>
                          <span className="font-bold" style={{ color: "var(--color-ink-muted)" }}>
                            {Math.round(entry.rawWh)}Wh → {Math.round(entry.effectiveWh)}Wh after duty
                          </span>
                        </div>
                        {entry.load.isAc && entry.acOverheadWh > 0 && (
                          <div className="flex items-center justify-between mb-1">
                            <span style={{ color: "var(--color-ink-muted)" }}>AC overhead (+{Math.round((getAcOverhead() - 1) * 100)}%):</span>
                            <span className="font-bold" style={{ color: "var(--color-warning)" }}>+{Math.round(entry.acOverheadWh)}Wh from battery</span>
                          </div>
                        )}
                        <div className="h-px my-1" style={{ background: "var(--color-border)" }} />
                        <div className="flex items-center justify-between">
                          <span className="font-bold" style={{ color: "var(--color-ink)" }}>Battery draw:</span>
                          <span className="font-black" style={{ color: "var(--color-learn)" }}>
                            {Math.round(entry.effectiveWh + entry.acOverheadWh)}Wh/day
                          </span>
                        </div>
                      </div>

                      {/* Surge warning */}
                      {hasSurge && (
                        <div
                          className="rounded-lg p-2 mb-2 flex items-start gap-1.5"
                          style={{ background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, var(--color-border))" }}
                        >
                          <i className="ri-flashlight-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                          <div>
                            <p className="text-[10px] font-bold" style={{ color: "var(--color-warning)" }}>
                              Inverter surge: {entry.surgeWatts}W peak
                            </p>
                            <p className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                              {SURGE_LABELS[entry.load.id] ?? `${getSurgeMultiplier(entry.load.id)}× running watts on startup`}. Your inverter must handle this without tripping.
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Seasonal hours bar */}
                      <SeasonalHoursBar load={entry.load} seasons={selectedSeasons} edit={entry.edit} />

                      {/* Seasonal variance note */}
                      {hasSeasonalVariance && best.season !== null && worst.season !== null && (
                        <div className="mt-2 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                          Ranges from <strong style={{ color: "var(--color-ink)" }}>{best.hours}h in {SEASON_LABELS[best.season]}</strong> to{" "}
                          <strong style={{ color: "var(--color-ink)" }}>{worst.hours}h in {SEASON_LABELS[worst.season]}</strong>.
                          We size for the worst case.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Summary footer */}
          <div
            className="mt-3 rounded-xl p-3"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 5%, var(--color-surface))",
              border: "1px solid color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
            }}
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-learn)" }}>Total daily draw</span>
              <span className="text-sm font-black" style={{ color: "var(--color-learn)" }}>
                {totalWithBuffer != null && totalWithBuffer !== totalDailyWh
                  ? (totalWithBuffer >= 1000 ? `${(totalWithBuffer / 1000).toFixed(1)}kWh` : `${Math.round(totalWithBuffer)}Wh`)
                  : (totalDailyWh >= 1000 ? `${(totalDailyWh / 1000).toFixed(1)}kWh` : `${Math.round(totalDailyWh)}Wh`)}
              </span>
            </div>
            {totalWithBuffer != null && totalWithBuffer !== totalDailyWh && (
              <div className="flex items-center justify-between mb-1 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                <span>Raw total</span>
                <span className="font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                  {totalDailyWh >= 1000 ? `${(totalDailyWh / 1000).toFixed(1)}kWh` : `${Math.round(totalDailyWh)}Wh`}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              <span>Battery Ah at {voltage}V</span>
              <span className="font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                ≈ {Math.round((totalWithBuffer ?? totalDailyWh) / voltage)}Ah/day
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}