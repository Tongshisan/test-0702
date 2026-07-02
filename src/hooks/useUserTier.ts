/**
 * useUserTier — Reads actual user tier from Supabase profile
 *
 * SOURCE OF TRUTH: profile.role is the single source of truth for tier.
 * stripe_subscription_tier is only used as a fallback when the webhook
 * hasn't updated role yet (race condition window).
 *
 * Role → Tier mapping:
 *   scout     → scout (free)
 *   builder   → builder
 *   traveller → traveller
 *   vanlifer  → vanlifer
 *   fleet     → fleet
 *   installer → installer (paid pro tier)
 *   admin     → vanlifer (treat as premium for UI purposes)
 *
 * TIER_ADDITION_CHECKLIST — when adding a new tier:
 *   1. Add to UserTier in TierBadge.tsx
 *   2. Add to TIER_RANK in useFeatureAccess.ts
 *   3. Add to TIER_CONFIG in TierBadge.tsx
 *   4. Add to detection logic below
 *   5. Add to stripe-webhook resolveTierFromSubscription
 *   6. Add to stripe-checkout price ID mapping
 *   7. Add to pricing/page.tsx TierId + TIER_RANK
 *   8. Add to ROLE_META in admin/users/types.ts
 */

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { UserTier } from "@/components/feature/TierBadge";

export function useUserTier(): {
  tier: UserTier;
  isLoading: boolean;
  isPaid: boolean;
} {
  const { profile, loading } = useAuth();

  return useMemo(() => {
    if (loading) return { tier: null, isLoading: true, isPaid: false };
    if (!profile) return { tier: "scout", isLoading: false, isPaid: false };

    // PRIMARY: role is the source of truth
    const role = profile.role ?? "scout";

    if (role === "admin")     return { tier: "vanlifer", isLoading: false, isPaid: true };
    if (role === "installer") return { tier: "installer", isLoading: false, isPaid: true };
    if (role === "fleet")     return { tier: "fleet",     isLoading: false, isPaid: true };
    if (role === "vanlifer")  return { tier: "vanlifer",  isLoading: false, isPaid: true };
    if (role === "traveller") return { tier: "traveller", isLoading: false, isPaid: true };
    if (role === "builder")   return { tier: "builder",   isLoading: false, isPaid: true };

    // FALLBACK: stripe_subscription_tier when role is still 'scout' but Stripe
    // shows an active subscription (webhook race condition window, typically <5s)
    const subStatus = (profile as Record<string, unknown>).stripe_subscription_status as string | null;
    const subTier = (profile as Record<string, unknown>).stripe_subscription_tier as string | null;
    const subId = (profile as Record<string, unknown>).stripe_subscription_id as string | null;
    const isActive = subStatus === "active" || subStatus === "trialing";

    if (isActive && subTier) {
      if (subTier === "installer") return { tier: "installer", isLoading: false, isPaid: true };
      if (subTier === "fleet")     return { tier: "fleet",     isLoading: false, isPaid: true };
      if (subTier === "vanlifer")  return { tier: "vanlifer",  isLoading: false, isPaid: true };
      if (subTier === "traveller") return { tier: "traveller", isLoading: false, isPaid: true };
      if (subTier === "builder")   return { tier: "builder",   isLoading: false, isPaid: true };
    }

    // Last resort: parse subscription ID for tier hint
    if (isActive && subId) {
      if (subId.includes("installer")) return { tier: "installer", isLoading: false, isPaid: true };
      if (subId.includes("fleet"))     return { tier: "fleet",     isLoading: false, isPaid: true };
      if (subId.includes("vanlifer"))  return { tier: "vanlifer",  isLoading: false, isPaid: true };
      if (subId.includes("traveller")) return { tier: "traveller", isLoading: false, isPaid: true };
      if (subId.includes("builder"))   return { tier: "builder",   isLoading: false, isPaid: true };
    }

    return { tier: "scout", isLoading: false, isPaid: false };
  }, [profile, loading]);
}