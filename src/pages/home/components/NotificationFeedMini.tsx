/**
 * NotificationFeedMini — Last 3 notifications widget
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";

interface NotifItem {
  id: string;
  icon: string;
  color: string;
  text: string;
  timeAgo: string;
  link: string;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function NotificationFeedMini() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState<NotifItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) { setLoading(false); return; }

    const load = async () => {
      try {
        const { data } = await supabase
          .from("community_notifications")
          .select("id, type, message, created_at, read, link")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(5);

        if (data && data.length > 0) {
          setItems(
            data.map((n) => {
              const type = n.type as string;
              const icon = type === "reply" ? "ri-reply-line"
                : type === "answer" ? "ri-check-line"
                : type === "mention" ? "ri-at-line"
                : type === "trip" ? "ri-road-map-line"
                : type === "maintenance" ? "ri-tools-line"
                : "ri-notification-3-line";
              const color = type === "reply" || type === "answer" ? "var(--color-primary)"
                : type === "trip" ? "var(--color-warning)"
                : type === "maintenance" ? "var(--color-danger)"
                : "var(--color-ink-faint)";
              return {
                id: n.id as string,
                icon,
                color,
                text: n.message as string,
                timeAgo: timeAgo(n.created_at as string),
                link: (n.link as string) ?? "/notifications",
              };
            })
          );
        }
      } catch { /* ignore */ }
      setLoading(false);
    };

    load();
  }, [user]);

  if (!user || loading) {
    if (!user) {
      return (
        <div
          className="rounded-2xl overflow-hidden h-full flex flex-col"
          style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}
        >
          <div className="px-4 py-3 flex items-center gap-2 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
            <i className="ri-notification-3-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Notifications</p>
          </div>
          <div className="flex-1 flex flex-col items-center justify-center gap-2 py-6">
            <i className="ri-lock-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-xs text-center" style={{ color: "var(--color-ink-muted)" }}>Sign in to see notifications</p>
          </div>
        </div>
      );
    }
    return null;
  }

  return (
    <div
      className="rounded-2xl overflow-hidden h-full flex flex-col"
      style={{ background: "var(--color-card)", border: "1px solid var(--color-surface-border)" }}
    >
      {/* Header */}
      <div
        className="px-4 py-3 flex items-center justify-between border-b"
        style={{ borderColor: "var(--color-surface-border)" }}
      >
        <div className="flex items-center gap-2">
          <i className="ri-notification-3-line text-xs" style={{ color: "var(--color-ink-faint)" }} />
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Notifications</p>
        </div>
        <button
          onClick={() => navigate("/notifications")}
          className="text-[10px] font-bold cursor-pointer whitespace-nowrap"
          style={{ color: "var(--color-warning)" }}
        >
          All →
        </button>
      </div>

      {/* Items */}
      <div className="flex-1 flex flex-col">
        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 py-6">
            <i className="ri-check-double-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
            <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>All caught up</p>
          </div>
        ) : (
          <div className="divide-y" style={{ borderColor: "var(--color-surface-border)" }}>
            {items.slice(0, 3).map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.link)}
                className="flex items-center gap-3 px-4 py-3 cursor-pointer transition-all text-left w-full"
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-subtle)"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <div
                  className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0"
                  style={{ background: `color-mix(in srgb, ${item.color} 10%, transparent)` }}
                >
                  <i className={`${item.icon} text-[10px]`} style={{ color: item.color }} />
                </div>
                <p className="text-[11px] flex-1 leading-snug line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>{item.text}</p>
                <span className="text-[9px] flex-shrink-0" style={{ color: "var(--color-ink-faint)" }}>
                  {item.timeAgo}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}