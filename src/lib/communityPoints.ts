/**
 * Community Points Engine
 * Handles all point awards and contributor level updates.
 * Call these helpers from wherever the action occurs.
 */
import { supabase } from "@/lib/supabase";
import { firePointsToast } from "@/components/feature/PointsToast";
import { fireFirstContributionCeremony } from "@/components/feature/FirstContributionCeremony";
import { fireTierUpgradeCeremony } from "@/components/feature/TierUpgradeCeremony";

export const POINTS = {
  QUESTION_APPROVED: 5,
  ANSWER_POSTED: 10,
  UPVOTE_RECEIVED: 3,
  BEST_ANSWER_MARKED: 25,
  PRODUCT_PIONEER: 50,
  SPEC_REVIEW_APPROVED: 10,
  SPEC_REVIEW_CORRECTION: 15,
  // Sentinel Program — Accuracy & Integrity
  ACCURACY_REPORT: 30,        // spec correction submitted
  FACT_CHALLENGE: 40,         // fact check challenge submitted
  BUG_REPORT: 20,             // bug found and verified
  SECURITY_REPORT: 50,        // responsible disclosure
  PEER_REVIEW: 15,            // reviewed another\'s submission
  CORRECTION_APPROVED: 50,    // your submission was verified correct
  FALSE_POSITIVE: -10,        // submitted bad info (gentle deterrent)
} as const;

export type PointAction = keyof typeof POINTS;

/** UUID v4 regex — community_points.reference_id is uuid type */
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Contributor level thresholds — Sentinel Program ladder */
export function getContributorLevel(total: number): string {
  if (total >= 2500) return "sentinel";
  if (total >= 1000) return "guardian";
  if (total >= 500) return "sleuth";
  if (total >= 100) return "spotter";
  return "scout";
}

/** Legacy alias for backward compat */
export const SENTINEL_TIERS = [
  { key: "sentinel", label: "Sentinel", minPts: 2500, icon: "ri-star-line", color: "#f59e0b" },
  { key: "guardian", label: "Guardian", minPts: 1000, icon: "ri-shield-user-line", color: "#22c55e" },
  { key: "sleuth",   label: "Sleuth",   minPts: 500,  icon: "ri-search-eye-line", color: "#06b6d4" },
  { key: "spotter",  label: "Spotter",  minPts: 100,  icon: "ri-eye-line",        color: "#8b5cf6" },
  { key: "scout",    label: "Scout",    minPts: 0,    icon: "ri-compass-3-line",  color: "#6b7280" },
] as const;

/**
 * Award points to a user and update their profile totals + contributor level.
 * Safe to call fire-and-forget — errors are swallowed so they never break the UX.
 * Skips silently if referenceId is not a valid UUID (e.g. seed- demo IDs).
 */
export async function awardPoints(
  userId: string,
  action: PointAction,
  referenceId: string,
  referenceType: "question" | "answer",
  note?: string,
): Promise<void> {
  // Guard: reference_id column is uuid type — skip seed/demo IDs
  if (!UUID_REGEX.test(referenceId)) return;

  try {
    const points = POINTS[action];

    // Insert into community_points log (DB trigger validates points value matches action_type)
    await supabase.from("community_points").insert({
      user_id: userId,
      action_type: action,
      points,
      reference_id: referenceId,
      reference_type: referenceType,
      note: note ?? null,
    });

    // Read current level BEFORE the atomic increment (for level-up detection)
    const { data: profBefore } = await supabase
      .from("profiles")
      .select("community_points_total, contributor_level")
      .eq("id", userId)
      .maybeSingle();

    const currentTotal = (profBefore as { community_points_total?: number | null; contributor_level?: string | null } | null)?.community_points_total ?? 0;
    const oldLevel = (profBefore as { community_points_total?: number | null; contributor_level?: string | null } | null)?.contributor_level ?? getContributorLevel(currentTotal);
    const newTotal = currentTotal + points;
    const newLevel = getContributorLevel(newTotal);

    // Atomic increment — avoids race condition where two simultaneous actions
    // both read the same total and one overwrites the other.
    // Also tracks upvotes_received_total for efficient leaderboard queries.
    await supabase.rpc("increment_community_points", {
      p_user_id: userId,
      p_points: points,
      p_new_level: newLevel,
      p_action_type: action,
    });

    // ── Fire real-time points toast ──────────────────────────────────────
    const TIER_THRESHOLDS: Record<string, number> = {
      scout: 0, spotter: 100, sleuth: 500, guardian: 1000, sentinel: 2500,
    };
    const nextTierEntry = SENTINEL_TIERS.find((t) => t.minPts > newTotal);
    const ptsToNext = nextTierEntry ? nextTierEntry.minPts - newTotal : undefined;

    if (newLevel !== oldLevel) {
      // Tier upgrade — fire ceremony
      fireTierUpgradeCeremony({ oldTier: oldLevel, newTier: newLevel, totalPts: newTotal });
      firePointsToast({
        pts: points,
        action: action.replace(/_/g, " ").toLowerCase(),
        tierUp: true,
        newTier: newLevel.charAt(0).toUpperCase() + newLevel.slice(1),
        newTierColor: SENTINEL_TIERS.find((t) => t.key === newLevel)?.color,
        newTierIcon: SENTINEL_TIERS.find((t) => t.key === newLevel)?.icon,
      });

      // DB notification
      await supabase.from("community_notifications").insert({
        user_id: userId,
        type: "level_up",
        title: `Tier up! You\u2019re now a ${newLevel.charAt(0).toUpperCase() + newLevel.slice(1)}`,
        body: `You\u2019ve reached ${newLevel} tier with ${newTotal} contribution points.`,
      });
    } else {
      // Standard points toast
      firePointsToast({
        pts: points,
        action: action.replace(/_/g, " ").toLowerCase(),
        nextTier: nextTierEntry ? nextTierEntry.label : undefined,
        ptsToNext,
      });
    }

    // ── First contribution ceremony ───────────────────────────────────────
    const ACTION_TO_TYPE: Partial<Record<PointAction, "answer" | "build" | "report" | "price" | "campsite" | "experience" | "spec">> = {
      ANSWER_POSTED: "answer",
      BUG_REPORT: "report",
      SECURITY_REPORT: "report",
      ACCURACY_REPORT: "spec",
      SPEC_REVIEW_APPROVED: "spec",
      SPEC_REVIEW_CORRECTION: "spec",
      CORRECTION_APPROVED: "spec",
      FACT_CHALLENGE: "report",
    };
    const contribType = ACTION_TO_TYPE[action];
    if (contribType) {
      // Check if this is their first contribution of this type
      const { count } = await supabase
        .from("community_points")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("action_type", action);
      if ((count ?? 0) <= 1) {
        // First one — fire ceremony (client-side dedup via sessionStorage)
        fireFirstContributionCeremony({ type: contribType, pts: points });
      }
    }
  } catch {
    // Non-blocking — points failure must never break the user action
  }
}
