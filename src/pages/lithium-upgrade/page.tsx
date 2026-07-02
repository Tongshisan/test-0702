import { useState, useMemo, useEffect } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import { usePageHelp } from "@/contexts/PageHelpContext";
import ReportPageIssue from "@/components/feature/ReportPageIssue";
import FieldTooltip from "@/components/base/FieldTooltip";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";

const LITHIUM_HELP: import("@/components/feature/PageHelpDrawer").PageHelpContent = {
  title: "Lithium Upgrade Calculator",
  subtitle: "Weight savings, capacity gain, and full upgrade checklist",
  icon: "ri-battery-2-charge-line",
  color: "var(--color-warning)",
  overview: "Upgrading from AGM or lead-acid to LiFePO4? See weight savings, usable capacity gain, charger compatibility, cable notes, and a full upgrade checklist.",
  steps: [
    { num: "01", icon: "ri-flashlight-line", title: "Set system voltage", desc: "Choose 12V or 24V to match your system." },
    { num: "02", icon: "ri-battery-charge-line", title: "Enter current lead-acid battery", desc: "Select your battery type (Flooded, AGM, Gel), enter Ah per battery and quantity." },
    { num: "03", icon: "ri-arrow-up-circle-line", title: "Choose planned LiFePO4 size", desc: "Pick a standard size or enter a custom Ah value, plus how many batteries you plan to install." },
    { num: "04", icon: "ri-bar-chart-line", title: "Read the headline benefits", desc: "The top cards show weight change, usable capacity gain, and cycle life multiplier at a glance." },
    { num: "05", icon: "ri-expand-up-down-line", title: "Expand each section", desc: "Click Comparison, Sizing, Chargers, Cables, Shunt, Multiple Batteries, and VSR sections for detailed guidance." },
  ],
  tips: [
    { icon: "ri-error-warning-line", type: "warning", text: "VSRs are NOT compatible with LiFePO4. Replace with a DC-DC charger (Victron Orion, Redarc BCDC)." },
    { icon: "ri-information-line", type: "info", text: "1Ah of LiFePO4 ≈ 2Ah of AGM in usable capacity (95% vs 50% DoD)." },
    { icon: "ri-error-warning-line", type: "warning", text: "Use a Class T fuse for lithium — ANL and Mega fuses may not clear a fault fast enough." },
    { icon: "ri-check-line", type: "success", text: "Most modern MPPT chargers have a LiFePO4 mode — check the settings before buying a new one." },
  ],
  relatedLinks: [
    { label: "Voltage Upgrade Calculator", to: "/voltage-upgrade", icon: "ri-arrow-up-circle-line" },
    { label: "Cable & Fuse Checker", to: "/cable-checker", icon: "ri-git-branch-line" },
    { label: "Site Guide", to: "/site-guide", icon: "ri-map-2-line" },
  ],
};

// ── Types ─────────────────────────────────────────────────────────────────────
type LeadChemistry = "flooded" | "agm" | "gel";
type LithiumSize = "50ah" | "100ah" | "120ah" | "150ah" | "200ah" | "280ah" | "300ah" | "custom";

interface BatterySpec {
  label: string;
  weightKgPer100Ah: number;
  usablePercent: number;
  cycleLife: number;
  chargeEfficiency: number;
  selfDischargePerMonth: number;
  notes: string;
}

const LEAD_SPECS: Record<LeadChemistry, BatterySpec> = {
  flooded: {
    label: "Flooded Lead-Acid (FLA)",
    weightKgPer100Ah: 28,
    usablePercent: 50,
    cycleLife: 300,
    chargeEfficiency: 80,
    selfDischargePerMonth: 5,
    notes: "Requires regular water top-up. Must be vented. Cheapest upfront cost.",
  },
  agm: {
    label: "AGM (Absorbed Glass Mat)",
    weightKgPer100Ah: 26,
    usablePercent: 50,
    cycleLife: 500,
    chargeEfficiency: 85,
    selfDischargePerMonth: 3,
    notes: "Sealed, maintenance-free. Most common in van/RV builds. Sensitive to overcharging.",
  },
  gel: {
    label: "Gel Lead-Acid",
    weightKgPer100Ah: 27,
    usablePercent: 50,
    cycleLife: 600,
    chargeEfficiency: 85,
    selfDischargePerMonth: 2,
    notes: "Sealed, deep-cycle capable. Requires specific gel charge profile. Sensitive to high charge rates.",
  },
};

const LIFEPO4_SPEC: BatterySpec = {
  label: "LiFePO4 (Lithium Iron Phosphate)",
  weightKgPer100Ah: 12,
  usablePercent: 95,
  cycleLife: 3000,
  chargeEfficiency: 99,
  selfDischargePerMonth: 0.5,
  notes: "Built-in BMS. No maintenance. Flat discharge curve. Safe chemistry — no thermal runaway risk.",
};

