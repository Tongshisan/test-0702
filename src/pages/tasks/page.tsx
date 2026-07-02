/**
 * TasksPage — Unified task list for the active rig
 *
 * Replaces the "GTD" tab in the old Build Guide. Consolidates:
 *   • Rig build tasks (from RigHubTasks)
 *   • Maintenance tasks (from MaintenanceTasks)
 *   • Offload inbox items linked to this rig
 *
 * All in one place — one task list to rule them all.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useOffloadCount } from "@/hooks/useOffloadCount";
import Shell from "@/components/feature/Shell";
import { SafeRender } from "@/components/base/SafeRender";
import {
  loadLocationProfilesAsync,
  type OffGridSystem,
  type LocationProfile,
  SYSTEM_TYPE_META,
  getDisplayName,
} from "@/lib/systemData";
import { loadAllLoadProfilesAsync, type SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import RigHubTasks from "@/pages/rig-hub/components/RigHubTasks";
import MaintenanceTasks from "@/pages/rig-hub/components/maintenance/MaintenanceTasks";
import PageSkeleton from "@/components/base/PageSkeleton";

function NoRigSelected({ rigs, onSelectRig }: { rigs: OffGridSystem[]; onSelectRig: (id: string) => void }) {
  const navigate = useNavigate();
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-6">
      <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-subtle)" }}>
        <i className="ri-task-line text-2xl" style={{ color: "var(--color-build)" }} />
      </div>
      <h1 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Tasks</h1>
      <p className="text-sm mb-8 text-center max-w-md" style={{ color: "var(--color-ink-muted)" }}>
        All your rig tasks in one place — build, maintenance, and captured items.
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
          <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>No rigs yet — create one first.</p>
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

export default function TasksPage() {
  const { user } = useAuth();
  const { activeRigId, activeRig, allRigs, loading: rigsLoading, setActiveRig, refreshRigs } = useActiveRig();

  // system IS activeRig — no duplicated Supabase fetch needed
  const system = activeRig;

  const [locationProfiles, setLocationProfiles] = useState<LocationProfile[]>([]);
  const [loadProfile, setLoadProfile] = useState<SavedLoadProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<"build" | "maintenance" | "inbox">("build");
  const [pageError, setPageError] = useState<string | null>(null);
  const offloadBreakdown = useOffloadCount();

  useEffect(() => {
    setPageError(null);
  }, [activeRigId]);

  useEffect(() => {
    if (!activeRigId || !system) return;
    setLoading(true);
    Promise.all([
      loadLocationProfilesAsync(undefined, user?.id ?? null),
      loadAllLoadProfilesAsync(activeRigId),
    ]).then(([profiles, lp]) => {
      setLocationProfiles(profiles);
      const found = lp.find((p) => p.setupId === activeRigId) ?? null;
      setLoadProfile(found);
      setLoading(false);
    }).catch(() => {
      setPageError("Could not load task data. Please try refreshing.");
      setLoading(false);
    });
  }, [activeRigId, system, user?.id]);

  const handleSelectRig = useCallback(async (id: string) => {
    try {
      await setActiveRig(id);
    } catch {
      setPageError("Could not switch rig. Please try again.");
    }
  }, [setActiveRig]);

  if (rigsLoading || loading) return <PageSkeleton />;
  if (!system) return <NoRigSelected rigs={allRigs} onSelectRig={handleSelectRig} />;

  const displayName = getDisplayName(system);
  const meta = SYSTEM_TYPE_META[system.type] ?? SYSTEM_TYPE_META.van;

  const sectionTabs = [
    { id: "build" as const, label: "Build Tasks", icon: "ri-hammer-line", desc: "Component & wiring tasks" },
    { id: "maintenance" as const, label: "Maintenance", icon: "ri-tools-line", desc: "Service & upkeep todos" },
    { id: "inbox" as const, label: "Offload Inbox", icon: "ri-brain-line", desc: "Captured items to process", badge: offloadBreakdown.inbox || undefined },
  ];

  const errorBanner = pageError ? (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl mb-4"
      style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 25%, transparent)" }}
    >
      <i className="ri-error-warning-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
      <p className="text-xs flex-1" style={{ color: "var(--color-ink)" }}>{pageError}</p>
      <button
        onClick={() => { setPageError(null); refreshRigs(); }}
        className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
        style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-muted)" }}
      >
        <i className="ri-refresh-line" /> Retry
      </button>
    </div>
  ) : null;

  return (
    <Shell
      seoTitle={`${displayName} — Tasks | DIY Off-Grid Advisor`}
      seoDescription={`Unified task list for ${displayName}. Build tasks, maintenance reminders, and captured offload items — all in one place.`}
      seoKeywords="rig tasks, offload inbox, build checklist, maintenance todos, GTD"
      canonical="/tasks"
      header={
        <div className="border-b border-background-200/70">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                <i className="ri-task-line text-sm" style={{ color: "var(--color-build)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-lg font-black" style={{ color: "var(--color-ink)" }}>Tasks</h1>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{displayName} · {meta.label}</p>
              </div>
              <Link to="/offload" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-build) 10%, transparent)", color: "var(--color-build)" }}>
                <i className="ri-brain-line text-[10px]" />
                Full Offload
                {offloadBreakdown.inbox > 0 && (
                  <span className="w-4 h-4 flex items-center justify-center rounded-full text-[8px] font-black text-white" style={{ background: "var(--color-danger)" }}>
                    {offloadBreakdown.inbox > 9 ? "9+" : offloadBreakdown.inbox}
                  </span>
                )}
              </Link>
            </div>
          </div>
        </div>
      }
    >
      {errorBanner}

      {/* Section toggle */}
      <div className="flex items-center gap-1 p-1 rounded-xl mb-6" style={{ background: "var(--color-surface-subtle)" }}>
        {sectionTabs.map((s) => (
          <button
            key={s.id}
            onClick={() => setActiveSection(s.id)}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-xs font-bold cursor-pointer transition-all whitespace-nowrap"
            style={
              activeSection === s.id
                ? { background: "var(--color-card)", color: "var(--color-build)" }
                : { background: "transparent", color: "var(--color-ink-muted)" }
            }
          >
            <i className={`${s.icon} text-sm`} />
            {s.label}
            {s.badge !== undefined && s.badge > 0 && (
              <span
                className="flex items-center justify-center min-w-[18px] h-4 rounded-full text-[8px] font-black text-white px-1"
                style={{ background: "var(--color-danger)" }}
              >
                {s.badge}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Section content */}
      {activeSection === "build" && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
              <i className="ri-hammer-line text-xs" style={{ color: "var(--color-build)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Build Tasks</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Component setup, wiring, and system configuration.</p>
            </div>
          </div>
          <SafeRender name="RigHubTasks">
            <RigHubTasks system={system} locationProfiles={locationProfiles} loadProfile={loadProfile} />
          </SafeRender>
        </div>
      )}

      {activeSection === "maintenance" && (
        <div>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)" }}>
              <i className="ri-tools-line text-xs" style={{ color: "var(--color-warning)" }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Maintenance Tasks</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Service reminders, upkeep todos, and captured maintenance items.</p>
            </div>
          </div>
          <SafeRender name="MaintenanceTasks">
            <MaintenanceTasks systemId={system.id} systemName={displayName} />
          </SafeRender>
        </div>
      )}

      {activeSection === "inbox" && (
        <div>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                <i className="ri-brain-line text-xs" style={{ color: "var(--color-build)" }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Offload Inbox</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  {offloadBreakdown.inbox} unprocessed · {offloadBreakdown.tasks} tasks · {offloadBreakdown.waiting} waiting
                </p>
              </div>
            </div>
            <Link
              to="/offload"
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-build)" }}
            >
              <i className="ri-inbox-line text-[10px]" />Open Offload
            </Link>
          </div>

          <div
            className="rounded-xl border p-6 text-center"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}
          >
            <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-build) 8%, transparent)" }}>
              <i className="ri-brain-line text-xl" style={{ color: "var(--color-build)" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>
              {offloadBreakdown.inbox > 0 ? `${offloadBreakdown.inbox} items waiting to be processed` : "Your inbox is clear"}
            </p>
            <p className="text-xs mb-4" style={{ color: "var(--color-ink-muted)" }}>
              {offloadBreakdown.inbox > 0
                ? "Head to the full Offload page to triage and process your captured items."
                : "Use Cmd+K or the capture button in the top bar to quick-capture thoughts, tasks, and ideas."}
            </p>
            <Link
              to="/offload"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-build)" }}
            >
              <i className="ri-inbox-line text-[10px]" />
              {offloadBreakdown.inbox > 0 ? "Process Inbox" : "Go to Offload"}
            </Link>
          </div>
        </div>
      )}
    </Shell>
  );
}