/**
 * RigBuildDashboard — Unified Build tab content
 *
 * Layout:
 *   1. Slim topology badge (one-liner)
 *   2. Two-column: compact topology canvas | build guide + tasks + safety
 *   3. Full-width: wiring editor → cable sizing → BOM
 *   4. Quick links
 *   5. Collapsible topology reference (bottom)
 */

import { useMemo, useRef, useState, useCallback, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { classifySystemTopology } from "@/lib/topologyModel";
import RigTopologyCanvas from "./RigTopologyCanvas";
import WiringTopologyEditor from "./WiringTopologyEditor";
import BuildTab from "./BuildTab";
import RigHubTasks from "./RigHubTasks";
import RigCableSizingPanel from "./RigCableSizingPanel";

// ── Build phases for inline snapshots ──

const BUILD_PHASES = [
  { phase: "prep", label: "Prep", icon: "ri-clipboard-line", color: "var(--color-warning)" },
  { phase: "battery", label: "Battery", icon: "ri-battery-2-charge-line", color: "var(--color-success)" },
  { phase: "solar", label: "Solar", icon: "ri-sun-line", color: "var(--color-warning)" },
  { phase: "distribution", label: "Dist", icon: "ri-node-tree", color: "var(--color-learn)" },
  { phase: "commissioning", label: "Comm", icon: "ri-checkbox-circle-line", color: "var(--color-build)" },
];

function BuildPhasePills({ systemId }: { systemId: string }) {
  const [phaseStates, setPhaseStates] = useState<Record<string, { completed: number; total: number }>>({});
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    async function load() {
      try {
        const { data: rows } = await supabase
          .from("build_guide_progress")
          .select("phase, step_id, completed")
          .eq("user_id", user!.id)
          .eq("system_id", systemId);
        if (cancelled || !rows) return;
        const totals: Record<string, number> = { prep: 5, battery: 6, solar: 7, distribution: 5, commissioning: 4 };
        const map: Record<string, { completed: number; total: number }> = {};
        for (const r of rows) {
          if (!map[r.phase]) map[r.phase] = { completed: 0, total: totals[r.phase] ?? 5 };
          if (r.completed) map[r.phase].completed++;
        }
        setPhaseStates(map);
      } catch { /* ignore */ }
    }
    load();
    return () => { cancelled = true; };
  }, [user, systemId]);

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {BUILD_PHASES.map((p) => {
        const state = phaseStates[p.phase];
        const pct = state ? Math.round((state.completed / state.total) * 100) : 0;
        return (
          <Link
            key={p.phase}
            to={`/build-hub?phase=${p.phase}`}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[9px] font-bold border cursor-pointer transition-all hover:opacity-80 whitespace-nowrap"
            style={{
              background: pct === 100 ? `color-mix(in srgb, ${p.color} 6%, transparent)` : "var(--color-surface-subtle)",
              borderColor: pct === 100 ? `color-mix(in srgb, ${p.color} 18%, transparent)` : "var(--color-surface-border)",
              color: pct > 0 ? p.color : "var(--color-ink-muted)",
            }}
          >
            <i className={`${p.icon} text-[8px]`} />
            {p.label}
            {state && <span style={{ color: "var(--color-ink-faint)" }}>{state.completed}/{state.total}</span>}
          </Link>
        );
      })}
    </div>
  );
}

// ── Slim topology banner ──

function TopologySlimBanner({ classification }: { classification: ReturnType<typeof classifySystemTopology> }) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-2.5 rounded-xl border"
      style={{ background: `color-mix(in srgb, ${classification.color} 5%, var(--color-card))`, borderColor: `color-mix(in srgb, ${classification.color} 18%, transparent)` }}
    >
      <span
        className="text-xs font-black px-2 py-0.5 rounded-md flex-shrink-0"
        style={{ background: `color-mix(in srgb, ${classification.color} 15%, transparent)`, color: classification.color }}
      >
        {classification.class}
      </span>
      <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{classification.label}</span>
      <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
        Complexity {classification.complexity}/10
      </span>
      {classification.inferred && (
        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)" }}>
          Inferred
        </span>
      )}
      <span className="flex-1" />
      <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
        {classification.description.slice(0, 80)}{classification.description.length > 80 ? "…" : ""}
      </span>
    </div>
  );
}

// ── Props ──

interface Props {
  system: OffGridSystem;
  locationProfiles: LocationProfile[];
  loadProfile: SavedLoadProfile | null;
  onSystemChanged: (silent?: boolean) => void;
  /** "build" = progress/tasks/safety/BOM only (no wiring/topology). "wiring" = full wiring + topology content. */
  mode?: "build" | "wiring";
}

