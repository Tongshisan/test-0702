import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Notification {
  id: string;
  type: "qa_answered" | "ticket_updated" | "trip_reminder" | "build_context";
  title: string;
  detail: string;
  link: string;
  icon: string;
  color: string;
  created_at: string;
  read: boolean;
}

export default function CrossDomainNotification() {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    if (!user) return;

    const [qaRes, ticketRes] = await Promise.all([
      supabase
        .from("community_questions")
        .select("id, title, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5),
      supabase
        .from("support_tickets")
        .select("id, category, status, updated_at")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false })
        .limit(5),
    ]);

    const items: Notification[] = [];

    (qaRes.data ?? []).forEach((q) => {
      items.push({
        id: `qa-${q.id}`,
        type: "qa_answered",
        title: "Your question got an answer",
        detail: q.title as string,
        link: "/community-hub?tab=qa",
        icon: "ri-question-answer-line",
        color: "#e8a020",
        created_at: q.created_at as string,
        read: false,
      });
    });

    (ticketRes.data ?? []).forEach((t) => {
      if (t.status !== "open") {
        items.push({
          id: `ticket-${t.id}`,
          type: "ticket_updated",
          title: `Ticket updated: ${t.status}`,
          detail: t.category as string,
          link: "/support-hub?tab=tickets",
          icon: "ri-ticket-line",
          color: "var(--color-build)",
          created_at: t.updated_at as string,
          read: false,
        });
      }
    });

    setNotifications(items.slice(0, 5));
    setUnreadCount(items.filter((n) => !n.read).length);
  }, [user]);

  // Realtime subscriptions
  useEffect(() => {
    if (!user) return;

    loadNotifications();

    // Subscribe to new community answers
    const qaChannel = supabase
      .channel("cross-domain-qa")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "community_answers", filter: `user_id=eq.${user.id}` },
        () => loadNotifications()
      )
      .subscribe();

    // Subscribe to ticket updates
    const ticketChannel = supabase
      .channel("cross-domain-tickets")
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "support_tickets", filter: `user_id=eq.${user.id}` },
        () => loadNotifications()
      )
      .subscribe();

    return () => {
      qaChannel.unsubscribe();
      ticketChannel.unsubscribe();
    };
  }, [user, loadNotifications]);

  if (!user || notifications.length === 0) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setShowDropdown((v) => !v)}
        className="relative flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
        style={{ background: unreadCount > 0 ? "rgba(232,160,32,0.1)" : "#f0ece4", color: unreadCount > 0 ? "#e8a020" : "#6b7c6e", border: "1px solid transparent" }}
      >
        <i className="ri-notification-3-line text-sm" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center rounded-full text-[9px] font-bold text-white" style={{ background: "#e8a020" }}>
            {unreadCount}
          </span>
        )}
      </button>

      {showDropdown && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowDropdown(false)} />
          <div
            className="absolute top-full right-0 mt-2 w-80 rounded-2xl overflow-hidden shadow-2xl z-50"
            style={{ background: "#fff", border: "1px solid #e0dbd0" }}
          >
            <div className="px-4 py-3 border-b flex items-center justify-between" style={{ borderColor: "#f0ece4" }}>
              <p className="text-xs font-bold" style={{ color: "#1c2b1e" }}>Notifications</p>
              <button
                onClick={() => { setNotifications((prev) => prev.map((n) => ({ ...n, read: true }))); setUnreadCount(0); }}
                className="text-[10px] font-semibold cursor-pointer"
                style={{ color: "var(--color-learn)" }}
              >
                Mark all read
              </button>
            </div>
            <div className="flex flex-col max-h-80 overflow-y-auto">
              {notifications.map((n) => (
                <Link
                  key={n.id}
                  to={n.link}
                  onClick={() => setShowDropdown(false)}
                  className="flex items-start gap-3 px-4 py-3 transition-all cursor-pointer"
                  style={{ borderBottom: "1px solid #f0ece4", background: n.read ? "#fff" : "rgba(232,160,32,0.03)" }}
                >
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${n.color}12` }}>
                    <i className={`${n.icon} text-xs`} style={{ color: n.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold" style={{ color: "#1c2b1e" }}>{n.title}</p>
                    <p className="text-[10px] truncate" style={{ color: "#6b7c6e" }}>{n.detail}</p>
                  </div>
                  {!n.read && <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1" style={{ background: "#e8a020" }} />}
                </Link>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
