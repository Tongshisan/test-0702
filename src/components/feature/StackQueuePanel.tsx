/**
 * StackQueuePanel — Shows the Watt execution stack with drag-to-reorder,
 * run controls, and per-item status tracking.
 */

import { useState } from "react";
import { useWattExecutionStack } from "@/contexts/WattExecutionStackContext";

const BG = "#f8f6f1";
const CARD = "#ffffff";
const TEXT = "#1c2b1e";
const MUTED = "#6b7c6e";
const FAINT = "#a0b0a4";
const BORDER = "#e0dbd0";
const ACCENT = "#1a5c3a";

const STATUS_STYLES: Record<string, { icon: string; color: string; bg: string; label: string }> = {
  queued:  { icon: "ri-hourglass-line", color: "#a0b0a4", bg: "#f8f6f1", label: "Queued" },
  running: { icon: "ri-loader-4-line animate-spin", color: "#1d4ed8", bg: "#eff6ff", label: "Running..." },
  done:    { icon: "ri-checkbox-circle-line", color: "#16a34a", bg: "#f0fdf4", label: "Done" },
  error:   { icon: "ri-error-warning-line", color: "#dc2626", bg: "#fef2f2", label: "Error" },
};

const SEVERITY_DOT: Record<string, string> = {
  critical: "#dc2626",
  warning: "#c2410c",
  info: "#1d4ed8",
  positive: "#16a34a",
};

const EFFORT_BADGE: Record<string, { label: string; color: string }> = {
  small:  { label: "Quick", color: "#16a34a" },
  medium: { label: "Sprint", color: "#ca8a04" },
  large:  { label: "Major", color: "#dc2626" },
};

