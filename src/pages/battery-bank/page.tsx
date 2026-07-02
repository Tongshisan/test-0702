import { useState, useMemo, useEffect } from "react";
import { recordToolVisit } from "@/hooks/useRecentTools";
import { Link } from "react-router-dom";
import { useCalculatorUrlShare } from "@/hooks/useCalculatorUrlShare";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import PageHelpDrawer, { HelpButton, PageHelpContent } from "@/components/feature/PageHelpDrawer";
import ReportPageIssue from "@/components/feature/ReportPageIssue";
import CalculatorStatusBanner from "@/components/feature/CalculatorStatusBanner";
import RelatedToolsStrip from "@/components/feature/RelatedToolsStrip";
import { usePageHelp, useRegisterPageHelp } from "@/contexts/PageHelpContext";
import FieldTooltip from "@/components/base/FieldTooltip";
import ToolPrefillBanner from "@/components/feature/ToolPrefillBanner";
import ToolHistoryPanel from "@/components/feature/ToolHistoryPanel";
import { useToolHistory, type ToolHistoryEntry } from "@/hooks/useToolHistory";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import RigHealthValidator from "@/components/feature/RigHealthValidator";
import pageHelpContent from "@/lib/pageHelpContent";

const BATTERY_BANK_HELP: PageHelpContent = {
  title: "Battery Bank Config",
  subtitle: "Series/parallel wiring, capacity, and usable energy",
  icon: "ri-battery-2-charge-line",
  color: "var(--color-warning)",
  overview: "Enter your batteries and target system voltage to get the exact series/parallel wiring configuration, total capacity, usable energy, and a visual wiring diagram.",
  steps: [
    { num: "01", icon: "ri-flask-line", title: "Choose battery chemistry", desc: "Select LiFePO4, AGM, Gel, or Flooded. This sets the usable depth of discharge (DoD) — 80% for lithium, 50% for lead-acid." },
    { num: "02", icon: "ri-edit-line", title: "Enter battery specs", desc: "Set the individual battery voltage (e.g. 12V), capacity in Ah, and how many batteries you have." },
    { num: "03", icon: "ri-flashlight-line", title: "Set target system voltage", desc: "Choose 12V or 24V. The tool calculates how many batteries go in series to reach that voltage." },
    { num: "04", icon: "ri-bar-chart-line", title: "Read the bank summary", desc: "See total Ah, total Wh, usable Wh, and the series/parallel split (e.g. 2S × 2P)." },
    { num: "05", icon: "ri-git-branch-line", title: "Check the wiring diagram", desc: "The diagram shows exactly how to connect your batteries — series strings first, then parallel." },
  ],
  tips: [
    { icon: "ri-information-line", type: "info", text: "Series wiring raises voltage (+ to − chain). Parallel wiring raises Ah (+ to +, − to −)." },
    { icon: "ri-error-warning-line", type: "warning", text: "Always use identical batteries in a bank — same brand, model, age, and state of charge." },
    { icon: "ri-error-warning-line", type: "warning", text: "Each parallel string needs its own fuse at the battery end to prevent backfeed faults." },
    { icon: "ri-check-line", type: "success", text: "LiFePO4 at 80% DoD gives far more usable energy than AGM at 50% DoD for the same rated Ah." },
  ],
  relatedLinks: [
    { label: "Lithium Upgrade Calculator", to: "/lithium-upgrade", icon: "ri-arrow-up-circle-line" },
    { label: "Cable & Fuse Checker", to: "/cable-checker", icon: "ri-git-branch-line" },
    { label: "Site Guide", to: "/site-guide", icon: "ri-map-2-line" },
  ],
};

type Chemistry = "lifepo4" | "agm" | "gel" | "flooded";
type WiringGoal = "series" | "parallel" | "series-parallel";

interface BatterySpec {
  voltage: number;
  ah: number;
  qty: number;
  chemistry: Chemistry;
}

interface BankResult {
  bankVoltage: number;
  bankAh: number;
  bankWh: number;
  usableWh: number;
  seriesCount: number;
  parallelCount: number;
  wiringMode: WiringGoal;
  valid: boolean;
  warnings: string[];
  notes: string[];
}

