import { useState, useEffect, useCallback, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";

interface UnifiedNotif {
  id: string;
  type: "qa_answered" | "ticket_updated" | "trip_reminder" | "build_health" | "community_reply" | "watt_suggestion" | "learn_unlocked" | "upgrade_ready";
  title: string;
  body: string;
  link: string;
  hub: "community" | "support" | "travel" | "build" | "learn" | "watt";
  icon: string;
  color: string;
  created_at: string;
  read: boolean;
  actionLabel?: string;
}

// ── Theme-aware hub metadata (uses StyleSystem tokens) ──
const HUB_META: Record<string, { icon: string; colorClass: string; bgClass: string; borderClass: string; label: string }> = {
  community: { icon: "ri-group-line", colorClass: "text-primary-500", bgClass: "bg-primary-500", borderClass: "border-primary-500", label: "Community" },
  support:   { icon: "ri-customer-service-2-line", colorClass: "text-accent-500", bgClass: "bg-accent-500", borderClass: "border-accent-500", label: "Support" },
  travel:    { icon: "ri-route-line", colorClass: "text-accent-600", bgClass: "bg-accent-600", borderClass: "border-accent-600", label: "Travel" },
  build:     { icon: "ri-tools-line", colorClass: "text-secondary-500", bgClass: "bg-secondary-500", borderClass: "border-secondary-500", label: "Build" },
  learn:     { icon: "ri-book-open-line", colorClass: "text-primary-400", bgClass: "bg-primary-400", borderClass: "border-primary-400", label: "Learn" },
  watt:      { icon: "ri-robot-line", colorClass: "text-secondary-600", bgClass: "bg-secondary-600", borderClass: "border-secondary-600", label: "Watt" },
};

// ── Fallback for notifications that declare their own hub ──
const HUB_BG_MUTED: Record<string, string> = {
  community: "bg-primary-500/10",
  support:   "bg-accent-500/10",
  travel:    "bg-accent-600/10",
  build:     "bg-secondary-500/10",
  learn:     "bg-primary-400/10",
  watt:      "bg-secondary-600/10",
};

const HUB_BG_ACTIVE: Record<string, string> = {
  community: "bg-primary-500/15",
  support:   "bg-accent-500/15",
  travel:    "bg-accent-600/15",
  build:     "bg-secondary-500/15",
  learn:     "bg-primary-400/15",
  watt:      "bg-secondary-600/15",
};

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 2) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

