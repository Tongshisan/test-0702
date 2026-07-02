/**
 * LazyWidget — IntersectionObserver lazy wrapper for below-fold widgets
 * Delays rendering until widget scrolls into viewport.
 * Reserves space with a skeleton placeholder.
 */

import { useState, useEffect, useRef } from "react";

interface Props {
  children: React.ReactNode;
  height?: string;
  delay?: number; // ms delay after intersection before render
}

export default function LazyWidget({ children, height = "200px", delay = 100 }: Props) {
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setTimeout(() => setVisible(true), delay);
          observer.unobserve(el);
        }
      },
      { rootMargin: "100px", threshold: 0.05 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [delay]);

  if (visible) {
    return <>{children}</>;
  }

  return (
    <div
      ref={ref}
      className="rounded-2xl animate-pulse"
      style={{
        height,
        background: "rgba(255,255,255,0.02)",
        border: "1px solid rgba(255,255,255,0.04)",
      }}
    />
  );
}