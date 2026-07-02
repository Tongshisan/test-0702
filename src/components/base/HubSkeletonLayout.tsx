/**
 * HubSkeletonLayout — Zero-layout-shift skeleton that mirrors Shell.tsx structure.
 *
 * Provides placeholder bands for:
 *   - Hero band (correct height)
 *   - Tab bar strip
 *   - Content area (card grid placeholders)
 *   - Sidebar (widget placeholders)
 *
 * Uses theme-aware surface colors so it respects dark/light modes.
 */

import type React from "react";

interface HubSkeletonLayoutProps {
  /** Number of content cards to show in main area */
  contentCards?: number;
  /** Number of sidebar widgets to show */
  sidebarWidgets?: number;
  /** Whether to show the hero band */
  showHero?: boolean;
  /** Whether to show the tab bar */
  showTabs?: boolean;
  /** Number of tab placeholders */
  tabCount?: number;
  className?: string;
}

function SkeletonBlock({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div
      className={`rounded-xl animate-pulse ${className}`}
      style={{
        background: "var(--color-surface-subtle)",
        ...style,
      }}
    />
  );
}

export default function HubSkeletonLayout({
  contentCards = 6,
  sidebarWidgets = 4,
  showHero = true,
  showTabs = true,
  tabCount = 5,
  className = "",
}: HubSkeletonLayoutProps) {
  return (
    <div className={`min-h-screen ${className}`}>
      {/* Hero band skeleton */}
      {showHero && (
        <div
          className="relative overflow-hidden"
          style={{
            borderBottom: "1px solid var(--color-surface-border)",
          }}
        >
          <div className="max-w-6xl mx-auto px-4 md:px-6 py-10 md:py-14">
            <div className="flex flex-col lg:flex-row gap-6 lg:gap-10">
              <div className="flex-1 min-w-0 space-y-4">
                <SkeletonBlock className="h-5 w-32" />
                <SkeletonBlock className="h-10 w-3/4 max-w-md" />
                <SkeletonBlock className="h-4 w-full max-w-sm" />
                <div className="flex gap-3 pt-2">
                  <SkeletonBlock className="h-10 w-28" />
                  <SkeletonBlock className="h-10 w-24" />
                </div>
              </div>
              <div className="hidden lg:flex gap-3 items-center">
                <SkeletonBlock className="h-16 w-24" />
                <SkeletonBlock className="h-16 w-24" />
                <SkeletonBlock className="h-16 w-24" />
                <SkeletonBlock className="h-16 w-24" />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab bar skeleton */}
      {showTabs && (
        <div
          className="sticky top-14 z-[40]"
          style={{ borderBottom: "1px solid var(--color-surface-border)" }}
        >
          <div className="max-w-6xl mx-auto px-4 md:px-6">
            <div className="flex items-center gap-2 py-3 overflow-x-auto">
              {Array.from({ length: tabCount }).map((_, i) => (
                <SkeletonBlock key={i} className="h-9 w-24 flex-shrink-0" />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Content + sidebar skeleton */}
      <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 md:py-8">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Main content skeleton */}
          <div className="flex-1 min-w-0 space-y-4">
            {/* Section title */}
            <div className="flex items-center justify-between mb-2">
              <SkeletonBlock className="h-5 w-40" />
              <SkeletonBlock className="h-5 w-20" />
            </div>
            {/* Card grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {Array.from({ length: contentCards }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-2xl border overflow-hidden"
                  style={{
                    background: "var(--color-card)",
                    borderColor: "var(--color-surface-border)",
                  }}
                >
                  <SkeletonBlock className="h-40 w-full rounded-none" />
                  <div className="p-4 space-y-3">
                    <SkeletonBlock className="h-4 w-3/4" />
                    <SkeletonBlock className="h-3 w-full" />
                    <SkeletonBlock className="h-3 w-2/3" />
                    <div className="flex gap-1.5 pt-1">
                      <SkeletonBlock className="h-5 w-14" />
                      <SkeletonBlock className="h-5 w-16" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Sidebar skeleton */}
          <div className="w-full lg:w-72 flex-shrink-0 space-y-4">
            {Array.from({ length: sidebarWidgets }).map((_, i) => (
              <div
                key={i}
                className="rounded-2xl border p-4 space-y-3"
                style={{
                  background: "var(--color-card)",
                  borderColor: "var(--color-surface-border)",
                }}
              >
                <div className="flex items-center gap-2">
                  <SkeletonBlock className="h-5 w-5 rounded-md" />
                  <SkeletonBlock className="h-3 w-24" />
                </div>
                <SkeletonBlock className="h-3 w-full" />
                <SkeletonBlock className="h-3 w-4/5" />
                {i % 2 === 0 && <SkeletonBlock className="h-8 w-full rounded-lg mt-2" />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}