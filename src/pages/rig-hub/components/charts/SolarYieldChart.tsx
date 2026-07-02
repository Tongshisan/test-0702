import { useMemo } from "react";
import type { SolarYieldBar } from "./types";
import { computeTicks } from "./utils";

function formatWhValue(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1000) return `${(v / 1000).toFixed(1)}kWh`;
  return `${Math.round(v)}Wh`;
}

export function SolarYieldChart({
  bars,
  height = 340,
}: {
  bars: SolarYieldBar[];
  height?: number;
}) {
  const leftPad = 44;
  const rightPad = 16;
  const bottomPad = 28;
  const topPad = 12;
  const titleH = 28;
  const chartH = height - titleH - topPad - bottomPad;

  // Axis
  const { max: maxVal, ticks: yTicks } = useMemo(() => {
    const max = Math.max(
      ...bars.map((b) => b.solarWh + b.alternatorWh + b.shoreWh),
      1
    );
    return computeTicks(max);
  }, [bars]);

  // Summary stats
  const totalSolar = bars.reduce((s, b) => s + b.solarWh, 0);
  const totalAlt = bars.reduce((s, b) => s + b.alternatorWh, 0);
  const totalShore = bars.reduce((s, b) => s + b.shoreWh, 0);
  const totalAll = totalSolar + totalAlt + totalShore;
  const dayCount = bars.length;

  const hasAlt = totalAlt > 0;
  const hasShore = totalShore > 0;

  // X-axis label skip
  const maxLabels = Math.min(14, Math.max(7, bars.length));
  const labelSkip = Math.max(1, Math.ceil(bars.length / maxLabels));

  return (
    <div className="select-none" style={{ height, width: "100%" }}>
      {/* Title */}
      <div className="flex items-center gap-2 px-1" style={{ height: titleH }}>
        <span className="text-[11px] font-black text-ink">Solar Yield</span>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="rounded-lg px-3 py-2 bg-surface-subtle border border-surface-border">
          <div className="text-[8px] font-bold uppercase tracking-wider text-ink-faint mb-0.5">
            Running Days
          </div>
          <div className="text-base font-black tabular-nums text-ink">{dayCount}</div>
          <div className="text-[8px] font-semibold text-ink-muted">with solar data</div>
        </div>
        <div className="rounded-lg px-3 py-2 bg-surface-subtle border border-surface-border">
          <div className="text-[8px] font-bold uppercase tracking-wider text-ink-faint mb-0.5">
            Total Generation
          </div>
          <div
            className="text-base font-black tabular-nums"
            style={{ color: "var(--color-accent)" }}
          >
            {formatWhValue(totalSolar)}
          </div>
          <div className="text-[8px] font-semibold text-ink-muted">solar yield</div>
        </div>
        <div className="rounded-lg px-3 py-2 bg-surface-subtle border border-surface-border">
          <div className="text-[8px] font-bold uppercase tracking-wider text-ink-faint mb-0.5">
            Total Charge
          </div>
          <div className="text-base font-black tabular-nums text-ink">
            {formatWhValue(totalAll)}
          </div>
          <div className="text-[8px] font-semibold text-ink-muted">all sources</div>
        </div>
      </div>

      {/* Chart */}
      <div className="relative" style={{ height: chartH + topPad + bottomPad, width: "100%" }}>
        {/* Left axis */}
        <div
          className="absolute left-0 pointer-events-none"
          style={{ top: topPad, bottom: bottomPad, width: leftPad }}
        >
          {yTicks.map((t, i) => (
            <span
              key={i}
              className="absolute text-[9px] text-ink-muted text-right leading-none block"
              style={{
                top: `${(1 - t / maxVal) * 100}%`,
                right: 4,
                transform: "translateY(-50%)",
              }}
            >
              {formatWhValue(t)}
            </span>
          ))}
        </div>

        {/* Plot area */}
        <div
          className="absolute"
          style={{ left: leftPad, right: rightPad, top: topPad, bottom: bottomPad }}
        >
          {/* Grid lines */}
          {yTicks.map((t) => (
            <div
              key={t}
              className="absolute left-0 right-0 border-t border-foreground-200/15"
              style={{ top: `${(1 - t / maxVal) * 100}%` }}
            />
          ))}

          {/* Bars */}
          <div className="flex absolute inset-0 gap-[2px]">
            {bars.map((b, i) => {
              const solarH = (b.solarWh / maxVal) * 100;
              const altH = (b.alternatorWh / maxVal) * 100;
              const shoreH = (b.shoreWh / maxVal) * 100;
              const totalH = Math.min(solarH + altH + shoreH, 100);

              return (
                <div key={i} className="flex-1 relative" style={{ height: "100%" }}>
                  {/* Stacked bar from bottom */}
                  <div
                    className="absolute bottom-0 left-0 right-0 flex flex-col-reverse"
                    style={{
                      height: `${Math.max(totalH, 0.5)}%`,
                      minHeight: totalH > 0 ? 3 : 0,
                    }}
                  >
                    {/* Shore (top segment) */}
                    {shoreH > 0.3 && (
                      <div
                        className="w-full flex-shrink-0"
                        style={{
                          height: `${Math.max(shoreH, 1)}%`,
                          background: "var(--color-cool)",
                          borderRadius:
                            solarH < 0.3 && altH < 0.3
                              ? "3px 3px 0 0"
                              : "0",
                        }}
                        title={`Shore: ${Math.round(b.shoreWh)}Wh`}
                      />
                    )}
                    {/* Alternator (middle) */}
                    {altH > 0.3 && (
                      <div
                        className="w-full flex-shrink-0"
                        style={{
                          height: `${Math.max(altH, 1)}%`,
                          background: "var(--color-warning)",
                          borderRadius:
                            solarH < 0.3 ? "3px 3px 0 0" : "0",
                        }}
                        title={`Alternator: ${Math.round(b.alternatorWh)}Wh`}
                      />
                    )}
                    {/* Solar (bottom) */}
                    {solarH > 0.3 && (
                      <div
                        className="w-full flex-shrink-0 rounded-t-sm"
                        style={{
                          height: `${Math.max(solarH, 1)}%`,
                          background: "var(--color-accent)",
                        }}
                        title={`Solar: ${Math.round(b.solarWh)}Wh`}
                      />
                    )}
                  </div>

                  {/* X label */}
                  {i % labelSkip === 0 && (
                    <span
                      className="absolute text-[9px] text-ink-faint whitespace-nowrap"
                      style={{
                        bottom: -22,
                        left: "50%",
                        transform: "translateX(-50%)",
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

        {/* Bottom axis line */}
        <div
          className="absolute border-t border-surface-border"
          style={{ left: leftPad, right: rightPad, bottom: bottomPad }}
        />
      </div>

      {/* Legend */}
      <div className="flex items-center justify-center gap-4 mt-3">
        <div className="flex items-center gap-1.5">
          <div
            className="w-2.5 h-2.5 rounded-sm"
            style={{ background: "var(--color-accent)" }}
          />
          <span className="text-[9px] font-semibold text-ink-muted">
            Solar Panels
          </span>
        </div>
        {hasAlt && (
          <div className="flex items-center gap-1.5">
            <div
              className="w-2.5 h-2.5 rounded-sm"
              style={{ background: "var(--color-warning)" }}
            />
            <span className="text-[9px] font-semibold text-ink-muted">
              Engine/Portable
            </span>
          </div>
        )}
        {hasShore && (
          <div className="flex items-center gap-1.5">
            <div
              className="w-2.5 h-2.5 rounded-sm"
              style={{ background: "var(--color-cool)" }}
            />
            <span className="text-[9px] font-semibold text-ink-muted">Shore</span>
          </div>
        )}
      </div>
    </div>
  );
}