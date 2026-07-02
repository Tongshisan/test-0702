import { useState, useMemo } from "react";
import type { PowerTrendData, PowerTrendDevice } from "./types";
import { computeTicks } from "./utils";

const ALL_DEVICES: PowerTrendDevice[] = [
  { key: "roofPanels", label: "Roof Panels", color: "#10b981", icon: "ri-sun-line", getValue: (p) => Math.abs(p.roofPanelsW), hasRightAxis: false },
  { key: "engine", label: "Engine/Portable", color: "#f59e0b", icon: "ri-car-line", getValue: (p) => Math.abs(p.engineW), hasRightAxis: false },
  { key: "battery", label: "Battery Power", color: "#3b82f6", icon: "ri-battery-charge-line", getValue: (p) => Math.abs(p.batteryW), hasRightAxis: false },
  { key: "inverter", label: "240v Power", color: "#ef4444", icon: "ri-plug-line", getValue: (p) => Math.abs(p.inverterW), hasRightAxis: false },
  { key: "soc", label: "Battery SOC", color: "#1e293b", icon: "ri-battery-line", getValue: (p) => p.socPct ?? 0, hasRightAxis: true },
];

function fmtW(v: number, unit: string): string {
  const abs = Math.abs(v);
  const prefix = v < 0 ? "-" : "";
  if (abs >= 1000) return `${prefix}${(abs / 1000).toFixed(1)}k${unit}`;
  return `${prefix}${Math.round(abs)}${unit}`;
}

