import { useState, useMemo, useEffect } from "react";
import { recordToolVisit } from "@/hooks/useRecentTools";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { usePageHelp } from "@/contexts/PageHelpContext";
import CalculatorStatusBanner from "@/components/feature/CalculatorStatusBanner";
import RelatedToolsStrip from "@/components/feature/RelatedToolsStrip";
import FieldTooltip from "@/components/base/FieldTooltip";
import SaveResultToSystem from "@/components/feature/SaveResultToSystem";
import SystemContextBanner, { type SystemContext } from "@/components/feature/SystemContextBanner";
import ToolHistoryPanel from "@/components/feature/ToolHistoryPanel";
import { useToolHistory, type ToolHistoryEntry } from "@/hooks/useToolHistory";

import SaveResultToSystemV2 from "@/components/feature/SaveResultToSystemV2";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";

// ── Types ─────────────────────────────────────────────────────────────────────
interface DCDCResult {
  requiredOutputA: number;
  recommendedSizeA: number;
  inputCableSize: string;
  outputCableSize: string;
  inputFuseA: number;
  outputFuseA: number;
  alternatorHeadroomOk: boolean;
  alternatorLoadPct: number;
  dailyChargeAh: number;
  timeToChargeHours: number;
  issues: string[];
  warnings: string[];
  tips: string[];
  recommendedModels: DCDCModel[];
}

interface DCDCModel {
  brand: string;
  model: string;
  outputA: number;
  inputVoltage: string;
  outputVoltage: string;
  price: string;
  tier: "budget" | "mid" | "premium";
  notes: string;
  hasSolar?: boolean;
}

// ── DC-DC standard sizes ──────────────────────────────────────────────────────
const DCDC_SIZES = [10, 20, 25, 30, 40, 50, 60];

function nextDCDCSize(amps: number): number {
  return DCDC_SIZES.find((s) => s >= amps) ?? 60;
}

// ── Recommended DC-DC models ──────────────────────────────────────────────────
const DCDC_MODELS: DCDCModel[] = [
  { brand: "Victron", model: "Orion-Tr Smart 12/12-18A", outputA: 18, inputVoltage: "12V", outputVoltage: "12V", price: "~$180–$220 AUD", tier: "premium", notes: "Bluetooth, isolated, VE.Direct, engine detection" },
  { brand: "Victron", model: "Orion-Tr Smart 12/12-30A", outputA: 30, inputVoltage: "12V", outputVoltage: "12V", price: "~$280–$340 AUD", tier: "premium", notes: "Most popular Victron DC-DC, Bluetooth, isolated" },
  { brand: "Victron", model: "Orion-Tr Smart 24/12-20A", outputA: 20, inputVoltage: "24V", outputVoltage: "12V", price: "~$220–$270 AUD", tier: "premium", notes: "24V vehicle to 12V house battery, Bluetooth" },
  { brand: "Redarc", model: "BCDC1225D 25A", outputA: 25, inputVoltage: "12V", outputVoltage: "12V", price: "~$350–$420 AUD", tier: "premium", notes: "Dual-input (alternator + solar), Australian-made, RedVision compatible", hasSolar: true },
  { brand: "Redarc", model: "BCDC1240D 40A", outputA: 40, inputVoltage: "12V", outputVoltage: "12V", price: "~$480–$560 AUD", tier: "premium", notes: "High-output dual-input, Australian-made, 4WD favourite", hasSolar: true },
  { brand: "Renogy", model: "DCC50S 50A", outputA: 50, inputVoltage: "12V", outputVoltage: "12V", price: "~$220–$280 AUD", tier: "mid", notes: "Dual-input (alternator + solar), good value", hasSolar: true },
  { brand: "Renogy", model: "DCC30S 30A", outputA: 30, inputVoltage: "12V", outputVoltage: "12V", price: "~$160–$200 AUD", tier: "mid", notes: "Dual-input, Bluetooth, popular mid-range option", hasSolar: true },
  { brand: "CTEK", model: "D250SE 20A", outputA: 20, inputVoltage: "12V", outputVoltage: "12V", price: "~$280–$340 AUD", tier: "premium", notes: "Dual-input, 5-stage charging, European quality" },
];

function fmtA(a: number) { return `${a}A`; }

