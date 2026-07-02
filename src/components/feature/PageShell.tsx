/**
 * PageShell — Universal page wrapper for ALL non-hub pages.
 * Thin wrapper around the unified Shell component.
 *
 * Provides: optional hero + content + optional sidebar + Footer
 * Handles: max-width, padding, background
 *
 * NOTE: Navigation is now handled by GlobalAppShell (UtilityTopBar for all users,
 * DashboardSidebar for logged-in). PageShell no longer renders a navbar — the hideNavbar
 * prop is kept for backward compatibility but is ignored.
 */

import Shell from "@/components/feature/Shell";

interface PageShellProps {
  /** Page content */
  children: React.ReactNode;

  /** SEO */
  seoTitle: string;
  seoDescription: string;
  seoKeywords?: string;
  canonical?: string;

  /** Optional hero rendered inside the shell */
  hero?: React.ReactNode;

  /** Optional sidebar */
  sidebar?: React.ReactNode;
  sidebarPosition?: "left" | "right";
  sidebarWidth?: string;

  /** Content layout */
  maxWidth?: string;
  padding?: string;
  contentPadding?: string;
  fullWidth?: boolean;

  showFooter?: boolean;
  footerOffset?: string;

  /** Override default background */
  background?: string;

  /** Deprecated — kept for backward compatibility. Navigation is now global. */
  hideNavbar?: boolean;

  className?: string;
  contentClassName?: string;
}

export default function PageShell({
  children,
  seoTitle,
  seoDescription,
  seoKeywords,
  canonical,
  hero,
  sidebar,
  sidebarPosition = "right",
  sidebarWidth = "w-full lg:w-72",
  maxWidth = "max-w-6xl",
  padding = "px-4 md:px-6",
  contentPadding = "py-6 md:py-8",
  fullWidth = false,
  showFooter = true,
  footerOffset = "mt-8",
  background = "var(--color-surface)",
  className = "",
  contentClassName = "",
}: PageShellProps) {
  return (
    <Shell
      seoTitle={seoTitle}
      seoDescription={seoDescription}
      seoKeywords={seoKeywords}
      canonical={canonical}
      header={hero}
      sidebar={sidebar}
      sidebarPosition={sidebarPosition}
      sidebarWidth={sidebarWidth}
      maxWidth={maxWidth}
      padding={padding}
      contentPadding={contentPadding}
      fullWidth={fullWidth}
      showFooter={showFooter}
      footerOffset={footerOffset}
      background={background}
      className={className}
      contentClassName={contentClassName}
    >
      {children}
    </Shell>
  );
}