/**
 * Diagnose Page — Interactive Diagnostic Wizard
 *
 * Symptom-first AI diagnosis for off-grid electrical systems.
 * Routes: /diagnose
 */

import { useEffect, useState } from "react";
import { setPageContext } from "@/hooks/usePageContext";
import { useSearchParams } from "react-router-dom";
import HubShell from "@/components/feature/HubShell";
import { loadAllSystemsAsync, getActiveSystemId, type OffGridSystem } from "@/lib/systemData";
import { useAuth } from "@/contexts/AuthContext";
import DiagnosticWizard from "./components/DiagnosticWizard";
import IntentBreadcrumb from "@/components/feature/IntentBreadcrumb";

const TABS = [
  { id: "diagnose", label: "Diagnose", icon: "ri-stethoscope-line" },
];

export default function DiagnosePage() {
  const { user } = useAuth();
  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);
  const [systemsLoading, setSystemsLoading] = useState(true);

  const [searchParams] = useSearchParams();

  useEffect(() => {
    setPageContext("/diagnose", {});
    setSystemsLoading(true);
    loadAllSystemsAsync().then((all) => {
      setSystems(all);
      // If arriving from wizard with a rigId, pre-select that rig
      const wizardRigId = searchParams.get("rigId");
      const activeId = (wizardRigId && all.find((s) => s.id === wizardRigId))
        ? wizardRigId
        : getActiveSystemId() ?? all[0]?.id ?? null;
      setSelectedSystemId(activeId);
      setSystemsLoading(false);
    }).catch(() => setSystemsLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedSystem = systems.find((s) => s.id === selectedSystemId) ?? null;

  const rightSidebar = (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Related</p>
        <div className="flex flex-col gap-2">
          <a href="/fault-codes" className="flex items-center gap-2 text-xs font-semibold cursor-pointer" style={{ color: "var(--color-learn)" }}>
            <i className="ri-error-warning-line" />Fault Code Database
          </a>
          <a href="/troubleshooting" className="flex items-center gap-2 text-xs font-semibold cursor-pointer" style={{ color: "var(--color-learn)" }}>
            <i className="ri-question-line" />Troubleshooting Guide
          </a>
          <a href="/support-hub" className="flex items-center gap-2 text-xs font-semibold cursor-pointer" style={{ color: "var(--color-learn)" }}>
            <i className="ri-customer-service-line" />Ask Watt
          </a>
        </div>
      </div>
    </div>
  );

  return (
    <HubShell
      hubName="Diagnose"
      hubTagline="Find and fix issues fast."
      hubColor="#ef4444"
      hubIcon="ri-stethoscope-line"
      hubTheme="build"
      tabs={TABS}
      activeTab="diagnose"
      rightSidebar={rightSidebar}
      seoTitle="Interactive Diagnostic Wizard | DIY Off-Grid Advisor"
      seoDescription="AI-powered symptom diagnosis for off-grid solar systems. Find the cause, get fix steps, and resolve electrical issues."
      seoKeywords="off-grid diagnosis, solar troubleshooting, battery fault, MPPT error, inverter alarm"
      canonical="/diagnose"
    >
      <IntentBreadcrumb sourceLabel="Here to diagnose your new rig" />

      {!user ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#fef2f2", border: "1px solid #fecaca" }}>
            <i className="ri-stethoscope-line text-2xl" style={{ color: "#f87171" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Sign in to use the diagnostic wizard</p>
          <p className="text-xs max-w-xs leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
            Create a free account to diagnose issues with your actual system components.
          </p>
          <a href="/auth" className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer" style={{ background: "#1a5c3a" }}>
            <i className="ri-login-box-line" />Sign In
          </a>
        </div>
      ) : (
        <div className="space-y-6">
          {/* System selector */}
          {systems.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>Diagnosing:</span>
              {systems.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedSystemId(s.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all"
                  style={{
                    background: selectedSystemId === s.id ? "#1a5c3a" : "var(--color-surface-alt)",
                    color: selectedSystemId === s.id ? "white" : "var(--color-ink-muted)",
                  }}
                >
                  {s.name}
                </button>
              ))}
            </div>
          )}

          {systemsLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-2 rounded-full animate-spin" style={{ borderColor: "rgba(26,92,58,0.2)", borderTopColor: "#1a5c3a" }} />
            </div>
          ) : (
            <DiagnosticWizard system={selectedSystem} />
          )}
        </div>
      )}
    </HubShell>
  );
}