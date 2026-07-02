/**
 * WattHealthAdvisor — Full platform intelligence with real DB persistence
 *
 * Features:
 *   - Real insights from platform_health_insights table
 *   - ROI estimation, causal chains, A/B tests
 *   - Status management (new → in_progress → fixed → verified)
 *   - Snooze / dismiss with reason
 *   - Before/after metric tracking
 *   - Trend over time via metric snapshots
 *   - Enhanced diagnostics (AI model, edge functions, RLS, storage, realtime, Stripe)
 *   - Add to Stack for batch execution
 */

import { useState, useCallback } from "react";
import { useHealthInsights } from "@/hooks/useHealthInsights";
import { useMetricSnapshots } from "@/hooks/useMetricSnapshots";
import { useEnhancedDiagnostics } from "@/hooks/useEnhancedDiagnostics";
import { usePlatformDiagnostics } from "@/hooks/usePlatformDiagnostics";
import { useHubAdoption } from "@/hooks/useHubAdoption";
import EnhancedInsightCard from "./EnhancedInsightCard";
import StackQueuePanel from "./StackQueuePanel";
import AiModelHealthPanel from "./AiModelHealthPanel";
import EdgeFunctionHealthPanel from "./EdgeFunctionHealthPanel";
import RlsAuditPanel from "./RlsAuditPanel";
import StorageHealthPanel from "./StorageHealthPanel";
import RealtimeHealthPanel from "./RealtimeHealthPanel";
import StripeHealthPanel from "./StripeHealthPanel";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const MUTED = "#6b7c6e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

function useClipboard() {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const copy = useCallback(async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch { /* ignore */ }
  }, []);
  return { copiedId, copy };
}

interface Props {
  onAskWatt: (command: string) => void;
}

