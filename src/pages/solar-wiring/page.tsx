import { useState, useMemo, useEffect } from "react";
import { recordToolVisit } from "@/hooks/useRecentTools";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";
import { usePageHelp } from "@/contexts/PageHelpContext";
import ReportPageIssue from "@/components/feature/ReportPageIssue";
import CalculatorStatusBanner from "@/components/feature/CalculatorStatusBanner";
import RelatedToolsStrip from "@/components/feature/RelatedToolsStrip";
import PageSEO from "@/components/base/PageSEO";
import { useCalculatorUrlShare } from "@/hooks/useCalculatorUrlShare";

const SOLAR_WIRING_HELP: PageHelpContent = {
  title: "Solar Panel Wiring Config",
  subtitle: "Series, parallel, or series-parallel — with full MPPT compatibility check",
  icon: "ri-sun-line",
  color: "#f97316",
  overview: "Enter your panel specs and MPPT controller to instantly get the correct series, parallel, or series-parallel wiring configuration — with a full compatibility check against your controller's voltage and current limits.",
  steps: [
    { num: "01", icon: "ri-edit-line", title: "Enter panel specs", desc: "Enter rated watts, quantity, Voc, Vmp, Isc, and Imp from your panel's datasheet label (STC ratings). These are printed on the back of every panel." },
    { num: "02", icon: "ri-cpu-line", title: "Select your MPPT controller", desc: "Pick from the preset list (Victron, Renogy, EPever) or choose Custom to enter your controller's max Voc, min Voc, max Isc, and max power." },
    { num: "03", icon: "ri-flashlight-line", title: "Set system voltage", desc: "Choose 12V or 24V to match your battery bank. This affects the minimum Vmp the MPPT needs to charge effectively." },
    { num: "04", icon: "ri-bar-chart-line", title: "Read the results", desc: "The tool shows series, parallel, and series-parallel options with COMPATIBLE or INCOMPATIBLE status, plus array voltage, current, and power for each." },
    { num: "05", icon: "ri-git-branch-line", title: "Follow the wiring guide", desc: "The 'How to wire it' box at the bottom explains exactly how to connect the panels for the recommended configuration." },
  ],
  tips: [
    { icon: "ri-error-warning-line", type: "warning", text: "Never exceed your MPPT's max Voc — even briefly on a cold morning. Voc rises ~0.3%/°C below 25°C. A cold morning can push Voc 10–15% above the STC rating." },
    { icon: "ri-information-line", type: "info", text: "Series wiring adds voltage, keeps current the same — better for long cable runs. Less current means less resistive loss and smaller cable." },
    { icon: "ri-information-line", type: "info", text: "Parallel wiring keeps voltage the same, adds current — more forgiving of partial shading since one shaded panel doesn't drag down the whole string." },
    { icon: "ri-error-warning-line", type: "warning", text: "More than 2 parallel strings need individual string fuses at each panel positive for safety — a short in one string can backfeed through others." },
  ],
  relatedLinks: [
    { label: "Panel Compatibility Checker", to: "/panel-checker", icon: "ri-layout-grid-line" },
    { label: "Cable & Fuse Checker", to: "/cable-checker", icon: "ri-git-branch-line" },
    { label: "Site Guide", to: "/site-guide", icon: "ri-map-2-line" },
  ],
};

interface Panel {
  id: string;
  voc: number;   // Open circuit voltage
  vmp: number;   // Voltage at max power
  isc: number;   // Short circuit current
  imp: number;   // Current at max power
  watt: number;  // Rated watts
}

interface MpptSpec {
  maxVoc: number;
  minVoc: number;
  maxIsc: number;
  maxPower: number;
  label: string;
}

type WiringMode = "series" | "parallel" | "series-parallel";

interface WiringResult {
  mode: WiringMode;
  arrayVoc: number;
  arrayVmp: number;
  arrayIsc: number;
  arrayImp: number;
  arrayWatts: number;
  seriesCount: number;
  parallelCount: number;
  vocOk: boolean;
  iscOk: boolean;
  powerOk: boolean;
  mpptOk: boolean;
  warnings: string[];
  notes: string[];
}

