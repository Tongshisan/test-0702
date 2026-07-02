import React, { useMemo } from "react";
import type { TopologyNode } from "@/lib/topologyModel";
import type { Point, ConnectionPoint } from "./types";
import { CONNECTION_POINTS, SNAP_DISTANCE, PILL_WIDTH, PILL_HEIGHT, DOT_RADIUS, DOT_HIGHLIGHT_RADIUS, canConnect } from "./constants";

/* ── Color helpers ────────────────────────────────────────────── */

function nodeColors(type: string, active: boolean) {
  if (!active) {
    return {
      bg: "color-mix(in srgb, var(--color-ink) 4%, transparent)",
      border: "color-mix(in srgb, var(--color-ink) 12%, transparent)",
      icon: "color-mix(in srgb, var(--color-ink) 20%, transparent)",
      text: "color-mix(in srgb, var(--color-ink) 25%, transparent)",
      accent: "color-mix(in srgb, var(--color-ink) 18%, transparent)",
    };
  }
  if (type.startsWith("source_solar")) return {
    bg: "color-mix(in srgb, var(--color-warning) 14%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-warning) 40%, transparent)",
    icon: "var(--color-warning)",
    text: "var(--color-ink)",
    accent: "var(--color-warning)",
  };
  if (type === "source_alternator") return {
    bg: "color-mix(in srgb, var(--color-warning) 14%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-warning) 40%, transparent)",
    icon: "var(--color-warning)",
    text: "var(--color-ink)",
    accent: "var(--color-warning)",
  };
  if (type === "source_generator") return {
    bg: "color-mix(in srgb, var(--color-danger) 12%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-danger) 35%, transparent)",
    icon: "var(--color-danger)",
    text: "var(--color-ink)",
    accent: "var(--color-danger)",
  };
  if (type === "source_shore") return {
    bg: "color-mix(in srgb, var(--color-learn) 14%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-learn) 40%, transparent)",
    icon: "var(--color-learn)",
    text: "var(--color-ink)",
    accent: "var(--color-learn)",
  };
  if (type === "converter_mppt" || type === "converter_dual" || type === "converter_dcdc" || type === "converter_all_in_one" || type === "power_hub") return {
    bg: "color-mix(in srgb, var(--color-success) 14%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-success) 40%, transparent)",
    icon: "var(--color-success)",
    text: "var(--color-ink)",
    accent: "var(--color-success)",
  };
  if (type === "busbar") return {
    bg: "color-mix(in srgb, var(--color-ink) 6%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-ink) 20%, transparent)",
    icon: "var(--color-ink-muted)",
    text: "var(--color-ink)",
    accent: "var(--color-ink-muted)",
  };
  if (type === "combiner_box") return {
    bg: "color-mix(in srgb, var(--color-warning) 10%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-warning) 30%, transparent)",
    icon: "var(--color-warning)",
    text: "var(--color-ink)",
    accent: "var(--color-warning)",
  };
  if (type === "battery") return {
    bg: "color-mix(in srgb, var(--color-learn) 18%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-learn) 45%, transparent)",
    icon: "var(--color-learn)",
    text: "var(--color-ink)",
    accent: "var(--color-learn)",
  };
  if (type === "inverter" || type === "inverter_charger") return {
    bg: "color-mix(in srgb, var(--color-accent) 14%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-accent) 40%, transparent)",
    icon: "var(--color-accent)",
    text: "var(--color-ink)",
    accent: "var(--color-accent)",
  };
  if (type === "ac_loads") return {
    bg: "color-mix(in srgb, var(--color-secondary) 14%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-secondary) 40%, transparent)",
    icon: "var(--color-secondary)",
    text: "var(--color-ink)",
    accent: "var(--color-secondary)",
  };
  if (type === "dc_loads") return {
    bg: "color-mix(in srgb, var(--color-cool) 14%, var(--color-card))",
    border: "color-mix(in srgb, var(--color-cool) 40%, transparent)",
    icon: "var(--color-cool)",
    text: "var(--color-ink)",
    accent: "var(--color-cool)",
  };
  return {
    bg: "var(--color-card)",
    border: "var(--color-border-light)",
    icon: "var(--color-ink-muted)",
    text: "var(--color-ink)",
    accent: "var(--color-ink-muted)",
  };
}

/* ── Radio toggle ────────────────────────────────────────────── */

