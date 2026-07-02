/**
 * CommunityPulseLoggedIn — Community updates for logged-in dashboard
 * Shows replies, similar builds, streak, and digest.
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

interface CommunityItem {
  id: string;
  icon: string;
  color: string;
  text: string;
  link: string;
  time?: string;
}

export default function CommunityPulseLoggedIn() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState<CommunityItem[]>([]);
  const [streak, setStreak] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }

    const loadData = async () => {
      const newItems: CommunityItem[] = [];

      try {
        // Community replies on user's posts
        const { data: myPosts } = await supabase
          .from("community_posts")
          .select("id, title")
          .eq("user_id", user.id)
          .limit(5);

        if (myPosts && myPosts.length > 0) {
          const { data: replies } = await supabase
            .from("community_post_comments")
            .select("id, post_id, created_at")
            .in("post_id", myPosts.map((p) => p.id))
            .gte("created_at", new Date(Date.now() - 7 * 86400000).toISOString())
            .order("created_at", { ascending: false })
            .limit(3);

          if (replies && replies.length > 0) {
            const postMap = Object.fromEntries(myPosts.map((p) => [p.id, p.title as string]));
            const replyCount = replies.length;
            const latestPostTitle = postMap[replies[0].post_id as string] ?? "your question";
            newItems.push({
              id: "replies",
              icon: "ri-reply-line",
              color: "var(--color-learn)",
              text: `${replyCount} new repl${replyCount !== 1 ? "ies" : "y"} to "${latestPostTitle.slice(0, 30)}${latestPostTitle.length > 30 ? "..." : ""}"`,
              link: "/community-hub",
              time: "This week",
            });
          }
        }

        // Community questions count
        const { count: qCount } = await supabase
          .from("community_posts")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id);

        if (qCount && qCount > 0) {
          newItems.push({
            id: "myPosts",
            icon: "ri-question-answer-line",
            color: "var(--color-cool)",
            text: `You have ${qCount} question${qCount !== 1 ? "s" : ""} in the community`,
            link: "/community-hub",
          });
        }

        // Streak (soc_history check-ins)
        const { data: socHistory } = await supabase
          .from("soc_history")
          .select("recorded_at")
          .eq("user_id", user.id)
          .order("recorded_at", { ascending: false })
          .limit(30);

        if (socHistory && socHistory.length > 0) {
          let streakDays = 0;
          const today = new Date();
          today.setHours(0, 0, 0, 0);

          for (let i = 0; i < 30; i++) {
            const checkDate = new Date(today);
            checkDate.setDate(today.getDate() - i);
            const hasCheck = socHistory.some((h) => {
              const d = new Date(h.recorded_at as string);
              d.setHours(0, 0, 0, 0);
              return d.getTime() === checkDate.getTime();
            });
            if (hasCheck) streakDays++;
            else break;
          }
          setStreak(streakDays);

          if (streakDays >= 3) {
            newItems.push({
              id: "streak",
              icon: "ri-fire-line",
              color: "var(--color-warning)",
              text: `${streakDays}-day check-in streak — keep it going!`,
              link: "/rigs",
            });
          }
        }

        // Platform forum activity
        const { data: forumPosts } = await supabase
          .from("platform_forum_posts")
          .select("id, title")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (forumPosts) {
          newItems.push({
            id: "forum",
            icon: "ri-discuss-line",
            color: "var(--color-success)",
            text: `New in forum: "${(forumPosts.title as string).slice(0, 40)}..."`,
            link: "/community-hub",
          });
        }

      } catch { /* ignore */ }

      setItems(newItems);
      setLoading(false);
    };

    loadData();
  }, [user]);

  if (!user || loading) return null;

  // Show empty state instead of returning null
  if (items.length === 0) {
    return (
      <div
        className="rounded-2xl overflow-hidden h-full flex flex-col"
        style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
      >
        <div
          className="px-4 py-3 flex items-center justify-between border-b"
          style={{ borderColor: "var(--color-border-light)" }}
        >
          <div className="flex items-center gap-2">
            <i className="ri-group-line text-xs" style={{ color: "var(--color-learn)" }} />
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Community</p>
          </div>
          <button
            onClick={() => navigate("/community-hub")}
            className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ color: "var(--color-warning)" }}
          >
            Hub →
          </button>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center gap-3 px-4 py-6">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl"
            style={{ background: "color-mix(in srgb, var(--color-learn) 10%, transparent)" }}
          >
            <i className="ri-group-line text-lg" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="text-center">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Join the conversation</p>
            <p className="text-[10px] mt-1 leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
              Ask questions, share your rig, and connect with members like you.
            </p>
          </div>
          <button
            onClick={() => navigate("/community-hub")}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap"
            style={{ background: "color-mix(in srgb, var(--color-learn) 12%, transparent)", color: "var(--color-learn)", border: "1px solid color-mix(in srgb, var(--color-learn) 20%, transparent)" }}
          >
            <i className="ri-add-line text-[10px]" />
            Post a question
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="rounded-2xl overflow-hidden h-full flex flex-col"
      style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center justify-between border-b"
        style={{ borderColor: "var(--color-border-light)" }}
      >
        <div className="flex items-center gap-2">
          <i className="ri-group-line text-xs" style={{ color: "var(--color-learn)" }} />
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Community</p>
          {streak >= 3 && (
            <span
              className="flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{ background: "color-mix(in srgb, var(--color-warning) 12%, transparent)", color: "var(--color-warning)" }}
            >
              <i className="ri-fire-line text-[8px]" />{streak}d
            </span>
          )}
        </div>
        <button
          onClick={() => navigate("/community-hub")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-warning)" }}
        >
          Hub →
        </button>
      </div>

      {/* Items */}
      <div className="flex-1 flex flex-col divide-y" style={{ borderColor: "var(--color-border-light)" }}>
        {items.slice(0, 4).map((item) => (
          <button
            key={item.id}
            onClick={() => navigate(item.link)}
            className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-all text-left w-full"
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
          >
            <div
              className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
              style={{ background: `color-mix(in srgb, ${item.color} 15%, transparent)` }}
            >
              <i className={`${item.icon} text-[10px]`} style={{ color: item.color }} />
            </div>
            <p className="text-[11px] flex-1 leading-snug" style={{ color: "var(--color-ink-muted)" }}>{item.text}</p>
            {item.time && (
              <span className="text-[9px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>
                {item.time}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}