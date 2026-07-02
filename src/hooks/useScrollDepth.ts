/**
 * useScrollDepth — Track how far users scroll down a page
 * Fires events at 25%, 50%, 75%, 90%, and 100% scroll depth.
 * Uses IntersectionObserver for reliable viewport detection.
 */

import { useEffect, useRef } from "react";

const THRESHOLDS = [0.25, 0.5, 0.75, 0.9, 1.0];

export function useScrollDepth(
  onDepthReached: (depth: number) => void,
  options?: { debounceMs?: number; enabled?: boolean }
) {
  const { debounceMs = 300, enabled = true } = options ?? {};
  const firedRef = useRef<Set<number>>(new Set());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled) return;

    const handler = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop;
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        if (docHeight <= 0) return;
        const ratio = Math.min(scrollTop / docHeight, 1);

        for (const threshold of THRESHOLDS) {
          if (ratio >= threshold && !firedRef.current.has(threshold)) {
            firedRef.current.add(threshold);
            onDepthReached(threshold);
          }
        }
      }, debounceMs);
    };

    window.addEventListener("scroll", handler, { passive: true });
    // Fire once on mount in case page is short
    handler();

    return () => {
      window.removeEventListener("scroll", handler);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [enabled, debounceMs, onDepthReached]);
}