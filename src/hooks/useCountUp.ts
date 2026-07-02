import { useState, useEffect } from "react";

/**
 * useCountUp — animate a number from 0 to target over a duration
 * Uses ease-out cubic for a satisfying deceleration
 */
export function useCountUp(target: number, duration: number = 1200): number {
  const [value, setValue] = useState(0);
  const safeTarget = Number.isFinite(target) ? target : 0;

  useEffect(() => {
    setValue(0);
    const startTime = Date.now();

    const animate = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // ease-out cubic: fast start, slow finish
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(safeTarget * eased));
      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [safeTarget, duration]);

  return value;
}

export default useCountUp;