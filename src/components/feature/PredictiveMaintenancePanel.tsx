/**
 * PredictiveMaintenancePanel — Rolls Royce predictive insights dashboard
 * Shows AI-generated maintenance predictions from monitoring patterns
 * Styled as a premium aircraft maintenance advisory panel
 */
import { useState } from "react";
import { usePredictiveMaintenance } from "@/hooks/usePredictiveMaintenance";
import { useLiveRigStats } from "@/hooks/useLiveRigStats";

const SEVERITY_CONFIG = {
  urgent: { color: "var(--color-danger)", bg: "rgba(239,68,68,0.06)", border: "rgba(239,68,68,0.15)", icon: "ri-alarm-warning-line", label: "Urgent" },
  action: { color: "var(--color-warning)", bg: "rgba(249,115,22,0.06)", border: "rgba(249,115,22,0.15)", icon: "ri-error-warning-line", label: "Action Required" },
  watch: { color: "var(--color-warning-alt)", bg: "rgba(234,179,8,0.06)", border: "rgba(234,179,8,0.15)", icon: "ri-eye-line", label: "Watch" },
  info: { color: "#06b6d4", bg: "rgba(6,182,212,0.06)", border: "rgba(6,182,212,0.15)", icon: "ri-information-line", label: "Info" },
};

const HEALTH_CONFIG = {
  excellent: { color: "var(--color-success)", icon: "ri-heart-pulse-line", label: "Excellent" },
  good: { color: "var(--color-success)", icon: "ri-heart-3-line", label: "Good" },
  fair: { color: "var(--color-warning-alt)", icon: "ri-heart-line", label: "Fair" },
  poor: { color: "var(--color-warning)", icon: "ri-heart-pulse-fill", label: "Poor" },
  critical: { color: "var(--color-danger)", icon: "ri-heart-pulse-fill", label: "Critical" },
};