function RadioToggle({
  active,
  onToggle,
  disabled,
}: {
  active: boolean;
  onToggle: () => void;
  disabled: boolean;
}) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onToggle();
      }}
      className="flex items-center gap-1 cursor-pointer"
      disabled={disabled}
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <div
        className="w-3 h-3 rounded-full border flex items-center justify-center transition-all"
        style={{
          borderColor: active ? "var(--color-success)" : "color-mix(in srgb, var(--color-ink) 20%, transparent)",
          background: active ? "var(--color-success)" : "transparent",
        }}
      >
        {active && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
      </div>
      <span
        className="text-[8px] font-bold uppercase tracking-wide"
        style={{
          color: active ? "var(--color-success)" : "color-mix(in srgb, var(--color-ink) 30%, transparent)",
        }}
      >
        {active ? "ON" : "OFF"}
      </span>
    </button>
  );
}

/* ── Connection Point Component ─────────────────────────────── */

function ConnectionPointDot({
  cx,
  cy,
  isActive,
  isHighlighted,
  isInvalid,
  onMouseDown,
  onMouseEnter,
  onMouseLeave,
}: {
  cx: number;
  cy: number;
  isActive: boolean;
  isHighlighted: boolean;
  isInvalid: boolean;
  onMouseDown?: (e: React.MouseEvent) => void;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}) {
  const r = isHighlighted || isInvalid ? DOT_HIGHLIGHT_RADIUS : DOT_RADIUS;
  const fill = isInvalid
    ? "var(--color-danger)"
    : isHighlighted
      ? "var(--color-success)"
      : isActive
        ? "var(--color-ink-muted)"
        : "color-mix(in srgb, var(--color-ink) 8%, transparent)";

  return (
    <circle
      cx={cx}
      cy={cy}
      r={r}
      fill={fill}
      stroke={isHighlighted || isInvalid ? "var(--color-card)" : "transparent"}
      strokeWidth={isHighlighted || isInvalid ? 2 : 0}
      style={{ cursor: onMouseDown ? "crosshair" : "default", opacity: isHighlighted || isInvalid ? 1 : 0.5 }}
      onMouseDown={onMouseDown}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    />
  );
}

/* ── Topology Node Card ─────────────────────────────────────── */

export interface TopologyNodeCardProps {
  node: TopologyNode;
  position: Point;
  width?: number;
  height?: number;
  onToggle: (node: TopologyNode, active: boolean) => void;
  disabled: boolean;
  liveValue?: string | null;
  liveSublabel?: string | null;
  onDragStart?: (nodeId: string, e: React.MouseEvent) => void;
  isDragging?: boolean;
  isGroupDragging?: boolean;
  /** When user is dragging a wire, what node type is the source */
  wireDragSourceType?: string | null;
  /** Called when a wire drag starts from a connection point */
  onWireDragStart?: (nodeId: string, pointId: string, e: React.MouseEvent) => void;
  /** Called when mouse enters/leaves a connection point during wire drag */
  onWireHoverPoint?: (nodeId: string | null, pointId: string | null) => void;
  /** ID of the node currently being hovered during wire drag */
  hoveredWireTarget?: string | null;
  /** Whether this card is the battery (group leader) */
  isBattery?: boolean;
  /** Snap target mode config: which endpoint was selected and the other end's node type */
  snapTargetConfig?: { otherNodeType: string; end: "from" | "to" } | null;
  /** Called when a connection point is clicked during snap mode */
  onConnectionPointClick?: (nodeId: string, pointId: string) => void;
}

