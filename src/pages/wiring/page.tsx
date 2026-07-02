/**
 * InstallationPage — Rig-aware system installation hub
 *
 * Three phases, six tabs:
 *   PHASE 1 — PLAN
 *     Tab "Cable/Fuse Sizing"   — Topologies, AI assistant, inline editable cable/fuse table
 *     Tab "Wiring Diagram" — Topology canvas, drag-and-drop, product images, series/parallel editor
 *   PHASE 2 — INSTALL
 *     Tab "Installation Steps" — Rig-aware step-by-step installation guide with progress tracking
 *   PHASE 3 — VERIFY
 *     Tab "Commissioning"    — Power-up sequence, Bluetooth BMS live data
 *     Tab "Safety Checklist" — Pre-energisation checklist with critical/important/recommended tiers
 *     Tab "Hardware Test"    — Cable resistance, thermal camera, BMS panel
 */

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useUserTier } from "@/hooks/useUserTier";
import { useRigValidation } from "@/hooks/useRigValidation";
import HubShell from "@/components/feature/HubShell";
import { SafeRender } from "@/components/base/SafeRender";
import {
  getDisplayName,
  SYSTEM_TYPE_META,
} from "@/lib/systemData";
import type { OffGridSystem } from "@/lib/systemData";
import { systemTotalBatteryAh, systemTotalSolarW } from "@/lib/componentsBridge";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { TopologyClass } from "@/lib/topologyModel";
import RigCableSizingPanel, { deriveCableRuns } from "@/pages/rig-hub/components/RigCableSizingPanel";
import CableSizingAssistant from "@/pages/rig-hub/components/CableSizingAssistant";
import TopologiesSection from "@/pages/wiring/components/TopologiesSection";
import WiringDiagramCanvas from "@/pages/wiring/components/WiringDiagramCanvas";
import ComponentSelectorPanel from "@/pages/wiring/components/ComponentSelectorPanel";
import { buildAllNodes } from "@/pages/wiring/lib/diagramLayout";
import { supabase } from "@/lib/supabase";
import PageSkeleton from "@/components/base/PageSkeleton";
import { safeParseJson } from "@/lib/safeStorage";
import { markWireGuideComplete } from "@/lib/completionStatus";
import { getActiveRigCode } from "@/lib/rigCode";
import ContextualUpgradePrompt from "@/components/feature/ContextualUpgradePrompt";
import VisualViolationOverlay from "@/components/feature/VisualViolationOverlay";
import CableResistancePanel from "@/components/feature/CableResistancePanel";
import ThermalCameraPanel from "@/components/feature/ThermalCameraPanel";
import SaveResultToSystemV2 from "@/components/feature/SaveResultToSystemV2";
import { generateInstallationPhases } from "@/pages/wiring/lib/installationSteps";
import type { WireStep, WirePhase } from "@/pages/wiring/lib/installationSteps";

// ── Wire guide components ──────────────────────────────────────────────────
import WireStepCard from "@/pages/wire-guide/components/WireStepCard";
import CommissioningSteps from "@/pages/wire-guide/components/CommissioningSteps";
import SafetyChecklist from "@/pages/wire-guide/components/SafetyChecklist";
import WireGuidePdfExport from "@/pages/wire-guide/components/WireGuidePdfExport";
import PublicWireGuideShare from "@/pages/wire-guide/components/PublicWireGuideShare";
import CableRunCalculator from "@/pages/wire-guide/components/CableRunCalculator";

// ── Types ──────────────────────────────────────────────────────────────────
type TabId = "sizing" | "diagram" | "steps" | "commissioning" | "safety" | "hardware";

const CRITICAL_SAFETY_IDS = ["s-1", "s-2", "s-3", "s-4", "s-5", "s-6", "s-7", "s-8", "s-9", "s-10", "s-30", "s-31", "s-32", "s-33", "s-40", "s-41", "s-50", "s-51", "s-60", "go-4", "go-5"];

