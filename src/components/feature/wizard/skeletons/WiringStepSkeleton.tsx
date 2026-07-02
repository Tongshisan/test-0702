/**
 * WiringStepSkeleton
 * Mirrors the WizardComponentStep layout:
 * - Step header
 * - Derating/context card
 * - 2-column component picker grid
 * - Launch/save CTA
 */
export default function WiringStepSkeleton() {
  return (
    <div className="space-y-5 pt-1 pb-6">
      {/* Step title */}
      <div className="space-y-2 wizard-cascade-item wizard-cascade-row-1">
        <div className="wizard-skeleton-shimmer h-7 w-48 rounded-lg" />
        <div className="wizard-skeleton-shimmer h-4 w-72 rounded" />
      </div>

      {/* Context/derating card */}
      <div
        className="wizard-cascade-item wizard-cascade-row-2 p-4 rounded-xl space-y-3"
        style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}
      >
        <div className="flex items-center gap-3">
          <div className="wizard-skeleton-shimmer w-10 h-10 rounded-xl flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="wizard-skeleton-shimmer h-4 w-40 rounded" />
            <div className="wizard-skeleton-shimmer h-3 w-56 rounded" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="wizard-skeleton-shimmer h-12 rounded-xl" />
          ))}
        </div>
      </div>

      {/* Component category tabs */}
      <div
        className="wizard-cascade-item wizard-cascade-row-3 flex gap-2 p-1 rounded-xl"
        style={{ background: "var(--color-surface-alt)" }}
      >
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="wizard-skeleton-shimmer h-8 flex-1 rounded-lg" />
        ))}
      </div>

      {/* Component cards grid — 2 columns, 3 rows */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          [0, 0], [0, 1],
          [1, 0], [1, 1],
          [2, 0], [2, 1],
        ].map(([row, col]) => (
          <div
            key={`${row}-${col}`}
            className={`wizard-cascade-item wizard-cascade-grid-${row}-${col} p-4 rounded-xl space-y-3`}
            style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}
          >
            {/* Step badge */}
            <div className="flex items-center gap-2">
              <div className="wizard-skeleton-shimmer w-6 h-6 rounded-full flex-shrink-0" />
              <div className="wizard-skeleton-shimmer h-3 w-16 rounded" />
            </div>
            {/* Product card */}
            <div className="flex items-center gap-3">
              <div className="wizard-skeleton-shimmer w-12 h-12 rounded-xl flex-shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="wizard-skeleton-shimmer h-4 w-28 rounded" />
                <div className="wizard-skeleton-shimmer h-3 w-20 rounded" />
              </div>
              <div className="wizard-skeleton-shimmer w-8 h-8 rounded-xl flex-shrink-0" />
            </div>
            {/* Spec chips */}
            <div className="flex gap-1.5">
              <div className="wizard-skeleton-shimmer h-5 w-14 rounded-full" />
              <div className="wizard-skeleton-shimmer h-5 w-12 rounded-full" />
            </div>
          </div>
        ))}
      </div>

      {/* CTA */}
      <div className="wizard-cascade-item wizard-cascade-row-8 wizard-skeleton-shimmer h-12 rounded-xl" />
    </div>
  );
}