const SCORE_COLORS = [
  { min: 80, color: "#16a34a" },
  { min: 60, color: "#ca8a04" },
  { min: 40, color: "#ea580c" },
  { min: 0,  color: "#dc2626" },
];

const BORDER = "#e0dbd0";

export function scoreColor(score: number): string {
  return SCORE_COLORS.find((c) => score >= c.min)?.color ?? "#dc2626";
}

export function scoreLabel(score: number): string {
  const labels: Record<number, string> = { 80: "Excellent", 60: "Good", 40: "Needs Work", 0: "Critical" };
  const found = SCORE_COLORS.find((c) => score >= c.min);
  return found ? labels[found.min] : "Critical";
}

interface Props {
  score: number;
  size?: number;
  stroke?: number;
}

export default function HubScoreRing({ score, size = 72, stroke = 6 }: Props) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = score / 100;
  const color = scoreColor(score);
  return (
    <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={BORDER} strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color}
          strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`}
          style={{ transition: "stroke-dasharray 0.8s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-sm font-black" style={{ color }}>{score}</span>
      </div>
    </div>
  );
}
