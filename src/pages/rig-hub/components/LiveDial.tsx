/**
 * LiveDial — Semicircular State of Charge gauge matching the daily dashboard
 * BatteryNodeCard aesthetic. 7 traffic-light segments, pivoting needle,
 * and compact stats grid. Used in RigCard when a live API connection is active.
 */

interface Props {
  soc: number;         // 0–100
  voltage: number | null;
  size?: number;       // bounding box width in px (default 110)
}

/* 7 bright traffic-light bands — matches BatteryNodeCard / SocGauge palette */
const SEGMENTS = [
  { start: 0, end: 14.3, color: "#e53e3e" },       // vivid red
  { start: 14.3, end: 28.6, color: "#ed8936" },    // vivid orange
  { start: 28.6, end: 42.9, color: "#ecc94b" },    // vivid amber/yellow
  { start: 42.9, end: 57.1, color: "#d6e040" },    // yellow-lime
  { start: 57.1, end: 71.4, color: "#9ae56e" },    // bright lime
  { start: 71.4, end: 85.7, color: "#68d98e" },    // spring green
  { start: 85.7, end: 100, color: "#38b277" },     // vivid green
];

const VIEWBOX_W = 200;
const VIEWBOX_H = 106;
const CX = VIEWBOX_W / 2;
const CY = VIEWBOX_H - 2;
const R = 88;
const STROKE_W = 14;
const INNER_R = R - STROKE_W / 2;
const GAP_DEG = 2.5;
const GAP_RAD = (GAP_DEG / 180) * Math.PI;

function arcPath(startPct: number, endPct: number, gapStart: number, gapEnd: number): string {
  const startAngle = Math.PI - (startPct / 100) * Math.PI + gapStart;
  const endAngle = Math.PI - (endPct / 100) * Math.PI - gapEnd;
  const x1 = CX + INNER_R * Math.cos(startAngle);
  const y1 = CY - INNER_R * Math.sin(startAngle);
  const x2 = CX + INNER_R * Math.cos(endAngle);
  const y2 = CY - INNER_R * Math.sin(endAngle);
  return `M ${x1},${y1} A ${INNER_R},${INNER_R} 0 0,1 ${x2},${y2}`;
}

function socColor(soc: number): string {
  if (soc >= 70) return "var(--color-success)";
  if (soc >= 40) return "var(--color-warning)";
  return "var(--color-danger)";
}

export default function LiveDial({ soc, voltage, size = 110 }: Props) {
  const clamped = Math.max(0, Math.min(100, soc));
  const color = socColor(clamped);

  const needleAngle = Math.PI - (clamped / 100) * Math.PI;
  const needleLen = INNER_R - 8;
  const needleX = CX + needleLen * Math.cos(needleAngle);
  const needleY = CY - needleLen * Math.sin(needleAngle);

  const aspectH = (VIEWBOX_H / VIEWBOX_W) * size;

  return (
    <div
      className="flex flex-col items-center flex-shrink-0"
      style={{ width: size }}
      title={`Live SOC: ${clamped.toFixed(1)}% · ${voltage != null ? `${voltage.toFixed(2)}V` : '--'}`}
    >
      <svg
        width={size}
        height={aspectH}
        viewBox={`0 0 ${VIEWBOX_W} ${VIEWBOX_H}`}
      >
        {/* Background track */}
        <path
          d={`M ${CX - R},${CY} A ${R},${R} 0 0,1 ${CX + R},${CY}`}
          fill="none"
          stroke="color-mix(in srgb, var(--color-ink) 8%, transparent)"
          strokeWidth={STROKE_W}
          strokeLinecap="round"
        />
        {/* 7 segments */}
        {SEGMENTS.map((seg, i) => {
          const gs = i === 0 ? 0 : GAP_RAD / 2;
          const ge = i === SEGMENTS.length - 1 ? 0 : GAP_RAD / 2;
          return (
            <path
              key={seg.start}
              d={arcPath(seg.start, seg.end, gs, ge)}
              fill="none"
              stroke={seg.color}
              strokeWidth={STROKE_W - 2}
              strokeLinecap="round"
            />
          );
        })}
        {/* Ticks */}
        {[0, 20, 40, 60, 80, 100].map((pct) => {
          const a = Math.PI - (pct / 100) * Math.PI;
          const tx1 = CX + (INNER_R + 5) * Math.cos(a);
          const ty1 = CY - (INNER_R + 5) * Math.sin(a);
          const tx2 = CX + (INNER_R + 11) * Math.cos(a);
          const ty2 = CY - (INNER_R + 11) * Math.sin(a);
          return (
            <line key={pct} x1={tx1} y1={ty1} x2={tx2} y2={ty2}
              stroke="var(--color-ink-muted)" strokeWidth={1.5} />
          );
        })}
        {/* Needle */}
        <line x1={CX} y1={CY} x2={needleX} y2={needleY}
          stroke="var(--color-ink)" strokeWidth={2.5} strokeLinecap="round" />
        {/* Pivot */}
        <circle cx={CX} cy={CY} r={5} fill="var(--color-ink)" />
        <circle cx={CX} cy={CY} r={2.5} fill="var(--color-card)" />
      </svg>

      {/* Stats grid — SOC + Voltage */}
      <div className="grid grid-cols-2 gap-x-2 mt-0.5 w-full px-1">
        <div className="text-center">
          <p className="text-[9px] font-medium" style={{ color: "var(--color-ink-faint)" }}>SOC</p>
          <p className="text-[13px] font-extrabold leading-tight" style={{ color }}>{clamped.toFixed(1)}%</p>
        </div>
        <div className="text-center">
          <p className="text-[9px] font-medium" style={{ color: "var(--color-ink-faint)" }}>Voltage</p>
          <p className="text-[13px] font-extrabold leading-tight" style={{ color: "var(--color-ink)" }}>
            {voltage != null ? `${voltage.toFixed(2)}V` : '--'}
          </p>
        </div>
      </div>
    </div>
  );
}