const CHEMISTRY_DOD: Record<Chemistry, number> = {
  lifepo4: 0.8,
  agm: 0.5,
  gel: 0.5,
  flooded: 0.5,
};

const CHEMISTRY_LABELS: Record<Chemistry, string> = {
  lifepo4: "LiFePO4 (Lithium)",
  agm: "AGM Lead-Acid",
  gel: "Gel Lead-Acid",
  flooded: "Flooded Lead-Acid",
};

const CHEMISTRY_COLORS: Record<Chemistry, string> = {
  lifepo4: "text-[var(--color-success)]",
  agm: "text-[var(--color-warning)]",
  gel: "text-[var(--color-warning)]",
  flooded: "text-[var(--color-warning)]",
};

function calcBank(spec: BatterySpec, targetVoltage: number): BankResult {
  const { voltage, ah, qty, chemistry } = spec;
  const dod = CHEMISTRY_DOD[chemistry];
  const warnings: string[] = [];
  const notes: string[] = [];

  const seriesNeeded = targetVoltage / voltage;
  const isSeriesValid = Number.isInteger(seriesNeeded) && seriesNeeded >= 1;

  if (!isSeriesValid) {
    return {
      bankVoltage: 0, bankAh: 0, bankWh: 0, usableWh: 0,
      seriesCount: 0, parallelCount: 0, wiringMode: "series",
      valid: false,
      warnings: [`Battery voltage (${voltage}V) doesn't divide evenly into target system voltage (${targetVoltage}V). Use ${targetVoltage / voltage} batteries in series — must be a whole number.`],
      notes: [],
    };
  }

  const s = seriesNeeded;
  const p = Math.floor(qty / s);
  const remainder = qty % s;

  if (remainder !== 0) {
    warnings.push(`${qty} batteries can't be split evenly into groups of ${s} for series. You'd need ${Math.ceil(qty / s) * s} batteries total, or use ${Math.floor(qty / s) * s}.`);
  }

  const usableQty = p * s;
  const bankVoltage = voltage * s;
  const bankAh = ah * p;
  const bankWh = bankVoltage * bankAh;
  const usableWh = bankWh * dod;

  let wiringMode: WiringGoal = "series";
  if (s === 1 && p > 1) wiringMode = "parallel";
  else if (s > 1 && p > 1) wiringMode = "series-parallel";
  else wiringMode = "series";

  if (p > 4) warnings.push("More than 4 parallel strings — consider a busbar system and ensure all cables are equal length for balanced charging.");
  if (chemistry === "flooded" && s > 1) notes.push("Flooded batteries in series: ensure all cells are accessible for watering and equalisation.");
  if (chemistry === "lifepo4" && p > 1) notes.push("Parallel LiFePO4 banks: batteries should be at the same state of charge before connecting in parallel. Use a BMS that supports parallel operation.");
  if (chemistry !== "lifepo4") notes.push(`Lead-acid batteries: only use ${Math.round(dod * 100)}% of rated capacity (${Math.round(usableWh)}Wh usable). Deeper discharge significantly reduces lifespan.`);
  if (s > 1 && p > 1) notes.push("Series-parallel wiring: wire all series strings first, then connect strings in parallel. All strings must be identical (same battery, same age, same charge level).");
  if (usableQty < qty) notes.push(`Only ${usableQty} of your ${qty} batteries are used in this configuration. The remaining ${qty - usableQty} cannot be added without changing the series count.`);

  return {
    bankVoltage, bankAh, bankWh, usableWh,
    seriesCount: s, parallelCount: p,
    wiringMode, valid: true, warnings, notes,
  };
}

function fmtWh(wh: number) {
  return wh >= 1000 ? `${(wh / 1000).toFixed(2)}kWh` : `${Math.round(wh)}Wh`;
}

