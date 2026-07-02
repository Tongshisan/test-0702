/**
 * wiring/WarningPanel.tsx
 * Shows global issues — all colors use theme CSS variables.
 */

import { type ValidationIssue } from "@/lib/atomicComponents";

interface Props {
  issues: ValidationIssue[];
  onDismiss: (id: string) => void;
  /** IDs already shown inline in the CompatibilityCheckBanner — skip them here */
  shownInlineIds?: Set<string>;
}

export default function WarningPanel({ issues, onDismiss, shownInlineIds }: Props) {
  const filteredIssues = shownInlineIds
    ? issues.filter((i) => !shownInlineIds.has(i.id))
    : issues;

  if (filteredIssues.length === 0) return null;

  const errors = filteredIssues.filter((i) => i.severity === "error");
  const warns = filteredIssues.filter((i) => i.severity === "warn");

  return (
    <div
      className="rounded-xl border overflow-hidden mt-3"
      style={{
        background: "var(--color-card)",
        borderColor: errors.length > 0
          ? "color-mix(in srgb, var(--color-danger) 25%, var(--color-border))"
          : "color-mix(in srgb, var(--color-warning) 25%, var(--color-border))",
      }}
    >
      <div
        className="px-3 py-2.5 flex items-center gap-2"
        style={{
          background: errors.length > 0
            ? "color-mix(in srgb, var(--color-danger) 6%, var(--color-surface))"
            : "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))",
          borderBottom: `1px solid ${errors.length > 0
            ? "color-mix(in srgb, var(--color-danger) 18%, var(--color-border))"
            : "color-mix(in srgb, var(--color-warning) 18%, var(--color-border))"}`,
        }}
      >
        <i
          className={`${errors.length > 0 ? "ri-close-circle-line" : "ri-error-warning-line"} text-sm`}
          style={{ color: errors.length > 0 ? "var(--color-danger)" : "var(--color-warning)" }}
        />
        <span
          className="text-xs font-bold"
          style={{ color: errors.length > 0 ? "var(--color-danger)" : "var(--color-warning)" }}
        >
          {errors.length > 0
            ? `${errors.length} critical issue${errors.length > 1 ? "s" : ""}`
            : `${warns.length} warning${warns.length > 1 ? "s" : ""}`}
        </span>
      </div>
      <div className="p-3 space-y-2">
        {errors.map((issue) => (
          <div
            key={issue.id}
            className="flex items-start gap-2 rounded-lg p-2.5"
            style={{ background: "color-mix(in srgb, var(--color-danger) 5%, var(--color-surface))" }}
          >
            <i className="ri-close-circle-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
            <p className="text-[11px] leading-relaxed flex-1" style={{ color: "var(--color-danger)" }}>{issue.message}</p>
            <button
              onClick={() => onDismiss(issue.id)}
              className="text-[9px] flex-shrink-0 cursor-pointer whitespace-nowrap"
              style={{ color: "var(--color-danger)" }}
            >
              Dismiss
            </button>
          </div>
        ))}
        {warns.map((issue) => (
          <div
            key={issue.id}
            className="flex items-start gap-2 rounded-lg p-2.5"
            style={{ background: "color-mix(in srgb, var(--color-warning) 5%, var(--color-surface))" }}
          >
            <i className="ri-error-warning-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-warning)" }} />
            <p className="text-[11px] leading-relaxed flex-1" style={{ color: "var(--color-warning)" }}>{issue.message}</p>
            <button
              onClick={() => onDismiss(issue.id)}
              className="text-[9px] flex-shrink-0 cursor-pointer whitespace-nowrap"
              style={{ color: "var(--color-warning)" }}
            >
              Dismiss
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}