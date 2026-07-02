/**
 * LoadsStepSkeleton
 * Mirrors the WhatsPluggedInLoadsStep layout:
 * - Header with kWh/peak stats
 * - Two-column DC/AC tab bar
 * - Load card rows
 * - Suggested loads strip
 */
export default function LoadsStepSkeleton() {
  return (
    <div className="space-y-5 pt-1 pb-6">
      {/* Step title */}
      <div className="space-y-2 wizard-cascade-item wizard-cascade-row-1">
        <div className="wizard-skeleton-shimmer h-7 w-56 rounded-lg" />
        <div className="wizard-skeleton-shimmer h-4 w-80 rounded" />
      </div>

      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 wizard-cascade-item wizard-cascade-row-2">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-xl p-3 space-y-2"
            style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}
          >
            <div className="wizard-skeleton-shimmer h-6 w-16 rounded" />
            <div className="wizard-skeleton-shimmer h-3 w-20 rounded" />
          </div>
        ))}
      </div>

      {/* Tab bar */}
      <div className="wizard-cascade-item wizard-cascade-row-3">
        <div
          className="flex gap-2 p-1 rounded-xl"
          style={{ background: "var(--color-surface-alt)" }}
        >
          <div className="wizard-skeleton-shimmer h-9 flex-1 rounded-lg" />
          <div className="wizard-skeleton-shimmer h-9 flex-1 rounded-lg" />
        </div>
      </div>

      {/* Load rows */}
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className={`wizard-cascade-item wizard-cascade-row-${Math.min(i + 4, 8)} flex items-center gap-3 p-4 rounded-xl`}
          style={{ background: "var(--color-surface-alt)", border: "1px solid var(--color-surface-border)" }}
        >
          <div className="wizard-skeleton-shimmer w-10 h-10 rounded-xl flex-shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="wizard-skeleton-shimmer h-4 w-32 rounded" />
            <div className="wizard-skeleton-shimmer h-3 w-20 rounded" />
          </div>
          <div className="wizard-skeleton-shimmer h-4 w-14 rounded flex-shrink-0" />
          <div className="wizard-skeleton-shimmer h-4 w-14 rounded flex-shrink-0" />
        </div>
      ))}

      {/* Suggested loads section */}
      <div className="wizard-cascade-item wizard-cascade-row-8 space-y-3">
        <div className="wizard-skeleton-shimmer h-4 w-36 rounded" />
        <div className="flex gap-2 flex-wrap">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="wizard-skeleton-shimmer h-8 w-24 rounded-full" />
          ))}
        </div>
      </div>
    </div>
  );
}