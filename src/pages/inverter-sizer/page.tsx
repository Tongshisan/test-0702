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
import ToolHistoryPanel from "@/components/feature/ToolHistoryPanel";
import { useToolHistory, type ToolHistoryEntry } from "@/hooks/useToolHistory";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";

// ── Types ─────────────────────────────────────────────────────────────────────
interface ACLoad {
  id: string;
  label: string;
  icon: string;
  watts: number;
  peakWatts: number;
  category: "kitchen" | "climate" | "entertainment" | "tools" | "other";
}

interface CustomLoad {
  id: string;
  label: string;
  watts: string;
  peakWatts: string;
  enabled: boolean;
}

// ── Standard inverter sizes ───────────────────────────────────────────────────
const STANDARD_SIZES = [600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000];

function nextStandardSize(watts: number): number {
  return STANDARD_SIZES.find((s) => s >= watts) ?? 6000;
}

// ── Preset AC loads ───────────────────────────────────────────────────────────
const PRESET_LOADS: ACLoad[] = [
  { id: "kettle", label: "Electric Kettle", icon: "ri-cup-line", watts: 2400, peakWatts: 2400, category: "kitchen" },
  { id: "microwave", label: "Microwave (800W)", icon: "ri-restaurant-line", watts: 1000, peakWatts: 1200, category: "kitchen" },
  { id: "toaster", label: "Toaster", icon: "ri-bread-line", watts: 900, peakWatts: 900, category: "kitchen" },
  { id: "coffee", label: "Coffee Machine", icon: "ri-cup-fill", watts: 1200, peakWatts: 1400, category: "kitchen" },
  { id: "induction", label: "Induction Cooktop", icon: "ri-fire-line", watts: 2000, peakWatts: 2000, category: "kitchen" },
  { id: "hairdryer", label: "Hair Dryer", icon: "ri-windy-line", watts: 1800, peakWatts: 1800, category: "other" },
  { id: "laptop", label: "Laptop (via charger)", icon: "ri-computer-line", watts: 65, peakWatts: 90, category: "entertainment" },
  { id: "tv", label: "TV (40–55 inch)", icon: "ri-tv-line", watts: 120, peakWatts: 150, category: "entertainment" },
  { id: "cpap", label: "CPAP Machine", icon: "ri-heart-pulse-line", watts: 30, peakWatts: 60, category: "other" },
  { id: "power-drill", label: "Power Drill", icon: "ri-tools-line", watts: 600, peakWatts: 1200, category: "tools" },
  { id: "angle-grinder", label: "Angle Grinder", icon: "ri-settings-3-line", watts: 900, peakWatts: 1800, category: "tools" },
  { id: "ac-unit", label: "Portable AC Unit", icon: "ri-temp-cold-line", watts: 1200, peakWatts: 3600, category: "climate" },
  { id: "fan", label: "Electric Fan", icon: "ri-windy-line", watts: 60, peakWatts: 80, category: "climate" },
  { id: "heater", label: "Electric Heater", icon: "ri-temp-hot-line", watts: 2000, peakWatts: 2000, category: "climate" },
];

// ── Recommended inverter models ───────────────────────────────────────────────
interface InverterModel {
  brand: string;
  model: string;
  watts: number;
  voltage: 12 | 24;
  type: "pure-sine" | "inverter-charger";
  price: string;
  tier: "budget" | "mid" | "premium";
  notes: string;
}

