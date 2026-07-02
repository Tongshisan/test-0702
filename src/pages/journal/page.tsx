/**
 * JournalPage — Standalone build journal for the active rig
 *
 * Promoted from Build Guide tab to its own sidebar entry.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useUserTier } from "@/hooks/useUserTier";
import Shell from "@/components/feature/Shell";
import {
  loadAllSystemsAsync,
  type OffGridSystem,
  SYSTEM_TYPE_META,
  getDisplayName,
} from "@/lib/systemData";
import { useFeatureAccess } from "@/hooks/useFeatureAccess";
import UpgradePrompt from "@/components/feature/UpgradePrompt";
import RigJournalTab from "@/pages/rig-hub/components/RigJournalTab";
import PageSkeleton from "@/components/base/PageSkeleton";

function NoRigSelected({ rigs, onSelectRig }: { rigs: OffGridSystem[]; onSelectRig: (id: string) => void }) {
  const navigate = useNavigate();
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-6">
      <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-subtle)" }}>
        <i className="ri-book-open-line text-2xl" style={{ color: "var(--color-learn)" }} />
      </div>
      <h1 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Rig Journal</h1>
      <p className="text-sm mb-8 text-center max-w-md" style={{ color: "var(--color-ink-muted)" }}>
        Log purchases, installs, milestones, and issues for your rig.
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
            style={{ background: "var(--color-learn)" }}
          >
            <i className="ri-add-line" /> Create Your First Rig
          </button>
        </div>
      )}
    </div>
  );
}

export default function JournalPage() {
  const { user } = useAuth();
  const { activeRigId, activeRig, allRigs, setActiveRig } = useActiveRig();
  const access = useFeatureAccess("build_journal");
  const [system, setSystem] = useState<OffGridSystem | null>(null);
  const [allSystems, setAllSystems] = useState<OffGridSystem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (activeRigId && activeRig) {
      setSystem(activeRig);
      loadAllSystemsAsync(user?.id ?? null).then((systems) => {
        setAllSystems(systems);
        setLoading(false);
      }).catch(() => setLoading(false));
    } else if (!activeRigId) {
      loadAllSystemsAsync(user?.id ?? null).then((systems) => {
        setAllSystems(systems);
        setLoading(false);
      }).catch(() => setLoading(false));
    }
  }, [activeRigId, activeRig, user?.id]);

  useEffect(() => {
    if (!activeRigId && allRigs.length > 0 && allSystems.length === 0) {
      setAllSystems(allRigs);
      setLoading(false);
    }
  }, [activeRigId, allRigs, allSystems.length]);

  const handleSelectRig = useCallback(async (id: string) => {
    await setActiveRig(id);
  }, [setActiveRig]);

  if (loading) return <PageSkeleton />;
  if (!system) return <NoRigSelected rigs={allSystems} onSelectRig={handleSelectRig} />;

  const displayName = getDisplayName(system);
  const meta = SYSTEM_TYPE_META[system.type] ?? SYSTEM_TYPE_META.van;

  return (
    <Shell
      seoTitle={`${displayName} — Build Journal | DIY Off-Grid Advisor`}
      seoDescription={`Track every purchase, installation, milestone, and issue for ${displayName}. Build a complete record of your ${meta.label} off-grid system.`}
      seoKeywords="build journal, van build log, off-grid install tracker, solar build diary"
      canonical="/journal"
      header={
        <div className="border-b border-background-200/70">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)" }}>
                <i className="ri-book-open-line text-sm" style={{ color: "var(--color-learn)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="text-lg font-black" style={{ color: "var(--color-ink)" }}>Journal</h1>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{displayName} · {meta.label}</p>
              </div>
              <Link to="/build-hub" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap" style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-muted)" }}>
                <i className="ri-hammer-line text-[10px]" />Build Guide
              </Link>
              <Link to={`/rigs/${system.id}`} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-learn)" }}>
                <i className="ri-dashboard-line text-[10px]" />Rig Hub
              </Link>
            </div>
          </div>
        </div>
      }
    >
      {!access.canAccess ? (
        <UpgradePrompt
          variant="inline"
          feature="build_journal"
          title="Rig Journal is a Builder feature"
          description="Log every purchase, installation, and milestone of your rig. Track costs and build a complete record."
          ctaLabel={user ? "Upgrade to Builder" : "Sign Up Free"}
          onClose={() => {}}
        />
      ) : (
        <RigJournalTab system={system} onSystemChanged={() => {}} />
      )}
    </Shell>
  );
}