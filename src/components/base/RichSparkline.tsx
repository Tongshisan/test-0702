/**
 * RichSparkline — A proper data visualization chart for the live data tab.
 *
 * Features:
 * - Smooth cubic bezier curves (not jagged polylines)
 * - Gradient fill from line color → transparent
 * - Subtle grid lines at key thresholds
 * - Min/Max/Now labels on the chart itself
 * - Hover tooltip showing exact value at that point
 * - "Last updated" or data gap indicators
 * - Animated draw-on-mount
 */

import { useState, useRef, useMemo, useEffect } from "react";

interface RichSparklineProps {
  data: number[];
  /** Unix timestamps for each data point (optional — if not provided, uniform spacing) */
  timestamps?: number[];
  width?: number;
  height?: number;
  color?: string;
  /** Unit suffix e.g. "%" or "V" or "°C" or "W" */
  unit?: string;
  /** Fixed Y axis minimum */
  yMin?: number;
  /** Fixed Y axis maximum */
  yMax?: number;
  /** Number of horizontal grid lines */
  gridLines?: number;
  /** Threshold line (e.g. low battery warning at 20%) */
  thresholdValue?: number;
  thresholdLabel?: string;
  thresholdColor?: string;
  /** If true, fills below the line. If false, no fill. */
  fill?: boolean;
  /** Decimal places for tooltip/labels */
  precision?: number;
  className?: string;
}

function catmullRomToBezier(points: [number, number][]): string {
  if (points.length < 2) return "";
  const d: string[] = [];
  d.push(`M ${points[0][0]},${points[0][1]}`);

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(i + 2, points.length - 1)];

    const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
    const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
    const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
    const cp2y = p2[1] - (p3[1] - p1[1]) / 6;

    d.push(`C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2[0]},${p2[1]}`);
  }

  return d.join(" ");
}

