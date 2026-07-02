import { useState, useMemo, useEffect } from "react";
import { recordToolVisit } from "@/hooks/useRecentTools";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { usePageHelp } from "@/contexts/PageHelpContext";
import SystemContextBanner, { type SystemContext } from "@/components/feature/SystemContextBanner";
import ReportPageIssue from "@/components/feature/ReportPageIssue";
import CalculatorStatusBanner from "@/components/feature/CalculatorStatusBanner";
import FieldTooltip from "@/components/base/FieldTooltip";
import ToolHistoryPanel from "@/components/feature/ToolHistoryPanel";
import { useToolHistory, type ToolHistoryEntry } from "@/hooks/useToolHistory";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";

const PANEL_CHECKER_HELP: import("@/components/feature/PageHelpDrawer").PageHelpContent = {
  title: "Panel Compatibility Checker",
  subtitle: "Check if two panels can be wired together — series or parallel",
  icon: "ri-layout-grid-line",
  color: "var(--color-warning)",
  overview: "Check whether two solar panels can be wired together in series or parallel. The tool analyses voltage and current specs to flag mismatches, calculate net output, and recommend the best configuration.",
  steps: [
    { num: "01", icon: "ri-flashlight-line", title: "Set system voltage & MPPT limit", desc: "Choose your battery system voltage (12V or 24V) and your MPPT controller's maximum input voltage. This is critical for series wiring safety." },
    { num: "02", icon: "ri-sun-line", title: "Select Panel A", desc: "Pick a preset panel from the dropdown or choose 'Custom' to enter specs from your panel's datasheet (Voc, Vmp, Isc, Imp, watts)." },
    { num: "03", icon: "ri-sun-line", title: "Select Panel B", desc: "Select the second panel you want to wire with Panel A. Set the quantity for each panel." },
    { num: "04", icon: "ri-bar-chart-line", title: "Read the results", desc: "The tool analyses both parallel and series connections, showing net output, mismatch losses, and a compatibility score out of 100." },
    { num: "05", icon: "ri-shield-check-line", title: "Check the recommendation", desc: "The banner at the top tells you which connection works best — or if the panels are fundamentally incompatible and need separate MPPT controllers." },
  ],
  tips: [
    { icon: "ri-error-warning-line", type: "warning", text: "Never exceed your MPPT's max Voc in series — Voc rises in cold weather. Always leave 10–15% headroom." },
    { icon: "ri-information-line", type: "info", text: "A score of 75+ means the panels work well together. Below 50 means significant power loss from mismatch." },
    { icon: "ri-information-line", type: "info", text: "If panels are incompatible, two separate MPPT controllers (one per panel type) is the cleanest solution." },
    { icon: "ri-check-line", type: "success", text: "Parallel wiring is more forgiving of voltage mismatch. Series wiring is more sensitive to current mismatch." },
  ],
  relatedLinks: [
    { label: "Solar Wiring Config", to: "/solar-wiring", icon: "ri-sun-line" },
    { label: "Cable & Fuse Checker", to: "/cable-checker", icon: "ri-git-branch-line" },
    { label: "Component Wizard", to: "/component-wizard", icon: "ri-stack-line" },
    { label: "Site Guide", to: "/site-guide", icon: "ri-map-2-line" },
  ],
};

// ── Panel presets (common off-grid panels) ───────────────────────────────────
interface PanelPreset {
  id: string;
  label: string;
  brand: string;
  watts: number;
  voc: number;       // Open circuit voltage
  vmp: number;       // Voltage at max power
  isc: number;       // Short circuit current
  imp: number;       // Current at max power
  type: "mono" | "poly" | "flex" | "portable";
  cells: number;
  portable?: boolean;
  hasBuiltInController?: boolean;
}

const PANEL_PRESETS: PanelPreset[] = [
  { id: "100w-12v-mono", label: "100W 12V Mono", brand: "Generic", watts: 100, voc: 22.5, vmp: 18.9, isc: 5.8, imp: 5.3, type: "mono", cells: 36 },
  { id: "150w-12v-mono", label: "150W 12V Mono", brand: "Generic", watts: 150, voc: 22.8, vmp: 19.2, isc: 8.5, imp: 7.8, type: "mono", cells: 36 },
  { id: "200w-12v-mono", label: "200W 12V Mono", brand: "Generic", watts: 200, voc: 24.3, vmp: 20.5, isc: 10.2, imp: 9.7, type: "mono", cells: 40 },
  { id: "200w-24v-mono", label: "200W 24V Mono", brand: "Generic", watts: 200, voc: 45.0, vmp: 37.8, isc: 5.8, imp: 5.3, type: "mono", cells: 72 },
  { id: "250w-24v-mono", label: "250W 24V Mono", brand: "Generic", watts: 250, voc: 37.5, vmp: 31.2, isc: 8.5, imp: 8.0, type: "mono", cells: 60 },
  { id: "300w-24v-mono", label: "300W 24V Mono", brand: "Generic", watts: 300, voc: 40.8, vmp: 34.2, isc: 9.5, imp: 8.8, type: "mono", cells: 60 },
  { id: "400w-24v-mono", label: "400W 24V Mono", brand: "Generic", watts: 400, voc: 49.5, vmp: 41.6, isc: 10.2, imp: 9.6, type: "mono", cells: 72 },
  { id: "100w-flex", label: "100W Flexible Mono", brand: "Generic", watts: 100, voc: 22.5, vmp: 18.9, isc: 5.8, imp: 5.3, type: "flex", cells: 36 },
  { id: "160w-flex", label: "160W Flexible Mono", brand: "Generic", watts: 160, voc: 22.8, vmp: 19.2, isc: 9.0, imp: 8.3, type: "flex", cells: 36 },
  { id: "175w-12v-poly", label: "175W 12V Poly", brand: "Generic", watts: 175, voc: 23.5, vmp: 19.8, isc: 9.5, imp: 8.8, type: "poly", cells: 36 },
  { id: "custom", label: "Custom Panel", brand: "Custom", watts: 0, voc: 0, vmp: 0, isc: 0, imp: 0, type: "mono", cells: 36 },
];

// ── Portable panel presets ────────────────────────────────────────────────────
const PORTABLE_PANEL_PRESETS: PanelPreset[] = [
  { id: "p-60w-builtin", label: "60W Suitcase (built-in controller)", brand: "Generic", watts: 60, voc: 21.6, vmp: 18.0, isc: 3.6, imp: 3.3, type: "portable", cells: 36, portable: true, hasBuiltInController: true },
  { id: "p-100w-builtin", label: "100W Suitcase (built-in controller)", brand: "Generic", watts: 100, voc: 22.5, vmp: 18.9, isc: 5.8, imp: 5.3, type: "portable", cells: 36, portable: true, hasBuiltInController: true },
  { id: "p-120w-builtin", label: "120W Folding (built-in controller)", brand: "Generic", watts: 120, voc: 22.8, vmp: 19.2, isc: 6.8, imp: 6.3, type: "portable", cells: 36, portable: true, hasBuiltInController: true },
  { id: "p-160w-bare", label: "160W Folding (bare panel, no controller)", brand: "Generic", watts: 160, voc: 22.8, vmp: 19.2, isc: 9.0, imp: 8.3, type: "portable", cells: 36, portable: true, hasBuiltInController: false },
  { id: "p-200w-bare", label: "200W Folding (bare panel, no controller)", brand: "Generic", watts: 200, voc: 24.3, vmp: 20.5, isc: 10.2, imp: 9.7, type: "portable", cells: 40, portable: true, hasBuiltInController: false },
  { id: "p-300w-bare", label: "300W Folding (bare panel, no controller)", brand: "Generic", watts: 300, voc: 40.8, vmp: 34.2, isc: 9.5, imp: 8.8, type: "portable", cells: 60, portable: true, hasBuiltInController: false },
  { id: "p-custom", label: "Custom Portable Panel", brand: "Custom", watts: 0, voc: 0, vmp: 0, isc: 0, imp: 0, type: "portable", cells: 36, portable: true, hasBuiltInController: false },
];

