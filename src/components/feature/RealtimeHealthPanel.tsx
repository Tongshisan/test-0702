/**
 * RealtimeHealthPanel — Supabase realtime connection monitoring
 */

import type { RealtimeHealth } from "@/hooks/useEnhancedDiagnostics";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

interface Props {
  health: RealtimeHealth | null;
  loading: boolean;
}

export default function RealtimeHealthPanel({ health, loading }: Props) {
  if (loading) {
    return (
      <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${ACCENT}30`, borderTopColor: ACCENT }} />
          <span className="text-xs" style={{ color: FAINT }}>Loading realtime health...</span>
        </div>
      </div>
    );
  }

  if (!health) {
    return (
      <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
        <p className="text-xs" style={{ color: FAINT }}>Realtime data unavailable</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${ACCENT}12` }}>
          <i className="ri-broadcast-line text-sm" style={{ color: ACCENT }} />
        </div>
        <p className="text-xs font-bold" style={{ color: TEXT }}>Realtime Connections</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex flex-col gap-1 p-2 rounded-lg" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>Active Channels</span>
          <span className="text-sm font-bold" style={{ color: ACCENT }}>{health.activeChannels.toLocaleString()}</span>
        </div>
        <div className="flex flex-col gap-1 p-2 rounded-lg" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>Dropped (24h)</span>
          <span className="text-sm font-bold" style={{ color: health.droppedConnections24h > 0 ? "#dc2626" : "#16a34a" }}>
            {health.droppedConnections24h}
          </span>
        </div>
        <div className="flex flex-col gap-1 p-2 rounded-lg col-span-2" style={{ background: BG }}>
          <span className="text-[9px]" style={{ color: FAINT }}>Avg Latency</span>
          <span className="text-sm font-bold" style={{ color: health.avgLatencyMs > 500 ? "#ca8a04" : ACCENT }}>
            {health.avgLatencyMs > 0 ? `${health.avgLatencyMs}ms` : "N/A"}
          </span>
        </div>
      </div>
    </div>
  );
}