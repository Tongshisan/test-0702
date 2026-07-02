/**
 * RigTabShell — unified tab wrapper
 *
 * Every Rig Hub tab shares this shell for consistent:
 *  - Header (icon + heading + subtext)
 *  - Spacing (space-y-5 pb-8)
 *  - Loading skeleton & empty state
 *  - Bottom slot (AskWatt, etc.)
 */

import { type ReactNode } from "react";

/* ── PROPS ─────────────────────────────────────────────────────── */

export interface RigTabShellProps {
  /** Tab icon (Remix Icon class) */
  icon: string;
  /** Big heading text (text-2xl) */
  title: string;
  /** Optional subtext / description (text-sm) */
  description?: string;
  /** Icon accent colour */
  color?: string;
  /** Loading state — shows skeleton placeholder */
  loading?: boolean;
  /** Children (tab content) */
  children: ReactNode;
  /** Bottom slot — rendered after children, outside the main wrapper's padding */
  bottom?: ReactNode;
  /** Optional right-side action button(s) */
  headerAction?: ReactNode;
  /** Optional extra header badges/chips */
  headerBadges?: ReactNode;
}

/* ── COMPONENT ─────────────────────────────────────────────────── */

export default function RigTabShell({
  icon,
  title,
  description,
  color = "var(--color-build)",
  loading = false,
  children,
  bottom,
  headerAction,
  headerBadges,
}: RigTabShellProps) {
  return (
    <div className="space-y-5 pb-8">
      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-3 flex-wrap md:flex-nowrap">
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 mt-1"
            style={{ background: `color-mix(in srgb, ${color} 12%, transparent)` }}
          >
            <i className={`${icon} text-lg`} style={{ color }} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-black truncate" style={{ color: "var(--color-ink)" }}>
                {title}
              </h2>
              {headerBadges}
            </div>
            {description && (
              <p className="text-sm leading-relaxed mt-1" style={{ color: "var(--color-ink-muted)" }}>
                {description}
              </p>
            )}
          </div>
        </div>
        {headerAction && (
          <div className="flex-shrink-0">{headerAction}</div>
        )}
      </div>

      {/* ── Content ── */}
      {loading ? (
        <div className="space-y-3">
          <div className="h-5 w-32 rounded-lg animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-14 rounded-xl animate-pulse"
              style={{ background: "var(--color-surface-muted)", opacity: 1 - i * 0.15 }}
            />
          ))}
        </div>
      ) : (
        <>{children}</>
      )}

      {/* ── Bottom slot ── */}
      {bottom && <div className="mt-5">{bottom}</div>}
    </div>
  );
}