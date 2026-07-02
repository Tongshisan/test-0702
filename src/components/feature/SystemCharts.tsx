/**
 * SystemCharts — Historical data visualization for dashboard
 *
 * Shows:
 *   - SOC history sparkline + 7/30 day trend
 *   - Health score history with trend
 *   - Energy balance (generation vs demand) over time
 *
 * Uses simple SVG charts — no heavy charting library needed.
 */

import { useMemo } from "react";
import { usePalette } from "@/hooks/usePalette";

interface SocPoint {
  recorded_at: string;
  soc_pct: number;
}

interface HealthPoint {
  score: number;
  date: string;
}

interface EnergyPoint {
  date: string;
  generationWh: number;
  demandWh: number;
}

interface Props {
  socHistory: SocPoint[];
  healthHistory: HealthPoint[];
  energyHistory: EnergyPoint[];
  currentSoc: number | null;
  currentHealth: number | null;
}

function Sparkline({ data, color, height = 40, fill = false }: {
  data: number[];
  color: string;
  height?: number;
  fill?: boolean;
}) {
  if (data.length < 2) return null;
  const min = Math.min(...data) - 2;
  const max = Math.max(...data) + 2;
  const range = max - min || 1;
  const w = 200;
  const h = height;

  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - ((v - min) / range) * h;
    return `${x},${y}`;
  }).join(" ");

  const fillPts = fill
    ? `${pts} ${w},${h} 0,${h}`
    : pts;

  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="overflow-visible">
      {fill && (
        <polygon points={fillPts} fill={`${color}15`} stroke="none" />
      )}
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={parseFloat(pts.split(" ").pop()!.split(",")[0])}
        cy={parseFloat(pts.split(" ").pop()!.split(",")[1])}
        r="3"
        fill={color}
      />
    </svg>
  );
}

function BarChart({ data, colors, labels }: {
  data: number[][];
  colors: string[];
  labels: string[];
}) {
  if (data.length === 0 || data[0].length === 0) return null;
  const maxVal = Math.max(...data.flat()) || 1;
  const barCount = data[0].length;
  const seriesCount = data.length;
  const w = 200;
  const h = 60;
  const barWidth = (w / barCount) * 0.6;
  const gap = (w / barCount) * 0.4;

  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      {data[0].map((_, i) => {
        const x = i * (w / barCount) + gap / 2;
        return data.map((series, sIdx) => {
          const val = series[i];
          const barH = (val / maxVal) * h * 0.85;
          const barX = x + (sIdx * barWidth) / seriesCount;
          const barW = barWidth / seriesCount - 1;
          return (
            <rect
              key={`${i}-${sIdx}`}
              x={barX}
              y={h - barH}
              width={Math.max(barW, 1)}
              height={barH}
              rx="2"
              fill={colors[sIdx]}
              opacity={0.8}
            />
          );
        });
      })}
    </svg>
  );
}

