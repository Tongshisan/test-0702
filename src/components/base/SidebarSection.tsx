import { motion } from "motion/react";

/**
 * SidebarSection — Reusable frosted-glass section card for right sidebars.
 *
 * Features:
 *   • Sticky frosted-glass header with backdrop blur
 *   • Gentle hover lift on the entire card
 *   • Consistent border / radius / spacing with the One Mind system
 *
 * Usage:
 *   <SidebarSection title="Trending" icon="ri-fire-line">
 *     {content}
 *   </SidebarSection>
 */

interface SidebarSectionProps {
  title?: string;
  icon?: string;
  children: React.ReactNode;
  className?: string;
  headerClassName?: string;
  contentClassName?: string;
  stickyHeader?: boolean;
}

export default function SidebarSection({
  title,
  icon,
  children,
  className = "",
  headerClassName = "",
  contentClassName = "",
  stickyHeader = true,
}: SidebarSectionProps) {
  return (
    <motion.div
      whileHover={{ y: -1 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
      className={`rounded-2xl border overflow-hidden ${className}`}
      style={{
        borderColor: "var(--color-border-light)",
        background: "var(--color-card)",
      }}
    >
      {title && (
        <div
          className={`px-4 py-3 border-b ${stickyHeader ? "sticky top-0 z-10" : ""} ${headerClassName}`}
          style={{
            borderColor: "var(--color-border-light)",
            background: "rgba(255,255,255,0.78)",
            backdropFilter: "blur(12px) saturate(1.2)",
            WebkitBackdropFilter: "blur(12px) saturate(1.2)",
          }}
        >
          <div className="flex items-center gap-2">
            {icon && (
              <i
                className={`${icon} text-xs`}
                style={{ color: "var(--color-ink-muted)" }}
              />
            )}
            <span
              className="text-xs font-bold uppercase tracking-wider"
              style={{ color: "var(--color-ink)" }}
            >
              {title}
            </span>
          </div>
        </div>
      )}
      <div className={`p-4 ${contentClassName}`}>{children}</div>
    </motion.div>
  );
}