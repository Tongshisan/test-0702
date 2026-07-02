// ── Source → Controller Pair — Visually pairs generation sources with their controllers
// e.g. "2x Renogy 175W → Victron MPPT 100/50" or "Alternator → Redarc BCDC1225D"

import { useState } from "react";
import type { BuildDevice } from "@/mocks/buildHub";

interface Props {
  sources: BuildDevice[];
  controllers: BuildDevice[];
  onLogSource: (categoryId?: string) => void;
  onLogController: (categoryId?: string) => void;
  onEditDevice: (id: string) => void;
  onRemoveDevice: (id: string) => void;
}

export default function SourceControllerPair({
  sources,
  controllers,
  onLogSource,
  onLogController,
  onEditDevice,
  onRemoveDevice,
}: Props) {
  const [expanded, setExpanded] = useState(false);

  const hasSources = sources.length > 0;
  const hasControllers = controllers.length > 0;

  // Build pairings — simple heuristic: match by array index for now
  const pairs: { source: BuildDevice | null; controller: BuildDevice | null }[] = [];
  const maxLen = Math.max(sources.length, controllers.length);
  for (let i = 0; i < maxLen; i++) {
    pairs.push({ source: sources[i] ?? null, controller: controllers[i] ?? null });
  }

  return (
    <div className="rounded-2xl border p-4" style={{ background: "#fff", borderColor: "#e8e3da" }}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#f59e0b15" }}>
            <i className="ri-sun-cloudy-line text-sm" style={{ color: "#f59e0b" }} />
          </div>
          <div>
            <h3 className="text-sm font-bold" style={{ color: "#1c1c1c" }}>Generation Sources</h3>
            <p className="text-[10px]" style={{ color: "#a0a89e" }}>
              {hasSources ? `${sources.length} source${sources.length !== 1 ? "s" : ""}` : "No sources logged"}
              {hasControllers ? ` · ${controllers.length} controller${controllers.length !== 1 ? "s" : ""}` : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onLogSource}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all border"
            style={{ background: "#f59e0b08", borderColor: "#f59e0b25", color: "#f59e0b" }}
          >
            <i className="ri-add-line text-[10px]" />Add Source
          </button>
        </div>
      </div>

      {/* Pairs */}
      {pairs.length > 0 ? (
        <div className="flex flex-col gap-2">
          {pairs.slice(0, expanded ? undefined : 3).map((pair, i) => (
            <div key={i} className="flex items-center gap-2">
              {/* Source */}
              {pair.source ? (
                <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#f0ece4" }}>
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#f59e0b10" }}>
                    <i className="ri-sun-line text-[9px]" style={{ color: "#f59e0b" }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold truncate" style={{ color: "#1c1c1c" }}>
                      {pair.source.qty > 1 ? `${pair.source.qty}x ` : ""}{pair.source.brand} {pair.source.model}
                    </p>
                    <p className="text-[9px]" style={{ color: "#a0a89e" }}>
                      {Object.entries(pair.source.specs ?? {}).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    <button onClick={() => onEditDevice(pair.source!.id)} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer" style={{ color: "#a0a89e" }}>
                      <i className="ri-pencil-line text-[9px]" />
                    </button>
                    <button onClick={() => onRemoveDevice(pair.source!.id)} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer" style={{ color: "#a0a89e" }}>
                      <i className="ri-close-line text-[9px]" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={onLogSource}
                  className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-dashed cursor-pointer transition-all"
                  style={{ borderColor: "#e0dbd0", color: "#a0a89e" }}
                >
                  <i className="ri-add-line text-[10px]" />
                  <span className="text-[10px] font-semibold">Add source</span>
                </button>
              )}

              {/* Arrow */}
              <div className="flex flex-col items-center flex-shrink-0">
                <i className="ri-arrow-right-line text-xs" style={{ color: "#d0cbc0" }} />
                {pair.controller && pair.source && (
                  <span className="text-[8px] font-bold" style={{ color: "#a0a89e" }}>
                    {pair.controller.specs.maxChargeA ? `${pair.controller.specs.maxChargeA}A` : "—"}
                  </span>
                )}
              </div>

              {/* Controller */}
              {pair.controller ? (
                <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl border" style={{ background: "#faf8f4", borderColor: "#f0ece4" }}>
                  <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#eab30810" }}>
                    <i className="ri-cpu-line text-[9px]" style={{ color: "#eab308" }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold truncate" style={{ color: "#1c1c1c" }}>
                      {pair.controller.brand} {pair.controller.model}
                    </p>
                    <p className="text-[9px]" style={{ color: "#a0a89e" }}>
                      {Object.entries(pair.controller.specs ?? {}).slice(0, 2).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 flex-shrink-0">
                    <button onClick={() => onEditDevice(pair.controller!.id)} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer" style={{ color: "#a0a89e" }}>
                      <i className="ri-pencil-line text-[9px]" />
                    </button>
                    <button onClick={() => onRemoveDevice(pair.controller!.id)} className="w-5 h-5 flex items-center justify-center rounded cursor-pointer" style={{ color: "#a0a89e" }}>
                      <i className="ri-close-line text-[9px]" />
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={onLogController}
                  className="flex-1 flex items-center justify-center gap-1 px-3 py-2 rounded-xl border border-dashed cursor-pointer transition-all"
                  style={{ borderColor: "#e0dbd0", color: "#a0a89e" }}
                >
                  <i className="ri-add-line text-[10px]" />
                  <span className="text-[10px] font-semibold">Add controller</span>
                </button>
              )}
            </div>
          ))}
          {pairs.length > 3 && !expanded && (
            <button
              onClick={() => setExpanded(true)}
              className="text-[10px] font-semibold cursor-pointer whitespace-nowrap text-center py-1"
              style={{ color: "#a0a89e" }}
            >
              + {pairs.length - 3} more — show all
            </button>
          )}
        </div>
      ) : (
        <div className="text-center py-4">
          <p className="text-[11px]" style={{ color: "#a0a89e" }}>No generation sources logged yet</p>
          <p className="text-[10px] mt-0.5" style={{ color: "#c0c8be" }}>Add solar panels, alternator, generator, or shore power</p>
        </div>
      )}
    </div>
  );
}
