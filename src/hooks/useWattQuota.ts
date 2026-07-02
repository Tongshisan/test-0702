import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useUserTier } from "@/hooks/useUserTier";
import { TIER_LIMITS } from "@/hooks/useFeatureAccess";

export interface WattQuotaState {
  used: number;
  limit: number | null; // null = unlimited
  remaining: number | null;
  isUnlimited: boolean;
  isExhausted: boolean;
  isNearLimit: boolean; // within 2 of limit
  pct: number; // 0-100
  tier: string;
  incrementUsage: () => Promise<void>;
  resetIfNewMonth: () => Promise<void>;
}

export function useWattQuota(): WattQuotaState {
  const { user } = useAuth();
  const { tier } = useUserTier();
  const [used, setUsed] = useState(0);

  // Map tier to the correct Watt question limit from the canonical TIER_LIMITS
  const tierLimit = TIER_LIMITS[tier]?.wattQuestionsPerMonth ?? 3;
  const isUnlimited = tierLimit === Infinity;

  useEffect(() => {
    if (!user || isUnlimited) return;
    const load = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("watt_questions_used, watt_questions_reset_at")
        .eq("id", user.id)
        .maybeSingle();
      if (!data) return;

      // Check if we need to reset (new calendar month)
      const resetAt = data.watt_questions_reset_at ? new Date(data.watt_questions_reset_at) : new Date(0);
      const now = new Date();
      const isNewMonth = now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear();

      if (isNewMonth) {
        await supabase.from("profiles").update({
          watt_questions_used: 0,
          watt_questions_reset_at: now.toISOString(),
        }).eq("id", user.id);
        setUsed(0);
      } else {
        setUsed(data.watt_questions_used ?? 0);
      }
    };
    load();
  }, [user, isUnlimited]);

  const incrementUsage = useCallback(async () => {
    if (!user || isUnlimited) return;
    const newUsed = used + 1;
    setUsed(newUsed);
    await supabase.from("profiles").update({ watt_questions_used: newUsed }).eq("id", user.id);
  }, [user, used, isUnlimited]);

  const resetIfNewMonth = useCallback(async () => {
    if (!user || isUnlimited) return;
    const { data } = await supabase
      .from("profiles")
      .select("watt_questions_reset_at")
      .eq("id", user.id)
      .maybeSingle();
    if (!data) return;
    const resetAt = data.watt_questions_reset_at ? new Date(data.watt_questions_reset_at) : new Date(0);
    const now = new Date();
    if (now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear()) {
      await supabase.from("profiles").update({
        watt_questions_used: 0,
        watt_questions_reset_at: now.toISOString(),
      }).eq("id", user.id);
      setUsed(0);
    }
  }, [user, isUnlimited]);

  const limit = isUnlimited ? null : tierLimit;
  const remaining = limit === null ? null : Math.max(0, limit - used);
  const isExhausted = limit !== null && used >= limit;
  const isNearLimit = limit !== null && !isExhausted && remaining !== null && remaining <= 2;
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;

  return { used, limit, remaining, isUnlimited, isExhausted, isNearLimit, pct, tier, incrementUsage, resetIfNewMonth };
}