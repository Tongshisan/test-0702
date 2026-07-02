import { type ComponentResult } from "@/hooks/useComponentSearch";

interface Props {
  item: ComponentResult;
  inventorySummary?: {
    batteryTargetAh?: number;
    targetBatteryAh?: number;
    solarTargetW?: number;
    targetSolarW?: number;
    peakLoadW?: number;
  };
  capColor?: string;
}

export default function SizeBadge({ item, inventorySummary, capColor = "var(--color-learn)" }: Props) {
  const caps = item.capabilities ?? [];

  // Battery: show multi-unit math
  const batteryTarget = inventorySummary?.batteryTargetAh ?? inventorySummary?.targetBatteryAh;
  if (batteryTarget && batteryTarget > 0 && caps.includes("battery_storage") && item.capacity_ah) {
    const cap = item.capacity_ah;
    const combos: Array<{ n: number; total: number }> = [];
    for (let n = 1; n <= 4; n++) {
      const total = cap * n;
      const ratio = total / batteryTarget;
      if (ratio >= 0.7 && ratio <= 2.0) {
        combos.push({ n, total });
      }
    }
    if (combos.length === 0) return null;

    return (
      <div className="flex items-center gap-1 flex-wrap">
        {combos.slice(0, 2).map((c) => {
          const isTarget = c.total >= batteryTarget * 0.9 && c.total <= batteryTarget * 1.3;
          return (
            <span
              key={c.n}
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: isTarget ? `${capColor}15` : "var(--color-surface-muted)",
                color: isTarget ? capColor : "var(--color-ink-faint)",
              }}
            >
              {c.n}× = {c.total}Ah{isTarget ? " (target)" : ""}
            </span>
          );
        })}
      </div>
    );
  }

  // Solar: show multi-panel math
  const solarTarget = inventorySummary?.solarTargetW ?? inventorySummary?.targetSolarW;
  if (solarTarget && solarTarget > 0 && caps.includes("solar_generation")) {
    const w = item.continuous_watts ?? item.watt_peak_wp ?? 0;
    if (w <= 0) return null;
    const combos: Array<{ n: number; total: number }> = [];
    for (let n = 1; n <= 6; n++) {
      const total = w * n;
      const ratio = total / solarTarget;
      if (ratio >= 0.6 && ratio <= 2.0) {
        combos.push({ n, total });
      }
    }
    if (combos.length === 0) return null;

    return (
      <div className="flex items-center gap-1 flex-wrap">
        {combos.slice(0, 2).map((c) => {
          const isTarget = c.total >= solarTarget * 0.85 && c.total <= solarTarget * 1.3;
          return (
            <span
              key={c.n}
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: isTarget ? `${capColor}15` : "var(--color-surface-muted)",
                color: isTarget ? capColor : "var(--color-ink-faint)",
              }}
            >
              {c.n}× = {c.total}W{isTarget ? " (target)" : ""}
            </span>
          );
        })}
      </div>
    );
  }

  // Inverter: show coverage
  if (inventorySummary?.peakLoadW && caps.includes("ac_inversion") && item.continuous_watts) {
    const invW = item.continuous_watts;
    const peak = inventorySummary.peakLoadW;
    const ratio = invW / peak;
    let label: string;
    let color: string;
    if (ratio >= 1.5) { label = "Plenty of headroom"; color = "var(--color-success)"; }
    else if (ratio >= 1.0) { label = "Covers your peak load"; color = "var(--color-learn)"; }
    else if (ratio >= 0.7) { label = "Tight fit"; color = "var(--color-warning)"; }
    else { return null; }

    return (
      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: `${color}12`, color }}>
        {label}
      </span>
    );
  }

  return null;
}