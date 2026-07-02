/**
 * UnifiedContextBar — Persistent build/system context strip.
 *
 * Sits between the hero and the content grid on every hub page.
 * Shows active build name, quick status dots, and an edit link.
 * Collapses to a sticky mini-bar on scroll.
 */

import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

export interface ContextBarBuild {
  id: string;
  name: string;
  type?: string;
  voltage?: number;
  statusDots?: { color: string; label: string }[];
}

interface UnifiedContextBarProps {
  build?: ContextBarBuild | null;
  /** Fallback message when no build is active */
  fallbackMessage?: string;
  /** Fallback CTA when no build is active */
  fallbackAction?: { label: string; to: string; icon?: string };
  className?: string;
}

export default function UnifiedContextBar({
  build,
  fallbackMessage = "No active build selected",
  fallbackAction,
  className = "",
}: UnifiedContextBarProps) {
  const [sticky, setSticky] = useState(false);

  useEffect(() => {
    const handler = () => setSticky(window.scrollY > 240);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  if (!build) {
    return (
      <div
        className={`border-b ${className}`}
        style={{
          background: "var(--color-card)",
          borderColor: "var(--color-surface-border)",
        }}
      >
        <div className="max-w-6xl mx-auto px-4 md:px-6">
          <div className="flex items-center justify-between py-2.5">
            <div className="flex items-center gap-2">
              <i
                className="ri-information-line text-sm"
                style={{ color: "var(--color-ink-faint)" }}
              />
              <span
                className="text-xs font-medium"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {fallbackMessage}
              </span>
            </div>
            {fallbackAction && (
              <Link
                to={fallbackAction.to}
                className="flex items-center gap-1.5 text-xs font-semibold transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap"
                style={{ color: "var(--color-primary)" }}
              >
                {fallbackAction.icon && (
                  <i className={`${fallbackAction.icon} text-xs`} />
                )}
                {fallbackAction.label}
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`border-b transition-all duration-200 ${sticky ? "sticky top-14 z-[35] shadow-sm" : ""} ${className}`}
      style={{
        background: sticky
          ? "color-mix(in srgb, var(--color-card) 96%, transparent)"
          : "var(--color-card)",
        backdropFilter: sticky ? "blur(12px) saturate(1.1)" : "none",
        WebkitBackdropFilter: sticky ? "blur(12px) saturate(1.1)" : "none",
        borderColor: "var(--color-surface-border)",
        borderLeft: sticky ? undefined : "3px solid var(--color-build)",
        boxShadow: sticky ? "0 1px 4px rgba(0,0,0,0.04)" : "none",
      }}
    >
      <div className="max-w-6xl mx-auto px-4 md:px-6">
        <div className="flex items-center justify-between py-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {/* Build icon */}
            <div
              className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: "var(--color-build-10)" }}
            >
              <i
                className="ri-hammer-line text-xs"
                style={{ color: "var(--color-build)" }}
              />
            </div>

            {/* Build name */}
            <span
              className="text-sm font-bold truncate"
              style={{ color: "var(--color-ink)" }}
            >
              {build.name}
            </span>

            {/* Meta */}
            {build.voltage && (
              <span
                className="hidden sm:inline text-[10px] font-semibold px-1.5 py-0.5 rounded-md flex-shrink-0"
                style={{
                  background: "var(--color-surface-subtle)",
                  color: "var(--color-ink-muted)",
                }}
              >
                {build.voltage}V
              </span>
            )}

            {/* Status dots */}
            {build.statusDots && build.statusDots.length > 0 && (
              <div className="hidden md:flex items-center gap-1.5 ml-1">
                {build.statusDots.map((dot, i) => (
                  <span
                    key={i}
                    className="flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded-md"
                    style={{
                      background: `${dot.color}12`,
                      color: dot.color,
                    }}
                    title={dot.label}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
                      style={{ background: dot.color }}
                    />
                    {dot.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Edit link */}
          <Link
            to={`/rigs/${build.id}`}
            className="flex items-center gap-1.5 text-xs font-semibold transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap flex-shrink-0"
            style={{ color: "var(--color-build)" }}
          >
            <i className="ri-pencil-line text-xs" />
            <span className="hidden sm:inline">Edit Build</span>
          </Link>
        </div>
      </div>
    </div>
  );
}