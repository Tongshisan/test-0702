/**
 * TabTransition — Smooth crossfade when switching tabs
 *
 * Wraps tab content and cross-fades between old and new content.
 */

import { useRef, useEffect, useState, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  tabKey: string;
  duration?: number;
}

export default function TabTransition({ children, tabKey, duration = 150 }: Props) {
  const [displayChildren, setDisplayChildren] = useState(children);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const prevKeyRef = useRef(tabKey);

  useEffect(() => {
    if (prevKeyRef.current === tabKey) {
      setDisplayChildren(children);
      return;
    }

    setIsTransitioning(true);
    const timer = setTimeout(() => {
      setDisplayChildren(children);
      prevKeyRef.current = tabKey;
      setIsTransitioning(false);
    }, duration);

    return () => clearTimeout(timer);
  }, [tabKey, children, duration]);

  return (
    <div
      style={{
        opacity: isTransitioning ? 0 : 1,
        transform: isTransitioning ? "translateY(4px)" : "translateY(0)",
        transition: `opacity ${duration}ms ease, transform ${duration}ms ease`,
      }}
    >
      {displayChildren}
    </div>
  );
}