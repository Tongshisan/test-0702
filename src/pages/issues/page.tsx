/**
 * IssuesPage — System health and predictive diagnostics for the active rig
 *
 * Dedicated home for monitoring-driven alerts, health predictions, and
 * connection status. Consolidates what was previously buried inside
 * AtAGlancePanel and RigHubTasks tabs.
 */

import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { usePredictiveMaintenance } from "@/hooks/usePredictiveMaintenance";
import { supabase } from "@/lib/supabase";
import Shell from "@/components/feature/Shell";
import { SafeRender } from "@/components/base/SafeRender";
import {
  loadLocationProfilesAsync,
  type OffGridSystem,
  SYSTEM_TYPE_META,
  getDisplayName,
} from "@/lib/systemData";
import { getCurrentSeasonForHemisphere, getSeasonName } from "@/lib/seasonDetect";
import PageSkeleton from "@/components/base/PageSkeleton";

// ── Types ────────────────────────────────────────────────────────────────────
interface MonitoringConnection {
  id: string;
  provider: string;
  display_name: string | null;
  device_model: string | null;
  is_active: boolean;
  last_sync_at: string | null;
  last_error: string | null;
}

const SEVERITY_CONFIG: Record<string, { bg: string; color: string; label: string }> = {
  urgent: { bg: "var(--color-danger)", color: "#fff", label: "URGENT" },
  action: { bg: "var(--color-warning)", color: "#1c1c1c", label: "ACTION" },
  watch: { bg: "color-mix(in srgb, var(--color-build) 12%, transparent)", color: "var(--color-build)", label: "WATCH" },
  info: { bg: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", label: "INFO" },
};

const HEALTH_LABEL: Record<string, string> = {
  excellent: "All clear — no issues detected",
  good: "Minor items to watch",
  fair: "Some issues need attention",
  poor: "Several problems require action",
  critical: "Immediate action needed",
};

// ── No Rig Selected ──────────────────────────────────────────────────────────
function NoRigSelected({ rigs, onSelectRig }: { rigs: OffGridSystem[]; onSelectRig: (id: string) => void }) {
  const navigate = useNavigate();
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center px-6">
      <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-subtle)" }}>
        <i className="ri-alert-line text-2xl" style={{ color: "var(--color-build)" }} />
      </div>
      <h1 className="text-xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Issues</h1>
      <p className="text-sm mb-8 text-center max-w-md" style={{ color: "var(--color-ink-muted)" }}>
        System diagnostics, predictive alerts, and monitoring health — all driven by your live hardware data.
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

// ── Monitoring Connection Card ───────────────────────────────────────────────
function MonitoringStatusCard({ systemId }: { systemId: string }) {
  const { user } = useAuth();
  const [connections, setConnections] = useState<MonitoringConnection[]>([]);
  const [dataState, setDataState] = useState<"loading" | "none" | { count: number; days: number }>("loading");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !systemId) { setLoading(false); setDataState("none"); return; }
    supabase
      .from("monitoring_connections")
      .select("id, provider, display_name, device_model, is_active, last_sync_at, last_error")
      .eq("user_id", user.id)
      .eq("system_id", systemId)
      .then(({ data }) => {
        const conns = (data as MonitoringConnection[]) ?? [];
        setConnections(conns);
        if (conns.length === 0) {
          checkReadingsFallback(30);
        } else {
          setLoading(false);
          setDataState("none");
        }
      })
      .catch((err) => {
        console.error("Failed to load monitoring connections:", err);
        setLoading(false);
        setDataState("none");
      });

    async function checkReadingsFallback(days: number) {
      try {
        const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
        const { count, error } = await supabase
          .from("monitoring_readings")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user!.id)
          .eq("system_id", systemId)
          .gte("recorded_at", cutoff);

        if (error) {
          console.error("Failed to check monitoring readings:", error);
          setDataState("none");
          setLoading(false);
          return;
        }

        const c = count ?? 0;
        if (c >= 5) {
          setDataState({ count: c, days });
          setLoading(false);
          return;
        }

        if (days === 30) { checkReadingsFallback(60); return; }
        if (days === 60) { checkReadingsFallback(90); return; }

        setDataState("none");
        setLoading(false);
      } catch (err) {
        console.error("Readings fallback check failed:", err);
        setDataState("none");
        setLoading(false);
      }
    }
  }, [user, systemId]);

  if (loading) {
    return (
      <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="animate-pulse space-y-3">
          <div className="h-4 w-32 rounded" style={{ background: "var(--color-surface-subtle)" }} />
          <div className="h-8 w-full rounded-lg" style={{ background: "var(--color-surface-subtle)" }} />
        </div>
      </div>
    );
  }

  if (connections.length === 0) {
    if (typeof dataState === "object") {
      const { count, days } = dataState;
      return (
        <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}>
              <i className="ri-radar-line text-sm" style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Monitoring data detected</p>
                <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  {count} readings · {days}d
                </span>
              </div>
              <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                Your hardware is sending readings but hasn't been formally linked yet. Set up a connection for richer diagnostics.
              </p>
              <Link
                to="/monitoring-connect"
                className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)", color: "var(--color-build)" }}
              >
                <i className="ri-link text-[10px]" /> Link Hardware
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 10%, transparent)" }}>
            <i className="ri-plug-line text-sm" style={{ color: "var(--color-warning)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>No monitoring connected</p>
            <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              Connect your Renogy ONE Core, Victron VRM, or other hardware to get real-time diagnostics and predictive alerts.
            </p>
            <Link
              to="/monitoring-connect"
              className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-build)" }}
            >
              <i className="ri-plug-line text-[10px]" /> Connect Monitoring
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const onlineCount = connections.filter((c) => c.is_active).length;
  const hasErrors = connections.some((c) => c.last_error);
  const lastSync = connections.reduce((latest, c) => {
    if (!c.last_sync_at) return latest;
    return !latest || c.last_sync_at > latest ? c.last_sync_at : latest;
  }, "" as string | null);

  return (
    <div className="rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <div className="flex items-center gap-2 mb-3">
        <div
          className="w-2 h-2 rounded-full flex-shrink-0"
          style={{ background: onlineCount > 0 ? "var(--color-success)" : "var(--color-danger)" }}
        />
        <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
          {onlineCount > 0 ? `${onlineCount} monitoring connection${onlineCount > 1 ? "s" : ""} online` : "Monitoring offline"}
        </p>
      </div>
      <div className="space-y-1.5">
        {connections.map((conn) => (
          <div key={conn.id} className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                style={{ background: conn.is_active ? "var(--color-success)" : "var(--color-danger)" }}
              />
              <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
                {conn.display_name ?? conn.provider}
                {conn.device_model && ` (${conn.device_model})`}
              </span>
              {conn.last_error && (
                <span className="text-[10px] truncate max-w-[200px]" style={{ color: "var(--color-danger)" }} title={conn.last_error}>
                  {conn.last_error}
                </span>
              )}
            </div>
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {conn.last_sync_at ? new Date(conn.last_sync_at).toLocaleString() : "Never"}
            </span>
          </div>
        ))}
      </div>
      {lastSync && (
        <p className="text-[10px] mt-2" style={{ color: "var(--color-ink-faint)" }}>
          Last sync: {new Date(lastSync).toLocaleString()}
        </p>
      )}
      {hasErrors && (
        <Link
          to="/monitoring-connect"
          className="inline-flex items-center gap-1 mt-2 text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-build)" }}
        >
          <i className="ri-settings-3-line text-[9px]" /> Check settings
        </Link>
      )}
    </div>
  );
}