export default function WattHealthAdvisor({ onAskWatt }: Props) {
  const diagnostics = usePlatformDiagnostics();
  const adoption = useHubAdoption();
  const enhanced = useEnhancedDiagnostics();
  const { insights, loading: insightsLoading, updateStatus, saveBeforeAfter, activeCount, criticalCount } = useHealthInsights();
  const { getTrend } = useMetricSnapshots();
  const { copiedId, copy } = useClipboard();

  const [activeTab, setActiveTab] = useState<"all" | "issues" | "competitive" | "tables" | "ai" | "infra" | "security">("all");
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  // Build insights from both DB and live diagnostics
  const dbInsights = insights.map((i) => ({
    id: i.id,
    title: i.title,
    description: i.description,
    severity: i.severity,
    metric: i.metric ?? undefined,
    action: i.action,
    command: i.command,
    effort: i.effort,
    category: i.category,
    status: i.status,
    roi_estimate: i.roi_estimate ?? undefined,
    causal_chain: i.causal_chain as { symptom: string; root_cause: string; fix: string } | undefined,
    ab_test_suggestion: i.ab_test_suggestion ?? undefined,
    before_metric: i.before_metric ?? undefined,
    after_metric: i.after_metric ?? undefined,
    isDb: true as const,
  }));

  const liveInsights = [
    ...diagnostics.churnSignals.map((c, i) => ({
      id: `churn_${i}`,
      title: c.segment,
      description: c.why,
      severity: c.severity,
      metric: `${c.count} users (${c.pct}%)`,
      action: c.fix,
      command: c.command,
      effort: c.severity === "critical" ? "medium" : "small" as "small" | "medium" | "large",
      category: "issues" as const,
      status: "new" as const,
      roi_estimate: `Recovering ${c.count} users could represent ${Math.round(c.count * 15)} potential subscription months`,
      causal_chain: { symptom: c.segment, root_cause: c.why, fix: c.fix },
      ab_test_suggestion: `Test re-engagement email timing: immediate vs 7-day delay for ${c.segment.toLowerCase()}`,
      isDb: false as const,
    })),
    ...diagnostics.competitiveGaps.map((g, i) => ({
      id: `gap_${i}`,
      title: g.feature,
      description: g.why,
      severity: g.ourStatus === "missing" && g.impact === "high" ? "critical" : g.ourStatus === "missing" ? "warning" : "info" as "critical" | "warning" | "info" | "positive",
      metric: `${g.competitor} · ${g.ourStatus}`,
      action: `Competitors have this. ${g.why}`,
      command: g.command,
      effort: g.effort,
      category: "competitive" as const,
      status: "new" as const,
      roi_estimate: g.impact === "high" ? `Closing this gap could differentiate from ${g.competitor} and capture market share` : undefined,
      causal_chain: { symptom: `Users comparing us to ${g.competitor}`, root_cause: `Missing ${g.feature}`, fix: g.command },
      ab_test_suggestion: g.ourStatus === "partial" ? `Test full implementation vs MVP version of ${g.feature}` : undefined,
      isDb: false as const,
    })),
    ...adoption.correlationInsights.map((insight) => ({
      id: insight.id,
      title: insight.title,
      description: insight.description,
      severity: insight.severity,
      metric: insight.metric,
      action: insight.action,
      command: insight.action,
      effort: insight.severity === "critical" ? "medium" : "small" as "small" | "medium" | "large",
      category: "issues" as const,
      status: "new" as const,
      roi_estimate: undefined,
      causal_chain: undefined,
      ab_test_suggestion: undefined,
      isDb: false as const,
    })),
  ];

  const allInsights = [...dbInsights, ...liveInsights];

  const filteredInsights = activeTab === "all"
    ? allInsights
    : activeTab === "issues"
    ? allInsights.filter((i) => i.severity === "critical" || i.severity === "warning")
    : activeTab === "competitive"
    ? allInsights.filter((i) => i.category === "competitive")
    : activeTab === "tables"
    ? allInsights.filter((i) => i.category === "tables")
    : activeTab === "ai"
    ? allInsights.filter((i) => i.category === "performance")
    : activeTab === "infra"
    ? allInsights.filter((i) => i.category === "issues" && i.title.includes("function"))
    : activeTab === "security"
    ? allInsights.filter((i) => i.category === "security")
    : allInsights;

  const severityOrder = { critical: 0, warning: 1, info: 2, positive: 3 };
  const sortedInsights = [...filteredInsights].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  const liveCriticalCount = allInsights.filter((i) => i.severity === "critical" && i.status !== "dismissed" && i.status !== "verified").length;
  const liveWarningCount = allInsights.filter((i) => i.severity === "warning" && i.status !== "dismissed" && i.status !== "verified").length;

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: CARD, borderColor: BORDER }}>
      {/* Header */}
      <div className="px-5 py-4 flex items-center justify-between flex-wrap gap-3" style={{ borderBottom: `1px solid ${BORDER}` }}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl" style={{ background: "linear-gradient(135deg, #1a5c3a 0%, #0f4c2a 100%)" }}>
            <i className="ri-robot-line text-sm text-white" />
          </div>
          <div>
            <p className="text-sm font-black" style={{ color: TEXT }}>Watt Platform Advisor</p>
            <p className="text-[10px]" style={{ color: FAINT }}>
              {diagnostics.loading || adoption.loading || insightsLoading
                ? "Analyzing platform data..."
                : `${liveCriticalCount} critical · ${liveWarningCount} warnings · ${activeCount} active · ${insights.length} tracked`
              }
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowDiagnostics(!showDiagnostics)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer transition-all"
            style={{ border: `1px solid ${BORDER}`, color: MUTED, background: showDiagnostics ? `${ACCENT}12` : "transparent" }}
          >
            <i className={`ri-${showDiagnostics ? "eye-off" : "eye"}-line text-[10px]`} />
            {showDiagnostics ? "Hide Diagnostics" : "Show Diagnostics"}
          </button>

          {/* Tab switcher */}
          <div className="flex items-center gap-1 p-1 rounded-full" style={{ background: BG, border: `1px solid ${BORDER}` }}>
            {([
              { id: "all" as const, label: "All", count: allInsights.length },
              { id: "issues" as const, label: "Issues", count: liveCriticalCount + liveWarningCount },
              { id: "competitive" as const, label: "Gaps", count: diagnostics.competitiveGaps.length },
              { id: "tables" as const, label: "Tables", count: diagnostics.tableHealth.length },
            ]).map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className="px-3 py-1.5 rounded-full text-[10px] font-bold cursor-pointer transition-all whitespace-nowrap"
                style={activeTab === t.id ? { background: ACCENT, color: "#fff" } : { color: MUTED, background: "transparent" }}
              >
                {t.label}
                <span className="ml-1 opacity-60">({t.count})</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="p-5">
        {diagnostics.loading || adoption.loading || insightsLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="flex flex-col items-center gap-2">
              <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${ACCENT}30`, borderTopColor: ACCENT }} />
              <p className="text-xs" style={{ color: FAINT }}>Watt is analyzing your platform...</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {/* Critical banner */}
            {liveCriticalCount > 0 && (
              <div className="rounded-xl p-3 flex items-center gap-3" style={{ background: "#fef2f2", border: "1px solid #fecaca" }}>
                <i className="ri-error-warning-line text-lg" style={{ color: "#dc2626" }} />
                <div>
                  <p className="text-xs font-bold" style={{ color: "#dc2626" }}>{liveCriticalCount} critical issues need immediate attention</p>
                  <p className="text-[10px]" style={{ color: MUTED }}>Expand any card, then click "Add to Stack" to batch fix multiple issues at once</p>
                </div>
              </div>
            )}

            {/* Stack Queue Panel */}
            <StackQueuePanel />

            {/* Diagnostics panels */}
            {showDiagnostics && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                <AiModelHealthPanel health={enhanced.aiModel} loading={enhanced.loading} />
                <EdgeFunctionHealthPanel functions={enhanced.edgeFunctions} loading={enhanced.loading} />
                <RlsAuditPanel audit={enhanced.rlsAudit} loading={enhanced.loading} />
                <StorageHealthPanel health={enhanced.storage} loading={enhanced.loading} />
                <RealtimeHealthPanel health={enhanced.realtime} loading={enhanced.loading} />
                <StripeHealthPanel health={enhanced.stripe} loading={enhanced.loading} />
              </div>
            )}

            {/* Insights list */}
            {activeTab === "tables" ? (
              <TableHealthMini tables={diagnostics.tableHealth} />
            ) : (
              <>
                {sortedInsights.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="w-12 h-12 flex items-center justify-center rounded-full mx-auto mb-3" style={{ background: "#f0fdf4" }}>
                      <i className="ri-checkbox-circle-line text-xl" style={{ color: "#16a34a" }} />
                    </div>
                    <p className="text-sm font-bold" style={{ color: TEXT }}>All clear!</p>
                    <p className="text-xs mt-1" style={{ color: FAINT }}>No issues found in this category. Platform is healthy.</p>
                  </div>
                ) : (
                  sortedInsights.map((insight) => (
                    <EnhancedInsightCard
                      key={insight.id}
                      insight={{
                        id: insight.id,
                        insight_id: insight.id,
                        title: insight.title,
                        description: insight.description,
                        severity: insight.severity,
                        category: insight.category,
                        metric: insight.metric,
                        action: insight.action,
                        command: insight.command,
                        effort: insight.effort,
                        status: insight.status,
                        roi_estimate: insight.roi_estimate,
                        causal_chain: insight.causal_chain,
                        ab_test_suggestion: insight.ab_test_suggestion,
                        before_metric: insight.before_metric,
                        after_metric: insight.after_metric,
                        created_at: new Date().toISOString(),
                        updated_at: new Date().toISOString(),
                      }}
                      onStatusChange={updateStatus}
                      onSaveBeforeAfter={saveBeforeAfter}
                      onAskWatt={onAskWatt}
                      copiedId={copiedId}
                      onCopy={copy}
                    />
                  ))
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function TableHealthMini({ tables }: { tables: { name: string; rowCount: number; growth7d: number; signal: string }[] }) {
  return (
    <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
      <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: FAINT }}>Table Health</p>
      <div className="flex flex-col gap-2">
        {tables.slice(0, 8).map((t) => (
          <div key={t.name} className="flex items-center gap-3">
            <span className="text-[10px] font-mono w-28 flex-shrink-0 truncate" style={{ color: MUTED }}>{t.name}</span>
            <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: BORDER }}>
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min((t.rowCount / 5000) * 100, 100)}%`,
                  background: t.growth7d > 0 ? ACCENT : t.rowCount > 1000 ? "#ca8a04" : "#dc2626",
                }}
              />
            </div>
            <span className="text-[10px] font-bold w-10 text-right flex-shrink-0" style={{ color: TEXT }}>{t.rowCount.toLocaleString()}</span>
            {t.growth7d > 0 && (
              <span className="text-[9px] font-bold px-1 py-0.5 rounded" style={{ background: "#dcfce7", color: "#16a34a" }}>+{t.growth7d}</span>
            )}
            {t.signal !== "Healthy" && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: "#fef2f2", color: "#dc2626", border: "1px solid #fecaca" }}>
                {t.signal}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}