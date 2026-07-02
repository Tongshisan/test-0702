/**
 * CompassDial — full 360° dial with 15° snap increments.
 * Click anywhere on the ring to lock to nearest 15° increment.
 * Shows optimal direction hint when provided.
 */

import { useRef, useCallback } from "react";
import { P } from "../constants";

const SNAP = 15; // degrees per increment
const CARDINAL_LABELS: Record<number, string> = {
  0: "N", 45: "NE", 90: "E", 135: "SE",
  180: "S", 225: "SW", 270: "W", 315: "NW",
};

function snapTo15(deg: number): number {
  return Math.round(deg / SNAP) * SNAP % 360;
}

function degToLabel(deg: number): string {
  return CARDINAL_LABELS[deg] ?? `${deg}°`;
}

interface Props {
  value: number | null;
  onChange: (deg: number | null) => void;
  optimalDeg?: number | null;
  optimalNote?: string;
}

export default function CompassDial({ value, onChange, optimalDeg, optimalNote }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);

  const handleClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      const svg = svgRef.current;
      if (!svg) return;
      const rect = svg.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      // atan2 gives angle from east; we want from north clockwise
      const rawDeg = (Math.atan2(dx, -dy) * 180) / Math.PI;
      const normalized = ((rawDeg % 360) + 360) % 360;
      const snapped = snapTo15(normalized);
      // Toggle off if same value
      if (value === snapped) {
        onChange(null);
      } else {
        onChange(snapped);
      }
    },
    [value, onChange],
  );

  const SIZE = 180;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const R_OUTER = 78;
  const R_INNER = 58;
  const R_TICK_OUTER = 74;
  const R_TICK_INNER_MAJOR = 64;
  const R_TICK_INNER_MINOR = 68;
  const R_LABEL = 48;

  // Build tick marks at every 15°
  const ticks = Array.from({ length: 24 }, (_, i) => i * 15);

  // Selected needle
  const needleAngleRad = value != null ? ((value - 90) * Math.PI) / 180 : null;
  const needleX = needleAngleRad != null ? CX + R_INNER * Math.cos(needleAngleRad) : null;
  const needleY = needleAngleRad != null ? CY + R_INNER * Math.sin(needleAngleRad) : null;

  // Optimal indicator
  const optAngleRad = optimalDeg != null ? ((optimalDeg - 90) * Math.PI) / 180 : null;
  const optX = optAngleRad != null ? CX + (R_OUTER - 4) * Math.cos(optAngleRad) : null;
  const optY = optAngleRad != null ? CY + (R_OUTER - 4) * Math.sin(optAngleRad) : null;

  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider mb-2" style={{ color: P.inkFaint }}>
        Which way do your panels face?
      </p>

      <div className="flex items-center gap-4">
        <svg
          ref={svgRef}
          width={SIZE}
          height={SIZE}
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          onClick={handleClick}
          className="cursor-pointer flex-shrink-0"
          style={{ userSelect: "none" }}
        >
          {/* Outer ring */}
          <circle cx={CX} cy={CY} r={R_OUTER} fill="none" stroke={P.border} strokeWidth="1.5" />
          {/* Inner ring */}
          <circle cx={CX} cy={CY} r={R_INNER} fill={P.surface} stroke={P.border} strokeWidth="1" />

          {/* Tick marks */}
          {ticks.map((deg) => {
            const rad = ((deg - 90) * Math.PI) / 180;
            const isMajor = deg % 45 === 0;
            const innerR = isMajor ? R_TICK_INNER_MAJOR : R_TICK_INNER_MINOR;
            const x1 = CX + R_TICK_OUTER * Math.cos(rad);
            const y1 = CY + R_TICK_OUTER * Math.sin(rad);
            const x2 = CX + innerR * Math.cos(rad);
            const y2 = CY + innerR * Math.sin(rad);
            return (
              <line
                key={deg}
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={isMajor ? P.inkMuted : P.border}
                strokeWidth={isMajor ? 1.5 : 1}
              />
            );
          })}

          {/* Cardinal labels */}
          {Object.entries(CARDINAL_LABELS).map(([degStr, label]) => {
            const deg = parseInt(degStr, 10);
            const rad = ((deg - 90) * Math.PI) / 180;
            const x = CX + R_LABEL * Math.cos(rad);
            const y = CY + R_LABEL * Math.sin(rad);
            const isNS = deg === 0 || deg === 180;
            return (
              <text
                key={deg}
                x={x} y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={isNS ? "9" : "7.5"}
                fontWeight={isNS ? "800" : "600"}
                fill={isNS ? P.ink : P.inkMuted}
              >
                {label}
              </text>
            );
          })}

          {/* Optimal direction indicator (subtle green arc dot) */}
          {optX != null && optY != null && (
            <circle cx={optX} cy={optY} r={4} fill="#22c55e" opacity={0.7} />
          )}

          {/* Selected direction needle */}
          {needleX != null && needleY != null && value != null && (
            <>
              <line
                x1={CX} y1={CY}
                x2={needleX} y2={needleY}
                stroke={P.a}
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx={needleX} cy={needleY} r={5} fill={P.a} />
            </>
          )}

          {/* Center dot */}
          <circle cx={CX} cy={CY} r={4} fill={value != null ? P.a : P.border} />
        </svg>

        <div className="flex-1 space-y-2">
          {value != null ? (
            <div>
              <p className="text-sm font-extrabold" style={{ color: P.ink }}>
                {degToLabel(value)}
              </p>
              <p className="text-[10px]" style={{ color: P.inkMuted }}>{value}° from north</p>
            </div>
          ) : (
            <p className="text-xs" style={{ color: P.inkMuted }}>
              Click the dial to set direction
            </p>
          )}

          {optimalNote && (
            <div className="rounded-lg px-2.5 py-2" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.15)" }}>
              <p className="text-[10px] font-bold" style={{ color: "#15803d" }}>
                <i className="ri-compass-3-line mr-1" />
                Optimal: {optimalNote}
              </p>
            </div>
          )}

          {value != null && (
            <button
              onClick={() => onChange(null)}
              className="text-[10px] cursor-pointer"
              style={{ color: P.inkFaint }}
            >
              Clear
            </button>
          )}
        </div>
      </div>
    </div>
  );
}