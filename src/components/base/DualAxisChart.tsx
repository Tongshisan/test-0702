/**
 * DualAxisChart — Canvas-based dual-axis chart.
 * Left Y-axis: bars (Wh produced/consumed)
 * Right Y-axis: line overlay (Pmax — peak power)
 *
 * Used for per-controller history views.
 */

import { useState, useRef, useMemo, useEffect } from "react";

interface DualAxisDataPoint {
  label: string;
  timestamp: number;
  barValue: number;   // left axis (Wh)
  lineValue: number;  // right axis (Pmax W)
}

interface DualAxisChartProps {
  data: DualAxisDataPoint[];
  width?: number;
  height?: number;
  barLabel?: string;
  barUnit?: string;
  barColor?: string;
  lineLabel?: string;
  lineUnit?: string;
  lineColor?: string;
  className?: string;
  title?: string;
}

export default function DualAxisChart({
  data,
  width = 520,
  height = 160,
  barLabel = "Energy",
  barUnit = "Wh",
  barColor = "#22c55e",
  lineLabel = "Peak",
  lineUnit = "W",
  lineColor = "#f0a030",
  className = "",
  title,
}: DualAxisChartProps) {
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(t);
  }, []);

  const pad = { top: 12, right: 48, bottom: 28, left: 44 };
  const chartW = width - pad.left - pad.right;
  const chartH = height - pad.top - pad.bottom;

  const { barMin, barMax, lineMin, lineMax } = useMemo(() => {
    if (data.length === 0) return { barMin: 0, barMax: 100, lineMin: 0, lineMax: 100 };
    let bMin = Infinity, bMax = -Infinity, lMin = Infinity, lMax = -Infinity;
    for (const d of data) {
      if (d.barValue < bMin) bMin = d.barValue;
      if (d.barValue > bMax) bMax = d.barValue;
      if (d.lineValue < lMin) lMin = d.lineValue;
      if (d.lineValue > lMax) lMax = d.lineValue;
    }
    const barPad = (bMax - bMin) * 0.1 || 10;
    const linePad = (lMax - lMin) * 0.15 || 10;
    return {
      barMin: Math.max(0, bMin - barPad),
      barMax: bMax + barPad,
      lineMin: Math.max(0, lMin - linePad),
      lineMax: lMax + linePad,
    };
  }, [data]);

  const barRange = barMax - barMin || 1;
  const lineRange = lineMax - lineMin || 1;

  const barWidth = useMemo(() => {
    if (data.length === 0) return 0;
    const gap = 3;
    return Math.max(3, Math.min(30, (chartW - gap * (data.length - 1)) / data.length));
  }, [data, chartW]);

  const toBarY = (v: number) => pad.top + chartH - ((v - barMin) / barRange) * chartH;
  const toLineY = (v: number) => pad.top + chartH - ((v - lineMin) / lineRange) * chartH;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || data.length === 0) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, width, height);

    // Grid lines (left axis)
    const gridLines = 3;
    for (let i = 0; i <= gridLines; i++) {
      const val = barMin + (i / gridLines) * barRange;
      const gy = toBarY(val);
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(pad.left + chartW, gy);
      ctx.strokeStyle = "rgba(255,255,255,0.03)";
      ctx.lineWidth = 0.5;
      ctx.stroke();

      if (mounted) {
        ctx.fillStyle = "#555";
        ctx.font = "8px system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(`${Math.round(val)}`, pad.left - 6, gy + 3);
      }
    }

    // Right axis grid
    for (let i = 0; i <= gridLines; i++) {
      const val = lineMin + (i / gridLines) * lineRange;
      const gy = toLineY(val);
      if (mounted) {
        ctx.fillStyle = lineColor;
        ctx.globalAlpha = 0.5;
        ctx.font = "8px system-ui, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(`${Math.round(val)}`, pad.left + chartW + 6, gy + 3);
        ctx.globalAlpha = 1;
      }
    }

    // Bars
    const totalGap = data.length > 1 ? (chartW - barWidth * data.length) / (data.length - 1) : 0;
    const step = barWidth + totalGap;

    for (let i = 0; i < data.length; i++) {
      const x = pad.left + i * step;
      const barH = Math.max(0, chartH - (toBarY(data[i].barValue) - pad.top));
      const isHovered = hoverIndex === i;

      ctx.fillStyle = barColor;
      ctx.globalAlpha = isHovered ? 1 : mounted ? 0.75 : 0;
      if (mounted && isHovered) {
        ctx.shadowColor = barColor;
        ctx.shadowBlur = 6;
      }
      const by = pad.top + chartH - barH;
      ctx.beginPath();
      ctx.roundRect(x, by, barWidth, barH, [2, 2, 0, 0]);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;

      // X axis label
      if (mounted && (data.length <= 24 || i % Math.ceil(data.length / 10) === 0 || i === data.length - 1)) {
        ctx.fillStyle = "#555";
        ctx.font = "8px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(data[i].label, x + barWidth / 2, pad.top + chartH + 14);
      }
    }

    // Line (Pmax)
    if (data.length > 1) {
      ctx.beginPath();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";

      // Smooth line using catmull-rom
      const pts: [number, number][] = data.map((d, i) => {
        const lx = pad.left + i * step + barWidth / 2;
        const ly = toLineY(d.lineValue);
        return [lx, ly];
      });

      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(i - 1, 0)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(i + 2, pts.length - 1)];
        const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
        const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
        const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
        const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2[0], p2[1]);
      }
      ctx.stroke();

      // Dots on line
      for (const [lx, ly] of pts) {
        ctx.beginPath();
        ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = lineColor;
        ctx.fill();
      }
    }

    // Hover vertical line
    if (hoverIndex !== null && hoverIndex >= 0 && hoverIndex < data.length) {
      const hx = pad.left + hoverIndex * step + barWidth / 2;
      ctx.beginPath();
      ctx.moveTo(hx, pad.top);
      ctx.lineTo(hx, pad.top + chartH);
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Axis labels
    if (mounted) {
      ctx.fillStyle = "#555";
      ctx.font = "7px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(barLabel, pad.left + chartW / 2, height - 2);

      ctx.fillStyle = lineColor;
      ctx.globalAlpha = 0.5;
      ctx.textAlign = "center";
      ctx.fillText(lineLabel, pad.left + chartW + pad.right / 2, 8);
      ctx.globalAlpha = 1;
    }
  }, [data, width, height, barMin, barMax, lineMin, lineMax, barRange, lineRange, mounted, hoverIndex, barWidth, chartW, chartH, barColor, lineColor, barLabel, lineLabel, pad]);

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || data.length === 0) return;
    const relX = e.clientX - rect.left - pad.left;
    const totalGap = data.length > 1 ? (chartW - barWidth * data.length) / (data.length - 1) : 0;
    const step = barWidth + totalGap;
    const idx = Math.round((relX - barWidth / 2) / step);
    setHoverIndex(Math.max(0, Math.min(data.length - 1, idx)));
  };

  const hoverD = hoverIndex !== null ? data[hoverIndex] : null;

  return (
    <div className={`relative select-none ${className}`} style={{ width, height }}>
      {title && (
        <div className="flex items-center gap-2 mb-1">
          <span className="text-[10px] font-bold" style={{ color: "#888" }}>{title}</span>
        </div>
      )}
      <canvas
        ref={canvasRef}
        style={{ width, height }}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverIndex(null)}
      />

      {hoverD && (
        <div
          className="absolute pointer-events-none z-10 rounded-lg px-2 py-1 text-[9px] font-bold whitespace-nowrap flex items-center gap-2"
          style={{
            background: "#131925",
            border: "1px solid #1e2535",
            color: "#ccc",
            top: "4px",
            left: "50%",
            transform: "translateX(-50%)",
          }}
        >
          <span style={{ color: barColor }}>{Math.round(hoverD.barValue)}{barUnit}</span>
          <span style={{ color: "#555" }}>|</span>
          <span style={{ color: lineColor }}>{Math.round(hoverD.lineValue)}{lineUnit}</span>
          <span className="text-[8px]" style={{ color: "#555" }}>{hoverD.label}</span>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-0 right-0 flex items-center gap-2 px-2 py-1">
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-2.5 rounded-sm" style={{ background: barColor }} />
          <span className="text-[8px] font-semibold" style={{ color: "#666" }}>{barLabel} ({barUnit})</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-2.5 h-0.5 rounded" style={{ background: lineColor }} />
          <span className="text-[8px] font-semibold" style={{ color: "#666" }}>{lineLabel} ({lineUnit})</span>
        </div>
      </div>
    </div>
  );
}