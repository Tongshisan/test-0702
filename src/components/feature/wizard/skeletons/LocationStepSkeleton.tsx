/**
 * LocationStepSkeleton
 * Mirrors the WizardLocationStep layout:
 * - Title + subtitle
 * - "Likely yours" accordion with region image cards (2-col)
 * - "Not where you are?" reveal button
 */
export default function LocationStepSkeleton() {
  return (
    <div className="space-y-5 pt-1 pb-6">
      {/* Back button */}
      <div className="wizard-cascade-item wizard-cascade-row-1">
        <div className="wizard-skeleton-shimmer h-4 w-16 rounded" />
      </div>

      {/* Title */}
      <div className="space-y-2 wizard-cascade-item wizard-cascade-row-1">
        <div className="wizard-skeleton-shimmer h-8 w-64 rounded-xl" />
        <div className="wizard-skeleton-shimmer h-4 w-80 rounded" />
      </div>

      {/* Trust line */}
      <div className="wizard-cascade-item wizard-cascade-row-2">
        <div className="wizard-skeleton-shimmer h-3 w-56 rounded" />
      </div>

      {/* "Likely yours" accordion header */}
      <div
        className="wizard-cascade-item wizard-cascade-row-3 rounded-2xl border overflow-hidden"
        style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}
      >
        {/* Header row */}
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="wizard-skeleton-shimmer w-7 h-7 rounded-full" />
            <div className="wizard-skeleton-shimmer h-4 w-24 rounded" />
            <div className="wizard-skeleton-shimmer h-4 w-16 rounded-full" />
          </div>
          <div className="wizard-skeleton-shimmer w-4 h-4 rounded" />
        </div>

        {/* Region image card grid — 2 columns, mirrors real layout */}
        <div className="px-3 pb-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {[
            [0, 0], [0, 1],
            [1, 0], [1, 1],
            [2, 0], [2, 1],
          ].map(([row, col]) => (
            <div
              key={`${row}-${col}`}
              className={`wizard-cascade-item wizard-cascade-grid-${row}-${col} rounded-xl overflow-hidden`}
              style={{ background: "var(--color-surface-muted)" }}
            >
              {/* Image placeholder */}
              <div className="wizard-skeleton-shimmer w-full" style={{ aspectRatio: "16 / 9" }} />
              {/* Text body */}
              <div className="p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="wizard-skeleton-shimmer h-4 w-24 rounded" />
                  <div className="wizard-skeleton-shimmer h-3 w-12 rounded" />
                </div>
                <div className="pt-2 border-t flex items-center justify-between" style={{ borderColor: "var(--color-surface-border)" }}>
                  <div className="wizard-skeleton-shimmer h-3 w-12 rounded" />
                  <div className="wizard-skeleton-shimmer w-6 h-6 rounded-full" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* "Not where you are?" button */}
      <div className="wizard-cascade-item wizard-cascade-row-6">
        <div className="wizard-skeleton-shimmer h-10 w-full rounded-xl" />
      </div>

      {/* Next button */}
      <div className="wizard-cascade-item wizard-cascade-row-7">
        <div className="wizard-skeleton-shimmer h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}