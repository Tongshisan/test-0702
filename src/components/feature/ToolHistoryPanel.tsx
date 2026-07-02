import { useState } from "react";
import type { ToolHistoryEntry } from "@/hooks/useToolHistory";

interface Props {
  history: ToolHistoryEntry[];
  onRestore: (entry: ToolHistoryEntry) => void;
  onClear: () => void;
  renderSummary?: (entry: ToolHistoryEntry) => React.ReactNode;
}

function timeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function ToolHistoryPanel({ history, onRestore, onClear, renderSummary }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [compareIdx, setCompareIdx] = useState<number | null>(null);

  if (history.length === 0) return null;

  const latest = history[0];
  const compareEntry = compareIdx !== null ? history[compareIdx] : null;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 cursor-pointer transition-all"
        style={{ background: expanded ? "#faf8f4" : "#fff" }}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "rgba(139,92,246,0.1)" }}>
            <i className="ri-history-line text-sm" style={{ color: "#8b5cf6" }} />
          </div>
          <div className="text-left">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Calculation History</p>
            <p className="text-[10px]" style={{ color: "#9a9a8a" }}>
              {history.length} saved result{history.length > 1 ? "s" : ""} · Last: {timeAgo(latest.timestamp)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => { e.stopPropagation(); onRestore(latest); }}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "rgba(139,92,246,0.1)", color: "#8b5cf6", border: "1px solid rgba(139,92,246,0.2)" }}
          >
            <i className="ri-arrow-go-back-line text-[9px]" />Restore last
          </button>
          <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-sm`} style={{ color: "#a0a89e" }} />
        </div>
      </button>

      {/* Expanded history list */}
      {expanded && (
        <div className="border-t" style={{ borderColor: "#f0ece4" }}>
          {/* Compare mode toggle */}
          {history.length > 1 && (
            <div className="px-4 py-2 border-b flex items-center gap-2" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
              <i className="ri-git-branch-line text-xs" style={{ color: "#a0a89e" }} />
              <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Compare with:</span>
              <div className="flex gap-1.5 flex-wrap">
                {history.slice(1).map((entry, i) => (
                  <button
                    key={entry.id}
                    onClick={() => setCompareIdx(compareIdx === i + 1 ? null : i + 1)}
                    className="px-2 py-0.5 rounded-md text-[9px] font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={compareIdx === i + 1
                      ? { background: "rgba(139,92,246,0.15)", color: "#8b5cf6", border: "1px solid rgba(139,92,246,0.3)" }
                      : { background: "#f0ece4", color: "#7a8a7c", border: "1px solid #e0dbd0" }
                    }
                  >
                    #{i + 2} · {timeAgo(entry.timestamp)}
                  </button>
                ))}
              </div>
              {compareIdx !== null && (
                <button onClick={() => setCompareIdx(null)} className="text-[9px] cursor-pointer" style={{ color: "#a0a89e" }}>
                  Clear
                </button>
              )}
            </div>
          )}

          {/* Compare view */}
          {compareEntry && (
            <div className="px-4 py-3 border-b" style={{ borderColor: "#f0ece4", background: "rgba(139,92,246,0.02)" }}>
              <p className="text-[9px] font-black uppercase tracking-widest mb-2" style={{ color: "#8b5cf6" }}>Comparison</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl p-3" style={{ background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.15)" }}>
                  <p className="text-[9px] font-bold mb-1.5" style={{ color: "#22c55e" }}>Current (#{1})</p>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{latest.label}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>{timeAgo(latest.timestamp)}</p>
                  {renderSummary ? renderSummary(latest) : (
                    <div className="mt-2 flex flex-col gap-1">
                      {Object.entries(latest.outputs).slice(0, 3).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between">
                          <span className="text-[9px]" style={{ color: "#7a8a7c" }}>{k}</span>
                          <span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="rounded-xl p-3" style={{ background: "rgba(139,92,246,0.05)", border: "1px solid rgba(139,92,246,0.15)" }}>
                  <p className="text-[9px] font-bold mb-1.5" style={{ color: "#8b5cf6" }}>Previous (#{compareIdx! + 1})</p>
                  <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{compareEntry.label}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: "#9a9a8a" }}>{timeAgo(compareEntry.timestamp)}</p>
                  {renderSummary ? renderSummary(compareEntry) : (
                    <div className="mt-2 flex flex-col gap-1">
                      {Object.entries(compareEntry.outputs).slice(0, 3).map(([k, v]) => (
                        <div key={k} className="flex items-center justify-between">
                          <span className="text-[9px]" style={{ color: "#7a8a7c" }}>{k}</span>
                          <span className="text-[9px] font-bold" style={{ color: "var(--color-ink)" }}>{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* History list */}
          <div className="divide-y" style={{ borderColor: "#f0ece4" }}>
            {history.map((entry, i) => (
              <div key={entry.id} className="flex items-center gap-3 px-4 py-3 transition-all" style={{ background: i === 0 ? "rgba(139,92,246,0.02)" : "transparent" }}>
                <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0 text-[9px] font-black" style={{ background: i === 0 ? "rgba(139,92,246,0.12)" : "#f0ece4", color: i === 0 ? "#8b5cf6" : "#a0a89e" }}>
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{entry.label}</p>
                  <p className="text-[10px]" style={{ color: "#9a9a8a" }}>{timeAgo(entry.timestamp)}</p>
                </div>
                <button
                  onClick={() => onRestore(entry)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap flex-shrink-0 transition-all"
                  style={{ background: "#f0ece4", color: "#6b7c6e", border: "1px solid #e0dbd0" }}
                >
                  <i className="ri-arrow-go-back-line text-[9px]" />Load
                </button>
              </div>
            ))}
          </div>

          {/* Clear */}
          <div className="px-4 py-2 border-t flex justify-end" style={{ borderColor: "#f0ece4" }}>
            <button
              onClick={onClear}
              className="text-[10px] font-semibold cursor-pointer"
              style={{ color: "#c0b8b0" }}
            >
              Clear history
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
