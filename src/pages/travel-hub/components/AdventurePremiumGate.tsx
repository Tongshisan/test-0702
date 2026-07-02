/**
 * AdventurePremiumGate — Premium gating for advanced adventure features.
 * Free: 5 pins, 1 photo per pin, basic map
 * Builder: 50 pins, 5 photos per pin, AI journal, route lines
 * Traveller: 100 pins, 10 photos per pin, AR wayfinding, solar heatmap
 * Vanlifer: Unlimited everything
 */

import { useMemo } from "react";
import { useUserTier } from "@/hooks/useUserTier";
import UpgradePrompt from "@/components/feature/UpgradePrompt";

export type AdventureFeature =
  | "unlimited_pins"
  | "multi_photos"
  | "ai_journal"
  | "route_lines"
  | "ar_wayfinding"
  | "solar_heatmap"
  | "pin_intel"
  | "comments_reactions"
  | "offline_mode";

interface TierLimits {
  maxPins: number;
  maxPhotosPerPin: number;
  features: AdventureFeature[];
}

const TIER_LIMITS: Record<string, TierLimits> = {
  scout: {
    maxPins: 5,
    maxPhotosPerPin: 1,
    features: [],
  },
  builder: {
    maxPins: 50,
    maxPhotosPerPin: 5,
    features: ["unlimited_pins", "multi_photos", "ai_journal", "route_lines", "pin_intel", "comments_reactions"],
  },
  traveller: {
    maxPins: 100,
    maxPhotosPerPin: 10,
    features: ["unlimited_pins", "multi_photos", "ai_journal", "route_lines", "ar_wayfinding", "solar_heatmap", "pin_intel", "comments_reactions", "offline_mode"],
  },
  vanlifer: {
    maxPins: Infinity,
    maxPhotosPerPin: Infinity,
    features: ["unlimited_pins", "multi_photos", "ai_journal", "route_lines", "ar_wayfinding", "solar_heatmap", "pin_intel", "comments_reactions", "offline_mode"],
  },
  fleet: {
    maxPins: Infinity,
    maxPhotosPerPin: Infinity,
    features: ["unlimited_pins", "multi_photos", "ai_journal", "route_lines", "ar_wayfinding", "solar_heatmap", "pin_intel", "comments_reactions", "offline_mode"],
  },
};

export function useAdventureLimits() {
  const { tier, isPaid } = useUserTier();
  const limits = TIER_LIMITS[tier ?? "scout"];

  return {
    tier,
    isPaid,
    maxPins: limits.maxPins,
    maxPhotosPerPin: limits.maxPhotosPerPin,
    hasFeature: (f: AdventureFeature) => limits.features.includes(f),
  };
}

interface GateProps {
  feature: AdventureFeature;
  featureName: string;
  description?: string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export function AdventureFeatureGate({ feature, featureName, description, children, fallback }: GateProps) {
  const { hasFeature } = useAdventureLimits();

  if (hasFeature(feature)) {
    return <>{children}</>;
  }

  if (fallback) return <>{fallback}</>;

  const target = feature === "ar_wayfinding" || feature === "solar_heatmap" || feature === "offline_mode"
    ? "traveller"
    : "builder";

  return (
    <div className="py-2">
      <UpgradePrompt
        target={target}
        feature={featureName}
        description={description}
        variant="inline"
        compact
      />
    </div>
  );
}

interface PinLimitGateProps {
  currentPinCount: number;
  children: React.ReactNode;
}

export function PinLimitGate({ currentPinCount, children }: PinLimitGateProps) {
  const { maxPins } = useAdventureLimits();

  if (currentPinCount < maxPins) {
    return <>{children}</>;
  }

  return (
    <div className="py-2">
      <UpgradePrompt
        target="builder"
        feature="Pin limit reached"
        description={`You've reached your ${maxPins} pin limit. Upgrade to add more adventures.`}
        variant="inline"
        compact
      />
    </div>
  );
}

interface PhotoLimitGateProps {
  currentPhotoCount: number;
  children: React.ReactNode;
}

export function PhotoLimitGate({ currentPhotoCount, children }: PhotoLimitGateProps) {
  const { maxPhotosPerPin } = useAdventureLimits();

  if (currentPhotoCount < maxPhotosPerPin) {
    return <>{children}</>;
  }

  return (
    <div className="py-2">
      <UpgradePrompt
        target="builder"
        feature="Photo limit reached"
        description={`You've reached your ${maxPhotosPerPin} photo limit per pin. Upgrade to add more.`}
        variant="inline"
        compact
      />
    </div>
  );
}