/**
 * BatteryCurve — Projected SoC through the day
 *
 * SVG area chart showing battery percentage over 24 hours.
 */

interface Props {
  hourlySoc: number[]; // 48 slots, each 30 min, 0-100%
}

export default function BatteryCurve({ hourlySoc }: Props) {
  const chartHeight = 120;
  const chartWidth = 100;

  if (hourlySoc.length === 0) {
    return (
      <div className="h-[120px] flex items-center justify-center">
        <p className="text-[11px]" style={{ color: "var(--color-ink-faint)" }}>
          Add battery info to see SoC projection
        </p>
      </div>
    );
  }

  // Build SVG path
  const stepX = chartWidth / (hourlySoc.length - 1 || 1);
  const points = hourlySoc.map((soc, i) => {
    const x = i * stepX;
    const y = chartHeight * (1 - soc / 100);
    return { x, y, soc };
  });

  const areaPath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ")
    + ` L ${chartWidth.toFixed(1)} ${chartHeight} L 0 ${chartHeight} Z`;

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const currentSoc = hourlySoc[hourlySoc.length - 1]?.toFixed(0) ?? "0";

  return (
    <div className="w-full relative" style={{ height: chartHeight + 24 }}>
      <svg viewBox={`0 0 ${chartWidth} ${chartHeight + 24}`} className="w-full h-full">
        {/* Grid lines */}
        {[0.25, 0.5, 0.75].map((pct) => (
          <line
            key={pct}
            x1={0}
            y1={chartHeight * (1 - pct)}
            x2={chartWidth}
            y2={chartHeight * (1 - pct)}
            stroke="color-mix(in srgb, #0000.06)"
            strokeWidth={0.2}
          />
        ))}

        {/* 20% warning zone */}
        <rect
          x={0}
          y={chartHeight * 0.8}
          width={chartWidth}
          height={chartHeight * 0.2}
          fill="#ef4444"
          opacity={0.06}
        />
        <line
          x1={0}
          y1={chartHeight * 0.8}
          x2={chartWidth}
          y2={chartHeight * 0.8}
          stroke="#ef4444"
          strokeWidth={0.3}
          strokeDasharray="1 1"
        />
        <text x={2} y={chartHeight * 0.8 - 1} fontSize={2.5} fill="#ef4444" fontWeight="bold">
          20% (low)
        </text>

        {/* Area fill */}
        <path d={areaPath} fill="rgba(34,197,94,0.12)" />

        {/* Line */}
        <path
          d={linePath}
          fill="none"
          stroke="#22c55e"
          strokeWidth={0.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Data points */}
        {points
          .filter((_, i) => i % 6 === 0)
          .map((p, i) => (
            <circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={0.8}
              fill="#22c55e"
            />
          ))}

        {/* X axis labels */}
        {[0, 6, 12, 18, 24].map((h) => (
          <text
            key={h}
            x={(h / 24) * chartWidth}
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

      {/* Current SoC badge */}
      <div
        className="absolute top-2 right-2 px-2 py-1 rounded-lg text-[10px] font-bold"
        style={{
          background: "rgba(34,197,94,0.1)",
          color: "#22c55e",
        }}
      >
        End: {currentSoc}%
      </div>
    </div>
  );
}