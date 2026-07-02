import { useState, useRef, useEffect, useCallback } from "react";

interface Props {
  value: number;
  onChange: (km: number) => void;
  min?: number;
  max?: number;
  step?: number;
}

const DEFAULT_MIN = 10;
const DEFAULT_MAX = 200;
const DEFAULT_STEP = 10;

export default function DistanceSlider({
  value,
  onChange,
  min = DEFAULT_MIN,
  max = DEFAULT_MAX,
  step = DEFAULT_STEP,
}: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const steps = Math.floor((max - min) / step);
  const currentStep = Math.round((value - min) / step);

  const getKmFromPosition = useCallback(
    (clientX: number) => {
      if (!trackRef.current) return value;
      const rect = trackRef.current.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const stepIndex = Math.round(pct * steps);
      return min + stepIndex * step;
    },
    [min, max, step, steps, value]
  );

  const handleMove = useCallback(
    (clientX: number) => {
      const km = getKmFromPosition(clientX);
      onChange(Math.max(min, Math.min(max, km)));
    },
    [getKmFromPosition, min, max, onChange]
  );

  useEffect(() => {
    if (!isDragging) return;
    const onMouseMove = (e: MouseEvent) => handleMove(e.clientX);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches[0]) handleMove(e.touches[0].clientX);
    };
    const onUp = () => setIsDragging(false);

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("mouseup", onUp);
    window.addEventListener("touchend", onUp);

    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("mouseup", onUp);
      window.removeEventListener("touchend", onUp);
    };
  }, [isDragging, handleMove]);

  const percentage = ((currentStep / steps) * 100);

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>
          Search radius
        </span>
        <span
          className="text-xs font-black px-2 py-0.5 rounded-lg"
          style={{ background: "var(--color-learn-12)", color: "var(--color-learn)" }}
        >
          {value}km
        </span>
      </div>

      {/* Track */}
      <div
        ref={trackRef}
        className="relative h-2 rounded-full cursor-pointer"
        style={{ background: "#e0dbd0" }}
        onMouseDown={(e) => {
          setIsDragging(true);
          handleMove(e.clientX);
        }}
        onTouchStart={(e) => {
          setIsDragging(true);
          if (e.touches[0]) handleMove(e.touches[0].clientX);
        }}
      >
        {/* Filled portion */}
        <div
          className="absolute top-0 left-0 h-full rounded-full"
          style={{
            width: `${percentage}%`,
            background: "var(--color-learn)",
          }}
        />

        {/* Thumb */}
        <div
          className="absolute top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 bg-white shadow-sm transition-transform"
          style={{
            left: `calc(${percentage}% - 10px)`,
            borderColor: "var(--color-learn)",
            transform: `translateY(-50%) scale(${isDragging ? 1.15 : 1})`,
          }}
        />

        {/* Tick marks */}
        {Array.from({ length: steps + 1 }, (_, i) => {
          const tickPct = (i / steps) * 100;
          const tickKm = min + i * step;
          const showLabel = i === 0 || i === steps || i % 5 === 0;
          return (
            <div
              key={i}
              className="absolute top-3"
              style={{ left: `${tickPct}%`, transform: "translateX(-50%)" }}
            >
              <div
                className="w-px h-1.5 mx-auto"
                style={{ background: tickKm <= value ? "var(--color-learn)" : "#c8c0b0" }}
              />
              {showLabel && (
                <span className="text-[8px] font-semibold mt-0.5 block text-center" style={{ color: "#a0b0a4" }}>
                  {tickKm}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}