import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";

interface MessageRequest {
  id: string;
  sender_id: string;
  receiver_id: string;
  content_preview: string;
  status: "pending" | "accepted" | "rejected";
  created_at: string;
  sender_profile?: {
    display_name: string | null;
    avatar_url: string | null;
  } | null;
}

export function useMessageRequests() {
  const [requests, setRequests] = useState<MessageRequest[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("message_requests")
      .select("id, sender_id, receiver_id, content_preview, status, created_at, profiles:sender_id(display_name, avatar_url)")
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (!error && data) {
      setRequests(data as MessageRequest[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const sendRequest = useCallback(async (receiverId: string, content: string) => {
    const { error } = await supabase.from("message_requests").insert({
      receiver_id: receiverId,
      content_preview: content.slice(0, 200),
    });
    return !error;
  }, []);

  const acceptRequest = useCallback(async (requestId: string) => {
    const { error } = await supabase
      .from("message_requests")
      .update({ status: "accepted", responded_at: new Date().toISOString() })
      .eq("id", requestId);
    if (!error) {
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    }
    return !error;
  }, []);

  const rejectRequest = useCallback(async (requestId: string) => {
    const { error } = await supabase
      .from("message_requests")
      .update({ status: "rejected", responded_at: new Date().toISOString() })
      .eq("id", requestId);
    if (!error) {
      setRequests((prev) => prev.filter((r) => r.id !== requestId));
    }
    return !error;
  }, []);

  const canMessageUser = useCallback(async (userId: string) => {
    const { data: privacy } = await supabase
      .from("user_privacy_settings")
      .select("who_can_message")
      .eq("user_id", userId)
      .maybeSingle();

    const setting = privacy?.who_can_message ?? "connections";

    if (setting === "anyone") return true;
    if (setting === "nobody") return false;

    // Check if already connected
    const { data: connection } = await supabase
      .from("user_connections")
      .select("id")
      .or(`follower_id.eq.${userId},following_id.eq.${userId}`)
      .eq("status", "accepted")
      .maybeSingle();

    if (setting === "connections" && connection) return true;

    return false;
  }, []);

  return {
    requests,
    loading,
    sendRequest,
    acceptRequest,
    rejectRequest,
    canMessageUser,
    refresh: fetchRequests,
  };
}