/**
 * BuildContextWidget — Sidebar widget showing active rig / sample build info.
 * Replaces inline "Your Build" blocks across hub sidebars.
 */

import SampleBuildPreview from "@/components/feature/SampleBuildPreview";

interface BuildContextWidgetProps {
  system?: { name: string; voltage: number; type: string } | null;
  contextLabel?: string;
  compact?: boolean;
}

export default function BuildContextWidget({ system, contextLabel, compact = false }: BuildContextWidgetProps) {
  if (!system) {
    return <SampleBuildPreview contextLabel={contextLabel} />;
  }

  return (
    <div
      className={`rounded-2xl border ${compact ? "p-3" : "p-4"}`}
      style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
    >
      <p
        className="text-[10px] font-black uppercase tracking-widest mb-3"
        style={{ color: "var(--color-ink-faint)" }}
      >
        Your Rig
      </p>
      <div className="flex items-center gap-2 mb-2">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: "var(--color-surface-muted)" }}
        >
          <i className="ri-stack-line text-xs" style={{ color: "var(--color-build)" }} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>
            {system.name}
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
            {system.voltage}V · {system.type}
          </p>
        </div>
      </div>
      <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
        Your rig specs are used to calculate solar coverage for each trip stop.
      </p>
    </div>
  );
}