// ── Quick Links ──────────────────────────────────────────────────────────────
function QuickLinks({ systemId }: { systemId: string }) {
  const links = [
    { label: "Cable Checker", to: "/cable-checker", icon: "ri-git-branch-line", desc: "Verify cable sizing" },
    { label: "Rig Components", to: `/rigs/${systemId}?tab=components`, icon: "ri-cpu-line", desc: "Review logged hardware" },
    { label: "Wire Guide", to: "/installation", icon: "ri-flashlight-line", desc: "Wiring standards & safety" },
    { label: "Diagnose", to: "/diagnose", icon: "ri-stethoscope-line", desc: "Run system diagnostic" },
    { label: "Monitoring", to: "/monitoring-connect", icon: "ri-radar-line", desc: "Manage connections" },
  ];

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
      <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Quick Actions</p>
      </div>
      <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
        {links.map((link) => (
          <Link
            key={link.to}
            to={link.to}
            className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-all hover:opacity-80"
            style={{ color: "var(--color-ink)" }}
          >
            <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "var(--color-surface-subtle)" }}>
              <i className={`${link.icon} text-xs`} style={{ color: "var(--color-ink-muted)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold whitespace-nowrap">{link.label}</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{link.desc}</p>
            </div>
            <i className="ri-arrow-right-s-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
          </Link>
        ))}
      </div>
    </div>
  );
}