export default function RigBuildDashboard({ system, locationProfiles, loadProfile, onSystemChanged, mode = "wiring" }: Props) {
  const inventory = (system.atomicInventory as AtomicInventory | null | undefined) ?? null;
  const cableSizingRef = useRef<HTMLDivElement>(null);
  const [showTopologyGuide, setShowTopologyGuide] = useState(false);
  const [showWiringEditor, setShowWiringEditor] = useState(false);

  const isBuildMode = mode === "build";
  const isWiringMode = mode === "wiring";

  const classification = useMemo(() => classifySystemTopology(inventory), [inventory]);

  const hasComponents = useMemo(() => {
    const ai = inventory;
    if (!ai) return false;
    return (ai.batteries?.length ?? 0) > 0 || (ai.solarArrays?.length ?? 0) > 0 ||
      (ai.inverters?.length ?? 0) > 0 || (ai.chargeControllers?.length ?? 0) > 0;
  }, [inventory]);

  const handleCableEdgeClick = useCallback(() => {
    cableSizingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const arrays = inventory?.solarArrays ?? [];
  const controllers = inventory?.chargeControllers ?? [];

  return (
    <div className="space-y-5">

      {/* ── 1. Slim topology banner — Wiring mode only ── */}
      {isWiringMode && (
        <TopologySlimBanner classification={classification} />
      )}

      {/* ── 2. Two-column: Canvas (compact) | Build progress + Tasks + Safety ── */}
      {isWiringMode ? (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          {/* Left: Compact topology canvas */}
          {inventory && (
            <div className="lg:col-span-3">
              <RigTopologyCanvas
                inventory={inventory}
                systemVoltage={system.voltage ?? 12}
                onCableEdgeClick={handleCableEdgeClick}
              />
            </div>
          )}

          {/* Right: Build progress + Tasks + Safety stacked */}
          <div className={inventory ? "lg:col-span-2 space-y-4" : "lg:col-span-5 space-y-4"}>
            {/* Build phase pills + link */}
            <div
              className="rounded-xl border p-4"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                    <i className="ri-hammer-line text-xs" style={{ color: "var(--color-build)" }} />
                  </div>
                  <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Build Progress</p>
                </div>
                <Link to="/build-hub" className="text-[9px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-build)" }}>
                  Full guide <i className="ri-arrow-right-line" />
                </Link>
              </div>
              <BuildPhasePills systemId={system.id} />
              <div className="flex items-center gap-3 mt-3 pt-3" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
                <Link to="/journal" className="text-[9px] font-bold cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>
                  <i className="ri-book-open-line text-[9px] mr-1" />Journal
                </Link>
                <Link to="/installation" className="text-[9px] font-bold cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>
                  <i className="ri-file-list-3-line text-[9px] mr-1" />Wire guide
                </Link>
              </div>
            </div>

            {/* Tasks */}
            <div
              className="rounded-xl border p-4"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            >
              <RigHubTasks system={system} locationProfiles={locationProfiles} loadProfile={loadProfile} inventory={inventory} systemVoltage={system.voltage ?? 12} classification={classification} />
            </div>
          </div>
        </div>
      ) : (
        /* Build mode: full-width layout — no topology canvas */
        <div className="space-y-4">
          {/* Build phase pills + link */}
          <div
            className="rounded-xl border p-4"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                  <i className="ri-hammer-line text-xs" style={{ color: "var(--color-build)" }} />
                </div>
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Build Progress</p>
              </div>
              <Link to="/build-hub" className="text-[9px] font-bold cursor-pointer whitespace-nowrap" style={{ color: "var(--color-build)" }}>
                Full guide <i className="ri-arrow-right-line" />
              </Link>
            </div>
            <BuildPhasePills systemId={system.id} />
            <div className="flex items-center gap-3 mt-3 pt-3" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
              <Link to="/journal" className="text-[9px] font-bold cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>
                <i className="ri-book-open-line text-[9px] mr-1" />Journal
              </Link>
              <Link to="/installation" className="text-[9px] font-bold cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>
                <i className="ri-file-list-3-line text-[9px] mr-1" />Wire guide
              </Link>
            </div>
          </div>

          {/* Tasks */}
          <div
            className="rounded-xl border p-4"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <RigHubTasks system={system} locationProfiles={locationProfiles} loadProfile={loadProfile} inventory={inventory} systemVoltage={system.voltage ?? 12} classification={classification} />
          </div>
        </div>
      )}

      {/* ── 3. Wiring topology editor (collapsible) — Wiring mode only ── */}
      {isWiringMode && arrays.length > 0 && (
        <div>
          <button
            onClick={() => setShowWiringEditor(!showWiringEditor)}
            className="w-full flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all"
            style={{
              background: showWiringEditor ? "color-mix(in srgb, var(--color-warning) 4%, var(--color-card))" : "var(--color-card)",
              borderColor: showWiringEditor ? "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))" : "var(--color-surface-border)",
            }}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
                <i className="ri-node-tree text-xs" style={{ color: "var(--color-warning)" }} />
              </div>
              <div className="text-left">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Wiring Topology Editor</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Series/parallel, Voc limits, MPPT linking</p>
              </div>
            </div>
            <i className={`${showWiringEditor ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
          </button>
          {showWiringEditor && (
            <div className="mt-3">
              <WiringTopologyEditor
                arrays={arrays}
                controllers={controllers}
                systemVoltage={system.voltage ?? 12}
                locationLat={null}
                onArraysChange={() => onSystemChanged(true)}
                onControllersChange={() => onSystemChanged(true)}
              />
            </div>
          )}
        </div>
      )}

      {/* ── 4. Cable & Fuse Sizing (full width) — Wiring mode only ── */}
      {isWiringMode && (
        <div ref={cableSizingRef}>
          {hasComponents && inventory ? (
            <RigCableSizingPanel
              ai={inventory}
              systemVoltage={system.voltage ?? 12}
              hasAnyComponents={hasComponents}
              systemId={system.id}
              systemName={system.name ?? `Rig ${system.id.slice(0, 8)}`}
            />
          ) : (
            <div
              className="rounded-xl border p-6 text-center"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}
            >
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-surface-subtle)" }}>
                <i className="ri-plug-line text-base" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>
                Cable sizing needs components
              </p>
              <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-muted)" }}>
                Add your inverter, MPPT, or solar panels to auto-generate cable sizing runs.
              </p>
              <Link
                to="?tab=components"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ background: "var(--color-build)", color: "white" }}
              >
                <i className="ri-cpu-line text-[10px]" />
                Go to Components
              </Link>
            </div>
          )}
        </div>
      )}

      {/* ── 6. Quick links — Shown in both modes ── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Link to="/build-hub" className="flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all hover:opacity-90" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
            <i className="ri-hammer-line text-sm" style={{ color: "var(--color-build)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Build Guide</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Step-by-step installation</p>
          </div>
          <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
        </Link>
        <Link to="/cable-checker" className="flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all hover:opacity-90" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
            <i className="ri-git-branch-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Cable &amp; Fuse Checker</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Full sizing wizard</p>
          </div>
          <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
        </Link>
        <Link to="/installation" className="flex items-center gap-3 p-3.5 rounded-xl border cursor-pointer transition-all hover:opacity-90" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}>
            <i className="ri-file-list-3-line text-sm" style={{ color: "var(--color-success)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Wire Guide</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Installation reference</p>
          </div>
          <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
        </Link>
      </div>

      {/* ── 7. Collapsible Topology Reference — Wiring mode only ── */}
      {isWiringMode && (
        <div>
          <button
            onClick={() => setShowTopologyGuide(!showTopologyGuide)}
            className="w-full flex items-center justify-between p-3.5 rounded-xl border cursor-pointer transition-all"
            style={{
              background: showTopologyGuide ? "color-mix(in srgb, var(--color-learn) 4%, var(--color-card))" : "var(--color-surface-subtle)",
              borderColor: showTopologyGuide ? "color-mix(in srgb, var(--color-learn) 16%, var(--color-border))" : "var(--color-surface-border)",
            }}
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
                <i className="ri-book-open-line text-xs" style={{ color: "var(--color-learn)" }} />
              </div>
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>What does my topology mean?</p>
            </div>
            <i className={`${showTopologyGuide ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "var(--color-ink-faint)" }} />
          </button>
          {showTopologyGuide && (
            <div className="mt-3 rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {[
                  { cls: "T1", label: "Direct", desc: "Everything wired to battery terminals", color: "var(--color-success)", icon: "ri-plug-line" },
                  { cls: "T2", label: "Busbar", desc: "Single pair of busbars, everything branches", color: "var(--color-warning)", icon: "ri-node-tree" },
                  { cls: "T3", label: "Dual Busbar", desc: "Separate charge & load buses with fusing", color: "var(--color-accent)", icon: "ri-git-branch-line" },
                ].map((t) => (
                  <div key={t.cls} className="rounded-lg p-2.5 text-center" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                    <div className="w-6 h-6 flex items-center justify-center rounded-md mx-auto mb-1" style={{ background: `color-mix(in srgb, ${t.color} 12%, transparent)` }}>
                      <i className={`${t.icon} text-[10px]`} style={{ color: t.color }} />
                    </div>
                    <p className="text-[10px] font-black" style={{ color: t.color }}>{t.cls} — {t.label}</p>
                    <p className="text-[8px] leading-tight mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{t.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

    </div>
  );
}