/**
 * OutcomeStepSkeleton
 * Mirrors the WizardOutcomeStep layout:
 * - Hero summary header
 * - Key metric pills
 * - Plan summary cards (3-column)
 * - Traceability/next steps
 */
export default function OutcomeStepSkeleton() {
  return (
    <div className="space-y-5 pt-1 pb-8">
      {/* Hero title area */}
      <div className="wizard-cascade-item wizard-cascade-row-1 space-y-3 text-center py-2">
        <div className="mx-auto wizard-skeleton-shimmer h-8 w-64 rounded-xl" />
        <div className="mx-auto wizard-skeleton-shimmer h-4 w-80 rounded" />
      </div>

      {/* Metric pills row */}
      <div className="wizard-cascade-item wizard-cascade-row-2 flex flex-wrap justify-center gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="wizard-skeleton-shimmer h-9 w-28 rounded-full" />
        ))}
      </div>

      {/* Plan summary cards — 3 columns */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[[0, 0], [0, 1], [0, 2]].map(([row, col]) => (
          <div
            key={col}
            className={`wizard-cascade-item wizard-cascade-grid-${row}-${col} p-4 rounded-xl space-y-3`}
            style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}
          >
            <div className="flex items-center gap-2">
              <div className="wizard-skeleton-shimmer w-8 h-8 rounded-xl flex-shrink-0" />
              <div className="wizard-skeleton-shimmer h-4 w-20 rounded" />
            </div>
            <div className="wizard-skeleton-shimmer h-7 w-16 rounded" />
            <div className="space-y-1.5">
              <div className="wizard-skeleton-shimmer h-3 w-full rounded" />
              <div className="wizard-skeleton-shimmer h-3 w-4/5 rounded" />
              <div className="wizard-skeleton-shimmer h-3 w-3/5 rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Traceability / component list */}
      <div className="wizard-cascade-item wizard-cascade-row-5 space-y-3">
        <div className="wizard-skeleton-shimmer h-5 w-40 rounded" />
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex items-center gap-3 p-3 rounded-xl"
            style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}
          >
            <div className="wizard-skeleton-shimmer w-9 h-9 rounded-xl flex-shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="wizard-skeleton-shimmer h-4 w-36 rounded" />
              <div className="wizard-skeleton-shimmer h-3 w-24 rounded" />
            </div>
            <div className="wizard-skeleton-shimmer h-6 w-16 rounded-full flex-shrink-0" />
          </div>
        ))}
      </div>

      {/* CTA bar */}
      <div className="wizard-cascade-item wizard-cascade-row-8">
        <div className="wizard-skeleton-shimmer h-14 rounded-2xl" />
      </div>
    </div>
  );
}