function calcWiring(panel: Panel, qty: number, mode: WiringMode, mppt: MpptSpec): WiringResult {
  let s = 1, p = 1;
  if (mode === "series") { s = qty; p = 1; }
  else if (mode === "parallel") { s = 1; p = qty; }
  else {
    // series-parallel: find best split
    const sqrtQty = Math.sqrt(qty);
    // Try to keep series string within MPPT Voc limit
    const maxSeries = Math.floor(mppt.maxVoc / panel.voc);
    s = Math.min(Math.round(sqrtQty), maxSeries, qty);
    // Ensure s divides qty evenly, else adjust
    while (qty % s !== 0 && s > 1) s--;
    p = qty / s;
  }

  const arrayVoc = panel.voc * s;
  const arrayVmp = panel.vmp * s;
  const arrayIsc = panel.isc * p;
  const arrayImp = panel.imp * p;
  const arrayWatts = panel.watt * qty;

  const vocOk = arrayVoc <= mppt.maxVoc;
  const vocMinOk = arrayVmp >= mppt.minVoc;
  const iscOk = arrayIsc <= mppt.maxIsc;
  const powerOk = arrayWatts <= mppt.maxPower * 1.1; // 10% tolerance
  const mpptOk = vocOk && vocMinOk && iscOk;

  const warnings: string[] = [];
  const notes: string[] = [];

  if (!vocOk) warnings.push(`Array Voc (${arrayVoc.toFixed(1)}V) exceeds MPPT max input (${mppt.maxVoc}V) — will damage controller`);
  if (!vocMinOk) warnings.push(`Array Vmp (${arrayVmp.toFixed(1)}V) is below MPPT minimum (${mppt.minVoc}V) — controller won't track`);
  if (!iscOk) warnings.push(`Array Isc (${arrayIsc.toFixed(1)}A) exceeds MPPT max input current (${mppt.maxIsc}A)`);
  if (arrayWatts > mppt.maxPower) notes.push(`Array power (${arrayWatts}W) exceeds MPPT rated power (${mppt.maxPower}W) — controller will clip output. Not harmful but you're leaving power on the table.`);
  if (mode === "parallel" && p > 3) notes.push("More than 3 strings in parallel — consider a combiner box with string fuses for safety.");
  if (mode === "series" && arrayVoc > 100) notes.push("High voltage series string — use MC4 connectors rated for the voltage and keep wiring away from moisture.");
  if (mpptOk && !warnings.length) notes.push("This configuration is compatible with your MPPT controller.");

  return { mode, arrayVoc, arrayVmp, arrayIsc, arrayImp, arrayWatts, seriesCount: s, parallelCount: p, vocOk, iscOk, powerOk, mpptOk, warnings, notes };
}

const PRESET_MPPTS: MpptSpec[] = [
  { label: "Victron SmartSolar 100/30", maxVoc: 100, minVoc: 5, maxIsc: 30, maxPower: 440 },
  { label: "Victron SmartSolar 100/50", maxVoc: 100, minVoc: 5, maxIsc: 50, maxPower: 700 },
  { label: "Victron SmartSolar 150/35", maxVoc: 150, minVoc: 5, maxIsc: 35, maxPower: 500 },
  { label: "Victron SmartSolar 150/70", maxVoc: 150, minVoc: 5, maxIsc: 70, maxPower: 1000 },
  { label: "Renogy Wanderer 30A", maxVoc: 50, minVoc: 5, maxIsc: 30, maxPower: 400 },
  { label: "Renogy Rover 40A", maxVoc: 100, minVoc: 5, maxIsc: 40, maxPower: 520 },
  { label: "EPever Tracer 40A", maxVoc: 150, minVoc: 5, maxIsc: 40, maxPower: 520 },
  { label: "Custom", maxVoc: 100, minVoc: 5, maxIsc: 30, maxPower: 440 },
];

function fmtV(v: number) { return `${v.toFixed(1)}V`; }
function fmtA(a: number) { return `${a.toFixed(1)}A`; }
function fmtW(w: number) { return w >= 1000 ? `${(w / 1000).toFixed(2)}kW` : `${Math.round(w)}W`; }

