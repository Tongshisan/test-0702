/**
 * WiringTopologyEditor — Visual solar string/parallel editor
 *
 * Allows users to:
 * 1. See their solar arrays visually laid out
 * 2. Configure series/parallel per array with live Voc/Vmp/current calculations
 * 3. Link arrays to charge controllers
 * 4. See compatibility warnings inline
 *
 * Sits inside RigComponentsTab as an expandable "Wiring Topology" section.
 */

import { useState, useMemo, useCallback } from "react";
import type { AtomicSolarArray, AtomicChargeController } from "@/lib/atomicComponents";
import {
  hotVmpMultiplier,
  coldVocMultiplier,
} from "@/lib/atomicComponents";

// ── Types ────────────────────────────────────────────────────────────────────

interface ArrayWiringConfig {
  arrayId: string;
  seriesCount: number;
  parallelCount: number;
  linkedControllerId: string | null;
}

interface WiringTopologyEditorProps {
  arrays: AtomicSolarArray[];
  controllers: AtomicChargeController[];
  systemVoltage: number;
  locationLat?: number | null;
  onArraysChange: (arrays: AtomicSolarArray[]) => void;
  onControllersChange: (controllers: AtomicChargeController[]) => void;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function estimateMinTemp(lat: number | null | undefined): number {
  if (lat == null) return -10;
  const a = Math.abs(lat);
  if (a < 15) return 15;
  if (a < 30) return 5;
  if (a < 45) return -5;
  if (a < 55) return -15;
  if (a < 65) return -25;
  return -35;
}

function getMountingLabel(mounting: string | undefined, mountType?: string | null): string {
  // Prefer mountType (new field) with explicit labels
  if (mountType) {
    const typeMap: Record<string, string> = {
      "blanket-ground": "Solar blanket · ground",
      "blanket-propped": "Solar blanket · propped",
      "portable-ground": "Portable · ground",
      "flush-bonded": "Roof fixed",
      "flush-minimal-gap": "Roof fixed",
      "standoff-brackets": "Standoff brackets",
      "tilt-rack": "Tilt rack",
      "elevated-bimini": "Bimini mount",
    };
    if (typeMap[mountType]) return typeMap[mountType];
  }
  if (mounting) {
    const map: Record<string, string> = {
      roof_fixed: "Roof fixed",
      tilt_adjustable: "Tilt adjustable",
      portable: "Portable",
      wall_mounted: "Wall mounted",
      ground_mount: "Ground mount",
    };
    return map[mounting] ?? mounting.replace(/_/g, " ");
  }
  return "";
}

interface ArrayAnalysis {
  stringVoc: number;
  coldVoc: number;
  arrayVmp: number;
  hotVmp: number;
  totalW: number;
  estimatedA: number;
  totalIsc: number;
  iscExceedsControllerInput: boolean;
  isOverpoweredForController: boolean;
  exceedsControllerMaxPv: boolean;
  hotVmpBelowSystem: boolean;
  coldVocWarning: boolean;
  controllerMaxPv: number | null;
  controllerMaxA: number | null;
  overpanelPct: number | null; // % over controller's maxPvWatts (positive = over)
  // ── Per-string fuse analysis ──
  needsStringFusing: boolean;
  cannotFuse: boolean;
  recommendedFuseA: number | null;
  maxSeriesFuseRating: number | null;
  fuseNote: string | null;
}

function analyzeArray(
  arr: AtomicSolarArray,
  series: number,
  parallel: number,
  controller: AtomicChargeController | null,
  voltage: number,
  locationLat: number | null | undefined,
): ArrayAnalysis {
  const voc = arr.voc ?? 0;
  const vmp = arr.vmp ?? (voc * 0.82);
  const isc = arr.isc ?? null;
  const minTemp = estimateMinTemp(locationLat);
  const panelTempHot = 65; // conservative panel temp in hot sun

  const stringVoc = voc * series;
  const coldVoc = voc > 0 ? stringVoc * coldVocMultiplier(minTemp - 25) : 0;
  const arrayVmp = vmp * series;
  const hotVmp = vmp > 0 ? arrayVmp * hotVmpMultiplier(panelTempHot - 25) : 0;

  const totalW = arr.wattsPerPanel * series * parallel;
  const estimatedA = arrayVmp > 0 ? Math.round((totalW / arrayVmp) * 1.1) : 0;
  const totalIsc = isc ? Math.round(isc * parallel * 10) / 10 : 0;

  const controllerMaxPv = controller?.maxPvVoltage ?? null;
  const controllerMaxA = controller?.maxChargeA ?? null;
  const controllerMaxPvW = (controller as Record<string, unknown> | null)?.maxPvWatts as number | null | undefined ?? null;

  const exceedsControllerMaxPv = coldVoc > 0 && controllerMaxPv != null && coldVoc > controllerMaxPv;
  const isOverpoweredForController = controllerMaxA != null && estimatedA > controllerMaxA * 1.3;
  const hotVmpBelowSystem = hotVmp > 0 && hotVmp < voltage + 5;
  const coldVocWarning = coldVoc > 0 && controllerMaxPv != null && coldVoc > controllerMaxPv * 0.9;
  // Isc check: total short-circuit current should not exceed controller's PV input current rating.
  // Most MPPTs have a PV input current limit close to their charge current rating.
  // Without an explicit maxPvInputCurrentA field, we use controllerMaxA directly.
  // If total Isc exceeds this, the controller's input stage can be damaged.
  const iscExceedsControllerInput = totalIsc > 0 && controllerMaxA != null && totalIsc > controllerMaxA;

  // Overpaneling: how much over the controller's maxPvWatts is this array?
  const overpanelPct = controllerMaxPvW != null && controllerMaxPvW > 0
    ? Math.round(((totalW - controllerMaxPvW) / controllerMaxPvW) * 100)
    : null;

  // ── Per-string fuse analysis ──
  const needsStringFusing = parallel >= 3;
  const maxSeriesFuseRating = (arr.maxSeriesFuseRating && arr.maxSeriesFuseRating > 0) ? arr.maxSeriesFuseRating : null;
  const minFuseA = isc ? Math.round(isc * 1.56) : null;
  const cannotFuse = needsStringFusing && maxSeriesFuseRating !== null && minFuseA !== null && minFuseA > maxSeriesFuseRating;
  const recommendedFuseA = minFuseA !== null && maxSeriesFuseRating !== null
    ? Math.min(minFuseA, maxSeriesFuseRating)
    : minFuseA;

  let fuseNote: string | null = null;
  if (needsStringFusing && isc) {
    if (cannotFuse) {
      fuseNote = `CANNOT fuse: 1.56 × ${isc.toFixed(1)}A Isc = ${minFuseA}A exceeds panel max series fuse rating of ${maxSeriesFuseRating}A. Reduce parallel strings or choose different panels.`;
    } else if (maxSeriesFuseRating !== null && recommendedFuseA !== null) {
      fuseNote = `Fuse each of ${parallel} strings at ${recommendedFuseA}A (panel rated ${maxSeriesFuseRating}A max series fuse)`;
    } else if (recommendedFuseA !== null) {
      fuseNote = `Fuse each of ${parallel} strings at ~${recommendedFuseA}A (1.56 × Isc, no series fuse rating in panel specs)`;
    }
  }

  return {
    stringVoc,
    coldVoc,
    arrayVmp,
    hotVmp,
    totalW,
    estimatedA,
    totalIsc,
    iscExceedsControllerInput,
    isOverpoweredForController,
    exceedsControllerMaxPv,
    hotVmpBelowSystem,
    coldVocWarning,
    controllerMaxPv,
    controllerMaxA,
    overpanelPct,
    needsStringFusing,
    cannotFuse,
    recommendedFuseA,
    maxSeriesFuseRating,
    fuseNote,
  };
}

// ── Panel visualizer ─────────────────────────────────────────────────────────

function PanelGridVisual({
  series,
  parallel,
  wattsPerPanel,
  color,
}: {
  series: number;
  parallel: number;
  wattsPerPanel: number;
  color: string;
}) {
  const maxDisplay = Math.min(series * parallel, 20);
  const total = series * parallel;
  const displayPanels = Math.min(total, maxDisplay);
  const overflow = total - maxDisplay;

  return (
    <div className="flex flex-col gap-1">
      {Array.from({ length: Math.min(parallel, 4) }).map((_, pIdx) => (
        <div key={pIdx} className="flex items-center gap-1">
          {Array.from({ length: Math.min(series, 5) }).map((_, sIdx) => (
            <div
              key={sIdx}
              className="rounded-sm flex items-center justify-center"
              style={{
                width: 28,
                height: 20,
                background: `${color}18`,
                border: `1px solid ${color}40`,
              }}
            >
              <span className="text-[7px] font-bold" style={{ color }}>
                {wattsPerPanel}W
              </span>
            </div>
          ))}
          {series > 5 && (
            <span className="text-[9px] font-bold" style={{ color: "var(--color-ink-faint)" }}>
              +{series - 5}
            </span>
          )}
          {pIdx === 0 && series > 1 && (
            <div className="flex items-center gap-0.5 ml-1">
              <div className="w-0.5 h-4" style={{ background: `${color}60` }} />
              <span className="text-[8px] font-bold" style={{ color: `${color}80` }}>S</span>
            </div>
          )}
        </div>
      ))}
      {parallel > 4 && (
        <div className="flex items-center gap-1">
          <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>+{parallel - 4} more rows</span>
        </div>
      )}
      <div className="flex items-center gap-1 mt-0.5">
        <span className="text-[9px] font-bold" style={{ color: `${color}80` }}>
          {series}S × {parallel}P = {total} panels · {wattsPerPanel * total}W
        </span>
      </div>
    </div>
  );
}

// ── Single array editor row ─────────────────────────────────────────────────

function ArrayEditorRow({
  arr,
  series,
  parallel,
  linkedControllerId,
  controllers,
  systemVoltage,
  locationLat,
  onSeriesChange,
  onParallelChange,
  onControllerLink,
  index,
}: {
  arr: AtomicSolarArray;
  series: number;
  parallel: number;
  linkedControllerId: string | null;
  controllers: AtomicChargeController[];
  systemVoltage: number;
  locationLat: number | null | undefined;
  onSeriesChange: (v: number) => void;
  onParallelChange: (v: number) => void;
  onControllerLink: (controllerId: string | null) => void;
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const linkedController = controllers.find((c) => c.id === linkedControllerId) ?? null;

  const analysis = useMemo(
    () => analyzeArray(arr, series, parallel, linkedController, systemVoltage, locationLat),
    [arr, series, parallel, linkedController, systemVoltage, locationLat]
  );

  const color = "#c8860a";
  const hasIssues = analysis.exceedsControllerMaxPv || analysis.hotVmpBelowSystem || analysis.isOverpoweredForController || analysis.iscExceedsControllerInput || analysis.cannotFuse;
  const hasWarnings = analysis.coldVocWarning && !analysis.exceedsControllerMaxPv;

  return (
    <div
      className="rounded-2xl border overflow-hidden transition-all"
      style={{
        background: "var(--color-card)",
        borderColor: hasIssues
          ? "rgba(220,38,38,0.3)"
          : hasWarnings
          ? "rgba(249,115,22,0.3)"
          : `${color}30`,
      }}
    >
      {/* Header row */}
      <div className="flex items-center gap-3 px-4 py-3.5">
        <div
          className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
          style={{ background: `${color}12` }}
        >
          <i className="ri-sun-line text-sm" style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>
              {arr.name || `${arr.brand} ${arr.model}`}
            </p>
            {hasIssues && (
              <i className="ri-error-warning-line text-xs flex-shrink-0" style={{ color: "#dc2626" }} />
            )}
            {!hasIssues && hasWarnings && (
              <i className="ri-alert-line text-xs flex-shrink-0" style={{ color: "var(--color-warning)" }} />
            )}
            {!hasIssues && !hasWarnings && analysis.totalW > 0 && (
              <i className="ri-checkbox-circle-line text-xs flex-shrink-0" style={{ color: "var(--color-success)" }} />
            )}
          </div>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
            {arr.wattsPerPanel}W × {series * parallel} panels · {series}S{parallel}P · {analysis.totalW}W total
            {(arr as Record<string, unknown>).is_portable === true && (
              <span className="ml-2 font-bold" style={{ color: "var(--color-travel)" }}>portable</span>
            )}
          </p>
        </div>
        <button
          onClick={() => setExpanded((e) => !e)}
          className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0 transition-all"
          style={{ background: `${color}10`, color }}
        >
          <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-settings-3-line"} text-sm`} />
        </button>
      </div>

      {/* Overpaneling badge — shown when array watts exceeds controller maxPvWatts */}
      {analysis.overpanelPct !== null && analysis.overpanelPct > 0 && (
        <div className="px-4 pb-1">
          <div className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 w-fit" style={{
            background: analysis.overpanelPct > 50 ? "rgba(249,115,22,0.08)" : "rgba(34,197,94,0.08)",
            border: `1px solid ${analysis.overpanelPct > 50 ? "rgba(249,115,22,0.25)" : "rgba(34,197,94,0.25)"}`
          }}>
            <i className="ri-flashlight-line text-[9px]" style={{ color: analysis.overpanelPct > 50 ? "var(--color-warning)" : "var(--color-success)" }} />
            <span className="text-[9px] font-bold" style={{ color: analysis.overpanelPct > 50 ? "var(--color-warning)" : "var(--color-success)" }}>
              {analysis.overpanelPct > 0 ? `+${analysis.overpanelPct}% overpanelled` : `${Math.abs(analysis.overpanelPct)}% below controller max`} — {analysis.overpanelPct > 50 ? "clips on peak sun days" : "safe for MPPT"}
            </span>
          </div>
        </div>
      )}
      {/* Compact stat row */}
      <div className="px-4 pb-3 flex flex-wrap gap-2">
        {analysis.stringVoc > 0 && (
          <span
            className="text-[9px] font-bold px-2 py-1 rounded-full"
            style={{
              background: analysis.exceedsControllerMaxPv ? "rgba(220,38,38,0.1)" : `${color}10`,
              color: analysis.exceedsControllerMaxPv ? "#dc2626" : color,
            }}
          >
            Voc {analysis.stringVoc.toFixed(1)}V
          </span>
        )}
        {analysis.coldVoc > 0 && (
          <span
            className="text-[9px] font-bold px-2 py-1 rounded-full"
            style={{
              background: analysis.exceedsControllerMaxPv ? "rgba(220,38,38,0.1)" : "rgba(56,189,248,0.08)",
              color: analysis.exceedsControllerMaxPv ? "#dc2626" : "#0891b2",
            }}
          >
            Cold Voc {analysis.coldVoc.toFixed(1)}V
          </span>
        )}
        {analysis.hotVmp > 0 && (
          <span
            className="text-[9px] font-bold px-2 py-1 rounded-full"
            style={{
              background: analysis.hotVmpBelowSystem ? "rgba(220,38,38,0.1)" : "rgba(34,197,94,0.08)",
              color: analysis.hotVmpBelowSystem ? "#dc2626" : "var(--color-success)",
            }}
          >
            Hot Vmp {analysis.hotVmp.toFixed(1)}V
          </span>
        )}
        {analysis.totalIsc > 0 && (
          <span
            className="text-[9px] font-bold px-2 py-1 rounded-full"
            style={{
              background: analysis.iscExceedsControllerInput ? "rgba(220,38,38,0.1)" : "rgba(56,189,248,0.08)",
              color: analysis.iscExceedsControllerInput ? "#dc2626" : "#0891b2",
            }}
          >
            Isc {analysis.totalIsc.toFixed(1)}A × {parallel}P
          </span>
        )}
        {linkedController && (
          <span
            className="text-[9px] font-bold px-2 py-1 rounded-full"
            style={{ background: "rgba(34,197,94,0.08)", color: "var(--color-success)" }}
          >
            <i className="ri-link text-[8px] mr-0.5" />
            {linkedController.brand} {linkedController.model}
          </span>
        )}
      </div>

      {/* Expanded editor */}
      {expanded && (
        <div
          className="px-4 pb-4 pt-2 space-y-4"
          style={{ borderTop: "1px solid var(--color-surface-border)" }}
        >
          {/* Panel visual */}
          <PanelGridVisual
            series={series}
            parallel={parallel}
            wattsPerPanel={arr.wattsPerPanel}
            color={color}
          />

          {/* Series/Parallel controls */}
          <div className="grid grid-cols-2 gap-3">
            {/* Series */}
            <div>
              <label
                className="text-[10px] font-bold uppercase tracking-wider block mb-1.5"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Panels per string (Series)
              </label>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onSeriesChange(Math.max(1, series - 1))}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border text-base font-bold cursor-pointer flex-shrink-0"
                  style={{
                    background: "var(--color-surface-alt)",
                    borderColor: "var(--color-surface-border)",
                    color: "var(--color-ink-muted)",
                  }}
                >
                  −
                </button>
                <div
                  className="flex-1 py-1.5 rounded-lg text-sm text-center font-bold"
                  style={{
                    background: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    color: "var(--color-ink)",
                  }}
                >
                  {series}
                </div>
                <button
                  onClick={() => onSeriesChange(Math.min(12, series + 1))}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border text-base font-bold cursor-pointer flex-shrink-0"
                  style={{
                    background: "var(--color-surface-alt)",
                    borderColor: "var(--color-surface-border)",
                    color: "var(--color-ink-muted)",
                  }}
                >
                  +
                </button>
              </div>
              <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                Increases voltage
              </p>
            </div>

            {/* Parallel */}
            <div>
              <label
                className="text-[10px] font-bold uppercase tracking-wider block mb-1.5"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Parallel strings
              </label>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onParallelChange(Math.max(1, parallel - 1))}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border text-base font-bold cursor-pointer flex-shrink-0"
                  style={{
                    background: "var(--color-surface-alt)",
                    borderColor: "var(--color-surface-border)",
                    color: "var(--color-ink-muted)",
                  }}
                >
                  −
                </button>
                <div
                  className="flex-1 py-1.5 rounded-lg text-sm text-center font-bold"
                  style={{
                    background: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    color: "var(--color-ink)",
                  }}
                >
                  {parallel}
                </div>
                <button
                  onClick={() => onParallelChange(Math.min(8, parallel + 1))}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border text-base font-bold cursor-pointer flex-shrink-0"
                  style={{
                    background: "var(--color-surface-alt)",
                    borderColor: "var(--color-surface-border)",
                    color: "var(--color-ink-muted)",
                  }}
                >
                  +
                </button>
              </div>
              <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                Increases current (Ah)
              </p>
            </div>
          </div>

          {/* Electrical summary */}
          {arr.voc && (
            <div
              className="rounded-xl p-3 space-y-1.5"
              style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}
            >
              <p
                className="text-[9px] font-bold uppercase tracking-wider mb-2"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Electrical specs
              </p>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>String Voc (STC)</p>
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                    {analysis.stringVoc.toFixed(1)}V
                  </p>
                </div>
                <div>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Cold Voc (min temp)</p>
                  <p
                    className="text-sm font-bold"
                    style={{ color: analysis.exceedsControllerMaxPv ? "#dc2626" : "#0891b2" }}
                  >
                    {analysis.coldVoc.toFixed(1)}V
                  </p>
                </div>
                <div>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Array Vmp (STC)</p>
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                    {analysis.arrayVmp.toFixed(1)}V
                  </p>
                </div>
                <div>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Hot Vmp (65°C panel)</p>
                  <p
                    className="text-sm font-bold"
                    style={{ color: analysis.hotVmpBelowSystem ? "#dc2626" : "var(--color-success)" }}
                  >
                    {analysis.hotVmp.toFixed(1)}V
                  </p>
                </div>
              </div>
              <div
                className="pt-2 mt-1 flex items-center justify-between"
                style={{ borderTop: "1px solid var(--color-surface-border)" }}
              >
                <div>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Total array power</p>
                  <p className="text-sm font-bold" style={{ color }}>
                    {analysis.totalW}W
                  </p>
                </div>
                <div>
                  <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>Est. MPPT current</p>
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                    ~{analysis.estimatedA}A
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Warnings */}
          {hasIssues && (
            <div
              className="rounded-xl p-3 space-y-2"
              style={{ background: "rgba(220,38,38,0.04)", border: "1px solid rgba(220,38,38,0.2)" }}
            >
              {analysis.exceedsControllerMaxPv && (
                <div className="flex items-start gap-2">
                  <i className="ri-error-warning-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#dc2626" }} />
                  <p className="text-xs" style={{ color: "#dc2626" }}>
                    Cold Voc {analysis.coldVoc.toFixed(1)}V exceeds your MPPT&apos;s {analysis.controllerMaxPv}V PV input max.
                    Reduce series count or choose a controller with higher PV voltage rating.
                  </p>
                </div>
              )}
              {analysis.hotVmpBelowSystem && (
                <div className="flex items-start gap-2">
                  <i className="ri-error-warning-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#dc2626" }} />
                  <p className="text-xs" style={{ color: "#dc2626" }}>
                    Hot Vmp {analysis.hotVmp.toFixed(1)}V may drop below MPPT minimum tracking ({systemVoltage + 5}V).
                    Add one more panel in series.
                  </p>
                </div>
              )}
              {analysis.isOverpoweredForController && !analysis.exceedsControllerMaxPv && (
                <div className="flex items-start gap-2">
                  <i className="ri-alert-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                  <p className="text-xs" style={{ color: "var(--color-warning)" }}>
                    Est. ~{analysis.estimatedA}A but controller handles {analysis.controllerMaxA}A.
                    Controller will clip output. This is safe but consider a higher-amp MPPT.
                  </p>
                </div>
              )}
              {analysis.iscExceedsControllerInput && (
                <div className="flex items-start gap-2">
                  <i className="ri-error-warning-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#dc2626" }} />
                  <p className="text-xs" style={{ color: "#dc2626" }}>
                    Total Isc {analysis.totalIsc.toFixed(1)}A ({arr.isc?.toFixed(1)}A per string × {parallel} strings) may exceed your MPPT&apos;s PV input current capacity (~{(analysis.controllerMaxA ?? 0).toFixed(0)}A). Parallel strings multiply short-circuit current — this can damage the controller even in normal operation. Consider using a separate MPPT per string or a controller with higher PV input current rating.
                  </p>
                </div>
              )}
            </div>
          )}
          {/* ── Per-string fuse warning ── */}
          {analysis.fuseNote && (
            <div
              className="rounded-xl p-3"
              style={{
                background: analysis.cannotFuse ? "rgba(220,38,38,0.04)" : "rgba(56,189,248,0.04)",
                border: `1px solid ${analysis.cannotFuse ? "rgba(220,38,38,0.2)" : "rgba(56,189,248,0.15)"}`,
              }}
            >
              <div className="flex items-start gap-2">
                <i
                  className={`${analysis.cannotFuse ? "ri-error-warning-line" : "ri-information-line"} text-xs flex-shrink-0 mt-0.5`}
                  style={{ color: analysis.cannotFuse ? "#dc2626" : "#0891b2" }}
                />
                <p className="text-xs" style={{ color: analysis.cannotFuse ? "#dc2626" : "#0891b2" }}>
                  {analysis.fuseNote}
                </p>
              </div>
            </div>
          )}
          {!hasIssues && hasWarnings && (
            <div
              className="rounded-xl p-3"
              style={{ background: "rgba(249,115,22,0.04)", border: "1px solid rgba(249,115,22,0.2)" }}
            >
              <div className="flex items-start gap-2">
                <i className="ri-alert-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                <p className="text-xs" style={{ color: "var(--color-warning)" }}>
                  Cold Voc {analysis.coldVoc.toFixed(1)}V is close to controller&apos;s {analysis.controllerMaxPv}V limit.
                  At very cold temperatures, this could exceed the limit. Monitor in winter.
                </p>
              </div>
            </div>
          )}
          {/* Overpaneling info in expanded view */}
      {analysis.overpanelPct !== null && analysis.overpanelPct > 0 && (
        <div
          className="rounded-xl p-3"
          style={{
            background: analysis.overpanelPct > 50 ? "rgba(249,115,22,0.04)" : "rgba(34,197,94,0.04)",
            border: `1px solid ${analysis.overpanelPct > 50 ? "rgba(249,115,22,0.2)" : "rgba(34,197,94,0.15)"}`
          }}
        >
          <div className="flex items-start gap-2">
            <i className="ri-information-line text-xs flex-shrink-0 mt-0.5" style={{ color: analysis.overpanelPct > 50 ? "var(--color-warning)" : "var(--color-success)" }} />
            <p className="text-xs" style={{ color: analysis.overpanelPct > 50 ? "var(--color-warning)" : "var(--color-success)" }}>
              {analysis.overpanelPct > 0
                ? `Overpanelled by ${analysis.overpanelPct}% — controller rated for ${(linkedController as Record<string, unknown>)?.maxPvWatts ?? "??"}W but you have ${analysis.totalW}W of panels. `
                : ""}
              {analysis.overpanelPct > 50
                ? "You will clip on full-sun peak days, losing some potential output. This is safe and common — the MPPT simply limits output to its rated max."
                : "This is within normal overpanelling range (up to 1.3× is standard practice). On most days you'll use all the panel capacity."}
            </p>
          </div>
        </div>
      )}
      {!hasIssues && !hasWarnings && analysis.stringVoc > 0 && linkedController && (
            <div
              className="rounded-xl p-3"
              style={{ background: "rgba(34,197,94,0.04)", border: "1px solid rgba(34,197,94,0.15)" }}
            >
              <div className="flex items-start gap-2">
                <i className="ri-checkbox-circle-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
                <p className="text-xs" style={{ color: "var(--color-success)" }}>
                  Array is compatible with {linkedController.brand} {linkedController.model}. Cold Voc, hot Vmp, and current all check out.
                </p>
              </div>
            </div>
          )}

          {/* MPPT link selector */}
          {controllers.length > 0 && (
            <div>
              <p
                className="text-[10px] font-bold uppercase tracking-wider mb-2"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Connected charge controller
              </p>
              <div className="space-y-1.5">
                <button
                  onClick={() => onControllerLink(null)}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs cursor-pointer transition-all border"
                  style={{
                    background: linkedControllerId === null ? "rgba(156,163,175,0.1)" : "var(--color-surface-alt)",
                    borderColor: linkedControllerId === null ? "rgba(156,163,175,0.3)" : "var(--color-surface-border)",
                    color: "var(--color-ink-muted)",
                  }}
                >
                  <i className="ri-close-circle-line text-xs" />
                  Unlinked
                </button>
                {controllers.map((ctrl) => {
                  const isLinked = linkedControllerId === ctrl.id;
                  return (
                    <button
                      key={ctrl.id}
                      onClick={() => onControllerLink(ctrl.id)}
                      className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs cursor-pointer transition-all border"
                      style={{
                        background: isLinked ? "rgba(34,197,94,0.08)" : "var(--color-surface-alt)",
                        borderColor: isLinked ? "rgba(34,197,94,0.25)" : "var(--color-surface-border)",
                        color: isLinked ? "var(--color-success)" : "var(--color-ink-muted)",
                      }}
                    >
                      <i className={`${isLinked ? "ri-check-fill" : "ri-cpu-line"} text-xs`} />
                      <span className="flex-1 text-left">
                        {ctrl.brand} {ctrl.model} — {ctrl.maxChargeA}A max
                        {ctrl.maxPvVoltage ? ` · ${ctrl.maxPvVoltage}V PV max` : ""}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── System overview stat ─────────────────────────────────────────────────────

function SystemStatPill({
  label,
  value,
  color,
  icon,
}: {
  label: string;
  value: string;
  color: string;
  icon: string;
}) {
  return (
    <div
      className="flex items-center gap-1.5 px-3 py-2 rounded-xl"
      style={{ background: `${color}10`, border: `1px solid ${color}25` }}
    >
      <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
        <i className={`${icon} text-xs`} style={{ color }} />
      </div>
      <div>
        <p className="text-[10px] font-black" style={{ color }}>{value}</p>
        <p className="text-[8px]" style={{ color: `${color}80` }}>{label}</p>
      </div>
    </div>
  );
}

// ── Main export ──────────────────────────────────────────────────────────────

export default function WiringTopologyEditor({
  arrays,
  controllers,
  systemVoltage,
  locationLat,
  onArraysChange,
  onControllersChange,
}: WiringTopologyEditorProps) {
  // Local wiring configs — keyed by array ID
  const [configs, setConfigs] = useState<Record<string, ArrayWiringConfig>>(() => {
    const initial: Record<string, ArrayWiringConfig> = {};
    arrays.forEach((arr) => {
      // Find if this array is linked to any controller via sourceSolarArrayIds
      const linkedCtrl = controllers.find((c) => c.sourceSolarArrayIds.includes(arr.id));
      initial[arr.id] = {
        arrayId: arr.id,
        seriesCount: arr.seriesCount ?? 1,
        parallelCount: arr.parallelCount ?? arr.qty ?? 1,
        linkedControllerId: linkedCtrl?.id ?? null,
      };
    });
    return initial;
  });

  const [saved, setSaved] = useState(false);

  const getConfig = useCallback(
    (arrayId: string): ArrayWiringConfig =>
      configs[arrayId] ?? {
        arrayId,
        seriesCount: 1,
        parallelCount: 1,
        linkedControllerId: null,
      },
    [configs]
  );

  const updateConfig = useCallback(
    (arrayId: string, patch: Partial<ArrayWiringConfig>) => {
      setConfigs((prev) => ({
        ...prev,
        [arrayId]: { ...getConfig(arrayId), ...patch },
      }));
      setSaved(false);
    },
    [getConfig]
  );

  // Aggregate system stats
  const totalW = arrays.reduce((sum, arr) => {
    const cfg = getConfig(arr.id);
    return sum + arr.wattsPerPanel * cfg.seriesCount * cfg.parallelCount;
  }, 0);

  const maxVoc = arrays.reduce((max, arr) => {
    const cfg = getConfig(arr.id);
    const voc = (arr.voc ?? 0) * cfg.seriesCount;
    return Math.max(max, voc);
  }, 0);

  const totalArrays = arrays.length;
  const totalControllers = controllers.length;
  const linkedArrays = arrays.filter((arr) => getConfig(arr.id).linkedControllerId !== null).length;

  // Check for any issues across all arrays
  const allIssues = arrays.flatMap((arr) => {
    const cfg = getConfig(arr.id);
    const ctrl = controllers.find((c) => c.id === cfg.linkedControllerId) ?? null;
    const analysis = analyzeArray(arr, cfg.seriesCount, cfg.parallelCount, ctrl, systemVoltage, locationLat);
    const issues: string[] = [];
    if (analysis.exceedsControllerMaxPv) issues.push("Voc exceeds MPPT PV max");
    if (analysis.hotVmpBelowSystem) issues.push("Hot Vmp below system voltage");
    if (analysis.cannotFuse) issues.push("Fusing impossible — reduce parallel strings");
    return issues;
  });

  const handleApply = useCallback(() => {
    // Update arrays with new series/parallel counts
    const updatedArrays = arrays.map((arr) => {
      const cfg = getConfig(arr.id);
      return {
        ...arr,
        seriesCount: cfg.seriesCount,
        parallelCount: cfg.parallelCount,
        qty: cfg.seriesCount * cfg.parallelCount,
      };
    });
    onArraysChange(updatedArrays);

    // Update controller sourceSolarArrayIds linkages
    const updatedControllers = controllers.map((ctrl) => {
      const linkedArrayIds = arrays
        .filter((arr) => getConfig(arr.id).linkedControllerId === ctrl.id)
        .map((arr) => arr.id);
      return { ...ctrl, sourceSolarArrayIds: linkedArrayIds };
    });
    onControllersChange(updatedControllers);

    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }, [arrays, controllers, getConfig, onArraysChange, onControllersChange]);

  if (arrays.length === 0) {
    return (
      <div
        className="rounded-2xl border p-6 text-center"
        style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
      >
        <div
          className="w-12 h-12 mx-auto mb-3 flex items-center justify-center rounded-2xl"
          style={{ background: "rgba(200,134,10,0.1)" }}
        >
          <i className="ri-sun-line text-xl" style={{ color: "#c8860a" }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
          No solar arrays configured
        </p>
        <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
          Add solar panels in the Solar Panels section above to configure wiring topology.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* System summary */}
      <div
        className="rounded-2xl border p-4"
        style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}
      >
        <div className="flex items-center gap-2 mb-3">
          <i className="ri-node-tree text-xs" style={{ color: "var(--color-ink-faint)" }} />
          <p
            className="text-[10px] font-black uppercase tracking-widest"
            style={{ color: "var(--color-ink-faint)" }}
          >
            System Wiring Overview
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <SystemStatPill
            label="total solar"
            value={`${totalW}W`}
            color="#c8860a"
            icon="ri-sun-line"
          />
          <SystemStatPill
            label="arrays"
            value={`${totalArrays}`}
            color="#0891b2"
            icon="ri-layout-masonry-line"
          />
          {totalControllers > 0 && (
            <SystemStatPill
              label={`${linkedArrays}/${totalArrays} linked`}
              value={`${totalControllers} MPPT`}
              color="#059669"
              icon="ri-cpu-line"
            />
          )}
          {maxVoc > 0 && (
            <SystemStatPill
              label="max Voc"
              value={`${maxVoc.toFixed(0)}V`}
              color="#6366f1"
              icon="ri-flashlight-line"
            />
          )}
        </div>
        {allIssues.length > 0 && (
          <div
            className="mt-3 flex items-center gap-2 px-3 py-2 rounded-xl"
            style={{ background: "rgba(220,38,38,0.06)", border: "1px solid rgba(220,38,38,0.2)" }}
          >
            <i className="ri-error-warning-line text-xs flex-shrink-0" style={{ color: "#dc2626" }} />
            <p className="text-xs" style={{ color: "#dc2626" }}>
              {allIssues.length} wiring issue{allIssues.length !== 1 ? "s" : ""} detected — expand arrays below to fix
            </p>
          </div>
        )}
      </div>

      {/* Per-array editors */}
      {arrays.map((arr, i) => {
        const cfg = getConfig(arr.id);
        return (
          <ArrayEditorRow
            key={arr.id}
            arr={arr}
            series={cfg.seriesCount}
            parallel={cfg.parallelCount}
            linkedControllerId={cfg.linkedControllerId}
            controllers={controllers}
            systemVoltage={systemVoltage}
            locationLat={locationLat}
            onSeriesChange={(v) => updateConfig(arr.id, { seriesCount: v })}
            onParallelChange={(v) => updateConfig(arr.id, { parallelCount: v })}
            onControllerLink={(ctrlId) => updateConfig(arr.id, { linkedControllerId: ctrlId })}
            index={i}
          />
        );
      })}

      {/* Apply / info */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleApply}
          className="flex-1 flex items-center justify-center gap-2 py-3 rounded-2xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all"
          style={{
            background: saved ? "var(--color-success)" : "#c8860a",
          }}
        >
          {saved ? (
            <>
              <i className="ri-check-line" /> Wiring saved
            </>
          ) : (
            <>
              <i className="ri-save-line" /> Apply wiring configuration
            </>
          )}
        </button>
      </div>

      <p className="text-[10px] text-center" style={{ color: "var(--color-ink-faint)" }}>
        Series wiring increases voltage. Parallel wiring increases current (Ah). Cold Voc must not exceed your MPPT&apos;s PV input limit.
      </p>
    </div>
  );
}