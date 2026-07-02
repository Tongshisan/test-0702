import { SkeletonLine, SkeletonCard, SkeletonTabBar } from "./SkeletonLoader";

/**
 * PageSkeleton — premium loading state that mimics real page layout.
 * Replaces the generic spinner with a skeleton that looks like the
 * actual page structure, eliminating the jarring blank → spinner → content
 * flash and making navigation feel instant even on slow connections.
 */
export default function PageSkeleton() {
  return (
    <div
      className="min-h-screen flex flex-col gap-0"
      style={{ background: "var(--color-surface, #f8f6f1)" }}
    >
      {/* 1. Nav bar skeleton — mimics the real glassmorphism navbar */}
      <div
        className="sticky top-0 z-50 flex items-center gap-3 px-4 md:px-6 h-[62px]"
        style={{
          background: "rgba(252,251,248,0.97)",
          backdropFilter: "blur(24px)",
          borderBottom: "1px solid var(--color-surface-border, #e8e3da)",
        }}
      >
        {/* Logo */}
        <SkeletonLine className="w-8 h-8 rounded-xl flex-shrink-0" />
        <SkeletonLine className="h-4 w-40 hidden sm:block flex-shrink-0" />

        {/* Nav items */}
        <div className="hidden md:flex items-center gap-2 flex-1 ml-4">
          <SkeletonLine className="h-6 w-16 rounded-lg" />
          <SkeletonLine className="h-6 w-20 rounded-lg" />
          <SkeletonLine className="h-6 w-14 rounded-lg" />
          <SkeletonLine className="h-6 w-16 rounded-lg" />
          <SkeletonLine className="h-6 w-20 rounded-lg" />
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-2 ml-auto">
          <SkeletonLine className="h-8 w-24 rounded-xl hidden md:block" />
          <SkeletonLine className="h-8 w-8 rounded-lg" />
          <SkeletonLine className="h-8 w-8 rounded-lg md:hidden" />
        </div>
      </div>

      {/* 2. Page header / hero skeleton */}
      <div className="px-4 md:px-6 pt-6 pb-4 max-w-[1440px] mx-auto w-full">
        <div className="flex flex-col gap-3">
          <SkeletonLine className="h-8 w-2/3 md:w-1/3 rounded-lg" />
          <SkeletonLine className="h-4 w-1/2 md:w-1/4 rounded-lg" />
        </div>
      </div>

      {/* 3. Tab bar skeleton */}
      <div className="px-4 md:px-6 max-w-[1440px] mx-auto w-full">
        <SkeletonTabBar tabs={4} />
      </div>

      {/* 4. KPI grid skeleton */}
      <div className="px-4 md:px-6 max-w-[1440px] mx-auto w-full">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl p-4 border bg-white"
              style={{ borderColor: "var(--color-border-light, #e8e3da)" }}
            >
              <SkeletonLine className="w-8 h-8 rounded-lg mb-3" />
              <SkeletonLine className="h-7 w-16 mb-1.5" />
              <SkeletonLine className="h-2.5 w-3/4" />
            </div>
          ))}
        </div>
      </div>

      {/* 5. Main content: 2/3 + 1/3 layout — matches most dashboard/tool pages */}
      <div className="px-4 md:px-6 pb-12 max-w-[1440px] mx-auto w-full flex-1">
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          {/* Left column — 2/3 */}
          <div className="xl:col-span-2 flex flex-col gap-5">
            <SkeletonCard rows={3} />
            <SkeletonCard rows={2} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <SkeletonCard rows={2} />
              <SkeletonCard rows={2} />
            </div>
          </div>

          {/* Right column — 1/3 */}
          <div className="xl:col-span-1 flex flex-col gap-5">
            <SkeletonCard rows={2} />
            <SkeletonCard rows={2} />
          </div>
        </div>
      </div>

      {/* 6. Bottom padding for mobile tab bar */}
      <div className="h-[60px] md:hidden" />
    </div>
  );
}