function WiringDiagram({ s, p, chemistry }: { s: number; p: number; chemistry: Chemistry }) {
  const color = chemistry === "lifepo4" ? "#10b981" : "#f59e0b";
  const batW = 48, batH = 28, gapX = 16, gapY = 20;
  const totalW = s * (batW + gapX) - gapX + 60;
  const totalH = p * (batH + gapY) - gapY + 60;

  return (
    <div className="bg-black/30 rounded-xl p-4 overflow-x-auto">
      <p className="text-[9px] text-white/30 uppercase tracking-widest mb-3">Wiring Diagram — {s}S × {p}P</p>
      <svg width={Math.min(totalW, 500)} height={Math.min(totalH, 300)} viewBox={`0 0 ${totalW} ${totalH}`} className="mx-auto">
        {Array.from({ length: p }).map((_, pi) =>
          Array.from({ length: s }).map((_, si) => {
            const x = 30 + si * (batW + gapX);
            const y = 30 + pi * (batH + gapY);
            const isLast = si === s - 1;
            const isLastRow = pi === p - 1;
            return (
              <g key={`${pi}-${si}`}>
                <rect x={x} y={y} width={batW} height={batH} rx={4}
                  fill="none" stroke={color} strokeWidth={1.5} opacity={0.7} />
                <text x={x + 6} y={y + 17} fontSize={8} fill={color} opacity={0.6}>+</text>
                <text x={x + batW - 10} y={y + 17} fontSize={8} fill={color} opacity={0.6}>−</text>
                {!isLast && (
                  <line x1={x + batW} y1={y + batH / 2} x2={x + batW + gapX} y2={y + batH / 2}
                    stroke={color} strokeWidth={1.5} opacity={0.5} />
                )}
                {!isLastRow && si === 0 && (
                  <line x1={x} y1={y + batH} x2={x} y2={y + batH + gapY}
                    stroke={color} strokeWidth={1.5} opacity={0.4} strokeDasharray="3,2" />
                )}
              </g>
            );
          })
        )}
        <text x={8} y={30 + batH / 2 + 4} fontSize={9} fill={color} fontWeight="bold">+</text>
        <text x={totalW - 18} y={30 + batH / 2 + 4} fontSize={9} fill={color} fontWeight="bold">−</text>
      </svg>
      <p className="text-[9px] text-white/20 text-center mt-2">
        {s > 1 && p > 1 ? `Wire ${s} batteries in series per string, then ${p} strings in parallel` :
         s > 1 ? `Wire all ${s} batteries in series (+ to − chain)` :
         `Wire all ${p} batteries in parallel (+ to +, − to −)`}
      </p>
    </div>
  );
}

