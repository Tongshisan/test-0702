import React from "react";
import type { TopologyNode } from "@/lib/topologyModel";
import type { Point, ConnectionPoint } from "./types";
import type { DeviceMetric } from "@/hooks/useLiveMonitoring";
import { CONNECTION_POINTS, SNAP_DISTANCE, DOT_RADIUS, DOT_HIGHLIGHT_RADIUS, canConnect, BATTERY_WIDTH, BATTERY_HEIGHT } from "./constants";

interface Props {
  node: TopologyNode;
  position: Point;
  onToggle: (node: TopologyNode, active: boolean) => void;
  disabled: boolean;
  liveValue?: string | null;
  liveSublabel?: string | null;
  deviceMetrics?: DeviceMetric[];
  batteryCapacityAh?: number | null;
  batteryVoltage?: number | null;
  batteryCurrent?: number | null;
  onDragStart?: (nodeId: string, e: React.MouseEvent) => void;
  isDragging?: boolean;
  isGroupDragging?: boolean;
  wireDragSourceType?: string | null;
  onWireDragStart?: (nodeId: string, pointId: string, e: React.MouseEvent) => void;
  onWireHoverPoint?: (nodeId: string | null, pointId: string | null) => void;
  hoveredWireTarget?: string | null;
  snapTargetConfig?: { otherNodeType: string; end: "from" | "to" } | null;
  onConnectionPointClick?: (nodeId: string, pointId: string) => void;
}

const GAUGE_W = 210;
const GAUGE_H = 108;
const CX = GAUGE_W / 2;
const CY = GAUGE_H - 2;
const R = 92;
const STROKE_W = 16;
const INNER_R = R - STROKE_W / 2;

const GAP_DEG = 2.5;
const GAP_RAD = (GAP_DEG / 180) * Math.PI;

/* 7 bright traffic-light bands — matches SocGauge palette */
const SEGMENTS = [
  { start: 0, end: 14.3, color: "#e53e3e", label: "Critical" },      // vivid red
  { start: 14.3, end: 28.6, color: "#ed8936", label: "Very Low" },   // vivid orange
  { start: 28.6, end: 42.9, color: "#ecc94b", label: "Low" },        // vivid amber/yellow
  { start: 42.9, end: 57.1, color: "#d6e040", label: "Moderate" },   // yellow-lime
  { start: 57.1, end: 71.4, color: "#9ae56e", label: "Fair" },       // bright lime
  { start: 71.4, end: 85.7, color: "#68d98e", label: "Good" },        // spring green
  { start: 85.7, end: 100, color: "#38b277", label: "Full" },        // vivid green
];

/* Battery card colors — same as TopologyNodeCard battery type */
const C = {
  bg: "color-mix(in srgb, var(--color-learn) 18%, var(--color-card))",
  border: "color-mix(in srgb, var(--color-learn) 45%, transparent)",
  icon: "var(--color-learn)",
  text: "var(--color-ink)",
  accent: "var(--color-learn)",
};

function arcPath(startPct: number, endPct: number, gapStart: number, gapEnd: number): string {
  const startAngle = Math.PI - (startPct / 100) * Math.PI + gapStart;
  const endAngle = Math.PI - (endPct / 100) * Math.PI - gapEnd;
  const x1 = CX + INNER_R * Math.cos(startAngle);
  const y1 = CY - INNER_R * Math.sin(startAngle);
  const x2 = CX + INNER_R * Math.cos(endAngle);
  const y2 = CY - INNER_R * Math.sin(endAngle);
  return `M ${x1},${y1} A ${INNER_R},${INNER_R} 0 0,1 ${x2},${y2}`;
}

