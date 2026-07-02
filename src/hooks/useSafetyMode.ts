import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export function useSafetyMode(userId: string | undefined) {
  const [isActive, setIsActive] = useState(false);
  const [activatedAt, setActivatedAt] = useState<string | null>(null);
  const [cooldownRemaining, setCooldownRemaining] = useState(0);
  const [loading, setLoading] = useState(false);

  const COOLDOWN_HOURS = 24;

  const loadStatus = useCallback(async () => {
    if (!userId) return;
    const { data } = await supabase
      .from("user_privacy_settings")
      .select("safety_mode_active, safety_mode_activated_at")
      .eq("user_id", userId)
      .maybeSingle();

    if (data) {
      setIsActive(data.safety_mode_active ?? false);
      setActivatedAt(data.safety_mode_activated_at);

      if (data.safety_mode_active && data.safety_mode_activated_at) {
        const activated = new Date(data.safety_mode_activated_at).getTime();
        const cooldownEnd = activated + COOLDOWN_HOURS * 60 * 60 * 1000;
        const now = Date.now();
        if (now < cooldownEnd) {
          setCooldownRemaining(Math.ceil((cooldownEnd - now) / 1000));
        } else {
          setCooldownRemaining(0);
        }
      }
    }
  }, [userId]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  // Countdown timer
  useEffect(() => {
    if (cooldownRemaining <= 0) return;
    const interval = setInterval(() => {
      setCooldownRemaining((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldownRemaining]);

  const activate = useCallback(async () => {
    if (!userId) return { error: "Not authenticated" };
    setLoading(true);

    const now = new Date().toISOString();

    // Update privacy settings to max protection
    const { error: privacyError } = await supabase
      .from("user_privacy_settings")
      .upsert({
        user_id: userId,
        safety_mode_active: true,
        safety_mode_activated_at: now,
        who_can_message: "nobody",
        who_can_follow: "nobody",
        profile_visibility: "private",
        who_can_see_location: "nobody",
      });

    if (privacyError) {
      setLoading(false);
      return { error: privacyError.message };
    }

    // Log activation
    await supabase.from("safety_mode_log").insert({
      user_id: userId,
      activated_at: now,
      trigger_reason: "user_initiated",
      auto_reported: true,
    });

    // Auto-report recent interactions
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: recentMessages } = await supabase
      .from("chat_messages")
      .select("sender_id, content, created_at")
      .eq("receiver_id", userId)
      .gte("created_at", dayAgo)
      .order("created_at", { ascending: false })
      .limit(20);

    if (recentMessages && recentMessages.length > 0) {
      // Group by sender and report suspicious ones
      const senderCounts = new Map<string, number>();
      for (const msg of recentMessages) {
        senderCounts.set(msg.sender_id, (senderCounts.get(msg.sender_id) ?? 0) + 1);
      }

      for (const [senderId, count] of senderCounts) {
        if (count >= 3) {
          await supabase.from("user_reports").insert({
            reporter_id: userId,
            reported_id: senderId,
            reason: "harassment",
            details: `Auto-reported via Safety Mode: ${count} messages in 24h before activation`,
            status: "pending",
          });
        }
      }
    }

    setIsActive(true);
    setActivatedAt(now);
    setCooldownRemaining(COOLDOWN_HOURS * 60 * 60);
    setLoading(false);
    return { error: null };
  }, [userId]);

  const deactivate = useCallback(async () => {
    if (!userId) return { error: "Not authenticated" };
    if (cooldownRemaining > 0) {
      return { error: `Wait ${Math.ceil(cooldownRemaining / 3600)} hours before deactivating` };
    }

    setLoading(true);
    const { error } = await supabase
      .from("user_privacy_settings")
      .update({
        safety_mode_active: false,
        who_can_message: "connections",
        who_can_follow: "anyone",
        profile_visibility: "public",
        who_can_see_location: "region_only",
      })
      .eq("user_id", userId);

    if (!error) {
      // Update safety_mode_log
      await supabase
        .from("safety_mode_log")
        .update({ deactivated_at: new Date().toISOString() })
        .eq("user_id", userId)
        .is("deactivated_at", null);

      setIsActive(false);
      setActivatedAt(null);
    }

    setLoading(false);
    return { error: error?.message ?? null };
  }, [userId, cooldownRemaining]);

  const formatCooldown = () => {
    if (cooldownRemaining <= 0) return null;
    const hours = Math.floor(cooldownRemaining / 3600);
    const mins = Math.floor((cooldownRemaining % 3600) / 60);
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
  };

  return {
    isActive,
    activatedAt,
    cooldownRemaining,
    loading,
    activate,
    deactivate,
    formatCooldown,
    refresh: loadStatus,
  };
}