// ── Prediction Row ────────────────────────────────────────────────────────
function PredictionCard({
  prediction,
  expanded,
  onToggle,
}: {
  prediction: ReturnType<typeof usePredictiveMaintenance>["predictions"][number];
  expanded: boolean;
  onToggle: () => void;
}) {
  const cfg = SEVERITY_CONFIG[prediction.severity] ?? SEVERITY_CONFIG.info;

  return (
    <div
      className="rounded-xl border overflow-hidden transition-all"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <button onClick={onToggle} className="w-full flex items-start gap-3 p-4 text-left cursor-pointer">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
          style={{
            background: cfg.bg,
            color: cfg.color,
          }}
        >
          <i className={
            prediction.severity === "urgent" ? "ri-error-warning-fill text-sm" :
            prediction.severity === "action" ? "ri-error-warning-line text-sm" :
            prediction.severity === "watch" ? "ri-eye-line text-sm" :
            "ri-information-line text-sm"
          } />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{prediction.title}</p>
            <span
              className="text-[8px] font-black px-1.5 py-0.5 rounded-full flex-shrink-0"
              style={{ background: cfg.bg, color: cfg.color }}
            >
              {cfg.label}
            </span>
          </div>
          <p className="text-xs mt-1" style={{ color: "var(--color-ink-muted)" }}>{prediction.description}</p>
          {expanded && (
            <div className="mt-3 space-y-3">
              <div className="rounded-lg p-3" style={{ background: "var(--color-surface-subtle)" }}>
                <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>
                  Recommended Action
                </p>
                <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink)" }}>{prediction.recommendedAction}</p>
              </div>
              {prediction.estimatedDaysUntilIssue != null && (
                <div className="flex items-center gap-2 text-[11px]" style={{ color: cfg.color }}>
                  <i className="ri-time-line text-xs" />
                  <span className="font-bold">Est. {prediction.estimatedDaysUntilIssue} days until issue</span>
                </div>
              )}
              {prediction.confidence > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold" style={{ color: "var(--color-ink-faint)" }}>Confidence:</span>
                  <div className="h-1.5 w-24 rounded-full overflow-hidden" style={{ background: "var(--color-surface-subtle)" }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.round(prediction.confidence * 100)}%`,
                        background: cfg.color,
                      }}
                    />
                  </div>
                  <span className="text-[10px] font-bold" style={{ color: cfg.color }}>{Math.round(prediction.confidence * 100)}%</span>
                </div>
              )}
              {prediction.historicalEvidence.length > 0 && (
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "var(--color-ink-faint)" }}>Evidence</p>
                  <div className="flex flex-col gap-1">
                    {prediction.historicalEvidence.map((e, i) => (
                      <div key={i} className="flex items-start gap-1.5">
                        <i className="ri-bar-chart-line text-[9px] mt-0.5 flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
                        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{e}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        <i
          className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm flex-shrink-0 mt-1`}
          style={{ color: "var(--color-ink-faint)" }}
        />
      </button>
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function IssuesPage() {
  const { user } = useAuth();
  const { activeRigId, activeRig, allRigs, loading: rigsLoading, setActiveRig, refreshRigs } = useActiveRig();

  // system IS activeRig — no duplicated Supabase fetch needed
  const system = activeRig;

  const [locationLat, setLocationLat] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [pageError, setPageError] = useState<string | null>(null);

  const { predictions, isLoading: predsLoading, overallHealth, refresh } = usePredictiveMaintenance(
    system?.id ?? null,
    system?.voltage ?? 12
  );

  const healthColor =
    overallHealth === "excellent" ? "var(--color-success)" :
    overallHealth === "good" ? "var(--color-build)" :
    overallHealth === "fair" ? "var(--color-warning)" :
    "var(--color-danger)";

  useEffect(() => {
    setPageError(null);
  }, [activeRigId]);

  useEffect(() => {
    if (!activeRigId || !system) return;
    setLoading(true);
    // Load location profile for seasonal notes
    loadLocationProfilesAsync(activeRigId, user?.id ?? null).then((profiles) => {
      const activeProfile = system.activeLocationProfileId
        ? profiles.find((p) => p.id === system.activeLocationProfileId)
        : profiles[0];
      setLocationLat(activeProfile?.lat ?? null);
      setLoading(false);
    }).catch(() => {
      setPageError("Could not load location data. Seasonal notes may be unavailable.");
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

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  if (rigsLoading || loading) return <PageSkeleton />;
  if (!system) return <NoRigSelected rigs={allRigs} onSelectRig={handleSelectRig} />;

  const displayName = getDisplayName(system);
  const meta = SYSTEM_TYPE_META[system.type] ?? SYSTEM_TYPE_META.van;
  const urgentCount = predictions.filter((p) => p.severity === "urgent").length;
  const actionCount = predictions.filter((p) => p.severity === "action").length;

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
      seoTitle={`${displayName} — Issues & Diagnostics | DIY Off-Grid Advisor`}
      seoDescription={`System health diagnostics and predictive maintenance alerts for ${displayName}. Monitor battery health, panel soiling, inverter stress, and seasonal prep.`}
      seoKeywords="rig diagnostics, predictive maintenance, battery health, monitoring alerts, system issues"
      canonical="/issues"
      header={
        <div className="border-b border-background-200/70">
          <div className="max-w-7xl mx-auto px-4 md:px-6 py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                  style={{ background: `${healthColor}15` }}
                >
                  <i className="ri-alert-line text-sm" style={{ color: healthColor }} />
                </div>
                <div className="flex-1 min-w-0">
                  <h1 className="text-lg font-black" style={{ color: "var(--color-ink)" }}>Issues</h1>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>{displayName} · {meta.label}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {(urgentCount + actionCount) > 0 && (
                  <span
                    className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-black text-white whitespace-nowrap"
                    style={{ background: urgentCount > 0 ? "var(--color-danger)" : "var(--color-warning)" }}
                  >
                    <i className="ri-error-warning-line text-[9px]" />
                    {urgentCount + actionCount} need{urgentCount + actionCount === 1 ? "s" : ""} attention
                  </span>
                )}
                <button
                  onClick={() => refresh()}
                  disabled={predsLoading}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                  style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)" }}
                >
                  <i className={`ri-refresh-line text-[10px] ${predsLoading ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>
            </div>
          </div>
        </div>
      }
    >
      {errorBanner}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Health summary */}
          <div
            className="rounded-2xl border p-5"
            style={{ background: `${healthColor}08`, borderColor: `${healthColor}25` }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `${healthColor}15` }}
              >
                {overallHealth === "excellent" ? (
                  <i className="ri-shield-check-line text-lg" style={{ color: healthColor }} />
                ) : overallHealth === "critical" ? (
                  <i className="ri-error-warning-fill text-lg" style={{ color: healthColor }} />
                ) : (
                  <i className="ri-alert-line text-lg" style={{ color: healthColor }} />
                )}
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                  {HEALTH_LABEL[overallHealth] ?? "Analyzing system..."}
                </p>
                {predictions.length > 0 && (
                  <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                    {predictions.length} prediction{predictions.length !== 1 ? "s" : ""} ·{" "}
                    {urgentCount > 0 ? `${urgentCount} urgent, ` : ""}
                    {actionCount > 0 ? `${actionCount} need action, ` : ""}
                    {predictions.filter((p) => p.severity === "watch").length} to watch
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Predictive alerts */}
          <SafeRender name="PredictiveAlerts">
            <div>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}>
                    <i className="ri-brain-line text-xs" style={{ color: "var(--color-build)" }} />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Predictive Alerts</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                      AI analysis of your {system.voltage}V system monitoring data
                    </p>
                  </div>
                </div>
              </div>

              {predsLoading ? (
                <div className="rounded-2xl border p-8 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                  <i className="ri-loader-4-line text-2xl animate-spin mb-3" style={{ color: "var(--color-ink-faint)" }} />
                  <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>Analyzing monitoring data...</p>
                </div>
              ) : predictions.length === 0 ? (
                <div className="rounded-2xl border p-8 text-center" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                  <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}>
                    <i className="ri-shield-check-line text-xl" style={{ color: "var(--color-success)" }} />
                  </div>
                  <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>All clear</p>
                  <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                    {system.id ? "No predictive issues detected. Keep monitoring connected for ongoing analysis." : "Connect monitoring hardware to start receiving predictions."}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {predictions.map((p) => (
                    <PredictionCard
                      key={p.id}
                      prediction={p}
                      expanded={expandedIds.has(p.id)}
                      onToggle={() => toggleExpanded(p.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </SafeRender>
        </div>

        <div className="space-y-5">
          <MonitoringStatusCard systemId={system.id} />
          <QuickLinks systemId={system.id} />

          <div
            className="rounded-2xl border p-4"
            style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
          >
            <div className="flex items-center gap-2 mb-2">
              <i className="ri-calendar-line text-sm" style={{ color: "var(--color-ink-muted)" }} />
              <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>
                Seasonal Notes{locationLat != null ? ` — ${getSeasonName(getCurrentSeasonForHemisphere(locationLat))}` : ""}
              </p>
            </div>
            <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              {(() => {
                const season = getCurrentSeasonForHemisphere(locationLat);
                switch (season) {
                  case "summer":
                    return "High temperatures: Check panel ventilation, monitor battery temperatures, and verify charge controllers aren't derating. Clean dust accumulation regularly.";
                  case "winter":
                    return "Short days: Verify battery capacity for reduced solar yield. Check for condensation in electrical compartments. Consider a winter tilt adjustment.";
                  case "spring":
                    return "Transition season: Clean panels after winter grime, inspect terminals and connections for corrosion, and test your system before peak usage.";
                  case "autumn":
                    return "Pre-winter prep: Check seals and weatherproofing, plan for reduced sun hours, and verify your heating loads won't overdraw the battery.";
                  default:
                    return "Check panel ventilation, monitor battery temperatures, and verify charge controllers are not derating in heat.";
                }
              })()}
            </p>
          </div>
        </div>
      </div>
    </Shell>
  );
}