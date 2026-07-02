import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ActivityItem {
  id: string;
  type: "post" | "comment" | "reaction" | "ticket" | "journal" | "installer";
  icon: string;
  color: string;
  title: string;
  sub?: string;
  link?: string;
  createdAt: string;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

export default function ActivityFeed({ accentColor = "var(--color-learn)" }: { accentColor?: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }

    const fetchActivity = async () => {
      setLoading(true);
      try {
        const [postsRes, commentsRes, ticketsRes] = await Promise.all([
          supabase.from("community_posts").select("id,post_type,body,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
          supabase.from("community_post_comments").select("id,body,created_at,post_id").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
          supabase.from("support_tickets").select("id,category,status,created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
        ]);

        const activity: ActivityItem[] = [];

        (postsRes.data ?? []).forEach((p) => {
          const typeLabels: Record<string, string> = { debate: "Debate Card", lesson: "Lesson Learned", snapshot: "System Snapshot", weather: "Weather Check", journal: "Journal Share", upgrade: "Upgrade Reveal" };
          activity.push({
            id: `post-${p.id}`,
            type: "post",
            icon: "ri-discuss-line",
            color: accentColor,
            title: `Posted a ${typeLabels[p.post_type] ?? p.post_type}`,
            sub: (p.body as string)?.slice(0, 60) + "…",
            link: "/community-hub",
            createdAt: p.created_at as string,
          });
        });

        (commentsRes.data ?? []).forEach((c) => {
          activity.push({
            id: `comment-${c.id}`,
            type: "comment",
            icon: "ri-chat-3-line",
            color: "#e8a020",
            title: "Commented on a post",
            sub: (c.body as string)?.slice(0, 60) + "…",
            link: "/community-hub",
            createdAt: c.created_at as string,
          });
        });

        (ticketsRes.data ?? []).forEach((t) => {
          const statusColors: Record<string, string> = { open: "#f97316", in_progress: "#e8a020", resolved: "#22c55e", escalated: "#38bdf8" };
          activity.push({
            id: `ticket-${t.id}`,
            type: "ticket",
            icon: "ri-customer-service-2-line",
            color: statusColors[t.status as string] ?? "#9aab9d",
            title: `Support ticket: ${t.category}`,
            sub: `Status: ${(t.status as string).replace("_", " ")}`,
            link: "/support-tickets",
            createdAt: t.created_at as string,
          });
        });

        // Sort all by date
        activity.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setItems(activity.slice(0, 10));
      } finally {
        setLoading(false);
      }
    };

    fetchActivity();
  }, [user, accentColor]);

  if (!user) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#9aab9d" }}>Recent Activity</p>
        {items.length > 0 && (
          <button onClick={() => navigate("/community-hub")} className="text-[11px] font-semibold cursor-pointer" style={{ color: accentColor }}>
            View feed →
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 rounded-xl animate-pulse" style={{ background: "#f0ece4" }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 rounded-xl text-center" style={{ background: "#faf8f4", border: "1px dashed #e0dbd0" }}>
          <i className="ri-history-line text-2xl mb-2" style={{ color: "#d6cfc4" }} />
          <p className="text-xs" style={{ color: "#9aab9d" }}>No activity yet — start by posting to the community feed.</p>
          <button onClick={() => navigate("/community-hub")} className="mt-3 text-xs font-bold cursor-pointer" style={{ color: accentColor }}>
            Go to Community Feed →
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-1">
          {items.map((item) => (
            <button
              key={item.id}
              onClick={() => item.link && navigate(item.link)}
              className="flex items-start gap-3 px-3 py-2.5 rounded-xl text-left transition-colors cursor-pointer w-full"
              style={{ background: "transparent" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f8f6f1"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: `${item.color}12` }}>
                <i className={`${item.icon} text-xs`} style={{ color: item.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color: "var(--color-ink)" }}>{item.title}</p>
                {item.sub && <p className="text-[10px] truncate mt-0.5" style={{ color: "#9aab9d" }}>{item.sub}</p>}
              </div>
              <span className="text-[10px] flex-shrink-0 mt-0.5" style={{ color: "#9aab9d" }}>{timeAgo(item.createdAt)}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
