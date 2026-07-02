import { useRef } from "react";
import type { SocBar } from "./types";
import { getLabelSkip } from "./utils";

export function SocLineChart({ bars, height }: { bars: SocBar[]; height: number }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const maxVal = 100;
  const ticks = [100, 80, 60, 40, 20, 0];
  const skip = getLabelSkip(bars.length);
  const leftPad = 42;
  const rightPad = 8;
  const bottomPad = 24;
  const n = bars.length;

  const isDateLabel = n > 0 ? /[a-zA-Z]/.test(bars[0]!.label) : false;
  const effectiveBottomPad = isDateLabel ? 36 : bottomPad;

  // v2: SOC line uses warm amber for distinct contrast
  const socColor = "var(--color-build)";

  if (n < 2) {
    return (
      <div className="relative" style={{ height, width: "100%" }}>
        <div className="absolute left-0 top-0" style={{ bottom: effectiveBottomPad, width: 42 }}>
          {ticks.map((t, i) => <span key={i} className="text-[10px] text-ink-muted text-right pr-1 leading-none block">{t}%</span>)}
        </div>
        <div className="absolute flex items-center justify-center text-[10px] text-ink-faint" style={{ left: leftPad, right: rightPad, top: 0, bottom: effectiveBottomPad }}>
          Not enough data
        </div>
      </div>
    );
  }

  const minOffset = 0.03;
  const maxOffset = 0.03;
  const usableRange = 1 - minOffset - maxOffset;

  const points = bars.map((b, i) => ({
    xPct: i / (n - 1),
    yPct: minOffset + usableRange * (1 - (Math.max(0, Math.min(maxVal, b.value)) / maxVal)),
  }));

  const areaPoints = [`0,100`, ...points.map(p => `${p.xPct * 100},${p.yPct * 100}`), `100,100`].join(" ");
  const linePoints = points.map(p => `${p.xPct * 100},${p.yPct * 100}`).join(" ");

  const dotMarkers = points.map((p, i) => (
    <circle
      key={i}
      cx={`${p.xPct * 100}`}
      cy={`${p.yPct * 100}`}
      r="1.5"
      fill={socColor}
      stroke="var(--color-background-50)"
      strokeWidth="0.5"
    />
  ));

  return (
    <div ref={containerRef} className="relative select-none" style={{ height, width: "100%" }}>
      <div className="absolute left-0 top-0" style={{ bottom: effectiveBottomPad, width: 42 }}>
        {ticks.map((t, i) => (
          <span key={i} className="text-[10px] text-ink-muted text-right pr-1 leading-none block">{t}%</span>
        ))}
      </div>
      <div className="absolute top-0" style={{ left: leftPad, right: rightPad, bottom: effectiveBottomPad }}>
        {ticks.map((t) => (
          <div
            key={t}
            className="absolute left-0 right-0 border-t border-surface-border/30"
            style={{ top: `${minOffset + usableRange * (1 - t / maxVal)}%` }}
          />
        ))}
        <svg
          className="absolute inset-0 w-full h-full overflow-visible"
          preserveAspectRatio="none"
          viewBox="0 0 100 100"
        >
          <defs>
            <linearGradient id="soc-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={socColor} stopOpacity="0.25" />
              <stop offset="100%" stopColor={socColor} stopOpacity="0.02" />
            </linearGradient>
            <filter id="soc-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <polygon points={areaPoints} fill="url(#soc-grad)" />
          <polyline
            points={linePoints}
            fill="none"
            stroke={socColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            filter="url(#soc-glow)"
          />
          {dotMarkers}
        </svg>
        {bars.map((b, i) =>
          i % skip === 0 ? (
            <span
              key={i}
              className="absolute text-[10px] text-ink-muted whitespace-nowrap"
              style={{
                left: `${(i / (n - 1)) * 100}%`,
                bottom: isDateLabel ? -28 : -20,
                transform: "translateX(-50%)",
                transformOrigin: "center",
              }}
            >
              {b.label}
            </span>
          ) : null
        )}
      </div>
      <div className="absolute border-t border-surface-border" style={{ left: leftPad, right: rightPad, bottom: effectiveBottomPad }} />
    </div>
  );
}