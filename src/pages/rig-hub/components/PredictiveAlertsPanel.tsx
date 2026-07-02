/**
 * PredictiveAlertsPanel — AI maintenance predictions surfaced in Tasks/Maintenance
 *
 * Uses usePredictiveMaintenance to analyze SOC trends, charge efficiency,
 * and temperature stress from monitoring data. Displays predictions with
 * severity badges and recommended actions.
 */

import { usePredictiveMaintenance } from "@/hooks/usePredictiveMaintenance";
import { useState } from "react";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "var(--color-build)",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
  critical: "var(--color-danger)",
  criticalBg: "color-mix(in srgb, var(--color-danger) 6%, transparent)",
  watch: "var(--color-warning)",
  watchBg: "color-mix(in srgb, var(--color-warning) 6%, transparent)",
};

const SEVERITY_CONFIG: Record<string, { bg: string; color: string; label: string }> = {
  urgent: { bg: P.criticalBg, color: P.critical, label: "URGENT" },
  action: { bg: P.watchBg, color: P.watch, label: "ACTION" },
  watch: { bg: `${P.a}08`, color: P.a, label: "WATCH" },
  info: { bg: "rgba(56,189,248,0.06)", color: "#38bdf8", label: "INFO" },
};

interface Props {
  systemId: string | null;
  systemVoltage: number;
  compact?: boolean;
  hideIfEmpty?: boolean;
}

export default function PredictiveAlertsPanel({ systemId, systemVoltage, compact, hideIfEmpty }: Props) {
  const { predictions, isLoading, overallHealth, refresh } = usePredictiveMaintenance(systemId, systemVoltage);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const healthColor = overallHealth === "excellent" ? P.ok : overallHealth === "good" ? P.a : overallHealth === "fair" ? P.watch : P.critical;

  if (!systemId) return null;

  if (hideIfEmpty && !isLoading && predictions.length === 0) return null;

  return (
    <div className={`rounded-2xl border ${compact ? 'p-3' : 'p-4'}`} style={{ background: P.bg, borderColor: P.border }}>
      <div className={`flex items-center ${compact ? 'mb-2' : 'justify-between mb-3'}`}>
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${healthColor}12` }}>
            <i className="ri-brain-line text-xs" style={{ color: healthColor }} />
          </div>
          <div>
            <p className="text-xs font-extrabold" style={{ color: P.ink }}>Predictive</p>
            {!compact && <p className="text-[9px]" style={{ color: P.inkFaint }}>Overall: {overallHealth.replace("-", " ")}</p>}
          </div>
        </div>
        {!compact && (
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => refresh()}
              disabled={isLoading}
              className="w-6 h-6 flex items-center justify-center rounded-lg border cursor-pointer"
              style={{ borderColor: P.border, color: P.inkFaint }}
            >
              <i className={`ri-refresh-line text-[10px] ${isLoading ? "animate-spin" : ""}`} />
            </button>
          </div>
        )}
      </div>

      {!isLoading && predictions.length === 0 && (
        <div className={`flex flex-col items-center justify-center ${compact ? 'py-2' : 'py-4'} text-center`}>
          <i className={`ri-shield-check-line ${compact ? 'text-sm' : 'text-lg'} mb-1.5`} style={{ color: P.ok }} />
          <p className="text-[11px] font-semibold" style={{ color: P.ink }}>All clear</p>
          {!compact && <p className="text-[10px]" style={{ color: P.inkMuted }}>No predictions needed</p>}
        </div>
      )}

      <div className="flex flex-col gap-2">
        {predictions.slice(0, compact ? 2 : 5).map((p) => {
          const cfg = SEVERITY_CONFIG[p.severity] ?? SEVERITY_CONFIG.info;
          const isExpanded = expandedId === p.id;
          return (
            <div
              key={p.id}
              className="rounded-xl border overflow-hidden"
              style={{ background: cfg.bg, borderColor: `${cfg.color}25` }}
            >
              <button
                onClick={() => setExpandedId(isExpanded ? null : p.id)}
                className="w-full flex items-start gap-2.5 p-3 text-left cursor-pointer"
              >
                <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${cfg.color}12` }}>
                  <i className="ri-error-warning-line text-[10px]" style={{ color: cfg.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-[11px] font-bold" style={{ color: P.ink }}>{p.title}</p>
                    <span className="text-[8px] font-black px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${cfg.color}12`, color: cfg.color }}>
                      {cfg.label}
                    </span>
                  </div>
                  <p className="text-[10px] mt-0.5" style={{ color: P.inkMuted }}>{p.description}</p>
                  {isExpanded && (
                    <div className="mt-2 space-y-1.5">
                      <p className="text-[10px] font-bold" style={{ color: P.ink }}>Recommended action:</p>
                      <p className="text-[10px] leading-relaxed" style={{ color: P.inkMuted }}>{p.recommendedAction}</p>
                      {p.estimatedDaysUntilIssue != null && (
                        <p className="text-[9px]" style={{ color: cfg.color }}>
                          Estimated: {p.estimatedDaysUntilIssue} days until issue
                        </p>
                      )}
                    </div>
                  )}
                </div>
                {!compact && <i className={`${isExpanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs flex-shrink-0 mt-1`} style={{ color: P.inkFaint }} />}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}