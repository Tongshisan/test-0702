/**
 * SkeletonLoader — premium shimmer placeholders for data-heavy views
 * Uses CSS variables for consistent theming
 */

interface SkeletonProps {
  className?: string;
  style?: React.CSSProperties;
}

export function SkeletonLine({ className = "", style }: SkeletonProps) {
  return (
    <div
      className={`rounded-md skeleton-shimmer ${className}`}
      style={{ ...style }}
    />
  );
}

export function SkeletonCard({ className = "", rows = 3 }: { className?: string; rows?: number }) {
  return (
    <div className={`rounded-xl p-4 border bg-background-50 ${className}`} style={{ borderColor: "var(--color-border-light)" }}>
      <div className="flex items-center gap-3 mb-4">
        <SkeletonLine className="w-8 h-8 rounded-lg flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <SkeletonLine className="h-3 w-3/4" />
          <SkeletonLine className="h-2.5 w-1/2" />
        </div>
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <SkeletonLine key={i} className={`h-2.5 mb-2 ${i === rows - 1 ? "w-2/3" : "w-full"}`} />
      ))}
    </div>
  );
}

export function SkeletonRow({ className = "" }: SkeletonProps) {
  return (
    <div className={`flex items-center gap-3 px-4 py-3 border-b ${className}`} style={{ borderColor: "var(--color-border-light)" }}>
      <SkeletonLine className="w-2 h-2 rounded-full flex-shrink-0" />
      <SkeletonLine className="h-3 flex-1" />
      <SkeletonLine className="h-5 w-16 rounded-full flex-shrink-0" />
      <SkeletonLine className="h-5 w-20 rounded-lg flex-shrink-0" />
    </div>
  );
}

export function SkeletonKpiGrid({ cols = 4 }: { cols?: number }) {
  return (
    <div className={`grid gap-3 grid-cols-2 sm:grid-cols-${cols}`}>
      {Array.from({ length: cols }).map((_, i) => (
        <div key={i} className="rounded-xl p-4 border bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
          <SkeletonLine className="w-8 h-8 rounded-lg mb-3" />
          <SkeletonLine className="h-7 w-12 mb-1.5" />
          <SkeletonLine className="h-2.5 w-3/4 mb-1" />
          <SkeletonLine className="h-2 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonTabBar({ tabs = 4 }: { tabs?: number }) {
  return (
    <div className="flex gap-1 rounded-xl p-1 mb-6" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border)" }}>
      {Array.from({ length: tabs }).map((_, i) => (
        <SkeletonLine key={i} className="h-10 flex-1 rounded-lg" style={{ opacity: i === 0 ? 1 : 0.5 }} />
      ))}
    </div>
  );
}

export function SkeletonLoadList({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3 rounded-xl border bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
          <SkeletonLine className="w-8 h-8 rounded-lg flex-shrink-0" />
          <div className="flex-1 space-y-1.5">
            <SkeletonLine className="h-3 w-1/3" />
            <SkeletonLine className="h-2 w-1/4" />
          </div>
          <SkeletonLine className="h-5 w-16 rounded-lg flex-shrink-0" />
          <SkeletonLine className="h-5 w-12 rounded-lg flex-shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonPage() {
  return (
    <div className="flex flex-col gap-6">
      <SkeletonLine className="h-8 w-1/3 rounded-lg" />
      <SkeletonLine className="h-4 w-2/3 rounded-lg" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <SkeletonCard rows={2} />
        <SkeletonCard rows={2} />
        <SkeletonCard rows={2} />
      </div>
      <SkeletonTabBar tabs={4} />
      <SkeletonLoadList rows={4} />
    </div>
  );
}

export function SkeletonDashboard() {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <SkeletonLine className="w-12 h-12 rounded-xl flex-shrink-0" />
        <div className="flex-1 space-y-2">
          <SkeletonLine className="h-4 w-1/4" />
          <SkeletonLine className="h-3 w-1/3" />
        </div>
      </div>
      <SkeletonKpiGrid cols={4} />
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-4">
          <SkeletonCard rows={3} />
          <SkeletonCard rows={2} />
        </div>
        <div className="xl:col-span-1 space-y-4">
          <SkeletonCard rows={2} />
          <SkeletonCard rows={2} />
        </div>
      </div>
    </div>
  );
}