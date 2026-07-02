/**
 * LoadDailyBreakdown — canonical daily energy summary card.
 *
 * Previously this was the private `DailyUseBreakdown` subcomponent inside
 * WhatsPluggedInLoadsStep. Extracted here so it can be used by:
 *   - WhatsPluggedInLoadsStep (wizard full-timeline view)
 *   - LoadsHourlyTimeline (/loads page hourly tab)
 *   - Any future component that needs the same summary card
 */

import { useState, useMemo } from "react";
import { type QuickLoad } from "@/lib/rigTypeConfig";
import { type SeasonKey } from "@/lib/seasonDetect";
import { type TimeOverride, type LoadEdit } from "./types";
import { fmtWh } from "./utils";

// Standard panel sizes in watts — what you can actually buy at Bunnings / RS / Victron etc.
// When recommending solar, we round UP to the nearest achievable configuration so users don't end up
// with an unconfigurable 749W that requires e.g. 2.49 × 300W panels.
const PRACTICAL_SOLAR_STEPS = [100, 200, 300, 400, 500, 600, 700, 800, 1000, 1200, 1500, 2000, 2500, 3000];
export function roundToNearestPracticalW(rawW: number): number {
  return PRACTICAL_SOLAR_STEPS.find((s) => s >= rawW) ?? Math.ceil(rawW / 100) * 100;
}

interface Props {
  totalWithBuffer: number;
  totalDailyWh: number;
  /**
   * Worst-case single-season daily Wh — the physically correct raw number used for sizing.
   * Matches NewRigWizard.worstCaseDailyWh. Shown as the "raw" figure in the breakdown.
   * If not provided, falls back to totalDailyWh.
   */
  worstCaseDailyWh?: number;
  dailyAh: number;
  peakLoad: number;
  peakAmps: number;
  voltage: number;
  totalSelectedCount: number;
  activeLoads: QuickLoad[];
  selectedSeasons: SeasonKey[];
  loadEdits: Record<string, LoadEdit>;
  timeOverrides: Record<string, TimeOverride>;
  /**
   * Whether to show the rough battery / solar estimate row.
   * Useful in the wizard where we want to hint at sizing.
   */
  showSizingHint?: boolean;
  roughBatteryAh?: number;
  roughSolarW?: number;
  /**
   * Optional: real-world system efficiency (0–1) used to compute roughSolarW.
   * When provided, shown in the hint so users understand why the number differs from marketing specs.
   */
  systemEfficiencyPct?: number;
  /** Sun hours per day — used to contextualise the solar estimate note */
  sunHours?: number;
  /**
   * The name of the lowest-sun season among selected seasons (e.g. "Winter").
   * Shown so users know the baseline is the worst-case month, not an average.
   */
  worstSeasonLabel?: string | null;
  /**
   * The SeasonKey with highest combined daily Wh — used to show which season drives sizing.
   * Different from worstSeasonLabel (sun hours) — this is the LOAD worst case, not solar worst case.
   */
  worstLoadSeason?: "summer" | "autumn" | "winter" | "spring" | null;
  /**
   * Safety buffer percentage (0–30). Default 15.
   * Controls the +buffer% shown in the breakdown and passed to downstream sizing.
   */
  bufferPct?: number;
  /** Called when user adjusts the buffer slider */
  onBufferPctChange?: (pct: number) => void;
}


