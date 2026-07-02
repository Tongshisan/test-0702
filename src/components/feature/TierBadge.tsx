import { useMemo } from "react";

export type UserTier = "scout" | "builder" | "traveller" | "vanlifer" | "fleet" | "installer" | null;

interface TierConfig {
  label: string;
  icon: string;
  color: string;
  bgGradient: string;
  frameStyle: "none" | "simple" | "glow" | "animated";
  badgeStyle: "flat" | "soft" | "premium" | "luxury";
  unlocks: string[];
}

export const TIER_CONFIG: Record<NonNullable<UserTier>, TierConfig> = {
  scout: {
    label: "Scout",
    icon: "ri-compass-3-line",
    color: "var(--color-ink-muted)",
    bgGradient: "var(--color-surface-subtle)",
    frameStyle: "none",
    badgeStyle: "flat",
    unlocks: ["Basic rig avatar", "Standard share card"],
  },
  builder: {
    label: "Builder",
    icon: "ri-hammer-line",
    color: "var(--color-learn)",
    bgGradient: "linear-gradient(135deg, var(--color-surface) 0%, var(--color-success-10) 100%)",
    frameStyle: "simple",
    badgeStyle: "soft",
    unlocks: ["Custom accent colors", "Animated rig avatar", "Premium share card"],
  },
  traveller: {
    label: "Traveller",
    icon: "ri-road-map-line",
    color: "var(--color-warm)",
    bgGradient: "linear-gradient(135deg, var(--color-surface) 0%, var(--color-warm-10) 100%)",
    frameStyle: "simple",
    badgeStyle: "soft",
    unlocks: ["Live monitoring access", "Trip planning tools", "Campsite finder"],
  },
  vanlifer: {
    label: "Vanlifer",
    icon: "ri-vip-crown-line",
    color: "var(--color-build)",
    bgGradient: "linear-gradient(135deg, var(--color-surface) 0%, var(--color-build-10) 100%)",
    frameStyle: "glow",
    badgeStyle: "premium",
    unlocks: ["Gold avatar frame", "Animated badges", "Exclusive backgrounds", "Priority support"],
  },
  fleet: {
    label: "Fleet",
    icon: "ri-shield-star-line",
    color: "var(--color-premium)",
    bgGradient: "linear-gradient(135deg, var(--color-surface) 0%, var(--color-premium-10) 100%)",
    frameStyle: "animated",
    badgeStyle: "luxury",
    unlocks: ["Multi-rig dashboard", "Team branding", "Custom domain", "White-glove onboarding"],
  },
  installer: {
    label: "Installer",
    icon: "ri-tools-line",
    color: "var(--color-cool)",
    bgGradient: "linear-gradient(135deg, var(--color-surface) 0%, var(--color-cool-10) 100%)",
    frameStyle: "glow",
    badgeStyle: "premium",
    unlocks: ["Installer directory listing", "Client management", "White-label PDFs", "Professional toolkit"],
  },
};

interface TierBadgeProps {
  tier: UserTier;
  showLabel?: boolean;
  showUnlocks?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function getTierFromSubscription(
  subscriptionStatus: string | null,
  subscriptionId: string | null
): UserTier {
  if (!subscriptionStatus || subscriptionStatus !== "active") return "scout";
  if (!subscriptionId) return "scout";
  if (subscriptionId.includes("fleet")) return "fleet";
  if (subscriptionId.includes("installer")) return "installer";
  if (subscriptionId.includes("vanlifer")) return "vanlifer";
  if (subscriptionId.includes("builder")) return "builder";
  return "scout";
}

export function useTierConfig(tier: UserTier): TierConfig | null {
  return useMemo(() => {
    if (!tier) return null;
    return TIER_CONFIG[tier];
  }, [tier]);
}

export default function TierBadge({ tier, showLabel = true, showUnlocks = false, size = "md", className = "" }: TierBadgeProps) {
  const config = useTierConfig(tier);

  if (!tier || !config) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full ${size === "sm" ? "px-2 py-0.5 text-[10px]" : size === "lg" ? "px-4 py-2 text-sm" : "px-3 py-1 text-xs"} ${className}`}
        style={{ background: "var(--color-bg)", color: "var(--color-ink-faint)", border: "1px solid var(--color-surface-border)" }}
      >
        <i className="ri-compass-3-line" />
        {showLabel && "Free"}
      </span>
    );
  }

  const sizeClasses = {
    sm: "px-2 py-0.5 text-[10px] gap-1",
    md: "px-3 py-1 text-xs gap-1.5",
    lg: "px-4 py-2 text-sm gap-2",
  };

  const iconSizes = { sm: "text-[10px]", md: "text-xs", lg: "text-sm" };

  return (
    <div className={`inline-flex flex-col ${className}`}>
      <span
        className={`inline-flex items-center rounded-full font-bold ${sizeClasses[size]}`}
        style={{
          background: `${config.color}12`,
          color: config.color,
          border: `1px solid ${config.color}25`,
        }}
      >
        <i className={`${config.icon} ${iconSizes[size]} ${tier === "vanlifer" || tier === "fleet" || tier === "installer" ? "animate-pulse" : ""}`} />
        {showLabel && config.label}
      </span>

      {showUnlocks && (
        <div className="mt-2 space-y-1">
          {config.unlocks.map((unlock) => (
            <div key={unlock} className="flex items-center gap-1.5 text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
              <i className="ri-check-line" style={{ color: config.color }} />
              {unlock}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Avatar Frame — wraps a rig avatar with tier-appropriate styling ─────────
export function TierAvatarFrame({
  tier,
  children,
  size = "md",
}: {
  tier: UserTier;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg";
}) {
  const config = useTierConfig(tier);
  const frameSize = { sm: "w-10 h-10", md: "w-14 h-14", lg: "w-20 h-20" }[size];

  if (!config || config.frameStyle === "none") {
    return <div className={`${frameSize} rounded-xl overflow-hidden`}>{children}</div>;
  }

  const frameStyles: Record<string, React.CSSProperties> = {
    simple: {
      border: `2px solid ${config.color}40`,
      boxShadow: `0 0 0 2px ${config.color}10`,
    },
    glow: {
      border: `2px solid ${config.color}60`,
      boxShadow: `0 0 12px ${config.color}30, 0 0 0 3px ${config.color}15`,
    },
    animated: {
      border: `2px solid ${config.color}60`,
      boxShadow: `0 0 16px ${config.color}40, 0 0 0 4px ${config.color}20`,
      animation: "tierPulse 2s ease-in-out infinite",
    },
  };

  return (
    <div
      className={`${frameSize} rounded-xl overflow-hidden relative`}
      style={frameStyles[config.frameStyle]}
    >
      {children}
      {(tier === "vanlifer" || tier === "fleet" || tier === "installer") && (
        <div
          className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center rounded-full"
          style={{ background: config.color }}
        >
          <i className={`${config.icon} text-[8px] text-white`} />
        </div>
      )}
    </div>
  );
}

// ── Tier Background — applies tier-appropriate background to a container ────
export function TierBackground({
  tier,
  children,
  className = "",
}: {
  tier: UserTier;
  children: React.ReactNode;
  className?: string;
}) {
  const config = useTierConfig(tier);

  return (
    <div
      className={className}
      style={{
        background: config?.bgGradient ?? "var(--color-surface-subtle)",
      }}
    >
      {children}
    </div>
  );
}