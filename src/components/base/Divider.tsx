/**
 * Divider — Design System Base Component
 * Single standard divider implementation. No more h-px variations.
 */

interface DividerProps {
  variant?: "solid" | "gradient" | "dashed";
  spacing?: "sm" | "md" | "lg";
  className?: string;
}

const SPACING_MAP = {
  sm: "my-4",
  md: "my-6",
  lg: "my-8",
};

export default function Divider({ variant = "solid", spacing = "md", className = "" }: DividerProps) {
  const baseClass = `h-px w-full ${SPACING_MAP[spacing]} ${className}`;

  if (variant === "gradient") {
    return (
      <div
        className={baseClass}
        style={{ background: "linear-gradient(90deg, transparent, var(--color-surface-border), transparent)" }}
      />
    );
  }

  if (variant === "dashed") {
    return (
      <div
        className={baseClass}
        style={{ background: "repeating-linear-gradient(90deg, var(--color-surface-border) 0px, var(--color-surface-border) 8px, transparent 8px, transparent 16px)" }}
      />
    );
  }

  return (
    <div
      className={baseClass}
      style={{ background: "var(--color-surface-border)" }}
    />
  );
}