import { useState, useMemo, useEffect } from "react";
import { recordToolVisit } from "@/hooks/useRecentTools";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { usePageHelp } from "@/contexts/PageHelpContext";
import CalculatorStatusBanner from "@/components/feature/CalculatorStatusBanner";
import RelatedToolsStrip from "@/components/feature/RelatedToolsStrip";
import FieldTooltip from "@/components/base/FieldTooltip";
import SaveResultToSystemV2 from "@/components/feature/SaveResultToSystemV2";
import SystemContextBanner, { type SystemContext } from "@/components/feature/SystemContextBanner";
import ToolPrefillBanner from "@/components/feature/ToolPrefillBanner";
import ToolHistoryPanel from "@/components/feature/ToolHistoryPanel";
import { useToolHistory, type ToolHistoryEntry } from "@/hooks/useToolHistory";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import RigHealthValidator from "@/components/feature/RigHealthValidator";

// ── Types ─────────────────────────────────────────────────────────────────────
interface MPPTResult {
  minCurrentA: number;
  recommendedCurrentA: number;
  standardSizeA: number;
  maxVocV: number;
  coldVocV: number;
  minVmpV: number;
  arrayWatts: number;
  chargeCurrent: number;
  vocOk: boolean;
  vmpOk: boolean;
  issues: string[];
  warnings: string[];
  tips: string[];
  recommendedModels: RecommendedMPPT[];
}

interface RecommendedMPPT {
  brand: string;
  model: string;
  currentA: number;
  maxVoc: number;
  price: string;
  tier: "budget" | "mid" | "premium";
  notes: string;
  ecosystemNote?: string;
}

// ── MPPT standard sizes ───────────────────────────────────────────────────────
const MPPT_STANDARD_SIZES = [10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 100];

function nextMpptSize(amps: number): number {
  return MPPT_STANDARD_SIZES.find((s) => s >= amps) ?? 100;
}

// ── Recommended MPPT models ───────────────────────────────────────────────────
const MPPT_MODELS: RecommendedMPPT[] = [
  { brand: "Victron", model: "SmartSolar 75/15", currentA: 15, maxVoc: 75, price: "~$90–$120 AUD", tier: "premium", notes: "Bluetooth built-in, VE.Direct, pairs with Cerbo GX", ecosystemNote: "Victron ecosystem" },
  { brand: "Victron", model: "SmartSolar 100/20", currentA: 20, maxVoc: 100, price: "~$130–$160 AUD", tier: "premium", notes: "Bluetooth, VE.Direct, ideal for 12V/24V systems", ecosystemNote: "Victron ecosystem" },
  { brand: "Victron", model: "SmartSolar 100/30", currentA: 30, maxVoc: 100, price: "~$180–$220 AUD", tier: "premium", notes: "Most popular Victron MPPT for van builds", ecosystemNote: "Victron ecosystem" },
  { brand: "Victron", model: "SmartSolar 100/50", currentA: 50, maxVoc: 100, price: "~$280–$340 AUD", tier: "premium", notes: "High-output, Bluetooth, VE.Direct", ecosystemNote: "Victron ecosystem" },
  { brand: "Victron", model: "SmartSolar 150/35", currentA: 35, maxVoc: 150, price: "~$240–$290 AUD", tier: "premium", notes: "High Voc for series strings, Bluetooth", ecosystemNote: "Victron ecosystem" },
  { brand: "Victron", model: "SmartSolar 150/70", currentA: 70, maxVoc: 150, price: "~$420–$500 AUD", tier: "premium", notes: "Large arrays, high Voc, Bluetooth + VE.Direct", ecosystemNote: "Victron ecosystem" },
  { brand: "Renogy", model: "Rover 20A MPPT", currentA: 20, maxVoc: 100, price: "~$80–$110 AUD", tier: "mid", notes: "Good value, Bluetooth app, works with Renogy ONE hub", ecosystemNote: "Renogy ecosystem" },
  { brand: "Renogy", model: "Rover 40A MPPT", currentA: 40, maxVoc: 100, price: "~$130–$160 AUD", tier: "mid", notes: "Popular mid-range, Bluetooth, Renogy ecosystem", ecosystemNote: "Renogy ecosystem" },
  { brand: "EPever", model: "Tracer 40A", currentA: 40, maxVoc: 150, price: "~$100–$140 AUD", tier: "budget", notes: "Budget-friendly, RS485 comms, no Bluetooth", notes: "Good value, RS485 for monitoring" },
  { brand: "Redarc", model: "BCDC1225D 25A", currentA: 25, maxVoc: 50, price: "~$350–$420 AUD", tier: "premium", notes: "Dual-input (solar + alternator), Australian-made, RedVision compatible", ecosystemNote: "Redarc ecosystem" },
];

