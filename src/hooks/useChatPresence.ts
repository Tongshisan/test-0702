import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import type { ChatChannel } from "@/components/feature/ChatDrawer";

export interface PresenceUser {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  last_seen_at: string;
  role: string | null;
  roles: string[];
}

const PRESENCE_INTERVAL_MS = 30_000; // Ping every 30s
const ONLINE_THRESHOLD_MS = 90_000;  // Consider online if seen in last 90s

// Which roles/functional-roles can see each channel
const CHANNEL_ROLE_MAP: Record<ChatChannel, { role?: string; functional?: string }> = {
  admins:          { role: "admin" },
  moderators:      { functional: "mod_community" },
  testers:         { functional: "tester" },
  experts:         { functional: "expert" },
  "fact-checkers": { functional: "fact_checker" },
  "spec-reviewers":{ functional: "spec_reviewer" },
};

/** Returns true if a presence user belongs to the given channel */
export function userBelongsToChannel(u: PresenceUser, channel: ChatChannel): boolean {
  const map = CHANNEL_ROLE_MAP[channel];
  if (!map) return false;
  if (map.role) return u.role === map.role || u.role === "admin";
  if (map.functional) return (u.roles ?? []).includes(map.functional) || u.role === "admin";
  return false;
}

export function useChatPresence() {
  const { user, profile } = useAuth();
  const [onlineUsers, setOnlineUsers] = useState<PresenceUser[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const upsertPresence = useCallback(async () => {
    if (!user) return;
    await supabase.from("chat_presence").upsert(
      {
        user_id: user.id,
        display_name: profile?.display_name ?? user.email?.split("@")[0] ?? null,
        avatar_url: profile?.avatar_url ?? null,
        last_seen_at: new Date().toISOString(),
        role: profile?.role ?? null,
        roles: profile?.roles ?? [],
      },
      { onConflict: "user_id" }
    );
  }, [user, profile]);

  const fetchOnline = useCallback(async () => {
    const cutoff = new Date(Date.now() - ONLINE_THRESHOLD_MS).toISOString();
    const { data } = await supabase
      .from("chat_presence")
      .select("user_id, display_name, avatar_url, last_seen_at, role, roles")
      .gte("last_seen_at", cutoff);
    if (data) setOnlineUsers(data as PresenceUser[]);
  }, []);

  useEffect(() => {
    if (!user) return;
    upsertPresence();
    fetchOnline();
    intervalRef.current = setInterval(() => {
      upsertPresence();
      fetchOnline();
    }, PRESENCE_INTERVAL_MS);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [user, upsertPresence, fetchOnline]);

  const isOnline = (userId: string) => onlineUsers.some((u) => u.user_id === userId);

  /** Returns only users online in a specific channel (based on their role) */
  const onlineInChannel = (channel: ChatChannel): PresenceUser[] =>
    onlineUsers.filter((u) => userBelongsToChannel(u, channel));

  return { onlineUsers, isOnline, onlineInChannel };
}
