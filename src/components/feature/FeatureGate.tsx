/**
 * FeatureGate — Wraps any paid feature and renders either the feature or an upsell CTA.
 *
 * Usage:
 *   <FeatureGate feature="wire_diagram">
 *     <WireDiagramComponent />
 *   </FeatureGate>
 *
 *   // With custom fallback:
 *   <FeatureGate feature="trip_planner" fallback={<MyCustomUpsell />}>
 *     <TripPlannerComponent />
 *   </FeatureGate>
 *
 *   // Inline (no children, just renders the gate):
 *   <FeatureGate feature="live_dashboard" inline />
 */

import { useNavigate } from "react-router-dom";
import { useFeatureAccess, FEATURE_MAP, type FeatureKey } from "@/hooks/useFeatureAccess";
import { TIER_CONFIG } from "@/components/feature/TierBadge";

const TIER_DISPLAY_ORDER = ["builder", "traveller", "vanlifer", "fleet"];

interface FeatureGateProps {
  feature: FeatureKey;
  children?: React.ReactNode;
  /** Custom fallback instead of the default upsell card */
  fallback?: React.ReactNode;
  /** Render as a compact inline badge instead of a full card */
  inline?: boolean;
  /** Show a preview/teaser of the feature even when locked */
  showPreview?: boolean;
  className?: string;
}

// ── Compact inline lock badge ─────────────────────────────────────────────────
function InlineLock({ feature, access }: { feature: FeatureKey; access: ReturnType<typeof useFeatureAccess> }) {
  const navigate = useNavigate();
  const tierConfig = access.requiredTier ? TIER_CONFIG[access.requiredTier as keyof typeof TIER_CONFIG] : null;

  return (
    <button
      onClick={() => navigate("/pricing")}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
      style={{
        background: tierConfig ? `${tierConfig.color}12` : "rgba(107,124,110,0.1)",
        color: tierConfig?.color ?? "#6b7c6e",
        border: `1px solid ${tierConfig ? `${tierConfig.color}25` : "rgba(107,124,110,0.2)"}`,
      }}
      title={access.upsellCopy}
    >
      <i className="ri-lock-line text-[9px]" />
      {access.requiredTier ? `${access.requiredTier.charAt(0).toUpperCase()}${access.requiredTier.slice(1)}+` : "Upgrade"}
    </button>
  );
}

