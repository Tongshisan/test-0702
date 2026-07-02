/**
 * Badge — Design System Base Component
 * Semantic colors: info, success, warning, neutral, accent
 */

import type React from "react";

export type BadgeVariant = "info" | "success" | "warning" | "neutral" | "accent" | "new";
export type BadgeSize = "sm" | "md";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  icon?: string;
}

const VARIANT_STYLES: Record<BadgeVariant, { bg: string; color: string; border: string }> = {
  info:    { bg: "var(--color-primary-10)", color: "var(--color-primary)", border: "var(--color-primary-20)" },
  success: { bg: "var(--color-success-10)", color: "var(--color-success)", border: "var(--color-success-20)" },
  warning: { bg: "color-mix(in srgb, var(--color-warning) 10%, transparent)", color: "var(--color-warning)", border: "color-mix(in srgb, var(--color-warning) 20%, transparent)" },
  neutral: { bg: "var(--color-surface-muted)", color: "var(--color-ink-muted)", border: "var(--color-surface-border)" },
  accent:  { bg: "var(--color-accent-10)", color: "var(--color-accent)", border: "var(--color-accent-20)" },
  new:     { bg: "var(--color-primary)", color: "#ffffff", border: "transparent" },
};

const SIZE_MAP = {
  sm: "text-[10px] px-2 py-0.5",
  md: "text-xs px-2.5 py-1",
};

export default function Badge({
  variant = "neutral",
  size = "sm",
  icon,
  children,
  className = "",
  style,
  ...props
}: BadgeProps) {
  const v = VARIANT_STYLES[variant];

  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-full font-bold tracking-wide uppercase",
        SIZE_MAP[size],
        className,
      ].join(" ")}
      style={{
        background: v.bg,
        color: v.color,
        border: `1px solid ${v.border}`,
        ...style,
      }}
      {...props}
    >
      {icon && <i className={`${icon} text-[10px]`} />}
      {children}
    </span>
  );
}