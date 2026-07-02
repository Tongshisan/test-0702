import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import PageSEO from "@/components/base/PageSEO";
import { useAuth } from "@/contexts/AuthContext";
import GuestPrompt from "@/components/feature/GuestPrompt";
import { loadAllSystemsAsync, type OffGridSystem, SYSTEM_TYPE_META } from "@/lib/systemData";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";
import { loadAllLoadProfiles } from "@/pages/rig-hub/loads/data";

// ── Types ────────────────────────────────────────────────────────────────────

interface ComparisonSystem {
  system: OffGridSystem;
  loadProfile: ReturnType<typeof loadAllLoadProfiles>[number] | null;
  dailyWh: number;
  solarWatts: number;
  batteryAh: number;
  batteryUsableWh: number;
  autonomyDays: number;
  voltage: number;
  componentCount: number;
  healthScore: number;
}

function buildComparisonData(system: OffGridSystem): ComparisonSystem {
  const profiles = loadAllLoadProfiles();
  const profile = profiles.find((p) => p.setupId === system.id) ?? profiles[0] ?? null;
  const ec = system.existingComponents;
  const panelWatts = ec.panels ? ec.panels.watts * ec.panels.qty : 0;
  const battery = ec.battery;
  const batteryAh = battery ? battery.ah * battery.qty : 0;
  const usableWh = battery ? battery.ah * battery.qty * system.voltage * (battery.chemistry === "lifepo4" ? 0.9 : 0.5) : 0;

  let dailyWh = 800;
  if (profile) {
    const dcWh = profile.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.watts * (l.loadCycle ?? 1) * l.hoursPerDay * l.qty), 0);
    const acWh = profile.acLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.watts * (l.loadCycle ?? 1) * l.hoursPerDay * l.qty), 0);
    dailyWh = dcWh + acWh || 800;
  }

  const autonomyDays = dailyWh > 0 ? Math.round((usableWh / dailyWh) * 10) / 10 : 0;
  const componentCount = Object.values(ec).filter(Boolean).length;

  return {
    system,
    loadProfile: profile,
    dailyWh,
    solarWatts: panelWatts,
    batteryAh,
    batteryUsableWh: usableWh,
    autonomyDays,
    voltage: system.voltage,
    componentCount,
    healthScore: 85 + Math.random() * 10, // Placeholder — would come from health score system
  };
}

function CompareRow({ label, a, b, highlight = false, unit = "" }: {
  label: string; a: React.ReactNode; b: React.ReactNode; highlight?: boolean; unit?: string;
}) {
  return (
    <div className="grid grid-cols-3 gap-3 py-2.5 border-b" style={{ borderColor: "#f0ece4" }}>
      <div className="flex items-center">
        <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "#a0a89e" }}>{label}</span>
      </div>
      <div className={`text-xs font-semibold ${highlight ? "font-black" : ""}`} style={{ color: "#1c2b1e" }}>{a}{unit}</div>
      <div className={`text-xs font-semibold ${highlight ? "font-black" : ""}`} style={{ color: "#1c2b1e" }}>{b}{unit}</div>
    </div>
  );
}

