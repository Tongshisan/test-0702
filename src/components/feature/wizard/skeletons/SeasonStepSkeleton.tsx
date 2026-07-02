/**
 * SeasonStepSkeleton
 * Mirrors the WizardSeasonStep layout:
 * - Title + subtitle
 * - Cinematic hero image band
 * - 4-column season photo cards
 * - Next button
 */
export default function SeasonStepSkeleton() {
  return (
    <div className="space-y-5 pt-1 pb-6">
      {/* Back button + confidence badge */}
      <div className="wizard-cascade-item wizard-cascade-row-1 flex items-center justify-between">
        <div className="wizard-skeleton-shimmer h-4 w-20 rounded" />
        <div className="wizard-skeleton-shimmer h-5 w-28 rounded-full" />
      </div>

      {/* Title */}
      <div className="space-y-2 wizard-cascade-item wizard-cascade-row-1">
        <div className="wizard-skeleton-shimmer h-8 w-60 rounded-xl" />
        <div className="wizard-skeleton-shimmer h-4 w-96 rounded" />
      </div>

      {/* Cinematic hero */}
      <div
        className="wizard-cascade-item wizard-cascade-row-2 rounded-2xl overflow-hidden"
        style={{ aspectRatio: "16 / 7", maxHeight: "240px", background: "var(--color-surface-muted)" }}
      >
        <div className="wizard-skeleton-shimmer w-full h-full" />
      </div>

      {/* Season photo cards — 4 cols */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
        {[
          [0, 0], [0, 1], [0, 2], [0, 3],
        ].map(([row, col]) => (
          <div
            key={col}
            className={`wizard-cascade-item wizard-cascade-grid-${row}-${col} rounded-2xl overflow-hidden border-2`}
            style={{ borderColor: "var(--color-surface-border)", background: "var(--color-card)" }}
          >
            {/* Image placeholder */}
            <div className="wizard-skeleton-shimmer w-full" style={{ aspectRatio: "16 / 10" }} />
            {/* Card body */}
            <div className="p-3 space-y-2">
              <div className="wizard-skeleton-shimmer h-4 w-16 rounded" />
              <div className="wizard-skeleton-shimmer h-3 w-24 rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Trust line */}
      <div className="wizard-cascade-item wizard-cascade-row-5">
        <div className="wizard-skeleton-shimmer h-3 w-64 rounded" />
      </div>

      {/* Next button */}
      <div className="wizard-cascade-item wizard-cascade-row-6">
        <div className="wizard-skeleton-shimmer h-12 w-full rounded-xl" />
      </div>
    </div>
  );
}