// ── Panel presets ─────────────────────────────────────────────────────────────
const PANEL_PRESETS = [
  { id: "100w-12v", label: "100W 12V Mono", watts: 100, voc: 22.5, vmp: 18.9, isc: 5.8, imp: 5.3 },
  { id: "150w-12v", label: "150W 12V Mono", watts: 150, voc: 22.8, vmp: 19.2, isc: 8.5, imp: 7.8 },
  { id: "200w-12v", label: "200W 12V Mono", watts: 200, voc: 24.3, vmp: 20.5, isc: 10.2, imp: 9.7 },
  { id: "200w-24v", label: "200W 24V Mono", watts: 200, voc: 45.0, vmp: 37.8, isc: 5.8, imp: 5.3 },
  { id: "250w-24v", label: "250W 24V Mono", watts: 250, voc: 37.5, vmp: 31.2, isc: 8.5, imp: 8.0 },
  { id: "300w-24v", label: "300W 24V Mono", watts: 300, voc: 40.8, vmp: 34.2, isc: 9.5, imp: 8.8 },
  { id: "400w-24v", label: "400W 24V Mono", watts: 400, voc: 49.5, vmp: 41.6, isc: 10.2, imp: 9.6 },
  { id: "custom", label: "Custom — enter specs", watts: 0, voc: 0, vmp: 0, isc: 0, imp: 0 },
];

// ── Wiring modes ──────────────────────────────────────────────────────────────
type WiringMode = "series" | "parallel" | "series-parallel";

