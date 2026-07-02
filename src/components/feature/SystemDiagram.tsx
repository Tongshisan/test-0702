/**
 * SystemDiagram — Interactive component visualization
 *
 * Shows the user's system as an interactive wiring diagram.
 * Click any component to see details, specs, and status.
 */

import { useState, useCallback } from "react";
import { useActiveRig } from "@/hooks/useActiveRig";
import { SYSTEM_TYPE_META, getDisplayName } from "@/lib/systemData";

// ── Component Types ───────────────────────────────────────────────────────────
interface SystemComponent {
  id: string;
  name: string;
  type: "panel" | "battery" | "inverter" | "mppt" | "load" | "dcdc" | "alternator" | "shunt";
  icon: string;
  color: string;
  specs: string;
  status: "active" | "idle" | "warning" | "offline";
  watts?: number;
  voltage?: number;
  amperage?: number;
}

// ── Mock components based on active rig ────────────────────────────────────
function getMockComponents(build: ReturnType<typeof useActiveRig>["activeRig"]): SystemComponent[] {
  if (!build) return [];

  const components: SystemComponent[] = [];

  // Solar panels
  if (build.panelW > 0) {
    components.push({
      id: "panels",
      name: "Solar Array",
      type: "panel",
      icon: "ri-sun-line",
      color: "var(--color-warning-alt)",
      specs: `${build.panelW}W · ${build.panelV}V`,
      status: "active",
      watts: build.panelW,
      voltage: build.panelV,
    });
  }

  // Battery
  components.push({
    id: "battery",
    name: "Battery Bank",
    type: "battery",
    icon: "ri-battery-2-charge-line",
    color: "var(--color-success)",
    specs: `${build.batteryAh}Ah · ${build.voltage}V · ${build.batteryType ?? "LiFePO4"}`,
    status: "active",
    voltage: build.voltage,
    amperage: build.batteryAh,
  });

  // MPPT
  if (build.mpptA > 0) {
    components.push({
      id: "mppt",
      name: "MPPT Controller",
      type: "mppt",
      icon: "ri-cpu-line",
      color: "var(--color-warning)",
      specs: `${build.mpptA}A · ${build.mpptV}V max`,
      status: "active",
      amperage: build.mpptA,
      voltage: build.mpptV,
    });
  }

  // Inverter
  if (build.inverterW > 0) {
    components.push({
      id: "inverter",
      name: "Inverter",
      type: "inverter",
      icon: "ri-flashlight-line",
      color: "var(--color-info)",
      specs: `${build.inverterW}W · ${build.inverterV}V`,
      status: "active",
      watts: build.inverterW,
      voltage: build.inverterV,
    });
  }

  // DC-DC
  if (build.dcdcA > 0) {
    components.push({
      id: "dcdc",
      name: "DC-DC Charger",
      type: "dcdc",
      icon: "ri-battery-charge-line",
      color: "#8b5cf6",
      specs: `${build.dcdcA}A · ${build.dcdcV}V`,
      status: "idle",
      amperage: build.dcdcA,
      voltage: build.dcdcV,
    });
  }

  // Loads
  const totalLoadW = build.loads?.reduce((s, l) => s + (l.watts ?? 0) * (l.hoursPerDay ?? 0), 0) ?? 0;
  if (totalLoadW > 0) {
    components.push({
      id: "loads",
      name: "Loads",
      type: "load",
      icon: "ri-plug-2-line",
      color: "#ec4899",
      specs: `${build.loads?.length ?? 0} devices · ${Math.round(totalLoadW)}Wh/day`,
      status: "active",
      watts: Math.round(totalLoadW),
    });
  }

  return components;
}

// ── Status Indicator ────────────────────────────────────────────────────────
function StatusDot({ status }: { status: SystemComponent["status"] }) {
  const colors = {
    active: "var(--color-success)",
    idle: "var(--color-warning-alt)",
    warning: "var(--color-warning)",
    offline: "#a0b0a4",
  };
  return (
    <span
      className="w-2 h-2 rounded-full inline-block"
      style={{
        background: colors[status],
        boxShadow: status === "active" ? `0 0 6px ${colors[status]}60` : "none",
      }}
    />
  );
}

// ── Component Node ────────────────────────────────────────────────────────────
function ComponentNode({
  component,
  isSelected,
  onClick,
  position,
}: {
  component: SystemComponent;
  isSelected: boolean;
  onClick: () => void;
  position: { x: number; y: number };
}) {
  return (
    <button
      onClick={onClick}
      className="absolute flex flex-col items-center gap-1 cursor-pointer transition-all"
      style={{
        left: `${position.x}%`,
        top: `${position.y}%`,
        transform: "translate(-50%, -50%)",
      }}
    >
      <div
        className="w-14 h-14 md:w-16 md:h-16 flex items-center justify-center rounded-2xl transition-all"
        style={{
          background: isSelected ? `${component.color}25` : `${component.color}15`,
          border: isSelected ? `2px solid ${component.color}` : `2px solid ${component.color}30`,
          boxShadow: isSelected ? `0 0 20px ${component.color}30` : "none",
        }}
      >
        <i className={`${component.icon} text-xl md:text-2xl`} style={{ color: component.color }} />
      </div>
      <div className="flex items-center gap-1">
        <StatusDot status={component.status} />
        <span className="text-[10px] font-bold" style={{ color: "var(--color-ink)" }}>{component.name}</span>
      </div>
      <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>{component.specs}</span>
    </button>
  );
}