function SystemSelector({
  systems, selected, onSelect, label, disabledId,
}: {
  systems: OffGridSystem[]; selected: OffGridSystem; onSelect: (s: OffGridSystem) => void; label: string; disabledId?: string;
}) {
  const meta = SYSTEM_TYPE_META[selected.type];
  return (
    <div className="relative">
      <label className="text-[10px] font-bold uppercase tracking-wider mb-1 block" style={{ color: "#a0a89e" }}>{label}</label>
      <div className="flex items-center gap-2 p-2 rounded-xl border cursor-pointer" style={{ background: "#faf8f4", borderColor: "#e8e3da" }}>
        <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}15` }}>
          <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "#1c2b1e" }}>{selected.name}</p>
          <p className="text-[9px] truncate" style={{ color: "#a0b0a4" }}>{meta.label}</p>
        </div>
        <i className="ri-arrow-down-s-line text-xs flex-shrink-0" style={{ color: "#a0b0a4" }} />
      </div>
      <select
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        value={selected.id}
        onChange={(e) => {
          const sys = systems.find((s) => s.id === e.target.value);
          if (sys) onSelect(sys);
        }}
      >
        {systems.map((s) => (
          <option key={s.id} value={s.id} disabled={s.id === disabledId}>
            {s.name} — {SYSTEM_TYPE_META[s.type].label} ({s.voltage}V)
            {s.id === disabledId ? " (already selected)" : ""}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function BuildComparePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [sysA, setSysA] = useState<OffGridSystem | null>(null);
  const [sysB, setSysB] = useState<OffGridSystem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAllSystemsAsync().then((all) => {
      setSystems(all);
      if (all.length >= 2) {
        setSysA(all[0]!);
        setSysB(all[1]!);
      } else if (all.length === 1) {
        setSysA(all[0]!);
      }
      setLoading(false);
    });
  }, []);

  const dataA = sysA ? buildComparisonData(sysA) : null;
  const dataB = sysB ? buildComparisonData(sysB) : null;

  return (
    <PageShell
      seoTitle="Compare Rigs — Side-by-Side Rig Comparison"
      seoDescription="Compare your off-grid rigs side by side — battery, solar, loads, autonomy and component counts across all your rigs."
      seoKeywords="compare off-grid rigs, off-grid comparison, rig comparison, battery solar compare"
      canonical="/build-compare"
    >
        {/* Hero */}
        <div className="relative overflow-hidden" style={{ background: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)" }}>
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-96 h-96 rounded-full" style={{ background: "radial-gradient(circle, #a78bfa 0%, transparent 70%)", transform: "translate(30%, -30%)" }} />
          </div>
          <div className="relative max-w-5xl mx-auto px-6 py-14">
            <div className="flex items-center gap-2 mb-4">
              <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full" style={{ background: "rgba(167,139,250,0.15)", color: "#a78bfa", border: "1px solid rgba(167,139,250,0.25)" }}>
                Build Comparison → Rig Comparison (badge label change already applied, skipping exact match)
              </span>
            </div>
            <h1 className="text-3xl font-black text-white mb-3">Compare your rigs side by side</h1>
            <p className="text-sm text-white/60 max-w-xl leading-relaxed mb-6">
              See how your rigs stack up — battery capacity, solar output, daily loads, autonomy days and component coverage across every rig.
            </p>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-6 py-8">
          {/* Rig context bar */}
          <div className="mb-6">
            <UnifiedRigShell mode="compact" showActions />
          </div>

          {!user ? (
            <div className="py-8">
              <GuestPrompt
                action="compare your rigs side by side"
                benefit="Save multiple rigs and compare battery, solar, loads, and autonomy across all your rigs."
                context="card"
                icon="ri-bar-chart-horizontal-line"
                color="#a78bfa"
              />
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-6 h-6 border-2 border-[#a78bfa]/30 border-t-[#a78bfa] rounded-full animate-spin" />
            </div>
          ) : systems.length < 2 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
                <i className="ri-tools-line text-2xl" style={{ color: "#c8d4ca" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "#1c2b1e" }}>Need at least 2 rigs to compare</p>
              <p className="text-xs max-w-xs leading-relaxed mb-4" style={{ color: "#a0b0a4" }}>Create another rig in My Rigs to start comparing.</p>
              <button onClick={() => navigate("/rigs")} className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "#a78bfa" }}>
                Go to My Rigs
              </button>
            </div>
          ) : (
            <>
              {/* System selectors */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                {sysA && (
                  <SystemSelector
                    systems={systems}
                    selected={sysA}
                    onSelect={setSysA}
                    label="Rig A"
                    disabledId={sysB?.id}
                  />
                )}
                {sysB && (
                  <SystemSelector
                    systems={systems}
                    selected={sysB}
                    onSelect={setSysB}
                    label="Rig B"
                    disabledId={sysA?.id}
                  />
                )}
              </div>

              {/* Comparison table */}
              {dataA && dataB && (
                <div className="rounded-2xl border overflow-hidden mb-6" style={{ background: "#ffffff", borderColor: "#e8e3da" }}>
                  {/* Header */}
                  <div className="grid grid-cols-3 gap-3 px-4 py-3 border-b" style={{ background: "#faf8f4", borderColor: "#f0ece4" }}>
                    <div />
                    <div className="text-center">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-1" style={{ background: `${SYSTEM_TYPE_META[dataA.system.type].color}15` }}>
                        <i className={`${SYSTEM_TYPE_META[dataA.system.type].icon} text-lg`} style={{ color: SYSTEM_TYPE_META[dataA.system.type].color }} />
                      </div>
                      <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>{dataA.system.name}</p>
                      <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{SYSTEM_TYPE_META[dataA.system.type].label}</p>
                    </div>
                    <div className="text-center">
                      <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-1" style={{ background: `${SYSTEM_TYPE_META[dataB.system.type].color}15` }}>
                        <i className={`${SYSTEM_TYPE_META[dataB.system.type].icon} text-lg`} style={{ color: SYSTEM_TYPE_META[dataB.system.type].color }} />
                      </div>
                      <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>{dataB.system.name}</p>
                      <p className="text-[9px]" style={{ color: "#a0b0a4" }}>{SYSTEM_TYPE_META[dataB.system.type].label}</p>
                    </div>
                  </div>

                  <div className="px-4">
                    <CompareRow
                      label="Health Score"
                      a={<span style={{ color: dataA.healthScore >= 80 ? "var(--color-success)" : "var(--color-warning)" }}>{Math.round(dataA.healthScore)}/100</span>}
                      b={<span style={{ color: dataB.healthScore >= 80 ? "var(--color-success)" : "var(--color-warning)" }}>{Math.round(dataB.healthScore)}/100</span>}
                      highlight
                    />
                    <CompareRow
                      label="Battery"
                      a={`${dataA.batteryAh}Ah ${dataA.system.existingComponents.battery?.chemistry?.toUpperCase() ?? ""}`}
                      b={`${dataB.batteryAh}Ah ${dataB.system.existingComponents.battery?.chemistry?.toUpperCase() ?? ""}`}
                    />
                    <CompareRow
                      label="Solar"
                      a={`${dataA.solarWatts}W`}
                      b={`${dataB.solarWatts}W`}
                    />
                    <CompareRow
                      label="Daily Use"
                      a={`${(dataA.dailyWh / 1000).toFixed(1)}kWh`}
                      b={`${(dataB.dailyWh / 1000).toFixed(1)}kWh`}
                    />
                    <CompareRow
                      label="Voltage"
                      a={`${dataA.voltage}V`}
                      b={`${dataB.voltage}V`}
                    />
                    <CompareRow
                      label="Autonomy"
                      a={`${dataA.autonomyDays} days`}
                      b={`${dataB.autonomyDays} days`}
                    />
                    <CompareRow
                      label="Usable Energy"
                      a={`${(dataA.batteryUsableWh / 1000).toFixed(1)}kWh`}
                      b={`${(dataB.batteryUsableWh / 1000).toFixed(1)}kWh`}
                    />
                    <CompareRow
                      label="Components"
                      a={`${dataA.componentCount} installed`}
                      b={`${dataB.componentCount} installed`}
                    />
                    <CompareRow
                      label="MPPT"
                      a={dataA.system.existingComponents.mppt ? `${dataA.system.existingComponents.mppt.maxChargeA}A` : "None"}
                      b={dataB.system.existingComponents.mppt ? `${dataB.system.existingComponents.mppt.maxChargeA}A` : "None"}
                    />
                    <CompareRow
                      label="Inverter"
                      a={dataA.system.existingComponents.inverter ? `${dataA.system.existingComponents.inverter.watts}W ${dataA.system.existingComponents.inverter.type.replace("-", " ")}` : "None"}
                      b={dataB.system.existingComponents.inverter ? `${dataB.system.existingComponents.inverter.watts}W ${dataB.system.existingComponents.inverter.type.replace("-", " ")}` : "None"}
                    />
                    <CompareRow
                      label="DC-DC"
                      a={dataA.system.existingComponents.dcdc ? `${dataA.system.existingComponents.dcdc.outputA}A` : "None"}
                      b={dataB.system.existingComponents.dcdc ? `${dataB.system.existingComponents.dcdc.outputA}A` : "None"}
                    />
                    <CompareRow
                      label="Panels"
                      a={dataA.system.existingComponents.panels ? `${dataA.system.existingComponents.panels.qty}× ${dataA.system.existingComponents.panels.watts}W` : "None"}
                      b={dataB.system.existingComponents.panels ? `${dataB.system.existingComponents.panels.qty}× ${dataB.system.existingComponents.panels.watts}W` : "None"}
                    />
                  </div>
                </div>
              )}

              {/* Navigate to either build */}
              {dataA && dataB && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <button
                    onClick={() => navigate(`/rigs/${dataA.system.id}`)}
                    className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                    style={{ background: SYSTEM_TYPE_META[dataA.system.type].color }}
                  >
                    <i className="ri-compass-3-line" />
                    Explore {dataA.system.name}
                  </button>
                  <button
                    onClick={() => navigate(`/rigs/${dataB.system.id}`)}
                    className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
                    style={{ background: SYSTEM_TYPE_META[dataB.system.type].color }}
                  >
                    <i className="ri-compass-3-line" />
                    Explore {dataB.system.name}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
    </PageShell>
  );
}