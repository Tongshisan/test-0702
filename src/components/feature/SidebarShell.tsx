/**
 * SidebarShell — Standardized sidebar container with variants.
 *
 * Variants:
 *   learn    — sticky, card wrappers, "Related" / "Continue" pattern
 *   tool     — sticky, card wrappers, "Help" / "Tips" pattern
 *   content  — sticky, card wrappers, "On this page" / "Resources" pattern
 *   dashboard — sticky, card wrappers, "Summary" / "Actions" pattern
 */

import type React from "react";

export type SidebarVariant = "learn" | "tool" | "content" | "dashboard";

interface SidebarSectionProps {
  title: string;
  icon?: string;
  children: React.ReactNode;
  className?: string;
}

export function SidebarSection({ title, icon, children, className = "" }: SidebarSectionProps) {
  return (
    <div
      className={`rounded-xl border mb-4 overflow-hidden ${className}`}
      style={{ background: "#fff", borderColor: "var(--color-surface-border)" }}
    >
      {/* Section header */}
      <div
        className="px-4 py-3 border-b flex items-center gap-2"
        style={{ borderColor: "var(--color-surface-border)", background: "var(--color-surface-alt)" }}
      >
        {icon && <i className={`${icon} text-xs`} style={{ color: "var(--color-ink-faint)" }} />}
        <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
          {title}
        </span>
      </div>
      {/* Section body */}
      <div className="p-4">{children}</div>
    </div>
  );
}

interface SidebarShellProps {
  variant?: SidebarVariant;
  children: React.ReactNode;
  width?: string;
  className?: string;
  stickyTop?: string;
}

export default function SidebarShell({
  variant = "learn",
  children,
  width = "w-full lg:w-72",
  className = "",
  stickyTop = "lg:top-[100px]",
}: SidebarShellProps) {
  return (
    <div className={`${width} flex-shrink-0 ${className}`}>
      <div className={`lg:sticky ${stickyTop}`}>
        {children}
      </div>
    </div>
  );
}

/* ── Quick-start sidebar presets ─────────────────────────── */

export function LearnSidebar({
  relatedLinks,
  continueReading,
  progress,
}: {
  relatedLinks?: { label: string; to: string; icon?: string }[];
  continueReading?: { label: string; to: string; progress: number }[];
  progress?: { label: string; percent: number };
}) {
  return (
    <SidebarShell>
      {progress && (
        <SidebarSection title="Your Progress" icon="ri-line-chart-line">
          <div className="flex items-center justify-between text-xs font-semibold mb-1.5" style={{ color: "var(--color-ink)" }}>
            <span>{progress.label}</span>
            <span>{progress.percent}%</span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-surface-muted)" }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{ width: `${progress.percent}%`, background: "var(--color-learn)" }}
            />
          </div>
        </SidebarSection>
      )}

      {continueReading && continueReading.length > 0 && (
        <SidebarSection title="Continue Reading" icon="ri-book-open-line">
          <div className="flex flex-col gap-2">
            {continueReading.map((item) => (
              <a
                key={item.label}
                href={item.to}
                className="flex items-center gap-2 text-sm font-medium transition-colors group"
                style={{ color: "var(--color-ink-muted)" }}
              >
                <i className="ri-arrow-right-circle-line text-xs group-hover:translate-x-0.5 transition-transform" style={{ color: "var(--color-ink-faint)" }} />
                <span className="group-hover:text-[var(--color-learn)] transition-colors">{item.label}</span>
                <div className="ml-auto h-1 w-8 rounded-full overflow-hidden flex-shrink-0" style={{ background: "var(--color-surface-muted)" }}>
                  <div className="h-full rounded-full" style={{ width: `${item.progress}%`, background: "var(--color-learn)" }} />
                </div>
              </a>
            ))}
          </div>
        </SidebarSection>
      )}

      {relatedLinks && relatedLinks.length > 0 && (
        <SidebarSection title="Related" icon="ri-links-line">
          <div className="flex flex-col gap-2">
            {relatedLinks.map((link) => (
              <a
                key={link.label}
                href={link.to}
                className="flex items-center gap-2 text-sm font-medium transition-colors group"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {link.icon && <i className={`${link.icon} text-xs`} style={{ color: "var(--color-ink-faint)" }} />}
                <span className="group-hover:text-[var(--color-learn)] transition-colors">{link.label}</span>
              </a>
            ))}
          </div>
        </SidebarSection>
      )}
    </SidebarShell>
  );
}

export function ToolSidebar({
  tips,
  resources,
}: {
  tips?: { icon?: string; text: string }[];
  resources?: { label: string; to: string; icon?: string }[];
}) {
  return (
    <SidebarShell variant="tool">
      {tips && tips.length > 0 && (
        <SidebarSection title="Quick Tips" icon="ri-lightbulb-line">
          <div className="flex flex-col gap-3">
            {tips.map((tip, i) => (
              <div key={i} className="flex items-start gap-2">
                <i className={`${tip.icon ?? "ri-lightbulb-line"} text-xs mt-0.5`} style={{ color: "var(--color-warning)" }} />
                <p className="text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{tip.text}</p>
              </div>
            ))}
          </div>
        </SidebarSection>
      )}

      {resources && resources.length > 0 && (
        <SidebarSection title="Resources" icon="ri-links-line">
          <div className="flex flex-col gap-2">
            {resources.map((res) => (
              <a
                key={res.label}
                href={res.to}
                className="flex items-center gap-2 text-sm font-medium transition-colors group"
                style={{ color: "var(--color-ink-muted)" }}
              >
                {res.icon && <i className={`${res.icon} text-xs`} style={{ color: "var(--color-ink-faint)" }} />}
                <span className="group-hover:text-[var(--color-learn)] transition-colors">{res.label}</span>
              </a>
            ))}
          </div>
        </SidebarSection>
      )}
    </SidebarShell>
  );
}