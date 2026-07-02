import { LoadPriority } from "@/pages/rig-hub/loads/data";

interface Props {
  priority: LoadPriority;
  size?: "sm" | "xs";
  showLabel?: boolean;
}

const PRIORITY_CONFIG: Record<LoadPriority, { label: string; icon: string; bg: string; text: string; dot: string }> = {
  critical: {
    label: "Critical",
    icon: "ri-shield-check-line",
    bg: "bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)]",
    text: "text-[var(--color-danger)]",
    dot: "bg-[var(--color-danger)]",
  },
  flexible: {
    label: "Flexible",
    icon: "ri-settings-3-line",
    bg: "bg-[color-mix(in_srgb,var(--color-warning)_12%,transparent)]",
    text: "text-[var(--color-warning)]",
    dot: "bg-[var(--color-warning)]",
  },
  opportunistic: {
    label: "Opportunistic",
    icon: "ri-leaf-line",
    bg: "bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)]",
    text: "text-[var(--color-success)]",
    dot: "bg-[var(--color-success)]",
  },
};

export default function PriorityBadge({ priority, size = "sm", showLabel = true }: Props) {
  const cfg = PRIORITY_CONFIG[priority];
  if (!cfg) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap bg-[color-mix(in_srgb,var(--color-text-secondary)_12%,transparent)] text-[var(--color-text-secondary)] ${
          size === "xs" ? "px-1.5 py-0.5 text-[9px]" : "px-2 py-0.5 text-[10px]"
        }`}
      >
        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-[var(--color-text-secondary)]" />
        {showLabel && "Unknown"}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap ${cfg.bg} ${cfg.text} ${
        size === "xs" ? "px-1.5 py-0.5 text-[9px]" : "px-2 py-0.5 text-[10px]"
      }`}
    >
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`} />
      {showLabel && cfg.label}
    </span>
  );
}

export { PRIORITY_CONFIG };
export type { Props as PriorityBadgeProps };
