/**
 * ContentCrossfade — Lightweight content transition for hub-to-hub navigation.
 *
 * Unlike PageTransition (which does full spring slide+fade animations),
 * this component only does a quick opacity crossfade on the content area.
 * The sidebar stays mounted (handled by GlobalAppShell), so only the
 * content swaps with a subtle fade. No jarring slide, no full-page reload feel.
 *
 * Respects prefers-reduced-motion automatically.
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

interface Props {
  children: ReactNode;
  duration?: number;
}

/** Scroll position cache keyed by pathname */
const scrollCache: Map<string, number> = new Map();

export function saveScrollPosition(pathname: string): void {
  scrollCache.set(pathname, window.scrollY);
}

export function restoreScrollPosition(pathname: string): void {
  const saved = scrollCache.get(pathname);
  if (saved !== undefined) {
    requestAnimationFrame(() => {
      window.scrollTo({ top: saved, behavior: "instant" });
    });
  }
}

export default function ContentCrossfade({ children, duration = 120 }: Props) {
  const location = useLocation();
  const [displayChildren, setDisplayChildren] = useState(children);
  const [transitioning, setTransitioning] = useState(false);
  const prevKeyRef = useRef(location.pathname);
  const shouldReduce = useRef(false);

  // Check for reduced motion preference
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    shouldReduce.current = mq.matches;
    const handler = (e: MediaQueryListEvent) => { shouldReduce.current = e.matches; };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    if (prevKeyRef.current === location.pathname) {
      setDisplayChildren(children);
      return;
    }

    // Save scroll position before navigating away
    saveScrollPosition(prevKeyRef.current);

    if (shouldReduce.current) {
      // No animation for reduced motion
      setDisplayChildren(children);
      prevKeyRef.current = location.pathname;
      window.scrollTo({ top: 0, behavior: "instant" });
      // Try to restore scroll for the new path
      setTimeout(() => restoreScrollPosition(location.pathname), 0);
      return;
    }

    setTransitioning(true);
    const timer = setTimeout(() => {
      setDisplayChildren(children);
      prevKeyRef.current = location.pathname;
      setTransitioning(false);
      // Scroll to top, then restore if cached
      window.scrollTo({ top: 0, behavior: "instant" });
      setTimeout(() => restoreScrollPosition(location.pathname), 0);
    }, duration);

    return () => clearTimeout(timer);
  }, [location.pathname, children, duration]);

  return (
    <div
      style={{
        opacity: transitioning ? 0 : 1,
        transition: shouldReduce.current ? "none" : `opacity ${duration}ms ease-out`,
      }}
    >
      {displayChildren}
    </div>
  );
}