// ── Portable panel compatibility checker ─────────────────────────────────────
interface PortableCheckResult {
  wiringMode: "direct" | "mppt-existing" | "mppt-new";
  compatible: boolean;
  issues: string[];
  warnings: string[];
  tips: string[];
  dailyYieldWh: number;
  chargeCurrent: number;
}

function analysePortablePanel(
  panel: PanelPreset,
  qty: number,
  systemVoltage: number,
  mpptMaxVdc: number | null,
  mpptMaxCurrentA: number | null,
  batteryAh: number,
  wiringMode: "direct" | "mppt-existing" | "mppt-new"
): PortableCheckResult {
  const issues: string[] = [];
  const warnings: string[] = [];
  const tips: string[] = [];

  const totalWp = panel.watts * qty;
  const totalVoc = panel.voc * qty; // series would multiply, but portable panels are usually single
  const totalIsc = panel.isc * qty; // parallel adds current
  const dailyYieldWh = Math.round(totalWp * 4 * 0.75); // assume 4h sun, 75% efficiency

  let chargeCurrent = 0;

  if (wiringMode === "direct") {
    // Direct to battery — only valid for panels with built-in controllers
    if (!panel.hasBuiltInController) {
      issues.push("This panel has no built-in charge controller. Connecting directly to a battery without a controller will overcharge and damage the battery.");
    }
    chargeCurrent = panel.hasBuiltInController ? Math.round(totalWp / systemVoltage) : 0;
    if (batteryAh > 0 && chargeCurrent > batteryAh * 0.3) {
      warnings.push(`Charge current (${chargeCurrent}A) exceeds 30% of battery capacity (${Math.round(batteryAh * 0.3)}A). This may stress the battery — consider a lower charge rate.`);
    }
    tips.push("Built-in controllers are typically PWM — less efficient than MPPT but fine for small portable panels.");
    tips.push("Keep cable runs short to minimise voltage drop when charging direct.");
  } else if (wiringMode === "mppt-existing") {
    // Connecting to an existing MPPT controller
    if (mpptMaxVdc !== null && totalVoc > mpptMaxVdc) {
      issues.push(`Panel Voc (${totalVoc.toFixed(1)}V) exceeds your MPPT's max input voltage (${mpptMaxVdc}V). This will damage the controller.`);
    } else if (mpptMaxVdc !== null && totalVoc > mpptMaxVdc * 0.9) {
      warnings.push(`Panel Voc (${totalVoc.toFixed(1)}V) is within 10% of MPPT max (${mpptMaxVdc}V). In cold weather Voc rises — leave more headroom.`);
    }
    if (mpptMaxCurrentA !== null) {
      const existingCurrent = mpptMaxCurrentA * 0.7; // assume 70% already used by fixed array
      const remainingCapacity = mpptMaxCurrentA - existingCurrent;
      chargeCurrent = Math.round(totalWp / systemVoltage);
      if (chargeCurrent > remainingCapacity) {
        warnings.push(`Adding ${chargeCurrent}A from this panel may exceed your MPPT's remaining capacity. Check your controller's total input current limit.`);
      }
    }
    tips.push("When adding a portable panel to an existing MPPT, wire it in parallel with the fixed array — voltages must match closely.");
    tips.push("Use a blocking diode on the portable panel string to prevent reverse current when the portable is disconnected.");
  } else {
    // Dedicated new MPPT controller
    chargeCurrent = Math.round(totalWp / systemVoltage);
    if (batteryAh > 0 && chargeCurrent > batteryAh * 0.5) {
      warnings.push(`Charge current (${chargeCurrent}A) is high relative to battery capacity (${batteryAh}Ah). Ensure your battery BMS can handle this rate.`);
    }
    tips.push("A dedicated MPPT controller for the portable panel gives maximum flexibility — you can use it independently of the fixed array.");
    tips.push(`For a ${totalWp}W portable panel at ${systemVoltage}V, a ${Math.ceil(chargeCurrent * 1.25)}A MPPT controller is recommended (25% headroom).`);
  }

  const compatible = issues.length === 0;
  return { wiringMode, compatible, issues, warnings, tips, dailyYieldWh, chargeCurrent };
}

// Common MPPT max input voltages
const MPPT_MAX_VOLTAGES = [50, 75, 100, 150, 200, 250];

interface PanelConfig {
  preset: PanelPreset | null;
  custom: Partial<PanelPreset>;
  qty: number;
}

function emptyConfig(): PanelConfig {
  return { preset: null, custom: {}, qty: 1 };
}

function resolvePanel(cfg: PanelConfig): PanelPreset | null {
  if (!cfg.preset) return null;
  if (cfg.preset.id === "custom") {
    const c = cfg.custom;
    if (!c.watts || !c.voc || !c.vmp || !c.isc || !c.imp) return null;
    return { ...cfg.preset, ...c } as PanelPreset;
  }
  return cfg.preset;
}

// ── Compatibility analysis ───────────────────────────────────────────────────
interface ConnectionResult {
  mode: "parallel" | "series";
  qtyA: number;
  qtyB: number;
  // Gross (nameplate sum)
  grossWatts: number;
  // Net effective output after mismatch losses
  netVmp: number;       // effective operating voltage
  netImp: number;       // effective operating current
  netWatts: number;     // net usable power (Vmp × Imp)
  mismatchLossW: number;
  mismatchLossPct: number;
  // Array open-circuit / short-circuit
  arrayVoc: number;
  arrayIsc: number;
  compatible: boolean;
  issues: string[];
  warnings: string[];
  tips: string[];
  score: number; // 0-100
}

