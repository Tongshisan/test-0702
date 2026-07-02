/**
 * Card — Design System Base Component
 * Three elevation levels: flat (border only), raised (subtle bg shift), featured (accent border)
 * Supports glowColor and delay for GlassCard migration compatibility.
 */

import type React from "react";

export type CardElevation = "flat" | "raised" | "featured";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  elevation?: CardElevation;
  padding?: "sm" | "md" | "lg" | "none";
  hover?: boolean;
  accentColor?: string;
  glowColor?: string;
  delay?: number; // Animation delay in ms
}

const PADDING_MAP = {
  sm: "p-4",
  md: "p-5 md:p-6",
  lg: "p-6 md:p-8",
  none: "",
};

export default function Card({
  elevation = "flat",
  padding = "md",
  hover = false,
  accentColor,
  glowColor,
  delay,
  children,
  className = "",
  style,
  ...props
}: CardProps) {
  const baseClasses = [
    "rounded-2xl transition-all duration-200",
    PADDING_MAP[padding],
    hover ? "cursor-pointer" : "",
    className,
  ].join(" ");

  const getStyles = (): React.CSSProperties => {
    const base: React.CSSProperties = {
      background: "var(--color-card)",
      animation: delay && delay > 0 ? `cardEnter 0.6s ease-out ${delay}ms both` : undefined,
    };

    switch (elevation) {
      case "flat":
        base.border = "1px solid var(--color-surface-border)";
        break;
      case "raised":
        base.border = "1px solid var(--color-surface-border)";
        base.background = "var(--color-surface-subtle, #fafaf8)";
        break;
      case "featured":
        base.border = `1px solid ${accentColor ? `${accentColor}30` : "var(--color-primary-20)"}`;
        base.background = accentColor ? `${accentColor}06` : "var(--color-primary-06, #f8f6f1)";
        break;
    }

    if (glowColor) {
      base.boxShadow = `0 4px 20px color-mix(in srgb, #000 4%, transparent), 0 0 30px ${glowColor}08`;
    }

    return { ...base, ...style };
  };

  return (
    <div
      className={baseClasses}
      style={getStyles()}
      {...props}
      onMouseEnter={(e) => {
        if (hover) {
          e.currentTarget.style.transform = "translateY(-2px)";
          if (elevation === "flat") {
            e.currentTarget.style.borderColor = "var(--color-primary-20)";
          }
        }
        if (glowColor) {
          e.currentTarget.style.boxShadow = `0 12px 40px color-mix(in srgb, #000 8%, transparent), 0 0 0 1px color-mix(in srgb, #fff 60%, transparent), 0 0 40px ${glowColor}15`;
        }
        props.onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        if (hover) {
          e.currentTarget.style.transform = "translateY(0)";
          if (elevation === "flat") {
            e.currentTarget.style.borderColor = "var(--color-surface-border)";
          }
        }
        if (glowColor) {
          e.currentTarget.style.boxShadow = `0 4px 20px color-mix(in srgb, #000 4%, transparent), 0 0 30px ${glowColor}08`;
        }
        props.onMouseLeave?.(e);
      }}
    >
      {/* Ambient glow behind */}
      {glowColor && (
        <div
          className="absolute inset-0 rounded-2xl pointer-events-none"
          style={{
            background: `radial-gradient(circle at 50% 0%, ${glowColor}12, transparent 70%)`,
            opacity: 0.3,
            transition: "opacity 0.3s ease",
          }}
        />
      )}
      <div className={`relative z-10 ${padding === "none" ? "" : ""}`}>
        {children}
      </div>
    </div>
  );
}