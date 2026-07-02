/**
 * HubEmptyState — Standardised empty-state component for all hubs.
 *
 * Variants:
 *   - default:   Icon + message + optional CTA (for main content areas)
 *   - sidebar:   Compact, no icon, text + link (for sidebar widgets)
 *   - grid:      Centered, larger, illustration space (for grid layouts)
 */

import type React from "react";

export type EmptyVariant = "default" | "sidebar" | "grid";

interface HubEmptyStateProps {
  variant?: EmptyVariant;
  icon?: string;
  title?: string;
  message: string;
  action?: {
    label: string;
    onClick?: () => void;
    to?: string;
    icon?: string;
  };
  className?: string;
}

export default function HubEmptyState({
  variant = "default",
  icon = "ri-inbox-line",
  title,
  message,
  action,
  className = "",
}: HubEmptyStateProps) {
  const isGrid = variant === "grid";
  const isSidebar = variant === "sidebar";

  const wrapperClass = [
    isGrid ? "flex flex-col items-center justify-center text-center py-12 px-6" : "",
    isSidebar ? "py-3 px-1" : "",
    variant === "default" ? "flex flex-col items-center justify-center text-center py-10 px-6" : "",
    "rounded-2xl",
    className,
  ].join(" ");

  const iconSize = isGrid ? "text-4xl" : isSidebar ? "text-base" : "text-2xl";
  const titleSize = isGrid ? "text-base" : isSidebar ? "text-xs" : "text-sm";
  const msgSize = isGrid ? "text-sm" : isSidebar ? "text-[11px]" : "text-xs";

  return (
    <div className={wrapperClass} style={{ background: "var(--color-card)" }}>
      {!isSidebar && (
        <div
          className={`flex items-center justify-center rounded-2xl mb-3 ${isGrid ? "w-16 h-16" : "w-12 h-12"}`}
          style={{ background: "var(--color-surface-subtle)" }}
        >
          <i className={`${icon} ${iconSize}`} style={{ color: "var(--color-ink-faint)" }} />
        </div>
      )}

      {title && (
        <p
          className={`font-bold mb-1 ${titleSize}`}
          style={{ color: "var(--color-ink)" }}
        >
          {title}
        </p>
      )}

      <p
        className={`leading-relaxed ${msgSize}`}
        style={{ color: "var(--color-ink-muted)" }}
      >
        {message}
      </p>

      {action && (
        <button
          onClick={action.onClick}
          className={`flex items-center gap-1.5 font-semibold transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap ${
            isGrid ? "mt-5 text-sm px-4 py-2.5 rounded-xl" : isSidebar ? "mt-2 text-[11px]" : "mt-4 text-xs px-3 py-2 rounded-lg"
          }`}
          style={{
            color: "var(--color-primary)",
            background: isGrid || variant === "default" ? "var(--color-surface-subtle)" : "transparent",
          }}
        >
          {action.icon && <i className={`${action.icon} text-xs`} />}
          {action.label}
        </button>
      )}
    </div>
  );
}