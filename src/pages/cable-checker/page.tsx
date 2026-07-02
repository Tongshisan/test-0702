import { useState, useEffect } from "react";
import { recordToolVisit } from "@/hooks/useRecentTools";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import PageSEO from "@/components/base/PageSEO";
import CalculatorStatusBanner from "@/components/feature/CalculatorStatusBanner";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import LoginModal from "@/components/feature/LoginModal";
import SaveCableRunModal from "@/pages/cable-checker/components/SaveCableRunModal";
import CableEducationPanels from "@/pages/cable-checker/components/CableEducationPanels";
import CableIntakeModal from "@/pages/cable-checker/components/CableIntakeModal";
import CableResultsPanel from "@/pages/cable-checker/components/CableResultsPanel";
import { recommendFuse, recommendFuseType } from "@/pages/cable-checker/cableData";
import type { IntakeResult } from "@/pages/cable-checker/components/CableIntakeModal";
import type { SystemHint } from "@/pages/cable-checker/components/CableIntakeModal";
import { usePalette } from "@/hooks/usePalette";
import { hexAlpha } from "@/lib/palette";
import { loadAllSystemsAsync } from "@/lib/systemData";
import SmartSystemPicker from "@/components/feature/SmartSystemPicker";
import type { OffGridSystem } from "@/lib/systemData";
import ToolHistoryPanel from "@/components/feature/ToolHistoryPanel";
import { useToolHistory, type ToolHistoryEntry } from "@/hooks/useToolHistory";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import SampleRigBanner from "@/components/feature/SampleRigBanner";

// ── Derive component amps from product row ────────────────────────────────────
function deriveComponentAmps(p: Record<string, unknown>, voltage: 12 | 24): number | null {
  const cat = p.category as string;
  const watts = p.continuous_watts as number | null;
  const outputA = p.output_current_a as number | null;
  const mpptA = p.mppt_charge_current_a as number | null;
  const inputV = (p.input_voltage_v as number | null) ?? voltage;
  if ((cat === "inverter" || cat === "inverter_charger") && watts) return Math.round((watts / inputV / 0.9) * 10) / 10;
  if (cat === "mppt_charger" && mpptA) return Number(mpptA);
  if (cat === "dc_dc_charger" && outputA) return Math.round(Number(outputA) * 1.1 * 10) / 10;
  return null;
}