function formatHours(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return "--";
  const h = Math.floor(hours);
  const m = Math.round((hours - h) * 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export default function BatteryNodeCard({
  node,
  position,
  onToggle,
  disabled,
  liveValue,
  liveSublabel,
  deviceMetrics = [],
  batteryCapacityAh,
  batteryVoltage: explicitBatteryVoltage,
  batteryCurrent: explicitBatteryCurrent,
  onDragStart,
  isDragging,
  isGroupDragging,
  wireDragSourceType,
  onWireDragStart,
  onWireHoverPoint,
  hoveredWireTarget,
  snapTargetConfig,
  onConnectionPointClick,
}: Props) {
  const soc = parseFloat(node.value) || 0;
  const batteryColor = soc >= 70 ? "var(--color-success)" : soc >= 40 ? "var(--color-warning)" : "var(--color-danger)";

  const needleAngle = Math.PI - (soc / 100) * Math.PI;
  const needleLen = INNER_R - 8;
  const needleX = CX + needleLen * Math.cos(needleAngle);
  const needleY = CY - needleLen * Math.sin(needleAngle);

  // Battery stats
  let batteryVoltage: number | null = explicitBatteryVoltage ?? null;
  if (batteryVoltage == null) {
    for (const dm of deviceMetrics) {
      const cat = (dm.category ?? "").toLowerCase();
      if (cat.includes("battery") || cat.includes("monitor") || cat.includes("shunt")) {
        const v = Number(dm.metrics?.batteryVolts ?? dm.metrics?.presentVolts ?? dm.metrics?.batteryVoltage ?? 0);
        if (v > 0) { batteryVoltage = v; break; }
      }
    }
  }

  let batteryCurrent: number | null = explicitBatteryCurrent ?? null;
  if (batteryCurrent == null) {
    for (const dm of deviceMetrics) {
      const cat = (dm.category ?? "").toLowerCase();
      if (cat.includes("battery") || cat.includes("monitor") || cat.includes("shunt")) {
        const c = Number(dm.metrics?.batteryCurrent ?? dm.metrics?.battery_current ?? dm.metrics?.chargeCurrent ?? 0);
        if (c !== 0) { batteryCurrent = c; break; }
      }
    }
  }

  const statCells: Array<{ label: string; value: string; color: string }> = [];
  statCells.push({ label: "SOC", value: `${soc.toFixed(2)}%`, color: batteryColor });
  if (batteryVoltage != null) {
    statCells.push({ label: "Voltage", value: `${batteryVoltage.toFixed(2)}V`, color: "var(--color-ink)" });
  }
  if (batteryCurrent != null) {
    const sign = batteryCurrent > 0 ? "+" : "";
    const isZero = Math.abs(batteryCurrent) < 0.05;
    statCells.push({
      label: "Amps",
      value: isZero ? "0.0A" : `${sign}${batteryCurrent.toFixed(1)}A`,
      color: isZero ? "var(--color-ink-faint)" : batteryCurrent > 0 ? "var(--color-success)" : "var(--color-danger)",
    });

    if (batteryCapacityAh != null && batteryCapacityAh > 0 && !isZero) {
      const hours = batteryCurrent > 0
        ? ((100 - soc) / 100 * batteryCapacityAh) / batteryCurrent
        : (soc / 100 * batteryCapacityAh) / Math.abs(batteryCurrent);
      const timeLabel = batteryCurrent > 0 ? "Full in" : "Empty in";
      statCells.push({
        label: timeLabel,
        value: formatHours(hours),
        color: "var(--color-ink)",
      });
    } else {
      statCells.push({ label: batteryCapacityAh != null && batteryCapacityAh > 0 ? "Time" : "Capacity", value: "--", color: "var(--color-ink-faint)" });
    }
  }

  const width = BATTERY_WIDTH;
  const height = BATTERY_HEIGHT;
  const isLive = !!liveValue;

  // Build connection points
  const connectionPoints: ConnectionPoint[] = [];
  for (const cp of CONNECTION_POINTS) {
    let x = position.x;
    let y = position.y;
    if (cp.side === "top") {
      x += cp.position * width;
    } else if (cp.side === "bottom") {
      x += cp.position * width;
      y += height;
    } else if (cp.side === "left") {
      y += cp.position * height;
    } else if (cp.side === "right") {
      x += width;
      y += cp.position * height;
    }
    connectionPoints.push({ id: cp.id, side: cp.side, x, y, nodeId: node.id });
  }

  const isHoveredWireTarget = hoveredWireTarget === node.id;

  return (
    <div
      className="absolute select-none"
      style={{
        left: position.x,
        top: position.y,
        width,
        height,
        zIndex: isDragging ? 50 : isGroupDragging ? 40 : 10,
        cursor: onDragStart ? "grab" : "default",
        transition: isDragging || isGroupDragging ? "none" : "left 0.2s ease, top 0.2s ease",
      }}
      onMouseDown={(e) => {
        if ((e.target as HTMLElement).tagName === "circle") return;
        onDragStart?.(node.id, e);
      }}
    >
      {/* Card shell — matches TopologyNodeCard style */}
      <div
        className="w-full h-full flex flex-col rounded-xl overflow-hidden"
        style={{
          background: "var(--color-card)",
          border: `1px solid ${C.border}`,
          borderRight: `3px solid ${C.accent}`,
          opacity: node.active ? 1 : 0.55,
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-2.5 py-1.5"
          style={{
            background: C.bg,
            borderBottom: `1px solid ${C.border}`,
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <i className="ri-battery-line text-[11px] flex-shrink-0" style={{ color: C.icon }} />
            <p className="text-[9px] font-bold leading-tight truncate" style={{ color: C.text }}>
              State of Charge
            </p>
          </div>
          {isLive ? (
            <div className="flex items-center gap-1.5 flex-shrink-0">
              {batteryCurrent != null && Math.abs(batteryCurrent) < 0.05 && (
                <span
                  className="px-1.5 py-0.5 rounded-full text-[8px] font-bold whitespace-nowrap"
                  style={{ background: "color-mix(in srgb, var(--color-ink) 8%, transparent)", color: "var(--color-ink-faint)" }}
                >
                  System Idle
                </span>
              )}
              <div
                className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
                style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}
              >
                <i className="ri-bluetooth-line text-[9px]" style={{ color: "var(--color-success)" }} />
              </div>
            </div>
          ) : node.toggleable ? (
            <button
              onClick={(e) => { e.stopPropagation(); if (!disabled) onToggle(node, !node.active); }}
              className="flex items-center gap-1 cursor-pointer"
              disabled={disabled}
              style={{ opacity: disabled ? 0.4 : 1 }}
            >
              <div
                className="w-3 h-3 rounded-full border flex items-center justify-center transition-all"
                style={{
                  borderColor: node.active ? "var(--color-success)" : "color-mix(in srgb, var(--color-ink) 20%, transparent)",
                  background: node.active ? "var(--color-success)" : "transparent",
                }}
              >
                {node.active && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
              <span
                className="text-[8px] font-bold uppercase tracking-wide"
                style={{
                  color: node.active ? "var(--color-success)" : "color-mix(in srgb, var(--color-ink) 30%, transparent)",
                }}
              >
                {node.active ? "ON" : "OFF"}
              </span>
            </button>
          ) : null}
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col items-center justify-center px-2.5 py-1">
          <svg width={GAUGE_W} height={GAUGE_H} viewBox={`0 0 ${GAUGE_W} ${GAUGE_H}`}>
            {/* Background track */}
            <path
              d={`M ${CX - R},${CY} A ${R},${R} 0 0,1 ${CX + R},${CY}`}
              fill="none"
              stroke="color-mix(in srgb, var(--color-ink) 6%, transparent)"
              strokeWidth={STROKE_W}
              strokeLinecap="round"
            />
            {/* Segments */}
            {SEGMENTS.map((seg, i) => {
              const gapStart = i === 0 ? 0 : GAP_RAD / 2;
              const gapEnd = i === SEGMENTS.length - 1 ? 0 : GAP_RAD / 2;
              return (
                <path
                  key={seg.start}
                  d={arcPath(seg.start, seg.end, gapStart, gapEnd)}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={STROKE_W - 2}
                  strokeLinecap="round"
                />
              );
            })}
            {/* Ticks (no labels) */}
            {[0, 20, 40, 60, 80, 100].map((pct) => {
              const a = Math.PI - (pct / 100) * Math.PI;
              const tx1 = CX + (INNER_R + 5) * Math.cos(a);
              const ty1 = CY - (INNER_R + 5) * Math.sin(a);
              const tx2 = CX + (INNER_R + 11) * Math.cos(a);
              const ty2 = CY - (INNER_R + 11) * Math.sin(a);
              return (
                <line key={pct} x1={tx1} y1={ty1} x2={tx2} y2={ty2}
                  stroke="var(--color-ink-muted)" strokeWidth={1.5} />
              );
            })}
            {/* Needle */}
            <line x1={CX} y1={CY} x2={needleX} y2={needleY}
              stroke="var(--color-ink)" strokeWidth={2.5} strokeLinecap="round" />
            {/* Pivot */}
            <circle cx={CX} cy={CY} r={5} fill="var(--color-ink)" />
            <circle cx={CX} cy={CY} r={2.5} fill="var(--color-card)" />
          </svg>

          {/* Stats grid */}
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 mt-1 w-full px-1">
            {statCells.map((cell) => (
              <div key={cell.label} className="text-center">
                <div className="flex items-center justify-center">
                  <p className="text-[9px] font-medium" style={{ color: "var(--color-ink-faint)" }}>{cell.label}</p>
                </div>
                <p className="text-base font-extrabold" style={{ color: cell.color }}>{cell.value}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Connection points SVG overlay */}
      <svg
        className="absolute inset-0 pointer-events-none overflow-visible"
        style={{ width, height, zIndex: 20 }}
        viewBox={`0 0 ${width} ${height}`}
      >
        {connectionPoints.map((cp) => {
          const localX = cp.x - position.x;
          const localY = cp.y - position.y;
          const isHighlighted = isHoveredWireTarget && canConnect(wireDragSourceType ?? "", node.type);
          const isInvalid = isHoveredWireTarget && !canConnect(wireDragSourceType ?? "", node.type);
          const r = isHighlighted || isInvalid ? DOT_HIGHLIGHT_RADIUS : DOT_RADIUS;
          const fill = isInvalid
            ? "var(--color-danger)"
            : isHighlighted
              ? "var(--color-success)"
              : node.active
                ? "var(--color-ink-muted)"
                : "color-mix(in srgb, var(--color-ink) 8%, transparent)";

          const snapIsValid = snapTargetConfig
            ? snapTargetConfig.end === "to"
              ? canConnect(snapTargetConfig.otherNodeType, node.type)
              : canConnect(node.type, snapTargetConfig.otherNodeType)
            : false;
          const isSnapTarget = snapTargetConfig != null && snapIsValid;
          const snapFill = isSnapTarget ? "var(--color-success)" : fill;
          return (
            <g key={cp.id}>
              <circle
                cx={localX}
                cy={localY}
                r={isSnapTarget ? DOT_HIGHLIGHT_RADIUS : r}
                fill={snapFill}
                stroke={isHighlighted || isInvalid || isSnapTarget ? "var(--color-card)" : "transparent"}
                strokeWidth={isHighlighted || isInvalid || isSnapTarget ? 2 : 0}
                style={{ cursor: isSnapTarget ? "pointer" : "crosshair", opacity: isHighlighted || isInvalid || isSnapTarget ? 1 : 0.5 }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  onWireDragStart?.(node.id, cp.id, e);
                }}
                onMouseEnter={() => onWireHoverPoint?.(node.id, cp.id)}
                onMouseLeave={() => onWireHoverPoint?.(null, null)}
              />
              <circle
                cx={localX}
                cy={localY}
                r={SNAP_DISTANCE}
                fill="transparent"
                style={{ pointerEvents: "auto", cursor: isSnapTarget ? "pointer" : "crosshair" }}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  onWireDragStart?.(node.id, cp.id, e);
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (isSnapTarget) {
                    onConnectionPointClick?.(node.id, cp.id);
                  }
                }}
                onMouseEnter={() => onWireHoverPoint?.(node.id, cp.id)}
                onMouseLeave={() => onWireHoverPoint?.(null, null)}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}