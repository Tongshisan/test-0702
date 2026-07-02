interface Props {
  value: number; // 0–100
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  sublabel?: string;
  showPercent?: boolean;
}

export default function ProgressRing({
  value,
  size = 56,
  strokeWidth = 4,
  color,
  trackColor,
  label,
  sublabel,
  showPercent = true,
}: Props) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, value)) / 100) * circumference;

  // Fall back to CSS vars when no explicit colour passed
  const strokeColor = color ?? "var(--color-learn)";
  const trackStroke = trackColor ?? "var(--color-learn-10, #e0dbd0)";

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={trackStroke}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            style={{ transition: "stroke-dashoffset 0.6s ease" }}
          />
        </svg>
        {showPercent && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[10px] font-black" style={{ color: strokeColor }}>{Math.round(value)}%</span>
          </div>
        )}
      </div>
      {label && <p className="text-[10px] font-semibold text-center text-ink-muted">{label}</p>}
      {sublabel && <p className="text-[9px] text-center text-ink-faint">{sublabel}</p>}
    </div>
  );
}
