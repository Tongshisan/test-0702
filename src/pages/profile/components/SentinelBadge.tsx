import { useMemo } from "react";

interface SentinelBadgeProps {
  points: number;
  level: string;
  contributionCount?: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}

const TIER_META: Record<string, { label: string; icon: string; color: string; bg: string; border: string; minPts: number }> = {
  sentinel: { label: "Sentinel", icon: "ri-star-line", color: "#f59e0b", bg: "#f59e0b12", border: "#f59e0b30", minPts: 2500 },
  guardian: { label: "Guardian", icon: "ri-shield-user-line", color: "#22c55e", bg: "#22c55e12", border: "#22c55e30", minPts: 1000 },
  sleuth: { label: "Sleuth", icon: "ri-search-eye-line", color: "#06b6d4", bg: "#06b6d412", border: "#06b6d430", minPts: 500 },
  spotter: { label: "Spotter", icon: "ri-eye-line", color: "#8b5cf6", bg: "#8b5cf612", border: "#8b5cf630", minPts: 100 },
  scout: { label: "Scout", icon: "ri-compass-3-line", color: "#6b7280", bg: "#6b728012", border: "#6b728030", minPts: 0 },
};

export default function SentinelBadge({
  points,
  level,
  contributionCount,
  size = "md",
  showLabel = true,
}: SentinelBadgeProps) {
  const tier = TIER_META[level] ?? TIER_META.scout;

  const sizeClasses = useMemo(() => {
    switch (size) {
      case "sm": return { container: "px-2 py-0.5 gap-1", icon: "w-4 h-4 text-[10px]", text: "text-[10px]", count: "text-[9px]" };
      case "lg": return { container: "px-4 py-2 gap-2", icon: "w-8 h-8 text-base", text: "text-sm", count: "text-xs" };
      default: return { container: "px-3 py-1 gap-1.5", icon: "w-5 h-5 text-xs", text: "text-xs", count: "text-[10px]" };
    }
  }, [size]);

  return (
    <div
      className={`inline-flex items-center rounded-full ${sizeClasses.container}`}
      style={{ background: tier.bg, border: `1px solid ${tier.border}` }}
      title={`${tier.label} tier · ${points.toLocaleString()} points · ${contributionCount ?? 0} contributions`}
    >
      <div className={`${sizeClasses.icon} flex items-center justify-center rounded-full flex-shrink-0`} style={{ background: `${tier.color}15` }}>
        <i className={tier.icon} style={{ color: tier.color }} />
      </div>
      {showLabel && (
        <span className={`font-bold ${sizeClasses.text}`} style={{ color: tier.color }}>
          {tier.label}
        </span>
      )}
      {contributionCount !== undefined && contributionCount > 0 && (
        <span className={`font-semibold ${sizeClasses.count}`} style={{ color: tier.color, opacity: 0.7 }}>
          {contributionCount}
        </span>
      )}
    </div>
  );
}