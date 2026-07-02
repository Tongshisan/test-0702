/**
 * ContentFreshness — Displays a "last verified / updated" date badge for content pages.
 * Use on technical content (guides, troubleshooting, glossary, electrical basics, etc.)
 * to signal to users and search engines when the content was last reviewed.
 */

interface ContentFreshnessProps {
  /** ISO date string (e.g. "2025-11-15") or full ISO timestamp */
  lastUpdated: string;
  /** Optional reviewer name/team label */
  reviewedBy?: string;
  /** Compact mode — single line badge */
  compact?: boolean;
  /** Theme — for light or dark page backgrounds */
  theme?: "light" | "dark";
  /** Optional label override */
  label?: string;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
}

function getAgeDays(iso: string): number {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 0;
  return Math.floor((Date.now() - d.getTime()) / 86400000);
}

function getFreshnessStatus(ageDays: number): { label: string; color: string; icon: string } {
  if (ageDays <= 90) {
    return { label: "Recently verified", color: "var(--color-success)", icon: "ri-checkbox-circle-line" };
  }
  if (ageDays <= 365) {
    return { label: "Verified this year", color: "#ca8a04", icon: "ri-time-line" };
  }
  return { label: "May need review", color: "#9ca3af", icon: "ri-information-line" };
}

export default function ContentFreshness({
  lastUpdated,
  reviewedBy,
  compact = false,
  theme = "light",
  label = "Last verified",
}: ContentFreshnessProps) {
  const ageDays = getAgeDays(lastUpdated);
  const status = getFreshnessStatus(ageDays);
  const dateStr = formatDate(lastUpdated);

  const textMuted = theme === "dark" ? "rgba(255,255,255,0.35)" : "#9ca3af";
  const textBase = theme === "dark" ? "rgba(255,255,255,0.6)" : "#6b7280";
  const bg = theme === "dark" ? "rgba(255,255,255,0.04)" : "#f9fafb";
  const border = theme === "dark" ? "rgba(255,255,255,0.08)" : "#e5e7eb";

  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1.5 text-[10px] font-medium px-2 py-1 rounded-full"
        style={{ background: bg, border: `1px solid ${border}`, color: textMuted }}
        title={`${label}: ${dateStr}`}
      >
        <i className={`${status.icon} text-[9px]`} style={{ color: status.color }} />
        <span>{label} {dateStr}</span>
      </span>
    );
  }

  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl"
      style={{ background: bg, border: `1px solid ${border}` }}
    >
      <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${status.color}12` }}>
        <i className={`${status.icon} text-sm`} style={{ color: status.color }} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-xs font-semibold" style={{ color: textBase }}>
            {label}: <strong style={{ color: theme === "light" ? "#374151" : "rgba(255,255,255,0.8)" }}>{dateStr}</strong>
          </p>
          <span
            className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
            style={{ background: `${status.color}12`, color: status.color }}
          >
            {status.label}
          </span>
        </div>
        {reviewedBy && (
          <p className="text-[10px] mt-0.5" style={{ color: textMuted }}>
            by {reviewedBy}
          </p>
        )}
      </div>
    </div>
  );
}