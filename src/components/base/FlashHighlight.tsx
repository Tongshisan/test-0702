/**
 * FlashHighlight — wraps children and flashes a highlight color whenever `value` changes.
 * Used to draw the eye to numbers that updated when switching seasons.
 */

import { useState, useEffect, useRef } from "react";

interface Props {
  value: number | string;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  /** Color for the flash ring — defaults to var(--color-primary) */
  flashColor?: string;
}

export default function FlashHighlight({ value, children, className = "", style, flashColor = "var(--color-primary)" }: Props) {
  const [flashing, setFlashing] = useState(false);
  const prevRef = useRef<number | string>(value);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    if (prevRef.current !== value) {
      prevRef.current = value;
      setFlashing(true);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setFlashing(false), 700);
    }
    return () => clearTimeout(timerRef.current);
  }, [value]);

  return (
    <span
      className={`inline-flex items-center rounded-md transition-all duration-150 ${className}`}
      style={{
        ...style,
        outline: flashing ? `2px solid color-mix(in srgb, ${flashColor} 50%, transparent)` : "2px solid transparent",
        outlineOffset: "2px",
        background: flashing ? `color-mix(in srgb, ${flashColor} 10%, transparent)` : "transparent",
      }}
    >
      {children}
    </span>
  );
}