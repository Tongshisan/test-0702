/**
 * RigsListSkeleton — loading state for the BuildListPage (My Rigs).
 * Mirrors the HubShell layout: hero stat ribbon, tab bar,
 * right sidebar, and main grid of rig cards.
 */

import { SkeletonLine } from "@/components/base/SkeletonLoader";

export default function RigsListSkeleton() {
  return (
    <div className="min-h-screen" style={{ background: "var(--color-surface)" }}>
      {/* ── Hero stat ribbon (4 stats) ── */}
      <div className="border-b border-background-200/70">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <div className="flex items-center gap-2 py-3">
            <div className="w-8 h-8 rounded-lg flex-shrink-0 skeleton-shimmer" />
            <SkeletonLine className="h-5 w-20 rounded-md" />
            <div className="hidden md:grid grid-cols-4 gap-3 ml-auto">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex flex-col items-center gap-1 px-3 py-1 rounded-lg">
                  <SkeletonLine className="h-2.5 w-10 rounded-md" />
                  <SkeletonLine className="h-5 w-12 rounded-md" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Tab bar ── */}
      <div className="sticky top-14 z-[40] border-b border-background-200/70 bg-background-50">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <div className="flex items-center overflow-x-auto gap-1 py-1">
            <SkeletonLine className="h-10 w-24 rounded-lg flex-shrink-0" />
          </div>
        </div>
      </div>

      {/* ── Main content area ── */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* ── Right Sidebar (first on mobile) ── */}
          <div className="w-full lg:w-64 lg:order-2 flex-shrink-0">
            <div className="flex flex-col gap-4">
              {/* Fleet stats card */}
              <div className="rounded-xl border p-4 bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
                <SkeletonLine className="h-2.5 w-16 rounded-md mb-3" />
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <SkeletonLine className="h-3 w-12 rounded-md" />
                    <SkeletonLine className="h-5 w-8 rounded-md" />
                  </div>
                  <div className="flex items-center justify-between">
                    <SkeletonLine className="h-3 w-10 rounded-md" />
                    <SkeletonLine className="h-5 w-8 rounded-md" />
                  </div>
                  <div className="flex items-center justify-between">
                    <SkeletonLine className="h-3 w-14 rounded-md" />
                    <SkeletonLine className="h-5 w-8 rounded-md" />
                  </div>
                </div>
              </div>

              {/* Quick actions card */}
              <div className="rounded-xl border p-4 bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
                <SkeletonLine className="h-2.5 w-20 rounded-md mb-3" />
                <div className="flex flex-col gap-2">
                  <SkeletonLine className="h-9 w-full rounded-xl" />
                  <SkeletonLine className="h-9 w-full rounded-xl" />
                  <SkeletonLine className="h-9 w-full rounded-xl" />
                </div>
              </div>

              {/* Upgrade nudge card */}
              <div className="rounded-xl border p-4 bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
                <SkeletonLine className="h-2.5 w-24 rounded-md mb-3" />
                <SkeletonLine className="h-3 w-full rounded-md mb-2" />
                <SkeletonLine className="h-3 w-3/4 rounded-md mb-3" />
                <SkeletonLine className="h-9 w-full rounded-xl" />
              </div>

              {/* Activity feed card */}
              <div className="rounded-xl border overflow-hidden bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
                <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-border-light)" }}>
                  <SkeletonLine className="h-2.5 w-20 rounded-md" />
                </div>
                <div className="flex flex-col gap-0">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 skeleton-shimmer" />
                      <SkeletonLine className="h-2.5 flex-1 rounded-md" />
                      <SkeletonLine className="h-2.5 w-12 rounded-md" />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* ── Main Content (left) ── */}
          <div className="flex-1 lg:order-1 space-y-6">
            {/* Draft notice card */}
            <div className="rounded-2xl border overflow-hidden" style={{ borderColor: "var(--color-border-light)" }}>
              <div className="px-4 py-3 flex items-center gap-3" style={{ background: "var(--color-surface-muted)" }}>
                <div className="w-8 h-8 rounded-lg flex-shrink-0 skeleton-shimmer" />
                <div className="flex-1 space-y-1">
                  <SkeletonLine className="h-3 w-36 rounded-md" />
                  <SkeletonLine className="h-2 w-48 rounded-md" />
                </div>
              </div>
              <div className="px-4 py-3 flex items-center gap-3 bg-background-50">
                <SkeletonLine className="h-9 w-36 rounded-xl" />
                <SkeletonLine className="h-9 w-32 rounded-xl" />
              </div>
            </div>

            {/* Search + sort bar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <SkeletonLine className="h-11 w-full rounded-xl" />
              </div>
              <SkeletonLine className="h-11 w-28 rounded-xl" />
              <SkeletonLine className="h-11 w-24 rounded-xl" />
            </div>

            {/* Filter chips */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <SkeletonLine className="h-7 w-12 rounded-lg" />
              <SkeletonLine className="h-7 w-20 rounded-lg" />
              <SkeletonLine className="h-7 w-16 rounded-lg" />
              <SkeletonLine className="h-7 w-14 rounded-lg" />
              <SkeletonLine className="h-7 w-18 rounded-lg" />
            </div>

            {/* Rig cards grid — 2 cols */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-2xl border overflow-hidden bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
                  {/* Card image area */}
                  <div className="h-40 skeleton-shimmer" />

                  {/* Card body */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl flex-shrink-0 skeleton-shimmer" />
                      <div className="flex-1 space-y-1.5">
                        <SkeletonLine className="h-4 w-3/4 rounded-md" />
                        <SkeletonLine className="h-3 w-1/2 rounded-md" />
                      </div>
                      <SkeletonLine className="h-6 w-6 rounded-md" />
                    </div>

                    {/* Health bar */}
                    <div className="space-y-1">
                      <SkeletonLine className="h-2 w-full rounded-full" />
                      <div className="flex items-center justify-between">
                        <SkeletonLine className="h-2 w-10 rounded-md" />
                        <SkeletonLine className="h-2 w-8 rounded-md" />
                      </div>
                    </div>

                    {/* Component chips */}
                    <div className="flex flex-wrap gap-1.5">
                      <SkeletonLine className="h-5 w-16 rounded-full" />
                      <SkeletonLine className="h-5 w-20 rounded-full" />
                      <SkeletonLine className="h-5 w-14 rounded-full" />
                      <SkeletonLine className="h-5 w-24 rounded-full" />
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-2 pt-1">
                      <SkeletonLine className="h-9 flex-1 rounded-xl" />
                      <SkeletonLine className="h-9 w-9 rounded-xl" />
                    </div>
                  </div>
                </div>
              ))}

              {/* Add another rig card */}
              <div className="rounded-2xl border-2 border-dashed p-8 flex flex-col items-center justify-center gap-4 min-h-[280px] w-full" style={{ borderColor: "var(--color-border-light)" }}>
                <div className="w-12 h-12 rounded-xl skeleton-shimmer" />
                <div className="text-center space-y-1">
                  <SkeletonLine className="h-4 w-28 rounded-md mx-auto" />
                  <SkeletonLine className="h-3 w-36 rounded-md mx-auto" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}