// ── Full upsell card ──────────────────────────────────────────────────────────
function UpsellCard({ feature, access }: { feature: FeatureKey; access: ReturnType<typeof useFeatureAccess> }) {
  const navigate = useNavigate();
  const tierConfig = access.requiredTier ? TIER_CONFIG[access.requiredTier as keyof typeof TIER_CONFIG] : null;
  const featureDef = FEATURE_MAP[feature];

  const TIER_ICONS: Record<string, string> = {
    builder: "ri-hammer-line",
    traveller: "ri-road-map-line",
    vanlifer: "ri-vip-crown-line",
    fleet: "ri-shield-star-line",
  };

  return (
    <div
      className="flex flex-col items-center justify-center gap-4 rounded-2xl p-8 text-center"
      style={{
        background: tierConfig ? `${tierConfig.color}06` : "rgba(107,124,110,0.04)",
        border: `1px solid ${tierConfig ? `${tierConfig.color}20` : "rgba(107,124,110,0.15)"}`,
      }}
    >
      {/* Lock icon */}
      <div
        className="w-14 h-14 flex items-center justify-center rounded-2xl"
        style={{ background: tierConfig ? `${tierConfig.color}12` : "rgba(107,124,110,0.1)" }}
      >
        <i
          className={`${tierConfig ? TIER_ICONS[access.requiredTier ?? ""] ?? "ri-lock-line" : "ri-lock-line"} text-2xl`}
          style={{ color: tierConfig?.color ?? "#6b7c6e" }}
        />
      </div>

      {/* Feature name + copy */}
      <div>
        <p className="text-base font-extrabold mb-1" style={{ color: "#1c2b1e" }}>
          {featureDef?.label ?? feature}
        </p>
        <p className="text-sm leading-relaxed max-w-sm" style={{ color: "#6b7c6e" }}>
          {access.upsellCopy}
        </p>
      </div>

      {/* Tier badge */}
      {access.requiredTier && tierConfig && (
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold"
          style={{
            background: `${tierConfig.color}12`,
            color: tierConfig.color,
            border: `1px solid ${tierConfig.color}25`,
          }}
        >
          <i className={`${tierConfig.icon} text-xs`} />
          Requires {tierConfig.label}
        </div>
      )}

      {/* CTA */}
      <div className="flex items-center gap-3 flex-wrap justify-center">
        <button
          onClick={() => navigate("/pricing")}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
          style={{ background: tierConfig?.color ?? "#1a5c3a" }}
        >
          <i className="ri-arrow-up-circle-line text-sm" />
          Upgrade to {tierConfig?.label ?? "unlock"}
        </button>
        <button
          onClick={() => navigate("/learn-hub")}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer whitespace-nowrap"
          style={{ border: "1px solid #e0dbd0", color: "#6b7c6e" }}
        >
          See all features
        </button>
      </div>

      {/* Tier comparison strip */}
      <div className="flex items-center gap-2 flex-wrap justify-center">
        {TIER_DISPLAY_ORDER.map((tier) => {
          const tc = TIER_CONFIG[tier as keyof typeof TIER_CONFIG];
          const isRequired = tier === access.requiredTier;
          const isHigher = (access.requiredTier && TIER_DISPLAY_ORDER.indexOf(tier) >= TIER_DISPLAY_ORDER.indexOf(access.requiredTier));
          return (
            <div
              key={tier}
              className="flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-semibold"
              style={{
                background: isHigher ? `${tc.color}10` : "color-mix(in srgb, #000 3%, transparent)",
                color: isHigher ? tc.color : "#a0b0a4",
                border: `1px solid ${isHigher ? `${tc.color}20` : "transparent"}`,
                fontWeight: isRequired ? 800 : 600,
              }}
            >
              <i className={`${tc.icon} text-[9px]`} />
              {tc.label}
              {isHigher && <i className="ri-check-line text-[9px]" />}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Preview wrapper — blurred content with lock overlay ───────────────────────
function PreviewWrapper({ children, access, feature }: { children: React.ReactNode; access: ReturnType<typeof useFeatureAccess>; feature: FeatureKey }) {
  const navigate = useNavigate();
  const tierConfig = access.requiredTier ? TIER_CONFIG[access.requiredTier as keyof typeof TIER_CONFIG] : null;

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Blurred content */}
      <div className="pointer-events-none select-none" style={{ filter: "blur(4px)", opacity: 0.4 }}>
        {children}
      </div>
      {/* Lock overlay */}
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center"
        style={{ background: "rgba(248,246,241,0.85)", backdropFilter: "blur(2px)" }}>
        <div className="w-10 h-10 flex items-center justify-center rounded-xl"
          style={{ background: tierConfig ? `${tierConfig.color}12` : "rgba(107,124,110,0.1)" }}>
          <i className="ri-lock-line text-lg" style={{ color: tierConfig?.color ?? "#6b7c6e" }} />
        </div>
        <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>{FEATURE_MAP[feature]?.label}</p>
        <p className="text-xs max-w-xs" style={{ color: "#6b7c6e" }}>{access.upsellCopy}</p>
        <button
          onClick={() => navigate("/pricing")}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: tierConfig?.color ?? "#1a5c3a" }}
        >
          <i className="ri-arrow-up-circle-line text-xs" />
          Upgrade to {tierConfig?.label ?? "unlock"}
        </button>
      </div>
    </div>
  );
}

// ── Main FeatureGate component ────────────────────────────────────────────────
export default function FeatureGate({
  feature,
  children,
  fallback,
  inline = false,
  showPreview = false,
  className = "",
}: FeatureGateProps) {
  const access = useFeatureAccess(feature);

  // Allowed — render children
  if (access.canAccess) {
    return <>{children}</>;
  }

  // Inline mode — just show a lock badge
  if (inline) {
    return <InlineLock feature={feature} access={access} />;
  }

  // Preview mode — blur children and overlay lock
  if (showPreview && children && access.canPreview) {
    return (
      <div className={className}>
        <PreviewWrapper feature={feature} access={access}>
          {children}
        </PreviewWrapper>
      </div>
    );
  }

  // Custom fallback
  if (fallback) {
    return <div className={className}>{fallback}</div>;
  }

  // Default upsell card
  return (
    <div className={className}>
      <UpsellCard feature={feature} access={access} />
    </div>
  );
}

// ── ContextualUpgradePrompt — inline upsell strip ────────────────────────────
export function ContextualUpgradePrompt({ feature, compact = false }: { feature: FeatureKey; compact?: boolean }) {
  const navigate = useNavigate();
  const access = useFeatureAccess(feature);

  if (access.canAccess) return null;

  const tierConfig = access.requiredTier ? TIER_CONFIG[access.requiredTier as keyof typeof TIER_CONFIG] : null;

  if (compact) {
    return (
      <div
        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs"
        style={{
          background: tierConfig ? `${tierConfig.color}08` : "rgba(107,124,110,0.06)",
          border: `1px solid ${tierConfig ? `${tierConfig.color}20` : "rgba(107,124,110,0.15)"}`,
        }}
      >
        <i className="ri-lock-line text-xs" style={{ color: tierConfig?.color ?? "#6b7c6e" }} />
        <span style={{ color: "#6b7c6e" }}>{access.upsellCopy}</span>
        <button
          onClick={() => navigate("/pricing")}
          className="ml-auto flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ background: tierConfig ? `${tierConfig.color}12` : "rgba(107,124,110,0.1)", color: tierConfig?.color ?? "#6b7c6e" }}
        >
          Upgrade <i className="ri-arrow-right-line text-[9px]" />
        </button>
      </div>
    );
  }

  return (
    <div
      className="flex items-start gap-3 px-4 py-3.5 rounded-xl"
      style={{
        background: tierConfig ? `${tierConfig.color}06` : "rgba(107,124,110,0.04)",
        border: `1px solid ${tierConfig ? `${tierConfig.color}20` : "rgba(107,124,110,0.15)"}`,
      }}
    >
      <div
        className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
        style={{ background: tierConfig ? `${tierConfig.color}12` : "rgba(107,124,110,0.1)" }}
      >
        <i className="ri-lock-line text-sm" style={{ color: tierConfig?.color ?? "#6b7c6e" }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold mb-0.5" style={{ color: "#1c2b1e" }}>
          {FEATURE_MAP[feature]?.label} requires {tierConfig?.label ?? "an upgrade"}
        </p>
        <p className="text-xs leading-relaxed" style={{ color: "#6b7c6e" }}>{access.upsellCopy}</p>
      </div>
      <button
        onClick={() => navigate("/pricing")}
        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap flex-shrink-0"
        style={{ background: tierConfig?.color ?? "#1a5c3a", color: "#fff" }}
      >
        <i className="ri-arrow-up-circle-line text-xs" />
        Upgrade
      </button>
    </div>
  );
}