const INVERTER_MODELS: InverterModel[] = [
  { brand: "Victron", model: "MultiPlus-II 12/1200", watts: 1200, voltage: 12, type: "inverter-charger", price: "~$800–$1000 AUD", tier: "premium", notes: "Inverter-charger, Bluetooth, VE.Bus, Cerbo GX compatible" },
  { brand: "Victron", model: "MultiPlus-II 12/3000", watts: 3000, voltage: 12, type: "inverter-charger", price: "~$1400–$1700 AUD", tier: "premium", notes: "Most popular Victron for van builds, 50A charger built-in" },
  { brand: "Victron", model: "MultiPlus-II 24/3000", watts: 3000, voltage: 24, type: "inverter-charger", price: "~$1400–$1700 AUD", tier: "premium", notes: "24V version, lower DC current, ideal for larger systems" },
  { brand: "Victron", model: "Phoenix 12/1200", watts: 1200, voltage: 12, type: "pure-sine", price: "~$400–$500 AUD", tier: "premium", notes: "Pure sine, Bluetooth, no charger — pair with separate charger" },
  { brand: "Renogy", model: "2000W Pure Sine 12V", watts: 2000, voltage: 12, type: "pure-sine", price: "~$280–$350 AUD", tier: "mid", notes: "Good value pure sine, USB ports, remote switch" },
  { brand: "Renogy", model: "3000W Pure Sine 12V", watts: 3000, voltage: 12, type: "pure-sine", price: "~$380–$450 AUD", tier: "mid", notes: "High output, pure sine, popular in van builds" },
  { brand: "Giandel", model: "2000W Pure Sine 12V", watts: 2000, voltage: 12, type: "pure-sine", price: "~$180–$240 AUD", tier: "budget", notes: "Budget pure sine, good reviews for the price" },
  { brand: "Giandel", model: "3000W Pure Sine 12V", watts: 3000, voltage: 12, type: "pure-sine", price: "~$240–$300 AUD", tier: "budget", notes: "Budget 3kW, suitable for occasional high-draw use" },
  { brand: "Victron", model: "MultiPlus-II 24/5000", watts: 5000, voltage: 24, type: "inverter-charger", price: "~$2200–$2600 AUD", tier: "premium", notes: "Large system inverter-charger, 70A charger, VE.Bus" },
];