// ── No rig selected state ──────────────────────────────────────────────────
function NoRigSelected({ rigs, onSelectRig }: { rigs: OffGridSystem[]; onSelectRig: (id: string) => void }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-6">
      <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-subtle)" }}>
        <i className="ri-node-tree text-2xl" style={{ color: "var(--color-build)" }} />
      </div>
      <h1 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Installation</h1>
      <p className="text-sm mb-8 text-center max-w-md" style={{ color: "var(--color-ink-muted)" }}>
        Plan your cable runs, follow step-by-step installation, and verify your wiring — all tied to your rig.
      </p>

      {rigs.length > 0 ? (
        <div className="w-full max-w-lg">
          <p className="text-xs font-black uppercase tracking-widest mb-3 text-center" style={{ color: "var(--color-ink-faint)" }}>
            Select a Rig
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {rigs.map((rig) => {
              const meta = SYSTEM_TYPE_META[rig.type] ?? SYSTEM_TYPE_META.van;
              const name = getDisplayName(rig);
              return (
                <button
                  key={rig.id}
                  onClick={() => onSelectRig(rig.id)}
                  className="flex items-center gap-3 p-4 rounded-xl border text-left cursor-pointer transition-all hover:opacity-90"
                  style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
                >
                  <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}15` }}>
                    <i className={`${meta.icon} text-sm`} style={{ color: meta.color }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate" style={{ color: "var(--color-ink)" }}>{name}</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{meta.label} · {rig.voltage}V</p>
                  </div>
                  <i className="ri-arrow-right-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="text-center">
          <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>No rigs yet — create your first one to get started.</p>
          <button
            onClick={() => navigate("/new-rig")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-build)" }}
          >
            <i className="ri-add-line" /> Create Your First Rig
          </button>
        </div>
      )}
    </div>
  );
}

// ── Helper: check if a step is applicable to the current inventory ────────
function isStepApplicable(step: WireStep, inventory: AtomicInventory | null): boolean {
  if (!step.requiresComponent) return true;
  if (!inventory) return true;

  const key = step.requiresComponent;
  const map: Record<string, boolean> = {
    dcdcCharger: (inventory.dcdcChargers?.length ?? 0) > 0 || inventory.chargeControllers.some((c) => c.sourceAlternator),
    shorePower: inventory.shorePower !== null && inventory.shorePower !== undefined && inventory.shorePower.hasInlet,
    inverter: (inventory.inverters?.length ?? 0) > 0,
    solarArrays: (inventory.solarArrays?.length ?? 0) > 0,
  };

  return map[key] ?? true;
}

// ── Tab config ─────────────────────────────────────────────────────────────
interface TabConfig {
  id: TabId;
  label: string;
  icon: string;
  phase: "plan" | "install" | "verify";
  accentColor: string;
}

const TABS: TabConfig[] = [
  { id: "sizing", label: "Cable/Fuse Sizing", icon: "ri-git-branch-line", phase: "plan", accentColor: "var(--color-warning)" },
  { id: "diagram", label: "Wiring Diagram", icon: "ri-node-tree", phase: "plan", accentColor: "var(--color-build)" },
  { id: "steps", label: "Installation Steps", icon: "ri-hammer-line", phase: "install", accentColor: "var(--color-learn)" },
  { id: "commissioning", label: "Commissioning", icon: "ri-rocket-line", phase: "verify", accentColor: "#16a34a" },
  { id: "safety", label: "Safety Checklist", icon: "ri-shield-check-line", phase: "verify", accentColor: "var(--color-danger)" },
  { id: "hardware", label: "Hardware Test", icon: "ri-tools-line", phase: "verify", accentColor: "#0891b2" },
];

// ═══════════════════════════════════════════════════════════════════════════
export default function InstallationPage() {
  const { user } = useAuth();
  const { isPaid } = useUserTier();
  const isPro = isPaid;
  const {
    activeRigId,
    activeRig,
    allRigs,
    loading: rigsLoading,
    setActiveRig,
    refreshRigs,
  } = useActiveRig();

  const system = activeRig;
  const inventory: AtomicInventory | null = (system?.atomicInventory as AtomicInventory | null | undefined) ?? null;
  const validation = useRigValidation(system);

  // ── Topology state ─────────────────────────────────────────────────────
  const [selectedTopologyClass, setSelectedTopologyClass] = useState<TopologyClass | undefined>(undefined);

  // ── Rig-aware installation phases ──────────────────────────────────────
  const installPhases = useMemo(
    () => generateInstallationPhases(inventory, system, selectedTopologyClass),
    [inventory, system, selectedTopologyClass],
  );
  const allSteps = useMemo(() => installPhases.flatMap((p) => p.steps), [installPhases]);

  // ── Tab state ──────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<TabId>("sizing");
  const [configuredCount, setConfiguredCount] = useState(0);
  const [batteryParallelMethod, setBatteryParallelMethod] = useState<"busbar" | "daisy_chain">("busbar");
  const [perArrayConnectionMethod, setPerArrayConnectionMethod] = useState<Record<string, "y_connectors" | "mc4_inline_fuse" | "combiner_box">>();
  const [pageError, setPageError] = useState<string | null>(null);

  // ── Wiring Diagram state ───────────────────────────────────────────────
  const [nodeVisibility, setNodeVisibility] = useState<Record<string, boolean>>({});
  const [persistedPositions, setPersistedPositions] = useState<Record<string, { x: number; y: number }>>({});
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [productImageMap, setProductImageMap] = useState<Record<string, string>>({});

  // ── Installation Steps state ───────────────────────────────────────────
  const [completedSteps, setCompletedSteps] = useState<Set<string>>(new Set());
  const [safetyChecks, setSafetyChecks] = useState<Set<string>>(new Set());
  const [commissioningDone, setCommissioningDone] = useState<Set<string>>(new Set());
  const [activePhase, setActivePhase] = useState("prep");
  const [expandedStep, setExpandedStep] = useState<string | null>(null);

  // ── Load persisted step progress from localStorage ─────────────────────
  useEffect(() => {
    try {
      const stored = localStorage.getItem("wire_guide_completed");
      if (stored) setCompletedSteps(new Set(safeParseJson(stored, [] as string[])));
      const safety = localStorage.getItem("wire_guide_safety");
      if (safety) setSafetyChecks(new Set(safeParseJson(safety, [] as string[])));
      const comm = localStorage.getItem("wire_guide_commissioning");
      if (comm) setCommissioningDone(new Set(safeParseJson(comm, [] as string[])));
    } catch { /* ignore */ }
  }, []);

  // ── Product images ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!inventory) return;
    const components = [
      ...(inventory.batteries ?? []),
      ...(inventory.solarArrays ?? []),
      ...(inventory.chargeControllers ?? []),
      ...(inventory.inverters ?? []),
    ];
    const skus = [...new Set(components.map((c) => c.sku).filter(Boolean))] as string[];
    if (skus.length === 0) { setProductImageMap({}); return; }
    let cancelled = false;
    supabase
      .from("products")
      .select("sku, image_url")
      .in("sku", skus)
      .then(({ data, error }) => {
        if (cancelled || error || !data) return;
        const map: Record<string, string> = {};
        for (const row of data) {
          if (row.sku && row.image_url) map[row.sku] = row.image_url;
        }
        setProductImageMap(map);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [inventory]);

  // ── Load persisted diagram state ───────────────────────────────────────
  useEffect(() => {
    if (!system?.id) return;
    let cancelled = false;
    supabase
      .from("rig_diagram_state")
      .select("node_key, x, y, visible")
      .eq("rig_id", system.id)
      .then(({ data, error }) => {
        if (cancelled || error || !data) return;
        const vis: Record<string, boolean> = {};
        const pos: Record<string, { x: number; y: number }> = {};
        for (const row of data) {
          vis[row.node_key] = row.visible;
          pos[row.node_key] = { x: row.x, y: row.y };
        }
        setNodeVisibility(vis);
        setPersistedPositions(pos);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [system?.id]);

  const savePosition = useCallback((nodeId: string, x: number, y: number) => {
    if (!system?.id) return;
    setPersistedPositions((prev) => ({ ...prev, [nodeId]: { x, y } }));
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      supabase
        .from("rig_diagram_state")
        .upsert({ rig_id: system.id, node_key: nodeId, x, y, visible: true }, { onConflict: "rig_id,node_key" })
        .then(() => {})
        .catch(() => {});
    }, 600);
  }, [system?.id]);

  const toggleNodeVisibility = useCallback((nodeId: string, visible: boolean) => {
    if (!system?.id) return;
    setNodeVisibility((prev) => ({ ...prev, [nodeId]: visible }));
    supabase
      .from("rig_diagram_state")
      .upsert(
        { rig_id: system.id, node_key: nodeId, x: persistedPositions[nodeId]?.x ?? 0, y: persistedPositions[nodeId]?.y ?? 0, visible },
        { onConflict: "rig_id,node_key" },
      )
      .then(() => {})
      .catch(() => {});
  }, [system?.id, persistedPositions]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, []);

  useEffect(() => { setPageError(null); }, [activeRigId]);

  const handleSelectRig = useCallback(async (id: string) => {
    try { await setActiveRig(id); }
    catch { setPageError("Could not switch rig. Please try again."); }
  }, [setActiveRig]);

  const handleSystemChanged = useCallback((silent?: boolean) => {
    if (!silent) {
      refreshRigs().catch(() => {
        setPageError("Could not refresh rig data. Your changes may not be reflected immediately.");
      });
    }
  }, [refreshRigs]);

  // ── Step toggle handlers ───────────────────────────────────────────────
  const toggleStep = (id: string) => {
    setCompletedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try { localStorage.setItem("wire_guide_completed", JSON.stringify([...next])); } catch { /* ignore */ }
      return next;
    });
  };

  const onSafetyToggle = (id: string) => {
    setSafetyChecks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try { localStorage.setItem("wire_guide_safety", JSON.stringify([...next])); } catch { /* ignore */ }
      const allCriticalDone = CRITICAL_SAFETY_IDS.every((cid) => next.has(cid));
      if (allCriticalDone && system?.id) {
        markWireGuideComplete(system.id).catch(() => {});
      }
      return next;
    });
  };

  const onCommissioningToggle = (id: string) => {
    setCommissioningDone((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try { localStorage.setItem("wire_guide_commissioning", JSON.stringify([...next])); } catch { /* ignore */ }
      return next;
    });
  };

  // ── Computed values ────────────────────────────────────────────────────
  const displayName = system ? getDisplayName(system) : "Installation";
  const meta = system ? SYSTEM_TYPE_META[system.type] : null;
  const rigCode = system ? getActiveRigCode() : null;

  const heroStats = useMemo(() => {
    if (!system) return undefined;
    return [
      { label: "voltage", value: `${system.voltage}V`, icon: "ri-flashlight-line" },
      { label: "solar", value: `${systemTotalSolarW(system)}W`, icon: "ri-sun-cloudy-line" },
      { label: "battery", value: `${systemTotalBatteryAh(system)}Ah`, icon: "ri-battery-2-charge-line" },
      { label: "health", value: validation.allPassed ? "Pass" : `${validation.violations.length} issues`, icon: "ri-heart-pulse-line" },
    ];
  }, [system, validation]);

  const hasComponents = useMemo(() => {
    if (!inventory) return false;
    return (inventory.batteries?.length ?? 0) > 0 || (inventory.solarArrays?.length ?? 0) > 0 ||
      (inventory.inverters?.length ?? 0) > 0 || (inventory.chargeControllers?.length ?? 0) > 0;
  }, [inventory]);

  const runCount = useMemo(() => {
    if (!inventory) return 0;
    return deriveCableRuns(inventory, system?.voltage ?? 12, undefined, batteryParallelMethod, perArrayConnectionMethod).length;
  }, [inventory, system?.voltage, batteryParallelMethod, perArrayConnectionMethod]);

  const doneCount = completedSteps.size;
  const totalCount = allSteps.length;
  const progress = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  // ── Loading ────────────────────────────────────────────────────────────
  if (rigsLoading) return <PageSkeleton />;
  if (!system) return <NoRigSelected rigs={allRigs} onSelectRig={handleSelectRig} />;

  // ═══ Render ═════════════════════════════════════════════════════════════
  const errorBanner = pageError ? (
    <div className="flex items-center gap-3 px-4 py-3 rounded-xl mb-4" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}>
      <i className="ri-error-warning-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
      <p className="text-xs flex-1" style={{ color: "var(--color-ink)" }}>{pageError}</p>
      <button onClick={() => { setPageError(null); refreshRigs(); }} className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}>
        <i className="ri-refresh-line" /> Retry
      </button>
    </div>
  ) : null;

  return (
    <HubShell
      hubName="Installation"
      hubTagline={displayName}
      hubColor="var(--color-build)"
      hubIcon="ri-node-tree"
      heroCTA={{ label: "All Rigs", to: "/rigs", icon: "ri-truck-line" }}
      heroSecondaryCTA={{ label: "Rig Hub", to: `/rigs/${system.id}`, icon: "ri-dashboard-line" }}
      heroStats={heroStats}
      seoTitle="Installation Guide — Cable Sizing, Wiring Diagram, Installation Steps & Verification | DIY Off-Grid Advisor"
      seoDescription="Plan cable runs, follow rig-specific step-by-step installation instructions, and verify your build with safety checklists — all scoped to your components."
      seoKeywords="installation guide, cable sizing, off-grid wiring, solar wiring, installation steps, safety checklist, van build guide"
      canonical="/installation"
      pageContext={{
        icon: "ri-node-tree",
        heading: "Install your rig",
        description: "Plan cable runs, follow installation steps specific to your components, and verify your wiring — everything scoped to your rig.",
        color: "var(--color-build)",
        aiPage: "wiring-guide",
      }}
    >
      {errorBanner}

      {/* ── Validation badges ── */}
      {system && (
        <div className="mb-2 flex flex-wrap items-center gap-2">
          {!validation.allPassed && (
            <span className="text-[10px] px-2.5 py-1 rounded-full font-bold" style={{ background: validation.hardCount > 0 ? "rgba(239,68,68,0.12)" : "rgba(249,115,22,0.12)", color: validation.hardCount > 0 ? "var(--color-danger)" : "var(--color-warning)", border: `1px solid ${validation.hardCount > 0 ? "rgba(239,68,68,0.25)" : "rgba(249,115,22,0.25)"}` }}>
              <i className={`${validation.hardCount > 0 ? "ri-error-warning-line" : "ri-alert-line"} mr-1`} />
              {validation.violations.length} rule{validation.violations.length > 1 ? "s" : ""} violated
            </span>
          )}
          {validation.allPassed && (
            <span className="text-[10px] px-2.5 py-1 rounded-full font-bold" style={{ background: "rgba(34,197,94,0.12)", color: "#16a34a", border: "1px solid rgba(34,197,94,0.25)" }}>
              <i className="ri-shield-check-line mr-1" />All {validation.passedCount} rules pass
            </span>
          )}
          {validation.violations.length > 0 && (
            <Link to="/rules" className="text-[10px] px-2.5 py-1 rounded-full font-bold cursor-pointer whitespace-nowrap" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}>
              <i className="ri-book-open-line mr-1" />View Rules Registry
            </Link>
          )}
        </div>
      )}

      {/* ── Upgrade prompt for free users ── */}
      {user && !isPro && system && (
        <div className="mb-4">
          <ContextualUpgradePrompt context="wire_diagram" />
        </div>
      )}

      {/* ── Cascade warning ── */}
      {validation.cascadePreview && (
        <div className="mb-4">
          <div className="rounded-xl border p-3 flex items-start gap-3" style={{ background: "rgba(249,115,22,0.04)", borderColor: "rgba(249,115,22,0.15)" }}>
            <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)" }}>
              <i className="ri-links-line text-xs" style={{ color: "var(--color-warning)" }} />
            </div>
            <div className="flex-1">
              <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>Component change affects {validation.cascadePreview.rulesAffected.length} rule{validation.cascadePreview.rulesAffected.length > 1 ? "s" : ""}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Changing {validation.cascadePreview.componentChanged} triggered re-validation. Review updated violations.</p>
            </div>
            <button onClick={validation.clearCascadePreview} className="text-[10px] font-bold cursor-pointer flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>Dismiss</button>
          </div>
        </div>
      )}

      {/* ── Phase labels + Tab bar ── */}
      <div className="space-y-3 mb-5">
        {/* Phase label */}
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
            {TABS.find((t) => t.id === activeTab)?.phase === "plan" ? "Phase 1: Plan" : TABS.find((t) => t.id === activeTab)?.phase === "install" ? "Phase 2: Install" : "Phase 3: Verify"}
          </span>
        </div>

        {/* Tabs */}
        <div className="flex items-center rounded-full p-0.5 border w-fit flex-wrap" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-bold cursor-pointer whitespace-nowrap transition-all ${activeTab === tab.id ? "text-white" : ""}`}
              style={{
                background: activeTab === tab.id ? tab.accentColor : "transparent",
                color: activeTab === tab.id ? "white" : "var(--color-ink-muted)",
              }}
            >
              <i className={`${tab.icon} text-[10px]`} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ════════════════════════════════════════════════════════════════════
          TAB: Wiring Diagram
          ════════════════════════════════════════════════════════════════════ */}
      {activeTab === "diagram" && (
        <div>
          {!inventory ? (
            <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl border" style={{ borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}>
              <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-surface-subtle)" }}>
                <i className="ri-node-tree text-xl" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No components to map</p>
              <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>Add components to your rig to visualise its topology.</p>
              <Link to={`/rigs/${system.id}?tab=components`} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-build)" }}>
                <i className="ri-cpu-line text-[10px]" />Go to Components
              </Link>
            </div>
          ) : (
            <div className="flex gap-0" style={{ marginLeft: "-2rem", marginRight: "-2rem" }}>
              <div className="flex-1 min-w-0">
                {validation.violations.length > 0 && (
                  <VisualViolationOverlay violations={validation.violations} wireSegments={[]} />
                )}
                <WiringDiagramCanvas
                  inventory={inventory}
                  systemVoltage={system.voltage ?? 12}
                  nodeVisibility={nodeVisibility}
                  persistedPositions={persistedPositions}
                  onPositionChange={savePosition}
                  productImageMap={productImageMap}
                />
              </div>
              <div className="w-64 flex-shrink-0">
                <ComponentSelectorPanel
                  nodes={buildAllNodes(inventory, system.voltage ?? 12).map((n) => ({
                    ...n,
                    visible: nodeVisibility[n.id] ?? n.visible,
                  }))}
                  onToggleVisibility={toggleNodeVisibility}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          TAB: Cable/Fuse Sizing
          ════════════════════════════════════════════════════════════════════ */}
      {activeTab === "sizing" && (
        <div className="space-y-5">
          {!inventory ? (
            <div className="rounded-xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-surface-subtle)" }}>
                <i className="ri-git-branch-line text-base" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>Cable sizing needs components</p>
              <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-muted)" }}>Add your inverter, MPPT, or solar panels to auto-generate cable/fuse sizing runs.</p>
              <Link to={`/rigs/${system.id}?tab=components`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80" style={{ background: "var(--color-build)", color: "white" }}>
                <i className="ri-cpu-line text-[10px]" />Go to Components
              </Link>
            </div>
          ) : hasComponents && inventory ? (
            <>
              <SafeRender name="TopologiesSection">
                <TopologiesSection
                  inventory={inventory}
                  systemVoltage={system.voltage ?? 12}
                  batteryParallelMethod={batteryParallelMethod}
                  onBatteryParallelMethodChange={setBatteryParallelMethod}
                  perArrayConnectionMethod={perArrayConnectionMethod}
                  onPerArrayConnectionMethodChange={(id, method) =>
                    setPerArrayConnectionMethod((prev) => ({ ...prev, [id]: method }))
                  }
                  selectedTopologyClass={selectedTopologyClass}
                  onTopologyClassChange={setSelectedTopologyClass}
                />
              </SafeRender>
              <SafeRender name="RigCableSizingPanel">
                <RigCableSizingPanel
                  ai={inventory}
                  systemVoltage={system.voltage ?? 12}
                  hasAnyComponents={hasComponents}
                  systemId={system.id}
                  systemName={system.name ?? `Rig ${system.id.slice(0, 8)}`}
                  onConfiguredCountChange={setConfiguredCount}
                  batteryParallelMethod={batteryParallelMethod}
                  perArrayConnectionMethod={perArrayConnectionMethod}
                />
              </SafeRender>
              <SafeRender name="CableSizingAssistant">
                <CableSizingAssistant
                  rigName={displayName}
                  runCount={runCount}
                  configuredCount={configuredCount}
                  systemVoltage={system.voltage ?? 12}
                />
              </SafeRender>

              <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Manual Cable Run Calculator</h3>
                <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>Quick voltage drop calculator for any run. Vdrop = (2 × L × I × ρ) ÷ A.</p>
                <CableRunCalculator />
              </div>

              <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                <h3 className="text-sm font-extrabold mb-3" style={{ color: "var(--color-ink)" }}>Quick Reference: Copper Cable &amp; Fuse Ampacity</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
                        <th className="text-left py-2 px-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Size</th>
                        <th className="text-left py-2 px-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>30C Free Air</th>
                        <th className="text-left py-2 px-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>50C Engine Bay</th>
                        <th className="text-left py-2 px-3 font-bold" style={{ color: "var(--color-ink-faint)" }}>Typical Use</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { size: "1.5mm²", free: "25A", hot: "18A", use: "Small DC loads, LED strips" },
                        { size: "2.5mm²", free: "35A", hot: "26A", use: "DC outlets, pumps, fans" },
                        { size: "4mm²", free: "45A", hot: "34A", use: "Medium loads, solar strings" },
                        { size: "6mm²", free: "55A", hot: "42A", use: "DC-DC input, larger pumps" },
                        { size: "10mm²", free: "70A", hot: "52A", use: "Battery to small inverter" },
                        { size: "16mm²", free: "95A", hot: "72A", use: "Battery to medium inverter" },
                        { size: "25mm²", free: "120A", hot: "90A", use: "Battery to large inverter (12V)" },
                        { size: "35mm²", free: "150A", hot: "115A", use: "Battery to 2000W+ inverter (12V)" },
                        { size: "50mm²", free: "185A", hot: "140A", use: "High-current 12V systems" },
                      ].map((row) => (
                        <tr key={row.size} style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
                          <td className="py-2 px-3 font-bold" style={{ color: "var(--color-ink)" }}>{row.size}</td>
                          <td className="py-2 px-3" style={{ color: "var(--color-ink-muted)" }}>{row.free}</td>
                          <td className="py-2 px-3" style={{ color: "var(--color-ink-muted)" }}>{row.hot}</td>
                          <td className="py-2 px-3" style={{ color: "var(--color-ink-faint)" }}>{row.use}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-[10px] mt-3" style={{ color: "var(--color-ink-faint)" }}>Values are conservative bundled estimates. In 12V systems, voltage drop typically governs over thermal ampacity.</p>
              </div>

              <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                <CableResistancePanel
                  cableRuns={[
                    { id: "r1", label: "Battery → Inverter", from: "battery", to: "inverter", lengthM: 2.5, sizeMm2: 35 },
                    { id: "r2", label: "Battery → MPPT", from: "battery", to: "mppt", lengthM: 1.8, sizeMm2: 16 },
                    { id: "r3", label: "Panels → MPPT", from: "panels", to: "mppt", lengthM: 4.2, sizeMm2: 4 },
                    { id: "r4", label: "Battery → DC-DC", from: "battery", to: "dcdc", lengthM: 3.0, sizeMm2: 10 },
                  ]}
                />
              </div>
            </>
          ) : (
            <div className="rounded-xl border p-6 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}>
              <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-surface-subtle)" }}>
                <i className="ri-plug-line text-base" style={{ color: "var(--color-ink-faint)" }} />
              </div>
              <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>Add components to size cables</p>
              <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-muted)" }}>Add power components (inverter, MPPT, DC-DC charger) to see auto-generated cable sizing.</p>
              <Link to={`/rigs/${system.id}?tab=components`} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80" style={{ background: "var(--color-build)", color: "white" }}>
                <i className="ri-cpu-line text-[10px]" />Go to Components
              </Link>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          TAB: Installation Steps
          ════════════════════════════════════════════════════════════════════ */}
      {activeTab === "steps" && (
        <div className="space-y-6">
          {/* Phase tabs */}
          <div className="flex gap-1 p-1 rounded-xl overflow-x-auto" style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}>
            {installPhases.map((phase) => {
              const phaseDone = phase.steps.filter((s) => completedSteps.has(s.id)).length;
              const isActive = activePhase === phase.id;
              return (
                <button
                  key={phase.id}
                  onClick={() => setActivePhase(phase.id)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap flex-shrink-0 transition-all"
                  style={{
                    background: isActive ? phase.color : "transparent",
                    color: isActive ? "white" : "var(--color-ink-muted)",
                  }}
                >
                  <i className={`${phase.icon} text-xs`} />
                  {phase.label}
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: isActive ? "rgba(255,255,255,0.25)" : "var(--color-surface-muted)", color: isActive ? "white" : "var(--color-ink-faint)" }}>
                    {phaseDone}/{phase.steps.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Progress bar */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
              <div className="h-full rounded-full transition-all duration-500" style={{ width: `${progress}%`, background: "var(--color-learn)" }} />
            </div>
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{doneCount}/{totalCount}</span>
          </div>

          {/* Steps for active phase */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {installPhases.find((p) => p.id === activePhase)?.steps.map((step, idx) => {
              const applicable = isStepApplicable(step, inventory);
              return (
                <div key={step.id} className="relative">
                  {!applicable && (
                    <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl pointer-events-none" style={{ background: "var(--color-surface-subtle)", opacity: 0.5 }}>
                      <span className="text-xs font-bold px-3 py-1 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                        <i className="ri-information-line mr-1" />
                        Not applicable — no {step.requiresComponent === "dcdcCharger" ? "DC-DC charger" : step.requiresComponent === "shorePower" ? "shore power" : step.requiresComponent === "inverter" ? "inverter" : "component"} in rig
                      </span>
                    </div>
                  )}
                  <WireStepCard
                    step={step}
                    index={idx}
                    isCompleted={completedSteps.has(step.id)}
                    isActive={expandedStep === step.id}
                    onToggle={() => { if (applicable) toggleStep(step.id); }}
                    onExpand={() => setExpandedStep(expandedStep === step.id ? null : step.id)}
                    systemId={applicable ? system.id : null}
                  />
                </div>
              );
            })}
          </div>

          {/* Public share */}
          {user && rigCode && (
            <PublicWireGuideShare
              rigCode={rigCode}
              system={system}
              completedSteps={completedSteps}
              safetyChecks={safetyChecks}
              commissioningSteps={commissioningDone}
            />
          )}

          {/* Export */}
          <WireGuidePdfExport
            completedSteps={completedSteps}
            safetyChecks={safetyChecks}
            commissioningSteps={commissioningDone}
            steps={allSteps}
          />

          <SaveResultToSystemV2
            toolLabel="Installation"
            resultSummary={`Installation: ${doneCount}/${totalCount} steps complete. ${system.voltage}V · ${meta?.label ?? ""}`}
            writeBack={system ? {
              component: "panel_tilt",
              payload: { wiringProgress: progress, completedSteps: Array.from(completedSteps), systemId: system.id },
              description: `${doneCount}/${totalCount} installation steps completed`,
            } : undefined}
          />
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          TAB: Commissioning
          ════════════════════════════════════════════════════════════════════ */}
      {activeTab === "commissioning" && (
        <div className="space-y-4">
          <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Commissioning Sequence</h3>
            <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>Power-up order matters. Battery first gives reference voltage. Solar second avoids MPPT fault. Loads last prevents inrush damage.</p>
            <CommissioningSteps onToggle={onCommissioningToggle} completed={commissioningDone} inventory={inventory} voltage={system?.voltage ?? 12} />
          </div>

          <div className="rounded-xl border p-4" style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.15)" }}>
            <div className="flex items-center gap-2 mb-2">
              <i className="ri-alert-line text-sm" style={{ color: "var(--color-danger)" }} />
              <span className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Common Commissioning Mistakes</span>
            </div>
            <div className="space-y-1.5">
              {[
                "Connecting solar before battery → MPPT sees open-circuit voltage and faults",
                "Connecting inverter before battery → inrush current welds BMS contactors",
                "Uncovering panels before connecting → live DC at 40V+ can arc and burn",
                "Applying full load immediately → voltage sag may trip BMS or inverter",
                "Not checking polarity → reversed polarity destroys MPPT instantly",
              ].map((warning, i) => (
                <p key={i} className="text-xs flex items-start gap-2" style={{ color: "var(--color-ink-muted)" }}>
                  <span style={{ color: "var(--color-danger)", flexShrink: 0 }}>{i + 1}.</span>
                  {warning}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          TAB: Safety Checklist
          ════════════════════════════════════════════════════════════════════ */}
      {activeTab === "safety" && (
        <div className="space-y-4">
          <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <h3 className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Safety Checklist</h3>
            <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>
              Every unchecked item is a potential failure mode. Items that don&apos;t apply to your rig are automatically greyed out.
            </p>
            <SafetyChecklist
              onToggle={onSafetyToggle}
              completed={safetyChecks}
              inventory={inventory}
              voltage={system?.voltage ?? 12}
              systemId={system?.id ?? null}
              violations={validation.violations}
            />
          </div>

          <div className="rounded-xl border p-4" style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.15)" }}>
            <div className="flex items-center gap-2 mb-2">
              <i className="ri-fire-line text-sm" style={{ color: "var(--color-danger)" }} />
              <span className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Emergency Procedures</span>
            </div>
            <div className="space-y-2">
              {[
                { label: "If you smell burning", action: "Disconnect main battery fuse IMMEDIATELY. Do not touch hot components. Ventilate area." },
                { label: "If you see arcing", action: "Disconnect power at the source. Arcing indicates loose connection or damaged insulation." },
                { label: "If battery is swelling", action: "Disconnect ALL charging sources. Move away. Call emergency services if LiFePO4 cell vents." },
                { label: "If inverter is smoking", action: "Turn off inverter breaker. Disconnect battery. Do not open inverter casing — capacitors hold charge." },
              ].map((item, i) => (
                <div key={i} className="flex items-start gap-2">
                  <span className="text-[10px] font-black px-1.5 py-0.5 rounded flex-shrink-0" style={{ background: "rgba(239,68,68,0.1)", color: "var(--color-danger)" }}>{i + 1}</span>
                  <div>
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{item.label}</p>
                    <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>{item.action}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════════
          TAB: Hardware Test
          ════════════════════════════════════════════════════════════════════ */}
      {activeTab === "hardware" && (
        <div className="space-y-4">
          <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <CableResistancePanel
              cableRuns={[
                { id: "r1", label: "Battery → Inverter", from: "battery", to: "inverter", lengthM: 2.5, sizeMm2: 35 },
                { id: "r2", label: "Battery → MPPT", from: "battery", to: "mppt", lengthM: 1.8, sizeMm2: 16 },
                { id: "r3", label: "Panels → MPPT", from: "panels", to: "mppt", lengthM: 4.2, sizeMm2: 4 },
                { id: "r4", label: "Battery → DC-DC", from: "battery", to: "dcdc", lengthM: 3.0, sizeMm2: 10 },
              ]}
            />
          </div>

          <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
            <ThermalCameraPanel
              ambientTemp={25}
              nodePositions={{
                battery: { x: 300, y: 320, label: "Battery" },
                inverter: { x: 500, y: 180, label: "Inverter" },
                mppt: { x: 220, y: 60, label: "MPPT" },
                dcdc: { x: 380, y: 60, label: "DC-DC" },
                posBus: { x: 300, y: 200, label: "+ Busbar" },
                negBus: { x: 300, y: 240, label: "- Busbar" },
              }}
            />
          </div>
        </div>
      )}

      {/* ── Rules Registry CTA ── */}
      <div className="mt-10 mb-4">
        <div className="rounded-2xl border p-6" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-2 mb-4">
            <i className="ri-shield-check-line text-lg" style={{ color: "var(--color-learn)" }} />
            <h3 className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Rules Checked</h3>
            {validation.allPassed ? (
              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(34,197,94,0.12)", color: "#16a34a", border: "1px solid rgba(34,197,94,0.25)" }}>
                All {validation.passedCount} pass
              </span>
            ) : (
              <span className="text-[10px] px-2 py-0.5 rounded-full font-bold" style={{ background: "rgba(239,68,68,0.12)", color: "var(--color-danger)", border: "1px solid rgba(239,68,68,0.25)" }}>
                {validation.violations.length} violated
              </span>
            )}
          </div>

          {/* Violations list */}
          {validation.violations.length > 0 && (
            <div className="space-y-2 mb-4">
              <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Violations</p>
              {validation.violations.map((v) => (
                <div key={v.ruleId} className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: v.severity === "hard" ? "rgba(239,68,68,0.06)" : "rgba(249,115,22,0.06)", border: `1px solid ${v.severity === "hard" ? "rgba(239,68,68,0.15)" : "rgba(249,115,22,0.15)"}` }}>
                  <span className="text-[9px] font-black px-1.5 py-0.5 rounded flex-shrink-0 mt-0.5" style={{ background: v.severity === "hard" ? "rgba(239,68,68,0.12)" : "rgba(249,115,22,0.12)", color: v.severity === "hard" ? "var(--color-danger)" : "var(--color-warning)" }}>
                    {v.ruleId}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{v.message}</p>
                    <p className="text-[9px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{v.fixSuggestion}</p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Link to="/rules" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
            <i className="ri-shield-check-line" />Browse All Rules
          </Link>
        </div>
      </div>

      {/* ── Rules Registry CTA (original) ── */}
      <div className="mb-10">
        <div className="rounded-2xl border p-6 flex flex-col sm:flex-row items-center gap-5" style={{ background: "linear-gradient(135deg, rgba(45,106,79,0.06) 0%, rgba(217,119,6,0.04) 100%)", borderColor: "color-mix(in srgb, var(--color-learn) 20%, var(--color-surface-border))" }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl flex-shrink-0" style={{ background: "rgba(45,106,79,0.1)" }}>
            <i className="ri-shield-check-line text-2xl" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <p className="text-sm font-extrabold mb-1" style={{ color: "var(--color-ink)" }}>Want to understand WHY these steps matter?</p>
            <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>The Rules Registry contains expert-validated explanations for every rule in this guide. Challenge rules, read citations, and see real-world case studies from installers.</p>
          </div>
          <Link to="/rules" className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0" style={{ background: "var(--color-learn)" }}>
            <i className="ri-shield-check-line" />Browse Rules
          </Link>
        </div>
      </div>
    </HubShell>
  );
}