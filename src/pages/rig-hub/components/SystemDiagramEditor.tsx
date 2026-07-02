import { useState, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import type { BuildHubData, BuildDevice } from "@/mocks/buildHub";

interface NodePosition {
  x: number;
  y: number;
}

interface DiagramNode {
  id: string;
  device: BuildDevice;
  categoryId: string;
  categoryLabel: string;
  color: string;
  position: NodePosition;
  connections: string[]; // IDs of connected nodes
}

interface Connection {
  from: string;
  to: string;
  type: "power" | "data" | "control";
}

interface Props {
  build: BuildHubData;
  onClose: () => void;
  onSave?: () => void;
}

const CATEGORY_POSITIONS: Record<string, { x: number; y: number; color: string }> = {
  power_generation: { x: 50, y: 10, color: "#eab308" },
  solar_charging: { x: 30, y: 30, color: "#f59e0b" },
  dc_charging: { x: 70, y: 30, color: "#38bdf8" },
  ac_charging: { x: 85, y: 30, color: "#a78bfa" },
  power_storage: { x: 50, y: 50, color: "var(--color-success)" },
  power_conversion: { x: 50, y: 70, color: "var(--color-warning)" },
  power_distribution: { x: 20, y: 70, color: "#6b7280" },
  monitoring: { x: 80, y: 50, color: "#0ea5e9" },
  ac_distribution: { x: 80, y: 70, color: "#ec4899" },
  safety_protection: { x: 15, y: 50, color: "#ef4444" },
  automation: { x: 85, y: 85, color: "#6366f1" },
};

const CATEGORY_CONNECTIONS: Array<{ from: string; to: string; type: "power" | "data" | "control" }> = [
  { from: "power_generation", to: "solar_charging", type: "power" },
  { from: "solar_charging", to: "power_storage", type: "power" },
  { from: "dc_charging", to: "power_storage", type: "power" },
  { from: "ac_charging", to: "power_storage", type: "power" },
  { from: "power_storage", to: "power_conversion", type: "power" },
  { from: "power_storage", to: "power_distribution", type: "power" },
  { from: "power_storage", to: "monitoring", type: "data" },
  { from: "power_conversion", to: "ac_distribution", type: "power" },
  { from: "power_storage", to: "safety_protection", type: "control" },
  { from: "power_storage", to: "automation", type: "control" },
];

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export default function SystemDiagramEditor({ build, onClose, onSave }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [activeConnections, setActiveConnections] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  // Build nodes from build categories
  const nodes = useMemo((): DiagramNode[] => {
    const result: DiagramNode[] = [];
    build.categories.forEach((cat) => {
      const pos = CATEGORY_POSITIONS[cat.id] ?? { x: 50, y: 50, color: "#6b7280" };
      cat.devices.forEach((device, index) => {
        // Jitter position for multiple devices in same category
        const jitterX = cat.devices.length > 1 ? (index - (cat.devices.length - 1) / 2) * 12 : 0;
        const jitterY = cat.devices.length > 1 ? (index % 2) * 5 : 0;
        
        result.push({
          id: device.id,
          device,
          categoryId: cat.id,
          categoryLabel: cat.label,
          color: pos.color,
          position: { x: pos.x + jitterX, y: pos.y + jitterY },
          connections: [],
        });
      });
    });
    return result;
  }, [build.categories]);

  // Auto-detect connections based on category relationships
  const connections = useMemo((): Connection[] => {
    const conns: Connection[] = [];
    const deviceByCategory = new Map<string, string[]>();
    nodes.forEach((n) => {
      const ids = deviceByCategory.get(n.categoryId) ?? [];
      ids.push(n.id);
      deviceByCategory.set(n.categoryId, ids);
    });

    CATEGORY_CONNECTIONS.forEach((catConn) => {
      const fromIds = deviceByCategory.get(catConn.from) ?? [];
      const toIds = deviceByCategory.get(catConn.to) ?? [];
      fromIds.forEach((fromId) => {
        toIds.forEach((toId) => {
          conns.push({ from: fromId, to: toId, type: catConn.type });
        });
      });
    });
    return conns;
  }, [nodes]);

  const mappedCount = useMemo(() => {
    const connectedIds = new Set<string>();
    connections.forEach((c) => { connectedIds.add(c.from); connectedIds.add(c.to); });
    return connectedIds.size;
  }, [connections]);

  const totalDevices = nodes.length;
  const mappedPercent = totalDevices > 0 ? Math.round((mappedCount / totalDevices) * 100) : 0;

  const handleNodeClick = useCallback((nodeId: string) => {
    setSelectedNodeId((prev) => prev === nodeId ? null : nodeId);
    
    // Highlight connections
    const connected = new Set<string>();
    connections.forEach((c) => {
      if (c.from === nodeId) connected.add(c.to);
      if (c.to === nodeId) connected.add(c.from);
    });
    setActiveConnections(connected);
  }, [connections]);

  const handleSave = useCallback(async () => {
    if (!user || !build.id) return;
    setSaving(true);
    try {
      // Save diagram state to system_devices or a dedicated diagram table
      const diagramState = {
        nodes: nodes.map((n) => ({ id: n.id, x: n.position.x, y: n.position.y })),
        connections: connections.map((c) => ({ from: c.from, to: c.to, type: c.type })),
        updated_at: new Date().toISOString(),
      };
      
      await supabase
        .from("saved_systems")
        .update({ diagram_state: diagramState })
        .eq("id", build.id)
        .eq("user_id", user.id);
      
      showToast("System diagram saved", "success");
      onSave?.();
      onClose();
    } catch {
      showToast("Could not save diagram", "error");
    } finally {
      setSaving(false);
    }
  }, [user, build.id, nodes, connections, onSave, onClose, showToast]);

  const selectedNode = selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) ?? null : null;

  return (
    <div className="fixed inset-0 z-[300] flex flex-col" style={{ background: "#0f1410" }}>
      {/* Header */}
      <div className="flex items-center justify-between px-4 md:px-6 py-3 border-b flex-shrink-0" style={{ background: "#1a2218", borderColor: "#2a3524" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#2a3524" }}>
            <i className="ri-node-tree text-sm" style={{ color: "#7cb342" }} />
          </div>
          <div>
            <p className="text-sm font-bold text-white">{build.name} — System Diagram</p>
            <p className="text-[10px]" style={{ color: "#6b7c6e" }}>
              {mappedCount} of {totalDevices} components connected · {mappedPercent}% mapped
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-3 mr-4 text-[10px]" style={{ color: "#6b7c6e" }}>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ background: "#eab308" }} /> Power
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ background: "#0ea5e9" }} /> Data
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full" style={{ background: "#6366f1" }} /> Control
            </span>
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ background: "var(--color-success)" }}
          >
            {saving ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-save-line" />}
            Save Diagram
          </button>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-white/50 hover:text-white cursor-pointer"
          >
            <i className="ri-close-line" />
          </button>
        </div>
      </div>

      {/* Diagram canvas */}
      <div className="flex-1 relative overflow-hidden">
        <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
          {/* Grid background */}
          <defs>
            <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
              <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#1a2218" strokeWidth="0.3" />
            </pattern>
          </defs>
          <rect width="100" height="100" fill="url(#grid)" />

          {/* Connection lines */}
          {connections.map((conn, i) => {
            const fromNode = nodes.find((n) => n.id === conn.from);
            const toNode = nodes.find((n) => n.id === conn.to);
            if (!fromNode || !toNode) return null;
            
            const isActive = activeConnections.has(conn.from) || activeConnections.has(conn.to) || 
              (selectedNodeId && (conn.from === selectedNodeId || conn.to === selectedNodeId));
            const isHighlighted = selectedNodeId ? isActive : false;
            
            const color = conn.type === "power" ? "#eab308" : conn.type === "data" ? "#0ea5e9" : "#6366f1";
            
            return (
              <line
                key={i}
                x1={fromNode.position.x}
                y1={fromNode.position.y}
                x2={toNode.position.x}
                y2={toNode.position.y}
                stroke={isHighlighted ? color : hexToRgba(color, 0.2)}
                strokeWidth={isHighlighted ? 0.8 : 0.4}
                strokeDasharray={conn.type === "control" ? "1,1" : undefined}
              />
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isSelected = selectedNodeId === node.id;
            const isConnected = activeConnections.has(node.id);
            const dimmed = selectedNodeId && !isSelected && !isConnected;
            
            return (
              <g
                key={node.id}
                onClick={() => handleNodeClick(node.id)}
                className="cursor-pointer"
                style={{ opacity: dimmed ? 0.3 : 1, transition: "opacity 0.2s" }}
              >
                {/* Node background */}
                <rect
                  x={node.position.x - 6}
                  y={node.position.y - 3}
                  width={12}
                  height={6}
                  rx={1}
                  fill={isSelected ? hexToRgba(node.color, 0.3) : hexToRgba(node.color, 0.15)}
                  stroke={isSelected ? node.color : hexToRgba(node.color, 0.4)}
                  strokeWidth={isSelected ? 0.5 : 0.3}
                />
                {/* Device label */}
                <text
                  x={node.position.x}
                  y={node.position.y + 0.3}
                  textAnchor="middle"
                  fill={isSelected ? "#fff" : hexToRgba(node.color, 0.9)}
                  fontSize="1.8"
                  fontWeight="bold"
                >
                  {node.device.brand}
                </text>
                <text
                  x={node.position.x}
                  y={node.position.y + 1.8}
                  textAnchor="middle"
                  fill={hexToRgba(node.color, 0.6)}
                  fontSize="1.2"
                >
                  {node.device.model.length > 12 ? node.device.model.slice(0, 10) + "…" : node.device.model}
                </text>
                {/* Category label */}
                <text
                  x={node.position.x}
                  y={node.position.y - 3.5}
                  textAnchor="middle"
                  fill={hexToRgba(node.color, 0.4)}
                  fontSize="1"
                >
                  {node.categoryLabel}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Detail panel */}
        {selectedNode && (
          <div className="absolute top-4 right-4 w-64 rounded-xl border p-4" style={{ background: "#1a2218", borderColor: "#2a3524" }}>
            <div className="flex items-center gap-2 mb-3">
              <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: hexToRgba(selectedNode.color, 0.2) }}>
                <i className="ri-cpu-line text-xs" style={{ color: selectedNode.color }} />
              </div>
              <div>
                <p className="text-xs font-bold text-white">{selectedNode.device.brand} {selectedNode.device.model}</p>
                <p className="text-[9px]" style={{ color: "#6b7c6e" }}>{selectedNode.categoryLabel}</p>
              </div>
            </div>
            
            <div className="space-y-2">
              {Object.entries(selectedNode.device.specs ?? {}).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between">
                  <span className="text-[10px]" style={{ color: "#6b7c6e" }}>{key}</span>
                  <span className="text-[10px] font-semibold text-white">{String(value)}</span>
                </div>
              ))}
            </div>

            <div className="mt-3 pt-3" style={{ borderTop: "1px solid #2a3524" }}>
              <p className="text-[9px] font-bold mb-1.5" style={{ color: "#6b7c6e" }}>Connected to</p>
              <div className="flex flex-wrap gap-1">
                {connections
                  .filter((c) => c.from === selectedNode.id || c.to === selectedNode.id)
                  .map((c, i) => {
                    const otherId = c.from === selectedNode.id ? c.to : c.from;
                    const otherNode = nodes.find((n) => n.id === otherId);
                    if (!otherNode) return null;
                    return (
                      <span key={i} className="text-[8px] px-1.5 py-0.5 rounded-full" style={{ background: hexToRgba(otherNode.color, 0.2), color: otherNode.color, border: `1px solid ${hexToRgba(otherNode.color, 0.3)}` }}>
                        {otherNode.device.brand} {otherNode.device.model}
                      </span>
                    );
                  })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom info bar */}
      <div className="flex-shrink-0 px-4 md:px-6 py-2 border-t flex items-center justify-between" style={{ background: "#1a2218", borderColor: "#2a3524" }}>
        <div className="flex items-center gap-4 text-[10px]" style={{ color: "#6b7c6e" }}>
          <span>{nodes.length} components</span>
          <span>{connections.length} connections</span>
          <span>{mappedPercent}% mapped</span>
        </div>
        <p className="text-[10px]" style={{ color: "#4a5a44" }}>
          Click a node to inspect · Connections auto-detected from categories
        </p>
      </div>
    </div>
  );
}