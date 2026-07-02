/**
 * AnimatedNumber — smoothly interpolates between numeric values with RAF
 * Usage: <AnimatedNumber value={solarCovPct} suffix="%" duration={500} />
 */

import { useState, useEffect, useRef, useMemo } from "react";

interface Props {
  value: number | string;
  prefix?: string;
  suffix?: string;
  duration?: number;
  decimals?: number;
  className?: string;
  style?: React.CSSProperties;
  formatter?: (v: number) => string;
}

function isNumeric(v: number | string): boolean {
  return typeof v === "number" && !isNaN(v);
}

export default function AnimatedNumber({
  value,
  prefix = "",
  suffix = "",
  duration = 600,
  decimals = 0,
  className = "",
  style,
  formatter,
}: Props) {
  const [display, setDisplay] = useState(value);
  const startRef = useRef<number>(typeof value === "number" ? value : 0);
  const targetRef = useRef<number>(typeof value === "number" ? value : 0);
  const startTimeRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const prevValueRef = useRef<number | string>(value);

  const eased = useMemo(() => {
    // Ease out cubic
    const t = 1;
    return 1 - Math.pow(1 - t, 3);
  }, []);

  useEffect(() => {
    if (typeof value === "string" || !isNumeric(value)) {
      // Non-numeric: just snap (e.g., "∞", "—")
      setDisplay(value);
      prevValueRef.current = value;
      return;
    }

    const prev = prevValueRef.current;
    const from = typeof prev === "number" && !isNaN(prev) ? prev : 0;
    const to = value;
    prevValueRef.current = value;

    if (from === to) {
      setDisplay(value);
      return;
    }

    startRef.current = from;
    targetRef.current = to;
    startTimeRef.current = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;
      const progress = Math.min(elapsed / duration, 1);
      // Ease out cubic
      const easedProgress = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * easedProgress;

      const formatted = formatter
        ? formatter(current)
        : `${prefix}${current.toFixed(decimals)}${suffix}`;

      setDisplay(formatted);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        setDisplay(formatter ? formatter(to) : `${prefix}${to.toFixed(decimals)}${suffix}`);
      }
    };

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(rafRef.current);
  }, [value, duration, decimals, prefix, suffix, formatter]);

  return (
    <span className={className} style={style}>
      {display}
    </span>
  );
}

/**
 * AnimatedInteger — shorthand for whole numbers with locale formatting
 */
export function AnimatedInteger({ value, suffix = "", duration = 600, className = "", style }: Omit<Props, "decimals" | "prefix" | "formatter">) {
  const formatter = useMemo(() => (v: number) => `${Math.round(v).toLocaleString()}${suffix}`, [suffix]);
  return <AnimatedNumber value={value} formatter={formatter} duration={duration} className={className} style={style} />;
}

/**
 * AnimatedPercent — shorthand for percentages
 */
export function AnimatedPercent({ value, duration = 600, className = "", style }: Omit<Props, "suffix" | "decimals" | "prefix" | "formatter">) {
  return <AnimatedNumber value={value} suffix="%" duration={duration} className={className} style={style} />;
}