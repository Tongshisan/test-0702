/**
 * Sparkline — Mini trend chart for dashboard stats
 *
 * Features:
 *   - SVG line chart with optional area fill
 *   - Animated draw-on-load effect
 *   - Color-coded based on trend direction
 *   - Compact sizes for inline use
 */

import { useState, useEffect } from "react";

interface Props {
  data: number[];
  width?: number;
  height?: number;
  color?: string;
  fill?: boolean;
  animate?: boolean;
  className?: string;
  yMin?: number;
  yMax?: number;
}

export default function Sparkline({
  data,
  width = 120,
  height = 32,
  color = "var(--color-success)",
  fill = true,
  animate = true,
  className = "",
  yMin,
  yMax,
}: Props) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 100);
    return () => clearTimeout(t);
  }, []);

  if (data.length < 2) return null;

  const min = yMin ?? (Math.min(...data) - Math.max(1, (Math.max(...data) - Math.min(...data)) * 0.1));
  const max = yMax ?? (Math.max(...data) + Math.max(1, (Math.max(...data) - Math.min(...data)) * 0.1));
  const range = max - min || 1;

  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((v - min) / range) * height;
    return `${x},${y}`;
  }).join(" ");

  const fillPts = `${pts} ${width},${height} 0,${height}`;

  // Calculate trend
  const first = data[0];
  const last = data[data.length - 1];
  const trendColor = last > first ? "var(--color-success)" : last < first ? "var(--color-warning)" : "var(--color-ink-faint)";
  const displayColor = color || trendColor;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible ${className}`}
    >
      {fill && (
        <polygon
          points={fillPts}
          fill={`${displayColor}12`}
          stroke="none"
          style={{
            opacity: mounted ? 1 : 0,
            transition: "opacity 0.8s ease-out 0.3s",
          }}
        />
      )}
      <polyline
        points={pts}
        fill="none"
        stroke={displayColor}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{
          strokeDasharray: mounted ? "none" : `${width * 2}`,
          strokeDashoffset: mounted ? 0 : `${width * 2}`,
          transition: animate ? "stroke-dashoffset 1.2s ease-out 0.2s" : "none",
        }}
      />
      {/* End dot */}
      <circle
        cx={parseFloat(pts.split(" ").pop()!.split(",")[0])}
        cy={parseFloat(pts.split(" ").pop()!.split(",")[1])}
        r="3"
        fill={displayColor}
        style={{
          opacity: mounted ? 1 : 0,
          transition: "opacity 0.5s ease-out 1s",
        }}
      />
    </svg>
  );
}