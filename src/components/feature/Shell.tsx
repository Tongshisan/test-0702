/**
 * Shell — Unified layout wrapper for ALL pages (hubs and non-hubs).
 * Eliminates duplicated layout boilerplate between HubShell and PageShell.
 *
 * Provides: SEO, optional header, content grid with sidebar, footer.
 * Does NOT render navigation — that's handled globally by GlobalAppShell.
 */

import type React from "react";
import Footer from "@/pages/home/components/Footer";
import PageSEO from "@/components/base/PageSEO";
import { useGlobalLayout } from "@/contexts/GlobalLayoutContext";
import MobileSidebarDrawer from "./MobileSidebarDrawer";

export interface ShellProps {
  /** Page content */
  children: React.ReactNode;

  /** SEO */
  seoTitle: string;
  seoDescription: string;
  seoKeywords?: string;
  canonical?: string;
  schema?: Record<string, unknown>;

  /** Everything rendered above the main content grid (hero, tabs, etc.) */
  header?: React.ReactNode;

  /** Optional context bar rendered between header and main content */
  contextBar?: React.ReactNode;

  /** Optional sidebar */
  sidebar?: React.ReactNode;
  sidebarPosition?: "left" | "right";
  sidebarWidth?: string;
  sidebarClassName?: string;
  sidebarStickyTop?: string;

  /** Content layout */
  maxWidth?: string;
  padding?: string;
  contentPadding?: string;
  fullWidth?: boolean;

  /** Footer */
  showFooter?: boolean;
  footerOffset?: string;
  hideFooter?: boolean;

  /** Background override */
  background?: string;

  className?: string;
  contentClassName?: string;

  /** Pre/post content inside main column (hub-specific) */
  beforeMain?: React.ReactNode;
  afterMain?: React.ReactNode;
}

export default function Shell({
  children,
  seoTitle,
  seoDescription,
  seoKeywords,
  canonical,
  schema,
  header,
  contextBar,
  sidebar,
  sidebarPosition = "right",
  sidebarWidth = "w-full lg:w-72",
  sidebarClassName,
  sidebarStickyTop = "lg:top-[100px]",
  maxWidth = "max-w-6xl",
  padding = "px-4 md:px-6",
  contentPadding = "py-4 md:py-6",
  fullWidth = false,
  showFooter = true,
  footerOffset = "mt-8",
  hideFooter = false,
  background = "var(--color-surface)",
  className = "",
  contentClassName = "",
  beforeMain,
  afterMain,
}: ShellProps) {
  // Merge explicit sidebar prop with globally-registered right sidebar content
  const globalLayout = useGlobalLayout();
  const resolvedSidebar = sidebar ?? globalLayout.rightSidebarContent ?? null;
  const hasSidebar = !!resolvedSidebar;

  const sidebarEl = resolvedSidebar ? (
    <div className={`${sidebarClassName ?? sidebarWidth} flex-shrink-0`}>
      <div className={`lg:sticky ${sidebarStickyTop}`}>
        <MobileSidebarDrawer fabIcon="ri-layout-right-line" fabLabel="More">
          {resolvedSidebar}
        </MobileSidebarDrawer>
      </div>
    </div>
  ) : null;

  const shouldShowFooter = showFooter && !hideFooter;

  return (
    <div
      className={`min-h-screen flex flex-col ${className}`}
      style={{ background, color: "var(--color-ink)" }}
    >
      <PageSEO
        title={seoTitle}
        description={seoDescription}
        keywords={seoKeywords ?? ""}
        canonical={canonical ?? ""}
        structuredData={schema}
      />

      <div className="flex-1 flex flex-col">
        {/* Header area (hero, tabs, etc.) */}
        {header}

        {/* Context bar between header and content */}
        {contextBar}

        {/* Main content area */}
        <main
          className={`flex-1 ${fullWidth ? "" : `${maxWidth} mx-auto`} ${padding} ${contentPadding} ${contentClassName}`}
        >
          <div
            className={`flex flex-col ${hasSidebar ? "lg:flex-row" : ""} gap-6`}
          >
            {/* Left sidebar */}
            {hasSidebar && sidebarPosition === "left" && sidebarEl}

            {/* Main content */}
            <div className="flex-1 min-w-0 overflow-hidden">
              {beforeMain}
              {children}
              {afterMain}
            </div>

            {/* Right sidebar */}
            {hasSidebar && sidebarPosition === "right" && sidebarEl}
          </div>
        </main>

        {/* Footer */}
        {shouldShowFooter && (
          <div className={footerOffset}>
            <Footer />
          </div>
        )}
        {/* When footer is hidden, still give content breathing room */}
        {!shouldShowFooter && <div className="pb-12" />}
      </div>
    </div>
  );
}