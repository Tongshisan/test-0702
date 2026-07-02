/**
 * UpgradesPage — Standalone upgrade roadmap for the active rig
 *
 * Promoted from Build Guide tab to its own sidebar entry.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useUserTier } from "@/hooks/useUserTier";
import Shell from "@/components/feature/Shell";
import { SafeRender } from "@/components/base/SafeRender";
import {
  loadLocationProfilesAsync,
  type OffGridSystem,
  type LocationProfile,
  SYSTEM_TYPE_META,
  getDisplayName,
} from "@/lib/systemData";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import RigUpgradeTab from "@/pages/rig-hub/components/RigUpgradeTab";
import PageSkeleton from "@/components/base/PageSkeleton";

function NoRigSelected({ rigs, onSelectRig }: { rigs: OffGridSystem[]; onSelectRig: (id: string) => void }) {
  const navigate = useNavigate();
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-6">
      <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-subtle)" }}>
        <i className="ri-arrow-up-circle-line text-2xl" style={{ color: "var(--color-info)" }} />
      </div>
      <h1 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Upgrade Roadmap</h1>
      <p className="text-sm mb-8 text-center max-w-md" style={{ color: "var(--color-ink-muted)" }}>
        Staged upgrade path based on your current equipment and planned loads.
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
            style={{ background: "var(--color-info)" }}
          >
            <i className="ri-add-line" /> Create Your First Rig
          </button>
        </div>
      )}
    </div>
  );
}

export default function UpgradesPage() {
  const { user } = useAuth();
  const { activeRigId, activeRig, allRigs, loading: rigsLoading, setActiveRig, refreshRigs } = useActiveRig();
  const access = useFeatureAccess("upgrade_planner");

  // system IS activeRig — no duplicated Supabase fetch needed
  const system = activeRig;

  const [locationProfiles, setLocationProfiles] = useState<LocationProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    setPageError(null);
  }, [activeRigId]);

  useEffect(() => {
    if (!activeRigId || !system) return;
    setLoading(true);
    loadLocationProfilesAsync(undefined, user?.id ?? null).then((profiles) => {
      setLocationProfiles(profiles);
      setLoading(false);
    }).catch(() => {
      setPageError("Could not load location profiles. Please try refreshing.");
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
      seoTitle={`${displayName} — Upgrade Roadmap | DIY Off-Grid Advisor`}
      seoDescription={`Personalised staged upgrade path for ${displayName}. Know what to buy next, in what order, and why — based on your actual equipment.`}
      seoKeywords="off-grid upgrade planner, solar upgrade path, van electrical upgrades, battery expansion"
      canonical="/upgrades"
      header={
        <div className="border-b border-background-200/70">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-info) 12%, transparent)" }}>
                <i className="ri-arrow-up-circle-line text-sm" style={{ color: "var(--color-info)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-lg font-black" style={{ color: "var(--color-ink)" }}>Upgrade Roadmap</h1>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{displayName} · {meta.label}</p>
              </div>
              <Link to="/build-hub" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
                <i className="ri-hammer-line text-[10px]" />Build Guide
              </Link>
            </div>
          </div>
        </div>
      }
    >
      {errorBanner}

      {!access.canAccess ? (
        <UpgradePrompt
          variant="inline"
          feature="upgrade_planner"
          title="Upgrade Planner is a Builder feature"
          description="Get a personalised, staged upgrade roadmap based on your actual equipment and planned loads."
          ctaLabel={user ? "Upgrade to Builder" : "Sign Up Free"}
          onClose={() => {}}
        />
      ) : (
        <SafeRender name="RigUpgradeTab">
          <RigUpgradeTab system={system} locationProfile={locationProfiles[0] ?? null} />
        </SafeRender>
      )}
    </Shell>
  );
}