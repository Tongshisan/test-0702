/**
 * Button — Design System Base Component
 * Three variants: Primary (solid), Secondary (outline), Tertiary (ghost)
 * One source of truth for all buttons across the site.
 */

import type React from "react";

export type ButtonVariant = "primary" | "secondary" | "tertiary";
export type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: string;
  iconRight?: boolean;
  fullWidth?: boolean;
  loading?: boolean;
  asLink?: boolean;
  href?: string;
}

const SIZE_MAP: Record<ButtonSize, { px: string; py: string; text: string; icon: string }> = {
  sm: { px: "px-3", py: "py-1.5", text: "text-xs", icon: "text-xs" },
  md: { px: "px-5", py: "py-2.5", text: "text-sm", icon: "text-sm" },
  lg: { px: "px-8", py: "py-3.5", text: "text-base", icon: "text-base" },
};

export default function Button({
  variant = "primary",
  size = "md",
  icon,
  iconRight = false,
  fullWidth = false,
  loading = false,
  asLink = false,
  href,
  children,
  className = "",
  disabled,
  style,
  ...props
}: ButtonProps) {
  const s = SIZE_MAP[size];

  const baseClasses = [
    "inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-all duration-150 cursor-pointer whitespace-nowrap",
    "md:min-h-0 md:min-w-0 min-h-[44px] min-w-[44px]",
    s.px,
    s.py,
    s.text,
    fullWidth ? "w-full" : "",
    loading || disabled ? "opacity-50 cursor-not-allowed" : "",
    className,
  ].join(" ");

  const variantStyles: Record<ButtonVariant, React.CSSProperties> = {
    primary: {
      background: "var(--color-primary)",
      color: "#ffffff",
      border: "1px solid transparent",
    },
    secondary: {
      background: "transparent",
      color: "var(--color-ink-muted)",
      border: "1px solid var(--color-surface-border)",
    },
    tertiary: {
      background: "transparent",
      color: "var(--color-ink-muted)",
      border: "1px solid transparent",
    },
  };

  const mergedStyle: React.CSSProperties = {
    ...variantStyles[variant],
    ...style,
  };

  const content = (
    <>
      {loading && (
        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin flex-shrink-0" />
      )}
      {!loading && icon && !iconRight && (
        <i className={`${icon} ${s.icon} flex-shrink-0`} />
      )}
      {children}
      {!loading && icon && iconRight && (
        <i className={`${icon} ${s.icon} flex-shrink-0`} />
      )}
    </>
  );

  if (asLink && href) {
    return (
      <a
        href={href}
        className={baseClasses}
        style={mergedStyle}
        onMouseEnter={(e) => {
          if (variant === "primary") {
            e.currentTarget.style.opacity = "0.88";
          } else if (variant === "secondary") {
            e.currentTarget.style.background = "var(--color-surface-subtle)";
            e.currentTarget.style.color = "var(--color-ink)";
          } else {
            e.currentTarget.style.background = "var(--color-surface-subtle)";
            e.currentTarget.style.color = "var(--color-ink)";
          }
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.opacity = "1";
          e.currentTarget.style.background = variantStyles[variant].background;
          e.currentTarget.style.color = variantStyles[variant].color;
        }}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      className={baseClasses}
      style={mergedStyle}
      disabled={disabled || loading}
      {...props}
      onMouseEnter={(e) => {
        if (variant === "primary") {
          e.currentTarget.style.opacity = "0.88";
        } else if (variant === "secondary") {
          e.currentTarget.style.background = "var(--color-surface-subtle)";
          e.currentTarget.style.color = "var(--color-ink)";
        } else {
          e.currentTarget.style.background = "var(--color-surface-subtle)";
          e.currentTarget.style.color = "var(--color-ink)";
        }
        props.onMouseEnter?.(e);
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.opacity = "1";
        e.currentTarget.style.background = variantStyles[variant].background;
        e.currentTarget.style.color = variantStyles[variant].color;
        props.onMouseLeave?.(e);
      }}
    >
      {content}
    </button>
  );
}