export function PowerTrendChart({
  data,
  onLoadMore,
  hasMoreHistory,
  height = 340,
}: {
  data: PowerTrendData;
  onLoadMore?: () => void;
  hasMoreHistory?: boolean;
  height?: number;
}) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [hovered, setHovered] = useState<number | null>(null);

  const visible = useMemo(() => ALL_DEVICES.filter((d) => !hidden.has(d.key)), [hidden]);

  // Compute max stack total for left axis
  const { max: axisMax, ticks } = useMemo(() => {
    let max = 0;
    for (const p of data.points) {
      let total = 0;
      for (const d of visible.filter((d) => !d.hasRightAxis)) {
        total += d.getValue(p);
      }
      max = Math.max(max, total);
    }
    return computeTicks(max);
  }, [data.points, visible]);

  // SOC
  const hasSoc = visible.some((d) => d.hasRightAxis) && data.points.some((p) => p.socPct != null);

  // Bar geometry
  const n = data.points.length;
  const slotWidth = n <= 1 ? 100 : 100 / n;
  const barW = n <= 3 ? slotWidth * 0.6 : n <= 7 ? slotWidth * 0.75 : n <= 30 ? slotWidth * 0.82 : slotWidth * 0.85;

  const bars = useMemo(() => {
    return data.points.map((p, i) => {
      const x = n <= 1 ? 0 : i * slotWidth + (slotWidth - barW) / 2;
      const segs: Array<{ y: number; h: number; color: string; label: string; value: number }> = [];
      let bottom = 100;
      for (const d of visible.filter((d) => !d.hasRightAxis)) {
        const val = d.getValue(p);
        const h = axisMax > 0 ? (val / axisMax) * 100 : 0;
        const y = bottom - h;
        const rawVal =
          d.key === "roofPanels"
            ? p.roofPanelsW
            : d.key === "engine"
              ? p.engineW
              : d.key === "battery"
                ? p.batteryW
                : d.key === "inverter"
                  ? p.inverterW
                  : 0;
        segs.push({ y, h, color: d.color, label: d.label, value: rawVal });
        bottom = y;
      }
      const socPct = p.socPct;
      const socY = socPct != null ? 100 - socPct : null;
      return { x, barW, segs, socY, socPct, label: p.label };
    });
  }, [data.points, visible, axisMax, slotWidth, barW]);

  const toggle = (key: string) => {
    setHidden((prev) => {
      const nxt = new Set(prev);
      if (nxt.has(key)) nxt.delete(key);
      else nxt.add(key);
      return nxt;
    });
  };

  const hpt = hovered != null ? bars[hovered] : null;

  return (
    <div className="flex flex-col">
      {/* Toggle row */}
      <div className="flex flex-wrap gap-1.5 mb-3">
        {ALL_DEVICES.map((d) => {
          const isHidden = hidden.has(d.key);
          return (
            <button
              key={d.key}
              onClick={() => toggle(d.key)}
              className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs transition-all whitespace-nowrap ${
                isHidden ? "opacity-30 text-foreground-500" : "opacity-100 font-medium"
              }`}
              style={!isHidden ? { color: d.color } : undefined}
            >
              <span
                className="w-2.5 h-2.5 rounded-sm"
                style={{ backgroundColor: isHidden ? "#94a3b8" : d.color }}
              />
              <span>{d.label}</span>
            </button>
          );
        })}
      </div>

      {/* Chart area */}
      <div className="relative" style={{ height }}>
        {/* Left axis */}
        <div className="absolute left-0 top-0 bottom-6 w-10 flex flex-col justify-between text-[10px] text-foreground-500 font-medium text-right pr-1">
          {ticks.map((t, i) => (
            <span key={i}>{fmtW(t, data.unit || "W")}</span>
          ))}
        </div>

        {/* Right axis (SOC) */}
        {hasSoc && (
          <div className="absolute right-0 top-0 bottom-6 w-8 flex flex-col justify-between text-[10px] text-foreground-500 font-medium pl-1">
            {[100, 80, 60, 40, 20, 0].map((t, i) => (
              <span key={i}>{t}%</span>
            ))}
          </div>
        )}

        {/* Plot */}
        <div className={`absolute top-0 bottom-6 ${hasSoc ? "left-10 right-8" : "left-10 right-0"}`}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full">
            {/* Grid lines */}
            {ticks.map((t, i) => {
              const y = 100 - (t / axisMax) * 100;
              return <line key={i} x1="0" x2="100" y1={y} y2={y} stroke="#e2e8f0" strokeWidth="0.3" />;
            })}

            {/* Stacked bars */}
            {bars.map((b, i) => (
              <g key={i}>
                {b.segs.map((s, j) => (
                  <rect
                    key={j}
                    x={b.x}
                    y={s.y}
                    width={b.barW}
                    height={s.h}
                    fill={s.color}
                    opacity={0.88}
                    rx={n <= 20 ? 0.4 : 0}
                  />
                ))}
              </g>
            ))}

            {/* SOC line */}
            {hasSoc && (
              <>
                <polyline
                  points={bars
                    .filter((b) => b.socY != null)
                    .map((b) => `${b.x + b.barW / 2},${b.socY}`)
                    .join(" ")}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="0.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {bars
                  .filter((b) => b.socY != null)
                  .map((b, i) => (
                    <circle key={i} cx={b.x + b.barW / 2} cy={b.socY!} r="0.7" fill="#1e293b" />
                  ))}
              </>
            )}

            {/* Hover line */}
            {hovered != null && bars[hovered] && (
              <line
                x1={bars[hovered].x + bars[hovered].barW / 2}
                x2={bars[hovered].x + bars[hovered].barW / 2}
                y1="0"
                y2="100"
                stroke="#94a3b8"
                strokeWidth="0.2"
                strokeDasharray="1 1"
              />
            )}
          </svg>

          {/* Invisible hover strips */}
          {bars.map((b, i) => (
            <div
              key={i}
              className="absolute top-0 bottom-0 cursor-crosshair"
              style={{ left: `${b.x}%`, width: `${b.barW}%` }}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            />
          ))}
        </div>

        {/* X-axis labels */}
        <div className={`absolute bottom-0 h-5 flex items-end ${hasSoc ? "left-10 right-8" : "left-10 right-0"}`}>
          {bars.map((b, i) => {
            if (n > 12 && i % Math.ceil(n / 10) !== 0) return null;
            return (
              <div
                key={i}
                className="absolute text-[9px] text-foreground-400 whitespace-nowrap"
                style={{ left: `${b.x + b.barW / 2}%`, transform: "translateX(-50%)" }}
              >
                {b.label}
              </div>
            );
          })}
        </div>
      </div>

      {/* Tooltip */}
      {hpt && (
        <div className="mt-2 px-3 py-2 rounded-lg bg-white border border-background-200 shadow-sm text-xs">
          <div className="font-semibold text-foreground-800 mb-1">{hpt.label}</div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {hpt.segs.map((s, i) => (
              <div key={i} className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: s.color }} />
                <span className="text-foreground-600">{s.label}:</span>
                <span className="font-medium text-foreground-800">{fmtW(s.value, data.unit || "W")}</span>
              </div>
            ))}
            {hpt.socY != null && (
              <div className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-sm bg-foreground-800" />
                <span className="text-foreground-600">SOC:</span>
                <span className="font-medium text-foreground-800">{hpt.socPct}%</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Load more */}
      {hasMoreHistory && onLoadMore && (
        <div className="flex justify-center pt-3">
          <button onClick={onLoadMore} className="text-xs text-accent font-semibold hover:underline">
            Load older data
          </button>
        </div>
      )}
    </div>
  );
}