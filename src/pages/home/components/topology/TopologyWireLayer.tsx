import type { Point, WireRoute, WireCrossing } from "./types";
import { WIRE_STROKE } from "./constants";

function buildSVGPath(points: Point[]): string {
  if (points.length === 0) return "";
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`)
    .join(" ");
}

interface Props {
  routes: WireRoute[];
  crossings: WireCrossing[];
  canvasWidth: number;
  canvasHeight: number;
  selectedWireIndex?: number | null;
  onWireSelect?: (wireIndex: number) => void;
  batteryCurrent?: number | null;
}

const JUMP_SIZE = 8;

function JumpArc({ crossing }: { crossing: WireCrossing }) {
  const { x, y, priority } = crossing;
  const sweepFlag = priority === 0 ? 1 : 0;
  const d = `M ${x - JUMP_SIZE} ${y} Q ${x} ${y - JUMP_SIZE * 1.5 * (sweepFlag === 1 ? 1 : -1)}, ${x + JUMP_SIZE} ${y}`;

  return (
    <path
      d={d}
      fill="none"
      stroke="var(--color-ink)"
      strokeWidth={2}
      strokeLinecap="round"
      opacity={0.4}
    />
  );
}

export default function TopologyWireLayer({
  routes,
  crossings,
  canvasWidth,
  canvasHeight,
  selectedWireIndex,
  onWireSelect,
  batteryCurrent,
}: Props) {
  if (canvasWidth <= 0 || canvasHeight <= 0) return null;
  const hasBatteryFlow = batteryCurrent != null && Math.abs(batteryCurrent) >= 0.05;

  const isAlwaysVisible = (edge: WireRoute['edge']): boolean => {
    if (edge.to === 'ac-loads' || edge.from === 'ac-loads') return true;
    if (edge.from === 'battery' || edge.to === 'battery') return true;
    return false;
  };

  return (
    <svg
      className="absolute inset-0"
      style={{ zIndex: 5 }}
      width={canvasWidth}
      height={canvasHeight}
    >
      {/* Wire glows */}
      {routes.map((route, idx) => {
        const path = buildSVGPath(route.points);
        const isSelected = selectedWireIndex === idx;
        const alwaysVisible = isAlwaysVisible(route.edge);
        const isReallyActive = route.edge.active || route.edge.producing;
        if (!isReallyActive && !alwaysVisible) {
          return null;
        }
        return (
          <path
            key={`glow-${idx}`}
            d={path}
            fill="none"
            stroke={route.edge.color}
            strokeWidth={isSelected ? WIRE_STROKE + 8 : WIRE_STROKE + 4}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={isReallyActive ? (isSelected ? 0.25 : 0.15) : 0.06}
            filter="blur(3px)"
          />
        );
      })}

      {/* Base wires */}
      {routes.map((route, idx) => {
        const path = buildSVGPath(route.points);
        const alwaysVisible = isAlwaysVisible(route.edge);
        const isReallyActive = route.edge.active || route.edge.producing;
        const isActive = isReallyActive || alwaysVisible;
        const isSelected = selectedWireIndex === idx;
        const stroke = isActive ? route.edge.color : "color-mix(in srgb, var(--color-ink) 10%, transparent)";
        return (
          <path
            key={`wire-${idx}`}
            d={path}
            fill="none"
            stroke={stroke}
            strokeWidth={isSelected ? WIRE_STROKE + 2 : WIRE_STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity={isReallyActive ? (isSelected ? 0.85 : 0.5) : (alwaysVisible ? 0.3 : 0.25)}
            strokeDasharray={isReallyActive ? "none" : "6,4"}
          />
        );
      })}

      {/* Active flow lines with dash animation */}
      {routes.map((route, idx) => {
        if (!route.edge.active || !route.edge.producing) {
          return null;
        }
        if (!hasBatteryFlow) {
          return null;
        }
        const path = buildSVGPath(route.points);
        const isFast = (route.edge.flowW ?? 0) > 200;
        const isSelected = selectedWireIndex === idx;
        return (
          <path
            key={`flow-${idx}`}
            d={path}
            fill="none"
            stroke={route.edge.color}
            strokeWidth={isSelected ? WIRE_STROKE + 1 : WIRE_STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={isFast ? "flow-wire-fast" : "flow-wire"}
            pathLength="24"
            opacity={isSelected ? 1 : 0.9}
          />
        );
      })}

      {/* Invisible click targets on wire bodies */}
      {routes.map((route, idx) => {
        const path = buildSVGPath(route.points);
        return (
          <path
            key={`hit-${idx}`}
            d={path}
            fill="none"
            stroke="transparent"
            strokeWidth={20}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ cursor: "pointer", pointerEvents: "auto" }}
            onClick={(e) => {
              e.stopPropagation();
              onWireSelect?.(idx);
            }}
          />
        );
      })}

      {/* Jump lines at crossings */}
      {crossings.map((crossing, idx) => (
        <JumpArc key={`jump-${idx}`} crossing={crossing} />
      ))}
    </svg>
  );
}