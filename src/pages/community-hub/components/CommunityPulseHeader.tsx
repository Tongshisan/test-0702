import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";

interface PulseData {
  todayPosts: number;
  todayAnswers: number;
  hasHotTopic: boolean;
  hotTopicTitle: string;
  hotTopicReactions: number;
}

function useLivePulse() {
  const [pulse, setPulse] = useState<PulseData>({
    todayPosts: 0,
    todayAnswers: 0,
    hasHotTopic: false,
    hotTopicTitle: "",
    hotTopicReactions: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPulse = async () => {
      try {
        const now = new Date();
        const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();

        const [postsTodayRes, answersTodayRes, hotPostRes] = await Promise.all([
          supabase
            .from("community_posts")
            .select("id", { count: "exact", head: true })
            .gte("created_at", todayStart),
          supabase
            .from("community_answers")
            .select("id", { count: "exact", head: true })
            .gte("created_at", todayStart),
          supabase
            .from("community_posts")
            .select("title, reaction_counts")
            .eq("is_published", true)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

        const hotPost = hotPostRes.data as { title: string; reaction_counts: Record<string, number> } | null;

        setPulse({
          todayPosts: postsTodayRes.count ?? 0,
          todayAnswers: answersTodayRes.count ?? 0,
          hasHotTopic: !!hotPost,
          hotTopicTitle: hotPost?.title ?? "",
          hotTopicReactions: hotPost ? Object.values(hotPost.reaction_counts ?? {}).reduce((s, v) => s + v, 0) : 0,
        });
      } catch {
        // Keep zeroes — no fake data
      } finally {
        setLoading(false);
      }
    };

    fetchPulse();
    const interval = setInterval(fetchPulse, 60000);
    return () => clearInterval(interval);
  }, []);

  return { pulse, loading };
}

export default function CommunityPulseHeader() {
  const { pulse, loading } = useLivePulse();

  if (loading) {
    return (
      <div className="rounded-2xl border p-4 mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full skeleton-shimmer" />
          <div className="h-3 w-48 skeleton-shimmer" />
        </div>
      </div>
    );
  }

  const hasActivity = pulse.todayPosts > 0 || pulse.todayAnswers > 0 || pulse.hasHotTopic;

  return (
    <div className="rounded-2xl border overflow-hidden mb-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
      <div className="px-4 py-3 flex items-center gap-4 flex-wrap" style={{ background: "var(--color-surface-subtle)", borderBottom: "1px solid var(--color-border)" }}>
        {/* Activity indicator */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <div className="w-2 h-2 rounded-full" style={{ background: hasActivity ? "var(--color-success)" : "var(--color-ink-faint)" }}>
              {hasActivity && (
                <div className="absolute inset-0 rounded-full animate-ping" style={{ background: "var(--color-success)", opacity: 0.4 }} />
              )}
            </div>
          </div>
          <span className="text-xs font-semibold" style={{ color: "var(--color-ink)" }}>
            {hasActivity ? "Community is active today" : "Community is waking up"}
          </span>
        </div>

        <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>|</span>

        {/* Today's activity — always show, even if 0 */}
        <div className="flex items-center gap-3">
          <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            <i className="ri-discuss-line text-[10px] mr-1" style={{ color: "var(--color-build)" }} />
            {pulse.todayPosts} {pulse.todayPosts === 1 ? "post" : "posts"} today
          </span>
          <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
            <i className="ri-chat-3-line text-[10px] mr-1" style={{ color: "var(--color-learn)" }} />
            {pulse.todayAnswers} {pulse.todayAnswers === 1 ? "answer" : "answers"} today
          </span>
        </div>

        {/* Hot topic — only if real */}
        {pulse.hasHotTopic && (
          <div className="ml-auto flex items-center gap-3">
            <Link
              to="/community-hub"
              className="flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
              style={{ color: "var(--color-build)" }}
            >
              <i className="ri-fire-line text-[10px]" />
              <span className="hidden sm:inline">Hot:</span>
              <span className="max-w-[180px] truncate">{pulse.hotTopicTitle}</span>
              <span className="text-[10px] font-normal" style={{ color: "var(--color-ink-faint)" }}>
                {pulse.hotTopicReactions} reactions
              </span>
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}