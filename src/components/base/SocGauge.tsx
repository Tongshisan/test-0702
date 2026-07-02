import { useState, useEffect, useRef } from "react";

interface Props {
  value: number; // 0-100
  size?: "sm" | "md" | "lg" | "xl";
  showLabel?: boolean;
  label?: string;
  isCharging?: boolean;
  animate?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: { w: 80, stroke: 6, fontSize: 20, labelSize: 9 },
  md: { w: 140, stroke: 10, fontSize: 32, labelSize: 11 },
  lg: { w: 180, stroke: 14, fontSize: 42, labelSize: 12 },
  xl: { w: 220, stroke: 16, fontSize: 52, labelSize: 13 },
};

/* Traffic-light colour bands across the arc — 7 distinct bright segments matching reference */
const BANDS = [
  { start: 0, end: 14.3, color: "#e53e3e", label: "critical" },      // vivid red
  { start: 14.3, end: 28.6, color: "#ed8936", label: "very-low" },   // vivid orange
  { start: 28.6, end: 42.9, color: "#ecc94b", label: "low" },        // vivid amber/yellow
  { start: 42.9, end: 57.1, color: "#d6e040", label: "moderate" },   // yellow-lime
  { start: 57.1, end: 71.4, color: "#9ae56e", label: "fair" },       // bright lime
  { start: 71.4, end: 85.7, color: "#68d98e", label: "good" },        // spring green
  { start: 85.7, end: 100, color: "#38b277", label: "excellent" },  // vivid green
];

function getActiveBand(soc: number) {
  return BANDS.find((b) => soc >= b.start && soc < b.end) ?? BANDS[BANDS.length - 1];
}

function useCountUp(target: number, duration = 1500, start = 0) {
  const [value, setValue] = useState(start);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number | null>(null);

  useEffect(() => {
    startTimeRef.current = null;
    const animate = (timestamp: number) => {
      if (!startTimeRef.current) startTimeRef.current = timestamp;
      const elapsed = timestamp - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(start + (target - start) * eased));
      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      }
    };
    rafRef.current = requestAnimationFrame(animate);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration, start]);

  return value;
}

export default function SocGauge({
  value,
  size = "md",
  showLabel = true,
  label = "SOC",
  isCharging = false,
  animate = true,
  className = "",
}: Props) {
  const [animatedValue, setAnimatedValue] = useState(animate ? 0 : value);
  const [mounted, setMounted] = useState(false);
  const s = SIZE_MAP[size];
  const activeBand = getActiveBand(value);
  const bgColor = `${activeBand.color}14`; // ~8% opacity hex
  const radius = (s.w - s.stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  const countUpValue = useCountUp(value, 1500, 0);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), 50);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!animate) {
      setAnimatedValue(value);
      return;
    }
    const duration = 1500;
    const startTime = performance.now();
    const startValue = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setAnimatedValue(startValue + (value - startValue) * eased);
      if (progress < 1) {
        requestAnimationFrame(tick);
      }
    };
    requestAnimationFrame(tick);
  }, [value, animate]);

  // Build visible fill segments for each band
  const fillSegments = BANDS.map((band) => {
    const visibleStart = Math.max(band.start, 0);
    const visibleEnd = Math.min(band.end, animatedValue);
    if (visibleEnd <= visibleStart) return null;

    const segLen = ((visibleEnd - visibleStart) / 100) * circumference;
    const segOffset = circumference - (visibleStart / 100) * circumference;
    const isLast = animatedValue >= band.start && animatedValue < band.end;
    return { band, segLen, segOffset, isLast };
  }).filter(Boolean);

  return (
    <div className={`relative inline-flex flex-col items-center ${className}`}>
      <div
        className="relative rounded-full"
        style={{
          width: s.w,
          height: s.w,
          background: bgColor,
          boxShadow: isCharging
            ? `0 0 30px ${activeBand.color}30, 0 0 60px ${activeBand.color}15`
            : mounted
              ? `0 0 20px ${activeBand.color}15`
              : "none",
          transition: "box-shadow 0.8s ease-out",
        }}
      >
        <svg
          width={s.w}
          height={s.w}
          viewBox={`0 0 ${s.w} ${s.w}`}
          className="transform -rotate-90"
        >
          {/* Background track bands */}
          {BANDS.map((band) => {
            const segLen = ((band.end - band.start) / 100) * circumference;
            const segOffset = circumference - (band.start / 100) * circumference;
            return (
              <circle
                key={`bg-${band.start}`}
                cx={s.w / 2}
                cy={s.w / 2}
                r={radius}
                fill="none"
                stroke={band.color}
                strokeWidth={s.stroke}
                opacity={0.18}
                strokeDasharray={`${segLen} ${circumference - segLen}`}
                strokeDashoffset={segOffset}
                strokeLinecap="butt"
              />
            );
          })}

          {/* Animated fill bands */}
          {fillSegments.map((seg) => {
            if (!seg) return null;
            const { band, segLen, segOffset, isLast } = seg;
            return (
              <circle
                key={`fill-${band.start}`}
                cx={s.w / 2}
                cy={s.w / 2}
                r={radius}
                fill="none"
                stroke={band.color}
                strokeWidth={s.stroke}
                strokeLinecap={isLast ? "round" : "butt"}
                strokeDasharray={`${segLen + (isLast ? 0 : 1)} ${circumference - segLen}`}
                strokeDashoffset={segOffset}
                style={{
                  filter: isCharging ? `drop-shadow(0 0 6px ${band.color})` : "none",
                }}
              />
            );
          })}

          {/* Charging pulse ring */}
          {isCharging && (
            <circle
              cx={s.w / 2}
              cy={s.w / 2}
              r={radius + s.stroke / 2 + 4}
              fill="none"
              stroke={activeBand.color}
              strokeWidth={2}
              opacity={0.3}
              className="animate-ping"
              style={{ animationDuration: "2s" }}
            />
          )}
        </svg>

        {/* Center text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="font-black leading-none"
            style={{
              fontSize: s.fontSize,
              color: activeBand.color,
              transition: "color 0.5s ease",
            }}
          >
            {countUpValue}%
          </span>
          {showLabel && (
            <span
              className="font-bold uppercase tracking-wider mt-0.5"
              style={{
                fontSize: s.labelSize,
                color: activeBand.color,
                opacity: 0.6,
              }}
            >
              {label}
            </span>
          )}
        </div>
      </div>

      {/* Charging indicator below */}
      {isCharging && (
        <div
          className="flex items-center gap-1 mt-2 px-2 py-0.5 rounded-full"
          style={{
            background: `${activeBand.color}15`,
            border: `1px solid ${activeBand.color}25`,
          }}
        >
          <div
            className="w-1.5 h-1.5 rounded-full animate-pulse"
            style={{ background: activeBand.color }}
          />
          <span
            className="text-[10px] font-bold"
            style={{ color: activeBand.color }}
          >
            Charging
          </span>
        </div>
      )}
    </div>
  );
}