import { useState, useEffect } from "react";

interface Props {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  className?: string;
  direction?: "up" | "down" | "left" | "right" | "none";
}

export default function FadeIn({ children, delay = 0, duration = 400, className = "", direction = "up" }: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), delay);
    return () => clearTimeout(timer);
  }, [delay]);

  const translate = {
    up: "translateY(12px)",
    down: "translateY(-12px)",
    left: "translateX(12px)",
    right: "translateX(-12px)",
    none: "none",
  };

  return (
    <div
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        transform: visible ? "translate(0, 0)" : translate[direction],
        transition: `opacity ${duration}ms cubic-bezier(0.16, 1, 0.3, 1), transform ${duration}ms cubic-bezier(0.16, 1, 0.3, 1)`,
      }}
    >
      {children}
    </div>
  );
}

// Staggered children wrapper
export function StaggerContainer({ children, staggerDelay = 80, baseDelay = 0, className = "" }: {
  children: React.ReactNode;
  staggerDelay?: number;
  baseDelay?: number;
  className?: string;
}) {
  return (
    <div className={className}>
      {Array.isArray(children) ? children.map((child, i) => (
        <FadeIn key={i} delay={baseDelay + i * staggerDelay} duration={350}>
          {child}
        </FadeIn>
      )) : (
        <FadeIn delay={baseDelay}>{children}</FadeIn>
      )}
    </div>
  );
}