export default function UnifiedNotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { openWatt } = useWatt();
  const [open, setOpen] = useState(false);
  const [notifs, setNotifs] = useState<UnifiedNotif[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<string>("all");
  const dropdownRef = useRef<HTMLDivElement>(null);

  const buildNotifications = useCallback(async () => {
    if (!user) return [];
    const items: UnifiedNotif[] = [];
    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();

    const { data: myQuestions } = await supabase
      .from("community_questions")
      .select("id, title, created_at")
      .eq("user_id", user.id)
      .gte("created_at", thirtyDaysAgo)
      .order("created_at", { ascending: false })
      .limit(5);

    if (myQuestions && myQuestions.length > 0) {
      const { data: answers } = await supabase
        .from("community_answers")
        .select("question_id, created_at")
        .in("question_id", myQuestions.map((q) => q.id))
        .gte("created_at", thirtyDaysAgo)
        .order("created_at", { ascending: false })
        .limit(5);

      (answers ?? []).forEach((a) => {
        const q = myQuestions.find((q) => q.id === a.question_id);
        if (q) {
          items.push({
            id: `qa-${q.id}-${a.created_at}`,
            type: "qa_answered",
            title: "Your question got an answer",
            body: q.title as string,
            link: "/community-hub?tab=qa",
            hub: "community",
            icon: "ri-question-answer-line",
            color: "community",
            created_at: a.created_at as string,
            read: false,
            actionLabel: "View answer",
          });
        }
      });
    }

    const { data: tickets } = await supabase
      .from("support_tickets")
      .select("id, category, status, updated_at")
      .eq("user_id", user.id)
      .neq("status", "open")
      .gte("updated_at", thirtyDaysAgo)
      .order("updated_at", { ascending: false })
      .limit(5);

    (tickets ?? []).forEach((t) => {
      items.push({
        id: `ticket-${t.id}`,
        type: "ticket_updated",
        title: `Ticket ${t.status}`,
        body: t.category as string,
        link: "/support-hub?tab=tickets",
        hub: "support",
        icon: "ri-ticket-line",
        color: "support",
        created_at: t.updated_at as string,
        read: false,
        actionLabel: "View ticket",
      });
    });

    const { data: health } = await supabase
      .from("health_score_history")
      .select("score, recorded_at")
      .eq("user_id", user.id)
      .lt("score", 50)
      .gte("recorded_at", thirtyDaysAgo)
      .order("recorded_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (health) {
      items.push({
        id: `health-${health.recorded_at}`,
        type: "build_health",
        title: "Health score needs attention",
        body: `Dropped to ${health.score}% — ask Watt what to check`,
        link: "/rigs",
        hub: "build",
        icon: "ri-heart-pulse-line",
        color: "build",
        created_at: health.recorded_at as string,
        read: false,
        actionLabel: "Ask Watt",
      });
    }

    const { data: upcomingTrips } = await supabase
      .from("trips")
      .select("id, name, start_date")
      .eq("user_id", user.id)
      .gte("start_date", new Date().toISOString())
      .lte("start_date", new Date(Date.now() + 3 * 86400000).toISOString())
      .order("start_date")
      .limit(2);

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
        color: "travel",
        created_at: t.start_date as string,
        read: false,
        actionLabel: "Check now",
      });
    });

    const { data: myPosts } = await supabase
      .from("community_posts")
      .select("id, title")
      .eq("user_id", user.id)
      .gte("created_at", thirtyDaysAgo)
      .order("created_at", { ascending: false })
      .limit(5);

    if (myPosts && myPosts.length > 0) {
      const { data: replies } = await supabase
        .from("community_post_comments")
        .select("post_id, created_at")
        .in("post_id", myPosts.map((p) => p.id))
        .neq("user_id", user.id)
        .gte("created_at", thirtyDaysAgo)
        .order("created_at", { ascending: false })
        .limit(5);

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
            color: "community",
            created_at: r.created_at as string,
            read: false,
            actionLabel: "View reply",
          });
        }
      });
    }

    return items.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 20);
  }, [user]);

  const load = useCallback(async () => {
    setLoading(true);
    const items = await buildNotifications();
    setNotifs(items);
    setLoading(false);
  }, [buildNotifications]);

  useEffect(() => {
    if (!user) return;
    load();
  }, [user, load]);

  useEffect(() => {
    if (!user) return;

    const channels = [
      supabase.channel("unified-qa").on("postgres_changes", { event: "INSERT", schema: "public", table: "community_answers" }, () => load()).subscribe(),
      supabase.channel("unified-tickets").on("postgres_changes", { event: "UPDATE", schema: "public", table: "support_tickets", filter: `user_id=eq.${user.id}` }, () => load()).subscribe(),
      supabase.channel("unified-replies").on("postgres_changes", { event: "INSERT", schema: "public", table: "community_post_comments" }, () => load()).subscribe(),
    ];

    return () => { channels.forEach((c) => c.unsubscribe()); };
  }, [user, load]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setOpen(false);
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const unreadCount = notifs.filter((n) => !n.read).length;

  const markAllRead = () => {
    setNotifs((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const markRead = (id: string) => {
    setNotifs((prev) => prev.map((n) => n.id === id ? { ...n, read: true } : n));
  };

  const handleClick = (notif: UnifiedNotif) => {
    markRead(notif.id);
    setOpen(false);
    if (notif.type === "build_health") {
      openWatt({ question: "My health score dropped. What should I check first?" });
      return;
    }
    if (notif.link) navigate(notif.link);
  };

  const filtered = filter === "all" ? notifs : notifs.filter((n) => n.hub === filter);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const thisWeek = new Date(today); thisWeek.setDate(thisWeek.getDate() - 7);

  const groups: Record<string, UnifiedNotif[]> = { Today: [], Yesterday: [], "This week": [], Earlier: [] };
  filtered.forEach((n) => {
    const d = new Date(n.created_at);
    if (d >= today) groups["Today"].push(n);
    else if (d >= yesterday) groups["Yesterday"].push(n);
    else if (d >= thisWeek) groups["This week"].push(n);
    else groups["Earlier"].push(n);
  });

  const grouped = Object.entries(groups).filter(([, items]) => items.length > 0);

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative w-8 h-8 flex items-center justify-center rounded-lg transition-all cursor-pointer hover:bg-primary-500/10"
        style={{ color: open ? "var(--color-primary)" : "var(--color-ink-muted)" }}
        aria-label={`Notifications ${unreadCount > 0 ? `(${unreadCount} unread)` : ""}`}
      >
        <i className="ri-notification-3-line text-base" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 flex items-center justify-center rounded-full text-[9px] font-bold text-background-50 px-1 bg-primary-500">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div
            className="absolute right-0 top-[calc(100%+8px)] w-[400px] max-h-[560px] rounded-2xl overflow-hidden z-50 flex flex-col"
            style={{
              background: "var(--color-card)",
              border: "1px solid var(--color-surface-border)",
              boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
            }}
          >
            {/* Header */}
            <div
              className="px-4 py-3.5 flex items-center justify-between flex-shrink-0 border-b"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            >
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Notifications</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>All your updates across every hub</p>
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-[10px] font-semibold cursor-pointer whitespace-nowrap px-2.5 py-1.5 rounded-lg"
                    style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}
                  >
                    Mark all read ○
                  </button>
                )}
                <button
                  onClick={load}
                  disabled={loading}
                  className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
                  style={{ color: "var(--color-ink-faint)", background: "var(--color-surface-subtle)" }}
                >
                  <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {/* Hub filter */}
            <div
              className="flex items-center gap-1 p-2.5 px-3 overflow-x-auto flex-shrink-0 border-b"
              style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}
            >
              {["all", "build", "travel", "community", "support", "learn", "watt"].map((h) => {
                const meta = HUB_META[h] ?? HUB_META.community;
                const count = h === "all" ? notifs.length : notifs.filter((n) => n.hub === h).length;
                const isActive = filter === h;
                return (
                  <button
                    key={h}
                    onClick={() => setFilter(h)}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all flex-shrink-0 border`}
                    style={{
                      color: isActive ? `oklch(var(--primary-500))` : "var(--color-ink-muted)",
                      background: isActive ? `oklch(var(--primary-500) / 0.08)` : "transparent",
                      borderColor: isActive ? `oklch(var(--primary-500) / 0.2)` : "transparent",
                    }}
                  >
                    <i className={`${h === "all" ? "ri-apps-line" : meta.icon} text-[9px]`} />
                    {h === "all" ? "All" : meta.label}
                    {count > 0 && <span className="text-[9px] opacity-70">{count}</span>}
                  </button>
                );
              })}
            </div>

            {/* Notifications list */}
            <div className="flex-1 overflow-y-auto" style={{ background: "var(--color-card)" }}>
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div
                    className="w-5 h-5 border-2 rounded-full animate-spin"
                    style={{ borderColor: "var(--color-surface-border)", borderTopColor: "var(--color-primary)" }}
                  />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center py-12 gap-2">
                  <div
                    className="w-10 h-10 flex items-center justify-center rounded-xl"
                    style={{ background: "var(--color-surface-subtle)" }}
                  >
                    <i className="ri-notification-off-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
                  </div>
                  <p className="text-xs font-semibold" style={{ color: "var(--color-ink-faint)" }}>All caught up!</p>
                </div>
              ) : (
                <div className="flex flex-col">
                  {grouped.map(([label, items]) => (
                    <div key={label}>
                      <div
                        className="px-4 py-1.5 sticky top-0"
                        style={{ background: "var(--color-card)" }}
                      >
                        <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>{label}</p>
                      </div>
                      {items.map((notif) => {
                        const meta = HUB_META[notif.hub] ?? HUB_META.community;
                        const bgMuted = HUB_BG_MUTED[notif.hub] ?? "bg-background-100";
                        const bgActive = HUB_BG_ACTIVE[notif.hub] ?? "bg-background-100";
                        return (
                          <button
                            key={notif.id}
                            onClick={() => handleClick(notif)}
                            className={`w-full flex items-start gap-3 px-4 py-3.5 text-left transition-all cursor-pointer border-b ${notif.read ? "" : bgActive}`}
                            style={{ borderColor: "var(--color-surface-border)" }}
                          >
                            <div className={`w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5 ${bgMuted}`}>
                              <i className={`${notif.icon} text-xs ${meta.colorClass}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <p className={`text-xs font-semibold leading-snug ${notif.read ? "" : "text-foreground-950"}`} style={{ color: notif.read ? "var(--color-ink-muted)" : "var(--color-ink)" }}>{notif.title}</p>
                                <span className="text-[9px] whitespace-nowrap flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>{timeAgo(notif.created_at)}</span>
                              </div>
                              <p className="text-[11px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{notif.body}</p>
                              <div className="flex items-center gap-2 mt-1.5">
                                <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${bgMuted} ${meta.colorClass}`}>{meta.label}</span>
                                {notif.actionLabel && (
                                  <span className={`text-[9px] font-semibold ${meta.colorClass}`}>{notif.actionLabel} &rarr;</span>
                                )}
                              </div>
                            </div>
                            {!notif.read && (
                              <div className={`w-2 h-2 rounded-full flex-shrink-0 mt-2 ${meta.bgClass}`} />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div
              className="px-4 py-3 flex-shrink-0 border-t"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            >
              <Link
                to="/notifications"
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors"
                style={{ color: "var(--color-ink-muted)" }}
              >
                <i className="ri-list-check text-xs" />
                View all notifications
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}