function analyseConnection(
  panelA: PanelPreset,
  panelB: PanelPreset,
  qtyA: number,
  qtyB: number,
  mode: "parallel" | "series",
  systemVoltage: number,
  mpptMaxVdc: number
): ConnectionResult {
  const issues: string[] = [];
  const warnings: string[] = [];
  const tips: string[] = [];
  let score = 100;

  let arrayVoc: number;
  let arrayIsc: number;
  let netVmp: number;
  let netImp: number;
  let grossWatts: number;

  if (mode === "parallel") {
    // In parallel: voltages must match, currents add.
    // Net Vmp = lower of the two (higher panel dragged down).
    // Net Imp = sum of both strings' Imp, but the higher-Vmp panel loses power
    // proportional to how far its Vmp is dragged down.
    const vmpA = panelA.vmp;
    const vmpB = panelB.vmp;
    const vocA = panelA.voc;
    const vocB = panelB.voc;

    arrayVoc = Math.min(vocA, vocB);
    arrayIsc = panelA.isc * qtyA + panelB.isc * qtyB;

    // Effective operating point: constrained Vmp
    netVmp = Math.min(vmpA, vmpB);
    // Each string's Imp at the constrained Vmp (simplified: assume linear I-V near Vmp)
    const impAeff = panelA.imp * qtyA * (netVmp / vmpA);
    const impBeff = panelB.imp * qtyB * (netVmp / vmpB);
    netImp = impAeff + impBeff;

    grossWatts = panelA.watts * qtyA + panelB.watts * qtyB;

    const vmpDiff = Math.abs(vmpA - vmpB) / Math.max(vmpA, vmpB);
    if (vmpDiff > 0.15) {
      issues.push(`Vmp mismatch is ${Math.round(vmpDiff * 100)}% — the higher-voltage panel is dragged down to ${netVmp.toFixed(1)}V, losing significant power.`);
      score -= 40;
    } else if (vmpDiff > 0.05) {
      warnings.push(`Vmp differs by ${Math.round(vmpDiff * 100)}% — minor power loss from the higher-voltage panel being constrained to ${netVmp.toFixed(1)}V.`);
      score -= 15;
    }

    const vocDiff = Math.abs(vocA - vocB) / Math.max(vocA, vocB);
    if (vocDiff > 0.20) {
      issues.push(`Voc mismatch of ${Math.round(vocDiff * 100)}% — reverse current may flow from the higher-voltage panel into the lower one. Blocking diodes required.`);
      score -= 30;
    }

    if (netVmp < systemVoltage * 1.1) {
      issues.push(`Effective array Vmp (${netVmp.toFixed(1)}V) is too close to or below system voltage (${systemVoltage}V). MPPT controller won't operate efficiently.`);
      score -= 35;
    }

    tips.push("Parallel connection keeps voltage low — good for 12V systems with short cable runs.");
    tips.push("Use a blocking diode on each panel string to prevent reverse current if Voc values differ.");

  } else {
    // Series: voltages add, current limited by the lower-current panel.
    // Net Vmp = sum of each panel's Vmp × qty.
    // Net Imp = lower of the two panels' Imp (higher-current panel throttled).
    const vocA = panelA.voc * qtyA;
    const vocB = panelB.voc * qtyB;
    const vmpA = panelA.vmp * qtyA;
    const vmpB = panelB.vmp * qtyB;

    arrayVoc = vocA + vocB;
    arrayIsc = Math.min(panelA.isc, panelB.isc);

    netVmp = vmpA + vmpB;
    // Current limited by the weaker panel
    netImp = Math.min(panelA.imp, panelB.imp);

    grossWatts = panelA.watts * qtyA + panelB.watts * qtyB;

    const iscDiff = Math.abs(panelA.isc - panelB.isc) / Math.max(panelA.isc, panelB.isc);
    if (iscDiff > 0.15) {
      issues.push(`Isc mismatch is ${Math.round(iscDiff * 100)}% — in series, current is capped at ${Math.min(panelA.isc, panelB.isc).toFixed(1)}A (the weaker panel). The higher-current panel is throttled.`);
      score -= 40;
    } else if (iscDiff > 0.05) {
      warnings.push(`Isc differs by ${Math.round(iscDiff * 100)}% — minor power loss from current mismatch in series.`);
      score -= 15;
    }

    if (arrayVoc > mpptMaxVdc) {
      issues.push(`Array Voc (${arrayVoc.toFixed(1)}V) EXCEEDS MPPT max input voltage (${mpptMaxVdc}V). This will damage or destroy your charge controller.`);
      score -= 60;
    } else if (arrayVoc > mpptMaxVdc * 0.9) {
      warnings.push(`Array Voc (${arrayVoc.toFixed(1)}V) is within 10% of MPPT max (${mpptMaxVdc}V). In cold weather Voc rises — leave more headroom.`);
      score -= 20;
    }

    tips.push("Series connection raises voltage — reduces current and allows thinner cable runs.");
    tips.push("Higher array voltage improves MPPT efficiency, especially with long cable runs.");
  }

  // Cell type mismatch
  if (panelA.type !== panelB.type) {
    warnings.push(`Panel types differ (${panelA.type} vs ${panelB.type}) — different temperature coefficients may cause performance variation.`);
    score -= 10;
  }

  // Cell count mismatch in series
  if (mode === "series" && panelA.cells !== panelB.cells) {
    warnings.push(`Different cell counts (${panelA.cells} vs ${panelB.cells} cells) — voltage steps won't be equal, reducing MPPT tracking accuracy.`);
    score -= 10;
  }

  score = Math.max(0, score);
  const compatible = issues.length === 0;

  // Net usable watts = effective Vmp × effective Imp
  const netWatts = netVmp * netImp;
  const mismatchLossW = Math.max(0, grossWatts - netWatts);
  const mismatchLossPct = grossWatts > 0 ? (mismatchLossW / grossWatts) * 100 : 0;

  return {
    mode,
    qtyA,
    qtyB,
    grossWatts,
    netVmp,
    netImp,
    netWatts,
    mismatchLossW,
    mismatchLossPct,
    arrayVoc,
    arrayIsc,
    compatible,
    issues,
    warnings,
    tips,
    score,
  };
}

// Find best qty combination to make panels compatible
function findCompatibleQtyCombination(
  panelA: PanelPreset,
  panelB: PanelPreset,
  systemVoltage: number,
  mpptMaxVdc: number
): { qtyA: number; qtyB: number; mode: "parallel" | "series"; reason: string } | null {
  let bestScore = -1;
  let best: { qtyA: number; qtyB: number; mode: "parallel" | "series"; reason: string } | null = null;

  for (let qa = 1; qa <= 4; qa++) {
    for (let qb = 1; qb <= 4; qb++) {
      if (qa === 1 && qb === 1) continue; // skip base case
      for (const mode of ["parallel", "series"] as const) {
        const result = analyseConnection(panelA, panelB, qa, qb, mode, systemVoltage, mpptMaxVdc);
        if (result.compatible && result.score > bestScore) {
          bestScore = result.score;
          best = {
            qtyA: qa,
            qtyB: qb,
            mode,
            reason: `${qa}× Panel A + ${qb}× Panel B in ${mode} — score ${result.score}/100`,
          };
        }
      }
    }
  }
  return best;
}