// ── Core calculation ──────────────────────────────────────────────────────────
function calcMPPT(
  panelWatts: number,
  panelVoc: number,
  panelVmp: number,
  panelIsc: number,
  panelQty: number,
  seriesCount: number,
  systemVoltage: 12 | 24,
  coldTempC: number,
  mpptMaxVoc: number | null,
): MPPTResult {
  const issues: string[] = [];
  const warnings: string[] = [];
  const tips: string[] = [];

  const parallelCount = Math.floor(panelQty / seriesCount);
  const arrayWatts = panelWatts * panelQty;

  // Array electrical values
  const arrayVoc = panelVoc * seriesCount;
  const arrayVmp = panelVmp * seriesCount;
  const arrayIsc = panelIsc * parallelCount;

  // Cold weather Voc correction: +0.3% per °C below 25°C
  const tempDelta = Math.max(0, 25 - coldTempC);
  const coldVocV = arrayVoc * (1 + 0.003 * tempDelta);

  // Charge current = array watts / system voltage (MPPT efficiency ~97%)
  const chargeCurrent = (arrayWatts * 0.97) / systemVoltage;

  // Minimum MPPT current = charge current × 1.25 safety factor
  const minCurrentA = chargeCurrent * 1.25;
  const recommendedCurrentA = minCurrentA;
  const standardSizeA = nextMpptSize(Math.ceil(recommendedCurrentA));

  // Minimum Vmp check: MPPT needs Vmp > system voltage × 1.15 to charge
  const minVmpV = systemVoltage * 1.15;
  const vmpOk = arrayVmp >= minVmpV;
  if (!vmpOk) {
    issues.push(`Array Vmp (${arrayVmp.toFixed(1)}V) is too close to system voltage (${systemVoltage}V). The MPPT needs at least ${minVmpV.toFixed(1)}V to charge effectively. Consider wiring panels in series.`);
  }

  // Voc check against MPPT limit
  const vocOk = mpptMaxVoc === null || coldVocV <= mpptMaxVoc;
  if (!vocOk && mpptMaxVoc !== null) {
    issues.push(`Cold-weather Voc (${coldVocV.toFixed(1)}V at ${coldTempC}°C) exceeds MPPT max input (${mpptMaxVoc}V). This will damage the controller. Reduce series count or choose a higher-Voc MPPT.`);
  } else if (mpptMaxVoc !== null && coldVocV > mpptMaxVoc * 0.9) {
    warnings.push(`Cold-weather Voc (${coldVocV.toFixed(1)}V) is within 10% of MPPT max (${mpptMaxVoc}V). Leave more headroom — Voc rises further in extreme cold.`);
  }

  // Oversizing check: array watts > MPPT rated watts × 1.3 is wasteful
  if (arrayWatts > standardSizeA * systemVoltage * 1.3) {
    warnings.push(`Array (${arrayWatts}W) is significantly oversized for a ${standardSizeA}A MPPT at ${systemVoltage}V (rated ${standardSizeA * systemVoltage}W). The controller will clip output. Consider a larger MPPT.`);
  }

  // Parallel strings > 2 need string fuses
  if (parallelCount > 2) {
    warnings.push(`${parallelCount} parallel strings — each string needs its own fuse at the panel positive to prevent backfeed in a fault.`);
  }

  // Tips
  tips.push(`MPPT charge current: ${chargeCurrent.toFixed(1)}A × 1.25 safety = ${minCurrentA.toFixed(1)}A minimum → buy a ${standardSizeA}A controller.`);
  if (seriesCount > 1) {
    tips.push("Series wiring raises voltage — allows thinner cable runs from panels to MPPT. Keep the MPPT close to the battery.");
  }
  if (systemVoltage === 12 && arrayWatts > 400) {
    tips.push("At 12V with large arrays, charge current gets very high. A 24V system would halve the current and allow a smaller MPPT.");
  }

  // Recommended models — filter by current and Voc
  const recommendedModels = MPPT_MODELS.filter(
    (m) => m.currentA >= standardSizeA && m.maxVoc >= coldVocV
  ).slice(0, 4);

  return {
    minCurrentA,
    recommendedCurrentA,
    standardSizeA,
    maxVocV: arrayVoc,
    coldVocV,
    minVmpV,
    arrayWatts,
    chargeCurrent,
    vocOk,
    vmpOk,
    issues,
    warnings,
    tips,
    recommendedModels,
  };
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function MPPTSizerPage() {
  const { registerHelp, clearHelp } = usePageHelp();

  useEffect(() => {
    recordToolVisit("/mppt-sizer");
    return () => clearHelp();
  }, [clearHelp]);

  const [systemVoltage, setSystemVoltage] = useState<12 | 24>(12);
  const [panelPreset, setPanelPreset] = useState("100w-12v");
  const [customWatts, setCustomWatts] = useState("");
  const [customVoc, setCustomVoc] = useState("");
  const [customVmp, setCustomVmp] = useState("");
  const [customIsc, setCustomIsc] = useState("");
  const [panelQty, setPanelQty] = useState(2);
  const [seriesCount, setSeriesCount] = useState(1);
  const [coldTemp, setColdTemp] = useState(0);
  const [mpptMaxVoc, setMpptMaxVoc] = useState<string>("100");
  const [systemApplied, setSystemApplied] = useState(false);
  const [appliedFields, setAppliedFields] = useState<string[]>([]);
  const { history: toolHistory, save: saveHistory, clear: clearHistory } = useToolHistory("mppt-sizer");

  const preset = PANEL_PRESETS.find((p) => p.id === panelPreset) ?? PANEL_PRESETS[0];
  const isCustom = panelPreset === "custom";

  const panelWatts = isCustom ? (parseFloat(customWatts) || 0) : preset.watts;
  const panelVoc = isCustom ? (parseFloat(customVoc) || 0) : preset.voc;
  const panelVmp = isCustom ? (parseFloat(customVmp) || 0) : preset.vmp;
  const panelIsc = isCustom ? (parseFloat(customIsc) || 0) : preset.isc;

  const maxVocNum = parseFloat(mpptMaxVoc) || null;
  const parallelCount = Math.floor(panelQty / seriesCount);

  const result = useMemo(() => {
    if (!panelWatts || !panelVoc || !panelVmp) return null;
    return calcMPPT(panelWatts, panelVoc, panelVmp, panelIsc, panelQty, seriesCount, systemVoltage, coldTemp, maxVocNum);
  }, [panelWatts, panelVoc, panelVmp, panelIsc, panelQty, seriesCount, systemVoltage, coldTemp, maxVocNum]);

  // Auto-save to history when result changes
  useEffect(() => {
    if (result && panelWatts > 0) {
      saveHistory(
        `${panelQty}× ${panelWatts}W → ${result.standardSizeA}A MPPT`,
        { panelWatts, panelVoc, panelQty, seriesCount, systemVoltage, coldTemp, mpptMaxVoc },
        { standardSizeA: result.standardSizeA, coldVocV: result.coldVocV, arrayWatts: result.arrayWatts, chargeCurrent: result.chargeCurrent }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.standardSizeA, result?.coldVocV]);

  const handleUseSystem = (ctx: SystemContext) => {
    setSystemVoltage(ctx.voltage === 48 ? 24 : ctx.voltage as 12 | 24);
    if (ctx.panelWatts) {
      const match = PANEL_PRESETS.find((p) => p.watts === ctx.panelWatts && p.id !== "custom");
      if (match) setPanelPreset(match.id);
    }
    if (ctx.panelQty) setPanelQty(ctx.panelQty);
    setSystemApplied(true);
  };

  const resultSummary = result
    ? `MPPT Sizing: ${panelQty}× ${panelWatts}W panels (${seriesCount}S×${parallelCount}P) at ${systemVoltage}V → ${result.standardSizeA}A MPPT required. Array: ${result.arrayWatts}W, Voc: ${result.maxVocV.toFixed(1)}V (cold: ${result.coldVocV.toFixed(1)}V), charge current: ${result.chargeCurrent.toFixed(1)}A.`
    : "";

  return (
    <PageShell
      seoTitle="MPPT Charge Controller Sizing Calculator | DIY Off-Grid Advisor"
      seoDescription="Calculate the correct MPPT charge controller size for your solar array."
      seoKeywords="MPPT sizing calculator, solar charge controller size, MPPT current rating, Voc cold weather, off-grid solar MPPT"
      canonical="/mppt-sizer"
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
              <span className="text-[#f97316] text-xs font-semibold">MPPT Sizer</span>
            </div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(249,115,22,0.12)", border: "1px solid rgba(249,115,22,0.25)" }}>
                <i className="ri-cpu-line text-[#f97316] text-lg" />
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>MPPT Charge Controller Sizer</h1>
            </div>
            <p className="text-sm max-w-xl leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Enter your panel specs and wiring to get the correct MPPT current rating, cold-weather Voc check, and recommended controllers \u2014 with ecosystem-aware suggestions.
            </p>
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <span className="text-[10px] px-2.5 py-1 rounded-full font-bold border" style={{ background: "rgba(16,185,129,0.1)", borderColor: "rgba(16,185,129,0.25)", color: "#059669" }}>Free Tool</span>
              <span className="text-[10px] px-2.5 py-1 rounded-full font-semibold border" style={{ background: "#f0ece4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>System-Aware</span>
              <span className="text-[10px] px-2.5 py-1 rounded-full font-semibold border" style={{ background: "#f0ece4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>Cold-Weather Voc</span>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 md:px-6 py-8">
          <WattPageIntroBanner pagePath="/mppt-sizer" />

          {/* Compact rig shell for tool context */}
          <div className="mb-5">
            <UnifiedRigShell mode="compact" showActions />
            <RigHealthValidator context="mppt" className="mt-3" />
          </div>

          <ToolPrefillBanner
            onApplyVoltage={(v) => { setSystemVoltage(v as 12 | 24); setAppliedFields((prev) => [...prev, "voltage"]); }}
            onApplyPanels={(watts, qty) => {
              const match = PANEL_PRESETS.find((p) => p.watts === watts && p.id !== "custom");
              if (match) setPanelPreset(match.id);
              setPanelQty(qty);
              setAppliedFields((prev) => [...prev, "panels"]);
            }}
            appliedFields={appliedFields}
          />

          <SystemContextBanner
            prefillFields={["voltage", "panels"]}
            onUseSystem={handleUseSystem}
            onStartFresh={() => setSystemApplied(false)}
            applied={systemApplied}
            applyLabel="Use my panels & voltage"
            accentColor="#f97316"
          />

          <ToolHistoryPanel
            history={toolHistory}
            onClear={clearHistory}
            onRestore={(entry: ToolHistoryEntry) => {
              const inp = entry.inputs as Record<string, unknown>;
              if (inp.panelWatts) {
                const match = PANEL_PRESETS.find((p) => p.watts === inp.panelWatts && p.id !== "custom");
                if (match) setPanelPreset(match.id);
              }
              if (inp.panelQty) setPanelQty(Number(inp.panelQty));
              if (inp.seriesCount) setSeriesCount(Number(inp.seriesCount));
              if (inp.systemVoltage) setSystemVoltage(inp.systemVoltage as 12 | 24);
              if (inp.coldTemp) setColdTemp(Number(inp.coldTemp));
              if (inp.mpptMaxVoc) setMpptMaxVoc(String(inp.mpptMaxVoc));
            }}
            renderSummary={(entry: ToolHistoryEntry) => {
              const out = entry.outputs as Record<string, unknown>;
              return (
                <div className="mt-2 flex flex-col gap-1">
                  {out.standardSizeA !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>MPPT Size</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{out.standardSizeA}A</span></div>}
                  {out.arrayWatts !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>Array</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{out.arrayWatts}W</span></div>}
                </div>
              );
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left \u2014 inputs */}
            <div className="space-y-5">
              {/* System voltage */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>System Settings</p>
                <div className="mb-4">
                  <label className="block text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>Battery system voltage</label>
                  <div className="flex items-center gap-1 rounded-xl p-1 w-fit border" style={{ background: "#f0ece4", borderColor: "#e0dbd0" }}>
                    {([12, 24] as const).map((v) => (
                      <button key={v} onClick={() => setSystemVoltage(v)}
                        className={`px-5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${systemVoltage === v ? "bg-[#f97316] text-white" : ""}`}
                        style={systemVoltage !== v ? { color: "#7a8a7c" } : {}}>
                        {v}V
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="flex items-center gap-1 text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>
                    MPPT max input voltage (Voc limit)
                    <FieldTooltip text="The maximum open-circuit voltage your MPPT can accept. Check your controller's datasheet. Common values: 50V, 75V, 100V, 150V. Never exceed this \u2014 it will destroy the controller." />
                  </label>
                  <div className="flex items-center gap-2 flex-wrap">
                    {[50, 75, 100, 150, 200].map((v) => (
                      <button key={v} onClick={() => setMpptMaxVoc(String(v))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap border ${mpptMaxVoc === String(v) ? "bg-[#f97316]/20 border-[#f97316]/40 text-[#f97316]" : ""}`}
                        style={mpptMaxVoc !== String(v) ? { background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" } : {}}>
                        {v}V
                      </button>
                    ))}
                    <input type="number" inputMode="decimal" placeholder="Custom" value={[50, 75, 100, 150, 200].includes(parseFloat(mpptMaxVoc)) ? "" : mpptMaxVoc}
                      onChange={(e) => setMpptMaxVoc(e.target.value)}
                      className="w-20 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none border"
                      style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                  </div>
                </div>
              </div>

              {/* Panel specs */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>Panel Specifications</p>
                <div className="mb-4">
                  <label className="block text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Panel model</label>
                  <select value={panelPreset} onChange={(e) => setPanelPreset(e.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none cursor-pointer border"
                    style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}>
                    {PANEL_PRESETS.filter((p) => p.id !== "custom").map((p) => (
                      <option key={p.id} value={p.id}>{p.label} (Voc {p.voc}V)</option>
                    ))}
                    <option value="custom">Custom \u2014 enter specs manually</option>
                  </select>
                </div>

                {isCustom && (
                  <div className="grid grid-cols-2 gap-3 mb-4 p-4 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                    <p className="col-span-2 text-[10px] uppercase tracking-widest font-bold mb-1" style={{ color: "var(--color-ink-faint)" }}>Enter from panel datasheet</p>
                    {[
                      { key: "watts", label: "Rated Power (W)", val: customWatts, set: setCustomWatts, ph: "e.g. 200" },
                      { key: "voc", label: "Voc (V)", val: customVoc, set: setCustomVoc, ph: "e.g. 24.3" },
                      { key: "vmp", label: "Vmp (V)", val: customVmp, set: setCustomVmp, ph: "e.g. 20.5" },
                      { key: "isc", label: "Isc (A)", val: customIsc, set: setCustomIsc, ph: "e.g. 10.2" },
                    ].map(({ key, label, val, set, ph }) => (
                      <div key={key}>
                        <label className="block text-[10px] mb-1" style={{ color: "var(--color-ink-muted)" }}>{label}</label>
                        <input type="number" inputMode="decimal" placeholder={ph} value={val} onChange={(e) => set(e.target.value)}
                          className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                          style={{ background: "#fff", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                      </div>
                    ))}
                  </div>
                )}

                {!isCustom && (
                  <div className="grid grid-cols-4 gap-2 mb-4">
                    {[
                      { label: "Watts", value: `${preset.watts}W` },
                      { label: "Voc", value: `${preset.voc}V` },
                      { label: "Vmp", value: `${preset.vmp}V` },
                      { label: "Isc", value: `${preset.isc}A` },
                    ].map(({ label, value }) => (
                      <div key={label} className="rounded-lg px-2.5 py-2 text-center border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                        <p className="text-[9px] uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>{label}</p>
                        <p className="text-xs font-bold mt-0.5" style={{ color: "var(--color-ink)" }}>{value}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Quantity + wiring */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Number of panels</label>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setPanelQty(Math.max(1, panelQty - 1))}
                        className="w-9 h-9 flex items-center justify-center rounded-lg border cursor-pointer"
                        style={{ background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>
                        <i className="ri-subtract-line text-sm" />
                      </button>
                      <span className="w-10 text-center font-bold text-base" style={{ color: "var(--color-ink)" }}>{panelQty}</span>
                      <button onClick={() => setPanelQty(Math.min(20, panelQty + 1))}
                        className="w-9 h-9 flex items-center justify-center rounded-lg border cursor-pointer"
                        style={{ background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>
                        <i className="ri-add-line text-sm" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
                      Panels in series per string
                      <FieldTooltip text="How many panels are wired end-to-end (+ to \u2212) in each string. This multiplies voltage. E.g. 2 panels in series doubles Voc. Remaining panels are wired in parallel strings." />
                    </label>
                    <div className="flex items-center gap-2">
                      <button onClick={() => setSeriesCount(Math.max(1, seriesCount - 1))}
                        className="w-9 h-9 flex items-center justify-center rounded-lg border cursor-pointer"
                        style={{ background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>
                        <i className="ri-subtract-line text-sm" />
                      </button>
                      <span className="w-10 text-center font-bold text-base" style={{ color: "var(--color-ink)" }}>{seriesCount}</span>
                      <button onClick={() => setSeriesCount(Math.min(panelQty, seriesCount + 1))}
                        className="w-9 h-9 flex items-center justify-center rounded-lg border cursor-pointer"
                        style={{ background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>
                        <i className="ri-add-line text-sm" />
                      </button>
                    </div>
                    <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{seriesCount}S \u00d7 {parallelCount}P = {panelQty} panels</p>
                  </div>
                </div>
              </div>

              {/* Cold temp */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <label className="flex items-center gap-1 text-xs mb-3" style={{ color: "var(--color-ink-muted)" }}>
                  Coldest expected temperature (\u00b0C)
                  <FieldTooltip text="Voc increases as temperature drops \u2014 about +0.3% per \u00b0C below 25\u00b0C. Enter the coldest morning temperature your panels will see. This is used to calculate the worst-case Voc your MPPT must handle." />
                </label>
                <div className="flex items-center gap-3 flex-wrap">
                  {[-10, 0, 5, 10, 15].map((t) => (
                    <button key={t} onClick={() => setColdTemp(t)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap border ${coldTemp === t ? "bg-[#f97316]/20 border-[#f97316]/40 text-[#f97316]" : ""}`}
                      style={coldTemp !== t ? { background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" } : {}}>
                      {t}\u00b0C
                    </button>
                  ))}
                  <input type="number" inputMode="decimal" placeholder="Custom" value={[-10, 0, 5, 10, 15].includes(coldTemp) ? "" : coldTemp}
                    onChange={(e) => setColdTemp(parseInt(e.target.value) || 0)}
                    className="w-20 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none border"
                    style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                </div>
              </div>
            </div>

            {/* Right \u2014 results */}
            <div className="space-y-4">
              {result ? (
                <>
                  {/* Main result banner */}
                  <div className={`rounded-2xl border p-5 ${result.issues.length > 0 ? "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" : result.warnings.length > 0 ? "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" : "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]"}`}>
                    <div className="flex items-center gap-3 mb-3">
                      <div className={`w-10 h-10 flex items-center justify-center rounded-xl ${result.issues.length > 0 ? "bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" : result.warnings.length > 0 ? "bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" : "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)]"}`}>
                        <i className={`text-xl ${result.issues.length > 0 ? "ri-error-warning-line text-[var(--color-danger)]" : result.warnings.length > 0 ? "ri-alert-line text-[var(--color-warning)]" : "ri-checkbox-circle-line text-[var(--color-success)]"}`} />
                      </div>
                      <div>
                        <p className={`text-lg font-extrabold ${result.issues.length > 0 ? "text-[var(--color-danger)]" : result.warnings.length > 0 ? "text-[var(--color-warning)]" : "text-[var(--color-success)]"}`}>
                          Buy a <span className="text-2xl">{result.standardSizeA}A</span> MPPT
                        </p>
                        <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                          {panelQty}\u00d7 {panelWatts}W panels \u2192 {result.arrayWatts}W array at {systemVoltage}V
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { label: "Array Watts", value: `${result.arrayWatts}W`, ok: true },
                        { label: "Charge Current", value: `${result.chargeCurrent.toFixed(1)}A`, ok: true },
                        { label: "Min MPPT Size", value: `${Math.ceil(result.minCurrentA)}A`, ok: true },
                        { label: "Buy This Size", value: `${result.standardSizeA}A`, ok: true, highlight: true },
                        { label: "Array Voc (STC)", value: `${result.maxVocV.toFixed(1)}V`, ok: result.vocOk },
                        { label: `Cold Voc (${coldTemp}\u00b0C)`, value: `${result.coldVocV.toFixed(1)}V`, ok: result.vocOk },
                        { label: "Array Vmp", value: `${(panelVmp * seriesCount).toFixed(1)}V`, ok: result.vmpOk },
                        { label: "Min Vmp Needed", value: `${result.minVmpV.toFixed(1)}V`, ok: result.vmpOk },
                      ].map(({ label, value, ok, highlight }) => (
                        <div key={label} className={`rounded-xl px-3 py-2.5 border ${highlight ? "border-[#f97316]/30" : ok ? "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" : "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]"}`}
                          style={highlight ? { background: "rgba(249,115,22,0.08)" } : ok ? { background: "#f0fdf4" } : { background: "#fff5f5" }}>
                          <p className="text-[9px] uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>{label}</p>
                          <p className={`text-sm font-bold mt-0.5 ${highlight ? "text-[#f97316]" : ok ? "text-[var(--color-success)]" : "text-[var(--color-danger)]"}`}>{value}</p>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                        Wiring: {seriesCount}S \u00d7 {parallelCount}P \u00b7 {result.standardSizeA}A MPPT at {systemVoltage}V
                      </p>
                      <SaveResultToSystemV2
                        toolLabel="MPPT Sizer"
                        resultSummary={resultSummary}
                        resultData={result ? { standardSizeA: result.standardSizeA, coldVocV: result.coldVocV, arrayWatts: result.arrayWatts, chargeCurrent: result.chargeCurrent } : undefined}
                        writeBack={result ? {
                          component: "mppt",
                          payload: {
                            brand: result.recommendedModels[0]?.brand ?? "",
                            model: result.recommendedModels[0]?.model ?? "",
                            maxChargeA: result.standardSizeA,
                            maxPvV: parseFloat(mpptMaxVoc) || 100,
                          },
                          description: `${result.standardSizeA}A MPPT (${result.recommendedModels[0]?.brand ?? ""})`,
                        } : undefined}
                      />
                    </div>
                  </div>

                  {/* Issues */}
                  {result.issues.map((issue, i) => (
                    <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" style={{ background: "#fff5f5" }}>
                      <i className="ri-error-warning-line text-[var(--color-danger)] text-sm flex-shrink-0 mt-0.5" />
                      <p className="text-xs leading-relaxed text-[var(--color-danger)]">{issue}</p>
                    </div>
                  ))}

                  {/* Warnings */}
                  {result.warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" style={{ background: "#fffbeb" }}>
                      <i className="ri-alert-line text-[var(--color-warning)] text-sm flex-shrink-0 mt-0.5" />
                      <p className="text-xs leading-relaxed text-[var(--color-warning)]">{w}</p>
                    </div>
                  ))}

                  {/* Tips */}
                  {result.tips.map((t, i) => (
                    <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                      <i className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
                      <p className="text-xs leading-relaxed italic" style={{ color: "var(--color-ink-muted)" }}>{t}</p>
                    </div>
                  ))}

                  {/* Recommended models */}
                  {result.recommendedModels.length > 0 && (
                    <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                      <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Recommended Controllers</p>
                      <div className="space-y-3">
                        {result.recommendedModels.map((m, i) => (
                          <div key={i} className={`rounded-xl border p-3.5 ${i === 0 ? "border-[#f97316]/30" : ""}`}
                            style={i === 0 ? { background: "rgba(249,115,22,0.04)" } : { background: "#faf8f4", borderColor: "#e0dbd0" }}>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                  {i === 0 && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[#f97316]/15 text-[#f97316] border border-[#f97316]/25">TOP PICK</span>}
                                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${m.tier === "premium" ? "bg-[#f97316]/10 text-[#f97316] border-[#f97316]/20" : m.tier === "mid" ? "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" : "bg-stone-100 text-stone-500 border-stone-200"}`}>
                                    {m.tier === "premium" ? "Premium" : m.tier === "mid" ? "Mid-Range" : "Budget"}
                                  </span>
                                  {m.ecosystemNote && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200">{m.ecosystemNote}</span>}
                                </div>
                                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{m.brand} {m.model}</p>
                                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{m.notes}</p>
                              </div>
                              <div className="text-right flex-shrink-0">
                                <p className="text-xs font-bold text-[var(--color-success)]">{m.price}</p>
                                <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{m.currentA}A \u00b7 {m.maxVoc}V max</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* CTA */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Link to="/solar-wiring" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-bold whitespace-nowrap cursor-pointer" style={{ background: "var(--color-primary)" }}>
                      <i className="ri-sun-line" /> Solar Wiring Config
                    </Link>
                    <Link to="/cable-checker" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border text-sm font-semibold whitespace-nowrap cursor-pointer" style={{ borderColor: "#e0dbd0", color: "#5a6b5c" }}>
                      <i className="ri-git-branch-line" /> Cable & Fuse Checker
                    </Link>
                    <Link to="/rigs" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border text-sm font-semibold whitespace-nowrap cursor-pointer" style={{ borderColor: "#e0dbd0", color: "#5a6b5c" }}>
                      <i className="ri-stack-line" /> Component Wizard
                    </Link>
                  </div>
                </>
              ) : (
                <div className="text-center py-16 border rounded-2xl" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                  <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4 border" style={{ background: "#f0ece4", borderColor: "#e0dbd0" }}>
                    <i className="ri-cpu-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
                  </div>
                  <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Select your panels and enter specs to see the MPPT sizing result</p>
                </div>
              )}
            </div>
          </div>

          {/* Education footer */}
          <div className="mt-8 border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>MPPT sizing rules</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { icon: "ri-flashlight-line", text: "MPPT current = (array watts \u00d7 0.97) \u00f7 system voltage \u00d7 1.25 safety factor. Always round up to the next standard size." },
                { icon: "ri-temp-cold-line", text: "Voc rises in cold weather \u2014 about +0.3% per \u00b0C below 25\u00b0C. A panel rated 22.5V Voc at 25\u00b0C becomes ~24.5V at -10\u00b0C." },
                { icon: "ri-arrow-up-circle-line", text: "Series wiring raises voltage \u2014 allows thinner cable runs from panels to MPPT. Keep MPPT close to the battery, not the panels." },
                { icon: "ri-shield-check-line", text: "Never exceed the MPPT's max Voc \u2014 even briefly on a cold morning. This is the most common cause of MPPT failure." },
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className={`${item.icon} text-[10px] text-[#f97316]/60`} />
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 md:px-6 pb-8 flex flex-col gap-4">
          <CalculatorStatusBanner
            featureId="mppt-sizer-calculator"
            featureLabel="MPPT Charge Controller Sizer"
            calculatorInput={{ panelWatts, panelVoc, panelQty, seriesCount, systemVoltage, coldTemp }}
            calculatorOutput={result ? { standardSizeA: result.standardSizeA, coldVocV: result.coldVocV, arrayWatts: result.arrayWatts } : undefined}
            resultSummary={resultSummary}
            writeBack={result ? {
              component: "mppt",
              payload: {
                brand: result.recommendedModels[0]?.brand ?? "",
                model: result.recommendedModels[0]?.model ?? "",
                maxChargeA: result.standardSizeA,
                maxPvV: parseFloat(mpptMaxVoc) || 100,
              },
              description: `${result.standardSizeA}A MPPT`,
            } : undefined}
          />
          <RelatedToolsStrip currentTool="mppt-sizer" relatedKeys={["solar-wiring", "panel-checker", "cable-checker", "component-wizard"]} />
        </div>
      </div>
    </PageShell>
  );
}
