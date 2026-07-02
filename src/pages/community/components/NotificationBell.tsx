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
    case "level_up": return "ri-trophy-line";
    default: return "ri-notification-3-line";
  }
}

function notifColor(type: string): string {
  switch (type) {
    case "mod_message": return "text-[var(--color-warning)]";
    case "answer": return "text-[#f97316]";
    case "approved": return "text-[var(--color-success)]";
    case "warning": return "text-[var(--color-danger)]";
    case "flag_resolved": return "text-[var(--color-info)]";
    case "upvote": return "text-[#f97316]";
    case "level_up": return "text-[var(--color-warning)]";
    default: return "text-white/40";
  }
}

interface Props {
  onOpenQuestion?: (questionId: string) => void;
}

export default function NotificationBell({ onOpenQuestion }: Props) {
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
      .limit(20);
    setNotifications((data as Notification[]) ?? []);
  };

  useEffect(() => {
    if (!user) return;

    // Initial fetch
    fetchNotifications();

    // Realtime subscription — instant notifications, zero polling overhead
    const channel = supabase
      .channel(`notifs:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "community_notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          // Prepend the new notification to the list
          setNotifications((prev) => {
            const newNotif = payload.new as Notification;
            // Avoid duplicates if the initial fetch already caught it
            if (prev.some((n) => n.id === newNotif.id)) return prev;
            return [newNotif, ...prev].slice(0, 20);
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
          // Sync read-state updates from other tabs/devices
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
    if (notif.link_question_id && onOpenQuestion) {
      onOpenQuestion(notif.link_question_id);
    } else if (notif.link_question_id) {
      // Fallback: navigate to community page with question param
      navigate(`/community?q=${notif.link_question_id}`);
    } else if (notif.type === "response") {
      navigate("/profile");
    }
  };

  if (!user) return null;

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => { setOpen((v) => !v); if (!open) fetchNotifications(); }}
        className="relative w-9 h-9 flex items-center justify-center rounded-xl border transition-colors cursor-pointer"
        style={{ background: "#f8f6f1", borderColor: "#d6cfc4" }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f0ece4"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "#f8f6f1"; }}
      >
        <i className="ri-notification-3-line text-[#6b7c6e] text-base" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 flex items-center justify-center rounded-full bg-[#f97316] text-[9px] font-black text-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-11 w-80 border rounded-2xl z-[300] overflow-hidden" style={{ background: "#ffffff", borderColor: "#d6cfc4", boxShadow: "0 8px 32px color-mix(in srgb, #0000.12)" }}>
          <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "#e8e2d8" }}>
            <p className="text-sm font-bold text-[#1c2b1e]">Notifications</p>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-[10px] text-[#f97316] hover:text-[#ea580c] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Mark all read
                </button>
              )}
              {notifications.some((n) => n.is_read) && (
                <button
                  onClick={clearAllRead}
                  className="text-[10px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
                  style={{ color: "#c0b8b0" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#c0b8b0"; }}
                  title="Clear all read notifications"
                >
                  Clear read
                </button>
              )}
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-2">
                <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: "#f0ece4" }}>
                  <i className="ri-notification-off-line text-[#a0b0a4] text-lg" />
                </div>
                <p className="text-xs text-[#a0b0a4]">No notifications yet</p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  className="relative flex items-start gap-3 px-4 py-3 border-b last:border-0 transition-colors group"
                  style={{ borderColor: "#f0ece4", background: notif.is_read ? "#ffffff" : "#faf8f4" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#f8f6f1"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = notif.is_read ? "#ffffff" : "#faf8f4"; }}
                >
                  <button
                    onClick={() => handleNotifClick(notif)}
                    className="flex items-start gap-3 flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ background: notif.is_read ? "#f0ece4" : "#e8e2d8" }}>
                      <i className={`${notifIcon(notif.type)} text-sm ${notifColor(notif.type)}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-xs font-semibold leading-snug ${notif.is_read ? "text-[#6b7c6e]" : "text-[#1c2b1e]"}`}>
                        {notif.title}
                      </p>
                      {notif.body && (
                        <p className="text-[10px] text-[#a0b0a4] mt-0.5 line-clamp-2 leading-relaxed">{notif.body}</p>
                      )}
                      <p className="text-[10px] text-[#b0bdb5] mt-1">{timeAgo(notif.created_at)}</p>
                    </div>
                  </button>
                  <div className="flex flex-col items-center gap-1 flex-shrink-0 mt-0.5">
                    {!notif.is_read && (
                      <div className="w-2 h-2 rounded-full bg-[#f97316]" />
                    )}
                    <button
                      onClick={(e) => dismissOne(e, notif.id)}
                      className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center rounded transition-all cursor-pointer"
                      style={{ color: "#c0b8b0" }}
                      onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "#ef4444"; }}
                      onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "#c0b8b0"; }}
                      title="Dismiss"
                    >
                      <i className="ri-close-line text-[10px]" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
