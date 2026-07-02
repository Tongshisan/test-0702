import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";

interface Notification {
  id: string;
  type: "qa_answered" | "ticket_updated" | "trip_reminder" | "build_health" | "community_reply" | "watt_suggestion" | "learn_unlocked" | "upgrade_ready" | "maintenance" | "achievement";
  title: string;
  body: string;
  link: string;
  hub: "community" | "support" | "travel" | "build" | "learn" | "watt" | "system";
  icon: string;
  color: string;
  created_at: string;
  read: boolean;
  actionLabel?: string;
}

const HUB_META: Record<string, { icon: string; color: string; label: string }> = {
  community: { icon: "ri-group-line", color: "#e8a020", label: "Community" },
  support: { icon: "ri-customer-service-2-line", color: "#ef4444", label: "Support" },
  travel: { icon: "ri-route-line", color: "#f97316", label: "Travel" },
  build: { icon: "ri-tools-line", color: "#22c55e", label: "Build" },
  learn: { icon: "ri-book-open-line", color: "var(--color-learn)", label: "Learn" },
  watt: { icon: "ri-robot-line", color: "#0891b2", label: "Watt" },
  system: { icon: "ri-stack-line", color: "#38bdf8", label: "System" },
};

const TYPE_META: Record<string, { icon: string; color: string }> = {
  qa_answered: { icon: "ri-question-answer-line", color: "#e8a020" },
  ticket_updated: { icon: "ri-ticket-line", color: "#ef4444" },
  trip_reminder: { icon: "ri-road-map-line", color: "#f97316" },
  build_health: { icon: "ri-heart-pulse-line", color: "#ef4444" },
  community_reply: { icon: "ri-discuss-line", color: "#e8a020" },
  watt_suggestion: { icon: "ri-robot-line", color: "#0891b2" },
  learn_unlocked: { icon: "ri-book-open-line", color: "var(--color-learn)" },
  upgrade_ready: { icon: "ri-arrow-up-circle-line", color: "#22c55e" },
  maintenance: { icon: "ri-tools-line", color: "#f97316" },
  achievement: { icon: "ri-award-line", color: "#e8a020" },
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 2) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

