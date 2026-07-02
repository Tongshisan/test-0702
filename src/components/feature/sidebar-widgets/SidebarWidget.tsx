/**
 * SidebarWidget — Base wrapper for ALL sidebar widgets.
 * Enforces consistent card styling, title formatting, and spacing.
 */

interface SidebarWidgetProps {
  title: string;
  icon?: string;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
  titleClassName?: string;
}

export default function SidebarWidget({
  title,
  icon,
  children,
  className = "",
  noPadding = false,
  titleClassName = "",
}: SidebarWidgetProps) {
  return (
    <div
      className={`rounded-2xl border ${noPadding ? "" : "p-4"} ${className}`}
      style={{
        background: "var(--color-card)",
        borderColor: "var(--color-surface-border)",
      }}
    >
      <div className={`flex items-center gap-2 mb-3 ${titleClassName}`}>
        {icon && (
          <i className={`${icon} text-xs`} style={{ color: "var(--color-ink-faint)" }} />
        )}
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
          {title}
        </p>
      </div>
      {children}
    </div>
  );
}