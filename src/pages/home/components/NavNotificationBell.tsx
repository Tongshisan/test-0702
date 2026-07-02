import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link_question_id: string | null;
  is_read: boolean;
  created_at: string;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function notifIcon(type: string): string {
  switch (type) {
    case "mod_message": return "ri-shield-user-line";
    case "answer": return "ri-chat-3-line";
    case "approved": return "ri-checkbox-circle-line";
    case "warning": return "ri-alert-line";
    case "flag_resolved": return "ri-flag-line";
    case "upvote": return "ri-arrow-up-circle-line";
    case "response": return "ri-mail-check-line";
    case "level_up": return "ri-trophy-line";
    default: return "ri-notification-3-line";
  }
}

function notifColor(type: string): string {
  switch (type) {
    case "mod_message": return "text-[color:var(--color-warning)]";
    case "answer": return "text-[color:var(--color-warm)]";
    case "approved": return "text-[color:var(--color-success)]";
    case "warning": return "text-[color:var(--color-danger)]";
    case "flag_resolved": return "text-[color:var(--color-cool)]";
    case "upvote": return "text-[color:var(--color-warm)]";
    case "response": return "text-[color:var(--color-success)]";
    case "level_up": return "text-[color:var(--color-warning)]";
    default: return "text-white/40";
  }
}

function notifBg(type: string, read: boolean): string {
  if (read) return "bg-white/5";
  switch (type) {
    case "warning": return "bg-[color:color-mix(in_srgb,var(--color-danger)_15%,transparent)]";
    case "approved": return "bg-[color:color-mix(in_srgb,var(--color-success)_15%,transparent)]";
    case "answer": return "bg-white/10";
    default: return "bg-white/10";
  }
}

function navLink(notif: Notification): string {
  if (notif.link_question_id) return `/community?q=${notif.link_question_id}`;
  if (notif.type === "response") return "/profile";
  return "/community";
}

export default function NavNotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("community_notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(15);
    setNotifications((data as Notification[]) ?? []);
  };

  useEffect(() => {
    if (!user) return;

    // Initial fetch
    fetchNotifications();

    // Realtime subscription — instant notifications, zero polling overhead
    const channel = supabase
      .channel(`nav-notifs:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "community_notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          setNotifications((prev) => {
            const newNotif = payload.new as Notification;
            if (prev.some((n) => n.id === newNotif.id)) return prev;
            return [newNotif, ...prev].slice(0, 15);
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "community_notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          setNotifications((prev) =>
            prev.map((n) => (n.id === payload.new.id ? { ...n, ...(payload.new as Notification) } : n))
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markAllRead = async () => {
    if (!user || unreadCount === 0) return;
    await supabase
      .from("community_notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const clearAllRead = async () => {
    if (!user) return;
    const readIds = notifications.filter((n) => n.is_read).map((n) => n.id);
    if (readIds.length === 0) return;
    await supabase.from("community_notifications").delete().in("id", readIds);
    setNotifications((prev) => prev.filter((n) => !n.is_read));
  };

  const dismissOne = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await supabase.from("community_notifications").delete().eq("id", id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleNotifClick = async (notif: Notification) => {
    if (!notif.is_read) {
      await supabase.from("community_notifications").update({ is_read: true }).eq("id", notif.id);
      setNotifications((prev) => prev.map((n) => n.id === notif.id ? { ...n, is_read: true } : n));
    }
    setOpen(false);
    navigate(navLink(notif));
  };

  if (!user) return null;

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button */}
      <button
        onClick={() => { setOpen((v) => !v); if (!open) fetchNotifications(); }}
        className={`relative w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
          open ? "bg-white/10 text-white" : "text-white/50 hover:text-white hover:bg-white/8"
        }`}
        aria-label="Notifications"
      >
        <i className={`${unreadCount > 0 ? "ri-notification-3-fill" : "ri-notification-3-line"} text-base`} />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 flex items-center justify-center rounded-full bg-[var(--color-warning)] text-[9px] font-black text-white px-0.5 border border-[#0d0d0d]">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute right-0 top-10 w-80 bg-[#141414] border border-white/10 rounded-2xl z-[200] overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/8">
            <div className="flex items-center gap-2">
              <p className="text-sm font-bold text-white">Notifications</p>
              {unreadCount > 0 && (
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[var(--color-warning)]/20 text-[var(--color-warning)] font-bold border border-[var(--color-warning)]/25">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-[10px] text-white/30 hover:text-white/60 font-semibold cursor-pointer whitespace-nowrap transition-colors"
                >
                  Mark all read
                </button>
              )}
              {notifications.some((n) => n.is_read) && (
                <button
                  onClick={clearAllRead}
                  className="text-[10px] text-white/20 hover:text-[color-mix(in_srgb,var(--color-danger)_70%,transparent)] font-semibold cursor-pointer whitespace-nowrap transition-colors"
                  title="Clear all read notifications"
                >
                  Clear read
                </button>
              )}
              <button
                onClick={() => { setOpen(false); navigate("/notifications"); }}
                className="text-[10px] text-[var(--color-warning)]/70 hover:text-[var(--color-warning)] font-semibold cursor-pointer whitespace-nowrap transition-colors"
              >
                View all →
              </button>
            </div>
          </div>

          {/* Notification list */}
          <div className="max-h-[360px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-white/5">
                  <i className="ri-notification-off-line text-white/20 text-lg" />
                </div>
                <p className="text-xs text-white/30">No notifications yet</p>
                <p className="text-[10px] text-white/20">Ask or answer questions to get started</p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className={`relative flex items-start gap-3 px-4 py-3 border-b border-white/5 last:border-0 transition-colors group hover:bg-white/5 ${!notif.is_read ? "bg-white/3" : ""}`}
                >
                  {/* Clickable area */}
                  <button
                    onClick={() => handleNotifClick(notif)}
                    className="flex items-start gap-3 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    {/* Icon */}
                    <div className={`w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5 ${notifBg(notif.type, notif.is_read)}`}>
                      <i className={`${notifIcon(notif.type)} text-sm ${notifColor(notif.type)}`} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-semibold leading-snug ${notif.is_read ? "text-white/50" : "text-white"}`}>
                        {notif.title}
                      </p>
                      {notif.body && (
                        <p className="text-[10px] text-white/30 mt-0.5 line-clamp-2 leading-relaxed">{notif.body}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        <p className="text-[10px] text-white/20">{timeAgo(notif.created_at)}</p>
                        {notif.link_question_id && (
                          <span className="text-[9px] text-[var(--color-warning)]/50 font-medium">→ View thread</span>
                        )}
                      </div>
                    </div>
                  </button>

                  {/* Right side: unread dot + dismiss */}
                  <div className="flex flex-col items-center gap-1 flex-shrink-0 mt-0.5">
                    {!notif.is_read && (
                      <div className="w-2 h-2 rounded-full bg-[var(--color-warning)]" />
                    )}
                    <button
                      onClick={(e) => dismissOne(e, notif.id)}
                      className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center rounded text-white/20 hover:text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] transition-all cursor-pointer"
                      title="Dismiss"
                    >
                      <i className="ri-close-line text-[10px]" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="border-t border-white/8 px-4 py-2.5">
              <button
                onClick={() => { setOpen(false); navigate("/notifications"); }}
                className="w-full text-center text-[10px] text-white/25 hover:text-white/50 transition-colors cursor-pointer"
              >
                View all notifications
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
