/**
 * WiringDiagramCanvas
 *
 * Full-width interactive wiring diagram.
 *  - 90-degree orthogonal wire routing (same as daily dashboard energy flow)
 *  - Draggable components with real-time wire re-routing
 *  - Position persistence to Supabase
 *  - Visibility controlled by right pane ComponentSelectorPanel
 *  - Inline fuse holder graphics
 *  - Ground wire with earth symbol
 *
 * No bezier curves, no static snapshot — this is a live, accurate tool.
 */

import { useMemo, useState, useCallback, useRef, useEffect } from "react";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { DiagramNode, Point } from "../lib/diagramTypes";
import type { WireSpec } from "../lib/diagramLayout";
import {
  buildAllNodes,
  buildWires,
  nodeTypeLabel,
  nodeAccent,
  nodeIcon,
  CANVAS_W,
  CANVAS_H,
} from "../lib/diagramLayout";
import { routeWire, getWireMidpoint } from "../lib/diagramWireRouter";
import { deriveCableRuns } from "@/pages/rig-hub/components/RigCableSizingPanel";

// ── Colors ──────────────────────────────────────────────────────────────────
const RED_POS    = "#dc2626";
const BLACK_NEG  = "#1e293b";
const GREEN_GND  = "#15803d";

interface Props {
  inventory: AtomicInventory;
  systemVoltage: number;
  /** Visibility state for each node (id → visible) */
  nodeVisibility: Record<string, boolean>;
  /** Persisted positions from Supabase */
  persistedPositions: Record<string, { x: number; y: number }>;
  onPositionChange: (nodeId: string, x: number, y: number) => void;
  /** SKU → image_url map from products table for real product photos */
  productImageMap?: Record<string, string>;
}

// ── Drag state ──────────────────────────────────────────────────────────────

interface DragState {
  nodeId: string;
  startMouseX: number;
  startMouseY: number;
  origX: number;
  origY: number;
}

