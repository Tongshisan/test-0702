interface Props {
  type: "identity" | "build" | "installer" | "event" | "contributor";
  size?: "sm" | "md";
}

const BADGE_CONFIG: Record<string, { label: string; icon: string; color: string; bg: string; border: string; description: string }> = {
  identity: {
    label: "Verified Identity",
    icon: "ri-shield-check-line",
    color: "#16a34a",
    bg: "rgba(34,197,94,0.08)",
    border: "rgba(34,197,94,0.2)",
    description: "Real name confirmed",
  },
  build: {
    label: "Verified Build",
    icon: "ri-tools-line",
    color: "#f97316",
    bg: "rgba(249,115,22,0.08)",
    border: "rgba(249,115,22,0.2)",
    description: "Build photos verified by community",
  },
  installer: {
    label: "Verified Installer",
    icon: "ri-briefcase-4-line",
    color: "#3b82f6",
    bg: "rgba(59,130,246,0.08)",
    border: "rgba(59,130,246,0.2)",
    description: "Licensed professional",
  },
  event: {
    label: "Event Attendee",
    icon: "ri-calendar-check-line",
    color: "#e8a020",
    bg: "rgba(232,160,32,0.08)",
    border: "rgba(232,160,32,0.2)",
    description: "Met in person at meetup",
  },
  contributor: {
    label: "Top Contributor",
    icon: "ri-star-line",
    color: "#a855f7",
    bg: "rgba(168,85,247,0.08)",
    border: "rgba(168,85,247,0.2)",
    description: "High reputation community member",
  },
};

export default function VerificationBadge({ type, size = "sm" }: Props) {
  const config = BADGE_CONFIG[type];
  if (!config) return null;

  const sizeClasses = size === "sm" ? "text-[9px] px-1.5 py-0.5" : "text-xs px-2 py-1";
  const iconSize = size === "sm" ? "text-[9px]" : "text-xs";

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-semibold whitespace-nowrap ${sizeClasses}`}
      style={{
        background: config.bg,
        color: config.color,
        border: `1px solid ${config.border}`,
      }}
      title={config.description}
    >
      <i className={`${config.icon} ${iconSize}`} />
      {config.label}
    </span>
  );
}