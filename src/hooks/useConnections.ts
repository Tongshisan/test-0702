import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export interface Connection {
  id: string;
  follower_id: string;
  following_id: string;
  status: "pending" | "accepted";
  connection_type: "following" | "build_buddy" | "mentor" | "event_met";
  created_at: string;
  profile?: {
    display_name: string | null;
    avatar_url: string | null;
  };
}

export function useConnections(userId: string | undefined) {
  const [followers, setFollowers] = useState<Connection[]>([]);
  const [following, setFollowing] = useState<Connection[]>([]);
  const [pendingRequests, setPendingRequests] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(false);

  const loadConnections = useCallback(async () => {
    if (!userId) return;
    setLoading(true);

    // Load connections where user is the follower
    const { data: followingData } = await supabase
      .from("user_connections")
      .select("id, follower_id, following_id, status, connection_type, created_at, profiles:following_id(display_name, avatar_url)")
      .eq("follower_id", userId)
      .eq("status", "accepted");

    // Load connections where user is being followed
    const { data: followersData } = await supabase
      .from("user_connections")
      .select("id, follower_id, following_id, status, connection_type, created_at, profiles:follower_id(display_name, avatar_url)")
      .eq("following_id", userId)
      .eq("status", "accepted");

    // Load pending requests (others requesting to follow user)
    const { data: pendingData } = await supabase
      .from("user_connections")
      .select("id, follower_id, following_id, status, connection_type, created_at, profiles:follower_id(display_name, avatar_url)")
      .eq("following_id", userId)
      .eq("status", "pending");

    setFollowing(
      (followingData ?? []).map((c) => ({
        id: c.id,
        follower_id: c.follower_id,
        following_id: c.following_id,
        status: c.status as "pending" | "accepted",
        connection_type: c.connection_type as "following" | "build_buddy" | "mentor" | "event_met",
        created_at: c.created_at,
        profile: c.profiles as { display_name: string | null; avatar_url: string | null } | undefined,
      }))
    );

    setFollowers(
      (followersData ?? []).map((c) => ({
        id: c.id,
        follower_id: c.follower_id,
        following_id: c.following_id,
        status: c.status as "pending" | "accepted",
        connection_type: c.connection_type as "following" | "build_buddy" | "mentor" | "event_met",
        created_at: c.created_at,
        profile: c.profiles as { display_name: string | null; avatar_url: string | null } | undefined,
      }))
    );

    setPendingRequests(
      (pendingData ?? []).map((c) => ({
        id: c.id,
        follower_id: c.follower_id,
        following_id: c.following_id,
        status: c.status as "pending" | "accepted",
        connection_type: c.connection_type as "following" | "build_buddy" | "mentor" | "event_met",
        created_at: c.created_at,
        profile: c.profiles as { display_name: string | null; avatar_url: string | null } | undefined,
      }))
    );

    setLoading(false);
  }, [userId]);

  useEffect(() => {
    loadConnections();
  }, [loadConnections]);

  const followUser = useCallback(
    async (targetId: string, type: "following" | "build_buddy" | "mentor" | "event_met" = "following") => {
      if (!userId) return { error: "Not authenticated" };
      const { error } = await supabase.from("user_connections").insert({
        follower_id: userId,
        following_id: targetId,
        status: "pending",
        connection_type: type,
      });
      if (!error) await loadConnections();
      return { error: error?.message ?? null };
    },
    [userId, loadConnections]
  );

  const unfollowUser = useCallback(
    async (targetId: string) => {
      if (!userId) return { error: "Not authenticated" };
      const { error } = await supabase
        .from("user_connections")
        .delete()
        .eq("follower_id", userId)
        .eq("following_id", targetId);
      if (!error) await loadConnections();
      return { error: error?.message ?? null };
    },
    [userId, loadConnections]
  );

  const acceptConnection = useCallback(
    async (connectionId: string) => {
      if (!userId) return { error: "Not authenticated" };
      const { error } = await supabase
        .from("user_connections")
        .update({ status: "accepted" })
        .eq("id", connectionId);
      if (!error) await loadConnections();
      return { error: error?.message ?? null };
    },
    [userId, loadConnections]
  );

  const rejectConnection = useCallback(
    async (connectionId: string) => {
      if (!userId) return { error: "Not authenticated" };
      const { error } = await supabase
        .from("user_connections")
        .delete()
        .eq("id", connectionId);
      if (!error) await loadConnections();
      return { error: error?.message ?? null };
    },
    [userId, loadConnections]
  );

  const isFollowing = useCallback(
    (targetId: string) => {
      return following.some((c) => c.following_id === targetId);
    },
    [following]
  );

  const isFollowedBy = useCallback(
    (targetId: string) => {
      return followers.some((c) => c.follower_id === targetId);
    },
    [followers]
  );

  return {
    followers,
    following,
    pendingRequests,
    loading,
    followUser,
    unfollowUser,
    acceptConnection,
    rejectConnection,
    isFollowing,
    isFollowedBy,
    refresh: loadConnections,
  };
}