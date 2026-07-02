/**
 * BuildGuidePage — Central hub for build tracking
 *
 * Build tab only:
 *   build  → Build Dashboard (progress, tasks, safety, BOM — no topology)
 *
 * Journal, Maintenance, Upgrades, and Tasks have been promoted to
 * their own independent pages in the sidebar.
 */

import { useState, useEffect, useMemo, useCallback } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import HubShell, { type HubTab } from "@/components/feature/HubShell";
import {
  loadAllSystemsAsync,
  loadLocationProfilesAsync,
  type OffGridSystem,
  type LocationProfile,
  SYSTEM_TYPE_META,
  getDisplayName,
} from "@/lib/systemData";
import { loadAllLoadProfilesAsync, type SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import { systemTotalBatteryAh, systemTotalSolarW } from "@/lib/componentsBridge";
import RigBuildDashboard from "@/pages/rig-hub/components/RigBuildDashboard";
import PageSkeleton from "@/components/base/PageSkeleton";
import { Link } from "react-router-dom";

const CALCULATORS = [
  { icon: "ri-calculator-line", label: "Inverter Load Plan", to: "/inverter-load-plan", color: "var(--color-build)" },
  { icon: "ri-flashlight-line", label: "Inverter Sizer", to: "/inverter-sizer", color: "var(--color-warning)" },
  { icon: "ri-battery-charge-line", label: "DC-DC Sizer", to: "/dcdc-sizer", color: "var(--color-travel)" },
  { icon: "ri-stack-line", label: "Battery Bank", to: "/battery-bank", color: "var(--color-success)" },
  { icon: "ri-git-branch-line", label: "Cable Checker", to: "/cable-checker", color: "var(--color-warning)" },
  { icon: "ri-git-branch-line", label: "Wire Guide", to: "/installation", color: "var(--color-success)" },
  { icon: "ri-sun-line", label: "Panel Checker", to: "/panel-checker", color: "var(--color-build)" },
  { icon: "ri-map-pin-line", label: "Panel Positioner", to: "/panel-positioner", color: "var(--color-learn)" },
  { icon: "ri-cpu-line", label: "MPPT Sizer", to: "/mppt-sizer", color: "var(--color-build)" },
  { icon: "ri-flow-chart", label: "Solar Wiring", to: "/solar-wiring", color: "var(--color-build)" },
];

function NoRigSelected({ rigs, onSelectRig }: { rigs: OffGridSystem[]; onSelectRig: (id: string) => void }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-6">
      <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-subtle)" }}>
        <i className="ri-hammer-line text-2xl" style={{ color: "var(--color-build)" }} />
      </div>
      <h1 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Build Guide</h1>
      <p className="text-sm mb-8 text-center max-w-md" style={{ color: "var(--color-ink-muted)" }}>
        Build progress tracking, safety checks, and your bill of materials — all tied to your rig.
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

export default function BuildGuidePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { activeRigId, activeRig, allRigs, setActiveRig } = useActiveRig();

  const [system, setSystem] = useState<OffGridSystem | null>(null);
  const [locationProfiles, setLocationProfiles] = useState<LocationProfile[]>([]);
  const [loadProfile, setLoadProfile] = useState<SavedLoadProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [allSystems, setAllSystems] = useState<OffGridSystem[]>([]);

  const loadSystemData = useCallback(async (rigId: string) => {
    setLoading(true);
    try {
      const [systems, profiles] = await Promise.all([
        loadAllSystemsAsync(user?.id ?? null),
        loadLocationProfilesAsync(undefined, user?.id ?? null),
      ]);
      setAllSystems(systems);
      const target = systems.find((s) => s.id === rigId) ?? null;
      setSystem(target);
      setLocationProfiles(profiles);
      if (target) {
        try {
          const lp = await loadAllLoadProfilesAsync(target.id);
          const found = lp.find((p) => p.setupId === target.id) ?? null;
          setLoadProfile(found);
        } catch {
          setLoadProfile(null);
        }
      }
    } catch {
      showToast("Could not load rig data", "error");
    } finally {
      setLoading(false);
    }
  }, [user?.id, showToast]);

  useEffect(() => {
    if (activeRigId && activeRig) {
      setSystem(activeRig);
      loadSystemData(activeRigId);
    } else if (!activeRigId) {
      loadAllSystemsAsync(user?.id ?? null).then((systems) => {
        setAllSystems(systems);
        setLoading(false);
      }).catch(() => setLoading(false));
    }
  }, [activeRigId, activeRig, user?.id, loadSystemData]);

  useEffect(() => {
    if (!activeRigId && allRigs.length > 0 && allSystems.length === 0) {
      setAllSystems(allRigs);
      setLoading(false);
    }
  }, [activeRigId, allRigs, allSystems.length]);

  const handleSelectRig = useCallback(async (id: string) => {
    await setActiveRig(id);
    await loadSystemData(id);
  }, [setActiveRig, loadSystemData]);

  const handleSystemChanged = useCallback((silent?: boolean) => {
    if (system?.id && !silent) {
      loadSystemData(system.id);
    }
  }, [system?.id, loadSystemData]);

  const displayName = system ? getDisplayName(system) : "Build Guide";

  // Check if active rig has a DC-DC charger
  const hasDcdc = useMemo(() => {
    if (!system) return false;
    const ai = (system as Record<string, unknown>).atomicInventory as Record<string, unknown[]> | undefined;
    const dcdcChargers = ai?.dcdcChargers as Array<Record<string, unknown>> | undefined;
    if (dcdcChargers && dcdcChargers.length > 0) return true;
    const chargeControllers = ai?.chargeControllers as Array<Record<string, unknown>> | undefined;
    const hasDcdcCtrl = chargeControllers?.some((c) => {
      const ctrlType = (c.controllerType as string) ?? "other";
      return ctrlType.includes("dcdc") || ctrlType === "power_hub" || c.sourceAlternator === true;
    }) ?? false;
    if (hasDcdcCtrl) return true;
    return !!system.existingComponents?.dcdc;
  }, [system]);

  const heroStats = useMemo(() => {
    if (!system) return undefined;
    return [
      { label: "voltage", value: `${system.voltage}V`, icon: "ri-flashlight-line" },
      { label: "solar", value: `${systemTotalSolarW(system)}W`, icon: "ri-sun-cloudy-line" },
      { label: "battery", value: `${systemTotalBatteryAh(system)}Ah`, icon: "ri-battery-2-charge-line" },
      { label: "health", value: "—", icon: "ri-heart-pulse-line" },
    ];
  }, [system]);

  if (loading) {
    return <PageSkeleton />;
  }

  if (!system) {
    return <NoRigSelected rigs={allSystems} onSelectRig={handleSelectRig} />;
  }

  return (
    <HubShell
      hubName="Build Guide"
      hubTagline={displayName}
      hubColor="var(--color-build)"
      hubIcon="ri-hammer-line"
      heroCTA={{ label: "All Rigs", to: "/rigs", icon: "ri-truck-line" }}
      heroSecondaryCTA={{ label: "Rig Hub", to: `/rigs/${system.id}`, icon: "ri-dashboard-line" }}
      heroStats={heroStats}
      seoTitle="Build Guide — Progress, Safety & BOM | DIY Off-Grid Advisor"
      seoDescription="Track your build progress, run safety checks, and generate your bill of materials. Everything scoped to your current rig."
      seoKeywords="van build guide, build progress tracker, off-grid safety checklist, BOM generator"
      canonical="/build-hub"
      pageContext={{
        icon: "ri-hammer-line",
        heading: "Build your rig",
        description: "Track build progress, run safety checks, manage your bill of materials, and stay on top of tasks — all scoped to your current rig.",
        color: "var(--color-build)",
        aiPage: "build-guide",
      }}
    >
      <RigBuildDashboard
        system={system}
        locationProfiles={locationProfiles}
        loadProfile={loadProfile}
        onSystemChanged={handleSystemChanged}
        mode="build"
      />

      {/* Quick Links to Calculators */}
      <div className="mt-6">
        <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
              <i className="ri-tools-line text-xs" style={{ color: "var(--color-build)" }} />
            </div>
            <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>All Calculators</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {CALCULATORS.map((calc) => {
              // Override DC-DC Sizer link when rig already has a DCDC
              const isDcdc = calc.to === "/dcdc-sizer";
              const linkTo = isDcdc && hasDcdc ? "/rig-hub?tab=components" : calc.to;
              const linkLabel = isDcdc && hasDcdc ? "DC-DC (View)" : calc.label;
              const linkIcon = isDcdc && hasDcdc ? "ri-eye-line" : calc.icon;
              return (
                <Link
                  key={calc.to}
                  to={linkTo}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-all hover:opacity-80 text-left"
                  style={{ background: "var(--color-surface-subtle)" }}
                >
                  <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `color-mix(in srgb, ${calc.color} 12%, transparent)` }}>
                    <i className={`${linkIcon} text-[10px]`} style={{ color: calc.color }} />
                  </div>
                  <span className="text-[10px] font-medium truncate" style={{ color: "var(--color-ink-muted)" }}>{linkLabel}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </HubShell>
  );
}