export default function TopologyNodeCard({
  node,
  position,
  width = PILL_WIDTH,
  height = PILL_HEIGHT,
  onToggle,
  disabled,
  liveValue,
  liveSublabel,
  onDragStart,
  isDragging,
  isGroupDragging,
  wireDragSourceType,
  onWireDragStart,
  onWireHoverPoint,
  hoveredWireTarget,
  isBattery,
  snapTargetConfig,
  onConnectionPointClick,
}: TopologyNodeCardProps) {
  const c = nodeColors(node.type, node.active || node.type === "ac_loads");
  const displayValue = liveValue ?? node.value;
  const displaySub = liveSublabel ?? node.sublabel;
  const isLive = !!liveValue;

  // Build 8 connection points
  const connectionPoints = useMemo<ConnectionPoint[]>(() => {
    const pts: ConnectionPoint[] = [];
    for (const cp of CONNECTION_POINTS) {
      let x = position.x;
      let y = position.y;
      if (cp.side === "top") {
        x += cp.position * width;
        y += 0;
      } else if (cp.side === "bottom") {
        x += cp.position * width;
        y += height;
      } else if (cp.side === "left") {
        x += 0;
        y += cp.position * height;
      } else if (cp.side === "right") {
        x += width;
        y += cp.position * height;
      }
      pts.push({
        id: cp.id,
        side: cp.side,
        x,
        y,
        nodeId: node.id,
      });
    }
    return pts;
  }, [position, width, height, node.id]);

  const isHoveredWireTarget = hoveredWireTarget === node.id;
  const isInvalidTarget = wireDragSourceType != null && !canConnect(wireDragSourceType, node.type);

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
      {/* Card body */}
      <div
        className="w-full h-full flex flex-col rounded-xl overflow-hidden"
        style={{
          background: "var(--color-card)",
          border: `1px solid ${c.border}`,
          borderRight: `3px solid ${c.accent}`,
          opacity: node.active || node.type === "ac_loads" ? 1 : 0.55,
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-2.5 py-1.5"
          style={{
            background: c.bg,
            borderBottom: `1px solid ${c.border}`,
          }}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <i className={`${node.icon} text-[11px] flex-shrink-0`} style={{ color: c.icon }} />
            <p className="text-[9px] font-bold leading-tight truncate" style={{ color: c.text }}>
              {node.label}
            </p>
          </div>
          {isLive ? (
            <div
              className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0"
              style={{ background: "color-mix(in srgb, var(--color-success) 12%, transparent)" }}
            >
              <i className="ri-bluetooth-line text-[9px]" style={{ color: "var(--color-success)" }} />
            </div>
          ) : node.toggleable ? (
            <RadioToggle active={node.active} onToggle={() => onToggle(node, !node.active)} disabled={disabled} />
          ) : null}
        </div>

        {/* Body */}
        <div className="flex-1 flex flex-col justify-center px-2.5 py-1 gap-0.5">
          <div className="flex items-baseline gap-1.5">
            <p className="text-sm font-extrabold leading-tight" style={{ color: isLive ? c.icon : c.accent }}>
              {displayValue}
            </p>
            {isLive && (
              <span className="w-1.5 h-1.5 rounded-full animate-pulse flex-shrink-0" style={{ background: "var(--color-success)" }} />
            )}
          </div>
          {displaySub && (
            <p className="text-[8px] leading-tight truncate" style={{ color: isLive ? "var(--color-success)" : c.accent, opacity: 0.8 }}>
              {displaySub}
            </p>
          )}
        </div>
      </div>

      {/* Connection points SVG overlay */}
      <svg
        className="absolute inset-0 pointer-events-none overflow-visible"
        style={{ width, height, zIndex: 20 }}
        viewBox={`0 0 ${width} ${height}`}
      >
        {connectionPoints.map((cp) => {
          // Convert global coords to local coords for SVG
          const localX = cp.x - position.x;
          const localY = cp.y - position.y;
          const isHighlighted = isHoveredWireTarget && canConnect(wireDragSourceType ?? "", node.type);
          const isInvalid = isHoveredWireTarget && !canConnect(wireDragSourceType ?? "", node.type);

          // During snap mode, highlight if this node is a valid connection target
          const snapIsValid = snapTargetConfig
            ? snapTargetConfig.end === "to"
              ? canConnect(snapTargetConfig.otherNodeType, node.type)
              : canConnect(node.type, snapTargetConfig.otherNodeType)
            : false;
          const snapIsInvalid = snapTargetConfig != null && !snapIsValid;
          const isSnapTarget = snapTargetConfig != null && snapIsValid;
          return (
            <g key={cp.id}>
              <ConnectionPointDot
                cx={localX}
                cy={localY}
                isActive={node.active}
                isHighlighted={isHighlighted || isSnapTarget}
                isInvalid={isInvalid || snapIsInvalid}
                onMouseDown={(e) => {
                  e.stopPropagation();
                  onWireDragStart?.(node.id, cp.id, e);
                }}
                onMouseEnter={() => onWireHoverPoint?.(node.id, cp.id)}
                onMouseLeave={() => onWireHoverPoint?.(null, null)}
              />
              {/* Invisible larger hit area for easier targeting */}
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

export { nodeColors };