export default function StackQueuePanel() {
  const {
    stack,
    isExecuting,
    removeFromStack,
    reorderStack,
    clearStack,
    executeStack,
    executeSingle,
    completedCount,
    totalCount,
  } = useWattExecutionStack();

  const [expanded, setExpanded] = useState(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  if (totalCount === 0 && !expanded) return null;

  const queuedCount = stack.filter((s) => s.status === "queued").length;
  const runningCount = stack.filter((s) => s.status === "running").length;
  const doneCount = stack.filter((s) => s.status === "done").length;
  const errorCount = stack.filter((s) => s.status === "error").length;

  const handleDragStart = (id: string) => {
    setDraggingId(id);
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggingId || draggingId === targetId) return;
    const fromIndex = stack.findIndex((s) => s.id === draggingId);
    const toIndex = stack.findIndex((s) => s.id === targetId);
    if (fromIndex === -1 || toIndex === -1) return;
    const newOrder = [...stack];
    const [moved] = newOrder.splice(fromIndex, 1);
    newOrder.splice(toIndex, 0, moved);
    reorderStack(newOrder);
  };

  const handleDragEnd = () => {
    setDraggingId(null);
  };

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: CARD, borderColor: BORDER }}>
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: `${ACCENT}12` }}>
            <i className="ri-stack-line text-sm" style={{ color: ACCENT }} />
          </div>
          <div>
            <p className="text-sm font-black" style={{ color: TEXT }}>Execution Stack</p>
            <p className="text-[10px]" style={{ color: FAINT }}>
              {totalCount} item{totalCount !== 1 ? "s" : ""}
              {queuedCount > 0 && ` · ${queuedCount} queued`}
              {runningCount > 0 && ` · ${runningCount} running`}
              {doneCount > 0 && ` · ${doneCount} done`}
              {errorCount > 0 && ` · ${errorCount} error`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Progress mini */}
          {totalCount > 0 && (
            <div className="flex items-center gap-1.5">
              <div className="w-20 h-1.5 rounded-full overflow-hidden" style={{ background: BORDER }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${totalCount > 0 ? (completedCount / totalCount) * 100 : 0}%`,
                    background: errorCount > 0 ? "#dc2626" : doneCount === totalCount ? "#16a34a" : ACCENT,
                  }}
                />
              </div>
              <span className="text-[10px] font-bold" style={{ color: MUTED }}>
                {completedCount}/{totalCount}
              </span>
            </div>
          )}
          <i className={`ri-arrow-down-s-line text-sm transition-transform ${expanded ? "rotate-180" : ""}`} style={{ color: FAINT }} />
        </div>
      </button>

      {/* Expanded queue */}
      {expanded && (
        <div className="px-4 pb-4" style={{ borderTop: `1px solid ${BORDER}` }}>
          {/* Action bar */}
          <div className="flex items-center gap-2 py-3">
            {queuedCount > 0 && (
              <button
                onClick={executeStack}
                disabled={isExecuting}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all disabled:opacity-50 whitespace-nowrap"
                style={{ background: ACCENT, color: "#fff" }}
              >
                <i className={`${isExecuting ? "ri-loader-4-line animate-spin" : "ri-play-line"} text-xs`} />
                {isExecuting ? "Running..." : `Run ${queuedCount} Queued`}
              </button>
            )}
            {totalCount > 0 && (
              <button
                onClick={clearStack}
                disabled={isExecuting}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer transition-all disabled:opacity-50 whitespace-nowrap"
                style={{ border: `1px solid ${BORDER}`, color: MUTED, background: BG }}
              >
                <i className="ri-delete-bin-line text-xs" />
                Clear
              </button>
            )}
            <span className="text-[10px] ml-auto" style={{ color: FAINT }}>
              Drag to reorder · Click run to execute in parallel
            </span>
          </div>

          {/* Items */}
          <div className="flex flex-col gap-2">
            {stack.map((item) => {
              const status = STATUS_STYLES[item.status];
              const effort = EFFORT_BADGE[item.effort];
              return (
                <div
                  key={item.id}
                  draggable={!isExecuting && item.status === "queued"}
                  onDragStart={() => handleDragStart(item.id)}
                  onDragOver={(e) => handleDragOver(e, item.id)}
                  onDragEnd={handleDragEnd}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg transition-all ${!isExecuting && item.status === "queued" ? "cursor-move" : ""}`}
                  style={{
                    background: item.status === "queued" ? BG : status.bg,
                    border: `1px solid ${item.status === "queued" ? BORDER : status.color}25`,
                    opacity: draggingId === item.id ? 0.5 : 1,
                  }}
                >
                  {/* Drag handle */}
                  {item.status === "queued" && (
                    <div className="flex flex-col gap-0.5 mt-1 flex-shrink-0" style={{ color: FAINT }}>
                      <i className="ri-drag-move-fill text-[10px]" />
                    </div>
                  )}

                  {/* Severity dot */}
                  <div className="w-2 h-2 rounded-full flex-shrink-0 mt-1.5" style={{ background: SEVERITY_DOT[item.severity] }} />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <p className="text-xs font-bold truncate" style={{ color: TEXT }}>{item.title}</p>
                      <span
                        className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0"
                        style={{ background: `${effort.color}15`, color: effort.color, border: `1px solid ${effort.color}25` }}
                      >
                        {effort.label}
                      </span>
                    </div>
                    <p className="text-[10px] truncate mt-0.5" style={{ color: MUTED }}>{item.command.slice(0, 80)}...</p>

                    {/* Result preview */}
                    {item.result && (
                      <div className="mt-1.5 rounded p-2" style={{ background: "color-mix(in srgb, #000 3%, transparent)", border: `1px solid ${BORDER}` }}>
                        <p className="text-[10px] leading-relaxed" style={{ color: MUTED }}>{item.result}</p>
                      </div>
                    )}
                  </div>

                  {/* Status + actions */}
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <div className="flex items-center gap-1">
                      <i className={`${status.icon} text-xs`} style={{ color: status.color }} />
                      <span className="text-[9px] font-bold" style={{ color: status.color }}>{status.label}</span>
                    </div>

                    {item.status === "queued" && !isExecuting && (
                      <div className="flex items-center gap-1 mt-1">
                        <button
                          onClick={() => executeSingle(item.id)}
                          className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
                          style={{ background: `${ACCENT}12`, color: ACCENT }}
                          title="Run now"
                        >
                          <i className="ri-play-mini-fill text-xs" />
                        </button>
                        <button
                          onClick={() => removeFromStack(item.id)}
                          className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer"
                          style={{ background: "#fef2f2", color: "#dc2626" }}
                          title="Remove"
                        >
                          <i className="ri-close-line text-xs" />
                        </button>
                      </div>
                    )}

                    {item.startedAt && item.completedAt && (
                      <span className="text-[9px]" style={{ color: FAINT }}>
                        {((item.completedAt - item.startedAt) / 1000).toFixed(1)}s
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {stack.length === 0 && (
            <div className="text-center py-6">
              <p className="text-xs" style={{ color: FAINT }}>Stack is empty. Add items from the insights above.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}