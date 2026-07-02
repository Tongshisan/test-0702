/**
 * IssuesSummaryRow — Compact predictive issues summary with link to /issues
 *
 * Used in AtAGlancePanel health tab and RigHubTasks to replace
 * the full PredictiveAlertsPanel. Clicking navigates to /issues.
 */

import { usePredictiveMaintenance } from "@/hooks/usePredictiveMaintenance";
import { Link } from "react-router-dom";

interface Props {
  systemId: string | null;
  systemVoltage: number;
}

export default function IssuesSummaryRow({ systemId, systemVoltage }: Props) {
  const { predictions, isLoading, overallHealth } = usePredictiveMaintenance(systemId, systemVoltage);

  if (!systemId) return null;

  const urgentCount = predictions.filter((p) => p.severity === "urgent").length;
  const actionCount = predictions.filter((p) => p.severity === "action").length;
  const totalIssues = urgentCount + actionCount;

  const healthColor =
    overallHealth === "excellent" ? "var(--color-success)" :
    overallHealth === "good" ? "var(--color-build)" :
    overallHealth === "fair" ? "var(--color-warning)" :
    "var(--color-danger)";

  return (
    <Link
      to="/issues"
      className="flex items-center gap-3 px-3 py-2.5 rounded-xl border cursor-pointer transition-all hover:opacity-90"
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${healthColor}15` }}>
        {overallHealth === "excellent" ? (
          <i className="ri-shield-check-line text-xs" style={{ color: healthColor }} />
        ) : (
          <i className="ri-alert-line text-xs" style={{ color: healthColor }} />
        )}
      </div>
      <div className="flex-1 min-w-0">
        {isLoading ? (
          <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Analyzing...</p>
        ) : totalIssues > 0 ? (
          <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
            {totalIssues} issue{totalIssues !== 1 ? "s" : ""} need{totalIssues === 1 ? "s" : ""} attention
          </p>
        ) : (
          <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>All clear</p>
        )}
        <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
          {predictions.length > 0 ? `${predictions.length} prediction${predictions.length !== 1 ? "s" : ""}` : "No predictions"}
        </p>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0">
        {totalIssues > 0 && (
          <span
            className="flex items-center justify-center min-w-[18px] h-[18px] rounded-full text-[8px] font-black text-white px-1"
            style={{ background: healthColor }}
          >
            {totalIssues}
          </span>
        )}
        <i className="ri-arrow-right-s-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
      </div>
    </Link>
  );
}