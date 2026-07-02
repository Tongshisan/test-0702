import type { CompatStatus } from "@/lib/systemData";

interface CompatBadgeProps {
  status: CompatStatus;
  message: string;
  compact?: boolean;
}

const STATUS_CONFIG: Record<CompatStatus, { icon: string; color: string; bg: string; border: string; label: string }> = {
  ok:         { icon: "ri-checkbox-circle-fill", color: "var(--color-success)", bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]", label: "OK" },
  marginal:   { icon: "ri-error-warning-fill",   color: "var(--color-warning)", bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]", label: "Marginal" },
  undersized: { icon: "ri-close-circle-fill",    color: "var(--color-danger)",  bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",  border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",  label: "Undersized" },
  unknown:    { icon: "ri-question-line",         color: "var(--color-ink-muted)", bg: "bg-white/5",        border: "border-white/10",       label: "Unknown" },
};

export default function CompatBadge({ status, message, compact = false }: CompatBadgeProps) {
  const cfg = STATUS_CONFIG[status];
  if (compact) {
    return (
      <div
        className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9px] font-bold whitespace-nowrap ${cfg.bg} ${cfg.border}`}
        title={message}
      >
        <i className={`${cfg.icon} text-[9px]`} style={{ color: cfg.color }} />
        <span style={{ color: cfg.color }}>{cfg.label}</span>
      </div>
    );
  }
  return (
    <div className={`flex items-start gap-2 px-3 py-2 rounded-lg border ${cfg.bg} ${cfg.border}`}>
      <div className="w-4 h-4 flex items-center justify-center flex-shrink-0 mt-0.5">
        <i className={`${cfg.icon} text-sm`} style={{ color: cfg.color }} />
      </div>
      <p className="text-xs leading-relaxed" style={{ color: cfg.color }}>{message}</p>
    </div>
  );
}
