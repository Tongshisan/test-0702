/**
 * PowerEnvelope — Hourly total draw vs inverter limit
 *
 * SVG bar chart: 48 half-hour slots. Bars go red when they exceed the limit.
 */

interface Props {
  hourlyPower: number[]; // 48 slots, each 30 min
  inverterLimit: number;
}

export default function PowerEnvelope({ hourlyPower, inverterLimit }: Props) {
  const maxVal = Math.max(
    inverterLimit * 1.2,
    ...hourlyPower,
    100
  );

  const barWidth = 100 / hourlyPower.length;
  const chartHeight = 120;

  return (
    <div className="w-full" style={{ height: chartHeight + 24 }}>
      <svg viewBox={`0 0 100 ${chartHeight + 24}`} className="w-full h-full">
        {/* Grid lines */}
        {[0.25, 0.5, 0.75].map((pct) => (
          <line
            key={pct}
            x1={0}
            y1={chartHeight * (1 - pct)}
            x2={100}
            y2={chartHeight * (1 - pct)}
            stroke="color-mix(in srgb, #0000.06)"
            strokeWidth={0.2}
          />
        ))}

        {/* Inverter limit line */}
        {inverterLimit > 0 && (
          <>
            <line
              x1={0}
              y1={chartHeight * (1 - inverterLimit / maxVal)}
              x2={100}
              y2={chartHeight * (1 - inverterLimit / maxVal)}
              stroke="#ef4444"
              strokeWidth={0.3}
              strokeDasharray="1 1"
            />
            <text
              x={98}
              y={chartHeight * (1 - inverterLimit / maxVal) - 1}
              fontSize={2.5}
              fill="#ef4444"
              textAnchor="end"
              fontWeight="bold"
            >
              {inverterLimit.toLocaleString()}W
            </text>
          </>
        )}

        {/* Bars */}
        {hourlyPower.map((power, i) => {
          const h = (power / maxVal) * chartHeight;
          const exceeds = inverterLimit > 0 && power > inverterLimit;
          const x = i * barWidth;
          const y = chartHeight - h;

          return (
            <rect
              key={i}
              x={x + 0.3}
              y={y}
              width={barWidth - 0.6}
              height={h}
              rx={0.5}
              fill={exceeds ? "#ef4444" : "#22c55e"}
              opacity={exceeds ? 0.85 : 0.6}
            />
          );
        })}

        {/* X axis labels */}
        {[0, 6, 12, 18, 24].map((h) => (
          <text
            key={h}
            x={(h / 24) * 100}
            y={chartHeight + 5}
            fontSize={2.5}
            fill="var(--color-ink-faint)"
            textAnchor="middle"
            fontWeight="600"
          >
            {h === 0 ? "12AM" : h === 12 ? "12PM" : h === 24 ? "" : `${h % 12 === 0 ? 12 : h % 12}${h >= 12 ? "PM" : "AM"}`}
          </text>
        ))}
      </svg>
    </div>
  );
}