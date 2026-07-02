import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";

export interface ForumReply {
  id: string;
  post_id: string;
  user_id: string | null;
  display_name: string;
  body: string;
  parent_id: string | null;
  vote_score: number;
  created_at: string;
}

export function useForumReplies(postId: string | null) {
  const [replies, setReplies] = useState<ForumReply[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const realtimeRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  const fetchReplies = useCallback(async () => {
    if (!postId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("platform_forum_replies")
        .select("*")
        .eq("post_id", postId)
        .order("created_at", { ascending: true });

      if (err) throw err;
      setReplies((data ?? []) as ForumReply[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load replies");
      console.error("Forum replies fetch error:", err);
    } finally {
      setLoading(false);
    }
  }, [postId]);

  useEffect(() => {
    fetchReplies();
  }, [fetchReplies]);

  // Real-time subscription
  useEffect(() => {
    if (!postId) return;

    const channel = supabase
      .channel(`forum_replies_${postId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "platform_forum_replies",
          filter: `post_id=eq.${postId}`,
        },
        (payload) => {
          const newReply = payload.new as ForumReply;
          setReplies((prev) => {
            if (prev.some((r) => r.id === newReply.id)) return prev;
            return [...prev, newReply];
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "platform_forum_replies",
          filter: `post_id=eq.${postId}`,
        },
        (payload) => {
          const updated = payload.new as ForumReply;
          setReplies((prev) =>
            prev.map((r) => (r.id === updated.id ? updated : r))
          );
        }
      )
      .subscribe();

    realtimeRef.current = channel;

    return () => {
      channel.unsubscribe();
    };
  }, [postId]);

  const createReply = useCallback(
    async (values: {
      body: string;
      parent_id?: string | null;
      display_name: string;
    }) => {
      if (!postId) throw new Error("No post selected");
      const { data, error: err } = await supabase
        .from("platform_forum_replies")
        .insert({
          post_id: postId,
          body: values.body,
          parent_id: values.parent_id ?? null,
          display_name: values.display_name,
        })
        .select()
        .single();

      if (err) throw err;
      const reply = data as ForumReply;
      setReplies((prev) => [...prev, reply]);
      return reply;
    },
    [postId]
  );

  return { replies, loading, error, refetch: fetchReplies, createReply };
}