// ── Load all systems with full metadata ───────────────────────────────────────
async function loadAllSystemHints(userId: string): Promise<SystemHint[]> {
  try {
    const { data: systems } = await supabase
      .from("saved_systems")
      .select("id, name, voltage, chemistry, system_type, location_country")
      .eq("user_id", userId)
      .is("deleted_at", null)
      .order("saved_at", { ascending: false })
      .limit(10);

    if (!systems || systems.length === 0) return [];

    const hints: SystemHint[] = [];

    for (const sys of systems) {
      const voltage = (sys.voltage as number) as 12 | 24;
      const isLithium = (sys as Record<string, unknown>).chemistry === "lifepo4";

      // Load components
      const { data: selections } = await supabase
        .from("component_selections")
        .select("product_id, products(id, brand, model_name, category, continuous_watts, input_voltage_v, mppt_charge_current_a, output_current_a)")
        .eq("system_id", sys.id)
        .in("category", ["inverter", "inverter_charger", "mppt_charger", "dc_dc_charger"])
        .limit(10);

      const components: SystemHint["components"] = [];
      if (selections) {
        for (const sel of selections) {
          const p = sel.products as Record<string, unknown> | null;
          if (!p) continue;
          const amps = deriveComponentAmps(p, voltage);
          const watts = (p.continuous_watts as number | null) ?? undefined;
          components.push({
            id: p.id as string,
            label: `${p.brand} ${p.model_name}`,
            category: p.category as string,
            watts: watts ?? undefined,
            amps: amps ?? undefined,
          });
        }
      }

      hints.push({
        id: sys.id as string,
        name: sys.name as string,
        voltage,
        isLithium,
        components,
        setupType: (sys as Record<string, unknown>).system_type as string | undefined,
        locationCountry: (sys as Record<string, unknown>).location_country as string | undefined,
      });
    }

    return hints;
  } catch {
    return [];
  }
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function CableCheckerPage() {
  const { user } = useAuth();
  const palette = usePalette();
  const build = palette.build;
  const learn = palette.learn;
  const [showModal, setShowModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [allSystems, setAllSystems] = useState<SystemHint[]>([]);
  const [fullSystems, setFullSystems] = useState<OffGridSystem[]>([]);
  const [activeSystemId, setActiveSystemId] = useState<string | null>(
    typeof window !== "undefined" ? localStorage.getItem("offgrid_active_system_id") : null
  );
  const [intakeResult, setIntakeResult] = useState<IntakeResult | null>(null);
  const { history: toolHistory, save: saveHistory, clear: clearHistory } = useToolHistory("cable-checker");

  useEffect(() => { recordToolVisit("/cable-checker"); }, []);

  useEffect(() => {
    if (!user) return;
    loadAllSystemHints(user.id).then(setAllSystems);
    loadAllSystemsAsync().then(setFullSystems);
  }, [user]);

  const systemHint = allSystems.length > 0
    ? (activeSystemId ? allSystems.find((s) => s.id === activeSystemId) ?? allSystems[0] : allSystems[0])
    : null;

  const handleSystemChange = (id: string) => {
    setActiveSystemId(id);
    localStorage.setItem("offgrid_active_system_id", id);
  };

  function handleIntakeComplete(result: IntakeResult) {
    setIntakeResult(result);
    setShowModal(false);
    // Save to history
    saveHistory(
      `${result.amps}A @ ${result.systemVoltage}V — ${result.totalRoundTripMeters}m`,
      { systemVoltage: result.systemVoltage, amps: result.amps, roundTripMeters: result.totalRoundTripMeters, isLithium: result.isLithium },
      { amps: result.amps, cableLabel: "see results" }
    );
  }

  function handleRedo() {
    setIntakeResult(null);
  }

  const fuseSize = intakeResult ? recommendFuse(intakeResult.amps) : null;
  const fuseTypeRec = fuseSize ? recommendFuseType(fuseSize, intakeResult?.isLithium ?? true) : null;

  // Voltage mismatch detection
  const voltageMismatch = intakeResult && intakeResult.systemId
    ? allSystems.find((s) => s.id === intakeResult.systemId && s.voltage !== intakeResult.systemVoltage)
    : null;

  return (
    <PageShell seoTitle="DC Wire & Fuse Size Calculator | DIY Off-Grid Advisor" seoDescription="Calculate the correct cable size, voltage drop, and fuse rating for any DC wiring run." seoKeywords="DC cable size calculator, fuse size calculator, voltage drop calculator, off-grid wiring" canonical="/cable-checker">
      <div>

        {/* ── Hero ── */}
        <ContentHero
          breadcrumbs={[
            { label: "Home", to: "/" },
            { label: "Tools" },
            { label: "Cable &amp; Fuse Checker" },
          ]}
          title="Cable &amp; Fuse Checker"
          subtitle="Get the correct cable size, fuse rating, and fuse type for any DC wiring run — with real-world installation derating applied. Designed for van members, RV owners, boat members, and off-grid installers."
          badge={{ label: "Free Tool", icon: "ri-tools-line", color: build }}
        />

        <div className="max-w-5xl mx-auto px-4 md:px-6 py-8">

          <WattPageIntroBanner
            pagePath="/cable-checker"
            systemName={systemHint?.name ?? null}
            systemType={systemHint?.setupType ?? null}
          />

          {/* Sample rig banner for guests */}
          <SampleRigBanner />
          {/* Compact rig shell for tool context */}
          <div className="mb-5">
            <UnifiedRigShell mode="compact" showActions />
          </div>

          {/* ── No result yet — landing state ── */}
          {!intakeResult && (
            <div className="space-y-5">

              {/* Multi-build context strip — SmartSystemPicker */}
              {user && fullSystems.length > 0 && (
                <div className="bg-white border border-stone-200 rounded-2xl p-4">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3 flex-wrap">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-stone-400 whitespace-nowrap">Active rig</p>
                      <SmartSystemPicker
                        systems={fullSystems}
                        activeId={activeSystemId ?? fullSystems[0]?.id ?? null}
                        onChange={handleSystemChange}
                      />
                      {systemHint?.setupType === "marine" && (
                        <span className="text-[9px] px-2 py-1 rounded-full font-bold whitespace-nowrap" style={{ background: hexAlpha(learn, 0.12), color: learn }}>
                          ABYC E-11 applied
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => setShowModal(true)}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
                      style={{ background: build }}
                    >
                      <i className="ri-sparkling-line" />
                      Size a cable
                    </button>
                  </div>
                  <p className="text-[9px] text-stone-400 mt-2">
                    Switch rigs to pull component data automatically — or run without a rig for a quick standalone calculation.
                  </p>
                </div>
              )}

              {/* Main CTA */}
              <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
                <div className="px-6 py-8 text-center">
                  <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: hexAlpha(build, 0.10), border: `1px solid ${hexAlpha(build, 0.20)}` }}>
                    <i className="ri-git-branch-line text-2xl" style={{ color: build }} />
                  </div>
                  <h2 className="text-lg font-extrabold text-stone-900 mb-2">Size your DC cable &amp; fuse</h2>
                  <p className="text-sm text-stone-500 max-w-md mx-auto mb-6 leading-relaxed">
                    Answer a few plain-English questions about your device and installation. We&apos;ll calculate the correct cable size, voltage drop, and fuse rating — and explain what it all means.
                  </p>
                  <button
                    onClick={() => setShowModal(true)}
                    className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-xl text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
                    style={{ background: build }}
                  >
                    <i className="ri-sparkling-line" />
                    Start the cable checker
                  </button>
                  {!user && (
                    <p className="text-[10px] text-stone-400 mt-3">
                      <button onClick={() => setShowLoginModal(true)} className="underline cursor-pointer hover:text-stone-600 transition-colors">Sign in</button> to pull components from your saved build
                    </p>
                  )}
                </div>

                {/* What it covers */}
                <div className="border-t border-stone-100 px-6 py-5 bg-stone-50">
                  <p className="text-[9px] font-bold uppercase tracking-widest text-stone-400 mb-3">What this tool covers</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {[
                      { icon: "ri-flashlight-line", label: "Inverters & Inverter-Chargers", note: "Watts → amps conversion, bidirectional cable notes" },
                      { icon: "ri-sun-line", label: "MPPT Solar Chargers", note: "Charge current, battery-side cable sizing" },
                      { icon: "ri-battery-charge-line", label: "DC-DC Chargers", note: "Output cable + alternator input cable" },
                      { icon: "ri-settings-3-line", label: "Winches & High-Draw", note: "Intermittent vs continuous, surge current" },
                      { icon: "ri-ship-line", label: "Marine Circuits", note: "ABYC E-11, bilge pumps, bow thrusters, tinned cable" },
                      { icon: "ri-more-line", label: "Any DC Circuit", note: "Enter amps directly for any other DC load" },
                    ].map(({ icon, label, note }) => (
                      <div key={label} className="flex items-start gap-2.5">
                        <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-white border border-stone-200 flex-shrink-0 mt-0.5">
                          <i className={`${icon} text-xs`} style={{ color: build }} />
                        </div>
                        <div>
                          <p className="text-[10px] font-bold text-stone-700 leading-tight">{label}</p>
                          <p className="text-[9px] text-stone-400 mt-0.5 leading-snug">{note}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Key concepts */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  {
                    icon: "ri-temp-hot-line",
                    title: "Installation derating",
                    body: "A cable bundled with others can only carry 70% of its rated current. We apply the correct derating factor for your installation method automatically.",
                    accent: build,
                  },
                  {
                    icon: "ri-arrow-down-line",
                    title: "Voltage drop",
                    body: "Every cable has resistance. Over a long run, this causes voltage to drop — your device receives less than the battery provides. We calculate this and flag if it's too high.",
                    accent: build,
                  },
                  {
                    icon: "ri-shield-check-line",
                    title: "Fuse sizing",
                    body: "The fuse protects the cable — not the device. We recommend the correct fuse size and type for your current level and battery chemistry.",
                    accent: learn,
                  },
                ].map(({ icon, title, body, accent }) => (
                  <div key={title} className="bg-white border border-stone-200 rounded-2xl p-4">
                    <div className="w-9 h-9 flex items-center justify-center rounded-xl mb-3" style={{ background: hexAlpha(accent, 0.10) }}>
                      <i className={`${icon} text-base`} style={{ color: accent }} />
                    </div>
                    <p className="text-xs font-bold text-stone-800 mb-1.5">{title}</p>
                    <p className="text-[10px] text-stone-500 leading-relaxed">{body}</p>
                  </div>
                ))}
              </div>

              {/* Safety note */}
              <div className="bg-white border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-2xl p-4 flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] flex-shrink-0">
                  <i className="ri-error-warning-line text-[var(--color-danger)] text-sm" />
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-800 mb-1">Undersized cables are a fire risk</p>
                  <p className="text-[10px] text-stone-500 leading-relaxed">
                    An undersized DC cable doesn&apos;t just perform poorly — it can overheat and start a fire. DC fires in vehicles and boats are notoriously difficult to extinguish. This tool helps you get the sizing right, but always have high-current wiring checked by a qualified auto-electrician or marine electrician before use.
                  </p>
                </div>
              </div>
            </div>
          )}

          <ToolHistoryPanel
            history={toolHistory}
            onClear={clearHistory}
            onRestore={(entry: ToolHistoryEntry) => {
              setIntakeResult(null);
              setShowModal(true);
            }}
            renderSummary={(entry: ToolHistoryEntry) => {
              const out = entry.outputs as Record<string, unknown>;
              return (
                <div className="mt-2 flex flex-col gap-1">
                  {out.amps !== undefined && <div className="flex items-center justify-between"><span className="text-[9px]" style={{ color: "#7a8a7c" }}>Amps</span><span className="text-[9px] font-bold" style={{ color: "#1c2b1e" }}>{out.amps}A</span></div>}
                </div>
              );
            }}
          />

          {/* ── Voltage mismatch warning ── */}
          {intakeResult && voltageMismatch && (
            <div className="mb-4 bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-2xl p-4 flex items-start gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] flex-shrink-0">
                <i className="ri-alert-line text-[var(--color-warning)] text-sm" />
              </div>
              <div>
                <p className="text-xs font-bold text-[var(--color-warning)] mb-1">Voltage mismatch detected</p>
                <p className="text-[10px] text-[color-mix(in_srgb,var(--color-warning)_80%,transparent)] leading-relaxed">
                  This calculation was run at <strong>{intakeResult.systemVoltage}V</strong>, but your rig <strong>{voltageMismatch.name}</strong> is a <strong>{voltageMismatch.voltage}V</strong> system. If you save this run to that build, the voltage will be recorded as {intakeResult.systemVoltage}V — which may not match your actual system. Consider re-running at {voltageMismatch.voltage}V.
                </p>
              </div>
            </div>
          )}

          {/* ── Results ── */}
          {intakeResult && (
            <CableResultsPanel
              intake={intakeResult}
              onSave={() => setShowSaveModal(true)}
              onRedo={handleRedo}
            />
          )}

          {/* ── Education panels — always shown ── */}
          <CableEducationPanels />

          {/* ── CTA links ── */}
          {intakeResult && (
            <div className="flex flex-col sm:flex-row gap-3 mt-6">
              <Link
                to="/rigs"
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-white text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                style={{ background: build }}
              >
                <i className="ri-stack-line" /> Component Wizard
              </Link>
              <button
                onClick={() => setShowModal(true)}
                className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-stone-200 text-stone-600 text-sm font-semibold hover:border-stone-300 transition-colors whitespace-nowrap cursor-pointer"
              >
                <i className="ri-add-line" /> Size another cable
              </button>
              <Link to="/electrical-deep-dive" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-stone-200 text-stone-600 text-sm font-semibold hover:border-stone-300 transition-colors whitespace-nowrap cursor-pointer">
                <i className="ri-microscope-line" /> Electrical Deep Dive
              </Link>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 md:px-6 pb-8">
        <CalculatorStatusBanner
          featureId="cable-checker-calculator"
          featureLabel="Cable & Fuse Checker"
          calculatorInput={intakeResult ? { systemVoltage: intakeResult.systemVoltage, isLithium: intakeResult.isLithium, amps: intakeResult.amps, roundTripMeters: intakeResult.totalRoundTripMeters } : {}}
          calculatorOutput={intakeResult && fuseSize && fuseTypeRec ? {
            cableLabel: "see results",
            fuseSize,
            adequate: true,
          } : undefined}
          resultSummary={intakeResult && fuseSize ? `Cable run: ${intakeResult.amps}A @ ${intakeResult.systemVoltage}V — fuse ${fuseSize}A (${fuseTypeRec?.type ?? ""}). Round trip: ${intakeResult.totalRoundTripMeters}m.` : undefined}
          writeBack={intakeResult && fuseSize && fuseTypeRec ? {
            component: "wire_run",
            payload: {
              amps: intakeResult.amps,
              systemVoltage: intakeResult.systemVoltage,
              roundTripMeters: intakeResult.totalRoundTripMeters,
              fuseSize,
              fuseType: fuseTypeRec.type,
              isLithium: intakeResult.isLithium,
            },
            description: `${intakeResult.amps}A cable run at ${intakeResult.systemVoltage}V with ${fuseSize}A ${fuseTypeRec.type} fuse`,
          } : undefined}
        />
      </div>

      {/* ── Modals ── */}
      <CableIntakeModal
        open={showModal}
        onClose={() => setShowModal(false)}
        onComplete={handleIntakeComplete}
        systemHint={systemHint ?? null}
        allSystems={allSystems}
      />

      <LoginModal
        open={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        contextMessage="Sign in to pull components from your saved rig — inverters, MPPT chargers, and DC-DC chargers with auto-calculated amp values."
      />

      {intakeResult && fuseSize && fuseTypeRec && (
        <SaveCableRunModal
          open={showSaveModal}
          onClose={() => setShowSaveModal(false)}
          calcAmps={intakeResult.amps}
          roundTripMeters={intakeResult.totalRoundTripMeters}
          systemVoltage={intakeResult.systemVoltage}
          isLithium={intakeResult.isLithium}
          cableMm2={0}
          cableLabel="see results"
          fuseSize={fuseSize}
          fuseType={fuseTypeRec.type}
          voltDrop={0}
          voltDropPct={0}
          adequate={true}
        />
      )}
    </PageShell>
  );
}
