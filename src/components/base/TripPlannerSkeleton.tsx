/**
 * TripPlannerSkeleton — loading state for the Trip Planner page.
 * Mirrors the HubShell layout: hero stat ribbon, tab bar,
 * right sidebar (new trip form + trip list), and main content (trip header + stops).
 */

import { SkeletonLine } from "@/components/base/SkeletonLoader";

export default function TripPlannerSkeleton() {
  return (
    <div className="min-h-screen" style={{ background: "var(--color-surface)" }}>
      {/* ── Hero stat ribbon (4 stats) ── */}
      <div className="border-b border-background-200/70">
        <div className="max-w-7xl mx-auto px-4 md:px-6">
          <div className="flex items-center gap-2 py-3">
            <div className="w-8 h-8 rounded-lg flex-shrink-0 skeleton-shimmer" />
            <SkeletonLine className="h-5 w-32 rounded-md" />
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
            {["Planner", "Viability", "Journal", "Templates"].map((_, i) => (
              <SkeletonLine
                key={i}
                className="h-10 w-22 rounded-lg flex-shrink-0"
                style={{ opacity: i === 0 ? 1 : 0.5 }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ── Main content area ── */}
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-6">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* ── Right Sidebar (first on mobile for content flow) ── */}
          <div className="w-full lg:w-72 lg:order-2 flex-shrink-0">
            <div className="flex flex-col gap-4">
              {/* New Trip form card */}
              <div className="rounded-xl border p-4 bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
                <SkeletonLine className="h-2.5 w-16 rounded-md mb-3" />
                <div className="flex flex-col gap-2.5">
                  <SkeletonLine className="h-10 w-full rounded-xl" />
                  <SkeletonLine className="h-10 w-full rounded-xl" />
                  <SkeletonLine className="h-9 w-full rounded-xl" />
                </div>
              </div>

              {/* AI Trip Builder shortcut */}
              <div className="rounded-xl border p-4 bg-foreground-900 flex items-center gap-3" style={{ borderColor: "var(--color-border-light)" }}>
                <div className="w-9 h-9 rounded-xl flex-shrink-0 skeleton-shimmer" />
                <div className="flex-1 space-y-1.5">
                  <SkeletonLine className="h-3 w-28 rounded-md" />
                  <SkeletonLine className="h-2 w-40 rounded-md" />
                </div>
                <SkeletonLine className="h-4 w-4 rounded-md" />
              </div>

              {/* Trip list card */}
              <div className="rounded-xl border overflow-hidden bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
                <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-border-light)" }}>
                  <SkeletonLine className="h-2.5 w-20 rounded-md" />
                </div>
                <div className="flex flex-col gap-1 p-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="rounded-xl border p-3 bg-background-50" style={{ borderColor: "var(--color-border-light)", opacity: 1 - i * 0.2 }}>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <SkeletonLine className="h-3 w-28 rounded-md" />
                        <SkeletonLine className="h-4 w-10 rounded-full" />
                      </div>
                      <SkeletonLine className="h-2 w-36 rounded-md" />
                    </div>
                  ))}
                </div>
              </div>

              {/* Related card */}
              <div className="rounded-xl border p-4 bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
                <SkeletonLine className="h-2.5 w-14 rounded-md mb-3" />
                <div className="flex flex-col gap-2">
                  <SkeletonLine className="h-9 w-full rounded-xl" />
                  <SkeletonLine className="h-9 w-full rounded-xl" />
                  <SkeletonLine className="h-9 w-full rounded-xl" />
                </div>
              </div>
            </div>
          </div>

          {/* ── Main Content (left) ── */}
          <div className="flex-1 lg:order-1 space-y-5">
            {/* Trip header row */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <SkeletonLine className="h-6 w-56 rounded-md" />
                <SkeletonLine className="h-3.5 w-44 rounded-md" />
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <SkeletonLine className="h-9 w-20 rounded-xl" />
                <SkeletonLine className="h-9 w-20 rounded-xl" />
                <SkeletonLine className="h-9 w-24 rounded-xl" />
                <SkeletonLine className="h-9 w-24 rounded-xl" />
              </div>
            </div>

            {/* Vehicle dimension banner */}
            <div className="rounded-xl border p-3 bg-background-50 h-10" style={{ borderColor: "var(--color-border-light)" }}>
              <SkeletonLine className="h-3 w-64 rounded-md" />
            </div>

            {/* Weather info bar */}
            <div className="rounded-xl border px-3 py-2 bg-accent-50/40 h-9" style={{ borderColor: "var(--color-border-light)" }}>
              <SkeletonLine className="h-2.5 w-48 rounded-md" />
            </div>

            {/* Weather alerts placeholder */}
            <div className="rounded-2xl border p-4 bg-background-50 h-20" style={{ borderColor: "var(--color-border-light)" }}>
              <SkeletonLine className="h-3 w-28 rounded-md mb-3" />
              <div className="flex gap-3">
                <SkeletonLine className="h-10 w-20 rounded-lg" />
                <SkeletonLine className="h-10 w-20 rounded-lg" />
                <SkeletonLine className="h-10 w-20 rounded-lg" />
              </div>
            </div>

            {/* Trip summary card */}
            <div className="rounded-2xl border p-4 bg-background-50 h-24" style={{ borderColor: "var(--color-border-light)" }}>
              <SkeletonLine className="h-3 w-24 rounded-md mb-3" />
              <div className="grid grid-cols-4 gap-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="text-center">
                    <SkeletonLine className="h-6 w-10 rounded-md mx-auto mb-1" />
                    <SkeletonLine className="h-2 w-12 rounded-md mx-auto" />
                  </div>
                ))}
              </div>
            </div>

            {/* Map placeholder */}
            <div className="rounded-2xl border bg-background-50 h-48 flex items-center justify-center" style={{ borderColor: "var(--color-border-light)" }}>
              <SkeletonLine className="h-3 w-32 rounded-md" />
            </div>

            {/* Stop cards */}
            <div className="space-y-2">
              <SkeletonLine className="h-2.5 w-36 rounded-md mb-1" />
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-2xl border p-4 bg-background-50" style={{ borderColor: "var(--color-border-light)", opacity: 1 - i * 0.15 }}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full flex-shrink-0 skeleton-shimmer" />
                    <div className="flex-1 space-y-2">
                      <div className="flex items-center justify-between">
                        <SkeletonLine className="h-3.5 w-36 rounded-md" />
                        <SkeletonLine className="h-5 w-14 rounded-full" />
                      </div>
                      <div className="flex items-center gap-3">
                        <SkeletonLine className="h-2.5 w-24 rounded-md" />
                        <SkeletonLine className="h-2.5 w-20 rounded-md" />
                        <SkeletonLine className="h-2.5 w-28 rounded-md" />
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <SkeletonLine className="h-5 w-16 rounded-full" />
                        <SkeletonLine className="h-5 w-14 rounded-full" />
                        <SkeletonLine className="h-5 w-20 rounded-full" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <div className="rounded-2xl border-2 border-dashed py-4 flex items-center justify-center" style={{ borderColor: "var(--color-border-light)" }}>
                <SkeletonLine className="h-3 w-28 rounded-md" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}