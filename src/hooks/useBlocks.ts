import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface BlockedUser {
  id: string;
  blocked_id: string;
  reason: string | null;
  created_at: string;
  profile?: {
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

export function useBlocks() {
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchBlocked = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("user_blocks")
      .select("id, blocked_id, reason, created_at, profiles:blocked_id(display_name, avatar_url)")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setBlockedUsers(data as BlockedUser[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchBlocked();
  }, [fetchBlocked]);

  const blockUser = useCallback(async (userId: string, reason?: string) => {
    const { error } = await supabase.from("user_blocks").insert({
      blocked_id: userId,
      reason: reason ?? null,
    });

    if (!error) {
      await fetchBlocked();
      return true;
    }
    return false;
  }, [fetchBlocked]);

  const unblockUser = useCallback(async (blockId: string) => {
    const { error } = await supabase.from("user_blocks").delete().eq("id", blockId);
    if (!error) {
      setBlockedUsers((prev) => prev.filter((b) => b.id !== blockId));
      return true;
    }
    return false;
  }, []);

  const isBlocked = useCallback(async (userId: string) => {
    const { data } = await supabase
      .from("user_blocks")
      .select("id")
      .eq("blocked_id", userId)
      .maybeSingle();
    return !!data;
  }, []);

  return { blockedUsers, loading, blockUser, unblockUser, isBlocked, refresh: fetchBlocked };
}