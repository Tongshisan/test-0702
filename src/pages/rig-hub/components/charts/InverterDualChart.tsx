import { useMemo } from "react";
import type { InverterBar } from "./types";
import { niceMax, getLabelSkip } from "./utils";

export function InverterDualChart({ bars, height, currentLoadW }: { bars: InverterBar[]; height: number; currentLoadW: number | null }) {
  const isCurrentlyOff = currentLoadW == null || currentLoadW <= 0;

  const displayBars = useMemo(() => {
    if (!isCurrentlyOff || bars.length === 0) return bars;
    const last = bars[bars.length - 1];
    return [...bars.slice(0, -1), { ...last, ampsUsed: 0, peakAmps: 0, peakWatts: 0 }];
  }, [bars, isCurrentlyOff]);

  const maxWatts = niceMax(Math.max(...displayBars.map(b => b.peakWatts), 0.01));
  const maxAmps = niceMax(Math.max(...displayBars.map(b => b.ampsUsed), 0.01));

  const leftPad = 36;
  const rightPad = 24;
  const bottomPad = 20;

  const isDateLabel = displayBars.length > 0 ? /[a-zA-Z]/.test(displayBars[0]!.label) : false;
  const effectiveBottomPad = isDateLabel ? 36 : bottomPad;
  const bannerH = isCurrentlyOff ? 28 : 0;
  const chartH = height - bannerH;

  const skip = getLabelSkip(displayBars.length);

  const wTicks = [maxWatts, Math.round(maxWatts * 0.66 * 10) / 10, Math.round(maxWatts * 0.33 * 10) / 10, 0];
  const aTicks = [maxAmps, Math.round(maxAmps * 0.66 * 10) / 10, Math.round(maxAmps * 0.33 * 10) / 10, 0];

  const n = displayBars.length;
  const linePoints = displayBars.map((b, i) => ({
    xPct: n > 1 ? (i + 0.5) / n : 0.5,
    yPct: maxAmps > 0 ? 1 - (b.ampsUsed / maxAmps) : 1,
  }));

  const linePath = linePoints.map(p => `${p.xPct * 100},${p.yPct * 100}`).join(" ");

  const lineColor = "var(--color-build)";

  return (
    <div style={{ height, width: "100%" }}>
      {isCurrentlyOff && (
        <div
          className="flex items-center gap-1.5 mb-2 px-2 py-1 rounded-lg text-[10px] font-bold"
          style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-muted)" }}
        >
          <i className="ri-information-line" />
          Inverter is currently OFF — last reading shown as 0
        </div>
      )}

      <div className="relative select-none" style={{ height: chartH, width: "100%" }}>
        <div className="absolute left-0 pointer-events-none" style={{ top: 0, bottom: effectiveBottomPad, width: leftPad }}>
          {wTicks.map((t, i) => (
            <span
              key={i}
              className="absolute text-[10px] text-right leading-none"
              style={{ top: `${(1 - t / maxWatts) * 100}%`, right: 4, transform: "translateY(-50%)", color: "var(--color-ink-muted)" }}
            >
              {Math.round(t)}W
            </span>
          ))}
        </div>
        <div className="absolute right-0 pointer-events-none" style={{ top: 0, bottom: effectiveBottomPad, width: rightPad }}>
          {aTicks.map((t, i) => (
            <span
              key={i}
              className="absolute text-[10px] text-left leading-none"
              style={{ top: `${(1 - t / maxAmps) * 100}%`, left: 4, transform: "translateY(-50%)", color: lineColor }}
            >
              {t.toFixed(1)}A
            </span>
          ))}
        </div>
        <div className="absolute top-0" style={{ left: leftPad, right: rightPad, bottom: effectiveBottomPad }}>
          {wTicks.map((t) => (
            <div
              key={t}
              className="absolute left-0 right-0 border-t border-surface-border/30"
              style={{ top: `${(1 - t / maxWatts) * 100}%` }}
            />
          ))}
          {n >= 2 && maxAmps > 0 && (
            <svg
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              preserveAspectRatio="none"
              viewBox="0 0 100 100"
            >
              <polyline
                points={linePath}
                fill="none"
                stroke={lineColor}
                strokeWidth="1"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
          )}
          <div className="flex absolute inset-0 gap-[2px]">
            {displayBars.map((b, i) => {
              const barH = (b.peakWatts / maxWatts) * 100;
              const isZero = b.peakWatts === 0;
              return (
                <div key={i} className="flex-1 relative" style={{ height: "100%" }}>
                  <div
                    className="absolute left-[15%] right-[15%] rounded-t-md"
                    style={{
                      bottom: 0,
                      height: `${Math.max(barH, 0.5)}%`,
                      background: isZero ? "color-mix(in srgb, var(--color-warm) 20%, transparent)" : "var(--color-warm)",
                    }}
                  />
                  <span
                    className="absolute text-[10px] text-ink-muted whitespace-nowrap"
                    style={{
                      bottom: isDateLabel ? -28 : -20,
                      left: "50%",
                      transform: "translateX(-50%)",
                      transformOrigin: "center",
                    }}
                  >
                    {b.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
        <div className="absolute border-t border-surface-border" style={{ left: leftPad, right: rightPad, bottom: effectiveBottomPad }} />
      </div>
      <div className="flex items-center gap-3 mt-1 px-1">
        <div className="flex items-center gap-1.5">
          <div className="w-3 h-2.5 rounded-sm" style={{ background: "var(--color-warm)" }} />
          <span className="text-[9px] font-semibold text-ink-muted">Peak Watts</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="w-4 h-[1px]" style={{ background: lineColor }} />
          <span className="text-[9px] font-semibold text-ink-muted" style={{ color: lineColor }}>Amp Draw</span>
        </div>
      </div>
    </div>
  );
}