// ── Connection Line ───────────────────────────────────────────────────────────
function ConnectionLine({ from, to, color }: { from: { x: number; y: number }; to: { x: number; y: number }; color: string }) {
  return (
    <svg className="absolute inset-0 w-full h-full pointer-events-none" style={{ zIndex: 0 }}>
      <line
        x1={`${from.x}%`}
        y1={`${from.y}%`}
        x2={`${to.x}%`}
        y2={`${to.y}%`}
        stroke={color}
        strokeWidth="2"
        strokeDasharray="6 4"
        opacity="0.4"
      />
    </svg>
  );
}

// ── Detail Panel ───────────────────────────────────────────────────────────────
function ComponentDetail({ component, onClose }: { component: SystemComponent; onClose: () => void }) {
  const statusLabels = {
    active: "Running",
    idle: "Standby",
    warning: "Warning",
    offline: "Offline",
  };

  return (
    <div
      className="absolute right-4 top-4 bottom-4 w-64 rounded-xl p-4 overflow-y-auto"
      style={{
        background: "var(--color-surface)",
        border: `1px solid ${component.color}30`,
        boxShadow: `0 8px 32px ${component.color}15`,
        zIndex: 10,
      }}
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${component.color}15` }}>
            <i className={`${component.icon} text-sm`} style={{ color: component.color }} />
          </div>
          <span className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{component.name}</span>
        </div>
        <button onClick={onClose} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
          <i className="ri-close-line text-sm" />
        </button>
      </div>

      <div className="space-y-2 mb-3">
        <div className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: "var(--color-bg)" }}>
          <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Status</span>
          <span className="text-[11px] font-bold flex items-center gap-1" style={{ color: component.color }}>
            <StatusDot status={component.status} />
            {statusLabels[component.status]}
          </span>
        </div>
        {component.watts !== undefined && (
          <div className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: "var(--color-bg)" }}>
            <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Power</span>
            <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{component.watts}W</span>
          </div>
        )}
        {component.voltage !== undefined && (
          <div className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: "var(--color-bg)" }}>
            <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Voltage</span>
            <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{component.voltage}V</span>
          </div>
        )}
        {component.amperage !== undefined && (
          <div className="flex items-center justify-between px-3 py-2 rounded-lg" style={{ background: "var(--color-bg)" }}>
            <span className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>Current</span>
            <span className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>{component.amperage}A</span>
          </div>
        )}
      </div>

      <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
        {component.specs}
      </p>
    </div>
  );
}

// ── Main Component ───────────────────────────────────────────────────────────
export default function SystemDiagram({ className = "" }: { className?: string }) {
  const { activeRig: activeBuild } = useActiveRig();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const components = getMockComponents(activeBuild);
  const meta = activeBuild ? (SYSTEM_TYPE_META[activeBuild.type] ?? SYSTEM_TYPE_META.van) : SYSTEM_TYPE_META.van;

  // Layout positions (percentage-based)
  const positions: Record<string, { x: number; y: number }> = {
    panels: { x: 20, y: 15 },
    mppt: { x: 20, y: 45 },
    battery: { x: 50, y: 50 },
    inverter: { x: 80, y: 30 },
    dcdc: { x: 80, y: 60 },
    loads: { x: 50, y: 80 },
  };

  // Connections
  const connections = [
    { from: "panels", to: "mppt", color: "var(--color-warning-alt)" },
    { from: "mppt", to: "battery", color: "var(--color-success)" },
    { from: "battery", to: "inverter", color: "var(--color-info)" },
    { from: "battery", to: "dcdc", color: "#8b5cf6" },
    { from: "inverter", to: "loads", color: "#ec4899" },
    { from: "dcdc", to: "battery", color: "#8b5cf6" },
  ];

  const selectedComponent = components.find((c) => c.id === selectedId);

  return (
    <div className={`relative rounded-2xl overflow-hidden ${className}`} style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)", minHeight: "400px" }}>
      {/* Header */}
      <div className="px-5 py-3 flex items-center justify-between" style={{ borderBottom: "1px solid var(--color-surface-border)" }}>
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${meta.color}15` }}>
            <i className="ri-cpu-line text-sm" style={{ color: meta.color }} />
          </div>
          <div>
            <h3 className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              {activeBuild ? getDisplayName(activeBuild) : "System Diagram"}
            </h3>
            <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              {components.length} components · Click to inspect
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: "#22c55e15", color: "var(--color-success)" }}>
            <i className="ri-wifi-line mr-1" />
            Live
          </span>
        </div>
      </div>

      {/* Diagram canvas */}
      <div className="relative" style={{ height: "360px" }}>
        {/* Connection lines */}
        {connections.map((conn) => {
          const fromPos = positions[conn.from];
          const toPos = positions[conn.to];
          if (!fromPos || !toPos) return null;
          return <ConnectionLine key={`${conn.from}-${conn.to}`} from={fromPos} to={toPos} color={conn.color} />;
        })}

        {/* Component nodes */}
        {components.map((component) => (
          <ComponentNode
            key={component.id}
            component={component}
            isSelected={selectedId === component.id}
            onClick={() => setSelectedId(selectedId === component.id ? null : component.id)}
            position={positions[component.id] ?? { x: 50, y: 50 }}
          />
        ))}

        {/* Detail panel */}
        {selectedComponent && (
          <ComponentDetail component={selectedComponent} onClose={() => setSelectedId(null)} />
        )}
      </div>

      {/* Legend */}
      <div className="px-5 py-3 flex items-center gap-4 flex-wrap" style={{ borderTop: "1px solid var(--color-surface-border)" }}>
        {[
          { status: "active" as const, label: "Running" },
          { status: "idle" as const, label: "Standby" },
          { status: "warning" as const, label: "Warning" },
          { status: "offline" as const, label: "Offline" },
        ].map((item) => (
          <div key={item.status} className="flex items-center gap-1.5">
            <StatusDot status={item.status} />
            <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}