export default function NotificationsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const buildNotifications = useCallback(async () => {
    if (!user) return [];
    const items: Notification[] = [];

    // Q&A answers
    const { data: myQuestions } = await supabase
      .from("community_questions")
      .select("id, title, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10);

    (myQuestions ?? []).forEach((q) => {
      items.push({
        id: `qa-${q.id}`,
        type: "qa_answered",
        title: "Your question got an answer",
        body: q.title as string,
        link: "/community-hub?tab=qa",
        hub: "community",
        icon: "ri-question-answer-line",
        color: "#e8a020",
        created_at: q.created_at as string,
        read: false,
        actionLabel: "View answer",
      });
    });

    // Ticket updates
    const { data: tickets } = await supabase
      .from("support_tickets")
      .select("id, category, status, updated_at")
      .eq("user_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(10);

    (tickets ?? []).forEach((t) => {
      if (t.status !== "open") {
        items.push({
          id: `ticket-${t.id}`,
          type: "ticket_updated",
          title: `Ticket ${t.status}`,
          body: t.category as string,
          link: "/support-hub?tab=tickets",
          hub: "support",
          icon: "ri-ticket-line",
          color: "#ef4444",
          created_at: t.updated_at as string,
          read: false,
          actionLabel: "View ticket",
        });
      }
    });

    // Build health alerts
    const { data: health } = await supabase
      .from("health_score_history")
      .select("score, recorded_at")
      .eq("user_id", user.id)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (health && (health.score as number) < 50) {
      items.push({
        id: `health-${health.recorded_at}`,
        type: "build_health",
        title: "Health score needs attention",
        body: `Dropped to ${health.score}% — ask Watt what to check`,
        link: "/rigs",
        hub: "build",
        icon: "ri-heart-pulse-line",
        color: "#ef4444",
        created_at: health.recorded_at as string,
        read: false,
        actionLabel: "Ask Watt",
      });
    }

    // Trip reminders
    const { data: upcomingTrips } = await supabase
      .from("trips")
      .select("id, name, start_date")
      .eq("user_id", user.id)
      .gte("start_date", new Date().toISOString())
      .lte("start_date", new Date(Date.now() + 7 * 86400000).toISOString())
      .order("start_date")
      .limit(5);

    (upcomingTrips ?? []).forEach((t) => {
      const days = Math.ceil((new Date(t.start_date as string).getTime() - Date.now()) / 86400000);
      items.push({
        id: `trip-${t.id}`,
        type: "trip_reminder",
        title: `${t.name || "Trip"} in ${days} day${days === 1 ? "" : "s"}`,
        body: "Check your system before you leave",
        link: "/trip-mode",
        hub: "travel",
        icon: "ri-road-map-line",
        color: "#f97316",
        created_at: t.start_date as string,
        read: false,
        actionLabel: "Check now",
      });
    });

    // Community replies
    const { data: myPosts } = await supabase
      .from("community_posts")
      .select("id, title")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10);

    if (myPosts && myPosts.length > 0) {
      const { data: replies } = await supabase
        .from("community_post_comments")
        .select("post_id, created_at")
        .in("post_id", myPosts.map((p) => p.id))
        .order("created_at", { ascending: false })
        .limit(10);

      (replies ?? []).forEach((r) => {
        const post = myPosts.find((p) => p.id === r.post_id);
        if (post) {
          items.push({
            id: `reply-${r.post_id}-${r.created_at}`,
            type: "community_reply",
            title: "New reply on your post",
            body: post.title as string,
            link: "/community-hub?tab=feed",
            hub: "community",
            icon: "ri-discuss-line",
            color: "#e8a020",
            created_at: r.created_at as string,
            read: false,
            actionLabel: "View reply",
          });
        }
      });
    }

    return items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [user]);

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    buildNotifications().then((items) => {
      setNotifications(items);
      setLoading(false);
    });
  }, [user, buildNotifications]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const markRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
  };

  const handleClick = (notif: Notification) => {
    markRead(notif.id);
    navigate(notif.link);
  };

  const filtered = notifications.filter((n) => {
    if (filter !== "all" && n.hub !== filter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return n.title.toLowerCase().includes(q) || n.body.toLowerCase().includes(q);
    }
    return true;
  });

  // Group by date
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const thisWeek = new Date(today); thisWeek.setDate(thisWeek.getDate() - 7);

  const groups: Record<string, Notification[]> = { Today: [], Yesterday: [], "This week": [], Earlier: [] };
  filtered.forEach((n) => {
    const d = new Date(n.created_at);
    if (d >= today) groups["Today"].push(n);
    else if (d >= yesterday) groups["Yesterday"].push(n);
    else if (d >= thisWeek) groups["This week"].push(n);
    else groups["Earlier"].push(n);
  });

  const grouped = Object.entries(groups).filter(([, items]) => items.length > 0);

  return (
    <PageShell
      seoTitle="Notifications — DIY Off-Grid Advisor"
      seoDescription="All your notifications across community, builds, trips, and support."
    >
      <div className="pb-20 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl font-extrabold" style={{ color: "var(--color-ink)" }}>
              Notifications
            </h1>
            <p className="text-sm mt-1" style={{ color: "var(--color-ink-muted)" }}>
              {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount !== 1 ? "s" : ""}` : "All caught up"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-learn)", color: "#fff" }}
              >
                <i className="ri-check-double-line text-xs" />
                Mark all read
              </button>
            )}
            <button
              onClick={() => { setLoading(true); buildNotifications().then((items) => { setNotifications(items); setLoading(false); }); }}
              disabled={loading}
              className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
              style={{ color: "var(--color-ink-muted)" }}
            >
              <i className={`ri-refresh-line text-sm ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {/* Search + Filter */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-6">
          <div className="relative flex-1 w-full">
            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: "#9aab9d" }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notifications..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl text-sm border outline-none"
              style={{ background: "#fff", borderColor: "#e0dbd0", color: "var(--color-ink)" }}
            />
          </div>
          <div className="flex items-center gap-1 overflow-x-auto flex-nowrap w-full sm:w-auto pb-1 sm:pb-0">
            {["all", "build", "travel", "community", "support", "learn", "watt"].map((h) => {
              const meta = HUB_META[h] ?? HUB_META.community;
              const count = h === "all" ? notifications.length : notifications.filter((n) => n.hub === h).length;
              const isActive = filter === h;
              return (
                <button
                  key={h}
                  onClick={() => setFilter(h)}
                  className="flex items-center gap-1 px-3 py-2 rounded-lg text-[11px] font-bold cursor-pointer whitespace-nowrap transition-all flex-shrink-0"
                  style={isActive
                    ? { background: `${meta.color}12`, color: meta.color, border: `1px solid ${meta.color}25` }
                    : { background: "transparent", color: "#9aab9d", border: "1px solid transparent" }
                  }
                >
                  <i className={`${meta.icon} text-[10px]`} />
                  {meta.label}
                  {count > 0 && <span className="text-[10px] opacity-60">{count}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Notifications list */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: "#e0dbd0", borderTopColor: "var(--color-learn)" }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center py-20 text-center">
            <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4" }}>
              <i className="ri-notification-off-line text-2xl" style={{ color: "#c8d4ca" }} />
            </div>
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
              {searchQuery ? "No matching notifications" : "All caught up!"}
            </p>
            <p className="text-xs mt-1" style={{ color: "var(--color-ink-faint)" }}>
              {searchQuery ? "Try a different search term" : "You'll see notifications here when there's activity"}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {grouped.map(([label, items]) => (
              <div key={label}>
                <div className="px-4 py-2 sticky top-0" style={{ background: "rgba(248,246,241,0.95)", backdropFilter: "blur(8px)" }}>
                  <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "#a0b0a4" }}>{label}</p>
                </div>
                {items.map((notif) => {
                  const meta = HUB_META[notif.hub] ?? HUB_META.community;
                  const typeMeta = TYPE_META[notif.type] ?? { icon: "ri-notification-3-line", color: "#9aab9d" };
                  return (
                    <button
                      key={notif.id}
                      onClick={() => handleClick(notif)}
                      className="w-full flex items-start gap-3 px-4 py-3.5 text-left transition-all cursor-pointer rounded-xl mb-1"
                      style={{
                        background: notif.read ? "#fff" : `${meta.color}04`,
                        border: `1px solid ${notif.read ? "#e0dbd0" : `${meta.color}15`}`,
                      }}
                    >
                      <div
                        className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                        style={{ background: `${typeMeta.color}10` }}
                      >
                        <i className={`${typeMeta.icon} text-sm`} style={{ color: typeMeta.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold leading-snug" style={{ color: notif.read ? "#6b7c6e" : "var(--color-ink)" }}>
                            {notif.title}
                          </p>
                          <span className="text-[10px] whitespace-nowrap flex-shrink-0" style={{ color: "#a0b0a4" }}>
                            {timeAgo(notif.created_at)}
                          </span>
                        </div>
                        <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "#a0b0a4" }}>
                          {notif.body}
                        </p>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span
                            className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                            style={{ background: `${meta.color}10`, color: meta.color }}
                          >
                            {meta.label}
                          </span>
                          {notif.actionLabel && (
                            <span className="text-[9px] font-semibold" style={{ color: meta.color }}>
                              {notif.actionLabel} &rarr;
                            </span>
                          )}
                        </div>
                      </div>
                      {!notif.read && (
                        <div className="w-2 h-2 rounded-full flex-shrink-0 mt-2" style={{ background: meta.color }} />
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>
    </PageShell>
  );
}