export default function LoadDailyBreakdown({
  totalWithBuffer,
  totalDailyWh,
  worstCaseDailyWh,
  dailyAh,
  peakLoad,
  peakAmps,
  voltage,
  totalSelectedCount,
  activeLoads: _activeLoads,
  selectedSeasons,
  loadEdits: _loadEdits,
  timeOverrides: _timeOverrides,
  showSizingHint = false,
  roughBatteryAh,
  roughSolarW,
  systemEfficiencyPct,
  sunHours,
  worstSeasonLabel,
  worstLoadSeason,
  bufferPct = 15,
  onBufferPctChange,
}: Props) {

  const SEASON_META: Record<string, { label: string; icon: string; color: string }> = {
    summer: { label: "Summer", icon: "ri-sun-line",       color: "var(--color-season-summer)" },
    autumn: { label: "Autumn", icon: "ri-leaf-line",      color: "var(--color-season-autumn)" },
    winter: { label: "Winter", icon: "ri-snowflake-line", color: "var(--color-season-winter)" },
    spring: { label: "Spring", icon: "ri-flower-line",    color: "var(--color-season-spring)" },
  };
  // Use worstCaseDailyWh as the canonical raw number (matches wizard sizing).
  // Fall back to totalDailyWh if not provided (e.g. in /loads page context).
  const rawDailyWh = worstCaseDailyWh ?? totalDailyWh;
  const [showBufferControl, setShowBufferControl] = useState(false);

  // Removed: simple item list (replaced by WizardLoadAuditPanel in wizard step)
  const seasonsLabel = useMemo(() => {
    if (selectedSeasons.length === 0) return "selected seasons";
    const names = selectedSeasons.map((s) => {
      switch (s) {
        case "summer": return "Summer";
        case "autumn": return "Autumn";
        case "winter": return "Winter";
        case "spring": return "Spring";
        default: return String(s);
      }
    });
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} & ${names[1]}`;
    return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
  }, [selectedSeasons]);

  return (
    <div
      className="rounded-xl p-4 mb-4"
      style={{
        background: "var(--color-card)",
        border: "1px solid var(--color-border)",
      }}
    >
      {/* Header row */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Daily use estimate
          </span>
          {worstLoadSeason && SEASON_META[worstLoadSeason] && (
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5"
              style={{
                background: `${SEASON_META[worstLoadSeason].color}12`,
                color: SEASON_META[worstLoadSeason].color,
                border: `1px solid ${SEASON_META[worstLoadSeason].color}25`,
              }}
            >
              <i className={`${SEASON_META[worstLoadSeason].icon}`} style={{ fontSize: "8px" }} />
              {SEASON_META[worstLoadSeason].label} peak
            </span>
          )}
        </div>
        <span className="text-lg font-black" style={{ color: "var(--color-learn)" }}>
          {fmtWh(totalWithBuffer)}
        </span>
      </div>

      {/* Sub-copy — shows raw + buffered split clearly, plus worst-season explanation */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            <strong style={{ color: "var(--color-ink-muted)" }}>{fmtWh(rawDailyWh)}</strong> raw
            {" "}&nbsp;+&nbsp;{" "}
            <strong style={{ color: "var(--color-learn)" }}>{bufferPct}% buffer</strong>
            {" — "}
            <span>wiring resistance, unknown loads, over-estimation buffer (AC inverter loss already applied per-load)</span>
          </p>
          {worstSeasonLabel && (
            <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-information-line mr-0.5" />
              Sized for <strong style={{ color: "var(--color-ink-muted)" }}>{worstSeasonLabel}</strong> — highest daily load across your selected seasons
              {" "}(heater, lighting & other loads run longer in winter)
            </p>
          )}
        </div>
        <button
          onClick={() => setShowBufferControl((v) => !v)}
          className="text-[9px] font-bold whitespace-nowrap px-1.5 py-0.5 rounded cursor-pointer transition-all flex-shrink-0"
          style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-muted)" }}
          title="Adjust the safety buffer"
        >
          <i className="ri-settings-3-line mr-0.5" />edit
        </button>
      </div>

      {/* Safety margin slider — P2: visible buffer control */}
      {showBufferControl && onBufferPctChange && (
        <div
          className="rounded-lg px-3 py-2.5 mb-3"
          style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}
        >
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
              Safety buffer
            </span>
            <span className="text-[10px] font-black" style={{ color: "var(--color-learn)" }}>
              {bufferPct}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={30}
            step={5}
            value={bufferPct}
            onChange={(e) => onBufferPctChange(Number(e.target.value))}
            className="w-full h-1.5 rounded-full appearance-none cursor-pointer"
            style={{ accentColor: "var(--color-learn)" }}
          />
          <div className="flex justify-between mt-1">
            <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>0% (exact)</span>
            <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>15% (default)</span>
            <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>30% (cautious)</span>
          </div>
          <p className="text-[9px] mt-1.5 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
            {bufferPct === 0 && "No buffer — every Wh is allocated. Only for tight, well-known setups."}
            {bufferPct > 0 && bufferPct < 15 && "Low buffer — leave some room for unexpected loads."}
            {bufferPct === 15 && "Standard buffer — accounts for inverter losses (~10%), wiring, extras."}
            {bufferPct > 15 && bufferPct < 30 && "High buffer — good for cold climates or seasonal uncertainty."}
            {bufferPct === 30 && "Maximum buffer — very conservative, large over-build tolerance."}
          </p>
        </div>
      )}

      {/* Show buffer control without slider when no callback provided */}
      {showBufferControl && !onBufferPctChange && (
        <div
          className="rounded-lg px-3 py-2.5 mb-3"
          style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}
        >
          <p className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
            Buffer is fixed at {bufferPct}% in this view.
          </p>
        </div>
      )}

      {/* Stat grid */}
      <div className="grid grid-cols-3 gap-3 mb-3">
        <StatCell label="Daily Ah" value={`${dailyAh}Ah`} sub={`@ ${voltage}V`} />
        <StatCell
          label="Peak draw"
          value={`${peakLoad.toLocaleString()}W`}
          sub={`${peakAmps}A @ ${voltage}V`}
        />
        <StatCell label="Total loads" value={String(totalSelectedCount)} sub="selected" />
      </div>

      {/* ── Sizing hint — NOW comes after item review, grouped with "What's powering" below ── */}
      {showSizingHint && roughBatteryAh != null && roughSolarW != null && (() => {
        // Generation target expressed in Wh — this is the ENERGY need, not the panel wattage
        // The panel wattage is derived from Wh ÷ sun hours ÷ efficiency
        // Use totalWithBuffer as the generation target — this is what must actually be produced
        // since the 15% buffer accounts for inverter losses, wiring resistance, etc.
        // The "daily use estimate" in the header already shows totalWithBuffer, so these match.
        const dailyWhNeeded = Math.round(totalWithBuffer);

        // Use roughSolarW directly — it's already computed by useLoadCalculations with the correct
        // worst-case sun hours and real-world system efficiency from derating.
        // Re-deriving it here would use props that may diverge from the hook's inputs.
        const practicalSolarW = roundToNearestPracticalW(roughSolarW ?? 0);

        const energyLabel = dailyWhNeeded >= 1000
          ? `${(dailyWhNeeded / 1000).toFixed(1)}kWh`
          : `${dailyWhNeeded}Wh`;

        // Build the sun-hours contextual sentence — fact-based only
        const sunBaselineCopy = worstSeasonLabel
          ? `your ${sunHours ?? 5}h/day sun baseline — this is the lowest month (${worstSeasonLabel}) across your selected seasons`
          : `your ${sunHours ?? 5}h/day sun baseline`;

        return (
          <div className="mb-3">
            {/* Battery + Generation target row */}
            <div className="grid grid-cols-2 gap-3 mb-2">
              <StatCell
                label="~Battery needed"
                value={`${roughBatteryAh}Ah`}
                sub="based on autonomy & DoD"
                color="var(--color-learn)"
              />
              <div
                className="rounded-lg p-2.5 border"
                style={{
                  background: "var(--color-surface-muted)",
                  borderColor: "var(--color-border)",
                }}
              >
                <p
                  className="text-[10px] font-bold uppercase tracking-wider mb-0.5"
                  style={{ color: "var(--color-ink-faint)" }}
                >
                  Generation target
                </p>
                <p
                  className="text-sm font-bold"
                  style={{ color: "var(--color-build)" }}
                >
                  {energyLabel}
                </p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
                  matches daily use estimate above
                </p>
              </div>
            </div>

            {/* Explanation card — grouped with "What's powering these numbers" section below */}
            <div
              className="rounded-lg p-2.5"
              style={{ background: "color-mix(in srgb, var(--color-build) 5%, var(--color-surface))", border: "1px solid color-mix(in srgb, var(--color-build) 15%, var(--color-border))" }}
            >
              <p className="text-[10px] font-semibold mb-0.5" style={{ color: "var(--color-build)" }}>
                <i className="ri-flashlight-line mr-1" />
                You need to produce or deliver <strong>{energyLabel} per day</strong> to your battery from all charging sources combined
              </p>
              <p className="text-[9px] leading-relaxed mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
                If using solar with {sunBaselineCopy}. You can also cover this with driving (DC-DC charger), shore power, or a mix. You choose the sources in the next step.
              </p>
              <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
                Real-world losses include panel heat, tilt mismatch, shade, dust &amp; soiling, wiring
                resistance, panel aging, and controller conversion inefficiency. See the full breakdown
                and data sources in the &quot;What&apos;s powering these numbers&quot; section below.
              </p>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

/* ── StatCell helper ─────────────────────────────────────────── */
function StatCell({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: string;
  sub: string;
  color?: string;
}) {
  return (
    <div
      className="rounded-lg p-2.5 border"
      style={{
        background: "var(--color-surface-muted)",
        borderColor: "var(--color-border)",
      }}
    >
      <p
        className="text-[10px] font-bold uppercase tracking-wider mb-0.5"
        style={{ color: "var(--color-ink-faint)" }}
      >
        {label}
      </p>
      <p
        className="text-sm font-bold"
        style={{ color: color ?? "var(--color-ink)" }}
      >
        {value}
      </p>
      <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
        {sub}
      </p>
    </div>
  );
}