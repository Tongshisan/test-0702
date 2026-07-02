/**
 * RlsAuditPanel — Row Level Security policy audit
 */

import type { RlsAudit } from "@/hooks/useEnhancedDiagnostics";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const MUTED = "#6b7c6e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

interface Props {
  audit: RlsAudit[];
  loading: boolean;
}

export default function RlsAuditPanel({ audit, loading }: Props) {
  if (loading) {
    return (
      <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${ACCENT}30`, borderTopColor: ACCENT }} />
          <span className="text-xs" style={{ color: FAINT }}>Loading RLS audit...</span>
        </div>
      </div>
    );
  }

  const highRisk = audit.filter((a) => a.riskLevel === "high");
  const lowRisk = audit.filter((a) => a.riskLevel === "low");

  return (
    <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: highRisk.length > 0 ? "#fef2f2" : `${ACCENT}12` }}>
          <i className="ri-shield-check-line text-sm" style={{ color: highRisk.length > 0 ? "#dc2626" : ACCENT }} />
        </div>
        <div>
          <p className="text-xs font-bold" style={{ color: TEXT }}>RLS Security Audit</p>
          <p className="text-[9px]" style={{ color: FAINT }}>
            {highRisk.length} high risk · {lowRisk.length} protected
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
        {audit.map((a) => (
          <div key={a.tableName} className="flex items-center gap-2 p-1.5 rounded-md" style={{ background: a.riskLevel === "high" ? "#fef2f2" : BG }}>
            <i className={`${a.riskLevel === "high" ? "ri-error-warning-line" : "ri-check-line"} text-xs`} style={{ color: a.riskLevel === "high" ? "#dc2626" : "#16a34a" }} />
            <span className="text-[10px] font-mono flex-1 truncate" style={{ color: TEXT }}>{a.tableName}</span>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{
              background: a.riskLevel === "high" ? "#fee2e2" : "#dcfce7",
              color: a.riskLevel === "high" ? "#dc2626" : "#16a34a",
            }}>
              {a.hasRls ? "RLS ON" : "NO RLS"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}