function ChartCard({
  title,
  icon,
  iconColor,
  value,
  valueColor,
  sublabel,
  children,
}: {
  title: string;
  icon: string;
  iconColor: string;
  value: string;
  valueColor: string;
  sublabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
      <div className="flex items-center gap-2.5 px-4 py-3 border-b" style={{ borderColor: "#f0ece4" }}>
        <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${iconColor}12` }}>
          <i className={`${icon} text-sm`} style={{ color: iconColor }} />
        </div>
        <p className="text-sm font-bold flex-1" style={{ color: "var(--color-ink)" }}>{title}</p>
      </div>
      <div className="p-4">
        <div className="flex items-baseline gap-2 mb-3">
          <span className="text-2xl font-black" style={{ color: valueColor }}>{value}</span>
          <span className="text-xs" style={{ color: "#9aab9d" }}>{sublabel}</span>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function SystemCharts({
  socHistory,
  healthHistory,
  energyHistory,
  currentSoc,
  currentHealth,
}: Props) {
  const palette = usePalette();

  const socScores = useMemo(() => socHistory.map((h) => h.soc_pct), [socHistory]);
  const healthScores = useMemo(() => healthHistory.map((h) => h.score), [healthHistory]);

  const socTrend = useMemo(() => {
    if (socScores.length < 2) return null;
    const first = socScores[0];
    const last = socScores[socScores.length - 1];
    const change = last - first;
    return { change, direction: change > 0 ? "up" : change < 0 ? "down" : "flat" as const };
  }, [socScores]);

  const healthTrend = useMemo(() => {
    if (healthScores.length < 2) return null;
    const first = healthScores[0];
    const last = healthScores[healthScores.length - 1];
    const change = last - first;
    return { change, direction: change > 0 ? "up" : change < 0 ? "down" : "flat" as const };
  }, [healthScores]);

  const energyGen = useMemo(() => energyHistory.map((h) => h.generationWh), [energyHistory]);
  const energyDemand = useMemo(() => energyHistory.map((h) => h.demandWh), [energyHistory]);

  const socColor = currentSoc !== null
    ? currentSoc >= 60 ? "var(--color-success)" : currentSoc >= 30 ? "var(--color-warning)" : "#f43f5e"
    : "#6b7c6e";

  const healthColor = currentHealth !== null
    ? currentHealth >= 80 ? "var(--color-success)" : currentHealth >= 50 ? "var(--color-warning)" : "#b84020"
    : "#6b7c6e";

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* SOC Chart */}
      <ChartCard
        title="Battery SOC"
        icon="ri-battery-2-charge-line"
        iconColor={socColor}
        value={currentSoc !== null ? `${Math.round(currentSoc)}%` : "—"}
        valueColor={socColor}
        sublabel={socHistory.length > 0 ? `${socHistory.length} readings` : "No data yet"}
      >
        {socScores.length >= 2 ? (
          <>
            <div className="mb-2">
              <Sparkline data={socScores} color={socColor} height={50} fill />
            </div>
            {socTrend && (
              <div className="flex items-center gap-1.5">
                <i
                  className={socTrend.direction === "up" ? "ri-arrow-up-line" : socTrend.direction === "down" ? "ri-arrow-down-line" : "ri-subtract-line"}
                  style={{ color: socTrend.change > 0 ? "var(--color-success)" : socTrend.change < 0 ? "var(--color-warning)" : "#a0b0a4" }}
                />
                <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                  {socTrend.change > 0 ? "+" : ""}{socTrend.change}% over {socHistory.length} readings
                </span>
              </div>
            )}
          </>
        ) : (
          <p className="text-xs" style={{ color: "#9aab9d" }}>Check in daily to see your SOC trend</p>
        )}
      </ChartCard>

      {/* Health Score Chart */}
      <ChartCard
        title="System Health"
        icon="ri-heart-pulse-line"
        iconColor={healthColor}
        value={currentHealth !== null ? `${Math.round(currentHealth)}%` : "—"}
        valueColor={healthColor}
        sublabel={healthHistory.length > 0 ? `${healthHistory.length} checks` : "No data yet"}
      >
        {healthScores.length >= 2 ? (
          <>
            <div className="mb-2">
              <Sparkline data={healthScores} color={healthColor} height={50} fill />
            </div>
            {healthTrend && (
              <div className="flex items-center gap-1.5">
                <i
                  className={healthTrend.direction === "up" ? "ri-arrow-up-line" : healthTrend.direction === "down" ? "ri-arrow-down-line" : "ri-subtract-line"}
                  style={{ color: healthTrend.change > 0 ? "var(--color-success)" : healthTrend.change < 0 ? "var(--color-warning)" : "#a0b0a4" }}
                />
                <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                  {healthTrend.change > 0 ? "+" : ""}{healthTrend.change}% over {healthHistory.length} checks
                </span>
              </div>
            )}
          </>
        ) : (
          <p className="text-xs" style={{ color: "#9aab9d" }}>Complete your build to get a health score</p>
        )}
      </ChartCard>

      {/* Energy Balance Chart */}
      <ChartCard
        title="Energy Balance"
        icon="ri-bar-chart-grouped-line"
        iconColor={palette.learn}
        value={energyHistory.length > 0 ? `${energyHistory.length} days` : "—"}
        valueColor={palette.learn}
        sublabel={"Generation vs Demand"}
      >
        {energyGen.length >= 2 ? (
          <>
            <div className="mb-2">
              <BarChart
                data={[energyGen, energyDemand]}
                colors={["var(--color-success)", "var(--color-warning)"]}
                labels={["Generation", "Demand"]}
              />
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-success)" }} />
                <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Generation</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full" style={{ background: "var(--color-warning)" }} />
                <span className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Demand</span>
              </div>
            </div>
          </>
        ) : (
          <p className="text-xs" style={{ color: "#9aab9d" }}>Add loads and solar to see your energy balance</p>
        )}
      </ChartCard>
    </div>
  );
}