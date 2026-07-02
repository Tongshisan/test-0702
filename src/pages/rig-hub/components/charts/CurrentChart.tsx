import { useMemo } from "react";
import type { CurrentBar } from "./types";
import { formatCurrentTick, generateSymmetricTicks, getLabelSkip } from "./utils";

export function CurrentChart({ bars, height }: { bars: CurrentBar[]; height: number }) {
  const maxAvgAbs = Math.max(
    ...bars.map((b) => Math.abs(b.value)),
    0.1
  );

  const ticks = generateSymmetricTicks(maxAvgAbs);
  const yMax = ticks[0];
  const yMin = ticks[4];
  const yRange = yMax - yMin;
  const zeroPosPct = ((yMax - 0) / yRange) * 100;

  const skip = getLabelSkip(bars.length);
  const leftPad = 36;
  const rightPad = 8;
  const bottomPad = 20;

  const isDateLabel = bars.length > 0 ? /[a-zA-Z]/.test(bars[0]!.label) : false;
  const effectiveBottomPad = isDateLabel ? 36 : bottomPad;

  const toTopPct = (v: number) => {
    if (yRange === 0) return 50;
    return ((yMax - v) / yRange) * 100;
  };

  const hasGhosts = bars.some(b => b.peakPositive != null || b.peakNegative != null);

  return (
    <div className="relative select-none" style={{ height, width: "100%" }}>
      <div className="absolute left-0 pointer-events-none" style={{ top: 0, bottom: effectiveBottomPad, width: leftPad }}>
        {ticks.map((t, i) => (
          <span
            key={i}
            className="absolute text-[10px] text-ink-muted text-right leading-none"
            style={{ top: `${toTopPct(t)}%`, right: 4, transform: "translateY(-50%)" }}
          >
            {formatCurrentTick(t)}
          </span>
        ))}
      </div>
      <div className="absolute top-0" style={{ left: leftPad, right: rightPad, bottom: effectiveBottomPad }}>
        {ticks.map((t) => (
          <div
            key={t}
            className={`absolute left-0 right-0 ${t === 0 ? "border-t-2 border-foreground-300/30" : "border-t border-foreground-200/15"}`}
            style={{ top: `${toTopPct(t)}%` }}
          />
        ))}
        <div className="flex absolute inset-0 gap-[2px]">
          {bars.map((b, i) => {
            const isPositive = b.value >= 0;
            const absVal = Math.abs(b.value);
            const barHeightPct = Math.min((absVal / yRange) * 100, zeroPosPct);

            return (
              <div key={i} className="flex-1 relative" style={{ height: "100%" }}>
                {hasGhosts && b.peakPositive != null && b.peakPositive > absVal && (
                  <div
                    className="absolute left-[25%] right-[25%] rounded-t-md opacity-25"
                    style={{
                      bottom: `${100 - zeroPosPct}%`,
                      height: `${Math.min((b.peakPositive / yRange) * 100, zeroPosPct)}%`,
                      background: "var(--color-primary)",
                    }}
                  />
                )}
                {hasGhosts && b.peakNegative != null && b.peakNegative < (b.value < 0 ? b.value : 0) && (
                  <div
                    className="absolute left-[25%] right-[25%] rounded-b-md opacity-25"
                    style={{
                      top: `${zeroPosPct}%`,
                      height: `${Math.min((Math.abs(b.peakNegative) / yRange) * 100, zeroPosPct)}%`,
                      background: "var(--color-danger)",
                    }}
                  />
                )}
                {isPositive && absVal > 0.005 && (
                  <div
                    className="absolute left-[15%] right-[15%] rounded-t-md"
                    style={{
                      bottom: `${100 - zeroPosPct}%`,
                      height: `${barHeightPct}%`,
                      background: "var(--color-primary)",
                    }}
                  />
                )}
                {!isPositive && absVal > 0.005 && (
                  <div
                    className="absolute left-[15%] right-[15%] rounded-b-md"
                    style={{
                      top: `${zeroPosPct}%`,
                      height: `${barHeightPct}%`,
                      background: "var(--color-danger)",
                    }}
                  />
                )}
                {i % skip === 0 && (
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
                )}
              </div>
            );
          })}
        </div>
      </div>
      <div className="absolute border-t border-foreground-200/20" style={{ left: leftPad, right: rightPad, bottom: effectiveBottomPad }} />
    </div>
  );
}