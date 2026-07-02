import { useMemo, useState } from "react";
import type { ShuntBar } from "./types";
import { niceMax, niceMaxWithFloor, formatWhLabel, getLabelSkip } from "./utils";

export function ShuntDualAxisChart({ bars, height }: { bars: ShuntBar[]; height: number }) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxWhAbs = useMemo(() => Math.max(...bars.map(b => Math.abs(b.netWh)), 0), [bars]);
  const yMax = niceMaxWithFloor(maxWhAbs, 1);
  const yMin = -yMax;
  const yRange = yMax - yMin;
  const zeroPosPct = ((yMax - 0) / yRange) * 100;

  const socMax = 100;
  let socTicks: number[] = [100, 80, 60, 40, 20, 0];

  // Auto-scale SOC axis to data range with 5% padding each side
  const socValues = bars.map(b => b.avgSoc).filter(s => s > 0);
  const socDataMin = socValues.length > 0 ? Math.min(...socValues) : 0;
  const socDataMax = socValues.length > 0 ? Math.max(...socValues) : 100;
  const socPad = Math.max((socDataMax - socDataMin) * 0.3, 5);
  const socAxisMin = Math.max(0, Math.floor((socDataMin - socPad) / 5) * 5);
  const socAxisMax = Math.min(100, Math.ceil((socDataMax + socPad) / 5) * 5);
  const socRange = socAxisMax - socAxisMin || 1;

  // Generate 5 rounded ticks within the data range
  const socTickStep = Math.max(1, Math.ceil(socRange / 5 / 5) * 5);
  socTicks = [];
  for (let v = socAxisMax; v >= socAxisMin; v -= socTickStep) {
    socTicks.push(v);
  }
  if (socTicks.length < 3) {
    // Fallback: at least 3 ticks
    const step = Math.max(1, Math.ceil(socRange / 3));
    const fallback: number[] = [];
    for (let v = socAxisMax; v >= socAxisMin; v -= step) fallback.push(v);
    socTicks.length = 0;
    socTicks.push(...fallback);
  }

  const skip = getLabelSkip(bars.length);
  const leftPad = 36;
  const rightPad = 24;
  const bottomPad = 28;

  const isDateLabel = bars.length > 0 ? /[a-zA-Z]/.test(bars[0]!.label) : false;
  const effectiveBottomPad = isDateLabel ? 44 : bottomPad;

  // Wh tick labels — v2: handles tiny values properly
  const whTicks = useMemo(() => {
    const t = [yMax, yMax / 2, 0, -yMax / 2, -yMax];
    return t.map(v => ({ value: v, label: formatWhLabel(v) }));
  }, [yMax]);

  const n = bars.length;

  // SOC line points (mapped to 0-100% of chart height)
  // xPct aligns to bar centers: (i + 0.5) / n, matching flex-1 bar grid exactly
  const linePoints = useMemo(() => {
    return bars.map((b, i) => ({
      xPct: (i + 0.5) / n,
      yPct: b.avgSoc > 0 ? (socAxisMax - b.avgSoc) / socRange : 1,
    }));
  }, [bars, n, socAxisMax, socRange]);

  const linePath = linePoints.map(p => `${p.xPct * 100},${p.yPct * 100}`).join(" ");

  // v2: SOC line uses warm amber (var(--color-build)) for distinct contrast against green bars
  const socColor = "var(--color-build)";

  function toTopPct(v: number) {
    if (yRange === 0) return 50;
    return ((yMax - v) / yRange) * 100;
  }

  // Tooltip content
  const tooltipContent = hoveredIdx != null ? bars[hoveredIdx] : null;

  return (
    <div className="relative select-none" style={{ height, width: "100%" }}>
      {/* Left axis: Net Wh */}
      <div className="absolute left-0 pointer-events-none" style={{ top: 0, bottom: effectiveBottomPad, width: leftPad }}>
        {whTicks.map((t, i) => (
          <span
            key={i}
            className="absolute text-[10px] text-ink-muted text-right leading-none"
            style={{ top: `${toTopPct(t.value)}%`, right: 4, transform: "translateY(-50%)" }}
          >
            {t.label}
          </span>
        ))}
      </div>

      {/* Right axis: SOC % */}
      <div className="absolute right-0 pointer-events-none" style={{ top: 0, bottom: effectiveBottomPad, width: rightPad }}>
        {socTicks.map((t, i) => (
          <span
            key={i}
            className="absolute text-[10px] text-left leading-none"
            style={{ top: `${((socAxisMax - t) / socRange) * 100}%`, left: 4, transform: "translateY(-50%)", color: socColor }}
          >
            {t}%
          </span>
        ))}
      </div>

      {/* Chart area */}
      <div className="absolute top-0" style={{ left: leftPad, right: rightPad, bottom: effectiveBottomPad }}>
        {/* Grid lines — Wh */}
        {whTicks.map((t) => (
          <div
            key={t.value}
            className={`absolute left-0 right-0 ${t.value === 0 ? "border-t-2 border-foreground-300/40" : "border-t border-foreground-200/15"}`}
            style={{ top: `${toTopPct(t.value)}%` }}
          />
        ))}

        {/* SOC line + area */}
        {n >= 2 && (
          <svg
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
            preserveAspectRatio="none"
            viewBox="0 0 100 100"
          >
            {/* Faint fill under SOC line */}
            <defs>
              <linearGradient id="shunt-soc-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={socColor} stopOpacity="0.12" />
                <stop offset="100%" stopColor={socColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>
            <polygon
              points={`0,100 ${linePoints.map(p => `${p.xPct * 100},${p.yPct * 100}`).join(" ")} 100,100`}
              fill="url(#shunt-soc-fill)"
            />
            <polyline
              points={linePath}
              fill="none"
              stroke={socColor}
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {linePoints.map((p, i) => (
              <circle
                key={i}
                cx={`${p.xPct * 100}`}
                cy={`${p.yPct * 100}`}
                r="1.5"
                fill={socColor}
                stroke="var(--color-background-50)"
                strokeWidth="0.5"
              />
            ))}
          </svg>
        )}

        {/* Bars: net Wh */}
        <div className="flex absolute inset-0 gap-[2px]">
          {bars.map((b, i) => {
            const isPositive = b.netWh >= 0;
            const absWh = Math.abs(b.netWh);
            const barHeightPct = Math.min((absWh / yRange) * 100, zeroPosPct);
            const isHovered = hoveredIdx === i;

            return (
              <div
                key={i}
                className="flex-1 relative"
                style={{ height: "100%" }}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                {absWh > 0 && (
                  <div
                    className={`absolute left-[12%] right-[12%] transition-opacity ${isPositive ? "rounded-t-md" : "rounded-b-md"} ${isHovered ? "opacity-100" : "opacity-85"}`}
                    style={{
                      [isPositive ? "bottom" : "top"]: `${100 - zeroPosPct}%`,
                      height: `${Math.max(barHeightPct, 0.8)}%`,
                      background: isPositive
                        ? "var(--color-primary)"
                        : "var(--color-danger)",
                    }}
                    title={`${b.label}: ${b.netWh >= 0 ? "+" : ""}${formatWhLabel(b.netWh)} | SOC ${Math.round(b.avgSoc)}% | ${b.readingCount} readings`}
                  />
                )}
                {i % skip === 0 && (
                  <span
                    className="absolute text-[10px] text-ink-muted whitespace-nowrap"
                    style={{
                      bottom: isDateLabel ? -32 : -24,
                      left: "50%",
                      transform: "translateX(-50%)",
                      transformOrigin: "center",
                    }}
                  >
                    {b.label}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Tooltip */}
        {tooltipContent && hoveredIdx != null && (
          <div
            className="absolute z-10 pointer-events-none rounded-lg px-2.5 py-2 border text-[10px] font-semibold shadow-sm"
            style={{
              background: "var(--color-card)",
              borderColor: "var(--color-surface-border)",
              left: `${((hoveredIdx + 0.5) / n) * 100}%`,
              top: "8%",
              transform: "translateX(-50%)",
              minWidth: 140,
            }}
          >
            <div className="flex items-center justify-between gap-3 mb-1">
              <span className="text-ink-faint">{tooltipContent.label}</span>
              <span className="tabular-nums" style={{ color: tooltipContent.netWh >= 0 ? "var(--color-primary)" : "var(--color-danger)" }}>
                {tooltipContent.netWh >= 0 ? "+" : ""}{formatWhLabel(tooltipContent.netWh)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-ink-faint">Avg SOC</span>
              <span className="tabular-nums" style={{ color: socColor }}>{Math.round(tooltipContent.avgSoc)}%</span>
            </div>
            <div className="mt-1 pt-1 border-t border-surface-border/40 text-ink-faint text-[9px]">
              {tooltipContent.readingCount} readings
            </div>
          </div>
        )}
      </div>

      <div className="absolute border-t border-surface-border" style={{ left: leftPad, right: rightPad, bottom: effectiveBottomPad }} />

      {/* Legend — positioned below the chart's bottom border */}
      <div className="flex items-center gap-4" style={{ position: "absolute", bottom: -20, left: leftPad }}>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2.5 rounded-sm" style={{ background: "var(--color-primary)" }} />
          <span className="text-[9px] font-semibold text-ink-muted whitespace-nowrap">Net Wh (charge)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2.5 rounded-sm" style={{ background: "var(--color-danger)" }} />
          <span className="text-[9px] font-semibold text-ink-muted whitespace-nowrap">Net Wh (discharge)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-[2px]" style={{ background: socColor }} />
          <span className="text-[9px] font-semibold text-ink-muted whitespace-nowrap" style={{ color: socColor }}>Avg SOC %</span>
        </div>
      </div>
    </div>
  );
}