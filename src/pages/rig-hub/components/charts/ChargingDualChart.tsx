import { useMemo } from "react";
import type { ChargingBar } from "./types";
import { getDisplayName, niceMax, getLabelSkip } from "./utils";

const CHARGING_DEVICE_COLORS = [
  "var(--color-accent)",
  "var(--color-warning)",
  "var(--color-cool)",
  "var(--color-primary)",
  "var(--color-secondary)",
  "var(--color-success)",
];

export function ChargingDualChart({ bars, height, hiddenDevices, onToggleDevice, viewMode }: {
  bars: ChargingBar[]; height: number; hiddenDevices: Set<string>; onToggleDevice: (name: string) => void; viewMode: "stacked" | "clustered";
}) {
  const allDevices = new Set<string>();
  for (const b of bars) for (const d of b.devices) allDevices.add(d.name);
  const deviceNames = Array.from(allDevices);

  const visibleMaxWh = Math.max(
    ...bars.map(b => b.devices.filter(d => !hiddenDevices.has(d.name)).reduce((s, d) => s + d.wh, 0)),
    0.01
  );
  const maxWh = niceMax(visibleMaxWh);
  const maxPeakW = niceMax(Math.max(...bars.map(b => b.totalPeakWatts), 0.01));

  const skip = getLabelSkip(bars.length);
  const leftPad = 36;
  const rightPad = 24;
  const bottomPad = 28;
  const legendH = 32;
  const chartH = height - legendH;

  const wTicks = [maxWh, Math.round(maxWh * 0.66 * 10) / 10, Math.round(maxWh * 0.33 * 10) / 10, 0];
  const pTicks = [maxPeakW, Math.round(maxPeakW * 0.66 * 10) / 10, Math.round(maxPeakW * 0.33 * 10) / 10, 0];

  const n = bars.length;
  const linePoints = bars.map((b, i) => ({
    xPct: n > 1 ? (i + 0.5) / n : 0.5,
    yPct: maxPeakW > 0 ? 1 - (b.totalPeakWatts / maxPeakW) : 1,
  }));
  const linePath = linePoints.map(p => `${p.xPct * 100},${p.yPct * 100}`).join(" ");
  const lineColor = "var(--color-build)";

  const isDateLabel = bars.length > 0 ? /[a-zA-Z]/.test(bars[0]!.label) : false;

  return (
    <div className="flex flex-col select-none" style={{ height }}>
      <div className="relative" style={{ height: chartH, width: "100%" }}>
        <div className="absolute left-0 pointer-events-none" style={{ top: 0, bottom: bottomPad, width: leftPad }}>
          {wTicks.map((t, i) => (
            <span
              key={i}
              className="absolute text-[10px] text-ink-muted text-right leading-none"
              style={{ top: `${(1 - t / maxWh) * 100}%`, right: 4, transform: "translateY(-50%)" }}
            >
              {t >= 1000 ? `${(t / 1000).toFixed(1)}k` : Math.round(t)}Wh
            </span>
          ))}
        </div>
        <div className="absolute right-0 pointer-events-none" style={{ top: 0, bottom: bottomPad, width: rightPad }}>
          {pTicks.map((t, i) => (
            <span
              key={i}
              className="absolute text-[10px] text-left leading-none"
              style={{ top: `${(1 - t / maxPeakW) * 100}%`, left: 4, transform: "translateY(-50%)", color: lineColor }}
            >
              {Math.round(t)}W
            </span>
          ))}
        </div>
        <div className="absolute top-0" style={{ left: leftPad, right: rightPad, bottom: bottomPad }}>
          {wTicks.map((t) => (
            <div
              key={t}
              className="absolute left-0 right-0 border-t border-surface-border/30"
              style={{ top: `${(1 - t / maxWh) * 100}%` }}
            />
          ))}
          {n >= 2 && maxPeakW > 0 && (
            <svg
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              preserveAspectRatio="none"
              viewBox="0 0 100 100"
            >
              <polyline
                points={linePath}
                fill="none"
                stroke={lineColor}
                strokeWidth="1.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
          )}
          <div className="flex absolute inset-0 gap-[2px]">
            {bars.map((b, bi) => {
              const visibleDevices = b.devices.filter(d => !hiddenDevices.has(d.name));
              const isStacked = viewMode === "stacked";

              return (
                <div key={bi} className="flex-1 relative" style={{ height: "100%" }}>
                  {isStacked ? (
                    (() => {
                      let accum = 0;
                      return visibleDevices.map((d, di) => {
                        const segH = (d.wh / maxWh) * 100;
                        const bottomPct = (accum / maxWh) * 100;
                        accum += d.wh;
                        const deviceIdx = deviceNames.indexOf(d.name);
                        return (
                          <div
                            key={di}
                            className="absolute left-[10%] right-[10%]"
                            style={{
                              bottom: `${bottomPct}%`,
                              height: `${Math.max(segH, 0.5)}%`,
                              background: CHARGING_DEVICE_COLORS[deviceIdx % CHARGING_DEVICE_COLORS.length],
                              borderRadius: di === visibleDevices.length - 1 ? "4px 4px 0 0" : undefined,
                            }}
                            title={`${d.name}: ${d.wh}Wh (peak ${d.peakWatts}W)`}
                          />
                        );
                      });
                    })()
                  ) : (
                    <div className="flex items-end justify-center gap-px h-full px-[5%]">
                      {visibleDevices.map((d, di) => {
                        const barH = (d.wh / maxWh) * 100;
                        const deviceIdx = deviceNames.indexOf(d.name);
                        return (
                          <div
                            key={di}
                            className="flex-1 rounded-t-sm"
                            style={{
                              height: `${Math.max(barH, 0.5)}%`,
                              background: CHARGING_DEVICE_COLORS[deviceIdx % CHARGING_DEVICE_COLORS.length],
                              minHeight: barH > 0 ? 2 : 0,
                            }}
                            title={`${d.name}: ${d.wh}Wh (peak ${d.peakWatts}W)`}
                          />
                        );
                      })}
                    </div>
                  )}
                  {bi % skip === 0 && (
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
        <div className="absolute border-t border-surface-border" style={{ left: leftPad, right: rightPad, bottom: bottomPad }} />
      </div>
      <div className="flex items-center justify-between mt-1">
        <div className="flex flex-wrap gap-2">
          {deviceNames.map((name, i) => (
            <button
              key={name}
              onClick={() => onToggleDevice(name)}
              className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap transition-opacity border border-surface-border bg-surface-subtle text-ink ${hiddenDevices.has(name) ? "opacity-35" : ""}`}
            >
              <div className="w-2 h-2 rounded-sm flex-shrink-0" style={{ background: CHARGING_DEVICE_COLORS[i % CHARGING_DEVICE_COLORS.length] }} />
              {getDisplayName(name)}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 p-0.5 rounded-md bg-surface-subtle border border-surface-border flex-shrink-0">
          <button
            onClick={() => onToggleDevice('__viewMode_stacked__')}
            className={`px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer whitespace-nowrap ${viewMode === "stacked" ? "bg-surface-muted text-ink" : "text-ink-muted"}`}
          >
            <i className="ri-stack-line text-[8px] mr-0.5" />Stacked
          </button>
          <button
            onClick={() => onToggleDevice('__viewMode_clustered__')}
            className={`px-2 py-0.5 rounded text-[9px] font-bold cursor-pointer whitespace-nowrap ${viewMode === "clustered" ? "bg-surface-muted text-ink" : "text-ink-muted"}`}
          >
            <i className="ri-bar-chart-grouped-line text-[8px] mr-0.5" />Clustered
          </button>
        </div>
      </div>
    </div>
  );
}