export default function WiringDiagramCanvas({
  inventory,
  systemVoltage,
  nodeVisibility,
  persistedPositions,
  onPositionChange,
  productImageMap,
}: Props) {
  const [showSpecs, setShowSpecs] = useState(false);
  const [drag, setDrag] = useState<DragState | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // ── Build all possible nodes ─────────────────────────────────────────────
  const allNodes = useMemo(
    () => buildAllNodes(inventory, systemVoltage, productImageMap),
    [inventory, systemVoltage, productImageMap],
  );

  // Apply visibility and persisted positions
  const nodes = useMemo(() => {
    return allNodes.map((n) => {
      const pos = persistedPositions[n.id];
      return {
        ...n,
        visible: nodeVisibility[n.id] ?? n.visible,
        x: pos?.x ?? n.x,
        y: pos?.y ?? n.y,
      };
    });
  }, [allNodes, nodeVisibility, persistedPositions]);

  const visibleNodes = useMemo(() => nodes.filter((n) => n.visible), [nodes]);
  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  // ── Cable runs for sizing data ───────────────────────────────────────────
  const cableRuns = useMemo(() => {
    try { return deriveCableRuns(inventory, systemVoltage); }
    catch { return []; }
  }, [inventory, systemVoltage]);

  // ── Build wires (only between visible nodes) ─────────────────────────────
  const wireSpecs = useMemo(
    () => buildWires(nodes, inventory, cableRuns.map((r) => ({
      category: r.category, amps: r.amps, label: r.label, cableMm2: r.cableMm2,
    }))),
    [nodes, inventory, cableRuns],
  );

  // ── Route wires ──────────────────────────────────────────────────────────
  const routedWires = useMemo(() => {
    const pairMap = new Map<string, WireSpec[]>();
    for (const w of wireSpecs) {
      const key = [w.fromNodeId, w.toNodeId].sort().join("::");
      const arr = pairMap.get(key) ?? [];
      arr.push(w);
      pairMap.set(key, arr);
    }

    return wireSpecs.map((w) => {
      const fromNode = nodeById.get(w.fromNodeId);
      const toNode = nodeById.get(w.toNodeId);
      if (!fromNode || !toNode || !fromNode.visible || !toNode.visible) return null;
      const key = [w.fromNodeId, w.toNodeId].sort().join("::");
      const pair = pairMap.get(key) ?? [w];
      const pairIdx = pair.indexOf(w);
      const points = routeWire(fromNode, w.fromSide, toNode, w.toSide, pairIdx, pair.length);
      const mid = getWireMidpoint(points);
      return { ...w, pathPoints: points, mid };
    }).filter(Boolean) as (WireSpec & { pathPoints: Point[]; mid: Point })[];
  }, [wireSpecs, nodeById]);

  // ── Ground wire: negative busbar → chassis earth ─────────────────────────
  const hasGround = useMemo(() => {
    const negBar = nodeById.get("diagram-busbar-neg");
    return negBar?.visible ?? false;
  }, [nodeById]);

  // ── Drag handlers ────────────────────────────────────────────────────────
  const handleMouseDown = useCallback((e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    e.preventDefault();
    const node = nodeById.get(nodeId);
    if (!node) return;
    setDrag({
      nodeId,
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      origX: node.x,
      origY: node.y,
    });
  }, [nodeById]);

  useEffect(() => {
    if (!drag) return;

    const handleMove = (e: MouseEvent) => {
      const dx = e.clientX - drag.startMouseX;
      const dy = e.clientY - drag.startMouseY;
      const newX = Math.max(0, Math.min(CANVAS_W - (nodeById.get(drag.nodeId)?.width ?? 100), drag.origX + dx));
      const newY = Math.max(0, Math.min(CANVAS_H - (nodeById.get(drag.nodeId)?.height ?? 60), drag.origY + dy));
      onPositionChange(drag.nodeId, newX, newY);
    };

    const handleUp = () => {
      setDrag(null);
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", handleUp);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", handleUp);
    };
  }, [drag, nodeById, onPositionChange]);

  // ── SVG polygon points conversion ────────────────────────────────────────
  const pointsToSvg = (pts: Point[]): string =>
    pts.map((p) => `${Math.round(p.x * 10) / 10},${Math.round(p.y * 10) / 10}`).join(" ");

  return (
    <div className="space-y-4">
      {/* ── Controls bar ── */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>
            Wiring Diagram
          </span>
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-bold"
            style={{ background: "color-mix(in srgb, var(--color-build) 12%, transparent)", color: "var(--color-build)" }}
          >
            {visibleNodes.length} components
          </span>
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-bold"
            style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)" }}
          >
            {routedWires.length} wire runs
          </span>
        </div>
        <button
          onClick={() => setShowSpecs((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap border transition-all"
          style={{
            background: showSpecs ? "color-mix(in srgb, var(--color-warning) 10%, transparent)" : "var(--color-surface-alt)",
            borderColor: showSpecs ? "color-mix(in srgb, var(--color-warning) 25%, transparent)" : "var(--color-surface-border)",
            color: showSpecs ? "var(--color-warning)" : "var(--color-ink-muted)",
          }}
        >
          <i className="ri-information-line text-[10px]" /> {showSpecs ? "Hide specs" : "Show specs"}
        </button>
      </div>

      {/* ── SVG Canvas ── */}
      <div className="overflow-hidden" style={{ background: "#fafbfc" }}>
        <svg
          ref={svgRef}
          width="100%"
          height="100%"
          viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
          style={{ display: "block", minHeight: "600px" }}
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Arrow markers */}
            <marker id="arr-pos-v4" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto">
              <polygon points="0 0, 7 3, 0 6" fill={RED_POS} />
            </marker>
            <marker id="arr-neg-v4" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto">
              <polygon points="0 0, 7 3, 0 6" fill={BLACK_NEG} />
            </marker>
            <marker id="arr-gnd-v4" markerWidth="7" markerHeight="6" refX="6" refY="3" orient="auto">
              <polygon points="0 0, 7 3, 0 6" fill={GREEN_GND} />
            </marker>

            {/* Drop shadow for nodes */}
            <filter id="node-shadow-v4" x="-4%" y="-3%" width="108%" height="112%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000" floodOpacity="0.07" />
            </filter>
            <filter id="node-shadow-sm-v4" x="-4%" y="-2%" width="108%" height="108%">
              <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#000" floodOpacity="0.05" />
            </filter>

            {/* Subtle grid */}
            <pattern id="grid-v4" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
              <circle cx="0" cy="0" r="0.7" fill="#e2e8f0" opacity="0.5" />
            </pattern>
          </defs>

          {/* Background */}
          <rect width={CANVAS_W} height={CANVAS_H} fill="#fafbfc" />
          <rect width={CANVAS_W} height={CANVAS_H} fill="url(#grid-v4)" />

          {/* ═══ WIRES ═══ */}
          {routedWires.map((wire) => {
            const color = wire.polarity === "pos" ? RED_POS : wire.polarity === "ground" ? GREEN_GND : BLACK_NEG;
            const marker = wire.polarity === "pos" ? "url(#arr-pos-v4)" : wire.polarity === "ground" ? "url(#arr-gnd-v4)" : "url(#arr-neg-v4)";
            const strokeW = wire.polarity === "pos" ? 2.8 : wire.polarity === "ground" ? 2.2 : 2;

            return (
              <g key={wire.id}>
                {/* Wire path — orthogonal polyline */}
                <polyline
                  points={pointsToSvg(wire.pathPoints)}
                  fill="none"
                  stroke={color}
                  strokeWidth={strokeW}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeOpacity={wire.polarity === "neg" ? 0.6 : 0.85}
                  markerEnd={marker}
                />

                {/* ── Inline fuse holder ── */}
                {wire.hasFuse && wire.fuseA && (
                  <g>
                    <rect
                      x={wire.mid.x - 28}
                      y={wire.mid.y - 11}
                      width={56}
                      height={22}
                      rx={4}
                      fill="#ffffff"
                      stroke={color}
                      strokeWidth={1.5}
                      strokeOpacity={0.7}
                      filter="url(#node-shadow-sm-v4)"
                    />
                    {/* Terminal tabs */}
                    <rect x={wire.mid.x - 35} y={wire.mid.y - 3.5} width={7} height={7} rx={1.5} fill="#d4d4d8" stroke="#a1a1aa" strokeWidth={0.7} />
                    <rect x={wire.mid.x + 28} y={wire.mid.y - 3.5} width={7} height={7} rx={1.5} fill="#d4d4d8" stroke="#a1a1aa" strokeWidth={0.7} />
                    {/* Stubs */}
                    <line x1={wire.mid.x - 28} y1={wire.mid.y} x2={wire.mid.x - 35} y2={wire.mid.y} stroke={color} strokeWidth={1.8} strokeOpacity={0.5} />
                    <line x1={wire.mid.x + 28} y1={wire.mid.y} x2={wire.mid.x + 35} y2={wire.mid.y} stroke={color} strokeWidth={1.8} strokeOpacity={0.5} />
                    {/* Label */}
                    <text
                      x={wire.mid.x}
                      y={wire.mid.y + 4}
                      textAnchor="middle"
                      fill={color}
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      {wire.fuseA}A
                      {wire.fuseType ? ` ${wire.fuseType.toUpperCase()}` : ""}
                    </text>
                  </g>
                )}

                {/* ── Cable spec callout ── */}
                {showSpecs && wire.cableMm2 && wire.polarity === "pos" && (
                  <g>
                    <rect
                      x={wire.mid.x - 26}
                      y={wire.mid.y + (wire.hasFuse ? 18 : 4)}
                      width={52}
                      height={15}
                      rx={3}
                      fill="#ffffff"
                      stroke={color}
                      strokeWidth={0.7}
                      strokeOpacity={0.2}
                    />
                    <text
                      x={wire.mid.x}
                      y={wire.mid.y + (wire.hasFuse ? 28.5 : 14.5)}
                      textAnchor="middle"
                      fill="#64748b"
                      fontSize="7"
                      fontWeight="600"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      {wire.cableMm2}mm²{wire.amps ? ` · ${wire.amps}A` : ""}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* ═══ CHASSIS GROUND SYMBOL ═══ */}
          {hasGround && (() => {
            const negBar = nodeById.get("diagram-busbar-neg");
            if (!negBar) return null;
            const gx = negBar.x + negBar.width / 2;
            const gy = negBar.y + negBar.height + 50;
            return (
              <g>
                <line x1={gx} y1={negBar.y + negBar.height} x2={gx} y2={gy + 6} stroke={GREEN_GND} strokeWidth={2.2} strokeLinecap="round" />
                <line x1={gx - 13} y1={gy + 6}  x2={gx + 13} y2={gy + 6}  stroke={GREEN_GND} strokeWidth={2} strokeLinecap="round" />
                <line x1={gx - 9}  y1={gy + 12} x2={gx + 9}  y2={gy + 12} stroke={GREEN_GND} strokeWidth={1.8} strokeLinecap="round" />
                <line x1={gx - 4.5} y1={gy + 18} x2={gx + 4.5} y2={gy + 18} stroke={GREEN_GND} strokeWidth={1.5} strokeLinecap="round" />
                <text x={gx} y={gy + 33} textAnchor="middle" fill={GREEN_GND} fontSize="8" fontWeight="700" fontFamily="system-ui, -apple-system, sans-serif">
                  CHASSIS GROUND
                </text>
              </g>
            );
          })()}

          {/* ═══ NODES ═══ */}
          {nodes.map((node) => {
            if (!node.visible) return null;
            const accent = nodeAccent(node.type);
            const isBusbar = node.type === "busbar_pos" || node.type === "busbar_neg";
            const icon = nodeIcon(node.type);
            const r = isBusbar ? 5 : 10;
            const footerH = isBusbar ? node.height : 26;
            const isDragging = drag?.nodeId === node.id;
            const titleOnTop = node.titlePosition === "top";

            return (
              <g
                key={node.id}
                filter={isBusbar ? "url(#node-shadow-sm-v4)" : "url(#node-shadow-v4)"}
                style={{ cursor: isDragging ? "grabbing" : "grab" }}
                onMouseDown={(e) => handleMouseDown(e, node.id)}
                opacity={isDragging ? 0.85 : 1}
              >
                {/* Card background */}
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.width}
                  height={node.height}
                  rx={r}
                  fill="#ffffff"
                  stroke="#e2e8f0"
                  strokeWidth={1}
                />

                {isBusbar ? (
                  <>
                    <rect
                      x={node.x}
                      y={node.y}
                      width={node.width}
                      height={node.height}
                      rx={r}
                      fill={node.type === "busbar_pos" ? "#fef2f2" : "#f1f5f9"}
                    />
                    {/* Terminal stubs */}
                    {[0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].map((frac) => (
                      <rect
                        key={frac}
                        x={node.x + node.width * frac - 4}
                        y={node.type === "busbar_pos" ? node.y - 2.5 : node.y + node.height - 4.5}
                        width={8}
                        height={7}
                        rx={1.5}
                        fill={accent}
                        opacity={0.25}
                      />
                    ))}
                    <text
                      x={node.x + node.width / 2}
                      y={node.y + node.height / 2 + 3.5}
                      textAnchor="middle"
                      fill={accent}
                      fontSize="9"
                      fontWeight="800"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      {node.label}
                    </text>
                  </>
                ) : titleOnTop ? (
                  <>
                    {/* Title header at top */}
                    <rect
                      x={node.x}
                      y={node.y}
                      width={node.width}
                      height={footerH}
                      rx={r}
                      fill={`${accent}e0`}
                    />
                    <text
                      x={node.x + node.width / 2}
                      y={node.y + footerH / 2 + 3.5}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      {node.label.length > 22 ? `${node.label.slice(0, 21)}…` : node.label}
                    </text>
                    {/* Image area below title */}
                    <foreignObject
                      x={node.x + 2}
                      y={node.y + footerH + 2}
                      width={node.width - 4}
                      height={node.height - footerH - 4}
                    >
                      <div
                        style={{
                          width: "100%",
                          height: "100%",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          background: `${accent}0d`,
                          borderRadius: "0 0 6px 6px",
                          gap: "3px",
                          overflow: "hidden",
                        }}
                      >
                        {node.imageUrl ? (
                          <img
                            src={node.imageUrl}
                            alt={node.label}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "contain",
                              borderRadius: "0 0 6px 6px",
                            }}
                          />
                        ) : (
                          <>
                            <i
                              className={icon}
                              style={{
                                fontSize: "20px",
                                color: accent,
                                opacity: 0.45,
                              }}
                            />
                            <span
                              style={{
                                fontSize: "7px",
                                fontWeight: 600,
                                color: accent,
                                opacity: 0.4,
                                textTransform: "uppercase",
                                letterSpacing: "0.04em",
                              }}
                            >
                              {nodeTypeLabel(node.type)}
                            </span>
                          </>
                        )}
                      </div>
                    </foreignObject>
                  </>
                ) : (
                  <>
                    {/* Image area */}
                    <foreignObject
                      x={node.x + 2}
                      y={node.y + 2}
                      width={node.width - 4}
                      height={node.height - footerH - 4}
                    >
                      <div
                        style={{
                          width: "100%",
                          height: "100%",
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "center",
                          background: `${accent}0d`,
                          borderRadius: "6px 6px 0 0",
                          gap: "3px",
                          overflow: "hidden",
                        }}
                      >
                        {node.imageUrl ? (
                          <img
                            src={node.imageUrl}
                            alt={node.label}
                            style={{
                              width: "100%",
                              height: "100%",
                              objectFit: "contain",
                              borderRadius: "6px 6px 0 0",
                            }}
                          />
                        ) : (
                          <>
                            <i
                              className={icon}
                              style={{
                                fontSize: "20px",
                                color: accent,
                                opacity: 0.45,
                              }}
                            />
                            <span
                              style={{
                                fontSize: "7px",
                                fontWeight: 600,
                                color: accent,
                                opacity: 0.4,
                                textTransform: "uppercase",
                                letterSpacing: "0.04em",
                              }}
                            >
                              {nodeTypeLabel(node.type)}
                            </span>
                          </>
                        )}
                      </div>
                    </foreignObject>

                    {/* Footer */}
                    <rect
                      x={node.x}
                      y={node.y + node.height - footerH}
                      width={node.width}
                      height={footerH}
                      rx={r}
                      fill={`${accent}e0`}
                    />
                    <text
                      x={node.x + node.width / 2}
                      y={node.y + node.height - footerH / 2 + 3.5}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="system-ui, -apple-system, sans-serif"
                    >
                      {node.label.length > 22 ? `${node.label.slice(0, 21)}…` : node.label}
                    </text>
                  </>
                )}

                {/* Drag handle indicator */}
                <rect
                  x={node.x}
                  y={node.y}
                  width={node.width}
                  height={node.height}
                  rx={r}
                  fill="transparent"
                  stroke={isDragging ? accent : "transparent"}
                  strokeWidth={2}
                  strokeDasharray={isDragging ? "6,3" : "none"}
                  opacity={isDragging ? 0.5 : 0}
                />
              </g>
            );
          })}

          {/* ═══ TITLE ═══ */}
          <text
            x={CANVAS_W - 20}
            y={CANVAS_H - 16}
            textAnchor="end"
            fill="#94a3b8"
            fontSize="8.5"
            fontWeight="500"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {systemVoltage}V System Wiring Diagram — Drag to rearrange
          </text>
        </svg>
      </div>

      {/* ── Legend ── */}
      <div className="flex flex-wrap items-center gap-4 pt-1">
        {[
          { color: RED_POS, label: "Positive (+)" },
          { color: BLACK_NEG, label: "Negative (−)" },
          { color: GREEN_GND, label: "Earth / Ground" },
        ].map((item) => (
          <div key={item.label} className="flex items-center gap-1.5">
            <div className="w-7 h-2.5 rounded-full" style={{ background: item.color, opacity: 0.8 }} />
            <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>{item.label}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5 ml-2">
          <div
            className="w-10 h-5 rounded border flex items-center justify-center"
            style={{ borderColor: RED_POS, background: "#fff" }}
          >
            <span className="text-[7px] font-bold" style={{ color: RED_POS }}>125A</span>
          </div>
          <span className="text-[10px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>Inline fuse</span>
        </div>
      </div>
    </div>
  );
}