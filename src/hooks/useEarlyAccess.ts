/**
 * useEarlyAccess — Feature flag system for early access / beta features
 *
 * Reads `early_access_flags` JSONB from profiles table.
 * Admins and Sentinel contributors automatically get all flags.
 *
 * Usage:
 *   const { hasAccess, flags } = useEarlyAccess();
 *   if (hasAccess("trip_ai_analysis")) { ... }
 */

import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";

export type EarlyAccessFlag =
  | "trip_ai_analysis"
  | "maintenance_hub_v2"
  | "marketplace_beta"
  | "offline_mode_v2"
  | "contributor_rewards"
  | "partner_api"
  | string;

const SENTINEL_AUTO_FLAGS: EarlyAccessFlag[] = [
  "trip_ai_analysis",
  "maintenance_hub_v2",
  "marketplace_beta",
  "offline_mode_v2",
  "contributor_rewards",
  "partner_api",
];

export function useEarlyAccess() {
  const { profile, user, loading } = useAuth();

  return useMemo(() => {
    if (loading || !user) {
      return { hasAccess: () => false, flags: {} as Record<string, boolean>, isAdmin: false, isSentinel: false };
    }

    const role = profile?.role ?? "scout";
    const isAdmin = role === "admin";
    const contributorLevel = (profile as Record<string, unknown>)?.contributor_level as string | undefined;
    const isSentinel = contributorLevel === "sentinel" || contributorLevel === "guardian";

    // Parse early_access_flags JSONB
    const rawFlags = (profile as Record<string, unknown>)?.early_access_flags;
    const explicitFlags: Record<string, boolean> =
      typeof rawFlags === "object" && rawFlags !== null
        ? (rawFlags as Record<string, boolean>)
        : {};

    // Merge: admin/sentinel get all auto flags, explicit flags override
    const flags: Record<string, boolean> = { ...explicitFlags };
    if (isAdmin || isSentinel) {
      SENTINEL_AUTO_FLAGS.forEach((f) => { flags[f] = true; });
    }

    const hasAccess = (flag: EarlyAccessFlag): boolean => {
      if (isAdmin) return true;
      return !!flags[flag];
    };

    return { hasAccess, flags, isAdmin, isSentinel };
  }, [profile, user, loading]);
}