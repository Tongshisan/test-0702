/**
 * RigTopologyCanvas — Inline interactive system topology diagram
 *
 * Replaces the modal SystemDiagramEditor with a permanent single-pane canvas.
 * Shows sources → converters → battery → inverter → loads with clickable
 * connections that trigger cable sizing.
 */

import { useState, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import type { AtomicInventory } from "@/lib/atomicComponents";
import { classifySystemTopology, type TopologyClassification } from "@/lib/topologyModel";

// ── Node types for the diagram ──

interface DiagNode {
  id: string;
  kind: "solar" | "alternator" | "shore" | "generator" | "controller" | "dcdc" | "battery" | "inverter" | "ac_loads" | "dc_loads" | "busbar";
  label: string;
  sublabel: string;
  value: string;
  icon: string;
  color: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface DiagEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  kind: "pv" | "mppt_out" | "dcdc_out" | "shore" | "inverter_dc" | "inverter_ac" | "dc_load" | "alternator";
  color: string;
  active: boolean;
  /** If true, this edge has an associated cable run */
  hasCableRun: boolean;
  cableRunLabel: string;
}

interface Props {
  inventory: AtomicInventory;
  systemVoltage: number;
  onCableEdgeClick?: (edge: DiagEdge) => void;
}

const COLORS = {
  solar: "#eab308",
  alternator: "#f97316",
  shore: "#8b5cf6",
  generator: "#ef4444",
  controller: "var(--color-success)",
  dcdc: "var(--color-travel)",
  battery: "var(--color-learn)",
  inverter: "var(--color-warning)",
  ac: "var(--color-accent)",
  dc: "var(--color-build)",
  busbar: "#6b7280",
};

const NODE_W = 94;
const NODE_H = 48;

function buildDiagram(inventory: AtomicInventory, voltage: number): { nodes: DiagNode[]; edges: DiagEdge[] } {
  const nodes: DiagNode[] = [];
  const edges: DiagEdge[] = [];

  const arrays = inventory.solarArrays ?? [];
  const controllers = inventory.chargeControllers ?? [];
  const inverters = inventory.inverters ?? [];
  const dcdcChargers = inventory.dcdcChargers ?? [];
  const batteries = inventory.batteries ?? [];
  const busbars = inventory.busbars ?? [];
  const generators = inventory.generators ?? [];
  const shorePower = inventory.shorePower;

  const hasAlt = controllers.some((c) => c.sourceAlternator);
  const hasShore = !!shorePower || inverters.some((i) => i.hasCharger);
  const hasGenerator = generators.length > 0;

  // Column centers
  const cxSource = 12;
  const cxConverter = 32;
  const cxBattery = 52;
  const cxInverter = 72;
  const cxLoad = 92;

  // ── Sources ──
  let sy = 5;
  const syGap = 18;

  for (const arr of arrays) {
    const w = arr.wattsPerPanel * arr.qty;
    nodes.push({
      id: arr.id,
      kind: "solar",
      label: arr.name || `${arr.qty}×${arr.wattsPerPanel}W`,
      sublabel: "Solar Array",
      value: `${w}W`,
      icon: "ri-sun-line",
      color: COLORS.solar,
      x: cxSource, y: sy, w: NODE_W, h: NODE_H,
    });
    sy += syGap;
  }

  if (hasAlt) {
    nodes.push({
      id: "alternator",
      kind: "alternator",
      label: "Alternator",
      sublabel: "Engine charging",
      value: "~25A",
      icon: "ri-car-line",
      color: COLORS.alternator,
      x: cxSource, y: sy, w: NODE_W, h: NODE_H,
    });
    sy += syGap;
  }

  if (hasGenerator) {
    for (const gen of generators) {
      nodes.push({
        id: gen.id,
        kind: "generator",
        label: gen.model || `${gen.outputW}W`,
        sublabel: "Generator",
        value: `${gen.outputW}W`,
        icon: "ri-gas-station-line",
        color: COLORS.generator,
        x: cxSource, y: sy, w: NODE_W, h: NODE_H,
      });
      sy += syGap;
    }
  }

  if (hasShore) {
    nodes.push({
      id: "shore",
      kind: "shore",
      label: "Shore Power",
      sublabel: shorePower ? `${shorePower.inletAmps}A Inlet` : "Inverter/Charger",
      value: shorePower ? `${shorePower.inletAmps}A` : "AC In",
      icon: "ri-plug-line",
      color: COLORS.shore,
      x: cxSource, y: sy, w: NODE_W, h: NODE_H,
    });
    sy += syGap;
  }

  // ── Converters ──
  let cy = 5;

  for (const ctrl of controllers) {
    const linkedArrays = arrays.filter((a) => ctrl.sourceSolarArrayIds.includes(a.id));
    const linkedW = linkedArrays.reduce((s, a) => s + a.wattsPerPanel * a.qty, 0);
    const hasMppt = ctrl.controllerType !== "dcdc" && ctrl.controllerType !== "dcdc_ac";

    nodes.push({
      id: ctrl.id,
      kind: "controller",
      label: ctrl.model || `${ctrl.maxChargeA}A Controller`,
      sublabel: hasMppt ? (linkedW > 0 ? "MPPT" : "Controller") : "DC-DC",
      value: `${ctrl.maxChargeA}A`,
      icon: "ri-cpu-line",
      color: COLORS.controller,
      x: cxConverter, y: cy, w: NODE_W, h: NODE_H,
    });

    // Source → Controller edges
    for (const arr of linkedArrays) {
      edges.push({
        id: `pv-${arr.id}-${ctrl.id}`,
        from: arr.id,
        to: ctrl.id,
        label: `${arr.wattsPerPanel * arr.qty}W`,
        kind: "pv",
        color: COLORS.solar,
        active: true,
        hasCableRun: true,
        cableRunLabel: `${arr.name || "Solar"} → ${ctrl.model || "MPPT"}`,
      });
    }

    if (ctrl.sourceAlternator) {
      edges.push({
        id: `alt-${ctrl.id}`,
        from: "alternator",
        to: ctrl.id,
        label: "Alt",
        kind: "alternator",
        color: COLORS.alternator,
        active: true,
        hasCableRun: true,
        cableRunLabel: `Alternator → ${ctrl.model || "DC-DC"}`,
      });
    }

    // Controller → Battery
    edges.push({
      id: `mppt_out-${ctrl.id}`,
      from: ctrl.id,
      to: "battery",
      label: `${ctrl.maxChargeA}A`,
      kind: "mppt_out",
      color: COLORS.controller,
      active: true,
      hasCableRun: true,
      cableRunLabel: `${ctrl.model || "MPPT"} → Battery`,
    });

    cy += syGap;
  }

  // Standalone DC-DC chargers
  for (const dcdc of dcdcChargers) {
    nodes.push({
      id: dcdc.id,
      kind: "dcdc",
      label: dcdc.model || `${dcdc.outputA}A DC-DC`,
      sublabel: "DC-DC Charger",
      value: `${dcdc.outputA}A`,
      icon: "ri-arrow-left-right-line",
      color: COLORS.dcdc,
      x: cxConverter, y: cy, w: NODE_W, h: NODE_H,
    });

    edges.push({
      id: `alt-${dcdc.id}`,
      from: "alternator",
      to: dcdc.id,
      label: "Alt",
      kind: "alternator",
      color: COLORS.alternator,
      active: true,
      hasCableRun: true,
      cableRunLabel: `Alternator → ${dcdc.model || "DC-DC"}`,
    });

    edges.push({
      id: `dcdc_out-${dcdc.id}`,
      from: dcdc.id,
      to: "battery",
      label: `${dcdc.outputA}A`,
      kind: "dcdc_out",
      color: COLORS.dcdc,
      active: true,
      hasCableRun: true,
      cableRunLabel: `${dcdc.model || "DC-DC"} → Battery`,
    });

    cy += syGap;
  }

  // ── Battery ──
  // Total Ah sums across battery models (each already has parallel strings accounted)
  const battAh = batteries.reduce((s, b) => s + b.nominalAh * (b.parallelCount ?? 1) * b.qty, 0);
  const battLabel = battAh > 0 ? `${battAh}Ah` : "Battery";

  // Build topology label from first battery's config (S/P wiring)
  let battTopoLabel = "";
  let battBankVoltage = voltage;
  if (batteries.length > 0) {
    const b = batteries[0];
    const s = b.seriesCount ?? 1;
    const p = b.parallelCount ?? 1;
    battBankVoltage = b.nominalVoltage * s;
    if (s > 1 || p > 1) {
      battTopoLabel = `${s}S${p}P · `;
    }
  }
  const battSubLabel = `${battTopoLabel}${battBankVoltage}V${batteries.length > 1 ? ` · ${batteries.length} models` : ""}`;

  nodes.push({
    id: "battery",
    kind: "battery",
    label: battLabel,
    sublabel: battSubLabel,
    value: `${battBankVoltage}V`,
    icon: "ri-battery-2-charge-line",
    color: COLORS.battery,
    x: cxBattery, y: 5, w: NODE_W, h: NODE_H,
  });

  // Shore → Inverter (if inverter/charger exists)
  let invY = 5;
  for (const inv of inverters) {
    nodes.push({
      id: inv.id,
      kind: "inverter",
      label: inv.model || `${inv.continuousW}W Inverter`,
      sublabel: inv.hasCharger ? "Inverter/Charger" : "Inverter",
      value: `${inv.continuousW}W`,
      icon: "ri-flashlight-line",
      color: COLORS.inverter,
      x: cxInverter, y: invY, w: NODE_W, h: NODE_H,
    });

    // Battery → Inverter (DC side)
    edges.push({
      id: `inv_dc-${inv.id}`,
      from: "battery",
      to: inv.id,
      label: `${inv.continuousW}W`,
      kind: "inverter_dc",
      color: COLORS.inverter,
      active: true,
      hasCableRun: true,
      cableRunLabel: `Battery → ${inv.model || "Inverter"}`,
    });

    // Shore → Inverter (if has charger)
    if (inv.hasCharger && hasShore) {
      edges.push({
        id: `shore-${inv.id}`,
        from: "shore",
        to: inv.id,
        label: "AC In",
        kind: "shore",
        color: COLORS.shore,
        active: true,
        hasCableRun: false,
        cableRunLabel: "",
      });
    }

    // Inverter → AC Loads
    edges.push({
      id: `inv_ac-${inv.id}`,
      from: inv.id,
      to: "ac-loads",
      label: "240V AC",
      kind: "inverter_ac",
      color: COLORS.ac,
      active: true,
      hasCableRun: false,
      cableRunLabel: "",
    });

    invY += syGap;
  }

  // ── Loads ──
  nodes.push({
    id: "ac-loads",
    kind: "ac_loads",
    label: "AC Loads",
    sublabel: "Via inverter",
    value: "240V",
    icon: "ri-plug-2-line",
    color: COLORS.ac,
    x: cxLoad, y: 5, w: NODE_W, h: NODE_H,
  });

  nodes.push({
    id: "dc-loads",
    kind: "dc_loads",
    label: "DC Loads",
    sublabel: "Direct from battery",
    value: `${voltage}V`,
    icon: "ri-flashlight-line",
    color: COLORS.dc,
    x: cxLoad, y: 5 + syGap, w: NODE_W, h: NODE_H,
  });

  // Battery → DC Loads
  edges.push({
    id: "dc_load_edge",
    from: "battery",
    to: "dc-loads",
    label: `${voltage}V DC`,
    kind: "dc_load",
    color: COLORS.dc,
    active: true,
    hasCableRun: true,
    cableRunLabel: "Battery → DC Distribution",
  });

  return { nodes, edges };
}

function nodeCenter(n: DiagNode) {
  return { x: n.x + n.w / 2, y: n.y + n.h / 2 };
}

export default function RigTopologyCanvas({ inventory, systemVoltage, onCableEdgeClick }: Props) {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [highlightedEdgeId, setHighlightedEdgeId] = useState<string | null>(null);

  const classification = useMemo(() => classifySystemTopology(inventory), [inventory]);
  const { nodes, edges } = useMemo(() => buildDiagram(inventory, systemVoltage), [inventory, systemVoltage]);

  const hasComponents = nodes.some((n) => n.kind !== "ac_loads" && n.kind !== "dc_loads");

  const handleNodeClick = useCallback((id: string) => {
    setSelectedNodeId((prev) => prev === id ? null : id);
  }, []);

  const handleEdgeClick = useCallback((edge: DiagEdge) => {
    if (edge.hasCableRun) {
      setHighlightedEdgeId((prev) => prev === edge.id ? null : edge.id);
      onCableEdgeClick?.(edge);
    }
  }, [onCableEdgeClick]);

  const selectedNode = selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) ?? null : null;

  if (!hasComponents) {
    return (
      <div
        className="rounded-xl border p-6 text-center"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)", borderStyle: "dashed" }}
      >
        <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-3" style={{ background: "var(--color-surface-subtle)" }}>
          <i className="ri-node-tree text-base" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <p className="text-xs font-bold mb-1" style={{ color: "var(--color-ink)" }}>
          Topology needs components
        </p>
        <p className="text-[10px] mb-3" style={{ color: "var(--color-ink-muted)" }}>
          Add your battery, solar, inverter, and charge controller to see your system topology.
        </p>
        <Link
          to="?tab=components"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
          style={{ background: "var(--color-build)", color: "white" }}
        >
          <i className="ri-cpu-line text-[10px]" />
          Go to Components
        </Link>
      </div>
    );
  }

  return (
    <div>
      {/* Canvas */}
      <div
        className="rounded-xl border overflow-hidden"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
      >
        {/* Compact header */}
        <div className="px-3.5 py-2.5 border-b flex items-center gap-3" style={{ borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <span
              className="text-[11px] font-black px-1.5 py-0.5 rounded"
              style={{ background: `color-mix(in srgb, ${classification.color} 12%, transparent)`, color: classification.color }}
            >
              {classification.class}
            </span>
            <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
              {classification.label} Topology
            </span>
            <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
              {nodes.length} nodes · {edges.length} connections
            </span>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full" style={{ background: COLORS.solar }} /> Solar</span>
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full" style={{ background: COLORS.controller }} /> Charge</span>
            <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full" style={{ background: COLORS.dc }} /> DC</span>
          </div>
        </div>

        {/* SVG diagram — constrained */}
        <div className="p-3 overflow-auto max-h-80">
          <svg
            viewBox="0 0 100 100"
            className="w-full"
            style={{ minHeight: Math.max(120, nodes.length * 12) }}
          >
            {/* Edges */}
            {edges.map((edge) => {
              const fromNode = nodes.find((n) => n.id === edge.from);
              const toNode = nodes.find((n) => n.id === edge.to);
              if (!fromNode || !toNode) return null;

              const from = nodeCenter(fromNode);
              const to = nodeCenter(toNode);
              const isHighlighted = highlightedEdgeId === edge.id;
              const strokeW = isHighlighted ? 1.0 : 0.45;
              const opacity = isHighlighted ? 1 : 0.55;
              const dash = edge.kind === "shore" ? "1.5,1.5" : undefined;

              return (
                <g key={edge.id}>
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    stroke={edge.color}
                    strokeWidth={strokeW}
                    strokeDasharray={dash}
                    opacity={opacity}
                    style={{ cursor: edge.hasCableRun ? "pointer" : "default" }}
                    onClick={() => handleEdgeClick(edge)}
                  />
                  {/* Edge label */}
                  {(from.x + to.x) / 2 > 0 && (
                    <text
                      x={(from.x + to.x) / 2}
                      y={(from.y + to.y) / 2 - 1.5}
                      textAnchor="middle"
                      fill={edge.color}
                      fontSize="2.4"
                      fontWeight="bold"
                      opacity={0.85}
                      style={{ pointerEvents: "none" }}
                    >
                      {edge.label}
                    </text>
                  )}
                  {edge.hasCableRun && (
                    <circle
                      cx={(from.x + to.x) / 2}
                      cy={(from.y + to.y) / 2}
                      r={isHighlighted ? 1.8 : 1.2}
                      fill={isHighlighted ? edge.color : "transparent"}
                      stroke={edge.color}
                      strokeWidth={0.4}
                      opacity={isHighlighted ? 0.2 : 0.5}
                      style={{ cursor: "pointer" }}
                      onClick={() => handleEdgeClick(edge)}
                    />
                  )}
                </g>
              );
            })}

            {/* Nodes */}
            {nodes.map((node) => {
              const isSelected = selectedNodeId === node.id;
              const isHighlightedEdge = highlightedEdgeId
                ? edges.some((e) => e.id === highlightedEdgeId && (e.from === node.id || e.to === node.id))
                : false;

              return (
                <g
                  key={node.id}
                  onClick={() => handleNodeClick(node.id)}
                  style={{ cursor: "pointer" }}
                >
                  <rect
                    x={node.x - node.w / 2}
                    y={node.y - node.h / 2}
                    width={node.w}
                    height={node.h}
                    rx={3}
                    fill={isSelected ? `color-mix(in srgb, ${node.color} 12%, white)` : "var(--color-card)"}
                    stroke={isSelected ? node.color : "var(--color-surface-border)"}
                    strokeWidth={isSelected ? 0.8 : 0.4}
                  />
                  <text
                    x={node.x}
                    y={node.y - 3}
                    textAnchor="middle"
                    fill={isSelected ? node.color : "var(--color-ink)"}
                    fontSize="3.2"
                    fontWeight="bold"
                  >
                    {node.label}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + 4}
                    textAnchor="middle"
                    fill="var(--color-ink-muted)"
                    fontSize="2.2"
                  >
                    {node.sublabel}
                  </text>
                  <text
                    x={node.x}
                    y={node.y + 10}
                    textAnchor="middle"
                    fill={node.color}
                    fontSize="2.4"
                    fontWeight="bold"
                  >
                    {node.value}
                  </text>
                  <text
                    x={node.x}
                    y={node.y - 12}
                    textAnchor="middle"
                    fill={node.color}
                    fontSize="4"
                  >
                    {'\u25CF'}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Highlighted edge indicator */}
        {highlightedEdgeId && (
          <div
            className="px-4 py-2 border-t flex items-center gap-2"
            style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-subtle)" }}
          >
            <i className="ri-git-branch-line text-xs" style={{ color: "var(--color-build)" }} />
            <span className="text-[10px] font-bold" style={{ color: "var(--color-build)" }}>
              Cable run selected
            </span>
            <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
              Scroll down to Cable &amp; Fuse Sizing to configure this run
            </span>
          </div>
        )}

        {/* Legend */}
        <div
          className="px-4 py-2 border-t flex items-center gap-4 flex-wrap text-[9px]"
          style={{ borderColor: "var(--color-surface-border)", color: "var(--color-ink-faint)" }}
        >
          <span>Click a node to see details</span>
          <span>·</span>
          <span>Click a <span className="font-bold" style={{ color: "var(--color-warning)" }}>wire dot</span> to size that cable run</span>
        </div>
      </div>

      {/* Node detail — compact */}
      {selectedNode && (
        <div
          className="mt-3 rounded-lg border p-3"
          style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
        >
          <div className="flex items-center gap-2 mb-2">
            <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0" style={{ background: `color-mix(in srgb, ${selectedNode.color} 12%, transparent)` }}>
              <i className={`${selectedNode.icon} text-[10px]`} style={{ color: selectedNode.color }} />
            </div>
            <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{selectedNode.label}</p>
            <span className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>{selectedNode.sublabel} · {selectedNode.value}</span>
          </div>
          {edges.filter((e) => e.from === selectedNode.id || e.to === selectedNode.id).length > 0 && (
            <div className="pt-2 border-t flex flex-wrap gap-1.5" style={{ borderColor: "var(--color-surface-border)" }}>
              {edges.filter((e) => e.from === selectedNode.id || e.to === selectedNode.id).map((e) => {
                const otherId = e.from === selectedNode.id ? e.to : e.from;
                const otherNode = nodes.find((n) => n.id === otherId);
                return (
                  <button key={e.id} onClick={() => handleEdgeClick(e)}
                    className="text-[8px] font-semibold px-1.5 py-0.5 rounded-full border cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                    style={{
                      background: otherNode ? `color-mix(in srgb, ${otherNode.color} 6%, transparent)` : "var(--color-surface-subtle)",
                      borderColor: otherNode ? `color-mix(in srgb, ${otherNode.color} 18%, transparent)` : "var(--color-surface-border)",
                      color: otherNode?.color ?? "var(--color-ink-muted)",
                    }}
                  >
                    {e.label} → {otherNode?.label ?? otherId}
                    {e.hasCableRun && <i className="ri-git-branch-line text-[7px] ml-0.5" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}