export default function SolarWiringPage() {
  const { registerHelp, clearHelp } = usePageHelp();
  const [panelWatt, setPanelWatt] = useState<string>("200");
  const [panelVoc, setPanelVoc] = useState<string>("24.3");
  const [panelVmp, setPanelVmp] = useState<string>("20.5");
  const [panelIsc, setPanelIsc] = useState<string>("10.2");
  const [panelImp, setPanelImp] = useState<string>("9.75");
  const [qty, setQty] = useState<string>("4");
  const [mpptPreset, setMpptPreset] = useState(0);
  const [customMppt, setCustomMppt] = useState<MpptSpec>(PRESET_MPPTS[0]);
  const [systemVolt, setSystemVolt] = useState(12);

  useEffect(() => {
    recordToolVisit("/solar-wiring");
    registerHelp(SOLAR_WIRING_HELP, "#f97316");
    return () => clearHelp();
  }, [registerHelp, clearHelp]);

  const { readFromUrl, shareUrl } = useCalculatorUrlShare<{
    panelWatt: string; panelVoc: string; panelVmp: string; panelIsc: string; panelImp: string;
    qty: string; mpptPreset: number; systemVolt: number;
  }>(["panelWatt", "panelVoc", "panelVmp", "panelIsc", "panelImp", "qty", "mpptPreset", "systemVolt"]);

  // Restore from URL on mount
  useEffect(() => {
    const saved = readFromUrl();
    if (saved) {
      if (saved.panelWatt !== undefined) setPanelWatt(saved.panelWatt);
      if (saved.panelVoc !== undefined) setPanelVoc(saved.panelVoc);
      if (saved.panelVmp !== undefined) setPanelVmp(saved.panelVmp);
      if (saved.panelIsc !== undefined) setPanelIsc(saved.panelIsc);
      if (saved.panelImp !== undefined) setPanelImp(saved.panelImp);
      if (saved.qty !== undefined) setQty(saved.qty);
      if (saved.mpptPreset !== undefined) setMpptPreset(saved.mpptPreset);
      if (saved.systemVolt !== undefined) setSystemVolt(saved.systemVolt);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mppt = mpptPreset === PRESET_MPPTS.length - 1 ? customMppt : PRESET_MPPTS[mpptPreset];

  const panelWattNum = parseFloat(panelWatt) || 0;
  const panelVocNum = parseFloat(panelVoc) || 0;
  const panelVmpNum = parseFloat(panelVmp) || 0;
  const panelIscNum = parseFloat(panelIsc) || 0;
  const panelImpNum = parseFloat(panelImp) || 0;
  const qtyNum = parseInt(qty) || 1;

  const panel: Panel = { id: "p", voc: panelVocNum, vmp: panelVmpNum, isc: panelIscNum, imp: panelImpNum, watt: panelWattNum };

  const results = useMemo<WiringResult[]>(() => {
    const modes: WiringMode[] = qtyNum === 1 ? ["series"] : qtyNum === 2 ? ["series", "parallel"] : ["series", "parallel", "series-parallel"];
    return modes.map((m) => calcWiring(panel, qtyNum, m, mppt));
  }, [panel.voc, panel.vmp, panel.isc, panel.imp, panel.watt, qtyNum, mppt.maxVoc, mppt.minVoc, mppt.maxIsc, mppt.maxPower]);

  const bestResult = results.find((r) => r.mpptOk) ?? results[0];
  const panelWattDisplay = panelWattNum;

  const modeLabels: Record<WiringMode, string> = {
    series: "Series",
    parallel: "Parallel",
    "series-parallel": "Series-Parallel",
  };
  const modeColors: Record<WiringMode, string> = {
    series: "text-[var(--color-warning)] border-[var(--color-warning)]/25 bg-[var(--color-warning)]/8",
    parallel: "text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)]",
    "series-parallel": "text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]",
  };

  return (
    <PageShell
      seoTitle="Solar Panel Wiring Configuration — Series, Parallel & MPPT Check | DIY Off-Grid Advisor"
      seoDescription="Calculate the correct series, parallel, or series-parallel wiring configuration for your solar panels. Full MPPT compatibility check against your controller's voltage and current limits."
      seoKeywords="solar panel wiring, series parallel wiring, MPPT compatibility, solar string wiring, panel Voc calculator, off-grid solar wiring"
      canonical="https://diyoffgridadvisor.com/solar-wiring"
    >
      <div>
      <div className="max-w-5xl mx-auto px-6 py-8">
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>Solar Panel Wiring Config</h1>
          </div>
          <p className="text-sm" style={{ color: "#7a8a7c" }}>Enter your panel specs and MPPT controller — get the correct wiring configuration with compatibility check.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left — inputs */}
          <div className="space-y-5">

            {/* Panel specs */}
            <div className="border rounded-xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]">
                  <i className="ri-sun-line text-[var(--color-warning)] text-sm" />
                </div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Panel Specifications</p>
              </div>
              <p className="text-[10px] mb-4 leading-relaxed" style={{ color: "#a0a89e" }}>Find these values on your panel's datasheet or label (STC ratings).</p>

              <div className="grid grid-cols-2 gap-3 mb-3">
                <div>
                  <label className="text-[10px] uppercase tracking-wide block mb-1.5" style={{ color: "#7a8a7c" }}>Rated Power (W)</label>
                  <input type="number" value={panelWatt} onChange={(e) => setPanelWatt(e.target.value)} placeholder="e.g. 200"
                    className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                    style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wide block mb-1.5" style={{ color: "#7a8a7c" }}>Qty of Panels</label>
                  <input type="number" min={1} max={20} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="e.g. 4"
                    className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                    style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: "Voc — Open Circuit Voltage", val: panelVoc, set: setPanelVoc, hint: "Highest voltage, no load", ph: "e.g. 24.3" },
                  { label: "Vmp — Max Power Voltage", val: panelVmp, set: setPanelVmp, hint: "Voltage at peak output", ph: "e.g. 20.5" },
                  { label: "Isc — Short Circuit Current", val: panelIsc, set: setPanelIsc, hint: "Highest current, shorted", ph: "e.g. 10.2" },
                  { label: "Imp — Max Power Current", val: panelImp, set: setPanelImp, hint: "Current at peak output", ph: "e.g. 9.75" },
                ].map((f) => (
                  <div key={f.label}>
                    <label className="text-[10px] uppercase tracking-wide block mb-1" style={{ color: "#7a8a7c" }}>{f.label}</label>
                    <input type="number" step="0.1" value={f.val} onChange={(e) => f.set(e.target.value)} placeholder={f.ph}
                      className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                    <p className="text-[9px] mt-1" style={{ color: "#a0a89e" }}>{f.hint}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* MPPT specs */}
            <div className="border rounded-xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(249,115,22,0.1)" }}>
                  <i className="ri-cpu-line text-[#f97316] text-sm" />
                </div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>MPPT Controller</p>
              </div>

              <div className="mb-3">
                <label className="text-[10px] uppercase tracking-wide block mb-1.5" style={{ color: "#7a8a7c" }}>Select Controller</label>
                <select value={mpptPreset} onChange={(e) => setMpptPreset(+e.target.value)}
                  className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none cursor-pointer border"
                  style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}>
                  {PRESET_MPPTS.map((m, i) => (
                    <option key={m.label} value={i}>{m.label}</option>
                  ))}
                </select>
              </div>

              {mpptPreset === PRESET_MPPTS.length - 1 ? (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Max Voc Input (V)", val: customMppt.maxVoc, key: "maxVoc" },
                    { label: "Min Voc Input (V)", val: customMppt.minVoc, key: "minVoc" },
                    { label: "Max Input Current (A)", val: customMppt.maxIsc, key: "maxIsc" },
                    { label: "Max PV Power (W)", val: customMppt.maxPower, key: "maxPower" },
                  ].map((f) => (
                    <div key={f.key}>
                      <label className="text-[10px] uppercase tracking-wide block mb-1" style={{ color: "#7a8a7c" }}>{f.label}</label>
                      <input type="number" value={f.val}
                        onChange={(e) => setCustomMppt((prev) => ({ ...prev, [f.key]: +e.target.value }))}
                        className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                        style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "Max Voc", val: `${mppt.maxVoc}V` },
                    { label: "Min Voc", val: `${mppt.minVoc}V` },
                    { label: "Max Isc", val: `${mppt.maxIsc}A` },
                    { label: "Max Power", val: fmtW(mppt.maxPower) },
                  ].map((s) => (
                    <div key={s.label} className="rounded-lg px-3 py-2 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                      <p className="text-[9px] uppercase tracking-wide" style={{ color: "#a0a89e" }}>{s.label}</p>
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{s.val}</p>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3">
                <label className="text-[10px] uppercase tracking-wide block mb-1.5" style={{ color: "#7a8a7c" }}>System Voltage</label>
                <div className="flex gap-2">
                  {[12, 24].map((v) => (
                    <button key={v} onClick={() => setSystemVolt(v)}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                        systemVolt === v ? "bg-[#f97316]/15 border-[#f97316]/30 text-[#f97316]" : ""
                      }`}
                      style={systemVolt !== v ? { background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" } : {}}
                    >{v}V</button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right — results */}
          <div className="space-y-4">
            {/* Best recommendation banner */}
            <div className={`rounded-xl border p-4 ${bestResult.mpptOk ? "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]" : "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]"}`}>
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                    <i className={`text-sm ${bestResult.mpptOk ? "ri-checkbox-circle-line text-[var(--color-success)]" : "ri-error-warning-line text-[var(--color-danger)]"}`} />
                  </div>
                  <p className={`text-sm font-bold ${bestResult.mpptOk ? "text-[var(--color-success)]" : "text-[var(--color-danger)]"}`}>
                    {bestResult.mpptOk
                      ? `Recommended: ${modeLabels[bestResult.mode]} (${bestResult.seriesCount}S × ${bestResult.parallelCount}P)`
                      : "No compatible configuration found — check MPPT limits"}
                  </p>
                </div>
                <button
                  onClick={() => shareUrl({ panelWatt, panelVoc, panelVmp, panelIsc, panelImp, qty, mpptPreset, systemVolt })}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap flex-shrink-0"
                  style={{ background: "color-mix(in srgb, #0000.06)", color: "#5a6b5c" }}
                  title="Copy shareable link to this result"
                >
                  <i className="ri-share-line text-[10px]" />Share
                </button>
              </div>
              <p className="text-[11px] ml-7" style={{ color: "#7a8a7c" }}>
                {bestResult.mpptOk
                  ? `${qtyNum} × ${panelWattDisplay}W panels → ${fmtW(bestResult.arrayWatts)} array · ${fmtV(bestResult.arrayVmp)} Vmp · ${fmtA(bestResult.arrayImp)} Imp`
                  : "Adjust panel count, wiring mode, or choose a different MPPT controller."}
              </p>
            </div>

            {/* All mode results */}
            {results.map((r) => {
              const modeColorMap: Record<WiringMode, string> = {
                series: "text-[#f97316] border-[var(--color-warning)]/20 bg-[var(--color-warning)]/8",
                parallel: "text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]",
                "series-parallel": "text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]",
              };
              return (
                <div key={r.mode} className={`rounded-xl border overflow-hidden ${modeColorMap[r.mode]}`}>
                  <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "#e0dbd0" }}>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold">{modeLabels[r.mode]}</span>
                      <span className="text-[9px]" style={{ color: "#7a8a7c" }}>{r.seriesCount}S × {r.parallelCount}P</span>
                    </div>
                    <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                      r.mpptOk ? "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" : "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]"
                    }`}>{r.mpptOk ? "COMPATIBLE" : "INCOMPATIBLE"}</span>
                  </div>
                  <div className="px-4 py-3">
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {[
                        { label: "Array Voc", val: fmtV(r.arrayVoc), ok: r.vocOk, limit: `max ${mppt.maxVoc}V` },
                        { label: "Array Vmp", val: fmtV(r.arrayVmp), ok: r.arrayVmp >= mppt.minVoc, limit: `min ${mppt.minVoc}V` },
                        { label: "Array Isc", val: fmtA(r.arrayIsc), ok: r.iscOk, limit: `max ${mppt.maxIsc}A` },
                        { label: "Array Imp", val: fmtA(r.arrayImp), ok: true, limit: "output current" },
                        { label: "Total Power", val: fmtW(r.arrayWatts), ok: r.powerOk, limit: `MPPT ${fmtW(mppt.maxPower)}` },
                        { label: "Wiring", val: `${r.seriesCount}S×${r.parallelCount}P`, ok: true, limit: "" },
                      ].map((s) => (
                        <div key={s.label} className="rounded-lg px-2.5 py-2 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                          <p className="text-[9px] uppercase tracking-wide mb-1" style={{ color: "#a0a89e" }}>{s.label}</p>
                          <p className={`text-sm font-bold ${s.ok ? "" : "text-[var(--color-danger)]"}`} style={s.ok ? { color: "#1c2b1e" } : {}}>{s.val}</p>
                          {s.limit && <p className="text-[9px] mt-0.5" style={{ color: "#a0a89e" }}>{s.limit}</p>}
                        </div>
                      ))}
                    </div>

                    {r.warnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-2 rounded-lg px-3 py-2 mb-2 border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" style={{ background: "#fff5f5" }}>
                        <div className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <i className="ri-error-warning-line text-[var(--color-danger)] text-[10px]" />
                        </div>
                        <p className="text-[10px] leading-relaxed text-[var(--color-danger)]">{w}</p>
                      </div>
                    ))}
                    {r.notes.filter((n) => !r.warnings.length || !n.includes("compatible")).map((n, i) => (
                      <div key={i} className="flex items-start gap-2 rounded-lg px-3 py-2 mb-2 last:mb-0 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                        <div className="w-3.5 h-3.5 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <i className="ri-information-line text-[10px]" style={{ color: "#a0a89e" }} />
                        </div>
                        <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>{n}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Wiring diagram description */}
            {bestResult.mpptOk && (
              <div className="border rounded-xl p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>How to wire it</p>
                {bestResult.mode === "series" && (
                  <p className="text-[11px] leading-relaxed" style={{ color: "#5a6b5c" }}>
                    Connect the <strong style={{ color: "var(--color-ink)" }}>positive (+) of panel 1</strong> to the <strong style={{ color: "var(--color-ink)" }}>negative (−) of panel 2</strong>, and so on in a chain. The first panel's negative and last panel's positive connect to the MPPT. Voltage adds up, current stays the same.
                  </p>
                )}
                {bestResult.mode === "parallel" && (
                  <p className="text-[11px] leading-relaxed" style={{ color: "#5a6b5c" }}>
                    Connect all panel <strong style={{ color: "var(--color-ink)" }}>positives (+) together</strong> and all <strong style={{ color: "var(--color-ink)" }}>negatives (−) together</strong> using a combiner or Y-connectors. Voltage stays the same, current adds up. Use string fuses if more than 2 panels.
                  </p>
                )}
                {bestResult.mode === "series-parallel" && (
                  <p className="text-[11px] leading-relaxed" style={{ color: "#5a6b5c" }}>
                    Wire <strong style={{ color: "var(--color-ink)" }}>{bestResult.seriesCount} panels in series</strong> to form a string, then connect <strong style={{ color: "var(--color-ink)" }}>{bestResult.parallelCount} strings in parallel</strong>. Each string needs its own fuse before the combiner. This balances voltage and current for the MPPT.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Info footer */}
        <div className="mt-8 border rounded-xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Key rules</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { icon: "ri-alert-line", text: "Never exceed your MPPT's max Voc — even briefly on a cold morning. Voc rises ~0.3%/°C as temperature drops." },
              { icon: "ri-flashlight-line", text: "Series wiring adds voltage, keeps current the same. Better for long cable runs (less current = less loss)." },
              { icon: "ri-git-merge-line", text: "Parallel wiring keeps voltage the same, adds current. Needs heavier cable but tolerates partial shading better." },
              { icon: "ri-shield-check-line", text: "Always fuse each parallel string at the panel end — a short in one string can backfeed through others." },
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-2.5">
                <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <i className={`${item.icon} text-[10px] text-[#f97316]/60`} />
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "#5a6b5c" }}>{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
      </div>
      <div className="max-w-5xl mx-auto px-6 pb-8 flex flex-col gap-4">
        <CalculatorStatusBanner
          featureId="solar-wiring-calculator"
          featureLabel="Solar Panel Wiring Config"
          calculatorInput={{ panelWatt: panelWattNum, panelVoc: panelVocNum, panelVmp: panelVmpNum, panelIsc: panelIscNum, panelImp: panelImpNum, qty: qtyNum, systemVolt }}
          calculatorOutput={bestResult ? { mode: bestResult.mode, arrayVoc: bestResult.arrayVoc, arrayVmp: bestResult.arrayVmp, arrayIsc: bestResult.arrayIsc, arrayWatts: bestResult.arrayWatts, compatible: bestResult.mpptOk } : undefined}
          resultSummary={bestResult ? `${qtyNum}x ${panelWattNum}W panels in ${bestResult.mode} — Array: ${bestResult.arrayWatts}W, Voc: ${bestResult.arrayVoc.toFixed(1)}V, Isc: ${bestResult.arrayIsc.toFixed(1)}A. MPPT compatible: ${bestResult.mpptOk ? "Yes" : "No"}.` : undefined}
        />
        <RelatedToolsStrip
          currentTool="solar-wiring"
          relatedKeys={["loads", "battery-bank", "cable-checker", "panel-checker"]}
        />
      </div>
    </PageShell>
  );
}
