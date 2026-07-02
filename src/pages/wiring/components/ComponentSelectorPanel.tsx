/**
 * ComponentSelectorPanel — Right pane checklist for the wiring diagram
 *
 * Shows every component from the diagram as a toggleable checkbox.
 * Toggling visibility adds/removes the component from the canvas
 * and automatically removes or restores its connecting wires.
 */

import type { DiagramNode } from "../lib/diagramTypes";
import { nodeTypeLabel, nodeAccent, nodeIcon } from "../lib/diagramLayout";

interface Props {
  nodes: DiagramNode[];
  onToggleVisibility: (nodeId: string, visible: boolean) => void;
}

const CATEGORY_ORDER: Record<string, number> = {
  battery: 0,
  busbar_pos: 1,
  busbar_neg: 2,
  inverter: 3,
  solar_panel: 4,
  mppt: 5,
  dcdc: 6,
  dc_fuse_box: 7,
  dc_loads: 8,
  ac_loads: 9,
  alternator: 10,
  shore: 11,
};

export default function ComponentSelectorPanel({ nodes, onToggleVisibility }: Props) {
  // Sort by category order
  const sorted = [...nodes].sort((a, b) => {
    const ao = CATEGORY_ORDER[a.type] ?? 99;
    const bo = CATEGORY_ORDER[b.type] ?? 99;
    if (ao !== bo) return ao - bo;
    return a.label.localeCompare(b.label);
  });

  const visibleCount = nodes.filter((n) => n.visible).length;

  return (
    <div
      className="flex flex-col h-full border-l"
      style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}
    >
      {/* Header */}
      <div className="p-3 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <div className="flex items-center gap-2 mb-1">
          <div
            className="w-6 h-6 flex items-center justify-center rounded-md"
            style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)" }}
          >
            <i className="ri-list-check-2 text-xs" style={{ color: "var(--color-build)" }} />
          </div>
          <span className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>
            Components
          </span>
        </div>
        <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
          {visibleCount} of {nodes.length} visible
        </p>
      </div>

      {/* Quick actions */}
      <div className="flex gap-2 px-3 py-2 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
        <button
          onClick={() => sorted.forEach((n) => onToggleVisibility(n.id, true))}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all border"
          style={{
            background: "var(--color-surface-subtle)",
            borderColor: "var(--color-surface-border)",
            color: "var(--color-ink-muted)",
          }}
        >
          <i className="ri-check-double-line text-[9px]" /> Show all
        </button>
        <button
          onClick={() => sorted.forEach((n) => onToggleVisibility(n.id, false))}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all border"
          style={{
            background: "var(--color-surface-subtle)",
            borderColor: "var(--color-surface-border)",
            color: "var(--color-ink-muted)",
          }}
        >
          <i className="ri-close-line text-[9px]" /> Hide all
        </button>
      </div>

      {/* Node checklist */}
      <div className="flex-1 overflow-y-auto">
        {sorted.map((node) => {
          const accent = nodeAccent(node.type);
          return (
            <label
              key={node.id}
              className="flex items-start gap-2.5 px-3 py-2.5 cursor-pointer transition-all hover:opacity-80 border-b border-dashed"
              style={{
                borderColor: "var(--color-surface-border)",
                opacity: node.visible ? 1 : 0.5,
              }}
            >
              <input
                type="checkbox"
                checked={node.visible}
                onChange={(e) => onToggleVisibility(node.id, e.target.checked)}
                className="mt-0.5 flex-shrink-0 cursor-pointer"
                style={{ accentColor: accent }}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className="text-[11px] font-bold truncate"
                    style={{ color: "var(--color-ink)" }}
                  >
                    {node.label}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className="text-[9px] font-bold px-1.5 py-0.5 rounded"
                    style={{
                      background: `color-mix(in srgb, ${accent} 12%, transparent)`,
                      color: accent,
                    }}
                  >
                    {nodeTypeLabel(node.type)}
                  </span>
                  {node.sublabel && (
                    <span className="text-[9px] truncate" style={{ color: "var(--color-ink-faint)" }}>
                      {node.sublabel}
                    </span>
                  )}
                </div>
              </div>
            </label>
          );
        })}
      </div>

      {/* Footer hint */}
      <div
        className="px-3 py-2 border-t text-center"
        style={{ borderColor: "var(--color-surface-border)" }}
      >
        <p className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-drag-move-line text-[9px] mr-1" />
          Drag components on the canvas to rearrange
        </p>
      </div>
    </div>
  );
}