const LITHIUM_SIZES: Record<LithiumSize, { label: string; ah: number | null }> = {
  "50ah":   { label: "50Ah",   ah: 50   },
  "100ah":  { label: "100Ah",  ah: 100  },
  "120ah":  { label: "120Ah",  ah: 120  },
  "150ah":  { label: "150Ah",  ah: 150  },
  "200ah":  { label: "200Ah",  ah: 200  },
  "280ah":  { label: "280Ah",  ah: 280  },
  "300ah":  { label: "300Ah",  ah: 300  },
  "custom": { label: "Custom", ah: null },
};

// ── Charger compatibility ─────────────────────────────────────────────────────
interface ChargerNote {
  type: string;
  icon: string;
  color: string;
  bg: string;
  border: string;
  status: "replace" | "check" | "ok";
  detail: string;
}

function getChargerNotes(voltage: number): ChargerNote[] {
  return [
    {
      type: "MPPT Solar Charger",
      icon: "ri-sun-line",
      color: "text-yellow-400",
      bg: "bg-yellow-500/8",
      border: "border-yellow-500/20",
      status: "check",
      detail: `Most modern MPPT chargers (Victron, Renogy, EPever) have a LiFePO4 charge profile setting. Check your charger's menu — look for "LiFePO4" or "Lithium" mode. The charge voltage for LiFePO4 at ${voltage}V is ${voltage === 12 ? "14.2–14.6V" : voltage === 24 ? "28.4–29.2V" : "56.8–58.4V"} absorption, ${voltage === 12 ? "13.6V" : voltage === 24 ? "27.2V" : "54.4V"} float. If your charger doesn't have a lithium profile, you can often set a custom voltage profile.`,
    },
    {
      type: "DC-DC Charger (Alternator)",
      icon: "ri-battery-charge-line",
      color: "text-[var(--color-info)]",
      bg: "bg-[var(--color-info)]/8",
      border: "border-[var(--color-info)]/20",
      status: "check",
      detail: `DC-DC chargers (Victron Orion, Redarc BCDC, Sterling B2B) typically have a LiFePO4 mode. Check your model's settings. Older DC-DC chargers without a lithium profile may overcharge LiFePO4 — the BMS will disconnect to protect the battery, but this causes premature BMS wear. Upgrade to a lithium-compatible DC-DC charger if yours doesn't support it.`,
    },
    {
      type: "Inverter-Charger (Shore Power / Generator)",
      icon: "ri-plug-2-line",
      color: "text-[#f97316]",
      bg: "bg-[#f97316]/8",
      border: "border-[#f97316]/20",
      status: "check",
      detail: `Inverter-chargers (Victron MultiPlus, Victron Phoenix, Renogy) usually have a LiFePO4 charge profile. Access the settings via the VE.Configure software (Victron) or the front panel. Set the absorption voltage to ${voltage === 12 ? "14.2V" : voltage === 24 ? "28.4V" : "56.8V"} and float to ${voltage === 12 ? "13.5V" : voltage === 24 ? "27.0V" : "54.0V"}. Disable equalisation — LiFePO4 does not require or tolerate equalisation charging.`,
    },
    {
      type: "VSR (Voltage Sensitive Relay)",
      icon: "ri-toggle-line",
      color: "text-[var(--color-danger)]",
      bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/8",
      border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",
      status: "replace",
      detail: `VSRs are NOT compatible with LiFePO4 batteries. A VSR connects the starter battery to the house battery when voltage rises above a threshold — but LiFePO4 batteries charge at a different voltage profile and the BMS can disconnect suddenly, which can damage the VSR and cause voltage spikes. Replace your VSR with a proper DC-DC charger (Victron Orion, Redarc BCDC, etc.) which is designed to handle LiFePO4 charging safely.`,
    },
    {
      type: "Standard Lead-Acid Battery Charger",
      icon: "ri-battery-2-charge-line",
      color: "text-[var(--color-danger)]",
      bg: "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/8",
      border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",
      status: "replace",
      detail: `Standard lead-acid chargers (including many "smart" chargers) use a charge profile that is NOT suitable for LiFePO4. They typically apply an equalisation stage that can damage lithium cells. Replace with a dedicated LiFePO4 charger or a multi-chemistry charger with a verified LiFePO4 mode.`,
    },
  ];
}

