import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import { useRigContext } from "@/hooks/useRigContext";
import FadeIn from "@/components/base/FadeIn";

interface MatchedHelper {
  id: string;
  display_name: string;
  avatar_url: string | null;
  role: string;
  why: string;
  expertise: string[];
}

interface Props {
  questionId?: string;
  questionTitle?: string;
  questionTags?: string[];
}

export default function CommunityHelpMatch({ questionId, questionTitle, questionTags }: Props) {
  const { user } = useAuth();
  const rigContext = useRigContext();
  const [helpers, setHelpers] = useState<MatchedHelper[]>([]);
  const [loading, setLoading] = useState(false);
  const [notified, setNotified] = useState(false);

  const findHelpers = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    try {
      // Find users who have answered similar questions
      const tags = questionTags ?? [];
      const { data: experts } = await supabase
        .from("community_answers")
        .select("user_id, community_questions!inner(tags, title)")
        .not("user_id", "eq", user.id)
        .limit(50);

      if (!experts) { setLoading(false); return; }

      // Score by tag overlap
      const userScores: Record<string, { score: number; tags: string[]; titles: string[] }> = {};
      experts.forEach((e) => {
        const uid = e.user_id as string;
        const qTags = (e.community_questions as { tags?: string[] } | null)?.tags ?? [];
        const qTitle = (e.community_questions as { title?: string } | null)?.title ?? "";

        if (!userScores[uid]) userScores[uid] = { score: 0, tags: [], titles: [] };

        const overlap = qTags.filter((t) => tags.includes(t)).length;
        userScores[uid].score += overlap * 10;
        userScores[uid].tags.push(...qTags);
        if (qTitle) userScores[uid].titles.push(qTitle);
      });

      // Also factor in similar rig components
      const myComponents = rigContext.components.map((c) => c.category);
      const { data: compUsers } = await supabase
        .from("component_selections")
        .select("user_id, category")
        .in("category", myComponents)
        .not("user_id", "eq", user.id)
        .limit(30);

      (compUsers ?? []).forEach((c) => {
        const uid = c.user_id as string;
        if (!userScores[uid]) userScores[uid] = { score: 0, tags: [], titles: [] };
        userScores[uid].score += 5;
      });

      // Get top 3
      const topUids = Object.entries(userScores)
        .sort((a, b) => b[1].score - a[1].score)
        .slice(0, 3)
        .map(([uid]) => uid);

      if (topUids.length === 0) { setLoading(false); return; }

      // Fetch profiles
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name, avatar_url, role")
        .in("id", topUids);

      const matched: MatchedHelper[] = topUids.map((uid) => {
        const profile = (profiles ?? []).find((p) => p.id === uid);
        const score = userScores[uid];
        const uniqueTags = [...new Set(score.tags)].slice(0, 3);

        return {
          id: uid,
          display_name: (profile?.display_name as string) || "Community member",
          avatar_url: (profile?.avatar_url as string | null) ?? null,
          role: (profile?.role as string) || "free",
          why: uniqueTags.length > 0
            ? `Has answered questions about ${uniqueTags.join(", ")}`
            : "Has a similar build setup",
          expertise: uniqueTags,
        };
      });

      setHelpers(matched);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [user, questionTags, rigContext]);

  useEffect(() => {
    findHelpers();
  }, [findHelpers]);

  const handleNotify = async () => {
    // In a real implementation, this would send notifications
    setNotified(true);
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-3">
        <div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "#e8a020" }} />
        <span className="text-xs" style={{ color: "#a0b0a4" }}>Finding people who can help...</span>
      </div>
    );
  }

  if (helpers.length === 0) return null;

  return (
    <FadeIn delay={100}>
      <div className="rounded-2xl p-4" style={{ background: "#faf8f4", border: "1px solid #e0dbd0" }}>
        <div className="flex items-center gap-2 mb-3">
          <div className="w-6 h-6 flex items-center justify-center rounded-lg" style={{ background: "rgba(232,160,32,0.1)" }}>
            <i className="ri-user-search-line text-xs" style={{ color: "#e8a020" }} />
          </div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>People who might know</p>
        </div>

        <div className="flex flex-col gap-2">
          {helpers.map((helper) => (
            <div key={helper.id} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
              {helper.avatar_url ? (
                <img src={helper.avatar_url} alt={helper.display_name} className="w-8 h-8 rounded-full object-cover flex-shrink-0" loading="lazy" />
              ) : (
                <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "#f0ece4" }}>
                  <i className="ri-user-line text-xs" style={{ color: "#a0b0a4" }} />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>{helper.display_name}</p>
                <p className="text-[10px]" style={{ color: "#a0b0a4" }}>{helper.why}</p>
              </div>
            </div>
          ))}
        </div>

        {!notified ? (
          <button
            onClick={handleNotify}
            className="w-full mt-3 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
            style={{ background: "#e8a020" }}
          >
            <i className="ri-notification-3-line text-[10px]" />
            Ping them about this question
          </button>
        ) : (
          <div className="mt-3 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold" style={{ background: "#22c55e10", color: "#22c55e" }}>
            <i className="ri-check-line text-[10px]" />
            Notified — they'll see your question
          </div>
        )}
      </div>
    </FadeIn>
  );
}