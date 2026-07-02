/**
 * VerticalBarChart — Canvas-based vertical bar chart for SOC history.
 * Each bar is colored by its value range (green → amber → red for SOC).
 * Supports hover tooltips, time range bucketing, and animated draw.
 */

import { useState, useRef, useMemo, useEffect } from "react";

interface BarDataPoint {
  value: number;
  label: string;
  timestamp: number;
}

interface VerticalBarChartProps {
  data: BarDataPoint[];
  width?: number;
  height?: number;
  yMin?: number;
  yMax?: number;
  unit?: string;
  precision?: number;
  className?: string;
  /** Color function — returns CSS color for a given value */
  colorForValue?: (value: number) => string;
  /** Threshold line */
  thresholdValue?: number;
  thresholdLabel?: string;
  thresholdColor?: string;
}

export default function VerticalBarChart({
  data,
  width = 520,
  height = 180,
  yMin = 0,
  yMax = 100,
  unit = "%",
  precision = 0,
  className = "",
  colorForValue,
  thresholdValue,
  thresholdLabel,
  thresholdColor = "var(--color-danger)",
}: VerticalBarChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(t);
  }, []);

  const pad = { top: 16, right: 12, bottom: 28, left: 40 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;

  const defaultColor = (v: number) => {
    if (v >= 80) return "#22c55e";
    if (v >= 40) {
      const t = (80 - v) / 40;
      const g = [0x22, 0xc5, 0x5e];
      const a = [0xf0, 0xa0, 0x30];
      const r = Math.round(g[0] + (a[0] - g[0]) * t);
      const gg = Math.round(g[1] + (a[1] - g[1]) * t);
      const b = Math.round(g[2] + (a[2] - g[2]) * t);
      return `rgb(${r},${gg},${b})`;
    }
    if (v >= 15) {
      const t = (40 - v) / 25;
      const a = [0xf0, 0xa0, 0x30];
      const r2 = [0xef, 0x44, 0x44];
      const r = Math.round(a[0] + (r2[0] - a[0]) * t);
      const gg = Math.round(a[1] + (r2[1] - a[1]) * t);
      const b = Math.round(a[2] + (r2[2] - a[2]) * t);
      return `rgb(${r},${gg},${b})`;
    }
    return "#ef4444";
  };

  const getColor = colorForValue ?? defaultColor;

  const barWidth = useMemo(() => {
    if (data.length === 0) return 0;
    const gap = 3;
    return Math.max(4, Math.min(40, (chartW - gap * (data.length - 1)) / data.length));
  }, [data, chartW]);

  const range = yMax - yMin || 1;

  const toY = (v: number) => pad.top + chartH - ((v - yMin) / range) * chartH;

  // Draw canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || data.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Grid lines
    const gridLines = 4;
    for (let i = 0; i <= gridLines; i++) {
      const val = yMin + (i / gridLines) * range;
      const gy = toY(val);
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(pad.left + chartW, gy);
      ctx.strokeStyle = "rgba(255,255,255,0.04)";
      ctx.lineWidth = 0.5;
      ctx.stroke();

      // Y axis labels
      if (mounted) {
        ctx.fillStyle = "#555";
        ctx.font = "9px system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(`${val}${unit}`, pad.left - 6, gy + 3);
      }
    }

    // Threshold line
    if (thresholdValue !== undefined && thresholdValue >= yMin && thresholdValue <= yMax) {
      const ty = toY(thresholdValue);
      ctx.beginPath();
      ctx.moveTo(pad.left, ty);
      ctx.lineTo(pad.left + chartW, ty);
      ctx.strokeStyle = thresholdColor;
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.setLineDash([]);
      if (thresholdLabel && mounted) {
        ctx.fillStyle = thresholdColor;
        ctx.font = "8px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(thresholdLabel, pad.left + 2, ty - 3);
      }
    }

    // Bars
    const totalGap = data.length > 1 ? (chartW - barWidth * data.length) / (data.length - 1) : 0;
    const step = barWidth + totalGap;

    for (let i = 0; i < data.length; i++) {
      const x = pad.left + i * step;
      const barH = Math.max(0, chartH - (toY(data[i].value) - pad.top));
      const color = getColor(data[i].value);
      const isHovered = hoverIndex === i;

      // Bar shadow/glow
      if (mounted) {
        ctx.shadowColor = color;
        ctx.shadowBlur = isHovered ? 8 : 2;
      }
      ctx.fillStyle = color;
      ctx.globalAlpha = isHovered ? 1 : mounted ? 0.85 : 0;
      const y = pad.top + chartH - barH;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, barH, [3, 3, 0, 0]);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;

      // X axis label (show every Nth to avoid crowding)
      if (mounted && (data.length <= 24 || i % Math.ceil(data.length / 12) === 0 || i === data.length - 1)) {
        ctx.fillStyle = "#555";
        ctx.font = "8px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(data[i].label, x + barWidth / 2, pad.top + chartH + 16);
      }
    }

    // Hover highlight
    if (hoverIndex !== null && hoverIndex >= 0 && hoverIndex < data.length) {
      const hx = pad.left + hoverIndex * step + barWidth / 2;
      // Vertical line
      ctx.beginPath();
      ctx.moveTo(hx, pad.top);
      ctx.lineTo(hx, pad.top + chartH);
      ctx.strokeStyle = "rgba(255,255,255,0.15)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }, [data, width, height, yMin, yMax, unit, mounted, hoverIndex, barWidth, chartW, chartH, range, getColor, thresholdValue, thresholdLabel, thresholdColor, pad]);

  const fmtVal = (v: number) => precision === 0 ? `${Math.round(v)}${unit}` : `${v.toFixed(precision)}${unit}`;

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || data.length === 0) return;
    const relX = e.clientX - rect.left - pad.left;
    const totalGap = data.length > 1 ? (chartW - barWidth * data.length) / (data.length - 1) : 0;
    const step = barWidth + totalGap;
    const idx = Math.round((relX - barWidth / 2) / step);
    setHoverIndex(Math.max(0, Math.min(data.length - 1, idx)));
  };

  const hoverVal = hoverIndex !== null ? data[hoverIndex] : null;

  return (
    <div className={`relative select-none ${className}`} style={{ width, height }}>
      <canvas
        ref={canvasRef}
        style={{ width, height }}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIndex(null)}
      />

      {hoverVal && hoverIndex !== null && (
        <div
          className="absolute pointer-events-none z-10 rounded-lg px-2 py-1 text-[10px] font-bold whitespace-nowrap"
          style={{
            background: "#131925",
            border: `1px solid ${getColor(hoverVal.value)}`,
            color: "#ccc",
            top: "4px",
            left: "50%",
            transform: "translateX(-50%)",
          }}
        >
          {hoverVal.label}: {fmtVal(hoverVal.value)}
        </div>
      )}
    </div>
  );
}