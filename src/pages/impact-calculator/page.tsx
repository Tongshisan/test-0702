import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import StepNav from "@/components/feature/StepNav";
import SystemContextBanner, { type SystemContext } from "@/components/feature/SystemContextBanner";
import {
  loadAllSystems, getActiveSystemId, getLocationProfilesForSystem,
  SYSTEM_TYPE_META, OffGridSystem, LocationProfile,
} from "@/lib/systemData";
import { loadAllLoadProfiles, SavedLoadProfile } from "@/pages/rig-hub/loads/data";

// ── Types ─────────────────────────────────────────────────────────────────────
type ScenarioType = "add-load" | "add-panels" | "add-battery" | "add-dcdc" | "upgrade-battery";

interface ScenarioResult {
  label: string;
  before: number;
  after: number;
  unit: string;
  delta: number;
  status: "better" | "worse" | "neutral";
  note: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function fmtWh(wh: number) {
  return wh >= 1000 ? `${(wh / 1000).toFixed(2)} kWh` : `${Math.round(wh)} Wh`;
}

function fmtAh(ah: number) {
  return `${Math.round(ah)} Ah`;
}

// ── Impact Calculator ─────────────────────────────────────────────────────────
export default function ImpactCalculatorPage() {
  const navigate = useNavigate();
  const [systems] = useState(() => loadAllSystems());
  const [activeSystemId, setActiveSystemIdState] = useState<string | null>(() => getActiveSystemId() ?? systems[0]?.id ?? null);
  const [systemBannerApplied, setSystemBannerApplied] = useState(false);

  const handleUseSystemFromBanner = (ctx: SystemContext) => {
    setActiveSystemIdState(ctx.systemId);
    setSystemBannerApplied(true);
  };
  const [scenario, setScenario] = useState<ScenarioType>("add-panels");

  // Scenario inputs
  const [addLoadWatts, setAddLoadWatts] = useState(50);
  const [addLoadHours, setAddLoadHours] = useState(4);
  const [addPanelWatts, setAddPanelWatts] = useState(200);
  const [addBatteryAh, setAddBatteryAh] = useState(100);
  const [addDcdcAmps, setAddDcdcAmps] = useState(40);
  const [upgradeBatteryAh, setUpgradeBatteryAh] = useState(200);
  const [upgradeBatteryChemistry, setUpgradeBatteryChemistry] = useState<"lifepo4" | "agm">("lifepo4");

  const activeSystem: OffGridSystem | null = systems.find((s) => s.id === activeSystemId) ?? systems[0] ?? null;
  const locationProfiles: LocationProfile[] = activeSystem ? getLocationProfilesForSystem(activeSystem.id) : [];
  const activeProfile = locationProfiles.find((p) => p.id === activeSystem?.activeLocationProfileId) ?? locationProfiles[0] ?? null;

  const loadProfiles: SavedLoadProfile[] = loadAllLoadProfiles();
  const activeLoadProfile = loadProfiles.find((p) => p.setupId === activeSystemId) ?? null;

  const voltage = activeSystem?.voltage ?? 12;
  const sunHours = activeProfile?.avgSunHours ?? 4;
  const autonomyDays = activeProfile?.autonomyDays ?? 2;

  const dcWh = activeLoadProfile?.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
  const acWh = activeLoadProfile?.acLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
  const totalWh = dcWh + acWh;

  const ec = activeSystem?.existingComponents;
  const existingPanelW = ec?.panels ? ec.panels.watts * ec.panels.qty : 0;
  const existingBatteryAh = ec?.battery ? ec.battery.ah * ec.battery.qty : 0;
  const existingBatteryChemistry = ec?.battery?.chemistry ?? "lifepo4";
  const existingDodPct = existingBatteryChemistry === "lifepo4" ? 0.9 : 0.5;
  const existingUsableWh = existingBatteryAh * voltage * existingDodPct;
  const existingDailyYield = existingPanelW * sunHours * 0.8;
  const existingAutonomyActual = totalWh > 0 ? existingUsableWh / totalWh : 0;

  // ── Compute scenario results ──────────────────────────────────────────────
  const results: ScenarioResult[] = useMemo(() => {
    switch (scenario) {
      case "add-load": {
        const addedWh = addLoadWatts * addLoadHours;
        const newTotalWh = totalWh + addedWh;
        const newAutonomy = existingUsableWh > 0 ? existingUsableWh / newTotalWh : 0;
        const newSolarCoverage = newTotalWh > 0 ? (existingDailyYield / newTotalWh) * 100 : 0;
        const oldSolarCoverage = totalWh > 0 ? (existingDailyYield / totalWh) * 100 : 0;
        const requiredExtraPanels = Math.ceil(addedWh / (sunHours * 0.8));
        return [
          {
            label: "Daily energy demand",
            before: totalWh, after: newTotalWh, unit: "Wh/day",
            delta: addedWh, status: "worse",
            note: `+${Math.round(addedWh)}Wh/day added`,
          },
          {
            label: "Battery autonomy",
            before: existingAutonomyActual, after: newAutonomy, unit: "days",
            delta: newAutonomy - existingAutonomyActual, status: newAutonomy < existingAutonomyActual ? "worse" : "neutral",
            note: existingBatteryAh > 0 ? `${newAutonomy.toFixed(1)} days with existing battery` : "No battery entered",
          },
          {
            label: "Solar coverage",
            before: oldSolarCoverage, after: newSolarCoverage, unit: "%",
            delta: newSolarCoverage - oldSolarCoverage, status: newSolarCoverage < oldSolarCoverage ? "worse" : "neutral",
            note: existingPanelW > 0 ? `Need ~${requiredExtraPanels}W extra panels to maintain coverage` : "No panels entered",
          },
        ];
      }
      case "add-panels": {
        const newPanelW = existingPanelW + addPanelWatts;
        const newDailyYield = newPanelW * sunHours * 0.8;
        const oldCoverage = totalWh > 0 ? (existingDailyYield / totalWh) * 100 : 0;
        const newCoverage = totalWh > 0 ? (newDailyYield / totalWh) * 100 : 0;
        const surplusWh = newDailyYield - totalWh;
        return [
          {
            label: "Daily solar yield",
            before: existingDailyYield, after: newDailyYield, unit: "Wh/day",
            delta: addPanelWatts * sunHours * 0.8, status: "better",
            note: `${Math.round(newDailyYield)}Wh/day from ${newPanelW}W total`,
          },
          {
            label: "Solar coverage",
            before: oldCoverage, after: newCoverage, unit: "%",
            delta: newCoverage - oldCoverage, status: "better",
            note: surplusWh > 0 ? `${fmtWh(surplusWh)} daily surplus` : `Still ${fmtWh(Math.abs(surplusWh))} short`,
          },
          {
            label: "Required MPPT current",
            before: existingPanelW / voltage * 1.25, after: newPanelW / voltage * 1.25, unit: "A",
            delta: (addPanelWatts / voltage) * 1.25, status: "neutral",
            note: `Check your MPPT can handle ${Math.ceil(newPanelW / voltage * 1.25)}A`,
          },
        ];
      }
      case "add-battery": {
        const newAh = existingBatteryAh + addBatteryAh;
        const newUsableWh = newAh * voltage * existingDodPct;
        const newAutonomy = totalWh > 0 ? newUsableWh / totalWh : 0;
        const oldAutonomy = totalWh > 0 ? existingUsableWh / totalWh : 0;
        return [
          {
            label: "Total battery capacity",
            before: existingBatteryAh, after: newAh, unit: "Ah",
            delta: addBatteryAh, status: "better",
            note: `${fmtAh(newAh)} total · ${fmtWh(newUsableWh)} usable`,
          },
          {
            label: "Battery autonomy",
            before: oldAutonomy, after: newAutonomy, unit: "days",
            delta: newAutonomy - oldAutonomy, status: "better",
            note: `${newAutonomy.toFixed(1)} days without solar`,
          },
          {
            label: "Required MPPT current",
            before: existingPanelW / voltage * 1.25, after: existingPanelW / voltage * 1.25, unit: "A",
            delta: 0, status: "neutral",
            note: "Panel array unchanged — MPPT sizing unaffected",
          },
        ];
      }
      case "add-dcdc": {
        const dcdcDailyWh = addDcdcAmps * voltage * 3; // assume 3h driving
        const newDailyYield = existingDailyYield + dcdcDailyWh;
        const oldCoverage = totalWh > 0 ? (existingDailyYield / totalWh) * 100 : 0;
        const newCoverage = totalWh > 0 ? (newDailyYield / totalWh) * 100 : 0;
        return [
          {
            label: "Daily charging yield",
            before: existingDailyYield, after: newDailyYield, unit: "Wh/day",
            delta: dcdcDailyWh, status: "better",
            note: `+${fmtWh(dcdcDailyWh)}/day from ${addDcdcAmps}A DC-DC (3h driving)`,
          },
          {
            label: "Total coverage",
            before: oldCoverage, after: newCoverage, unit: "%",
            delta: newCoverage - oldCoverage, status: "better",
            note: `Solar + alternator combined`,
          },
          {
            label: "Alternator load",
            before: 0, after: addDcdcAmps * voltage, unit: "W",
            delta: addDcdcAmps * voltage, status: "neutral",
            note: `Check alternator can handle ${addDcdcAmps * voltage}W extra load`,
          },
        ];
      }
      case "upgrade-battery": {
        const newDod = upgradeBatteryChemistry === "lifepo4" ? 0.9 : 0.5;
        const newUsableWh = upgradeBatteryAh * voltage * newDod;
        const newAutonomy = totalWh > 0 ? newUsableWh / totalWh : 0;
        const oldAutonomy = totalWh > 0 ? existingUsableWh / totalWh : 0;
        const weightSaving = upgradeBatteryChemistry === "lifepo4" ? Math.round(upgradeBatteryAh * 0.006 * 100) / 100 : 0;
        return [
          {
            label: "Usable capacity",
            before: existingUsableWh, after: newUsableWh, unit: "Wh",
            delta: newUsableWh - existingUsableWh, status: newUsableWh > existingUsableWh ? "better" : "worse",
            note: `${Math.round(newDod * 100)}% DoD · ${fmtWh(newUsableWh)} usable`,
          },
          {
            label: "Battery autonomy",
            before: oldAutonomy, after: newAutonomy, unit: "days",
            delta: newAutonomy - oldAutonomy, status: newAutonomy > oldAutonomy ? "better" : "worse",
            note: `${newAutonomy.toFixed(1)} days without solar`,
          },
          {
            label: "Estimated weight saving",
            before: 0, after: weightSaving, unit: "kg",
            delta: weightSaving, status: weightSaving > 0 ? "better" : "neutral",
            note: upgradeBatteryChemistry === "lifepo4" ? `~${weightSaving}kg lighter than equivalent AGM` : "Similar weight to existing",
          },
        ];
      }
      default:
        return [];
    }
  }, [scenario, addLoadWatts, addLoadHours, addPanelWatts, addBatteryAh, addDcdcAmps, upgradeBatteryAh, upgradeBatteryChemistry, totalWh, existingUsableWh, existingDailyYield, existingPanelW, existingBatteryAh, existingAutonomyActual, voltage, sunHours, existingDodPct]);

  const meta = activeSystem ? SYSTEM_TYPE_META[activeSystem.type] : null;

  const SCENARIOS: { id: ScenarioType; label: string; icon: string; desc: string; color: string }[] = [
    { id: "add-panels", label: "Add Solar Panels", icon: "ri-sun-line", desc: "What if I add more panels?", color: "#eab308" },
    { id: "add-battery", label: "Add Battery Capacity", icon: "ri-battery-2-charge-line", desc: "What if I add more battery?", color: "var(--color-success)" },
    { id: "add-load", label: "Add a New Load", icon: "ri-plug-2-line", desc: "What if I add a new appliance?", color: "var(--color-warning)" },
    { id: "add-dcdc", label: "Add DC-DC Charger", icon: "ri-car-line", desc: "What if I add alternator charging?", color: "#38bdf8" },
    { id: "upgrade-battery", label: "Upgrade Battery", icon: "ri-arrow-up-circle-line", desc: "What if I switch chemistry or size?", color: "#a78bfa" },
  ];

  const activeSystemObj = systems.find((s) => s.id === activeSystemId) ?? null;

  return (
    <PageShell
      seoTitle="What If? Off-Grid Solar Impact Calculator — Scenario Modelling"
      seoDescription="See the instant impact of adding panels, batteries, loads, or a DC-DC charger on your off-grid system. Model scenarios and understand how changes affect autonomy and solar coverage."
      seoKeywords="off-grid solar impact calculator, solar system scenario modelling, what if solar calculator, off-grid system optimisation"
    >
      <StepNav
          currentStep={1}
          hasSetup={systems.length > 0}
          hasLoads={true}
          hasLocation={true}
          activeSetupName={activeSystemObj?.name ?? null}
          activeSetupColor={activeSystemObj?.color ?? "var(--color-warning)"}
          activeSystemId={activeSystemId}
        />
        <div className="max-w-5xl mx-auto px-6 py-8">
          <SystemContextBanner
            prefillFields={["voltage", "battery", "panels", "loads", "sunHours"]}
            onUseSystem={handleUseSystemFromBanner}
            onStartFresh={() => setSystemBannerApplied(false)}
            applied={systemBannerApplied}
            applyLabel="Use this system"
            accentColor="var(--color-warning)"
          />
          <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6">
            {/* Left: System selector + scenario picker + inputs */}
            <div className="flex flex-col gap-4">
              {/* System selector */}
              <div className="border rounded-2xl p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>System</p>
                {systems.length === 0 ? (
                  <div className="text-center py-4">
                    <p className="text-xs mb-2" style={{ color: "#7a8a7c" }}>No systems yet</p>
                    <button onClick={() => navigate("/rigs")} className="text-xs font-semibold text-[#f97316] cursor-pointer whitespace-nowrap">Create a system →</button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1.5">
                    {systems.map((sys) => {
                      const m = SYSTEM_TYPE_META[sys.type];
                      const isActive = sys.id === activeSystemId;
                      return (
                        <button
                          key={sys.id}
                          onClick={() => setActiveSystemIdState(sys.id)}
                          className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
                          style={isActive
                            ? { backgroundColor: `${m.color}12`, borderColor: `${m.color}40` }
                            : { backgroundColor: "#faf8f4", borderColor: "#e0dbd0" }
                          }
                        >
                          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${m.color}18` }}>
                            <i className={`${m.icon} text-sm`} style={{ color: m.color }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{sys.name}</p>
                            <p className="text-[9px]" style={{ color: "#7a8a7c" }}>{sys.voltage}V</p>
                          </div>
                          {isActive && <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: m.color }} />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Context summary */}
              {activeSystem && (
                <div className="border rounded-2xl p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                  <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Current State</p>
                  <div className="flex flex-col gap-2">
                    {[
                      { icon: "ri-sun-line", label: "Sun hours", value: sunHours ? `${sunHours}h/day` : "Not set", color: "#eab308" },
                      { icon: "ri-battery-2-charge-line", label: "Battery", value: existingBatteryAh > 0 ? fmtAh(existingBatteryAh) : "Not entered", color: "var(--color-success)" },
                      { icon: "ri-sun-line", label: "Panels", value: existingPanelW > 0 ? `${existingPanelW}W` : "Not entered", color: "var(--color-warning)" },
                      { icon: "ri-plug-2-line", label: "Daily loads", value: totalWh > 0 ? fmtWh(totalWh) : "No loads", color: "#38bdf8" },
                      { icon: "ri-battery-charge-line", label: "Autonomy target", value: `${autonomyDays} days`, color: "#a78bfa" },
                    ].map((item) => (
                      <div key={item.label} className="flex items-center gap-2">
                        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0">
                          <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
                        </div>
                        <span className="text-[10px] flex-1" style={{ color: "#7a8a7c" }}>{item.label}</span>
                        <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink)" }}>{item.value}</span>
                      </div>
                    ))}
                  </div>
                  {(existingBatteryAh === 0 || existingPanelW === 0) && (
                    <button
                      onClick={() => navigate("/rigs")}
                      className="mt-3 w-full text-[10px] font-semibold rounded-lg py-2 hover:bg-[#f97316]/15 transition-colors cursor-pointer whitespace-nowrap"
                      style={{ color: "var(--color-warning)", borderColor: "rgba(249,115,22,0.25)", background: "rgba(249,115,22,0.06)" }}
                    >
                      Enter existing equipment in My Systems →
                    </button>
                  )}
                </div>
              )}

              {/* Scenario picker */}
              <div className="border rounded-2xl p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Scenario</p>
                <div className="flex flex-col gap-1.5">
                  {SCENARIOS.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setScenario(s.id)}
                      className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl border transition-all cursor-pointer text-left"
                      style={scenario === s.id
                        ? { backgroundColor: `${s.color}12`, borderColor: `${s.color}40` }
                        : { backgroundColor: "#faf8f4", borderColor: "#e0dbd0" }
                      }
                    >
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${s.color}18` }}>
                        <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{s.label}</p>
                        <p className="text-[9px]" style={{ color: "#7a8a7c" }}>{s.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Scenario inputs */}
              <div className="border rounded-2xl p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>Parameters</p>
                {scenario === "add-load" && (
                  <div className="flex flex-col gap-3">
                    <div>
                      <label className="block text-[10px] mb-1.5" style={{ color: "#7a8a7c" }}>Load watts</label>
                      <div className="flex items-center gap-2">
                        <input type="range" min={5} max={3000} step={5} value={addLoadWatts} onChange={(e) => setAddLoadWatts(Number(e.target.value))} className="flex-1 accent-[#f97316]" />
                        <span className="text-sm font-bold w-16 text-right" style={{ color: "var(--color-ink)" }}>{addLoadWatts}W</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] mb-1.5" style={{ color: "#7a8a7c" }}>Hours per day</label>
                      <div className="flex items-center gap-2">
                        <input type="range" min={0.25} max={24} step={0.25} value={addLoadHours} onChange={(e) => setAddLoadHours(Number(e.target.value))} className="flex-1 accent-[#f97316]" />
                        <span className="text-sm font-bold w-16 text-right" style={{ color: "var(--color-ink)" }}>{addLoadHours}h</span>
                      </div>
                    </div>
                    <div className="rounded-lg px-3 py-2 border" style={{ background: "rgba(249,115,22,0.06)", borderColor: "rgba(249,115,22,0.2)" }}>
                      <p className="text-[10px] text-[#f97316]">Daily energy: <strong>{Math.round(addLoadWatts * addLoadHours)}Wh</strong></p>
                    </div>
                  </div>
                )}
                {scenario === "add-panels" && (
                  <div>
                    <label className="block text-[10px] mb-1.5" style={{ color: "#7a8a7c" }}>Panels to add (total watts)</label>
                    <div className="flex items-center gap-2">
                      <input type="range" min={50} max={2000} step={50} value={addPanelWatts} onChange={(e) => setAddPanelWatts(Number(e.target.value))} className="flex-1 accent-[#eab308]" />
                      <span className="text-sm font-bold w-16 text-right" style={{ color: "var(--color-ink)" }}>{addPanelWatts}W</span>
                    </div>
                    <p className="text-[10px] mt-1.5" style={{ color: "#a0a89e" }}>e.g. 2× 100W panels = 200W</p>
                  </div>
                )}
                {scenario === "add-battery" && (
                  <div>
                    <label className="block text-[10px] mb-1.5" style={{ color: "#7a8a7c" }}>Battery to add (Ah)</label>
                    <div className="flex items-center gap-2">
                      <input type="range" min={20} max={600} step={10} value={addBatteryAh} onChange={(e) => setAddBatteryAh(Number(e.target.value))} className="flex-1 accent-[#22c55e]" />
                      <span className="text-sm font-bold w-16 text-right" style={{ color: "var(--color-ink)" }}>{addBatteryAh}Ah</span>
                    </div>
                  </div>
                )}
                {scenario === "add-dcdc" && (
                  <div>
                    <label className="block text-[10px] mb-1.5" style={{ color: "#7a8a7c" }}>DC-DC charger output (A)</label>
                    <div className="flex items-center gap-2">
                      <input type="range" min={10} max={60} step={5} value={addDcdcAmps} onChange={(e) => setAddDcdcAmps(Number(e.target.value))} className="flex-1 accent-[#38bdf8]" />
                      <span className="text-sm font-bold w-16 text-right" style={{ color: "var(--color-ink)" }}>{addDcdcAmps}A</span>
                    </div>
                    <p className="text-[10px] mt-1.5" style={{ color: "#a0a89e" }}>Common sizes: 20A, 40A, 60A</p>
                  </div>
                )}
                {scenario === "upgrade-battery" && (
                  <div className="flex flex-col gap-3">
                    <div>
                      <label className="block text-[10px] mb-1.5" style={{ color: "#7a8a7c" }}>New battery size (Ah)</label>
                      <div className="flex items-center gap-2">
                        <input type="range" min={50} max={800} step={10} value={upgradeBatteryAh} onChange={(e) => setUpgradeBatteryAh(Number(e.target.value))} className="flex-1 accent-[#a78bfa]" />
                        <span className="text-sm font-bold w-16 text-right" style={{ color: "var(--color-ink)" }}>{upgradeBatteryAh}Ah</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[10px] mb-2" style={{ color: "#7a8a7c" }}>Chemistry</label>
                      <div className="flex gap-2">
                        {(["lifepo4", "agm"] as const).map((c) => (
                          <button
                            key={c}
                            onClick={() => setUpgradeBatteryChemistry(c)}
                            className="flex-1 py-2 rounded-lg border text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
                            style={upgradeBatteryChemistry === c
                              ? { backgroundColor: "#a78bfa20", borderColor: "#a78bfa50", color: "#a78bfa" }
                              : { backgroundColor: "#faf8f4", borderColor: "#e0dbd0", color: "#7a8a7c" }
                            }
                          >
                            {c === "lifepo4" ? "LiFePO4" : "AGM"}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Results */}
            <div className="flex flex-col gap-4">
              {/* Scenario header */}
              <div className="border rounded-2xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <div className="flex items-center gap-3 mb-4">
                  {(() => {
                    const s = SCENARIOS.find((s) => s.id === scenario)!;
                    return (
                      <>
                        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ backgroundColor: `${s.color}15` }}>
                          <i className={`${s.icon} text-lg`} style={{ color: s.color }} />
                        </div>
                        <div>
                          <h2 className="text-base font-bold" style={{ color: "var(--color-ink)" }}>{s.label}</h2>
                          <p className="text-xs" style={{ color: "#7a8a7c" }}>{s.desc}</p>
                        </div>
                      </>
                    );
                  })()}
                </div>

                {/* Results grid */}
                <div className="grid grid-cols-1 gap-3">
                  {results.map((r) => {
                    const isPercent = r.unit === "%";
                    const isDays = r.unit === "days";
                    const fmt = (v: number) => {
                      if (r.unit === "Wh" || r.unit === "Wh/day") return fmtWh(v);
                      if (r.unit === "Ah") return fmtAh(v);
                      if (isPercent) return `${Math.round(v)}%`;
                      if (isDays) return `${v.toFixed(1)}d`;
                      if (r.unit === "A") return `${Math.round(v)}A`;
                      if (r.unit === "W") return `${Math.round(v)}W`;
                      if (r.unit === "kg") return `${v.toFixed(1)}kg`;
                      return `${Math.round(v)}`;
                    };
                    const statusColor = r.status === "better" ? "var(--color-success)" : r.status === "worse" ? "#ef4444" : "var(--color-warning)";
                    const deltaSign = r.delta > 0 ? "+" : "";
                    return (
                      <div key={r.label} className="border rounded-xl p-4" style={{ background: "#faf8f4", borderColor: "#e0dbd0" }}>
                        <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#a0a89e" }}>{r.label}</p>
                        <div className="flex items-end gap-4 mb-2">
                          <div className="flex-1">
                            <p className="text-[9px] mb-1" style={{ color: "#a0a89e" }}>Before</p>
                            <p className="text-xl font-black" style={{ color: "#7a8a7c" }}>{fmt(r.before)}</p>
                          </div>
                          <div className="flex items-center gap-2 pb-1">
                            <i className="ri-arrow-right-line text-sm" style={{ color: "#a0a89e" }} />
                          </div>
                          <div className="flex-1">
                            <p className="text-[9px] mb-1" style={{ color: "#a0a89e" }}>After</p>
                            <p className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{fmt(r.after)}</p>
                          </div>
                          <div className="flex-shrink-0 pb-1">
                            <span
                              className="text-sm font-bold px-2.5 py-1 rounded-full"
                              style={{ backgroundColor: `${statusColor}15`, color: statusColor }}
                            >
                              {deltaSign}{fmt(r.delta)}
                            </span>
                          </div>
                        </div>
                        {/* Progress bar */}
                        <div className="h-1.5 rounded-full overflow-hidden mb-2" style={{ background: "#e0dbd0" }}>
                          <div
                            className="h-full rounded-full transition-all duration-700"
                            style={{
                              width: `${Math.min(100, r.after > 0 ? (r.after / Math.max(r.before, r.after)) * 100 : 0)}%`,
                              backgroundColor: statusColor,
                            }}
                          />
                        </div>
                        <p className="text-[10px]" style={{ color: "#7a8a7c" }}>{r.note}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Recommendation */}
              <div className="border rounded-2xl p-5" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-5 h-5 flex items-center justify-center">
                    <i className="ri-lightbulb-line text-[#f97316] text-sm" />
                  </div>
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>What to do next</p>
                </div>
                <div className="flex flex-col gap-2">
                  {scenario === "add-panels" && (
                    <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>
                      Adding {addPanelWatts}W of panels will generate ~{fmtWh(addPanelWatts * sunHours * 0.8)}/day extra.
                      {existingPanelW + addPanelWatts > 0 && ` Check your MPPT can handle ${Math.ceil((existingPanelW + addPanelWatts) / voltage * 1.25)}A charge current.`}
                      {" "}Use the Component Wizard to find a compatible MPPT.
                    </p>
                  )}
                  {scenario === "add-battery" && (
                    <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>
                      Adding {addBatteryAh}Ah gives you {((existingBatteryAh + addBatteryAh) * voltage * existingDodPct / 1000).toFixed(1)}kWh usable.
                      Make sure your MPPT charge current is sufficient to charge the larger bank in one day.
                    </p>
                  )}
                  {scenario === "add-load" && (
                    <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>
                      Adding {addLoadWatts}W for {addLoadHours}h/day adds {Math.round(addLoadWatts * addLoadHours)}Wh to your daily demand.
                      {existingPanelW > 0 && ` You may need ~${Math.ceil(addLoadWatts * addLoadHours / (sunHours * 0.8))}W more panels to cover it.`}
                    </p>
                  )}
                  {scenario === "add-dcdc" && (
                    <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>
                      A {addDcdcAmps}A DC-DC charger adds ~{fmtWh(addDcdcAmps * voltage * 3)}/day from 3h driving.
                      Check your alternator can handle the extra {addDcdcAmps * voltage}W load — typically 50% of alternator output max.
                    </p>
                  )}
                  {scenario === "upgrade-battery" && (
                    <p className="text-xs leading-relaxed" style={{ color: "#5a6b5c" }}>
                      Upgrading to {upgradeBatteryAh}Ah {upgradeBatteryChemistry === "lifepo4" ? "LiFePO4" : "AGM"} gives {fmtWh(upgradeBatteryAh * voltage * (upgradeBatteryChemistry === "lifepo4" ? 0.9 : 0.5))} usable.
                      {upgradeBatteryChemistry === "lifepo4" && " LiFePO4 requires a compatible charger profile — check your MPPT and DC-DC settings."}
                    </p>
                  )}
                  <div className="flex gap-2 mt-2">
                    <button
                      onClick={() => navigate("/rigs")}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-warning)" }}
                    >
                      <i className="ri-stack-line text-xs" />
                      Open Component Wizard
                    </button>
                    <button
                      onClick={() => navigate("/rigs")}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors"
                      style={{ borderColor: "#e0dbd0", color: "#7a8a7c" }}
                    >
                      <i className="ri-settings-3-line text-xs" />
                      Update My Systems
                    </button>
                  </div>
                </div>
              </div>

              {/* No system warning */}
              {systems.length === 0 && (
                <div className="rounded-2xl p-5 text-center border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" style={{ background: "#fffbeb" }}>
                  <i className="ri-information-line text-[var(--color-warning)] text-2xl mb-2" />
                  <p className="text-sm font-semibold text-[var(--color-warning)] mb-1">No system configured</p>
                  <p className="text-xs mb-3 text-[var(--color-warning)]">Create a system in My Systems to get accurate impact calculations based on your actual setup.</p>
                  <button onClick={() => navigate("/rigs")} className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_80%,transparent)] transition-colors cursor-pointer whitespace-nowrap">
                    Create My First System
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
    </PageShell>
  );
}