// ── Fuse type ─────────────────────────────────────────────────────────────────
function getFuseNote(voltage: number, ah: number): string {
  const shortCircuitAmps = ah * 10; // rough estimate
  if (shortCircuitAmps > 2000 || ah > 200) {
    return `With ${ah}Ah of LiFePO4, your battery can deliver extremely high short-circuit current (potentially ${Math.round(shortCircuitAmps)}A+). You MUST use a Class T fuse — Mega and ANL fuses do not have a high enough interrupt rating for lithium. Install the Class T fuse within 300mm of the positive battery terminal.`;
  }
  return `LiFePO4 batteries can deliver very high short-circuit current. Use a Class T fuse (preferred) or ANL fuse rated for your maximum current. Install within 300mm of the positive battery terminal. Do NOT use Mega fuses for lithium main cables — they may not clear a fault fast enough.`;
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function LithiumUpgradePage() {
  const { registerHelp, clearHelp } = usePageHelp();

  useEffect(() => {
    registerHelp(LITHIUM_HELP, "var(--color-warning)");
    return () => clearHelp();
  }, [registerHelp, clearHelp]);

  const [leadChemistry, setLeadChemistry] = useState<LeadChemistry>("agm");
  const [leadAh, setLeadAh] = useState<string>("200");
  const [leadQty, setLeadQty] = useState<string>("2");
  const [systemVoltage, setSystemVoltage] = useState<12 | 24>(12);
  const [lithiumSize, setLithiumSize] = useState<LithiumSize>("100ah");
  const [customLithiumAh, setCustomLithiumAh] = useState<string>("100");
  const [lithiumQty, setLithiumQty] = useState<string>("2");
  const [expandedSection, setExpandedSection] = useState<string | null>("comparison");

  const toggleSection = (key: string) => setExpandedSection((v) => (v === key ? null : key));

  const leadSpec = LEAD_SPECS[leadChemistry];
  const leadAhNum = parseFloat(leadAh) || 0;
  const leadQtyNum = parseInt(leadQty) || 1;
  const lithiumAhNum = lithiumSize === "custom"
    ? (parseFloat(customLithiumAh) || 0)
    : (LITHIUM_SIZES[lithiumSize].ah ?? 0);
  const lithiumQtyNum = parseInt(lithiumQty) || 1;

  const result = useMemo(() => {
    if (!leadAhNum || !lithiumAhNum) return null;

    const leadTotalAh = leadAhNum * leadQtyNum;
    const leadUsableAh = leadTotalAh * (leadSpec.usablePercent / 100);
    const leadUsableWh = leadUsableAh * systemVoltage;
    const leadWeightKg = (leadAhNum / 100) * leadSpec.weightKgPer100Ah * leadQtyNum;

    const lithiumTotalAh = lithiumAhNum * lithiumQtyNum;
    const lithiumUsableAh = lithiumTotalAh * (LIFEPO4_SPEC.usablePercent / 100);
    const lithiumUsableWh = lithiumUsableAh * systemVoltage;
    const lithiumWeightKg = (lithiumAhNum / 100) * LIFEPO4_SPEC.weightKgPer100Ah * lithiumQtyNum;

    const weightSavingKg = Math.round((leadWeightKg - lithiumWeightKg) * 10) / 10;
    const usableWhGain = Math.round(lithiumUsableWh - leadUsableWh);
    const cycleLifeMultiplier = Math.round(LIFEPO4_SPEC.cycleLife / leadSpec.cycleLife * 10) / 10;

    // Equivalent lithium Ah to match lead usable capacity
    const equivalentLithiumAh = Math.ceil(leadUsableAh / (LIFEPO4_SPEC.usablePercent / 100));

    return {
      leadTotalAh,
      leadUsableAh: Math.round(leadUsableAh),
      leadUsableWh: Math.round(leadUsableWh),
      leadWeightKg: Math.round(leadWeightKg * 10) / 10,
      lithiumTotalAh,
      lithiumUsableAh: Math.round(lithiumUsableAh),
      lithiumUsableWh: Math.round(lithiumUsableWh),
      lithiumWeightKg: Math.round(lithiumWeightKg * 10) / 10,
      weightSavingKg,
      usableWhGain,
      cycleLifeMultiplier,
      equivalentLithiumAh,
      chargerNotes: getChargerNotes(systemVoltage),
      fuseNote: getFuseNote(systemVoltage, lithiumTotalAh),
    };
  }, [leadAhNum, leadQtyNum, lithiumAhNum, lithiumQtyNum, systemVoltage, leadSpec]);

  const sections = [
    { key: "comparison", icon: "ri-scales-3-line", label: "Side-by-Side Comparison", color: "text-[var(--color-success)]" },
    { key: "sizing", icon: "ri-battery-2-charge-line", label: "How Much Lithium Do You Need?", color: "text-[#f97316]" },
    { key: "chargers", icon: "ri-plug-2-line", label: "Charger Compatibility", color: "text-[var(--color-warning)]" },
    { key: "cables", icon: "ri-git-branch-line", label: "Cables, Lugs & Fuses", color: "text-[var(--color-info)]" },
    { key: "shunt", icon: "ri-dashboard-line", label: "Battery Monitor / Shunt", color: "text-[var(--color-accent)]" },
    { key: "multi", icon: "ri-stack-line", label: "Multiple Batteries & Safety", color: "text-[var(--color-danger)]" },
    { key: "vsr", icon: "ri-toggle-line", label: "VSR Replacement", color: "text-yellow-400" },
  ];

  return (
    <PageShell
      seoTitle="Lithium Upgrade Calculator — AGM to LiFePO4 Upgrade Guide"
      seoDescription="Upgrading from AGM to LiFePO4? Calculate weight savings, usable capacity gain, charger compatibility, cable notes, and get a complete upgrade checklist for your off-grid system."
      seoKeywords="lithium upgrade calculator, AGM to LiFePO4 upgrade, LiFePO4 battery upgrade, lithium battery conversion, off-grid lithium upgrade"
    >
      <div className="max-w-5xl mx-auto">
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Tools" }, { label: "Lithium Upgrade" }]}
          title="Lithium Upgrade Calculator"
          subtitle="Upgrading from AGM or lead-acid to LiFePO4? Enter your current setup and see the weight savings, usable capacity gain, charger changes, cable notes, and everything else you need to know."
          badge={{ label: "Free Tool", color: "var(--color-success)", icon: "ri-battery-2-charge-line" }}
        />
        <div className="py-8">
          {/* Rig context bar */}
          <div className="max-w-5xl mx-auto px-4 md:px-6 mb-5">
            <UnifiedRigShell mode="compact" showActions />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">

            {/* ── Left: Inputs ── */}
            <div className="lg:col-span-2 space-y-4">

              {/* System voltage */}
              <div className="border rounded-2xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>System Voltage</p>
                <div className="flex items-center gap-1 rounded-xl p-1 border" style={{ background: "#f0ece4", borderColor: "#e0dbd0" }}>
                  {([12, 24] as const).map((v) => (
                    <button
                      key={v}
                      onClick={() => setSystemVoltage(v)}
                      className={`flex-1 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                        systemVoltage === v ? "bg-[#f97316] text-white" : ""
                      }`}
                      style={systemVoltage !== v ? { color: "#7a8a7c" } : {}}
                    >
                      {v}V
                    </button>
                  ))}
                </div>
              </div>

              {/* Current lead-acid battery */}
              <div className="border rounded-2xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: "#a0a89e" }}>Current Lead-Acid Battery</p>
                <div className="space-y-3">
                  <div>
                    <p className="text-[10px] mb-2" style={{ color: "#7a8a7c" }}>Battery type</p>
                    <div className="space-y-1.5">
                      {(Object.entries(LEAD_SPECS) as [LeadChemistry, BatterySpec][]).map(([key, spec]) => (
                        <button
                          key={key}
                          onClick={() => setLeadChemistry(key)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left`}
                          style={leadChemistry === key
                            ? { background: "#f0ece4", borderColor: "#d0c9bc" }
                            : { background: "#faf8f4", borderColor: "#e0dbd0" }
                          }
                        >
                          <div className={`w-2 h-2 rounded-full flex-shrink-0`} style={{ background: leadChemistry === key ? "var(--color-warning)" : "#d0c9bc" }} />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold" style={{ color: leadChemistry === key ? "#1c2b1e" : "#5a6b5c" }}>{spec.label}</p>
                            <p className="text-[9px] mt-0.5 truncate" style={{ color: "#a0a89e" }}>{spec.notes}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] mb-1.5 flex items-center gap-1" style={{ color: "#7a8a7c" }}>
                        Ah per battery
                        <FieldTooltip text="The rated capacity of each individual battery in amp-hours. E.g. a 200Ah AGM battery. The total bank capacity is Ah × quantity." />
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          value={leadAh}
                          onChange={(e) => setLeadAh(e.target.value)}
                          placeholder="200"
                          className="w-full rounded-xl px-3 py-2 text-sm focus:outline-none border"
                          style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
                        />
                        <span className="text-[10px] flex-shrink-0" style={{ color: "#a0a89e" }}>Ah</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] mb-1.5" style={{ color: "#7a8a7c" }}>Number of batteries</label>
                      <input
                        type="number"
                        value={leadQty}
                        onChange={(e) => setLeadQty(e.target.value)}
                        placeholder="2"
                        min="1"
                        className="w-full rounded-xl px-3 py-2 text-sm focus:outline-none border"
                        style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Planned lithium battery */}
              <div className="border rounded-2xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: "#a0a89e" }}>Planned LiFePO4 Battery</p>
                <div className="space-y-3">
                  <div>
                    <p className="text-[10px] mb-2" style={{ color: "#7a8a7c" }}>Battery size</p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(Object.entries(LITHIUM_SIZES) as [LithiumSize, { label: string; ah: number | null }][]).map(([key, val]) => (
                        <button
                          key={key}
                          onClick={() => setLithiumSize(key)}
                          className={`py-2 rounded-lg text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap border`}
                          style={lithiumSize === key
                            ? { background: "rgba(34,197,94,0.06)", borderColor: "rgba(34,197,94,0.3)", color: "#16a34a" }
                            : { background: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }
                          }
                        >
                          {val.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {lithiumSize === "custom" && (
                    <div>
                      <label className="block text-[10px] mb-1.5" style={{ color: "#7a8a7c" }}>Custom Ah</label>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          value={customLithiumAh}
                          onChange={(e) => setCustomLithiumAh(e.target.value)}
                          placeholder="100"
                          className="w-full rounded-xl px-3 py-2 text-sm focus:outline-none border"
                          style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
                        />
                        <span className="text-[10px] flex-shrink-0" style={{ color: "#a0a89e" }}>Ah</span>
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-[10px] mb-1.5 flex items-center gap-1" style={{ color: "#7a8a7c" }}>
                      Number of batteries
                      <FieldTooltip text="How many LiFePO4 batteries you plan to install. Multiple batteries are typically wired in parallel to increase Ah capacity at the same voltage." />
                    </label>
                    <input
                      type="number"
                      value={lithiumQty}
                      onChange={(e) => setLithiumQty(e.target.value)}
                      placeholder="1"
                      min="1"
                      className="w-full rounded-xl px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: "#faf8f4", borderColor: "#d0c9bc", color: "#1c2b1e" }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ── Right: Results ── */}
            <div className="lg:col-span-3 space-y-4">

              {!result ? (
                <div className="border rounded-2xl p-12 text-center" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                  <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4 border" style={{ background: "#f0ece4", borderColor: "#e0dbd0" }}>
                    <i className="ri-battery-2-charge-line text-2xl" style={{ color: "#a0a89e" }} />
                  </div>
                  <p className="text-sm" style={{ color: "#7a8a7c" }}>Enter your current battery details to see the full upgrade analysis</p>
                </div>
              ) : (
                <>
                  {/* Headline benefits */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="rounded-2xl p-4 text-center border" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
                      <p className="text-2xl font-extrabold" style={{ color: "var(--color-success)" }}>
                        {result.weightSavingKg > 0 ? `-${result.weightSavingKg}kg` : `+${Math.abs(result.weightSavingKg)}kg`}
                      </p>
                      <p className="text-[10px] mt-1" style={{ color: "#7a8a7c" }}>weight change</p>
                      <p className="text-[9px] mt-0.5" style={{ color: "#a0a89e" }}>{result.leadWeightKg}kg → {result.lithiumWeightKg}kg</p>
                    </div>
                    <div className="rounded-2xl p-4 text-center border border-[var(--color-warning)]/20" style={{ background: "linear-gradient(to bottom, rgba(249,115,22,0.06), transparent)" }}>
                      <p className="text-2xl font-extrabold text-[#f97316]">
                        {result.usableWhGain > 0 ? `+${result.usableWhGain}Wh` : `${result.usableWhGain}Wh`}
                      </p>
                      <p className="text-[10px] mt-1" style={{ color: "#7a8a7c" }}>usable capacity</p>
                      <p className="text-[9px] mt-0.5" style={{ color: "#a0a89e" }}>{result.leadUsableWh}Wh → {result.lithiumUsableWh}Wh</p>
                    </div>
                    <div className="rounded-2xl p-4 text-center border" style={{ background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                      <p className="text-2xl font-extrabold" style={{ color: "var(--color-warning)" }}>{result.cycleLifeMultiplier}x</p>
                      <p className="text-[10px] mt-1" style={{ color: "#7a8a7c" }}>longer cycle life</p>
                      <p className="text-[9px] mt-0.5" style={{ color: "#a0a89e" }}>{leadSpec.cycleLife} → {LIFEPO4_SPEC.cycleLife} cycles</p>
                    </div>
                  </div>

                  {/* Expandable sections */}
                  {sections.map((sec) => (
                    <div key={sec.key} className="border rounded-2xl overflow-hidden" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                      <button
                        onClick={() => toggleSection(sec.key)}
                        className="w-full flex items-center gap-3 px-5 py-4 cursor-pointer transition-colors text-left hover:bg-[#faf8f4]"
                      >
                        <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#f0ece4" }}>
                          <i className={`${sec.icon} ${sec.color} text-sm`} />
                        </div>
                        <p className="text-sm font-semibold flex-1" style={{ color: "var(--color-ink)" }}>{sec.label}</p>
                        <i className={`text-sm ${expandedSection === sec.key ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} style={{ color: "#a0a89e" }} />
                      </button>

                      {expandedSection === sec.key && (
                        <div className="px-5 pb-5 border-t pt-4" style={{ borderColor: "#e0dbd0" }}>

                          {sec.key === "comparison" && (
                            <div className="space-y-4">
                              <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="border-b" style={{ borderColor: "#e0dbd0" }}>
                                      <th className="text-left py-2 pr-4 font-semibold text-[10px]" style={{ color: "#7a8a7c" }}>Metric</th>
                                      <th className="text-left py-2 pr-4 font-semibold text-[10px]" style={{ color: "#7a8a7c" }}>{leadSpec.label.split(" ")[0]}</th>
                                      <th className="text-left py-2 font-semibold text-[10px]" style={{ color: "var(--color-success)" }}>LiFePO4</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {[
                                      { label: "Total capacity", lead: `${result.leadTotalAh}Ah`, li: `${result.lithiumTotalAh}Ah` },
                                      { label: "Usable capacity", lead: `${result.leadUsableAh}Ah (${leadSpec.usablePercent}%)`, li: `${result.lithiumUsableAh}Ah (95%)` },
                                      { label: "Usable energy", lead: `${result.leadUsableWh}Wh`, li: `${result.lithiumUsableWh}Wh` },
                                      { label: "Weight", lead: `${result.leadWeightKg}kg`, li: `${result.lithiumWeightKg}kg` },
                                      { label: "Cycle life", lead: `~${leadSpec.cycleLife} cycles`, li: `~${LIFEPO4_SPEC.cycleLife} cycles` },
                                      { label: "Charge efficiency", lead: `${leadSpec.chargeEfficiency}%`, li: `${LIFEPO4_SPEC.chargeEfficiency}%` },
                                      { label: "Self-discharge", lead: `${leadSpec.selfDischargePerMonth}%/month`, li: `${LIFEPO4_SPEC.selfDischargePerMonth}%/month` },
                                      { label: "Maintenance", lead: leadChemistry === "flooded" ? "Regular water top-up" : "None", li: "None" },
                                      { label: "Charge voltage", lead: `${systemVoltage === 12 ? "14.4V" : systemVoltage === 24 ? "28.8V" : "57.6V"} absorption`, li: `${systemVoltage === 12 ? "14.2–14.6V" : systemVoltage === 24 ? "28.4–29.2V" : "56.8–58.4V"} absorption` },
                                    ].map((row, i) => (
                                      <tr key={i} className="border-b" style={{ borderColor: "#e0dbd0" }}>
                                        <td className="py-2 pr-4 text-[10px]" style={{ color: "#7a8a7c" }}>{row.label}</td>
                                        <td className="py-2 pr-4 text-[10px]" style={{ color: "#5a6b5c" }}>{row.lead}</td>
                                        <td className="py-2 text-[10px] font-semibold" style={{ color: "var(--color-success)" }}>{row.li}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                              <div className="rounded-xl p-4 border" style={{ background: "color-mix(in srgb, var(--color-success) 4%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 15%, transparent)" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-success)" }}>Key benefits of LiFePO4</p>
                                <div className="space-y-1.5">
                                  {[
                                    "Flat discharge curve — voltage stays stable until nearly empty, unlike lead-acid which sags under load",
                                    "Can be discharged to 95% without damage — lead-acid should only go to 50% to preserve cycle life",
                                    "Charges 3–5x faster — accepts high charge current without damage",
                                    "No memory effect — can be partially charged and discharged freely",
                                    "Safe chemistry — LiFePO4 is the most thermally stable lithium chemistry, no thermal runaway risk",
                                    "Works in any orientation — no acid spill risk",
                                  ].map((b, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-checkbox-circle-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-success)" }} />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>{b}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {sec.key === "sizing" && (
                            <div className="space-y-3">
                              <div className="rounded-xl p-4 border" style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.2)" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-warning)" }}>Minimum lithium Ah to match your current usable capacity</p>
                                <p className="text-2xl font-extrabold text-[#f97316]">{result.equivalentLithiumAh}Ah</p>
                                <p className="text-[10px] mt-1" style={{ color: "#7a8a7c" }}>
                                  Your {result.leadTotalAh}Ah {leadSpec.label.split(" ")[0]} gives {result.leadUsableAh}Ah usable.
                                  At 95% usable, you need {result.equivalentLithiumAh}Ah of LiFePO4 to match that.
                                </p>
                              </div>
                              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "#5a6b5c" }}>Sizing tips</p>
                                <div className="space-y-2">
                                  {[
                                    `Rule of thumb: 1Ah of LiFePO4 ≈ 2Ah of AGM in usable capacity. So ${result.leadTotalAh}Ah AGM ≈ ${Math.ceil(result.leadTotalAh / 2)}Ah LiFePO4.`,
                                    "If you're upgrading to get more capacity, now is the time — lithium is lighter so you can fit more Ah in the same space.",
                                    "Popular sizes: 100Ah is a common starting point for van builds. 200Ah suits most full-time van lifers. 300Ah+ for heavy users or cabins.",
                                    "Consider your charge sources — a large lithium bank with a small MPPT charger will take a long time to charge. Size your chargers to match.",
                                  ].map((tip, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-arrow-right-s-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>{tip}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {sec.key === "chargers" && (
                            <div className="space-y-3">
                              <p className="text-[10px] leading-relaxed" style={{ color: "#7a8a7c" }}>
                                LiFePO4 requires a specific charge profile. Most modern chargers support it — but you need to verify and configure each one.
                              </p>
                              {result.chargerNotes.map((cn, i) => (
                                <div key={i} className={`rounded-xl border p-4 ${cn.bg} ${cn.border}`}>
                                  <div className="flex items-center gap-2.5 mb-2">
                                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#f0ece4" }}>
                                      <i className={`${cn.icon} ${cn.color} text-sm`} />
                                    </div>
                                    <div className="flex-1">
                                      <div className="flex items-center gap-2">
                                        <p className={`text-xs font-bold ${cn.color}`}>{cn.type}</p>
                                        <span className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full ${
                                          cn.status === "replace" ? { background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)", color: "var(--color-danger)" } :
                                          cn.status === "check" ? { background: "color-mix(in srgb, var(--color-warning) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)", color: "var(--color-warning)" } :
                                          { background: "color-mix(in srgb, var(--color-success) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)", color: "var(--color-success)" }
                                        }`}>
                                          {cn.status === "replace" ? "MUST REPLACE" : cn.status === "check" ? "CHECK SETTINGS" : "OK"}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                  <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>{cn.detail}</p>
                                </div>
                              ))}
                            </div>
                          )}

                          {sec.key === "cables" && (
                            <div className="space-y-3">
                              <div className="rounded-xl p-4 border" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-warning)" }}>Fuse requirements for LiFePO4</p>
                                <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-warning)" }}>{result.fuseNote}</p>
                              </div>
                              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "#5a6b5c" }}>Cable and lug notes</p>
                                <div className="space-y-2">
                                  {[
                                    "Cable size is determined by current (amps), not voltage or battery chemistry — if your existing cables are correctly sized for the current draw, they can be reused.",
                                    "Lugs (cable terminals): the lug size depends on the cable cross-section. If you are using the same cable, your existing lugs may be reusable. However, LiFePO4 batteries often use M8 or M10 terminal bolts — check the terminal size on your new battery.",
                                    "Many LiFePO4 batteries use M8 terminals (8mm bolt). AGM batteries often use M10 or M12. You may need new lugs to match the terminal size.",
                                    "Use tinned copper lugs and cable for best corrosion resistance, especially in marine or humid environments.",
                                    "Torque terminal bolts to the manufacturer's specification — over-tightening can crack the terminal, under-tightening causes resistance and heat.",
                                    "Label all cables with polarity and voltage — especially important if you have a mixed system.",
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-arrow-right-s-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>{note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {sec.key === "shunt" && (
                            <div className="space-y-3">
                              <div className="rounded-xl p-4 border" style={{ background: "#f5f3ff", borderColor: "#ddd6fe" }}>
                                <p className="text-[10px] font-bold text-[var(--color-accent)] mb-2">Do you need a battery monitor / shunt?</p>
                                <p className="text-[10px] leading-relaxed mb-3" style={{ color: "#5a6b5c" }}>
                                  With lead-acid batteries, you could roughly estimate state of charge (SoC) from the resting voltage. With LiFePO4, the discharge curve is so flat that voltage is almost useless as a SoC indicator — the battery reads 13.2V whether it&apos;s at 80% or 20%.
                                </p>
                                <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>
                                  <strong style={{ color: "var(--color-ink)" }}>If your LiFePO4 battery has Bluetooth</strong> (e.g. Renogy, Battle Born, Epoch), the built-in BMS reports SoC via the app — you may not need a separate shunt.
                                </p>
                                <p className="text-[10px] leading-relaxed mt-2" style={{ color: "#5a6b5c" }}>
                                  <strong style={{ color: "var(--color-ink)" }}>If your battery does not have Bluetooth</strong>, a battery monitor with a shunt (e.g. Victron BMV-712, Victron SmartShunt, Renogy 500A shunt) is strongly recommended.
                                </p>
                              </div>
                              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "#5a6b5c" }}>Shunt installation notes</p>
                                <div className="space-y-2">
                                  {[
                                    "The shunt goes in the negative cable between the battery negative terminal and the negative busbar — all current must flow through it.",
                                    "Only the battery negative connects to the shunt — all other negatives (loads, chargers) connect to the busbar on the other side of the shunt.",
                                    "The Victron SmartShunt is a popular choice — it has Bluetooth and works with the Victron Connect app.",
                                    "Size the shunt for your maximum expected current — 500A is suitable for most van/RV builds.",
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-arrow-right-s-line text-[var(--color-accent)] text-xs mt-0.5 flex-shrink-0" />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>{note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {sec.key === "multi" && (
                            <div className="space-y-3">
                              <div className="rounded-xl p-4 border" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-danger)" }}>Multiple LiFePO4 batteries — safety rules</p>
                                <div className="space-y-2">
                                  {[
                                    "Multiple LiFePO4 batteries should be wired in PARALLEL (positive to positive, negative to negative) to increase Ah capacity at the same voltage. Do NOT wire in series unless you specifically need a higher voltage system.",
                                    "Each battery in a parallel bank should have its own fuse or circuit breaker between the battery and the parallel busbar. This protects against a fault in one battery damaging the others.",
                                    "Use identical batteries — same brand, model, capacity, and ideally same age and state of charge when first connected.",
                                    "Use a battery balancer if wiring batteries in series (for voltage upgrade). For parallel wiring, balancers are not required.",
                                    "Keep cable lengths equal between each battery and the busbar — this ensures equal current sharing.",
                                    "Install a main isolator switch rated for the combined current of all batteries.",
                                    "The main fuse (Class T) should be at the busbar, not at each individual battery — but each battery should have its own smaller fuse.",
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <div className="w-4 h-4 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{ background: "#fee2e2" }}>
                                        <span className="text-[8px] font-bold" style={{ color: "var(--color-danger)" }}>{i + 1}</span>
                                      </div>
                                      <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>{note}</p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          )}

                          {sec.key === "vsr" && (
                            <div className="space-y-3">
                              <div className="rounded-xl p-4 border" style={{ background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "var(--color-danger)" }}>VSR (Voltage Sensitive Relay) — must be replaced</p>
                                <p className="text-[10px] leading-relaxed mb-3" style={{ color: "#5a6b5c" }}>
                                  A VSR works by detecting when the starter battery voltage rises above a threshold (indicating the alternator is charging) and then connecting the house battery to charge from the alternator. This works fine with lead-acid batteries.
                                </p>
                                <p className="text-[10px] leading-relaxed mb-3" style={{ color: "#5a6b5c" }}>
                                  With LiFePO4, the BMS can disconnect the battery suddenly (e.g. if a cell reaches full charge). This sudden disconnection while the alternator is running can cause a voltage spike that damages the alternator, the VSR, and other electronics.
                                </p>
                                <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>
                                  <strong style={{ color: "var(--color-ink)" }}>Replace your VSR with a DC-DC charger</strong> (also called a B2B charger or battery-to-battery charger). A DC-DC charger regulates the charge current and handles BMS disconnections safely. Popular options: Victron Orion-Tr Smart, Redarc BCDC, Sterling BB1230.
                                </p>
                              </div>
                              <div className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                                <p className="text-[10px] font-bold mb-2" style={{ color: "#5a6b5c" }}>DC-DC charger sizing</p>
                                <div className="space-y-2">
                                  {[
                                    "Size the DC-DC charger based on how fast you want to charge from the alternator. A 30A DC-DC charger delivers ~360W at 12V.",
                                    "Most van/RV builds use a 20–40A DC-DC charger. Larger builds may use 60A+.",
                                    "The DC-DC charger must be rated for your system voltage (12V or 24V output).",
                                    "Some DC-DC chargers have a lithium charge profile built in — verify this before purchasing.",
                                  ].map((note, i) => (
                                    <div key={i} className="flex items-start gap-2">
                                      <i className="ri-arrow-right-s-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                                      <p className="text-[10px] leading-relaxed" style={{ color: "#5a6b5c" }}>{note}</p>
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

                  {/* Upgrade checklist */}
                  <div className="border rounded-2xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                    <p className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: "#a0a89e" }}>Lithium Upgrade Checklist</p>
                    <div className="space-y-2">
                      {[
                        `Remove old ${leadSpec.label.split(" ")[0]} batteries`,
                        `Install ${result.lithiumTotalAh}Ah LiFePO4 battery (${lithiumQtyNum} × ${lithiumAhNum}Ah)`,
                        "Install Class T fuse within 300mm of positive terminal",
                        "Install battery isolator switch rated for new current",
                        "Update MPPT charger to LiFePO4 charge profile",
                        "Replace VSR with DC-DC charger (if applicable)",
                        "Update inverter-charger to LiFePO4 charge profile",
                        "Update DC-DC charger to LiFePO4 profile (or replace)",
                        "Install battery monitor / shunt (if battery has no Bluetooth)",
                        "Verify all cable sizes are adequate for current draw",
                        "Check lug sizes match new battery terminal size",
                        "Label all cables with polarity and voltage",
                        "Test system at no-load before connecting appliances",
                      ].map((item, i) => (
                        <div key={i} className="flex items-start gap-3 py-1.5 border-b last:border-0" style={{ borderColor: "#e0dbd0" }}>
                          <div className="w-4 h-4 flex items-center justify-center rounded border flex-shrink-0 mt-0.5" style={{ borderColor: "#d0c9bc" }}>
                            <i className="ri-check-line text-[9px]" style={{ color: "#a0a89e" }} />
                          </div>
                          <p className="text-[11px] leading-relaxed" style={{ color: "#5a6b5c" }}>{item}</p>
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
            <Link to="/voltage-upgrade" className="flex items-center gap-4 border rounded-2xl p-5 transition-all cursor-pointer group hover:border-[var(--color-warning)]/20" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)" }}>
                <i className="ri-arrow-up-circle-line text-[#f97316] text-lg" />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Voltage Upgrade Calculator</p>
                <p className="text-[11px] mt-0.5" style={{ color: "#7a8a7c" }}>Upgrading from 12V to 24V? See what changes.</p>
              </div>
              <i className="ri-arrow-right-line ml-auto flex-shrink-0" style={{ color: "#a0a89e" }} />
            </Link>
            <Link to="/cable-checker" className="flex items-center gap-4 border rounded-2xl p-5 transition-all cursor-pointer group" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)" }}>
                <i className="ri-git-branch-line text-lg" style={{ color: "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Cable &amp; Fuse Checker</p>
                <p className="text-[11px] mt-0.5" style={{ color: "#7a8a7c" }}>Get exact cable size and fuse rating for any DC run.</p>
              </div>
              <i className="ri-arrow-right-line ml-auto flex-shrink-0" style={{ color: "#a0a89e" }} />
            </Link>
          </div>
        </div>
        <div className="max-w-5xl mx-auto pb-8">
          <ReportPageIssue pageLabel="Lithium Upgrade Calculator" defaultType="bug" variant="banner" />
        </div>
      </div>
    </PageShell>
  );
}