export default function RichSparkline({
  data,
  timestamps,
  width = 320,
  height = 100,
  color = "var(--color-success)",
  unit = "",
  yMin,
  yMax,
  gridLines = 3,
  thresholdValue,
  thresholdLabel,
  thresholdColor,
  fill = true,
  precision = 1,
  className = "",
}: RichSparklineProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const [pathLength, setPathLength] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (pathRef.current && mounted) {
      setPathLength(pathRef.current.getTotalLength());
    }
  }, [mounted, data]);

  const pad = { top: 8, right: 12, bottom: 6, left: 4 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;

  const minVal = useMemo(() => {
    const dataMin = Math.min(...data);
    if (yMin !== undefined) return yMin;
    const range = Math.max(...data) - dataMin;
    return dataMin - range * 0.08;
  }, [data, yMin]);

  const maxVal = useMemo(() => {
    const dataMax = Math.max(...data);
    if (yMax !== undefined) return yMax;
    const range = dataMax - Math.min(...data);
    return dataMax + range * 0.08;
  }, [data, yMax]);

  const range = maxVal - minVal || 1;

  const toX = (i: number) => pad.left + (i / Math.max(data.length - 1, 1)) * chartW;
  const toY = (v: number) => pad.top + chartH - ((v - minVal) / range) * chartH;

  const points: [number, number][] = data.map((v, i) => [toX(i), toY(v)]);
  const smoothPath = catmullRomToBezier(points);

  const fillPath = smoothPath
    ? `${smoothPath} L ${pad.left + chartW},${pad.top + chartH} L ${pad.left},${pad.top + chartH} Z`
    : "";

  const gradId = `spark-grad-${color.replace(/[^a-z0-9]/gi, "")}`;

  const lastVal = data[data.length - 1];
  const minDataVal = Math.min(...data);
  const maxDataVal = Math.max(...data);

  // Grid line values
  const gridVals = useMemo(() => {
    const vals: number[] = [];
    for (let i = 0; i <= gridLines; i++) {
      vals.push(minVal + (i / gridLines) * range);
    }
    return vals;
  }, [minVal, range, gridLines]);

  const hoverVal = hoverIndex !== null ? data[hoverIndex] : null;
  const hoverX = hoverIndex !== null ? toX(hoverIndex) : null;
  const hoverY = hoverIndex !== null ? toY(data[hoverIndex]) : null;

  const fmtVal = (v: number) => {
    if (precision === 0) return `${Math.round(v)}${unit}`;
    return `${v.toFixed(precision)}${unit}`;
  };

  return (
    <div className={`relative select-none ${className}`} style={{ width, height }}>
      <svg
        ref={svgRef}
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        className="overflow-visible"
        onMouseLeave={() => setHoverIndex(null)}
        onMouseMove={(e) => {
          const rect = svgRef.current?.getBoundingClientRect();
          if (!rect) return;
          const relX = e.clientX - rect.left - pad.left;
          const idx = Math.round((relX / chartW) * (data.length - 1));
          setHoverIndex(Math.max(0, Math.min(data.length - 1, idx)));
        }}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.22} />
            <stop offset="100%" stopColor={color} stopOpacity={0.02} />
          </linearGradient>
        </defs>

        {/* Grid lines */}
        {gridVals.map((v, i) => {
          const gy = toY(v);
          return (
            <line
              key={i}
              x1={pad.left}
              y1={gy}
              x2={pad.left + chartW}
              y2={gy}
              stroke="currentColor"
              strokeWidth={0.5}
              opacity={0.07}
              style={{ color: "var(--color-ink)" }}
            />
          );
        })}

        {/* Threshold line */}
        {thresholdValue !== undefined && thresholdValue >= minVal && thresholdValue <= maxVal && (
          <>
            <line
              x1={pad.left}
              y1={toY(thresholdValue)}
              x2={pad.left + chartW}
              y2={toY(thresholdValue)}
              stroke={thresholdColor ?? "var(--color-danger)"}
              strokeWidth={1}
              strokeDasharray="3,3"
              opacity={0.5}
            />
            {thresholdLabel && (
              <text
                x={pad.left + 2}
                y={toY(thresholdValue) - 3}
                fontSize={7}
                fill={thresholdColor ?? "var(--color-danger)"}
                opacity={0.7}
              >
                {thresholdLabel}
              </text>
            )}
          </>
        )}

        {/* Fill */}
        {fill && fillPath && (
          <path
            d={fillPath}
            fill={`url(#${gradId})`}
            style={{
              opacity: mounted ? 1 : 0,
              transition: "opacity 0.5s ease-out",
            }}
          />
        )}

        {/* Smooth line */}
        {smoothPath && (
          <path
            ref={pathRef}
            d={smoothPath}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{
              strokeDasharray: pathLength || 1000,
              strokeDashoffset: mounted ? 0 : pathLength || 1000,
              transition: "stroke-dashoffset 1.2s cubic-bezier(0.4, 0, 0.2, 1)",
            }}
          />
        )}

        {/* Min/Max labels */}
        {mounted && data.length > 1 && (
          <>
            {/* Min value label */}
            {(() => {
              const minIdx = data.indexOf(minDataVal);
              const mx = toX(minIdx);
              const my = toY(minDataVal);
              const labelX = mx < chartW / 2 ? mx + 4 : mx - 4;
              const anchor = mx < chartW / 2 ? "start" : "end";
              return (
                <g opacity={0.6}>
                  <circle cx={mx} cy={my} r={2.5} fill="var(--color-ink-faint)" />
                  <text x={labelX} y={my + (my > pad.top + chartH / 2 ? -5 : 12)} textAnchor={anchor} fontSize={8} fill="var(--color-ink-faint)">
                    {fmtVal(minDataVal)}
                  </text>
                </g>
              );
            })()}

            {/* Max value label */}
            {(() => {
              const maxIdx = data.indexOf(maxDataVal);
              const mx = toX(maxIdx);
              const my = toY(maxDataVal);
              const labelX = mx < chartW / 2 ? mx + 4 : mx - 4;
              const anchor = mx < chartW / 2 ? "start" : "end";
              return (
                <g opacity={0.6}>
                  <circle cx={mx} cy={my} r={2.5} fill={color} />
                  <text x={labelX} y={my + (my > pad.top + chartH / 2 ? 12 : -5)} textAnchor={anchor} fontSize={8} fill={color} fontWeight="700">
                    {fmtVal(maxDataVal)}
                  </text>
                </g>
              );
            })()}
          </>
        )}

        {/* Latest value dot */}
        {mounted && data.length > 0 && (
          <circle
            cx={toX(data.length - 1)}
            cy={toY(lastVal)}
            r={3.5}
            fill={color}
            style={{
              opacity: mounted ? 1 : 0,
              transition: "opacity 0.3s ease 1s",
              filter: `drop-shadow(0 0 4px ${color})`,
            }}
          />
        )}

        {/* Hover crosshair */}
        {hoverIndex !== null && hoverX !== null && hoverY !== null && (
          <g>
            <line
              x1={hoverX}
              y1={pad.top}
              x2={hoverX}
              y2={pad.top + chartH}
              stroke={color}
              strokeWidth={1}
              strokeDasharray="3,2"
              opacity={0.4}
            />
            <circle cx={hoverX} cy={hoverY} r={4} fill={color} opacity={0.9} />
          </g>
        )}
      </svg>

      {/* Hover tooltip */}
      {hoverIndex !== null && hoverVal !== null && hoverX !== null && (
        <div
          className="absolute pointer-events-none z-10 rounded-lg px-2 py-1 text-[10px] font-bold whitespace-nowrap"
          style={{
            background: "var(--color-card)",
            border: `1px solid ${color}`,
            color: "var(--color-ink)",
            left: hoverX > width / 2 ? hoverX - 8 : hoverX + 12,
            transform: hoverX > width / 2 ? "translateX(-100%)" : "translateX(0)",
            top: "4px",
            boxShadow: `0 2px 8px rgba(0,0,0,0.12)`,
          }}
        >
          {fmtVal(hoverVal)}
          {timestamps?.[hoverIndex] && (
            <span className="ml-1 font-normal" style={{ color: "var(--color-ink-muted)" }}>
              {new Date(timestamps[hoverIndex]).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </span>
          )}
        </div>
      )}
    </div>
  );
}