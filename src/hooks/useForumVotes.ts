import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export type VoteTargetType = "post" | "reply";

export interface ForumVote {
  id: string;
  user_id: string;
  target_type: VoteTargetType;
  target_id: string;
  vote_value: number; // 1 or -1
}

export function useForumVotes() {
  const [userVotes, setUserVotes] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState<Record<string, boolean>>({});

  const fetchUserVotes = useCallback(
    async (targetType: VoteTargetType, targetIds: string[]) => {
      if (targetIds.length === 0) return;
      const { data, error } = await supabase
        .from("platform_forum_votes")
        .select("target_id, vote_value")
        .eq("target_type", targetType)
        .in("target_id", targetIds);

      if (error) {
        console.error("Fetch votes error:", error);
        return;
      }

      const votes: Record<string, number> = {};
      (data ?? []).forEach((v: { target_id: string; vote_value: number }) => {
        votes[v.target_id] = v.vote_value;
      });
      setUserVotes((prev) => ({ ...prev, ...votes }));
    },
    []
  );

  const vote = useCallback(
    async (targetType: VoteTargetType, targetId: string, value: 1 | -1) => {
      const key = `${targetType}:${targetId}`;
      setLoading((prev) => ({ ...prev, [key]: true }));

      try {
        const current = userVotes[targetId] ?? 0;

        if (current === value) {
          // Toggle off — delete vote
          const { error } = await supabase
            .from("platform_forum_votes")
            .delete()
            .eq("target_type", targetType)
            .eq("target_id", targetId);

          if (error) throw error;
          setUserVotes((prev) => {
            const next = { ...prev };
            delete next[targetId];
            return next;
          });
          return { voteDelta: -value, newVote: 0 };
        }

        if (current !== 0) {
          // Flip vote
          const { error } = await supabase
            .from("platform_forum_votes")
            .update({ vote_value: value })
            .eq("target_type", targetType)
            .eq("target_id", targetId);

          if (error) throw error;
          setUserVotes((prev) => ({ ...prev, [targetId]: value }));
          return { voteDelta: value - current, newVote: value };
        }

        // New vote
        const { error } = await supabase.from("platform_forum_votes").insert({
          target_type: targetType,
          target_id: targetId,
          vote_value: value,
        });

        if (error) throw error;
        setUserVotes((prev) => ({ ...prev, [targetId]: value }));
        return { voteDelta: value, newVote: value };
      } catch (err) {
        console.error("Vote error:", err);
        throw err;
      } finally {
        setLoading((prev) => ({ ...prev, [key]: false }));
      }
    },
    [userVotes]
  );

  return { userVotes, loading, vote, fetchUserVotes };
}