/**
 * StaggerSummaryBanner — shows the result of an auto-stagger operation.
 *
 * Previously duplicated verbatim in:
 *   - WhatsPluggedInLoadsStep (wizard loads timeline)
 *   - LoadsHourlyTimeline (/loads hourly tab)
 *
 * Props match what both callers need.
 */

interface StaggerEntry {
  label: string;
  watts: number;
  from: string;
  to: string;
}

interface Props {
  /** null = banner hidden, [] = "no stagger needed", [...] = stagger applied */
  summary: StaggerEntry[] | null;
  /** Optional accent color for the "staggered" state (matches rig brand color) */
  accentColor?: string;
}

export default function StaggerSummaryBanner({ summary, accentColor }: Props) {
  const accent = accentColor ?? "var(--color-learn)";
  if (summary === null) return null;

  const noop = summary.length === 0;

  return (
    <div
      className="rounded-xl p-3 sm:p-4 mb-3 transition-all"
      style={{
        background: noop
          ? "color-mix(in srgb, var(--color-success) 6%, var(--color-card))"
          : `color-mix(in srgb, ${accent} 6%, var(--color-card))`,
        border: `1px solid ${
          noop
            ? "color-mix(in srgb, var(--color-success) 20%, var(--color-border))"
            : `color-mix(in srgb, ${accent} 20%, var(--color-border))`
        }`,
      }}
    >
      {noop ? (
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
            style={{ background: "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))" }}
          >
            <i className="ri-check-line text-xs" style={{ color: "var(--color-success)" }} />
          </div>
          <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
            No stagger needed — peak is already as low as it can go.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <div
              className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: `color-mix(in srgb, ${accent} 10%, var(--color-surface))` }}
            >
              <i className="ri-arrow-left-right-line text-xs" style={{ color: accent }} />
            </div>
            <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
              Staggered {summary.length} load{summary.length !== 1 ? "s" : ""} to spread the peak
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {summary.map((s, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full"
                style={{
                  background: "var(--color-surface-muted)",
                  color: "var(--color-ink-muted)",
                  border: "1px solid var(--color-border)",
                }}
              >
                {s.label}{" "}
                <span className="font-bold" style={{ color: "var(--color-ink)" }}>
                  {s.watts}W
                </span>
                <i className="ri-arrow-right-line text-[9px]" />
                {s.from} → {s.to}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}