export default function BatteryBankPage() {
  const [batVoltage, setBatVoltage] = useState(12);
  const [batAh, setBatAh] = useState<string>("100");
  const [batQty, setBatQty] = useState<string>("4");
  const [chemistry, setChemistry] = useState<Chemistry>("lifepo4");
  const [targetVoltage, setTargetVoltage] = useState(12);
  const [appliedFields, setAppliedFields] = useState<string[]>([]);
  const { registerHelp, clearHelp } = usePageHelp();
  const { history: toolHistory, save: saveHistory, clear: clearHistory } = useToolHistory("battery-bank");
  const { readFromUrl, shareUrl } = useCalculatorUrlShare<{
    batVoltage: number; batAh: string; batQty: string; chemistry: Chemistry; targetVoltage: number;
  }>(["batVoltage", "batAh", "batQty", "chemistry", "targetVoltage"]);

  useRegisterPageHelp(pageHelpContent.batteryBank, "var(--color-success)");

  const batAhNum = parseFloat(batAh) || 0;
  const batQtyNum = parseInt(batQty) || 1;

  useEffect(() => {
    const saved = readFromUrl();
    if (saved) {
      if (saved.batVoltage !== undefined) setBatVoltage(saved.batVoltage);
      if (saved.batAh !== undefined) setBatAh(saved.batAh);
      if (saved.batQty !== undefined) setBatQty(saved.batQty);
      if (saved.chemistry !== undefined) setChemistry(saved.chemistry);
      if (saved.targetVoltage !== undefined) setTargetVoltage(saved.targetVoltage);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const result = useMemo(
    () => calcBank({ voltage: batVoltage, ah: batAhNum, qty: batQtyNum, chemistry }, targetVoltage),
    [batVoltage, batAhNum, batQtyNum, chemistry, targetVoltage]
  );

  const dod = CHEMISTRY_DOD[chemistry];

  useEffect(() => {
    if (result.valid && batAhNum > 0 && batQtyNum > 0) {
      saveHistory(
        `${result.bankVoltage}V / ${result.bankAh}Ah — ${result.seriesCount}S×${result.parallelCount}P`,
        { batVoltage, batAh: batAhNum, batQty: batQtyNum, chemistry, targetVoltage },
        { bankVoltage: result.bankVoltage, bankAh: result.bankAh, bankWh: result.bankWh, usableWh: result.usableWh, seriesCount: result.seriesCount, parallelCount: result.parallelCount }
      );
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.bankVoltage, result.bankAh, result.seriesCount, result.parallelCount]);

  useEffect(() => {
    recordToolVisit("/battery-bank");
    registerHelp(BATTERY_BANK_HELP, "var(--color-warning)");
    return () => clearHelp();
  }, [registerHelp, clearHelp]);

  return (
    <PageShell
      seoTitle="Battery Bank Configuration Calculator — Series & Parallel Wiring"
      seoDescription="Calculate your battery bank series/parallel wiring configuration, total Ah capacity, and usable energy. Supports LiFePO4, AGM, Gel, and Flooded lead-acid batteries."
      seoKeywords="battery bank calculator, series parallel battery wiring, LiFePO4 battery bank, AGM battery configuration, off-grid battery sizing"
    >
      <div>
        <div className="max-w-5xl mx-auto px-4 md:px-6 py-8">
          <WattPageIntroBanner pagePath="/battery-bank" />

          <div className="mb-5">
            <UnifiedRigShell mode="compact" showActions />
            <RigHealthValidator context="battery" className="mt-3" />
          </div>

        <div className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <Link to="/" className="text-xs transition-colors cursor-pointer" style={{ color: "#a0a89e" }}>Home</Link>
            <i className="ri-arrow-right-s-line text-xs" style={{ color: "#a0a89e" }} />
            <span className="text-xs" style={{ color: "#7a8a7c" }}>Tools</span>
            <i className="ri-arrow-right-s-line text-xs" style={{ color: "#a0a89e" }} />
            <span className="text-[#f97316] text-xs font-semibold">Battery Bank Config</span>
          </div>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl font-black" style={{ color: "var(--color-ink)" }}>Battery Bank Config</h1>
          </div>
          <p className="text-sm" style={{ color: "#7a8a7c" }}>Enter your batteries and target system voltage \u2014 get the exact wiring configuration, total capacity, and usable energy.</p>
        </div>

        <ToolHistoryPanel
          history={toolHistory}
          onClear={clearHistory}
          onRestore={(entry: ToolHistoryEntry) => {
            const inp = entry.inputs as { batVoltage?: number; batAh?: number; batQty?: number; chemistry?: Chemistry; targetVoltage?: number };
            if (inp.batVoltage !== undefined) setBatVoltage(inp.batVoltage);
            if (inp.batAh !== undefined) setBatAh(String(inp.batAh));
            if (inp.batQty !== undefined) setBatQty(String(inp.batQty));
            if (inp.chemistry !== undefined) setChemistry(inp.chemistry);
            if (inp.targetVoltage !== undefined) setTargetVoltage(inp.targetVoltage);
          }}
          renderSummary={(entry: ToolHistoryEntry) => {
            const out = entry.outputs as { bankVoltage?: number; bankAh?: number; usableWh?: number };
            return (
              <div className="mt-2 flex flex-col gap-1">
                {out.bankVoltage !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "#7a8a7c" }}>Bank</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{out.bankVoltage}V / {out.bankAh}Ah</span></div>}
                {out.usableWh !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "#7a8a7c" }}>Usable</span><span className="text-[9px] font-bold" style={{ color: "var(--color-warning)" }}>{out.usableWh >= 1000 ? `${(out.usableWh / 1000).toFixed(2)}kWh` : `${Math.round(out.usableWh)}Wh`}</span></div>}
              </div>
            );
          }}
        />

        <ToolPrefillBanner
          onApplyVoltage={(v) => { setTargetVoltage(v); setAppliedFields((prev) => [...prev, "voltage"]); }}
          onApplyBattery={(ah, chem) => {
            setBatAh(String(ah));
            if (chem) setChemistry(chem as Chemistry);
            setAppliedFields((prev) => [...prev, "battery"]);
          }}
          appliedFields={appliedFields}
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-5">
            <div className="border rounded-xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(249,115,22,0.1)" }}>
                  <i className="ri-battery-2-charge-line text-[#f97316] text-sm" />
                </div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Battery Specifications</p>
              </div>

              <div className="mb-4">
                <label className="text-[10px] uppercase tracking-wide block mb-2" style={{ color: "#7a8a7c" }}>Chemistry</label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(CHEMISTRY_LABELS) as Chemistry[]).map((c) => (
                    <button key={c} onClick={() => setChemistry(c)}
                      className={`px-3 py-2 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap text-left ${
                        chemistry === c
                          ? `border-[#f97316]/30 bg-[#f97316]/10 ${CHEMISTRY_COLORS[c]}`
                          : ""
                      }`}
                      style={chemistry !== c ? { background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" } : {}}
                    >
                      {CHEMISTRY_LABELS[c]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                <div>
                  <label className="text-[10px] uppercase tracking-wide flex items-center gap-1 mb-1.5" style={{ color: "#7a8a7c" }}>
                    Battery Voltage
                    <FieldTooltip text="The nominal voltage of each individual battery cell or unit. Common values: 2V (cell), 6V, 12V, 24V. Multiple batteries in series multiply this voltage to reach your system voltage." />
                  </label>
                  <select value={batVoltage} onChange={(e) => setBatVoltage(+e.target.value)}
                    className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none cursor-pointer border"
                    style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}>
                    {[2, 4, 6, 8, 12, 24, 48].map((v) => <option key={v} value={v}>{v}V</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wide flex items-center gap-1 mb-1.5" style={{ color: "#7a8a7c" }}>
                    Capacity (Ah)
                    <FieldTooltip text="Amp-hours \u2014 how much charge the battery holds. A 100Ah battery can deliver 10A for 10 hours (at 100% DoD). This is the rated capacity per individual battery, not the whole bank." />
                  </label>
                  <input type="number" min={1} value={batAh} onChange={(e) => setBatAh(e.target.value)} placeholder="e.g. 100"
                    className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                    style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                </div>
                <div>
                  <label className="text-[10px] uppercase tracking-wide block mb-1.5" style={{ color: "#7a8a7c" }}>Quantity</label>
                  <input type="number" min={1} max={24} value={batQty} onChange={(e) => setBatQty(e.target.value)} placeholder="e.g. 4"
                    className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                    style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }} />
                </div>
              </div>

              <div>
                <label className="text-[10px] uppercase tracking-wide flex items-center gap-1 mb-2" style={{ color: "#7a8a7c" }}>
                  Target System Voltage
                  <FieldTooltip text="The voltage your whole battery bank runs at. 12V is common for small vans and boats. 24V halves the current for the same power, allowing thinner cables and more efficient inverters." />
                </label>
                <div className="flex gap-2">
                  {[12, 24].map((v) => (
                    <button key={v} onClick={() => setTargetVoltage(v)}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap ${
                        targetVoltage === v ? "bg-[#f97316]/15 border-[#f97316]/30 text-[#f97316]" : ""
                      }`}
                      style={targetVoltage !== v ? { background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" } : {}}
                    >{v}V</button>
                  ))}
                </div>
              </div>
            </div>

            <div className="border rounded-xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Per Battery</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { label: "Voltage", val: `${batVoltage}V` },
                  { label: "Capacity", val: `${batAhNum}Ah` },
                  { label: "Energy", val: fmtWh(batVoltage * batAhNum) },
                  { label: "Chemistry", val: CHEMISTRY_LABELS[chemistry].split(" ")[0] },
                  { label: "Usable DoD", val: `${Math.round(dod * 100)}%`, tooltip: "Depth of Discharge \u2014 how much of the rated capacity you can safely use. LiFePO4: 80%. Lead-acid (AGM/Gel/Flooded): 50%. Discharging deeper shortens battery life." },
                  { label: "Usable Wh", val: fmtWh(batVoltage * batAhNum * dod) },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg px-3 py-2.5 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                    <p className="text-[9px] uppercase tracking-wide mb-1 flex items-center gap-1" style={{ color: "#a0a89e" }}>
                      {s.label}
                      {"tooltip" in s && s.tooltip && <FieldTooltip text={s.tooltip} />}
                    </p>
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{s.val}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className={`rounded-xl border p-4 ${result.valid && !result.warnings.length ? "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]" : result.valid ? "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]" : "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]"}`}>
              <div className="flex items-start justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                    <i className={`text-sm ${result.valid && !result.warnings.length ? "ri-checkbox-circle-line text-[var(--color-success)]" : result.valid ? "ri-alert-line text-[var(--color-warning)]" : "ri-error-warning-line text-[var(--color-danger)]"}`} />
                  </div>
                  <p className={`text-sm font-bold ${result.valid && !result.warnings.length ? "text-[var(--color-success)]" : result.valid ? "text-[var(--color-warning)]" : "text-[var(--color-danger)]"}`}>
                    {result.valid
                      ? `${result.seriesCount}S \u00d7 ${result.parallelCount}P \u2014 ${result.bankVoltage}V / ${result.bankAh}Ah bank`
                      : "Invalid configuration"}
                  </p>
                </div>
                {result.valid && (
                  <button
                    onClick={() => shareUrl({ batVoltage, batAh, batQty, chemistry, targetVoltage })}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-semibold cursor-pointer transition-colors whitespace-nowrap flex-shrink-0"
                    style={{ background: "color-mix(in srgb, #000 6%, transparent)", color: "#5a6b5c" }}
                    title="Copy shareable link to this result"
                  >
                    <i className="ri-share-line text-[10px]" />Share
                  </button>
                )}
              </div>
              {result.valid && (
                <p className="text-[11px] ml-7" style={{ color: "#7a8a7c" }}>
                  {fmtWh(result.bankWh)} total \u00b7 {fmtWh(result.usableWh)} usable at {Math.round(dod * 100)}% DoD
                </p>
              )}
            </div>

            {result.valid && (
              <div className="border rounded-xl p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Bank Summary</p>
                <div className="grid grid-cols-2 gap-2 mb-3">
                  {[
                    { label: "Bank Voltage", val: `${result.bankVoltage}V`, accent: true },
                    { label: "Bank Capacity", val: `${result.bankAh}Ah`, accent: false },
                    { label: "Total Energy", val: fmtWh(result.bankWh), accent: false },
                    { label: "Usable Energy", val: fmtWh(result.usableWh), accent: true },
                    { label: "Series Count", val: `${result.seriesCount} per string`, accent: false, tooltip: "How many batteries are wired end-to-end (+ to \u2212) in each string. This multiplies voltage. E.g. 2 \u00d7 12V batteries in series = 24V." },
                    { label: "Parallel Strings", val: `${result.parallelCount} strings`, accent: false, tooltip: "How many series strings are wired side-by-side (+ to +, \u2212 to \u2212). This multiplies Ah capacity without changing voltage." },
                  ].map((s) => (
                    <div key={s.label} className={`rounded-lg px-3 py-2.5 border ${s.accent ? "border-[#f97316]/20" : ""}`} style={s.accent ? { background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.2)" } : { background: "#faf8f4", borderColor: "#e0dbd0" }}>
                      <p className="text-[9px] uppercase tracking-wide mb-1 flex items-center gap-1" style={{ color: "#a0a89e" }}>
                        {s.label}
                        {"tooltip" in s && s.tooltip && <FieldTooltip text={s.tooltip} />}
                      </p>
                      <p className={`text-sm font-bold ${s.accent ? "text-[#f97316]" : ""}`} style={!s.accent ? { color: "#1c2b1e" } : {}}>{s.val}</p>
                    </div>
                  ))}
                </div>

                <div className="border-t pt-3" style={{ borderColor: "#e0dbd0" }}>
                  <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "#a0a89e" }}>Runtime estimates (usable energy)</p>
                  <div className="space-y-1.5">
                    {[
                      { load: "50W fridge (overnight)", watts: 50 },
                      { load: "200W mixed loads", watts: 200 },
                      { load: "500W laptop + lights", watts: 500 },
                    ].map((e) => {
                      const hours = result.usableWh / e.watts;
                      return (
                        <div key={e.load} className="flex items-center justify-between">
                          <span className="text-[10px]" style={{ color: "#7a8a7c" }}>{e.load}</span>
                          <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>
                            {hours >= 24 ? `${(hours / 24).toFixed(1)} days` : `${hours.toFixed(1)} hrs`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {result.valid && result.seriesCount > 0 && (
              <WiringDiagram s={result.seriesCount} p={result.parallelCount} chemistry={chemistry} />
            )}

            {result.warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-2 rounded-xl px-4 py-3 border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" style={{ background: "#fff5f5" }}>
                <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <i className="ri-error-warning-line text-[var(--color-danger)] text-sm" />
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--color-danger)]">{w}</p>
              </div>
            ))}

            {result.notes.map((n, i) => (
              <div key={i} className="flex items-start gap-2 rounded-xl px-4 py-3 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <i className="ri-information-line text-sm" style={{ color: "#a0a89e" }} />
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: "#5a6b5c" }}>{n}</p>
              </div>
            ))}

            {result.valid && (
              <div className="mt-2 flex flex-col sm:flex-row gap-3">
                <Link to="/cable-checker" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer" style={{ background: "var(--color-warning)" }}>
                  <i className="ri-git-branch-line" /> Check Cable Sizing
                </Link>
                <Link to="/rigs" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer" style={{ borderColor: "#e0dbd0", color: "#5a6b5c" }}>
                  <i className="ri-stack-line" /> Component Wizard
                </Link>
                <Link to="/buyers-guide" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer" style={{ borderColor: "#e0dbd0", color: "#5a6b5c" }}>
                  <i className="ri-price-tag-3-line" /> Buyer&apos;s Guide
                </Link>
              </div>
            )}
          </div>
        </div>

        <div className="mt-8 border rounded-xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
          <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Wiring rules</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[
              { icon: "ri-git-branch-line", text: "Series wiring: connect + to \u2212 in a chain. Voltage multiplies, Ah stays the same. Used to reach higher system voltages." },
              { icon: "ri-git-merge-line", text: "Parallel wiring: connect + to + and \u2212 to \u2212. Ah multiplies, voltage stays the same. Used to increase capacity." },
              { icon: "ri-equalizer-line", text: "Always use identical batteries in a bank \u2014 same brand, model, age, and state of charge. Mismatched batteries cause imbalance and premature failure." },
              { icon: "ri-shield-check-line", text: "Each parallel string needs its own fuse at the battery end. A short in one string can backfeed through others without fusing." },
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
          featureId="battery-bank-calculator"
          featureLabel="Battery Bank Config"
          calculatorInput={{ batVoltage, batAh: batAhNum, batQty: batQtyNum, chemistry, targetVoltage }}
          calculatorOutput={result.valid ? { bankVoltage: result.bankVoltage, bankAh: result.bankAh, bankWh: result.bankWh, usableWh: result.usableWh, seriesCount: result.seriesCount, parallelCount: result.parallelCount } : undefined}
          resultSummary={result.valid ? `Battery bank: ${result.bankVoltage}V / ${result.bankAh}Ah (${result.bankWh}Wh total, ${result.usableWh}Wh usable). ${result.seriesCount}S${result.parallelCount}P configuration.` : undefined}
          writeBack={result.valid ? {
            component: "battery",
            payload: {
              voltage: result.bankVoltage,
              ah: result.bankAh,
              chemistry: chemistry === "lifepo4" ? "lifepo4" : "agm",
              qty: result.seriesCount * result.parallelCount,
              seriesCount: result.seriesCount,
              parallelCount: result.parallelCount,
              usableWh: result.usableWh,
            },
            description: `${result.bankVoltage}V / ${result.bankAh}Ah ${chemistry === "lifepo4" ? "LiFePO4" : "Lead-acid"} bank`,
          } : undefined}
        />
        <RelatedToolsStrip
          currentTool="battery-bank"
          relatedKeys={["loads", "solar-wiring", "cable-checker", "component-wizard"]}
        />
      </div>
    </PageShell>
  );
}