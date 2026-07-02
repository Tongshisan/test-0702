/**
 * WattManualFallback — Manual "do this yourself" panel
 *
 * Shown when Watt's context budget is exceeded or an action fails
 * after retry. Gives the user step-by-step manual instructions
 * so they're not left stuck.
 */

import { useState } from "react";

interface ManualStep {
  step: string;
  detail?: string;
}

interface Props {
  actionLabel: string;
  steps: ManualStep[];
  onDismiss: () => void;
  accentColor?: string;
  docLink?: string;
  docLabel?: string;
}

export default function WattManualFallback({
  actionLabel,
  steps,
  onDismiss,
  accentColor = "#c8860a",
  docLink,
  docLabel,
}: Props) {
  const [checked, setChecked] = useState<Set<number>>(new Set());

  const toggleStep = (idx: number) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const allDone = steps.length > 0 && checked.size === steps.length;

  return (
    <div
      className="rounded-xl border p-4 my-2"
      style={{
        background: `color-mix(in srgb, ${accentColor} 4%, var(--color-surface))`,
        borderColor: `color-mix(in srgb, ${accentColor} 20%, var(--color-border))`,
      }}
    >
      <div className="flex items-start gap-3 mb-3">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${accentColor} 12%, transparent)` }}
        >
          <i className="ri-tools-line text-sm" style={{ color: accentColor }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold mb-0.5" style={{ color: accentColor }}>
            Do this yourself — {actionLabel}
          </p>
          <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
            Watt couldn&apos;t complete this automatically. Follow these steps:
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="flex-shrink-0 w-5 h-5 flex items-center justify-center cursor-pointer rounded"
          style={{ color: "var(--color-ink-faint)" }}
        >
          <i className="ri-close-line text-xs" />
        </button>
      </div>

      <div className="space-y-2 mb-3">
        {steps.map((s, idx) => (
          <button
            key={idx}
            onClick={() => toggleStep(idx)}
            className="w-full flex items-start gap-3 p-2.5 rounded-lg cursor-pointer text-left transition-all"
            style={{
              background: checked.has(idx)
                ? `color-mix(in srgb, ${accentColor} 8%, var(--color-surface))`
                : "var(--color-surface-alt)",
              border: `1px solid ${checked.has(idx) ? `color-mix(in srgb, ${accentColor} 22%, var(--color-border))` : "var(--color-surface-border)"}`,
            }}
          >
            <div
              className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0 mt-0.5"
              style={{
                background: checked.has(idx)
                  ? accentColor
                  : "var(--color-surface-muted, #f0ece4)",
                border: `1.5px solid ${checked.has(idx) ? accentColor : "var(--color-border)"}`,
              }}
            >
              {checked.has(idx) && <i className="ri-check-line text-[9px] text-white" />}
            </div>
            <div className="flex-1 min-w-0">
              <p
                className="text-xs font-semibold"
                style={{
                  color: "var(--color-ink)",
                  textDecoration: checked.has(idx) ? "line-through" : "none",
                  opacity: checked.has(idx) ? 0.6 : 1,
                }}
              >
                {s.step}
              </p>
              {s.detail && (
                <p className="text-[10px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                  {s.detail}
                </p>
              )}
            </div>
          </button>
        ))}
      </div>

      {allDone && (
        <div
          className="flex items-center gap-2 rounded-lg p-2.5 mb-3"
          style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}
        >
          <i className="ri-check-double-line text-sm" style={{ color: "#22c55e" }} />
          <p className="text-xs font-bold" style={{ color: "#22c55e" }}>All steps done!</p>
        </div>
      )}

      {docLink && (
        <a
          href={docLink}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="flex items-center gap-2 text-[11px] font-semibold cursor-pointer"
          style={{ color: accentColor }}
        >
          <i className="ri-external-link-line text-[10px]" />
          {docLabel ?? "View full documentation"}
        </a>
      )}
    </div>
  );
}