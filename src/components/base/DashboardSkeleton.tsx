/**
 * DashboardSkeleton — Premium loading state for the home dashboard.
 * Mirrors the exact layout of CompanionHome → DashboardGrid so the
 * transition from skeleton to real content feels like a curtain lift
 * rather than a jarring flash.
 *
 * Layout: greeting + morning briefing + 6 KPIs + energy flow + 12-col grid
 */

import { SkeletonLine } from "@/components/base/SkeletonLoader";

export default function DashboardSkeleton() {
  return (
    <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-5 pb-28 md:pb-6">
      {/* ── Header row: greeting + badges ── */}
      <div className="mb-5">
        <SkeletonLine className="h-7 w-56 rounded-lg mb-2" />
        <div className="flex items-center gap-2 mt-1 flex-wrap">
          <SkeletonLine className="h-3 w-32 rounded-lg" />
          <SkeletonLine className="h-3 w-20 rounded-lg" />
          <SkeletonLine className="h-3 w-16 rounded-lg" />
          <SkeletonLine className="h-3 w-24 rounded-lg" />
        </div>
      </div>

      {/* ── Morning briefing ── */}
      <div className="mb-5 rounded-2xl border p-4 bg-background-50" style={{ borderColor: "var(--color-border-light)" }}>
        <SkeletonLine className="h-3 w-full rounded-lg mb-2" />
        <SkeletonLine className="h-3 w-4/5 rounded-lg mb-2" />
        <SkeletonLine className="h-3 w-3/5 rounded-lg" />
      </div>

      {/* ── 6 metric cards (same as DashboardGrid) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-5">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="rounded-xl p-4 border bg-background-50"
            style={{ borderColor: "var(--color-border-light)" }}
          >
            <SkeletonLine className="w-8 h-8 rounded-lg mb-3" />
            <SkeletonLine className="h-6 w-14 mb-1.5 rounded-md" />
            <SkeletonLine className="h-2.5 w-24 rounded-md" />
          </div>
        ))}
      </div>

      {/* ── Energy flow diagram (full width) ── */}
      <div className="mb-5 rounded-2xl border p-4 bg-background-50 h-48 flex items-center justify-center" style={{ borderColor: "var(--color-border-light)" }}>
        <SkeletonLine className="h-4 w-40 rounded-md" />
      </div>

      {/* ── Main 12-col grid: left (8) + right (4) ── */}
      <div className="grid grid-cols-12 gap-4 mb-5">
        {/* Left column: weather + power + active loads */}
        <div className="col-span-12 lg:col-span-8 flex flex-col gap-4">
          <div className="rounded-2xl border p-4 bg-background-50 h-56" style={{ borderColor: "var(--color-border-light)" }}>
            <SkeletonLine className="h-3 w-28 rounded-md mb-4" />
            <div className="flex items-center gap-4 h-32">
              <SkeletonLine className="h-20 w-20 rounded-xl" />
              <div className="flex-1 space-y-3">
                <SkeletonLine className="h-4 w-3/4 rounded-md" />
                <SkeletonLine className="h-3 w-1/2 rounded-md" />
                <SkeletonLine className="h-3 w-2/3 rounded-md" />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border p-4 bg-background-50 h-40" style={{ borderColor: "var(--color-border-light)" }}>
            <SkeletonLine className="h-3 w-28 rounded-md mb-4" />
            <div className="space-y-2">
              <SkeletonLine className="h-3 w-full rounded-md" />
              <SkeletonLine className="h-3 w-4/5 rounded-md" />
              <SkeletonLine className="h-3 w-3/5 rounded-md" />
            </div>
          </div>
        </div>

        {/* Right column: notifications, trips, NBA, community, maintenance */}
        <div className="col-span-12 lg:col-span-4 flex flex-col gap-4">
          <div className="rounded-2xl border p-4 bg-background-50 h-32" style={{ borderColor: "var(--color-border-light)" }}>
            <SkeletonLine className="h-3 w-24 rounded-md mb-3" />
            <SkeletonLine className="h-3 w-full rounded-md mb-2" />
            <SkeletonLine className="h-3 w-3/4 rounded-md" />
          </div>

          <div className="rounded-2xl border p-4 bg-background-50 h-32" style={{ borderColor: "var(--color-border-light)" }}>
            <SkeletonLine className="h-3 w-20 rounded-md mb-3" />
            <SkeletonLine className="h-3 w-full rounded-md mb-2" />
            <SkeletonLine className="h-3 w-2/3 rounded-md" />
          </div>

          <div className="rounded-2xl border p-4 bg-background-50 h-28" style={{ borderColor: "var(--color-border-light)" }}>
            <SkeletonLine className="h-3 w-16 rounded-md mb-3" />
            <SkeletonLine className="h-3 w-full rounded-md mb-2" />
            <SkeletonLine className="h-3 w-3/5 rounded-md" />
          </div>
        </div>
      </div>

      {/* ── Quick action dock (bottom) ── */}
      <div className="flex items-center gap-3 flex-wrap">
        <SkeletonLine className="h-10 w-32 rounded-xl" />
        <SkeletonLine className="h-10 w-28 rounded-xl" />
        <SkeletonLine className="h-10 w-36 rounded-xl" />
        <SkeletonLine className="h-10 w-24 rounded-xl" />
      </div>
    </div>
  );
}