function fmtW(w: number) {
  return w >= 1000 ? `${(w / 1000).toFixed(1)}kW` : `${Math.round(w)}W`;
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function InverterSizerPage() {
  const { clearHelp } = usePageHelp();

  useEffect(() => {
    recordToolVisit("/inverter-sizer");
    return () => clearHelp();
  }, [clearHelp]);

  const [systemVoltage, setSystemVoltage] = useState<12 | 24>(12);
  const [selectedLoads, setSelectedLoads] = useState<Set<string>>(new Set());
  const [customLoads, setCustomLoads] = useState<CustomLoad[]>([]);
  const [systemApplied, setSystemApplied] = useState(false);
  const [showAllLoads, setShowAllLoads] = useState(false);
  const [newLoadLabel, setNewLoadLabel] = useState("");
  const [newLoadWatts, setNewLoadWatts] = useState("");
  const [newLoadPeak, setNewLoadPeak] = useState("");
  const { history: toolHistory, save: saveHistory, clear: clearHistory } = useToolHistory("inverter-sizer");

  const toggleLoad = (id: string) => {
    setSelectedLoads((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addCustomLoad = () => {
    if (!newLoadLabel || !newLoadWatts) return;
    setCustomLoads((prev) => [...prev, {
      id: `custom-${Date.now()}`,
      label: newLoadLabel,
      watts: newLoadWatts,
      peakWatts: newLoadPeak || newLoadWatts,
      enabled: true,
    }]);
    setNewLoadLabel("");
    setNewLoadWatts("");
    setNewLoadPeak("");
  };

  const removeCustomLoad = (id: string) => {
    setCustomLoads((prev) => prev.filter((l) => l.id !== id));
  };

  const handleUseSystem = (ctx: SystemContext) => {
    setSystemVoltage(ctx.voltage === 48 ? 24 : ctx.voltage as 12 | 24);
    setSystemApplied(true);
  };

  const result = useMemo(() => {
    const activePresets = PRESET_LOADS.filter((l) => selectedLoads.has(l.id));
    const activeCustom = customLoads.filter((l) => l.enabled);

    const totalContinuous = activePresets.reduce((s, l) => s + l.watts, 0)
      + activeCustom.reduce((s, l) => s + (parseFloat(l.watts) || 0), 0);

    const totalPeak = activePresets.reduce((s, l) => s + l.peakWatts, 0)
      + activeCustom.reduce((s, l) => s + (parseFloat(l.peakWatts) || parseFloat(l.watts) || 0), 0);

    if (totalContinuous === 0) return null;

    const recommendedSize = nextStandardSize(totalContinuous);
    const dcCurrentA = Math.ceil(totalContinuous / systemVoltage / 0.85);
    const cableSize = dcCurrentA <= 60 ? "25mm² / 4 AWG" : dcCurrentA <= 100 ? "35mm² / 2 AWG" : dcCurrentA <= 130 ? "50mm² / 1/0 AWG" : dcCurrentA <= 170 ? "70mm² / 2/0 AWG" : "95mm² / 3/0 AWG";
    const fuseA = Math.ceil(dcCurrentA * 1.25 / 25) * 25;

    const practicalMax = systemVoltage === 12 ? 3000 : 6000;
    const isOverLimit = totalContinuous > practicalMax;

    const recommendedModels = INVERTER_MODELS.filter(
      (m) => m.voltage === systemVoltage && m.watts >= recommendedSize
    ).slice(0, 3);

    const warnings: string[] = [];
    const tips: string[] = [];

    if (isOverLimit) {
      warnings.push(`${fmtW(totalContinuous)} exceeds what a ${systemVoltage}V system can practically support (max ~${fmtW(practicalMax)}). Consider reducing your loads or consult a qualified off-grid professional for a larger system design.`);
    }
    if (totalPeak > totalContinuous * 1.5) {
      warnings.push(`High startup surge detected (${fmtW(totalPeak)} peak vs ${fmtW(totalContinuous)} continuous). Motor loads like AC units and compressors draw 2–3× running watts on startup. Ensure your inverter's surge rating covers ${fmtW(totalPeak)}.`);
    }
    if (systemVoltage === 12 && totalContinuous > 1500) {
      tips.push("At 12V with loads over 1.5kW, DC current gets very high. A 24V system would halve the current, allowing thinner cables and a more efficient inverter.");
    }
    tips.push(`DC cable from battery to inverter: minimum ${cableSize} (${dcCurrentA}A continuous). Keep runs under 1m — every extra metre adds resistance and voltage drop.`);

    return {
      totalContinuous,
      totalPeak,
      recommendedSize,
      dcCurrentA,
      cableSize,
      fuseA,
      isOverLimit,
      warnings,
      tips,
      recommendedModels,
      activeLoads: [...activePresets.map((l) => ({ label: l.label, watts: l.watts, peak: l.peakWatts })),
        ...activeCustom.map((l) => ({ label: l.label, watts: parseFloat(l.watts) || 0, peak: parseFloat(l.peakWatts) || parseFloat(l.watts) || 0 }))],
    };
  }, [selectedLoads, customLoads, systemVoltage]);

  // Auto-save to history
  useEffect(() => {
    if (result && result.totalContinuous > 0) {
      saveHistory(
        `${fmtW(result.totalContinuous)} cont. → ${fmtW(result.recommendedSize)} inverter`,
        { systemVoltage, loadCount: selectedLoads.size + customLoads.length },
        { recommendedSize: result.recommendedSize, totalContinuous: result.totalContinuous, totalPeak: result.totalPeak, dcCurrentA: result.dcCurrentA }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.recommendedSize, result?.totalContinuous]);

  const resultSummary = result
    ? `Inverter Sizing: ${fmtW(result.totalContinuous)} continuous, ${fmtW(result.totalPeak)} peak at ${systemVoltage}V → buy a ${fmtW(result.recommendedSize)} inverter. DC cable: ${result.cableSize}, fuse: ${result.fuseA}A.`
    : "";

  const displayLoads = showAllLoads ? PRESET_LOADS : PRESET_LOADS.slice(0, 8);

  return (
    <PageShell
      seoTitle="Inverter Sizing Calculator | DIY Off-Grid Advisor"
      seoDescription="Calculate the correct inverter size for your off-grid system."
      seoKeywords="inverter sizing calculator, off-grid inverter size, AC load calculator, inverter wattage, pure sine inverter"
      canonical="/inverter-sizer"
    >
      <div>
        {/* Header */}
        <div className="relative border-b py-10 px-6 overflow-hidden" style={{ background: "linear-gradient(to bottom, #f0ece4, #f8f6f1)", borderColor: "#e0dbd0" }}>
          <div className="max-w-4xl mx-auto relative z-10">
            <div className="flex items-center gap-3 mb-3">
              <Link to="/" className="text-xs cursor-pointer" style={{ color: "#a0a89e" }}>Home</Link>
              <i className="ri-arrow-right-s-line text-xs" style={{ color: "#a0a89e" }} />
              <span className="text-xs" style={{ color: "#7a8a7c" }}>Tools</span>
              <i className="ri-arrow-right-s-line text-xs" style={{ color: "#a0a89e" }} />
              <span className="text-[#f97316] text-xs font-semibold">Inverter Sizer</span>
            </div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "rgba(249,115,22,0.12)", border: "1px solid rgba(249,115,22,0.25)" }}>
                <i className="ri-plug-2-line text-[#f97316] text-lg" />
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold" style={{ color: "var(--color-ink)" }}>Inverter Sizing Calculator</h1>
            </div>
            <p className="text-sm max-w-xl leading-relaxed" style={{ color: "#5a6b5c" }}>
              Select your AC loads to get the correct inverter size, DC cable size, fuse rating, and recommended models — with smart sizing that accounts for what actually runs at the same time.
            </p>
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <span className="text-[10px] px-2.5 py-1 rounded-full font-bold border" style={{ background: "rgba(16,185,129,0.1)", borderColor: "rgba(16,185,129,0.25)", color: "#059669" }}>Free Tool</span>
              <span className="text-[10px] px-2.5 py-1 rounded-full font-semibold border" style={{ background: "#f0ece4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>Smart Sizing</span>
              <span className="text-[10px] px-2.5 py-1 rounded-full font-semibold border" style={{ background: "#f0ece4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>Cable & Fuse Included</span>
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 md:px-6 py-8">
          <WattPageIntroBanner pagePath="/inverter-sizer" />

          {/* Compact rig shell for tool context */}
          <div className="mb-5">
            <UnifiedRigShell mode="compact" showActions />
          </div>

          <SystemContextBanner
            prefillFields={["voltage"]}
            onUseSystem={handleUseSystem}
            onStartFresh={() => setSystemApplied(false)}
            applied={systemApplied}
            applyLabel="Use my system voltage"
            accentColor="var(--color-warning)"
          />

          <ToolHistoryPanel
            history={toolHistory}
            onClear={clearHistory}
            onRestore={(entry: ToolHistoryEntry) => {
              const inp = entry.inputs as Record<string, unknown>;
              if (inp.systemVoltage) setSystemVoltage(inp.systemVoltage as 12 | 24);
            }}
            renderSummary={(entry: ToolHistoryEntry) => {
              const out = entry.outputs as Record<string, unknown>;
              return (
                <div className="mt-2 flex flex-col gap-1">
                  {out.recommendedSize !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "#7a8a7c" }}>Inverter</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{fmtW(Number(out.recommendedSize))}</span></div>}
                  {out.dcCurrentA !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "#7a8a7c" }}>DC Current</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{out.dcCurrentA}A</span></div>}
                </div>
              );
            }}
          />

          {/* Voltage selector */}
          <div className="border rounded-2xl p-5 mb-6" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
            <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>System Voltage</p>
            <div className="flex items-center gap-1 rounded-xl p-1 w-fit border" style={{ background: "#f0ece4", borderColor: "#e0dbd0" }}>
              {([12, 24] as const).map((v) => (
                <button key={v} onClick={() => setSystemVoltage(v)}
                  className={`px-5 py-2 rounded-lg text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${systemVoltage === v ? "bg-[#f97316] text-white" : ""}`}
                  style={systemVoltage !== v ? { color: "#7a8a7c" } : {}}>
                  {v}V
                </button>
              ))}
            </div>
            <p className="text-[10px] mt-2" style={{ color: "#a0a89e" }}>
              {systemVoltage === 12 ? "12V: max ~3kW practical. Higher loads need 24V." : "24V: max ~6kW practical. Halves DC current vs 12V."}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left — load selector */}
            <div className="space-y-4">
              <div className="border rounded-2xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: "#a0a89e" }}>Select Your AC Loads</p>
                <div className="space-y-2">
                  {displayLoads.map((load) => {
                    const isSelected = selectedLoads.has(load.id);
                    return (
                      <button key={load.id} onClick={() => toggleLoad(load.id)}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer text-left ${isSelected ? "border-[#f97316]/40 bg-[#f97316]/06" : ""}`}
                        style={!isSelected ? { borderColor: "#e0dbd0", background: "#faf8f4" } : {}}>
                        <div className={`w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 ${isSelected ? "bg-[#f97316]/15" : "bg-stone-100"}`}>
                          <i className={`${load.icon} text-sm ${isSelected ? "text-[#f97316]" : ""}`} style={!isSelected ? { color: "#a0a89e" } : {}} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`text-xs font-semibold ${isSelected ? "text-[#f97316]" : ""}`} style={!isSelected ? { color: "#1c2b1e" } : {}}>{load.label}</p>
                          <p className="text-[9px] mt-0.5" style={{ color: "#a0a89e" }}>
                            {load.watts}W cont.{load.peakWatts > load.watts ? ` / ${load.peakWatts}W peak` : ""}
                          </p>
                        </div>
                        <div className={`w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 ${isSelected ? "bg-[#f97316]" : "border border-stone-300"}`}>
                          {isSelected && <i className="ri-check-line text-white text-xs" />}
                        </div>
                      </button>
                    );
                  })}
                </div>
                {PRESET_LOADS.length > 8 && (
                  <button onClick={() => setShowAllLoads((v) => !v)}
                    className="w-full mt-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors"
                    style={{ borderColor: "#e0dbd0", color: "#7a8a7c", background: "#faf8f4" }}>
                    {showAllLoads ? "Show fewer loads" : `Show ${PRESET_LOADS.length - 8} more loads`}
                  </button>
                )}
              </div>

              {/* Custom load entry */}
              <div className="border rounded-2xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Add Custom Load</p>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  <div className="col-span-3">
                    <input type="text" placeholder="Load name (e.g. Blender)" value={newLoadLabel} onChange={(e) => setNewLoadLabel(e.target.value)} autoComplete="off"
                      className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                  </div>
                  <div>
                    <label className="block text-[10px] mb-1" style={{ color: "#7a8a7c" }}>Watts (cont.)</label>
                    <input type="number" inputMode="decimal" placeholder="e.g. 800" value={newLoadWatts} onChange={(e) => setNewLoadWatts(e.target.value)}
                      className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-[10px] mb-1" style={{ color: "#7a8a7c" }}>
                      Peak (W)
                      <FieldTooltip text="Peak or startup watts — motor loads draw 2–3× running watts on startup. Leave blank to use the same as continuous." />
                    </label>
                    <input type="number" inputMode="decimal" placeholder="Optional" value={newLoadPeak} onChange={(e) => setNewLoadPeak(e.target.value)}
                      className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                  </div>
                  <div className="flex items-end">
                    <button onClick={addCustomLoad}
                      className="w-full py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-warning)" }}>
                      Add
                    </button>
                  </div>
                </div>
                {customLoads.length > 0 && (
                  <div className="space-y-1.5">
                    {customLoads.map((l) => (
                      <div key={l.id} className="flex items-center gap-2 rounded-lg px-3 py-2 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                        <p className="text-xs flex-1" style={{ color: "var(--color-ink)" }}>{l.label}</p>
                        <p className="text-[10px]" style={{ color: "#7a8a7c" }}>{l.watts}W</p>
                        <button onClick={() => removeCustomLoad(l.id)} className="w-5 h-5 flex items-center justify-center cursor-pointer" style={{ color: "#a0a89e" }}>
                          <i className="ri-close-line text-xs" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right — results */}
            <div className="space-y-4">
              {result ? (
                <>
                  {/* Main result */}
                  <div className={`rounded-2xl border p-5 ${result.isOverLimit ? "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" : result.warnings.length > 0 ? "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" : "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]"}`}>
                    <div className="flex items-center gap-3 mb-4">
                      <div className={`w-10 h-10 flex items-center justify-center rounded-xl ${result.isOverLimit ? "bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" : "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)]"}`}>
                        <i className={`text-xl ${result.isOverLimit ? "ri-error-warning-line text-[var(--color-danger)]" : "ri-checkbox-circle-line text-[var(--color-success)]"}`} />
                      </div>
                      <div>
                        <p className={`text-lg font-extrabold ${result.isOverLimit ? "text-[var(--color-danger)]" : "text-[var(--color-success)]"}`}>
                          Buy a <span className="text-2xl">{fmtW(result.recommendedSize)}</span> inverter
                        </p>
                        <p className="text-xs mt-0.5" style={{ color: "#5a6b5c" }}>
                          {result.activeLoads.length} load{result.activeLoads.length !== 1 ? "s" : ""} · {fmtW(result.totalContinuous)} continuous
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {[
                        { label: "Continuous", value: fmtW(result.totalContinuous), highlight: false },
                        { label: "Peak / Surge", value: fmtW(result.totalPeak), highlight: false },
                        { label: "Inverter Size", value: fmtW(result.recommendedSize), highlight: true },
                        { label: "DC Current", value: `${result.dcCurrentA}A`, highlight: false },
                        { label: "Min DC Cable", value: result.cableSize, highlight: false },
                        { label: "Fuse at Battery", value: `${result.fuseA}A`, highlight: false },
                      ].map(({ label, value, highlight }) => (
                        <div key={label} className={`rounded-xl px-3 py-2.5 border ${highlight ? "border-[#f97316]/30" : "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]"}`}
                          style={highlight ? { background: "rgba(249,115,22,0.08)" } : { background: "#f0fdf4" }}>
                          <p className="text-[9px] uppercase tracking-widest" style={{ color: "#a0a89e" }}>{label}</p>
                          <p className={`text-sm font-bold mt-0.5 ${highlight ? "text-[#f97316]" : "text-[var(--color-success)]"}`}>{value}</p>
                        </div>
                      ))}
                    </div>

                    {/* Load breakdown */}
                    <div className="border-t pt-3 mb-3" style={{ borderColor: "#d1fae5" }}>
                      <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "#a0a89e" }}>Selected loads</p>
                      <div className="space-y-1">
                        {result.activeLoads.map((l, i) => (
                          <div key={i} className="flex items-center justify-between">
                            <span className="text-[10px]" style={{ color: "#5a6b5c" }}>{l.label}</span>
                            <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>
                              {fmtW(l.watts)}{l.peak > l.watts ? ` / ${fmtW(l.peak)} peak` : ""}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <p className="text-[10px]" style={{ color: "#7a8a7c" }}>
                        {systemVoltage}V system · {result.dcCurrentA}A DC draw
                      </p>
                      <SaveResultToSystemV2
                        toolLabel="Inverter Sizer"
                        resultSummary={resultSummary}
                        resultData={result ? { recommendedSize: result.recommendedSize, totalContinuous: result.totalContinuous, totalPeak: result.totalPeak, dcCurrentA: result.dcCurrentA, cableSize: result.cableSize, fuseA: result.fuseA } : undefined}
                        writeBack={result ? {
                          component: "inverter",
                          payload: {
                            brand: result.recommendedModels[0]?.brand ?? "",
                            model: result.recommendedModels[0]?.model ?? "",
                            watts: result.recommendedSize,
                            type: result.recommendedModels[0]?.type ?? "pure-sine",
                            dcCurrentA: result.dcCurrentA,
                            cableSize: result.cableSize,
                            fuseA: result.fuseA,
                          },
                          description: `${fmtW(result.recommendedSize)} inverter (${result.recommendedModels[0]?.brand ?? ""})`,
                        } : undefined}
                      />
                    </div>
                  </div>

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
                      <i className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#a0a89e" }} />
                      <p className="text-xs leading-relaxed italic" style={{ color: "#5a6b5c" }}>{t}</p>
                    </div>
                  ))}

                  {/* Recommended models */}
                  {result.recommendedModels.length > 0 && (
                    <div className="border rounded-2xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                      <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Recommended Inverters</p>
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
                                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-stone-100 text-stone-500 border border-stone-200">
                                    {m.type === "inverter-charger" ? "Inv-Charger" : "Pure Sine"}
                                  </span>
                                </div>
                                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{m.brand} {m.model}</p>
                                <p className="text-[10px] mt-0.5" style={{ color: "#7a8a7c" }}>{m.notes}</p>
                              </div>
                              <div className="text-right flex-shrink-0">
                                <p className="text-xs font-bold text-[var(--color-success)]">{m.price}</p>
                                <p className="text-[9px] mt-0.5" style={{ color: "#a0a89e" }}>{fmtW(m.watts)} · {m.voltage}V</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* CTA */}
                  <div className="flex flex-col sm:flex-row gap-3">
                    <Link to="/cable-checker" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-bold whitespace-nowrap cursor-pointer" style={{ background: "var(--color-warning)" }}>
                      <i className="ri-git-branch-line" /> Size DC Cable
                    </Link>
                    <Link to="/rigs" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border text-sm font-semibold whitespace-nowrap cursor-pointer" style={{ borderColor: "#e0dbd0", color: "#5a6b5c" }}>
                      <i className="ri-stack-line" /> Component Wizard
                    </Link>
                  </div>
                </>
              ) : (
                <div className="text-center py-16 border rounded-2xl" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                  <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4 border" style={{ background: "#f0ece4", borderColor: "#e0dbd0" }}>
                    <i className="ri-plug-2-line text-2xl" style={{ color: "#a0a89e" }} />
                  </div>
                  <p className="text-sm" style={{ color: "#7a8a7c" }}>Select your AC loads to see the inverter sizing result</p>
                  <p className="text-[10px] mt-1" style={{ color: "#a0a89e" }}>Tick the appliances you want to run from your inverter</p>
                </div>
              )}
            </div>
          </div>

          {/* Education footer */}
          <div className="mt-8 border rounded-2xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
            <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Inverter sizing rules</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { icon: "ri-flashlight-line", text: "Size for the largest group of loads you'll run simultaneously — not everything at once. Most loads don't run at the same time." },
                { icon: "ri-alert-line", text: "Motor loads (AC units, fridges, pumps) draw 2–3× running watts on startup. Always check the inverter's surge/peak rating covers this." },
                { icon: "ri-plug-2-line", text: "Inverter-chargers add shore power and generator charging — worth the extra cost for most builds. Pure sine is required for sensitive electronics." },
                { icon: "ri-arrow-up-circle-line", text: "24V systems halve the DC current for the same power output — thinner cables, smaller fuses, more efficient inverter operation." },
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

        <div className="max-w-4xl mx-auto px-4 md:px-6 pb-8 flex flex-col gap-4">
          <CalculatorStatusBanner
            featureId="inverter-sizer-calculator"
            featureLabel="Inverter Sizing Calculator"
            calculatorInput={{ systemVoltage, loadCount: selectedLoads.size + customLoads.length }}
            calculatorOutput={result ? { recommendedSize: result.recommendedSize, totalContinuous: result.totalContinuous, totalPeak: result.totalPeak } : undefined}
            resultSummary={resultSummary}
            writeBack={result ? {
              component: "inverter",
              payload: {
                brand: result.recommendedModels[0]?.brand ?? "",
                model: result.recommendedModels[0]?.model ?? "",
                watts: result.recommendedSize,
                type: result.recommendedModels[0]?.type ?? "pure-sine",
              },
              description: `${fmtW(result.recommendedSize)} inverter`,
            } : undefined}
          />
          <RelatedToolsStrip currentTool="inverter-sizer" relatedKeys={["cable-checker", "battery-bank", "component-wizard", "loads"]} />
        </div>
      </div>
    </PageShell>
  );
}
