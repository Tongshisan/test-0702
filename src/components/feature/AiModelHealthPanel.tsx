/**
 * AiModelHealthPanel — AI interaction performance dashboard
 */

import type { AiModelHealth } from "@/hooks/useEnhancedDiagnostics";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const MUTED = "#6b7c6e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

interface Props {
  health: AiModelHealth | null;
  loading: boolean;
}

export default function AiModelHealthPanel({ health, loading }: Props) {
  if (loading) {
    return (
      <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${ACCENT}30`, borderTopColor: ACCENT }} />
          <span className="text-xs" style={{ color: FAINT }}>Loading AI model health...</span>
        </div>
      </div>
    );
  }

  if (!health) {
    return (
      <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
        <p className="text-xs" style={{ color: FAINT }}>No AI interaction data available</p>
      </div>
    );
  }

  const metrics = [
    { label: "7d Queries", value: health.totalQueries7d.toLocaleString(), icon: "ri-message-3-line", color: ACCENT },
    { label: "30d Queries", value: health.totalQueries30d.toLocaleString(), icon: "ri-message-3-line", color: MUTED },
    { label: "Avg Latency", value: `${health.avgLatencyMs}ms`, icon: "ri-timer-line", color: health.avgLatencyMs > 5000 ? "#dc2626" : health.avgLatencyMs > 2000 ? "#ca8a04" : "#16a34a" },
    { label: "Thumbs Up", value: `${health.thumbsUpRate}%`, icon: "ri-thumb-up-line", color: health.thumbsUpRate > 70 ? "#16a34a" : health.thumbsUpRate > 40 ? "#ca8a04" : "#dc2626" },
  ];

  return (
    <div className="rounded-xl border p-4" style={{ background: CARD, borderColor: BORDER }}>
      <div className="flex items-center gap-2 mb-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${ACCENT}12` }}>
          <i className="ri-brain-line text-sm" style={{ color: ACCENT }} />
        </div>
        <div>
          <p className="text-xs font-bold" style={{ color: TEXT }}>AI Model Health</p>
          <p className="text-[9px]" style={{ color: FAINT }}>Top model: {health.topModel}</p>
        </div>
        {health.trend === "up" && <i className="ri-arrow-up-line text-xs ml-auto" style={{ color: "#16a34a" }} />}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {metrics.map((m) => (
          <div key={m.label} className="flex items-center gap-2 p-2 rounded-lg" style={{ background: BG }}>
            <i className={`${m.icon} text-xs`} style={{ color: m.color }} />
            <div>
              <p className="text-[9px]" style={{ color: FAINT }}>{m.label}</p>
              <p className="text-sm font-bold" style={{ color: m.color }}>{m.value}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}