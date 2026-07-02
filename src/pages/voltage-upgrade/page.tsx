import { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";
import { usePageHelp } from "@/contexts/PageHelpContext";
import ReportPageIssue from "@/components/feature/ReportPageIssue";
import FieldTooltip from "@/components/base/FieldTooltip";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";

const VOLTAGE_HELP: PageHelpContent = {
  title: "Voltage Upgrade Calculator",
  subtitle: "Everything that changes when you go from 12V to 24V",
  icon: "ri-arrow-up-circle-line",
  color: "#f97316",
  overview: "See exactly what changes when you upgrade from 12V to 24V — batteries, cables, fuses, inverter, MPPT, DC-DC charger, and DC loads. Enter your current setup and get a complete component-by-component breakdown.",
  steps: [
    { num: "01", icon: "ri-flashlight-line", title: "Set your voltages", desc: "Choose your current voltage (12V) and the target voltage (24V). The tool calculates the impact across every part of your system." },
    { num: "02", icon: "ri-plug-2-line", title: "Enter inverter size", desc: "Enter your current or planned inverter wattage. This drives the cable and fuse sizing — doubling voltage halves the current, so cables can be significantly smaller." },
    { num: "03", icon: "ri-battery-2-charge-line", title: "Enter battery details", desc: "Set your battery chemistry, Ah per battery, and quantity. The tool calculates how to rewire them in series for the new voltage while maintaining the same Wh capacity." },
    { num: "04", icon: "ri-ruler-line", title: "Set cable run length", desc: "Enter the one-way distance from battery to inverter. Used to calculate the voltage drop improvement at the new voltage." },
    { num: "05", icon: "ri-expand-up-down-line", title: "Expand each section", desc: "Click each section (Battery, Inverter, Cables, MPPT, DC-DC, Loads, Safety) to see exactly what needs to change and what you can keep." },
  ],
  tips: [
    { icon: "ri-error-warning-line", type: "warning", text: "All 12V DC loads (fridge, lights, USB) will be destroyed if connected directly to a 24V system. Use a DC-DC step-down converter or replace with 24V-rated equivalents." },
    { icon: "ri-information-line", type: "info", text: "Doubling voltage halves the current — smaller cables, less heat, better efficiency, and a higher practical inverter ceiling (up to 6kW at 24V vs 3kW at 12V)." },
    { icon: "ri-error-warning-line", type: "warning", text: "Your DC-DC charger (alternator) must be replaced with a 12V-to-24V model. A 12V-to-12V unit won't work in a 24V system." },
    { icon: "ri-information-line", type: "info", text: "Your MPPT charger may support multiple output voltages (12/24V auto-detect) — check the spec sheet before assuming you need a new one." },
  ],
  relatedLinks: [
    { label: "Lithium Upgrade Calculator", to: "/lithium-upgrade", icon: "ri-battery-2-charge-line" },
    { label: "Cable & Fuse Checker", to: "/cable-checker", icon: "ri-git-branch-line" },
    { label: "Site Guide", to: "/site-guide", icon: "ri-map-2-line" },
  ],
};

function fmtW(w: number) {
  return w >= 1000 ? `${(w / 1000).toFixed(1)}kW` : `${Math.round(w)}W`;
}

// ── Battery configs ───────────────────────────────────────────────────────────
interface BatteryConfig {
  voltage: number;
  ah: number;
  chemistry: "agm" | "lifepo4";
  qty: number;
}

// ── Inverter data ─────────────────────────────────────────────────────────────
const PRACTICAL_MAX: Record<number, number> = { 12: 3000, 24: 6000 };

// ── Cable sizing ──────────────────────────────────────────────────────────────
interface CableRec {
  awg: string;
  mm2: string;
  maxAmps: number;
}

const CABLE_TABLE: Array<{ maxAmps: number; awg: string; mm2: string }> = [
  { maxAmps: 60,  awg: "4 AWG",     mm2: "25mm²"  },
  { maxAmps: 100, awg: "2 AWG",     mm2: "35mm²"  },
  { maxAmps: 130, awg: "1/0 AWG",   mm2: "50mm²"  },
  { maxAmps: 170, awg: "2/0 AWG",   mm2: "70mm²"  },
  { maxAmps: 220, awg: "3/0 AWG",   mm2: "95mm²"  },
  { maxAmps: 280, awg: "4/0 AWG",   mm2: "120mm²" },
  { maxAmps: 350, awg: "350 kcmil", mm2: "185mm²" },
];

function getCableForAmps(amps: number): CableRec {
  const found = CABLE_TABLE.find((c) => amps <= c.maxAmps);
  return found ?? CABLE_TABLE[CABLE_TABLE.length - 1];
}

// ── Fuse sizing ───────────────────────────────────────────────────────────────
const FUSE_SIZES = [40, 50, 60, 80, 100, 125, 150, 175, 200, 250, 300, 400];
function getFuseForAmps(amps: number): number {
  const target = amps * 1.25;
  return FUSE_SIZES.find((f) => f >= target) ?? FUSE_SIZES[FUSE_SIZES.length - 1];
}

// ── MPPT sizing ───────────────────────────────────────────────────────────────
function getMpptNote(fromV: number, toV: number): string {
  if (fromV === toV) return "Your MPPT charger voltage setting needs to be updated to match the new system voltage.";
  return `Your existing MPPT charger may not support ${toV}V battery charging. Check the spec sheet — most modern MPPT chargers support multiple output voltages (12/24V auto-detect). If yours is fixed at ${fromV}V, you will need a new MPPT charger rated for ${toV}V output.`;
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function VoltageUpgradePage() {
  const { registerHelp, clearHelp } = usePageHelp();
  const [fromVoltage, setFromVoltage] = useState<12 | 24>(12);
  const [toVoltage, setToVoltage] = useState<24>(24);
  const [inverterWatts, setInverterWatts] = useState<string>("2000");
  const [batteryAh, setBatteryAh] = useState<string>("200");
  const [batteryQty, setBatteryQty] = useState<string>("2");
  const [batteryChemistry, setBatteryChemistry] = useState<"agm" | "lifepo4">("agm");
  const [cableRunMeters, setCableRunMeters] = useState<string>("2");
  const [expandedSection, setExpandedSection] = useState<string | null>("battery");

  useEffect(() => {
    registerHelp(VOLTAGE_HELP, "#f97316");
    return () => clearHelp();
  }, [registerHelp, clearHelp]);

  const toggleSection = (key: string) => setExpandedSection((v) => (v === key ? null : key));

  const watts = parseFloat(inverterWatts) || 0;
  const ah = parseFloat(batteryAh) || 0;
  const qty = parseInt(batteryQty) || 1;
  const cableM = parseFloat(cableRunMeters) || 2;

  const result = useMemo(() => {
    if (!watts || !ah) return null;

    // Current system
    const currentAmps = Math.round(watts / fromVoltage / 0.85);
    const currentCable = getCableForAmps(currentAmps);
    const currentFuse = getFuseForAmps(currentAmps);
    const currentWh = ah * qty * fromVoltage;

    // New system
    const newAmps = Math.round(watts / toVoltage / 0.85);
    const newCable = getCableForAmps(newAmps);
    const newFuse = getFuseForAmps(newAmps);

    // Battery reconfiguration
    // To maintain same Wh at new voltage: need currentWh / toVoltage Ah
    const requiredAh = Math.round(currentWh / toVoltage);
    // Series config: 2x 12V = 24V, 4x 12V = 48V
    const seriesMultiplier = toVoltage / fromVoltage;
    const newBatteryQty = qty * seriesMultiplier;
    const newBatteryAh = ah; // same Ah per battery, just wired in series

    // Voltage drop improvement
    const currentVDrop = (currentAmps * (0.0078 / 1000) * cableM * 2) / fromVoltage * 100;
    const newVDrop = (newAmps * (0.0078 / 1000) * cableM * 2) / toVoltage * 100;

    // Efficiency gain (rough estimate — lower current = less resistive loss)
    const currentLoss = currentAmps * currentAmps * 0.001 * cableM;
    const newLoss = newAmps * newAmps * 0.001 * cableM;
    const efficiencyGain = Math.round(((currentLoss - newLoss) / currentLoss) * 100);

    return {
      currentAmps,
      currentCable,
      currentFuse,
      currentWh,
      newAmps,
      newCable,
      newFuse,
      requiredAh,
      seriesMultiplier,
      newBatteryQty,
      newBatteryAh,
      currentVDrop: Math.round(currentVDrop * 10) / 10,
      newVDrop: Math.round(newVDrop * 10) / 10,
      efficiencyGain: Math.max(0, efficiencyGain),
      ampReduction: Math.round((1 - newAmps / currentAmps) * 100),
    };
  }, [watts, ah, qty, fromVoltage, toVoltage, cableM, batteryChemistry]);

  const sections = [
    { key: "battery", icon: "ri-battery-2-charge-line", label: "Battery Bank Reconfiguration", color: "text-[var(--color-success)]" },
    { key: "inverter", icon: "ri-plug-2-line", label: "Inverter", color: "text-[#f97316]" },
    { key: "cable", icon: "ri-git-branch-line", label: "DC Cables & Fuses", color: "text-[var(--color-warning)]" },
    { key: "mppt", icon: "ri-sun-line", label: "MPPT Charger / Solar", color: "text-yellow-400" },
    { key: "dcdc", icon: "ri-battery-charge-line", label: "DC-DC Charger (Alternator)", color: "text-[var(--color-info)]" },
    { key: "loads", icon: "ri-flashlight-line", label: "DC Loads & Accessories", color: "text-[var(--color-accent)]" },
    { key: "safety", icon: "ri-shield-check-line", label: "Safety & Isolation", color: "text-[var(--color-danger)]" },
  ];

  return (
    <PageShell
      seoTitle="12V to 24V Voltage Upgrade Calculator — What Changes & What to Replace"
      seoDescription="Upgrading from 12V to 24V? See exactly what changes — batteries, cables, fuses, inverter, MPPT, DC-DC charger, and DC loads. Complete component-by-component breakdown."
      seoKeywords="12V to 24V upgrade, voltage upgrade calculator, 24V system upgrade, off-grid voltage upgrade, 12V 24V conversion"
    >
      <div>
        {/* Header */}
        <div className="relative border-b py-10 px-6 overflow-hidden" style={{ background: "linear-gradient(to bottom, #f0ece4, #f8f6f1)", borderColor: "#e0dbd0" }}>
          <div className="absolute inset-0 opacity-5" style={{ backgroundImage: "radial-gradient(circle at 25% 50%, #f97316 0%, transparent 55%), radial-gradient(circle at 75% 50%, #22c55e 0%, transparent 55%)" }} />
          <div className="max-w-5xl mx-auto relative z-10">
            <div className="flex items-center gap-3 mb-3">
              <Link to="/" className="text-xs transition-colors cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Home</Link>
              <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Tools</span>
              <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-[#f97316] text-xs font-semibold">Voltage Upgrade Calculator</span>
            </div>
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <h1 className="text-3xl md:text-4xl font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>Voltage Upgrade Calculator</h1>
                </div>
                <p className="text-sm max-w-xl leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  Thinking about upgrading from 12V to 24V? Enter your current setup and see exactly what changes — batteries, cables, fuses, inverter, MPPT, DC-DC charger, and DC loads.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <span className="text-[10px] border px-3 py-1.5 rounded-full font-bold whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)", color: "var(--color-success)" }}>Free Tool</span>
                <span className="text-[10px] border px-3 py-1.5 rounded-full font-semibold whitespace-nowrap" style={{ background: "#f0ece4", borderColor: "#e0dbd0", color: "#7a8a7c" }}>No signup needed</span>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 md:px-6 py-8">
          {/* Rig context bar */}
          <div className="mb-5">
            <UnifiedRigShell mode="compact" showActions />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

            {/* ── Left: Inputs ── */}
            <div className="lg:col-span-2 space-y-4">

              {/* Voltage selector */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>System Voltage</p>
                <div className="space-y-3">
                  <div>
                    <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-muted)" }}>Current voltage</p>
                    <div className="flex items-center gap-1 rounded-xl p-1 border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                      {([12, 24] as const).map((v) => (
                        <button
                          key={v}
                          onClick={() => {
                            setFromVoltage(v);
                            setToVoltage(v === 12 ? 24 : 48);
                          }}
                          className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                            fromVoltage === v ? "bg-white text-[#1c2b1e]" : ""
                          }`}
                          style={fromVoltage !== v ? { color: "#7a8a7c" } : { boxShadow: "0 1px 3px color-mix(in srgb, #0000.1)" }}
                        >
                          {v}V
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-center">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-px" style={{ background: "#e0dbd0" }} />
                      <div className="w-6 h-6 flex items-center justify-center rounded-full" style={{ background: "rgba(249,115,22,0.1)" }}>
                        <i className="ri-arrow-down-line text-[#f97316] text-xs" />
                      </div>
                      <div className="w-8 h-px" style={{ background: "#e0dbd0" }} />
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] mb-2" style={{ color: "var(--color-ink-muted)" }}>Upgrade to</p>
                    <div className="flex items-center gap-1 rounded-xl p-1 border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                      <button
                        onClick={() => setToVoltage(24)}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                          toVoltage === 24 ? "bg-[#f97316] text-white" : ""
                        }`}
                        style={toVoltage !== 24 ? { color: "#7a8a7c" } : {}}
                      >
                        24V
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Inverter */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>Inverter Size</p>
                <div>
                  <label className="block text-[10px] mb-1.5 flex items-center gap-1" style={{ color: "var(--color-ink-muted)" }}>
                    Inverter continuous watts
                    <FieldTooltip text="The continuous power rating of your inverter in watts. This is the sustained output — not the peak/surge rating. E.g. a 2000W inverter can run 2000W continuously. Doubling voltage halves the DC current draw for the same watt output." />
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={inverterWatts}
                      onChange={(e) => setInverterWatts(e.target.value)}
                      placeholder="e.g. 2000"
                      className="flex-1 rounded-xl px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
                    />
                    <span className="text-xs font-bold flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>W</span>
                  </div>
                  <p className="text-[9px] mt-1.5" style={{ color: "var(--color-ink-faint)" }}>Enter your current or planned inverter size</p>
                </div>
                {watts > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="rounded-lg px-2.5 py-2 text-center border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                      <p className="text-[8px] uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>At {fromVoltage}V</p>
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>{Math.round(watts / fromVoltage / 0.85)}A</p>
                    </div>
                    <div className="rounded-lg px-2.5 py-2 text-center border" style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.2)" }}>
                      <p className="text-[8px] uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>At {toVoltage}V</p>
                      <p className="text-sm font-bold text-[#f97316]">{Math.round(watts / toVoltage / 0.85)}A</p>
                    </div>
                  </div>
                )}
              </div>

              {/* Battery */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>Current Battery Bank</p>
                <div className="space-y-3">
                  <div>
                    <p className="text-[10px] mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Chemistry</p>
                    <div className="flex items-center gap-1 rounded-xl p-1 border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                      {(["agm", "lifepo4"] as const).map((c) => (
                        <button
                          key={c}
                          onClick={() => setBatteryChemistry(c)}
                          className={`flex-1 py-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                            batteryChemistry === c ? "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0 text-white" : ""
                          }`}
                          style={batteryChemistry !== c ? { color: "#7a8a7c" } : {}}
                        >
                          {c === "agm" ? "AGM / Lead-Acid" : "LiFePO4"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] mb-1.5 flex items-center gap-1" style={{ color: "var(--color-ink-muted)" }}>
                        Ah per battery
                        <FieldTooltip text="Amp-hours capacity of each individual battery. E.g. a 200Ah battery. The total bank capacity is Ah × quantity × voltage." />
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          value={batteryAh}
                          onChange={(e) => setBatteryAh(e.target.value)}
                          placeholder="200"
                          className="w-full rounded-xl px-3 py-2 text-sm focus:outline-none border"
                          style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
                        />
                        <span className="text-[10px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Ah</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Number of batteries</label>
                      <input
                        type="number"
                        value={batteryQty}
                        onChange={(e) => setBatteryQty(e.target.value)}
                        placeholder="2"
                        min="1"
                        className="w-full rounded-xl px-3 py-2 text-sm focus:outline-none border"
                        style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
                      />
                    </div>
                  </div>
                  {ah > 0 && qty > 0 && (
                    <div className="rounded-lg px-3 py-2 text-center border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                      <p className="text-[9px] uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>Total bank capacity</p>
                      <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{Math.round(ah * qty * fromVoltage)}Wh</p>
                      <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{qty} &times; {ah}Ah @ {fromVoltage}V</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Cable run */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Battery-to-Inverter Cable Run</p>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={cableRunMeters}
                    onChange={(e) => setCableRunMeters(e.target.value)}
                    placeholder="2"
                    className="flex-1 rounded-xl px-3 py-2 text-sm focus:outline-none border"
                    style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
                  />
                  <span className="text-xs font-bold flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>m (one way)</span>
                </div>
                <p className="text-[9px] mt-1.5 flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
                  One-way distance from battery to inverter
                  <FieldTooltip text="Measure the one-way cable run from your battery bank to the inverter. The tool calculates voltage drop using the total round-trip length (2× this value). Shorter runs = less voltage drop." />
                </p>
              </div>
            </div>

            {/* ── Right: Results ── */}
            <div className="lg:col-span-3 space-y-4">

              {!result ? (
                <div className="border rounded-2xl p-12 text-center" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                  <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4 border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                    <i className="ri-arrow-up-circle-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
                  </div>
                  <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Enter your inverter size and battery details to see the full upgrade breakdown</p>
                </div>
              ) : (
                <>
                  {/* Summary banner */}
                  <div className="border rounded-2xl p-5" style={{ background: "linear-gradient(135deg, rgba(249,115,22,0.06), rgba(34,197,94,0.06))", borderColor: "#e0dbd0" }}>
                    <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Upgrade Summary: {fromVoltage}V → {toVoltage}V</p>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="text-center">
                        <p className="text-2xl font-extrabold text-[#f97316]">{result.ampReduction}%</p>
                        <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-muted)" }}>less current draw</p>
                        <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{result.currentAmps}A → {result.newAmps}A</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-extrabold" style={{ color: "var(--color-success)" }}>{result.currentVDrop}% → {result.newVDrop}%</p>
                        <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-muted)" }}>voltage drop</p>
                        <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>at {cableM}m cable run</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-extrabold" style={{ color: "var(--color-ink)" }}>{result.currentWh}Wh</p>
                        <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-muted)" }}>bank capacity</p>
                        <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>maintained after upgrade</p>
                      </div>
                    </div>
                  </div>

                  {/* Expandable sections */}
                  {sections.map((sec) => (
                    <div key={sec.key} className="border rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                      <button
                        onClick={() => toggleSection(sec.key)}
                        className="w-full flex items-center gap-3 px-5 py-4 cursor-pointer transition-colors text-left hover:bg-[#faf8f4]"
                      >
                        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                          <i className={`${sec.icon} ${sec.color} text-sm`} />
                        </div>
                        <p className="text-sm font-semibold flex-1" style={{ color: "var(--color-ink)" }}>{sec.label}</p>
                        <i className={`text-sm ${expandedSection === sec.key ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} style={{ color: "var(--color-ink-faint)" }} />
                      </button>

                      {expandedSection === sec.key && (
                        <div className="px-5 pb-5 border-t pt-4" style={{ borderColor: "var(--color-surface-border)" }}>
                          {sec.key === "battery" && (
                            <div className="space-y-4">
                              <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl p-4 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                  <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Current ({fromVoltage}V)</p>
                                  <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>{batteryQty} &times; {batteryAh}Ah @ {fromVoltage}V</p>
                                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{result.currentWh}Wh total</p>
                                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                                    {batteryChemistry === "agm" ? "Wired in parallel" : "Wired in parallel"}
                                  </p>
                                </div>
                                <div className="rounded-xl p-4 border" style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.2)" }}>
                                  <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>After upgrade ({toVoltage}V)</p>
                                  <p className="text-sm font-bold text-[#f97316]">{result.newBatteryQty} &times; {result.newBatteryAh}Ah @ {fromVoltage}V</p>
                                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{result.currentWh}Wh total (same)</p>
                                  <p className="text-[10px] mt-1 text-[#f97316]">
                                    Wired in series ({result.seriesMultiplier} batteries per string)
                                  </p>
                                </div>
                              </div>

                              <div className="rounded-xl p-4 border" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-warning)" }}>How to wire {result.newBatteryQty} batteries for {toVoltage}V</p>
                                {result.seriesMultiplier === 2 && (
                                  <div className="space-y-2">
                                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                                      Connect batteries in <strong style={{ color: "var(--color-ink)" }}>series</strong>: positive terminal of battery 1 to negative terminal of battery 2. The remaining positive and negative terminals connect to your system.
                                    </p>
                                    {parseInt(batteryQty) > 2 && (
                                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                                        For {result.newBatteryQty} batteries: create {parseInt(batteryQty) / 2} series pairs, then connect those pairs in <strong style={{ color: "var(--color-ink)" }}>parallel</strong> to maintain the same Ah capacity.
                                      </p>
                                    )}
                                  </div>
                                )}
                                {result.seriesMultiplier === 4 && (
                                  <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                                    Connect 4 batteries in series (+ to − to − to + chain). For multiple strings, connect strings in parallel. Each string must have identical batteries.
                                  </p>
                                )}
                                <div className="mt-3 flex items-start gap-2 rounded-lg px-3 py-2.5 border" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                                  <i className="ri-error-warning-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                                  <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-danger)" }}>
                                    <strong>Critical:</strong> All batteries in a series string must be identical — same brand, model, age, and state of charge. Mismatched batteries in series will cause premature failure and potential safety hazards.
                                  </p>
                                </div>
                              </div>

                              {batteryChemistry === "agm" && (
                                <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                  <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>AGM / Lead-Acid series wiring notes</p>
                                  <div className="space-y-1.5">
                                    {[
                                      "Use identical batteries — same brand, model, capacity, and ideally same age",
                                      "Equalise charge all batteries before wiring in series",
                                      "AGM batteries in series can develop imbalance over time — periodic equalisation charging is recommended",
                                      "Consider upgrading to LiFePO4 at the same time — lithium handles series wiring much better with built-in BMS balancing",
                                    ].map((note, i) => (
                                      <div key={i} className="flex items-start gap-2">
                                        <i className="ri-arrow-right-s-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                                        <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{note}</p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {batteryChemistry === "lifepo4" && (
                                <div className="border rounded-xl p-4" style={{ background: "#f0fdf4", borderColor: "#e0dbd0" }}>
                                  <p className="text-[10px] font-bold text-[var(--color-success)] mb-2">LiFePO4 series wiring notes</p>
                                  <div className="space-y-1.5">
                                    {[
                                      "Each battery must have its own BMS — do not wire batteries without BMS in series",
                                      "Use a battery balancer between series-connected lithium batteries to prevent cell drift",
                                      "Some lithium batteries have built-in series capability — check your manufacturer's documentation",
                                      "Ensure your charger (MPPT, DC-DC, inverter-charger) supports the new voltage and lithium charge profile",
                                    ].map((note, i) => (
                                      <div key={i} className="flex items-start gap-2">
                                        <i className="ri-checkbox-circle-line text-[var(--color-success)] text-xs mt-0.5 flex-shrink-0" />
                                        <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{note}</p>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {sec.key === "inverter" && (
                            <div className="space-y-3">
                              <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl p-4 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                  <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Current ({fromVoltage}V)</p>
                                  <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>{fmtW(watts)} inverter</p>
                                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{result.currentAmps}A DC draw</p>
                                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>at 85% efficiency</p>
                                </div>
                                <div className="rounded-xl p-4 border" style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.2)" }}>
                                  <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>After upgrade ({toVoltage}V)</p>
                                  <p className="text-sm font-bold text-[#f97316]">{fmtW(watts)} inverter</p>
                                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{result.newAmps}A DC draw</p>
                                  <p className="text-[10px] mt-1 text-[#f97316]">{result.ampReduction}% less current</p>
                                </div>
                              </div>
                              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>What you need to do</p>
                                <div className="space-y-2">
                                  {[
                                    `Your inverter must be rated for ${toVoltage}V DC input — check the spec sheet. Most inverters are voltage-specific (12V or 24V input).`,
                                    `If your current inverter is ${fromVoltage}V only, you will need a new ${toVoltage}V inverter. The good news: the same watt rating at ${toVoltage}V draws half the current, so you can use lighter cables.`,
                                    `Inverter-chargers (e.g. Victron MultiPlus, Victron Quattro) are available in all voltages — if upgrading, consider an inverter-charger for shore power / generator charging capability.`,
                                    `The practical inverter ceiling at ${toVoltage}V is ${fmtW(PRACTICAL_MAX[toVoltage])} — significantly higher than ${fromVoltage}V (${fmtW(PRACTICAL_MAX[fromVoltage])}).`,
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-arrow-right-s-line text-[#f97316] text-xs mt-0.5 flex-shrink-0" />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {sec.key === "cable" && (
                            <div className="space-y-3">
                              <div className="grid grid-cols-2 gap-3">
                                <div className="rounded-xl p-4 border" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                  <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Current ({fromVoltage}V)</p>
                                  <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>{result.currentCable.awg}</p>
                                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{result.currentCable.mm2}</p>
                                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>for {result.currentAmps}A</p>
                                  <p className="text-[10px] mt-1 text-[var(--color-warning)]">Fuse: {result.currentFuse}A</p>
                                </div>
                                <div className="rounded-xl p-4 border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" style={{ background: "#f0fdf4" }}>
                                  <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>After upgrade ({toVoltage}V)</p>
                                  <p className="text-sm font-bold text-[var(--color-success)]">{result.newCable.awg}</p>
                                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{result.newCable.mm2}</p>
                                  <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>for {result.newAmps}A</p>
                                  <p className="text-[10px] mt-1 text-[var(--color-success)]">Fuse: {result.newFuse}A</p>
                                </div>
                              </div>
                              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>Cable & fuse changes</p>
                                <div className="space-y-2">
                                  {[
                                    `Main battery-to-inverter cables: upgrade from ${result.currentCable.awg} to ${result.newCable.awg} — or keep the heavier cable if already installed (oversizing is always safe).`,
                                    `Main fuse at battery: change from ${result.currentFuse}A to ${result.newFuse}A. Use a Class T fuse for LiFePO4 systems.`,
                                    `All other DC branch circuits (MPPT, DC-DC charger, loads) should be re-evaluated for the new voltage — amps halve, so existing cables may be oversized (which is fine).`,
                                    `Busbars and distribution blocks: check voltage rating — most are rated for 32V DC minimum, but verify before reuse.`,
                                    `Lugs and terminals: the physical lug size depends on cable cross-section, not voltage — if you are using the same cable size, existing lugs may be reusable.`,
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-arrow-right-s-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {sec.key === "mppt" && (
                            <div className="space-y-3">
                              <div className="rounded-xl p-4 border" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-warning)" }}>MPPT Charger Compatibility</p>
                                <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-warning)" }}>{getMpptNote(fromVoltage, toVoltage)}</p>
                              </div>
                              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>Solar panel array changes</p>
                                <div className="space-y-2">
                                  {[
                                    `At ${toVoltage}V, your MPPT charger needs a higher panel Voc to charge effectively. Most modern MPPT chargers accept 100–150V Voc input regardless of battery voltage.`,
                                    `You may be able to rewire your existing panels — e.g. if you had 4 panels in parallel at 12V, you could wire 2 in series + 2 in parallel for 24V, doubling the array voltage.`,
                                    `Check your MPPT charger's maximum input voltage (Voc) and maximum charge current — these limits don't change with battery voltage.`,
                                    `The charge current from the MPPT to the battery halves at ${toVoltage}V for the same solar input power — so your existing MPPT charge current rating goes further.`,
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-sun-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {sec.key === "dcdc" && (
                            <div className="space-y-3">
                              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>DC-DC Charger (Alternator charging)</p>
                                <div className="space-y-2">
                                  {[
                                    `Your existing DC-DC charger (e.g. Victron Orion, Redarc BCDC) is almost certainly voltage-specific. A ${fromVoltage}V-to-${fromVoltage}V DC-DC charger will NOT work in a ${toVoltage}V system.`,
                                    `You will need a new DC-DC charger rated for ${fromVoltage}V input (vehicle alternator) to ${toVoltage}V output (house battery). These are available from Victron, Redarc, Sterling, and others.`,
                                    `The charge current from the DC-DC charger halves at ${toVoltage}V for the same input power — so a 30A ${fromVoltage}V charger is equivalent to a 15A ${toVoltage}V charger in terms of watts delivered.`,
                                    `If you have a VSR (Voltage Sensitive Relay) instead of a DC-DC charger, a VSR will NOT work across different voltages — you must use a proper DC-DC charger.`,
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-battery-charge-line text-[var(--color-info)] text-xs mt-0.5 flex-shrink-0" />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {sec.key === "loads" && (
                            <div className="space-y-3">
                              <div className="rounded-xl p-4 border" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-danger)" }}>Critical: 12V DC loads in a 24V system</p>
                                <p className="text-[10px] leading-relaxed mb-2" style={{ color: "var(--color-ink-muted)" }}>
                                  All your existing {fromVoltage}V DC loads (fridge, fans, lights, USB chargers, etc.) will be destroyed if connected directly to a {toVoltage}V system. You have two options:
                                </p>
                                <div className="space-y-2">
                                  {[
                                    `Option 1 (recommended): Install a ${toVoltage}V-to-12V DC-DC converter (step-down) to power all your 12V loads from the new ${toVoltage}V bank. Size it for your total 12V load current.`,
                                    `Option 2: Replace all 12V loads with ${toVoltage}V-rated equivalents. This is expensive and often impractical for van/RV builds.`,
                                    `12V LED lighting can often be replaced with 24V LED strips — check the voltage rating on your lights.`,
                                    `USB chargers, phone chargers, and 12V sockets all need to be replaced with ${toVoltage}V-input versions or powered via a DC-DC step-down.`,
                                    `Your 12V fridge will need either a DC-DC step-down or replacement with a ${toVoltage}V-compatible model.`,
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-arrow-right-s-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {sec.key === "safety" && (
                            <div className="space-y-3">
                              <div className="rounded-xl p-4 border" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-danger)" }}>Safety checklist before energising</p>
                                <div className="space-y-2">
                                  {[
                                    "Disconnect all loads before rewiring the battery bank",
                                    "Verify battery polarity before connecting — reverse polarity at higher voltage causes immediate and severe damage",
                                    "Install the main fuse (Class T for lithium) within 300mm of the positive battery terminal before connecting anything else",
                                    "Use a battery isolator switch rated for the new voltage and current",
                                    "Test voltage at the busbar before connecting any loads — confirm it reads the correct voltage",
                                    "Check all connections are tight — loose connections at high current cause arcing and fire",
                                    "If using LiFePO4 in series, ensure each battery has a functioning BMS before energising",
                                    "Have a fire extinguisher rated for electrical fires (CO2 or dry powder) nearby during initial commissioning",
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <div className="w-4 h-4 flex items-center justify-center rounded flex-shrink-0 mt-0.5" style={{ borderColor: "#fee2e2" }}>
                                        <span className="text-[8px] font-bold" style={{ color: "var(--color-danger)" }}>{i + 1}</span>
                                      </div>
                                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-ink-muted)" }}>Isolation & switching</p>
                                <div className="space-y-2">
                                  {[
                                    `Install a main battery isolator switch rated for ${toVoltage}V DC and your maximum current (${result.newAmps}A+). Blue Sea Systems, Victron, and Hella all make suitable switches.`,
                                    `If you have multiple battery strings in parallel, each string should have its own fuse before the parallel connection point.`,
                                    `Label all cables clearly with voltage and polarity — especially important in a mixed-voltage system (e.g. ${toVoltage}V house bank + 12V vehicle system).`,
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-shield-check-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-success)" }} />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                  {/* Full checklist */}
                  <div className="border rounded-2xl p-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                    <p className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>Complete Upgrade Checklist</p>
                    <div className="space-y-2">
                      {[
                        { item: `New ${toVoltage}V inverter (or verify existing inverter supports ${toVoltage}V input)` },
                        { item: `Battery bank rewired in series for ${toVoltage}V (${result.newBatteryQty} batteries)` },
                        { item: `Main fuse upgraded to ${result.newFuse}A Class T (lithium) or ANL (AGM)` },
                        { item: `Main battery cables: ${result.newCable.awg} / ${result.newCable.mm2}` },
                        { item: `MPPT charger verified or replaced for ${toVoltage}V battery output` },
                        { item: `DC-DC charger replaced with ${fromVoltage}V-to-${toVoltage}V model` },
                        { item: `12V DC loads connected via ${toVoltage}V-to-12V step-down converter` },
                        { item: `Battery isolator switch rated for ${toVoltage}V DC` },
                        { item: "All connections labelled with voltage and polarity" },
                        { item: "System tested at no-load before connecting appliances" },
                      ].map((row, i) => (
                        <div key={i} className="flex items-start gap-3 py-1.5 border-b last:border-0" style={{ borderColor: "var(--color-surface-border)" }}>
                          <div className="w-4 h-4 flex items-center justify-center rounded border flex-shrink-0 mt-0.5" style={{ borderColor: "#d0c9bc" }}>
                            <i className="ri-check-line text-[9px]" style={{ color: "var(--color-ink-faint)" }} />
                          </div>
                          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{row.item}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Also check out */}
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            <Link to="/lithium-upgrade" className="flex items-center gap-4 border rounded-2xl p-5 transition-all cursor-pointer group" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)" }}>
                <i className="ri-battery-2-charge-line text-lg" style={{ color: "var(--color-success)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Lithium Upgrade Calculator</p>
                <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>Upgrading from AGM to LiFePO4? See what changes.</p>
              </div>
              <i className="ri-arrow-right-line ml-auto flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
            </Link>
            <Link to="/cable-checker" className="flex items-center gap-4 border rounded-2xl p-5 transition-all cursor-pointer group" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)" }}>
                <i className="ri-git-branch-line text-lg" style={{ color: "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Cable &amp; Fuse Checker</p>
                <p className="text-[11px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>Get exact cable size and fuse rating for any DC run.</p>
              </div>
              <i className="ri-arrow-right-line ml-auto flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
            </Link>
          </div>
        </div>
        <div className="max-w-5xl mx-auto px-4 md:px-6 pb-8">
          <ReportPageIssue pageLabel="Voltage Upgrade Calculator" defaultType="bug" variant="banner" />
        </div>
      </div>
    </PageShell>
  );
}