// ── Main page ─────────────────────────────────────────────────────────────────
export default function DCDCSizerPage() {
  const { clearHelp } = usePageHelp();

  useEffect(() => {
    recordToolVisit("/dcdc-sizer");
    return () => clearHelp();
  }, [clearHelp]);

  const [systemVoltage, setSystemVoltage] = useState<12 | 24>(12);
  const [batteryAh, setBatteryAh] = useState<string>("100");
  const [batteryChemistry, setBatteryChemistry] = useState<"lifepo4" | "agm">("lifepo4");
  const [targetSocPct, setTargetSocPct] = useState<string>("80");
  const [currentSocPct, setCurrentSocPct] = useState<string>("20");
  const [drivingHoursPerDay, setDrivingHoursPerDay] = useState<string>("3");
  const [alternatorAmps, setAlternatorAmps] = useState<string>("80");
  const [otherDCLoadsA, setOtherDCLoadsA] = useState<string>("15");
  const [wantSolarInput, setWantSolarInput] = useState(false);
  const [systemApplied, setSystemApplied] = useState(false);
  const { history: toolHistory, save: saveHistory, clear: clearHistory } = useToolHistory("dcdc-sizer");
  const { activeRig } = useActiveRig();
  const { user } = useAuth();
  const [socPrefilled, setSocPrefilled] = useState(false);
  const [alternatorPrefilled, setAlternatorPrefilled] = useState(false);
  const [loadsPrefilled, setLoadsPrefilled] = useState(false);
  const [voltageLocked, setVoltageLocked] = useState(false);
  const [batteryLocked, setBatteryLocked] = useState(false);
  const [alternatorLocked, setAlternatorLocked] = useState(false);
  const [autoLocked, setAutoLocked] = useState(false);
  const [show48VWarning, setShow48VWarning] = useState(false);

  // Check for existing DC-DC charger
  const existingDcdc = (() => {
    const ai = (activeRig as Record<string, unknown> | null)?.atomicInventory as Record<string, unknown> | undefined;
    const dcdcChargers = ai?.dcdcChargers as Array<Record<string, unknown>> | undefined;
    if (dcdcChargers && dcdcChargers.length > 0) return dcdcChargers[0];
    // Also check charge controllers with DCDC capability
    const chargeControllers = ai?.chargeControllers as Array<Record<string, unknown>> | undefined;
    const dcdcController = chargeControllers?.find((c) => {
      const ctrlType = (c.controllerType as string) ?? "other";
      const caps = { hasDcdc: ctrlType.includes("dcdc") || ctrlType === "power_hub" };
      return caps.hasDcdc || c.sourceAlternator === true;
    });
    if (dcdcController) return { brand: dcdcController.brand ?? "", model: dcdcController.model ?? "", outputA: dcdcController.maxChargeA ?? "?" };
    const ec = activeRig?.existingComponents;
    if (ec?.dcdc) return ec.dcdc;
    return null;
  })();

  // Pre-fill SOC from monitoring data
  useEffect(() => {
    if (!user || !activeRig?.id || socPrefilled) return;
    let cancelled = false;
    supabase
      .from("monitoring_readings")
      .select("soc_percent")
      .eq("user_id", user.id)
      .eq("system_id", activeRig.id)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data?.soc_percent != null) {
          setCurrentSocPct(String(Math.round(data.soc_percent)));
          setSocPrefilled(true);
        }
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user, activeRig?.id, socPrefilled]);

  // Auto-lock fields when rig data exists on mount
  useEffect(() => {
    if (!activeRig || autoLocked) return;
    const ai = (activeRig as Record<string, unknown>).atomicInventory as Record<string, unknown[]> | undefined;
    const alt = (activeRig as Record<string, unknown>).alternator as Record<string, unknown> | undefined;

    // Voltage — always lock from rig
    const rigVoltage = activeRig.voltage as number;
    if (rigVoltage === 48) {
      setShow48VWarning(true);
      // Still lock to 24V for the calculator but warn
    }
    setSystemVoltage(rigVoltage === 48 ? 24 : rigVoltage as 12 | 24);
    setVoltageLocked(true);

    // Battery data from atomicInventory
    const batteries = ai?.batteries as Array<Record<string, unknown>> | undefined;
    if (batteries && batteries.length > 0) {
      const totalAh = batteries.reduce((sum, b) => sum + ((b.nominalAh as number) ?? 0) * ((b.parallelCount as number) ?? 1), 0);
      setBatteryAh(String(totalAh));
      setBatteryLocked(true);
      const chem = (batteries[0].chemistry as string) ?? "";
      if (chem.toLowerCase().includes("lifepo4")) setBatteryChemistry("lifepo4");
      else if (chem.toLowerCase().includes("agm")) setBatteryChemistry("agm");
    }

    // Alternator from rig
    if (alt?.hasAlternator && alt.alternatorAmps) {
      setAlternatorAmps(String(alt.alternatorAmps));
      setAlternatorPrefilled(true);
      setAlternatorLocked(true);
    }

    setAutoLocked(true);
    setSystemApplied(true);
  }, [activeRig, autoLocked]);

  const handleUseSystem = (ctx: SystemContext) => {
    if (ctx.voltage === 48) {
      setShow48VWarning(true);
    }
    setSystemVoltage(ctx.voltage === 48 ? 24 : ctx.voltage as 12 | 24);
    setVoltageLocked(true);
    if (ctx.batteryAh) {
      setBatteryAh(String(ctx.batteryAh));
      setBatteryLocked(true);
    }
    if (ctx.chemistry) {
      setBatteryChemistry(ctx.chemistry === "lifepo4" ? "lifepo4" : "agm");
      if (ctx.batteryAh) setBatteryLocked(true);
    }
    if (ctx.alternatorAmps) {
      setAlternatorAmps(String(ctx.alternatorAmps));
      setAlternatorPrefilled(true);
      setAlternatorLocked(true);
    }
    if (ctx.dcLoadW && ctx.voltage > 0) {
      const dcAmps = Math.round(ctx.dcLoadW / ctx.voltage);
      if (dcAmps > 0) {
        setOtherDCLoadsA(String(dcAmps));
        setLoadsPrefilled(true);
      }
    }
    setSystemApplied(true);
  };

  const result = useMemo<DCDCResult | null>(() => {
    const ahNum = parseFloat(batteryAh) || 0;
    const altA = parseFloat(alternatorAmps) || 0;
    const otherA = parseFloat(otherDCLoadsA) || 0;
    const driveH = parseFloat(drivingHoursPerDay) || 0;
    const targetSoc = parseFloat(targetSocPct) || 80;
    const currentSoc = parseFloat(currentSocPct) || 20;

    if (!ahNum || !altA) return null;

    const issues: string[] = [];
    const warnings: string[] = [];
    const tips: string[] = [];

    // How much Ah needs to go in
    const dodPct = (targetSoc - currentSoc) / 100;
    const ahNeeded = ahNum * dodPct;

    // Max charge rate: LiFePO4 can accept 0.5C, AGM 0.2C
    const maxChargeRate = batteryChemistry === "lifepo4" ? ahNum * 0.5 : ahNum * 0.2;

    // Alternator headroom: alternator - other DC loads
    const alternatorHeadroom = altA - otherA;
    const alternatorLoadPct = otherA / altA * 100;

    if (alternatorHeadroom <= 0) {
      issues.push(`Your other DC loads (${otherA}A) already exceed your alternator output (${altA}A). There's no headroom for a DC-DC charger. Reduce other loads or upgrade the alternator.`);
    }

    // Recommended DC-DC size: min of (alternator headroom × 0.7, max charge rate)
    const maxFromAlternator = alternatorHeadroom * 0.7;
    const requiredOutputA = Math.min(maxFromAlternator, maxChargeRate);
    const recommendedSizeA = nextDCDCSize(Math.ceil(requiredOutputA));

    // Time to charge
    const dailyChargeAh = recommendedSizeA * driveH * 0.85; // 85% efficiency
    const timeToChargeHours = ahNeeded / (recommendedSizeA * 0.85);

    // Alternator load check
    const totalAlternatorLoad = otherA + recommendedSizeA;
    const totalLoadPct = totalAlternatorLoad / altA * 100;
    if (totalLoadPct > 80) {
      warnings.push(`Total alternator load (${Math.round(totalLoadPct)}%) is high. Running above 80% continuously can overheat the alternator. Consider a smaller DC-DC or reducing other loads.`);
    }

    // Tips
    tips.push(`At ${recommendedSizeA}A output, you'll add ~${dailyChargeAh.toFixed(0)}Ah per ${driveH}h drive — ${timeToChargeHours < driveH ? "enough to reach target SOC in one drive" : `needs ${timeToChargeHours.toFixed(1)}h of driving to reach target SOC`}.`);
    if (batteryChemistry === "lifepo4") {
      tips.push("LiFePO4 batteries accept high charge rates (up to 0.5C) — a larger DC-DC charger is worth it to maximise driving time.");
    }
    if (wantSolarInput) {
      tips.push("Dual-input DC-DC chargers (Redarc BCDC, Renogy DCC) accept both alternator and solar — one device handles both charge sources.");
    }

    const recommendedModels = DCDC_MODELS.filter((m) => {
      if (m.outputA < recommendedSizeA) return false;
      if (wantSolarInput && !m.hasSolar) return false;
      return true;
    }).slice(0, 4);

    return {
      requiredOutputA,
      recommendedSizeA,
      inputCableSize: "",
      outputCableSize: "",
      inputFuseA: 0,
      outputFuseA: 0,
      alternatorHeadroomOk: alternatorHeadroom > 0,
      alternatorLoadPct,
      dailyChargeAh,
      timeToChargeHours,
      issues,
      warnings,
      tips,
      recommendedModels,
    };
  }, [batteryAh, batteryChemistry, targetSocPct, currentSocPct, drivingHoursPerDay, alternatorAmps, otherDCLoadsA, wantSolarInput, systemVoltage]);

  // Auto-save to history
  useEffect(() => {
    if (result && result.recommendedSizeA > 0) {
      saveHistory(
        `${result.recommendedSizeA}A DC-DC → ${result.dailyChargeAh.toFixed(0)}Ah/day`,
        { systemVoltage, batteryAh: parseFloat(batteryAh) || 0, alternatorAmps: parseFloat(alternatorAmps) || 0 },
        { recommendedSizeA: result.recommendedSizeA, dailyChargeAh: result.dailyChargeAh }
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result?.recommendedSizeA]);

  const resultSummary = result
    ? `DC-DC Charger Sizing: ${result.recommendedSizeA}A output recommended. Daily charge: ~${result.dailyChargeAh.toFixed(0)}Ah per ${drivingHoursPerDay}h drive.`
    : "";

  // Rig-data source note for locked fields
  const rigName = activeRig ? (activeRig.name ?? "your rig") : null;

  return (
    <PageShell
      seoTitle="DC-DC Charger Sizing Calculator | DIY Off-Grid Advisor"
      seoDescription="Calculate the correct DC-DC charger size for your vehicle-to-house battery setup."
      seoKeywords="DC-DC charger sizing, DCDC charger calculator, alternator to battery charger, Victron Orion, Redarc BCDC, van build charger"
      canonical="/dcdc-sizer"
    >
      <div>
        {/* Header */}
        <div className="relative border-b py-10 px-6 overflow-hidden" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
          <div className="max-w-4xl mx-auto relative z-10">
            <div className="flex items-center gap-3 mb-3">
              <Link to="/" className="text-xs cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>Home</Link>
              <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Tools</span>
              <i className="ri-arrow-right-s-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
              <span className="text-xs font-semibold" style={{ color: "var(--color-primary)" }}>DC-DC Charger Sizer</span>
            </div>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "color-mix(in srgb, var(--color-primary) 10%, transparent)", border: "1px solid color-mix(in srgb, var(--color-primary) 20%, transparent)" }}>
                <i className="ri-battery-charge-line text-lg" style={{ color: "var(--color-primary)" }} />
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold" style={{ color: "var(--color-ink)" }}>DC-DC Charger Sizer</h1>
            </div>
            <p className="text-sm max-w-xl leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Size your DC-DC charger (alternator to house battery). Enter your alternator output, battery size, and driving habits to get the correct charger size and alternator headroom check.
            </p>
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <span className="text-[10px] px-2.5 py-1 rounded-full font-bold border" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 25%, transparent)", color: "var(--color-success)" }}>Free Tool</span>
              <span className="text-[10px] px-2.5 py-1 rounded-full font-semibold border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>Alternator Check</span>
              {activeRig && (
                <span className="text-[10px] px-2.5 py-1 rounded-full font-bold border" style={{ background: "color-mix(in srgb, var(--color-primary) 8%, transparent)", borderColor: "color-mix(in srgb, var(--color-primary) 20%, transparent)", color: "var(--color-primary)" }}>
                  <i className="ri-truck-line text-[9px] mr-1" />{rigName}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 md:px-6 py-8">
          {/* ── Why this matters explainer ── */}
          <div className="rounded-2xl border p-5 mb-1" style={{ background: "color-mix(in srgb, var(--color-primary) 4%, transparent)", borderColor: "color-mix(in srgb, var(--color-primary) 15%, transparent)" }}>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-5 h-5 flex items-center justify-center">
                <i className="ri-lightbulb-flash-line text-sm" style={{ color: "var(--color-primary)" }} />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-primary)" }}>Why DC-DC charger sizing matters</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  icon: "ri-alert-line",
                  title: "VSRs destroy lithium batteries",
                  body: "A simple voltage-sensitive relay (VSR) dumps unregulated alternator voltage into LiFePO4 cells. They need a proper 3-stage charge profile — a DC-DC charger provides this.",
                  color: "var(--color-danger)",
                },
                {
                  icon: "ri-thermometer-line",
                  title: "Alternators overheat at >80% load",
                  body: "Running your alternator at full output for hours causes heat damage. We size the DC-DC to leave at least 20% headroom so your alternator lasts.",
                  color: "var(--color-warning)",
                },
                {
                  icon: "ri-sun-line",
                  title: "Dual-input = two sources, one cable run",
                  body: "Dual-input DC-DC chargers (Redarc BCDC, Renogy DCC) accept both alternator and solar — so you only need one cable run to the battery.",
                  color: "var(--color-build)",
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-2.5">
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `color-mix(in srgb, ${item.color} 10%, transparent)` }}>
                    <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight mb-0.5" style={{ color: "var(--color-ink)" }}>{item.title}</p>
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <SystemContextBanner
            prefillFields={["voltage", "battery", "alternator", "loads"]}
            onUseSystem={handleUseSystem}
            onStartFresh={() => { setSystemApplied(false); setAlternatorPrefilled(false); setLoadsPrefilled(false); setSocPrefilled(false); setVoltageLocked(false); setBatteryLocked(false); setAlternatorLocked(false); }}
            applied={systemApplied}
            applyLabel="Use my rig"
            accentColor="var(--color-primary)"
          />

          <ToolHistoryPanel
            history={toolHistory}
            onClear={clearHistory}
            onRestore={(entry: ToolHistoryEntry) => {
              const inp = entry.inputs as Record<string, unknown>;
              if (inp.systemVoltage) setSystemVoltage(inp.systemVoltage as 12 | 24);
              if (inp.batteryAh) setBatteryAh(String(inp.batteryAh));
            }}
            renderSummary={(entry: ToolHistoryEntry) => {
              const out = entry.outputs as Record<string, unknown>;
              return (
                <div className="mt-2 flex flex-col gap-1">
                  {out.recommendedSizeA !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>DC-DC</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{out.recommendedSizeA}A</span></div>}
                  {out.dailyChargeAh !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>Daily</span><span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{Number(out.dailyChargeAh).toFixed(0)}Ah</span></div>}
                </div>
              );
            }}
          />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left — inputs */}
            <div className="space-y-5">
              {/* System voltage */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>System Settings</p>

                {/* 48V warning */}
                {show48VWarning && (
                  <div className="flex items-start gap-2.5 px-3 py-2.5 rounded-lg mb-4" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 20%, transparent)" }}>
                    <i className="ri-alert-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                    <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-warning)" }}>
                      <strong>48V detected — locked to 24V for this calculator.</strong> The DC-DC Sizer doesn&apos;t support 48V yet. Your alternator amps and battery data are still accurate; just the voltage step is simplified.
                    </p>
                  </div>
                )}

                {/* Compact read-only strip when all fields are locked from rig */}

                {/* Compact read-only strip when all fields are locked from rig */}
                {voltageLocked && batteryLocked && alternatorLocked && systemApplied ? (
                  <div className="flex items-center gap-2 px-4 py-3 rounded-xl mb-4" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 18%, transparent)" }}>
                    <i className="ri-truck-line text-sm flex-shrink-0" style={{ color: "var(--color-success)" }} />
                    <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>{systemVoltage}V</span>
                      <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>{batteryChemistry === "lifepo4" ? "LiFePO4" : "AGM"}</span>
                      <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>{batteryAh}Ah</span>
                      <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>{alternatorAmps}A alternator</span>
                    </div>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                      from {rigName}
                    </span>
                    <Link to="/rig-hub?tab=identity" className="text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0" style={{ color: "var(--color-success)" }}>
                      <i className="ri-external-link-line text-[9px] mr-0.5" />Edit in Rig Identity
                    </Link>
                  </div>
                ) : (
                  <>
                    {/* Rig source note if partially locked */}
                    {(voltageLocked || batteryLocked || alternatorLocked) && (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg mb-4" style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
                        <i className="ri-truck-line text-[10px] flex-shrink-0" style={{ color: "var(--color-success)" }} />
                        <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-success)" }}>
                          Locked fields are sourced from <strong>{rigName ?? "your rig"}</strong> and cannot be changed here. Edit them in <Link to="/rig-hub?tab=identity" className="underline font-bold" style={{ color: "var(--color-success)" }}>Rig Identity</Link>.
                        </p>
                      </div>
                    )}

                <div className="mb-4">
                  <label className="flex items-center gap-2 text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>
                    House battery voltage
                    {voltageLocked && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>from rig</span>}
                  </label>
                  <div className="flex items-center gap-1 rounded-xl p-1 w-fit border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                    {([12, 24] as const).map((v) => (
                      <button key={v}
                        onClick={() => !voltageLocked && setSystemVoltage(v)}
                        disabled={voltageLocked}
                        className={`px-5 py-2 rounded-lg text-sm font-bold transition-all whitespace-nowrap ${voltageLocked ? "cursor-not-allowed opacity-70" : "cursor-pointer"} ${systemVoltage === v ? "" : ""}`}
                        style={systemVoltage === v ? { background: "var(--color-primary)", color: "white" } : { color: "var(--color-ink-muted)" }}>
                        {v}V
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mb-4">
                  <label className="flex items-center gap-2 text-xs mb-2" style={{ color: "var(--color-ink-muted)" }}>
                    Battery chemistry
                    {batteryLocked && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>from rig</span>}
                  </label>
                  <div className="flex gap-2">
                    {([
                      { id: "lifepo4", label: "LiFePO4 (Lithium)" },
                      { id: "agm", label: "AGM / Lead-Acid" },
                    ] as const).map(({ id, label }) => (
                      <button key={id}
                        onClick={() => !batteryLocked && setBatteryChemistry(id)}
                        disabled={batteryLocked}
                        className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all whitespace-nowrap ${batteryLocked ? "cursor-not-allowed opacity-70" : "cursor-pointer"}`}
                        style={batteryChemistry === id
                          ? { background: "color-mix(in srgb, var(--color-primary) 12%, transparent)", borderColor: "color-mix(in srgb, var(--color-primary) 30%, transparent)", color: "var(--color-primary)" }
                          : { background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="flex items-center gap-1 text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
                      Battery capacity (Ah)
                      <FieldTooltip text="Total Ah of your house battery bank." />
                      {batteryLocked && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>from rig</span>}
                    </label>
                    <input
                      type="number" inputMode="decimal" placeholder="e.g. 100" value={batteryAh}
                      onChange={(e) => !batteryLocked && setBatteryAh(e.target.value)}
                      readOnly={batteryLocked}
                      className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: batteryLocked ? "var(--color-surface-muted)" : "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)", cursor: batteryLocked ? "not-allowed" : "text", opacity: batteryLocked ? 0.8 : 1 }} />
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
                      Alternator output (A)
                      <FieldTooltip text="Your vehicle's alternator rated output in amps. Common values: 60A (small cars), 80–100A (most vans), 120–150A (large 4WDs)." />
                      {alternatorLocked && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>from rig</span>}
                    </label>
                    <input
                      type="number" inputMode="decimal" placeholder="e.g. 80" value={alternatorAmps}
                      onChange={(e) => { if (!alternatorLocked) { setAlternatorAmps(e.target.value); setAlternatorPrefilled(false); } }}
                      readOnly={alternatorLocked}
                      className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: alternatorLocked ? "var(--color-surface-muted)" : "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)", cursor: alternatorLocked ? "not-allowed" : "text", opacity: alternatorLocked ? 0.8 : 1 }} />
                    {alternatorPrefilled && !alternatorLocked && activeRig?.alternator && (activeRig.alternator as Record<string, unknown>).is_default === true && (
                      <div className="flex items-start gap-1.5 mt-1.5">
                        <i className="ri-alert-line text-[10px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
                        <p className="text-[9px] leading-relaxed" style={{ color: "var(--color-warning)" }}>
                          Alternator size is estimated (vehicle default). Confirm in <Link to="/rig-hub?tab=identity" className="underline font-bold">Rig Identity</Link> for accurate sizing.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
                  </>
                )}
              </div>

              {/* Charging scenario */}
              <div className="border rounded-2xl p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                <p className="text-xs font-bold uppercase tracking-widest mb-4" style={{ color: "var(--color-ink-faint)" }}>Charging Scenario</p>
                <div className="grid grid-cols-2 gap-3 mb-4">
                  <div>
                    <label className="block text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Current battery SOC (%)</label>
                    <div className="relative">
                      <input type="number" inputMode="decimal" min={0} max={100} placeholder="e.g. 20" value={currentSocPct} onChange={(e) => { setCurrentSocPct(e.target.value); setSocPrefilled(false); }}
                        className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                        style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }} />
                      {socPrefilled && (
                        <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[8px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>live</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>Target SOC (%)</label>
                    <input type="number" inputMode="decimal" min={0} max={100} placeholder="e.g. 80" value={targetSocPct} onChange={(e) => setTargetSocPct(e.target.value)}
                      className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }} />
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
                      Driving hours per day
                      <FieldTooltip text="How many hours per day you typically drive. Used to calculate how much charge you'll add per day." />
                    </label>
                    <input type="number" inputMode="decimal" step="0.5" placeholder="e.g. 3" value={drivingHoursPerDay} onChange={(e) => setDrivingHoursPerDay(e.target.value)}
                      className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }} />
                  </div>
                  <div>
                    <label className="flex items-center gap-1 text-xs mb-1.5" style={{ color: "var(--color-ink-muted)" }}>
                      Other DC loads (A)
                      <FieldTooltip text="Total amps drawn by other DC loads while driving — fridge, Starlink, lights, fans, etc." />
                      {loadsPrefilled && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>from rig</span>
                      )}
                    </label>
                    <input type="number" inputMode="decimal" placeholder="e.g. 15" value={otherDCLoadsA} onChange={(e) => { setOtherDCLoadsA(e.target.value); setLoadsPrefilled(false); }}
                      className="w-full rounded-lg px-3 py-2 text-sm focus:outline-none border"
                      style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)", color: "var(--color-ink)" }} />
                    {activeRig && (
                      <div className="flex items-center gap-1 mt-1.5">
                        <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>DC loads from rig</span>
                        <button
                          onClick={() => {
                            const profiles = loadAllLoadProfiles();
                            const lp = profiles.find((p) => p.setupId === activeRig.id);
                            const dcLoads = lp?.dcLoads?.filter((l) => l.enabled) ?? [];
                            const totalDcW = dcLoads.reduce((sum, l) => sum + l.watts * l.hoursPerDay * l.qty, 0);
                            const dcAmps = Math.round(totalDcW / (systemVoltage || 12));
                            if (dcAmps > 0) {
                              setOtherDCLoadsA(String(dcAmps));
                              setLoadsPrefilled(true);
                            }
                          }}
                          className="text-[9px] font-bold px-1.5 py-0.5 rounded-full cursor-pointer"
                          style={{ background: "color-mix(in srgb, var(--color-primary) 10%, transparent)", color: "var(--color-primary)" }}
                        >
                          <i className="ri-refresh-line text-[8px] mr-0.5" />refresh
                        </button>
                      </div>
                    )}
                  </div>
                </div>
                <div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <div className={`w-10 h-5 rounded-full transition-colors relative ${wantSolarInput ? "" : ""}`}
                      style={{ background: wantSolarInput ? "var(--color-primary)" : "var(--color-surface-muted)" }}
                      onClick={() => setWantSolarInput((v) => !v)}>
                      <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-transform ${wantSolarInput ? "translate-x-5" : "translate-x-0.5"}`} />
                    </div>
                    <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>I also want solar input (dual-input charger)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Right — results */}
            <div className="space-y-4">
              {result ? (
                <>
                  {/* Main result */}
                  <div className="rounded-2xl border p-5" style={result.issues.length > 0
                    ? { background: "color-mix(in srgb, var(--color-danger) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 20%, transparent)" }
                    : result.warnings.length > 0
                    ? { background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 20%, transparent)" }
                    : { background: "color-mix(in srgb, var(--color-success) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: result.issues.length > 0 ? "color-mix(in srgb, var(--color-danger) 12%, transparent)" : "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                        <i className={`text-xl ${result.issues.length > 0 ? "ri-error-warning-line" : "ri-checkbox-circle-line"}`} style={{ color: result.issues.length > 0 ? "var(--color-danger)" : "var(--color-success)" }} />
                      </div>
                      <div>
                        <p className="text-lg font-extrabold" style={{ color: result.issues.length > 0 ? "var(--color-danger)" : "var(--color-success)" }}>
                          {existingDcdc ? "Sizing check" : "Recommended"}: <span className="text-2xl">{result.recommendedSizeA}A</span> DC-DC
                        </p>
                        <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                          ~{result.dailyChargeAh.toFixed(0)}Ah per {drivingHoursPerDay}h drive
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-3">
                      {[
                        { label: "Charger Output", value: fmtA(result.recommendedSizeA), highlight: true },
                        { label: "Daily Charge", value: `${result.dailyChargeAh.toFixed(0)}Ah`, highlight: false },
                        { label: "Time to SOC target", value: `${result.timeToChargeHours.toFixed(1)}h driving`, highlight: false },
                        { label: "Chemistry", value: batteryChemistry === "lifepo4" ? "LiFePO4" : "AGM", highlight: false },
                      ].map(({ label, value, highlight }) => (
                        <div key={label} className="rounded-xl px-3 py-2.5 border" style={highlight
                          ? { background: "color-mix(in srgb, var(--color-primary) 8%, transparent)", borderColor: "color-mix(in srgb, var(--color-primary) 25%, transparent)" }
                          : { background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                          <p className="text-[9px] uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>{label}</p>
                          <p className="text-sm font-bold mt-0.5" style={{ color: highlight ? "var(--color-primary)" : "var(--color-ink)" }}>{value}</p>
                        </div>
                      ))}
                    </div>

                    {/* Alternator headroom bar */}
                    <div className="border-t pt-3 mb-3" style={{ borderColor: "var(--color-surface-border)" }}>
                      <p className="text-[9px] uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Alternator load</p>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
                          <div className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.min(100, result.alternatorLoadPct + (result.recommendedSizeA / parseFloat(alternatorAmps || "80") * 100))}%`,
                              background: (result.alternatorLoadPct + result.recommendedSizeA / parseFloat(alternatorAmps || "80") * 100) > 80 ? "var(--color-danger)" : "var(--color-success)"
                            }} />
                        </div>
                        <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>
                          {Math.round(result.alternatorLoadPct + (result.recommendedSizeA / parseFloat(alternatorAmps || "80") * 100))}%
                        </span>
                      </div>
                      <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                        Other loads: {otherDCLoadsA}A + DC-DC: {result.recommendedSizeA}A = {parseFloat(otherDCLoadsA || "0") + result.recommendedSizeA}A of {alternatorAmps}A alternator
                      </p>
                    </div>
                  </div>

                  {/* Issues */}
                  {result.issues.map((issue, i) => (
                    <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 border" style={{ background: "color-mix(in srgb, var(--color-danger) 4%, transparent)", borderColor: "color-mix(in srgb, var(--color-danger) 18%, transparent)" }}>
                      <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
                      <p className="text-xs leading-relaxed" style={{ color: "var(--color-danger)" }}>{issue}</p>
                    </div>
                  ))}

                  {/* Warnings */}
                  {result.warnings.map((w, i) => (
                    <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 border" style={{ background: "color-mix(in srgb, var(--color-warning) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-warning) 18%, transparent)" }}>
                      <i className="ri-alert-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                      <p className="text-xs leading-relaxed" style={{ color: "var(--color-warning)" }}>{w}</p>
                    </div>
                  ))}

                  {/* Tips */}
                  {result.tips.map((t, i) => (
                    <div key={i} className="flex items-start gap-2.5 rounded-xl px-4 py-3 border" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                      <i className="ri-lightbulb-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-ink-faint)" }} />
                      <p className="text-xs leading-relaxed italic" style={{ color: "var(--color-ink-muted)" }}>{t}</p>
                    </div>
                  ))}

                  {/* Recommended models */}
                  {result.recommendedModels.length > 0 && (
                    <div className="border rounded-2xl p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                      <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
                        {existingDcdc && Number((existingDcdc as Record<string, unknown>).outputA ?? 0) >= result.recommendedSizeA
                          ? "Your Charger Covers This"
                          : existingDcdc
                          ? "Alternative Models"
                          : "Recommended DC-DC Chargers"}
                      </p>
                      {existingDcdc && Number((existingDcdc as Record<string, unknown>).outputA ?? 0) >= result.recommendedSizeA ? (
                        <div className="flex items-start gap-2.5 px-3 py-3 rounded-xl" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 15%, transparent)" }}>
                          <i className="ri-check-double-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-success)" }} />
                          <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                            Your <strong style={{ color: "var(--color-ink)" }}>{String((existingDcdc as Record<string, unknown>).brand ?? "")} {String((existingDcdc as Record<string, unknown>).model ?? "")} ({String((existingDcdc as Record<string, unknown>).outputA ?? "?")}A)</strong> already covers the {result.recommendedSizeA}A you need. No upgrade necessary.
                          </p>
                        </div>
                      ) : (
                        <div className="space-y-3">
                        {result.recommendedModels.map((m, i) => (
                          <div key={i} className="rounded-xl border p-3.5"
                            style={i === 0 ? { background: "color-mix(in srgb, var(--color-primary) 4%, transparent)", borderColor: "color-mix(in srgb, var(--color-primary) 20%, transparent)" } : { background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                  {i === 0 && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-primary) 12%, transparent)", color: "var(--color-primary)", border: "1px solid color-mix(in srgb, var(--color-primary) 22%, transparent)" }}>TOP PICK</span>}
                                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border" style={m.tier === "premium"
                                    ? { background: "color-mix(in srgb, var(--color-primary) 8%, transparent)", color: "var(--color-primary)", borderColor: "color-mix(in srgb, var(--color-primary) 15%, transparent)" }
                                    : m.tier === "mid"
                                    ? { background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)", borderColor: "color-mix(in srgb, var(--color-success) 15%, transparent)" }
                                    : { background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", borderColor: "var(--color-surface-border)" }}>
                                    {m.tier === "premium" ? "Premium" : m.tier === "mid" ? "Mid-Range" : "Budget"}
                                  </span>
                                  {m.hasSolar && <span className="text-[9px] px-1.5 py-0.5 rounded-full border" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", color: "var(--color-warning)", borderColor: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>Solar Input</span>}
                                </div>
                                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{m.brand} {m.model}</p>
                                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{m.notes}</p>
                              </div>
                              <div className="text-right flex-shrink-0">
                                <p className="text-xs font-bold" style={{ color: "var(--color-success)" }}>{m.price}</p>
                                <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>{m.outputA}A output</p>
                              </div>
                            </div>
                          </div>
                        ))}
                        </div>
                      )}
                    </div>
                  )}

                  {existingDcdc && (
                    <div className="rounded-2xl border p-5" style={{ background: "color-mix(in srgb, var(--color-success) 5%, transparent)", borderColor: "color-mix(in srgb, var(--color-success) 20%, transparent)" }}>
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
                          <i className="ri-check-double-line text-lg" style={{ color: "var(--color-success)" }} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-extrabold mb-0.5" style={{ color: "var(--color-success)" }}>
                            DC-DC charger already logged
                          </p>
                          <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                            Your rig has a <strong style={{ color: "var(--color-ink)" }}>{String((existingDcdc as Record<string, unknown>).brand ?? "")} {String((existingDcdc as Record<string, unknown>).model ?? "")} ({String((existingDcdc as Record<string, unknown>).outputA ?? "?")}A)</strong>.
                            {result && result.recommendedSizeA > 0 ? (
                              <> Based on your inputs, you need ~{result.recommendedSizeA}A — your existing charger {Number((existingDcdc as Record<string, unknown>).outputA ?? 0) >= result.recommendedSizeA ? "covers this comfortably." : "may be undersized — check the sizing below."}</>
                            ) : (
                              <> Enter your driving and load details to check if it&apos;s correctly sized.</>
                            )}
                          </p>
                          <div className="flex items-center gap-2 mt-2">
                            <Link to="/rig-hub?tab=components" className="text-[10px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-success)" }}>
                              <i className="ri-cpu-line text-[9px] mr-1" />View in Components
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-16 border rounded-2xl" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
                  {!activeRig ? (
                    <>
                      <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4 border" style={{ background: "color-mix(in srgb, var(--color-primary) 6%, transparent)", borderColor: "color-mix(in srgb, var(--color-primary) 15%, transparent)" }}>
                        <i className="ri-truck-line text-2xl" style={{ color: "var(--color-primary)" }} />
                      </div>
                      <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Start your rig first</p>
                      <p className="text-xs max-w-xs mx-auto mb-4" style={{ color: "var(--color-ink-muted)" }}>
                        Create or select a rig to pre-fill this tool with your alternator, battery, and load data.
                      </p>
                      <div className="flex items-center justify-center gap-3">
                        <Link to="/new-rig" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-primary)" }}>
                          <i className="ri-add-line" /> Create Rig
                        </Link>
                        <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>or enter values manually</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4 border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                        <i className="ri-battery-charge-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
                      </div>
                      <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Enter your battery and alternator details to see the DC-DC sizing result</p>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Education footer */}
          <div className="mt-8 border rounded-2xl p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <p className="text-xs font-bold uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>DC-DC charger rules</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { icon: "ri-car-line", text: "A DC-DC charger (DCDC) is a must for LiFePO4 batteries — a simple VSR (voltage sensitive relay) won't charge lithium properly and can damage the battery." },
                { icon: "ri-battery-charge-line", text: "Size the DC-DC to 70% of alternator headroom — never load the alternator above 80% continuously or it will overheat." },
                { icon: "ri-sun-line", text: "Dual-input DC-DC chargers (Redarc BCDC, Renogy DCC) accept both alternator and solar — one device, two charge sources, one cable run to the battery." },
                { icon: "ri-shield-check-line", text: "Always fuse both the input (at the starter battery) and output (at the house battery) of the DC-DC charger. Use the Cable & Fuse Checker for correct cable sizes." },
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-2.5">
                  <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
                    <i className={`${item.icon} text-[10px]`} style={{ color: "var(--color-primary)" }} />
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 md:px-6 pb-8 flex flex-col gap-4">
          <CalculatorStatusBanner
            featureId="dcdc-sizer-calculator"
            featureLabel="DC-DC Charger Sizer"
            calculatorInput={{ systemVoltage, batteryAh: parseFloat(batteryAh) || 0, alternatorAmps: parseFloat(alternatorAmps) || 0 }}
            calculatorOutput={result ? { recommendedSizeA: result.recommendedSizeA, dailyChargeAh: result.dailyChargeAh } : undefined}
            resultSummary={resultSummary}
            writeBack={result ? {
              component: "dcdc",
              payload: {
                brand: result.recommendedModels[0]?.brand ?? "",
                model: result.recommendedModels[0]?.model ?? "",
                outputA: result.recommendedSizeA,
                hasSolar: wantSolarInput,
              },
              description: `DC-DC ${result.recommendedSizeA}A`,
            } : undefined}
          />
          <RelatedToolsStrip currentTool="dcdc-sizer" relatedKeys={["cable-checker", "battery-bank", "component-wizard", "lithium-upgrade"]} />
        </div>
      </div>
    </PageShell>
  );
}