export default function PredictiveMaintenancePanel({ systemId }: { systemId: string | null }) {
  const { predictions, trends, isLoading, lastAnalyzed, refresh, dismissPrediction, overallHealth } = usePredictiveMaintenance(systemId);
  const { stats } = useLiveRigStats(systemId || undefined);
  const [showDismissed, setShowDismissed] = useState(false);

  const health = HEALTH_CONFIG[overallHealth];

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Header */}
      <div className="px-5 py-4 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4" }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: `${health.color}12` }}>
            <i className={`${health.icon} text-sm`} style={{ color: health.color }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Predictive Maintenance</p>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {isLoading ? "Analyzing patterns..." : predictions.length > 0 ? `${predictions.length} insight${predictions.length > 1 ? "s" : ""} · ${health.label}` : "No issues predicted"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {lastAnalyzed && (
            <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              Updated {new Date(lastAnalyzed).toLocaleTimeString("en-AU", { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
          <button
            onClick={() => refresh()}
            disabled={isLoading}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
            style={{ background: "#f0ece4" }}
            title="Refresh analysis"
          >
            <i className={`ri-refresh-line text-xs ${isLoading ? "animate-spin" : ""}`} style={{ color: "var(--color-ink-muted)" }} />
          </button>
        </div>
      </div>

      {/* Overall health ring */}
      <div className="px-5 py-4 flex items-center gap-4">
        <div className="relative w-16 h-16 flex-shrink-0">
          <svg width="64" height="64" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="28" fill="none" stroke="#f0ece4" strokeWidth="5" />
            <circle
              cx="32" cy="32" r="28" fill="none" stroke={health.color}
              strokeWidth="5" strokeLinecap="round"
              strokeDasharray={`${2 * Math.PI * 28}`}
              strokeDashoffset={`${2 * Math.PI * 28 * (1 - {
                excellent: 1, good: 0.85, fair: 0.65, poor: 0.4, critical: 0.2,
              }[overallHealth])}`}
              transform="rotate(-90 32 32)"
              style={{ transition: "stroke-dashoffset 1s ease" }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <i className={`${health.icon} text-lg`} style={{ color: health.color }} />
          </div>
        </div>
        <div>
          <p className="text-sm font-bold" style={{ color: health.color }}>{health.label}</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
            Based on {trends.length} trend{!trends || trends.length !== 1 ? "s" : ""} from monitoring data
          </p>
        </div>
      </div>

      {/* Predictions */}
      <div className="px-5 pb-4 flex flex-col gap-2.5">
        {predictions.length === 0 && !isLoading && (
          <div className="text-center py-6">
            <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "rgba(34,197,94,0.08)" }}>
              <i className="ri-shield-check-line text-xl" style={{ color: "var(--color-success)" }} />
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>System looks healthy</p>
            <p className="text-[10px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
              No maintenance issues predicted from current monitoring patterns
            </p>
          </div>
        )}

        {predictions.map((p) => {
          const cfg = SEVERITY_CONFIG[p.severity];
          return (
            <div
              key={p.id}
              className="rounded-xl p-3.5 flex flex-col gap-2"
              style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}
            >
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${cfg.color}15` }}>
                  <i className={`${cfg.icon} text-xs`} style={{ color: cfg.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{p.title}</p>
                    <span className="text-[9px] px-1.5 py-0.5 rounded font-bold" style={{ background: `${cfg.color}15`, color: cfg.color }}>
                      {cfg.label}
                    </span>
                    {p.confidence > 0.7 && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded font-bold" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}>
                        High confidence
                      </span>
                    )}
                  </div>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    {p.description}
                  </p>
                </div>
              </div>

              {p.estimatedDaysUntilIssue && (
                <div className="flex items-center gap-2 text-[10px]" style={{ color: cfg.color }}>
                  <i className="ri-time-line" />
                  <span className="font-bold">Estimated: {p.estimatedDaysUntilIssue} day{p.estimatedDaysUntilIssue > 1 ? "s" : ""} until attention needed</span>
                </div>
              )}

              {p.recommendedAction && (
                <div className="rounded-lg p-2.5 text-xs" style={{ background: "rgba(255,255,255,0.6)" }}>
                  <p className="font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>Recommended action</p>
                  <p style={{ color: "var(--color-ink-muted)" }}>{p.recommendedAction}</p>
                </div>
              )}

              <div className="flex items-center justify-between mt-0.5">
                {p.componentAffected && (
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                    Affects: {p.componentAffected}
                  </span>
                )}
                <button
                  onClick={() => dismissPrediction(p.id)}
                  className="text-[10px] font-semibold cursor-pointer px-2 py-1 rounded"
                  style={{ color: "var(--color-ink-faint)", background: "rgba(255,255,255,0.4)" }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Trends mini-charts */}
      {trends.length > 0 && (
        <div className="px-5 py-3 border-t" style={{ borderColor: "#f0ece4" }}>
          <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: "var(--color-ink-faint)" }}>Detected Trends</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {trends.map((t) => (
              <div key={t.metric} className="rounded-lg p-2.5" style={{ background: "#faf8f4", border: "1px solid #f0ece4" }}>
                <p className="text-[9px] font-bold uppercase" style={{ color: "var(--color-ink-faint)" }}>
                  {t.metric.replace(/_/g, " ")}
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="text-sm font-black" style={{ color: t.slope > 0 ? "var(--color-success)" : "var(--color-danger)" }}>
                    {t.slope > 0 ? "+" : ""}{t.slope.toFixed(2)}
                  </span>
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>/day</span>
                </div>
                <div className="h-8 mt-1">
                  <svg width="100%" height="100%" viewBox={`0 0 ${t.values.length * 4} 32`} preserveAspectRatio="none">
                    <polyline
                      points={t.values.map((v, i) => `${i * 4},${32 - ((v - Math.min(...t.values)) / (Math.max(...t.values) - Math.min(...t.values) || 1)) * 28}`).join(" ")}
                      fill="none"
                      stroke={t.slope > 0 ? "var(--color-success)" : "var(--color-danger)"}
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}