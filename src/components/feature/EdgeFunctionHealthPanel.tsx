/**
 * EdgeFunctionHealthPanel — Monitor edge function status
 */

import type { EdgeFunctionHealth } from "@/hooks/useEnhancedDiagnostics";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const MUTED = "#6b7c6e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

interface Props {
  functions: EdgeFunctionHealth[];
  loading: boolean;
}

export default function EdgeFunctionHealthPanel({ functions, loading }: Props) {
  if (loading) {
    return (
      <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${ACCENT}30`, borderTopColor: ACCENT }} />
          <span className="text-xs" style={{ color: FAINT }}>Loading edge function health...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${ACCENT}12` }}>
          <i className="ri-server-line text-sm" style={{ color: ACCENT }} />
        </div>
        <p className="text-xs font-bold" style={{ color: TEXT }}>Edge Functions ({functions.length})</p>
      </div>
      <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto">
        {functions.map((fn) => (
          <div key={fn.name} className="flex items-center gap-2 p-1.5 rounded-md" style={{ background: BG }}>
            <div className="w-2 h-2 rounded-full flex-shrink-0" style={{
              background: fn.status === "healthy" ? "#16a34a" : fn.status === "degraded" ? "#ca8a04" : "#a0b0a4",
            }} />
            <span className="text-[10px] font-mono flex-1 truncate" style={{ color: TEXT }}>{fn.name}</span>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{
              background: fn.status === "healthy" ? "#dcfce7" : fn.status === "degraded" ? "#fef9c3" : "#f3f4f6",
              color: fn.status === "healthy" ? "#16a34a" : fn.status === "degraded" ? "#ca8a04" : "#6b7280",
            }}>
              {fn.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}