/**
 * MonitoringLearnNudge
 * Shows monitoring-triggered learn/troubleshoot nudges on the learn dashboard.
 * Only shown when the user has monitoring data and anomalies are detected.
 */
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMonitoringAnomalies, type MonitoringAnomaly } from "@/hooks/useMonitoringAnomalies";

interface Props {
  systemId: string | null;
  systemVoltage: string | null;
}

const SEVERITY_META = {
  critical: { color: "#f43f5e", bg: "rgba(244,63,94,0.06)", border: "rgba(244,63,94,0.20)", icon: "ri-error-warning-line", label: "Action needed" },
  warning:  { color: "#f97316", bg: "rgba(249,115,22,0.06)", border: "rgba(249,115,22,0.20)", icon: "ri-alert-line",         label: "Investigate" },
  info:     { color: "#6b9e7a", bg: "rgba(107,158,122,0.06)", border: "rgba(107,158,122,0.20)", icon: "ri-information-line",  label: "FYI" },
};

function AnomalyCard({ anomaly }: { anomaly: MonitoringAnomaly }) {
  const meta = SEVERITY_META[anomaly.severity];
  return (
    <div
      className="rounded-xl p-3 flex items-start gap-3"
      style={{ background: meta.bg, border: `1px solid ${meta.border}` }}
    >
      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${meta.color}15` }}>
        <i className={`${anomaly.icon} text-sm`} style={{ color: meta.color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className="text-[9px] font-black uppercase tracking-wider" style={{ color: meta.color }}>{meta.label}</span>
        </div>
        <p className="text-xs font-bold leading-tight" style={{ color: "#1c2b1e" }}>{anomaly.title}</p>
        <p className="text-[10px] leading-relaxed mt-0.5 mb-2" style={{ color: "#6b7c6e" }}>{anomaly.description}</p>
        <Link
          to={anomaly.learnUrl}
          className="inline-flex items-center gap-1.5 text-[10px] font-bold px-3 py-1.5 rounded-full cursor-pointer whitespace-nowrap"
          style={{ background: `${meta.color}15`, color: meta.color, border: `1px solid ${meta.color}25` }}
        >
          <i className="ri-arrow-right-circle-line text-[9px]" />
          {anomaly.learnLabel}
        </Link>
      </div>
    </div>
  );
}

export default function MonitoringLearnNudge({ systemId, systemVoltage }: Props) {
  const { anomalies, loading, hasData } = useMonitoringAnomalies(systemId, systemVoltage);
  const [collapsed, setCollapsed] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (!systemId || loading || dismissed) return null;
  if (!hasData || anomalies.length === 0) return null;

  const criticals = anomalies.filter(a => a.severity === "critical");
  const warnings = anomalies.filter(a => a.severity === "warning");
  const infos = anomalies.filter(a => a.severity === "info");
  const topSeverity = criticals.length > 0 ? "critical" : warnings.length > 0 ? "warning" : "info";
  const headerMeta = SEVERITY_META[topSeverity];

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{ border: `1px solid ${headerMeta.border}`, background: "#fff" }}
    >
      {/* Header */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="w-full flex items-center gap-3 px-4 py-3 cursor-pointer text-left"
        style={{ background: headerMeta.bg }}
      >
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${headerMeta.color}15` }}>
          <i className="ri-pulse-line text-sm" style={{ color: headerMeta.color }} />
        </div>
        <div className="flex-1">
          <p className="text-xs font-black" style={{ color: headerMeta.color }}>
            Your monitoring flagged {anomalies.length} insight{anomalies.length > 1 ? "s" : ""}
          </p>
          <p className="text-[10px]" style={{ color: "#7a8a7c" }}>
            Based on your last 14 days of live data
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); setDismissed(true); }}
            className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer"
            style={{ background: "color-mix(in srgb, #0000.06)" }}
            title="Dismiss"
          >
            <i className="ri-close-line text-[10px]" style={{ color: "#7a8a7c" }} />
          </button>
          <i
            className={`${collapsed ? "ri-arrow-down-s-line" : "ri-arrow-up-s-line"} text-sm`}
            style={{ color: headerMeta.color }}
          />
        </div>
      </button>

      {/* Anomaly list */}
      {!collapsed && (
        <div className="p-4 flex flex-col gap-3">
          {[...criticals, ...warnings, ...infos].map((a) => (
            <AnomalyCard key={a.type} anomaly={a} />
          ))}
          <div className="flex items-center justify-between pt-1">
            <Link
              to="/monitoring-connect"
              className="text-[10px] font-semibold cursor-pointer"
              style={{ color: "#a0b0a4" }}
            >
              <i className="ri-wifi-line text-[9px] mr-1" />
              View live monitoring
            </Link>
            <button
              onClick={() => setDismissed(true)}
              className="text-[10px] cursor-pointer"
              style={{ color: "#c0c8c2" }}
            >
              Dismiss all
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
