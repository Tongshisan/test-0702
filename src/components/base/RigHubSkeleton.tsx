/**
 * RigHubSkeleton — Premium loading state for the Rig Hub page.
 * Mirrors the exact HubShell layout: compact ribbon header, tab bar,
 * 3-col main + 1-col sidebar, so the page feels instant and the
 * transition from skeleton to real content is a smooth curtain lift.
 */

import { SkeletonLine, SkeletonCard } from "@/components/base/SkeletonLoader";

export default function RigHubSkeleton() {
  return (
    <div>
      {/* ── Compact ribbon header (56px) ── */}
      <div className="border-b border-background-200/70 overflow-hidden">
        <div className="max-w-full mx-auto px-4 md:px-6 h-14 flex items-center gap-3">
          <SkeletonLine className="w-8 h-8 rounded-lg flex-shrink-0" />
          <SkeletonLine className="h-4 w-40 rounded-md" />
          <div className="hidden md:flex items-center gap-2 ml-auto">
            <SkeletonLine className="h-4 w-16 rounded-md" />
            <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>·</span>
            <SkeletonLine className="h-4 w-16 rounded-md" />
            <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>·</span>
            <SkeletonLine className="h-4 w-16 rounded-md" />
            <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>·</span>
            <SkeletonLine className="h-4 w-16 rounded-md" />
          </div>
        </div>
      </div>

      {/* ── Sticky tab bar ── */}
      <div className="sticky top-14 z-[40] border-b border-background-200/70 bg-background-50">
        <div className="max-w-full mx-auto px-4 md:px-6">
          <div className="flex items-center overflow-x-auto gap-1 py-1">
            {Array.from({ length: 7 }).map((_, i) => (
              <SkeletonLine
                key={i}
                className="h-10 w-20 rounded-lg flex-shrink-0"
                style={{ opacity: i === 0 ? 1 : 0.5 }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ── Main content area ── */}
      <div className="max-w-full mx-auto px-4 md:px-6 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-5">
          {/* Main content (3 cols) */}
          <div className="lg:col-span-3 space-y-5">
            {/* Season overview card */}
            <div className="rounded-2xl border p-4 bg-background-50 h-48" style={{ borderColor: "var(--color-border-light)" }}>
              <SkeletonLine className="h-3 w-28 rounded-md mb-4" />
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="flex flex-col items-center gap-2">
                    <SkeletonLine className="h-3 w-12 rounded-md" />
                    <SkeletonLine className="h-12 w-12 rounded-xl" />
                    <SkeletonLine className="h-3 w-16 rounded-md" />
                  </div>
                ))}
              </div>
            </div>

            <SkeletonCard rows={3} className="bg-background-50" />
            <SkeletonCard rows={2} className="bg-background-50" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SkeletonCard rows={2} className="bg-background-50" />
              <SkeletonCard rows={2} className="bg-background-50" />
            </div>
          </div>

          {/* Sidebar (1 col) */}
          <div className="lg:col-span-1 space-y-4">
            {/* Identity card skeleton */}
            <div className="rounded-2xl border p-4 bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
              <SkeletonLine className="h-28 w-full rounded-xl mb-3" />
              <SkeletonLine className="h-5 w-3/4 rounded-md mb-2" />
              <SkeletonLine className="h-3 w-1/2 rounded-md mb-2" />
              <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                <SkeletonLine className="h-5 w-16 rounded-full" />
                <SkeletonLine className="h-5 w-12 rounded-full" />
                <SkeletonLine className="h-5 w-20 rounded-full" />
              </div>
            </div>

            <SkeletonCard rows={2} className="bg-background-50" />
            <SkeletonCard rows={2} className="bg-background-50" />
          </div>
        </div>
      </div>
    </div>
  );
}