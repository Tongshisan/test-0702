/**
 * RigTypeStepSkeleton
 * Mirrors the WizardRigTypeStep layout:
 * - Title + subtitle
 * - Community popularity card
 * - 3-column rig type image cards (7 types)
 * - Next button
 */
export default function RigTypeStepSkeleton() {
  return (
    <div className="space-y-5 pt-1 pb-6">
      {/* Back + region badge */}
      <div className="wizard-cascade-item wizard-cascade-row-1 flex items-center justify-between">
        <div className="wizard-skeleton-shimmer h-4 w-16 rounded" />
        <div className="wizard-skeleton-shimmer h-5 w-24 rounded-full" />
      </div>

      {/* Title */}
      <div className="space-y-2 wizard-cascade-item wizard-cascade-row-1">
        <div className="wizard-skeleton-shimmer h-8 w-72 rounded-xl" />
        <div className="wizard-skeleton-shimmer h-4 w-80 rounded" />
      </div>

      {/* Trust line */}
      <div className="wizard-cascade-item wizard-cascade-row-2">
        <div className="wizard-skeleton-shimmer h-3 w-56 rounded" />
      </div>

      {/* Community popularity card */}
      <div
        className="wizard-cascade-item wizard-cascade-row-3 rounded-2xl p-4 border"
        style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
      >
        <div className="flex items-start gap-3">
          <div className="wizard-skeleton-shimmer w-9 h-9 rounded-xl flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="wizard-skeleton-shimmer h-4 w-44 rounded" />
            <div className="wizard-skeleton-shimmer h-3 w-full rounded" />
            <div className="wizard-skeleton-shimmer h-3 w-3/4 rounded" />
          </div>
        </div>
      </div>

      {/* Rig type grid — 3 cols, 7 items (3 rows) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
        {[
          [0, 0], [0, 1], [0, 2],
          [1, 0], [1, 1], [1, 2],
          [2, 0],
        ].map(([row, col], i) => (
          <div
            key={i}
            className={`wizard-cascade-item wizard-cascade-grid-${row}-${col} rounded-2xl border-2 overflow-hidden`}
            style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}
          >
            {/* Image band */}
            <div className="wizard-skeleton-shimmer w-full" style={{ aspectRatio: "16 / 9" }} />
            {/* Body */}
            <div className="p-3 space-y-2" style={{ background: "var(--color-surface-alt)" }}>
              <div className="wizard-skeleton-shimmer h-3 w-full rounded" />
              <div className="wizard-skeleton-shimmer h-3 w-4/5 rounded" />
              <div className="wizard-skeleton-shimmer h-3 w-16 rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Next button */}
      <div className="wizard-cascade-item wizard-cascade-row-8">
        <div className="wizard-skeleton-shimmer h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}