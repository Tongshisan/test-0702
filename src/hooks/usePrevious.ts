import { useRef, useEffect } from "react";

/**
 * usePrevious — returns the value from the previous render.
 *
 * Useful for comparing current vs previous props, or for freezing
 * displayed values during transitions.
 *
 * Example:
 *   const prevCount = usePrevious(count);
 */
export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined);
  useEffect(() => {
    ref.current = value;
  });
  return ref.current;
}

/**
 * usePreviousStable — same as usePrevious, but only updates the stored
 * value when `shouldUpdate` is true. Use this to freeze a snapshot
 * during loading / recalculation states.
 *
 * Example:
 *   const stableValue = usePreviousStable(value, !isLoading);
 */
export function usePreviousStable<T>(value: T, shouldUpdate: boolean): T | undefined {
  const ref = useRef<T | undefined>(undefined);
  useEffect(() => {
    if (shouldUpdate) {
      ref.current = value;
    }
  }, [value, shouldUpdate]);
  return ref.current;
}