// ── Panel selector component ─────────────────────────────────────────────────
function PanelSelector({
  label,
  config,
  onChange,
}: {
  label: string;
  config: PanelConfig;
  onChange: (c: PanelConfig) => void;
}) {
  const isCustom = config.preset?.id === "custom";

  return (
    <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
      <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>{label}</p>

      {/* Preset selector */}
      <div className="mb-4">
        <label className="block text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Panel model</label>
        <select
          value={config.preset?.id ?? ""}
          onChange={(e) => {
            const found = PANEL_PRESETS.find((p) => p.id === e.target.value) ?? null;
            onChange({ ...config, preset: found, custom: {} });
          }}
          className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none cursor-pointer border"
          style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
        >
          <option value="">— Select a panel —</option>
          {PANEL_PRESETS.filter((p) => p.id !== "custom").map((p) => (
            <option key={p.id} value={p.id}>{p.label} (Voc {p.voc}V, {p.isc}A)</option>
          ))}
          <option value="custom">Custom — enter specs manually</option>
        </select>
      </div>

      {/* Custom fields */}
      {isCustom && (
        <div className="grid grid-cols-2 gap-3 mb-4 p-4 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
          <p className="col-span-2 text-[10px] uppercase tracking-widest font-bold mb-1" style={{ color: "var(--color-ink-faint)" }}>Enter panel specs from datasheet</p>
          {[
            { key: "watts", label: "Rated Power (W)", placeholder: "e.g. 200" },
            { key: "voc", label: "Voc (V)", placeholder: "e.g. 24.3", tooltip: "Open Circuit Voltage — the panel's maximum voltage with no load. Never exceed your MPPT's Voc limit, especially in cold weather when Voc rises." },
            { key: "vmp", label: "Vmp (V)", placeholder: "e.g. 20.5", tooltip: "Voltage at Maximum Power — the working voltage your MPPT tracks to extract peak power from the panel." },
            { key: "isc", label: "Isc (A)", placeholder: "e.g. 10.2", tooltip: "Short Circuit Current — the panel's maximum current output. Used to check series compatibility and size fuses." },
            { key: "imp", label: "Imp (A)", placeholder: "e.g. 9.7", tooltip: "Current at Maximum Power — the working current at rated wattage. In series wiring, the lower Imp panel limits the whole string." },
            { key: "cells", label: "Cell count", placeholder: "e.g. 36" },
          ].map(({ key, label: fl, placeholder, tooltip }) => (
            <div key={key}>
              <label className="flex items-center gap-1 text-[10px] mb-1" style={{ color: "var(--color-ink-muted)" }}>
                {fl}
                {tooltip && <FieldTooltip text={tooltip} />}
              </label>
              <input
                type="number"
                placeholder={placeholder}
                value={(config.custom as Record<string, number>)[key] ?? ""}
                onChange={(e) => onChange({
                  ...config,
                  custom: { ...config.custom, [key]: parseFloat(e.target.value) || 0 },
                })}
                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                style={{ background: "#fff", borderColor: "#d0c9bc", color: "#1c2b1e" }}
              />
            </div>
          ))}
          <div className="col-span-2">
            <label className="block text-[10px] mb-1" style={{ color: "var(--color-ink-muted)" }}>Panel type</label>
            <select
              value={config.custom.type ?? "mono"}
              onChange={(e) => onChange({ ...config, custom: { ...config.custom, type: e.target.value as "mono" | "poly" | "flex" } })}
              className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none cursor-pointer border"
              style={{ background: "#fff", borderColor: "#d0c9bc", color: "#1c2b1e" }}
            >
              <option value="mono">Monocrystalline</option>
              <option value="poly">Polycrystalline</option>
              <option value="flex">Flexible</option>
            </select>
          </div>
        </div>
      )}

      {/* Qty */}
      <div>
        <label className="block text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Quantity</label>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onChange({ ...config, qty: Math.max(1, config.qty - 1) })}
            className="w-9 h-9 flex items-center justify-center rounded-lg border cursor-pointer transition-colors"
            style={{ background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }}
          >
            <i className="ri-subtract-line text-sm" />
          </button>
          <span className="w-10 text-center font-bold text-base" style={{ color: "var(--color-ink)" }}>{config.qty}</span>
          <button
            onClick={() => onChange({ ...config, qty: Math.min(4, config.qty + 1) })}
            className="w-9 h-9 flex items-center justify-center rounded-lg border cursor-pointer transition-colors"
            style={{ background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }}
          >
            <i className="ri-add-line text-sm" />
          </button>
        </div>
      </div>

      {/* Resolved specs preview */}
      {config.preset && config.preset.id !== "custom" && (
        <div className="mt-4 grid grid-cols-3 gap-2">
          {[
            { label: "Watts", value: `${config.preset.watts}W` },
            { label: "Voc", value: `${config.preset.voc}V`, tooltip: "Open Circuit Voltage — the panel's maximum voltage with no load. Never exceed your MPPT's Voc limit, especially in cold weather when Voc rises." },
            { label: "Vmp", value: `${config.preset.vmp}V`, tooltip: "Voltage at Maximum Power — the working voltage your MPPT tracks to extract peak power from the panel." },
            { label: "Isc", value: `${config.preset.isc}A`, tooltip: "Short Circuit Current — the panel's maximum current output. Used to check series compatibility and size fuses." },
            { label: "Imp", value: `${config.preset.imp}A`, tooltip: "Current at Maximum Power — the working current at rated wattage. In series wiring, the lower Imp panel limits the whole string." },
            { label: "Cells", value: config.preset.cells },
          ].map(({ label: l, value: v, tooltip }) => (
            <div key={l} className="rounded-lg px-2.5 py-2 text-center border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
              <p className="text-[9px] uppercase tracking-widest flex items-center justify-center gap-0.5" style={{ color: "var(--color-ink-faint)" }}>
                {l}
                {tooltip && <FieldTooltip text={tooltip} />}
              </p>
              <p className="text-xs font-bold mt-0.5" style={{ color: "var(--color-ink)" }}>{v}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Result card ──────────────────────────────────────────────────────────────
function ResultCard({ result, label }: { result: ConnectionResult; label: string }) {
  const [expanded, setExpanded] = useState(true);

  const scoreColor =
    result.score >= 75 ? "" :
    result.score >= 45 ? "" :
    "";
  const scoreColorStyle =
    result.score >= 75 ? { color: "var(--color-success)" } :
    result.score >= 45 ? { color: "var(--color-warning)" } :
    { color: "var(--color-danger)" };

  const scoreBgStyle =
    result.score >= 75
      ? { background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }
      : result.score >= 45
      ? { background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }
      : { background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" };

  return (
    <div className={`rounded-2xl border overflow-hidden`} style={scoreBgStyle}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center gap-4 px-5 py-4 cursor-pointer text-left transition-colors"
      >
        <div className={`w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0`} style={scoreBgStyle}>
          <i className={`${result.mode === "parallel" ? "ri-git-merge-line" : "ri-git-branch-line"} text-lg`} style={scoreColorStyle} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{label}</p>
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border`} style={{ ...scoreBgStyle, ...scoreColorStyle }}>
              {result.compatible ? "COMPATIBLE" : "ISSUES FOUND"}
            </span>
          </div>
          <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
            {result.qtyA}× A + {result.qtyB}× B · <strong style={{ color: "var(--color-ink)" }}>{Math.round(result.netWatts)}W net</strong> · Voc {result.arrayVoc.toFixed(1)}V · {result.mismatchLossPct > 1 ? `${result.mismatchLossPct.toFixed(0)}% loss` : "minimal loss"}
          </p>
        </div>
        <div className="flex items-center gap-3 flex-shrink-0">
          <div className="text-right">
            <p className={`text-xl font-extrabold`} style={scoreColorStyle}>{result.score}</p>
            <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>/ 100</p>
          </div>
          <div className="w-6 h-6 flex items-center justify-center">
            <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
          </div>
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
          {/* Net output */}
          <div className="py-4">
            <p className="text-[9px] uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Net Array Output (after mismatch)</p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Net Power", value: `${Math.round(result.netWatts)}W`, sub: "usable output", highlight: true },
                { label: "Eff. Vmp", value: `${result.netVmp.toFixed(1)}V`, sub: "operating voltage", highlight: false },
                { label: "Eff. Imp", value: `${result.netImp.toFixed(1)}A`, sub: "operating current", highlight: false },
                { label: "Mismatch Loss", value: result.mismatchLossPct < 0.5 ? "< 1%" : `${result.mismatchLossPct.toFixed(1)}%`, sub: `${Math.round(result.mismatchLossW)}W lost`, highlight: false },
              ].map(({ label: l, value: v, sub, highlight }) => (
                <div key={l} className={`rounded-xl px-3 py-3 text-center border`} style={highlight ? { background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.2)" } : { background: "#faf8f4", borderColor: "#e0dbd0" }}>
                  <p className="text-[9px] uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>{l}</p>
                  <p className={`text-base font-bold ${highlight ? "text-[#f97316]" : ""}`} style={!highlight ? { color: "#1c2b1e" } : {}}>{v}</p>
                  <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{sub}</p>
                </div>
              ))}
            </div>
            {/* Gross vs net comparison */}
            <div className="mt-3 flex items-center gap-3 rounded-xl px-4 py-2.5 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
              <i className="ri-information-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                Nameplate total: <span className="font-semibold" style={{ color: "var(--color-ink)" }}>{result.grossWatts}W</span> · Effective output: <span className="font-semibold" style={{ color: "var(--color-ink)" }}>{Math.round(result.netWatts)}W</span> · Array Voc: <span className="font-semibold" style={{ color: "var(--color-ink)" }}>{result.arrayVoc.toFixed(1)}V</span> · Isc: <span className="font-semibold" style={{ color: "var(--color-ink)" }}>{result.arrayIsc.toFixed(1)}A</span>
              </p>
            </div>
          </div>

          {/* Issues */}
          {result.issues.length > 0 && (
            <div className="space-y-2 mb-3">
              {result.issues.map((issue, i) => (
                <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 mb-2 border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" style={{ background: "#fff5f5" }}>
                  <i className="ri-error-warning-line text-[var(--color-danger)] text-sm flex-shrink-0 mt-0.5" />
                  <p className="text-xs leading-relaxed text-[var(--color-danger)]">{issue}</p>
                </div>
              ))}
            </div>
          )}

          {/* Warnings */}
          {result.warnings.length > 0 && (
            <div className="space-y-2 mb-3">
              {result.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 mb-2 border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" style={{ background: "#fffbeb" }}>
                  <i className="ri-alert-line text-[var(--color-warning)] text-sm flex-shrink-0 mt-0.5" />
                  <p className="text-xs leading-relaxed text-[var(--color-warning)]">{w}</p>
                </div>
              ))}
            </div>
          )}

          {/* Tips */}
          {result.tips.length > 0 && (
            <div className="space-y-2">
              {result.tips.map((t, i) => (
                <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 mb-2 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                  <i className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
                  <p className="text-xs leading-relaxed italic" style={{ color: "#5a6b5c" }}>{t}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Portable panel selector ───────────────────────────────────────────────────
function PortablePanelSelector({
  config,
  onChange,
}: {
  config: PanelConfig;
  onChange: (c: PanelConfig) => void;
}) {
  const isCustom = config.preset?.id === "p-custom";

  return (
    <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
      <p className="text-xs font-bold uppercase tracking-widest font-bold mb-4" style={{ color: "var(--color-ink-faint)" }}>Portable Panel</p>
      <div className="mb-4">
        <label className="block text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Panel model</label>
        <select
          value={config.preset?.id ?? ""}
          onChange={(e) => {
            const found = PORTABLE_PANEL_PRESETS.find((p) => p.id === e.target.value) ?? null;
            onChange({ ...config, preset: found, custom: {} });
          }}
          className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none cursor-pointer border"
          style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
        >
          <option value="">— Select a portable panel —</option>
          {PORTABLE_PANEL_PRESETS.filter((p) => p.id !== "p-custom").map((p) => (
            <option key={p.id} value={p.id}>{p.label} (Voc {p.voc}V, {p.isc}A)</option>
          ))}
          <option value="p-custom">Custom — enter specs manually</option>
        </select>
      </div>

      {isCustom && (
        <div className="grid grid-cols-2 gap-3 mb-4 p-4 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
          <p className="col-span-2 text-[10px] uppercase tracking-widest font-bold mb-1" style={{ color: "var(--color-ink-faint)" }}>Enter panel specs from datasheet</p>
          {[
            { key: "watts", label: "Rated Power (W)", placeholder: "e.g. 120" },
            { key: "voc", label: "Voc (V)", placeholder: "e.g. 22.5" },
            { key: "vmp", label: "Vmp (V)", placeholder: "e.g. 18.9" },
            { key: "isc", label: "Isc (A)", placeholder: "e.g. 6.8" },
            { key: "imp", label: "Imp (A)", placeholder: "e.g. 6.3" },
          ].map(({ key, label: fl, placeholder }) => (
            <div key={key}>
              <label className="block text-[10px] mb-1" style={{ color: "var(--color-ink-muted)" }}>{fl}</label>
              <input
                type="number"
                placeholder={placeholder}
                value={(config.custom as Record<string, number>)[key] ?? ""}
                onChange={(e) => onChange({
                  ...config,
                  custom: { ...config.custom, [key]: parseFloat(e.target.value) || 0 },
                })}
                className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                style={{ background: "#fff", borderColor: "#d0c9bc", color: "#1c2b1e" }}
              />
            </div>
          ))}
          <div className="col-span-2">
            <label className="block text-[10px] mb-1" style={{ color: "var(--color-ink-muted)" }}>Has built-in charge controller?</label>
            <div className="flex items-center gap-2">
              {[{ v: true, l: "Yes (PWM/MPPT built-in)" }, { v: false, l: "No (bare panel)" }].map(({ v, l }) => (
                <button
                  key={String(v)}
                  onClick={() => onChange({ ...config, custom: { ...config.custom, hasBuiltInController: v } })}
                  className={`flex-1 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer border ${
                    (config.custom as Record<string, unknown>).hasBuiltInController === v
                      ? "bg-[#f97316]/20 border-[#f97316]/40 text-[#f97316]"
                      : ""
                  }`}
                  style={(config.custom as Record<string, unknown>).hasBuiltInController !== v ? { background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" } : {}}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Quantity</label>
        <div className="flex items-center gap-2">
          <button
            onClick={() => onChange({ ...config, qty: Math.max(1, config.qty - 1) })}
            className="w-9 h-9 flex items-center justify-center rounded-lg border cursor-pointer transition-colors"
            style={{ background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }}
          >
            <i className="ri-subtract-line text-sm" />
          </button>
          <span className="w-10 text-center font-bold text-base" style={{ color: "var(--color-ink)" }}>{config.qty}</span>
          <button
            onClick={() => onChange({ ...config, qty: Math.min(4, config.qty + 1) })}
            className="w-9 h-9 flex items-center justify-center rounded-lg border cursor-pointer transition-colors"
            style={{ background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }}
          >
            <i className="ri-add-line text-sm" />
          </button>
        </div>
      </div>

      {config.preset && config.preset.id !== "p-custom" && (
        <div className="mt-4 space-y-2">
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Watts", value: `${config.preset.watts}W` },
              { label: "Voc", value: `${config.preset.voc}V` },
              { label: "Isc", value: `${config.preset.isc}A` },
            ].map(({ label: l, value: v }) => (
              <div key={l} className="rounded-lg px-2.5 py-2 text-center border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                <p className="text-[9px] uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>{l}</p>
                <p className="text-xs font-bold mt-0.5" style={{ color: "var(--color-ink)" }}>{v}</p>
              </div>
            ))}
          </div>
          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs`} style={
            config.preset.hasBuiltInController
              ? { background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)", color: "var(--color-success)" }
              : { background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)", color: "var(--color-warning)" }
          }>
            <i className={config.preset.hasBuiltInController ? "ri-check-line" : "ri-alert-line"} />
            {config.preset.hasBuiltInController ? "Has built-in charge controller" : "Bare panel — needs external controller"}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────
export default function PanelCheckerPage() {
  const { registerHelp, clearHelp } = usePageHelp();

  useEffect(() => {
    recordToolVisit("/panel-checker");
    registerHelp(PANEL_CHECKER_HELP, "var(--color-warning)");
    return () => clearHelp();
  }, [registerHelp, clearHelp]);

  const [checkerMode, setCheckerMode] = useState<"compare" | "portable">("compare");
  const [systemVoltage, setSystemVoltage] = useState<12 | 24>(12);
  const [mpptMaxVdc, setMpptMaxVdc] = useState(100);
  const [systemApplied, setSystemApplied] = useState(false);
  const { history: toolHistory, save: saveHistory, clear: clearHistory } = useToolHistory("panel-checker");

  const handleUseSystem = (ctx: SystemContext) => {
    setSystemVoltage(ctx.voltage === 48 ? 24 : ctx.voltage as 12 | 24);
    if (ctx.panelWatts && ctx.panelQty) {
      // Pre-select Panel A from system panels if possible
      const totalW = ctx.panelWatts;
      const preset = PANEL_PRESETS.find((p) => p.watts === totalW) ?? null;
      if (preset) setConfigA({ preset, custom: {}, qty: ctx.panelQty ?? 1 });
    }
    setSystemApplied(true);
  };
  const [configA, setConfigA] = useState<PanelConfig>(emptyConfig());
  const [configB, setConfigB] = useState<PanelConfig>(emptyConfig());
  // Portable mode state
  const [portableConfig, setPortableConfig] = useState<PanelConfig>(emptyConfig());
  const [portableWiringMode, setPortableWiringMode] = useState<"direct" | "mppt-existing" | "mppt-new">("direct");
  const [portableMpptMaxVdc, setPortableMpptMaxVdc] = useState<number | null>(null);
  const [portableMpptMaxA, setPortableMpptMaxA] = useState<number | null>(null);
  const [portableBatteryAh, setPortableBatteryAh] = useState<number>(100);

  const panelA = resolvePanel(configA);
  const panelB = resolvePanel(configB);

  const results = useMemo(() => {
    if (!panelA || !panelB) return null;
    return {
      parallel: analyseConnection(panelA, panelB, configA.qty, configB.qty, "parallel", systemVoltage, mpptMaxVdc),
      series: analyseConnection(panelA, panelB, configA.qty, configB.qty, "series", systemVoltage, mpptMaxVdc),
    };
  }, [panelA, panelB, configA.qty, configB.qty, systemVoltage, mpptMaxVdc]);

  // Portable panel analysis
  const portablePanel = useMemo(() => {
    if (!portableConfig.preset) return null;
    if (portableConfig.preset.id === "p-custom") {
      const c = portableConfig.custom as Partial<PanelPreset>;
      if (!c.watts || !c.voc || !c.isc) return null;
      return { ...portableConfig.preset, ...c } as PanelPreset;
    }
    return portableConfig.preset;
  }, [portableConfig]);

  const portableResult = useMemo(() => {
    if (!portablePanel) return null;
    return analysePortablePanel(
      portablePanel,
      portableConfig.qty,
      systemVoltage,
      portableWiringMode === "mppt-existing" ? portableMpptMaxVdc : null,
      portableWiringMode === "mppt-existing" ? portableMpptMaxA : null,
      portableBatteryAh,
      portableWiringMode
    );
  }, [portablePanel, portableConfig.qty, systemVoltage, portableWiringMode, portableMpptMaxVdc, portableMpptMaxA, portableBatteryAh]);

  const altCombination = useMemo(() => {
    if (!panelA || !panelB || !results) return null;
    if (results.parallel.compatible && results.series.compatible) return null;
    return findCompatibleQtyCombination(panelA, panelB, systemVoltage, mpptMaxVdc);
  }, [panelA, panelB, results, systemVoltage, mpptMaxVdc]);

  // Recommendation
  const recommendation = useMemo(() => {
    if (!results) return null;
    const { parallel: par, series: ser } = results;

    if (!par.compatible && !ser.compatible) {
      return {
        type: "bad" as const,
        title: "These panels are not directly compatible",
        body: "The mismatch between these panels is too large for a single MPPT controller. Consider using two separate charge controllers — one per panel type.",
        icon: "ri-close-circle-line",
      };
    }
    if (par.compatible && ser.compatible) {
      const best = par.score >= ser.score ? "parallel" : "series";
      return {
        type: "good" as const,
        title: `Both connections work — ${best} is better`,
        body: best === "parallel"
          ? `Parallel gives a score of ${par.score}/100 vs series ${ser.score}/100. Parallel keeps voltage lower — better for 12V systems and shorter cable runs.`
          : `Series gives a score of ${ser.score}/100 vs parallel ${par.score}/100. Series raises voltage — better for long cable runs and MPPT efficiency.`,
        icon: "ri-checkbox-circle-line",
      };
    }
    if (par.compatible) {
      return {
        type: "warn" as const,
        title: "Parallel connection works — series does not",
        body: `Parallel scores ${par.score}/100. Series has issues (likely VOC exceeding MPPT max or large current mismatch). Use parallel only.`,
        icon: "ri-alert-line",
      };
    }
    return {
      type: "warn" as const,
      title: "Series connection works — parallel does not",
      body: `Series scores ${ser.score}/100. Parallel has issues (likely large voltage mismatch). Use series only.`,
      icon: "ri-alert-line",
    };
  }, [results]);

  // Auto-save to history when results change
  useEffect(() => {
    if (results && panelA && panelB) {
      const best = results.parallel.score >= results.series.score ? "parallel" : "series";
      saveHistory(
        `${panelA.watts}W + ${panelB.watts}W → ${best} (${Math.max(results.parallel.score, results.series.score)}/100)`,
        { systemVoltage, mpptMaxVdc, panelAWatts: panelA.watts, panelBWatts: panelB.watts },
        { parallelScore: results.parallel.score, seriesScore: results.series.score, best }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [results?.parallel.score, results?.series.score]);

  const recColors = {
    good: { bg: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "color-mix(in srgb, var(--color-success) 20%, transparent)", text: "var(--color-success)" },
    warn: { bg: "color-mix(in srgb, var(--color-warning) 6%, transparent)", border: "color-mix(in srgb, var(--color-warning) 20%, transparent)", text: "var(--color-warning)" },
    bad: { bg: "color-mix(in srgb, var(--color-danger) 6%, transparent)", border: "color-mix(in srgb, var(--color-danger) 20%, transparent)", text: "var(--color-danger)" },
  };

  return (
    <PageShell
      seoTitle="Solar Panel Compatibility Checker | DIY Off-Grid Advisor"
      seoDescription="Check if two solar panels can be wired together in series or parallel."
      seoKeywords="solar panel compatibility checker, series parallel wiring, panel mismatch, MPPT voltage limit, solar array calculator"
      canonical="/panel-checker"
    >
      <div>
        {/* Header */}
        <div className="relative border-b py-10 px-6 overflow-hidden" style={{ background: "linear-gradient(to bottom, #f0ece4, #f8f6f1)", borderColor: "#e0dbd0" }}>
          <div className="absolute inset-0 opacity-5" style={{ backgroundImage: "radial-gradient(circle at 30% 50%, #f97316 0%, transparent 55%), radial-gradient(circle at 70% 50%, #22c55e 0%, transparent 55%)" }} />
          <div className="max-w-4xl mx-auto relative z-10">
            <div className="flex items-center gap-3 mb-3">
              <Link to="/" className="text-xs transition-colors cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Home</Link>
              <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Tools</span>
              <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-[#f97316] text-xs font-semibold">Panel Compatibility Checker</span>
            </div>
            <div className="flex items-center gap-3 mb-3">
              <h1 className="text-3xl md:text-4xl font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>Panel Compatibility Checker</h1>
            </div>
            <p className="text-sm max-w-xl leading-relaxed" style={{ color: "#5a6b5c" }}>
              Check if two solar panels can be wired together in series or parallel. We&apos;ll flag VOC limits, current mismatches, and suggest the best configuration.
            </p>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-6 py-8">
          <WattPageIntroBanner pagePath="/panel-checker" />

          {/* Compact rig shell for tool context */}
          <div className="mb-5">
            <UnifiedRigShell mode="compact" showActions />
          </div>

          <SystemContextBanner
            prefillFields={["voltage", "panels"]}
            onUseSystem={handleUseSystem}
            onStartFresh={() => setSystemApplied(false)}
            applied={systemApplied}
            applyLabel="Use my panels as Panel A"
            accentColor="var(--color-warning)"
          />

          <ToolHistoryPanel
            history={toolHistory}
            onClear={clearHistory}
            onRestore={() => {
              setConfigA(emptyConfig());
              setConfigB(emptyConfig());
            }}
            renderSummary={(entry: ToolHistoryEntry) => {
              const out = entry.outputs as Record<string, unknown>;
              return (
                <div className="mt-2 flex flex-col gap-1">
                  {out.parallelScore !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>Parallel</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{out.parallelScore}/100</span></div>}
                  {out.seriesScore !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>Series</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{out.seriesScore}/100</span></div>}
                </div>
              );
            }}
          />

          {/* Mode tabs */}
          <div className="flex items-center gap-1 rounded-xl p-1 mb-6 w-full sm:w-fit border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
            {([
              { id: "compare", label: "Compare Two Panels", icon: "ri-git-merge-line" },
              { id: "portable", label: "Portable Panel Check", icon: "ri-briefcase-line" },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setCheckerMode(tab.id)}
                className={`flex items-center justify-center gap-2 flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${
                  checkerMode === tab.id
                    ? "bg-[#f97316] text-white"
                    : ""
                }`}
                style={checkerMode !== tab.id ? { color: "#7a8a7c" } : {}}
              >
                <i className={tab.icon} />
                <span className="hidden sm:inline">{tab.label}</span>
                <span className="sm:hidden">{tab.id === "compare" ? "Compare" : "Portable"}</span>
              </button>
            ))}
          </div>

          {/* System settings */}
          <div className="border rounded-2xl p-5 mb-6" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>System Settings</p>
            <div className="flex flex-col sm:flex-row gap-5">
              {/* Voltage toggle */}
              <div>
                <label className="block text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>System voltage</label>
                <div className="flex items-center gap-1 rounded-xl p-1 w-fit border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                  {([12, 24] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => setSystemVoltage(v)}
                      className={`px-5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                        systemVoltage === v
                          ? "bg-[#f97316] text-white"
                          : ""
                      }`}
                      style={systemVoltage !== v ? { color: "#7a8a7c" } : {}}
                    >
                      {v}V
                    </button>
                  ))}
                </div>
              </div>

              {/* MPPT max VDC */}
              <div className="flex-1">
                <label className="flex items-center gap-1 text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>
                  MPPT max input voltage (Voc limit)
                  <FieldTooltip text="The maximum open-circuit voltage your MPPT charge controller can accept. Never wire panels in series if the combined Voc exceeds this limit — it will destroy the controller. Check your MPPT datasheet for this value." />
                </label>
                <div className="flex items-center gap-2 flex-wrap">
                  {MPPT_MAX_VOLTAGES.map((v) => (
                    <button
                      key={v}
                      onClick={() => setMpptMaxVdc(v)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap border ${
                        mpptMaxVdc === v
                          ? "bg-[#f97316]/20 border-[#f97316]/40 text-[#f97316]"
                          : ""
                      }`}
                      style={mpptMaxVdc !== v ? { background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" } : {}}
                    >
                      {v}V
                    </button>
                  ))}
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>or</span>
                    <input
                      type="number"
                      placeholder="Custom"
                      value={MPPT_MAX_VOLTAGES.includes(mpptMaxVdc) ? "" : mpptMaxVdc}
                      onChange={(e) => setMpptMaxVdc(parseInt(e.target.value) || 100)}
                      className="w-20 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none border"
                      style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── PORTABLE MODE ── */}
          {checkerMode === "portable" && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <PortablePanelSelector config={portableConfig} onChange={setPortableConfig} />
                <div className="border rounded-2xl p-5 space-y-4" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                  <p className="text-xs font-bold uppercase tracking-widest font-bold" style={{ color: "var(--color-ink-faint)" }}>Wiring Method</p>
                  {([
                    { id: "direct", label: "Direct to Battery", icon: "ri-battery-2-charge-line", desc: "Panel plugs straight into battery (built-in controller required)" },
                    { id: "mppt-existing", label: "Existing MPPT Controller", icon: "ri-cpu-line", desc: "Parallel with your fixed array on the same MPPT" },
                    { id: "mppt-new", label: "Dedicated MPPT Controller", icon: "ri-add-circle-line", desc: "Separate MPPT controller just for this portable panel" },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setPortableWiringMode(opt.id)}
                      className={`w-full text-left flex items-start gap-3 p-3 rounded-xl border transition-all cursor-pointer`}
                      style={portableWiringMode === opt.id
                        ? { borderColor: "rgba(249,115,22,0.4)", background: "rgba(249,115,22,0.06)" }
                        : { borderColor: "#e0dbd0", background: "#faf8f4" }
                      }
                    >
                      <div className={`w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5`} style={{ background: portableWiringMode === opt.id ? "rgba(249,115,22,0.15)" : "#f0ece4" }}>
                        <i className={`${opt.icon} text-sm`} style={{ color: portableWiringMode === opt.id ? "var(--color-warning)" : "#7a8a7c" }} />
                      </div>
                      <div>
                        <p className={`text-xs font-bold`} style={{ color: portableWiringMode === opt.id ? "var(--color-warning)" : "#1c2b1e" }}>{opt.label}</p>
                        <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{opt.desc}</p>
                      </div>
                    </button>
                  ))}

                  {portableWiringMode === "mppt-existing" && (
                    <div className="space-y-3 pt-2 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                      <p className="text-[10px] uppercase tracking-widest font-bold" style={{ color: "var(--color-ink-faint)" }}>Existing MPPT specs</p>
                      <div>
                        <label className="block text-[10px] mb-1" style={{ color: "var(--color-ink-muted)" }}>MPPT max input voltage (V)</label>
                        <input type="number" placeholder="e.g. 100" value={portableMpptMaxVdc ?? ""} onChange={(e) => setPortableMpptMaxVdc(parseFloat(e.target.value) || null)}
                          className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                          style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                      </div>
                      <div>
                        <label className="block text-[10px] mb-1" style={{ color: "var(--color-ink-muted)" }}>MPPT max charge current (A)</label>
                        <input type="number" placeholder="e.g. 20" value={portableMpptMaxA ?? ""} onChange={(e) => setPortableMpptMaxA(parseFloat(e.target.value) || null)}
                          className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                          style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                    <label className="block text-[10px] mb-1" style={{ color: "var(--color-ink-muted)" }}>Battery capacity (Ah)</label>
                    <input type="number" placeholder="e.g. 100" value={portableBatteryAh || ""} onChange={(e) => setPortableBatteryAh(parseFloat(e.target.value) || 0)}
                      className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                  </div>
                </div>
              </div>

              {portableResult && (
                <div className={`rounded-2xl border p-5 mb-6`} style={portableResult.compatible
                  ? { background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }
                  : { background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }
                }>
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`w-10 h-10 flex items-center justify-center rounded-xl`} style={portableResult.compatible
                      ? { background: "color-mix(in srgb, var(--color-success) 15%, transparent)" }
                      : { background: "color-mix(in srgb, var(--color-danger) 15%, transparent)" }
                    }>
                      <i className={`${portableResult.compatible ? "ri-checkbox-circle-line" : "ri-close-circle-line"} text-xl`} style={{ color: portableResult.compatible ? "var(--color-success)" : "var(--color-danger)" }} />
                    </div>
                    <div>
                      <p className={`text-sm font-bold`} style={{ color: portableResult.compatible ? "var(--color-success)" : "var(--color-danger)" }}>
                        {portableResult.compatible ? "Compatible — this wiring method works" : "Issues found — see below"}
                      </p>
                      <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                        Est. daily yield: <strong style={{ color: "var(--color-ink)" }}>{portableResult.dailyYieldWh}Wh</strong>
                        {portableResult.chargeCurrent > 0 && <> · Charge current: <strong style={{ color: "var(--color-ink)" }}>{portableResult.chargeCurrent}A</strong></>}
                      </p>
                    </div>
                  </div>
                  {portableResult.issues.map((issue, i) => (
                    <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 mb-2 border" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                      <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
                      <p className="text-xs leading-relaxed" style={{ color: "var(--color-danger)" }}>{issue}</p>
                    </div>
                  ))}
                  {portableResult.warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 mb-2 border" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                      <i className="ri-alert-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                      <p className="text-xs leading-relaxed" style={{ color: "var(--color-warning)" }}>{w}</p>
                    </div>
                  ))}
                  {portableResult.tips.map((t, i) => (
                    <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 mb-2 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                      <i className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
                      <p className="text-xs leading-relaxed italic" style={{ color: "#5a6b5c" }}>{t}</p>
                    </div>
                  ))}
                </div>
              )}

              {!portablePanel && (
                <div className="text-center py-16 border rounded-2xl" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                  <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4 border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                    <i className="ri-briefcase-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
                  </div>
                  <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Select a portable panel above to check compatibility</p>
                </div>
              )}
            </>
          )}

          {/* ── COMPARE MODE ── */}
          {checkerMode === "compare" && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <PanelSelector label="Panel A" config={configA} onChange={setConfigA} />
                <PanelSelector label="Panel B" config={configB} onChange={setConfigB} />
              </div>

              {results && (
                <>
                  {recommendation && (
                    <div className={`flex items-start gap-4 p-5 rounded-2xl border mb-6`} style={{
                      background: recColors[recommendation.type].bg,
                      borderColor: recColors[recommendation.type].border,
                    }}>
                      <div className={`w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0`} style={{ background: `color-mix(in srgb, ${recColors[recommendation.type].text} 15%, transparent)` }}>
                        <i className={`${recommendation.icon} text-xl`} style={{ color: recColors[recommendation.type].text }} />
                      </div>
                      <div>
                        <p className={`text-sm font-bold mb-1`} style={{ color: recColors[recommendation.type].text }}>{recommendation.title}</p>
                        <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>{recommendation.body}</p>
                        {recommendation.type === "bad" && (
                          <div className="mt-3 flex items-center gap-2 rounded-xl px-4 py-2.5 w-fit border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                            <i className="ri-information-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
                            <p className="text-xs" style={{ color: "#5a6b5c" }}>Two MPPT controllers — one per panel type — is the safest solution for incompatible panels.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                  {altCombination && (
                    <div className="flex items-start gap-4 p-5 rounded-2xl border mb-6" style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.25)" }}>
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.12)" }}>
                        <i className="ri-magic-line text-[#f97316] text-xl" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-[#f97316] mb-1">Better match found with different quantities</p>
                        <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>
                          Try <strong style={{ color: "var(--color-ink)" }}>{altCombination.qtyA}× Panel A</strong> and <strong style={{ color: "var(--color-ink)" }}>{altCombination.qtyB}× Panel B</strong> in <strong style={{ color: "var(--color-ink)" }}>{altCombination.mode}</strong> — this combination aligns the electrical specs more closely.
                        </p>
                      </div>
                    </div>
                  )}
                  <div className="space-y-4">
                    <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Connection Analysis</p>
                    <ResultCard result={results.parallel} label="Parallel Connection" />
                    <ResultCard result={results.series} label="Series Connection" />
                  </div>

                  {/* CTA buttons */}
                  <div className="mt-6 flex flex-col sm:flex-row gap-3">
                    <Link to="/cable-checker" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer" style={{ background: "var(--color-primary)" }}>
                      <i className="ri-git-branch-line" /> Check Cable Sizing
                    </Link>
                    <Link to="/rigs" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer" style={{ borderColor: "#e0dbd0", color: "#5a6b5c" }}>
                      <i className="ri-stack-line" /> Component Wizard
                    </Link>
                    <Link to="/solar-wiring" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer" style={{ borderColor: "#e0dbd0", color: "#5a6b5c" }}>
                      <i className="ri-sun-line" /> Solar Wiring Config
                    </Link>
                  </div>

                  <div className="mt-6 border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                    <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Understanding the results</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>
                      <div>
                        <p className="font-semibold mb-1" style={{ color: "var(--color-ink)" }}>Parallel wiring</p>
                        <p>Voltages stay the same, currents add together. Best for 12V systems. Panels must have similar Vmp to avoid power loss.</p>
                      </div>
                      <div>
                        <p className="font-semibold mb-1" style={{ color: "var(--color-ink)" }}>Series wiring</p>
                        <p>Voltages add together, current stays the same. Best for 24V+ systems. Never exceed your MPPT&apos;s max input voltage.</p>
                      </div>
                      <div>
                        <p className="font-semibold mb-1" style={{ color: "var(--color-ink)" }}>Voc cold weather warning</p>
                        <p>Voc increases in cold temperatures (~+0.3% per °C below 25°C). Always leave 10–15% headroom below MPPT max.</p>
                      </div>
                      <div>
                        <p className="font-semibold mb-1" style={{ color: "var(--color-ink)" }}>Two controllers</p>
                        <p>If panels are fundamentally incompatible, two separate MPPT controllers — one per panel type — is the cleanest solution.</p>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {(!panelA || !panelB) && (
                <div className="text-center py-16 border rounded-2xl" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                  <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4 border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                    <i className="ri-sun-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
                  </div>
                  <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Select both panels above to see the compatibility analysis</p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="max-w-4xl mx-auto px-6 pb-8">
          <CalculatorStatusBanner
            featureId="panel-checker-calculator"
            featureLabel="Panel Compatibility Checker"
            calculatorInput={{ checkerMode, systemVoltage, mpptMaxVdc }}
            calculatorOutput={results ? { parallelScore: results.parallel.score, seriesScore: results.series.score, parallelCompatible: results.parallel.compatible, seriesCompatible: results.series.compatible } : undefined}
            resultSummary={results && panelA && panelB ? `Panel compatibility: ${panelA.watts}W ${panelA.label} + ${panelB.watts}W ${panelB.label} at ${systemVoltage}V. Parallel score: ${results.parallel.score}/100. Series score: ${results.series.score}/100. Best: ${results.parallel.score >= results.series.score ? "parallel" : "series"}.` : undefined}
            writeBack={checkerMode === "compare" && panelA && panelB ? {
              component: "panels",
              payload: {
                brand: panelA.brand,
                model: panelA.label,
                watts: panelA.watts,
                voc: panelA.voc,
                vmp: panelA.vmp,
                isc: panelA.isc,
                qty: configA.qty + configB.qty,
              },
              description: `${panelA.watts}W panel compatibility check with ${panelB.watts}W panel`,
            } : checkerMode === "portable" && portablePanel ? {
              component: "panels",
              payload: {
                brand: portablePanel.brand,
                model: portablePanel.label,
                watts: portablePanel.watts,
                voc: portablePanel.voc,
                vmp: portablePanel.vmp,
                isc: portablePanel.isc,
                qty: portableConfig.qty,
                portable: true,
                hasBuiltInController: portablePanel.hasBuiltInController,
              },
              description: `${portablePanel.watts}W portable panel${portablePanel.hasBuiltInController ? " with built-in controller" : ""}`,
            } : undefined}
          />
        </div>
      </div>
    </PageShell>
  );
}
