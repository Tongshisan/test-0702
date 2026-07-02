import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate } from "react-router-dom";

interface UnifiedNotification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  source_hub: string | null;
  is_read: boolean;
  created_at: string;
}

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

const HUB_CONFIG: Record<string, { icon: string; color: string; label: string }> = {
  testing: { icon: "ri-test-tube-line", color: "var(--color-success)", label: "Testing" },
  moderation: { icon: "ri-shield-user-line", color: "var(--color-warning)", label: "Community" },
  fact_check: { icon: "ri-microscope-line", color: "var(--color-success)", label: "Fact Check" },
  spec_review: { icon: "ri-database-2-line", color: "#a78bfa", label: "Specs" },
  admin: { icon: "ri-shield-user-line", color: "var(--color-danger)", label: "Admin" },
  chat: { icon: "ri-message-3-line", color: "#a78bfa", label: "Chat" },
  default: { icon: "ri-notification-3-line", color: "#a0b0a4", label: "General" },
};

function getHubCfg(source: string | null) {
  return HUB_CONFIG[source ?? "default"] ?? HUB_CONFIG.default;
}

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

export default function UnifiedNotifications({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<UnifiedNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "unread" | "testing" | "moderation" | "fact_check" | "spec_review" | "admin">("all");
  const [toast, setToast] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("community_notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (data) setNotifications(data as UnifiedNotification[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetch(); }, [fetch]);

  // Real-time
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`unified-notifs-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "community_notifications", filter: `user_id=eq.${user.id}` }, (payload) => {
        setNotifications((prev) => [payload.new as UnifiedNotification, ...prev]);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const markAllRead = async () => {
    if (!user) return;
    await supabase.from("community_notifications").update({ is_read: true }).eq("user_id", user.id).eq("is_read", false);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const markRead = async (id: string) => {
    await supabase.from("community_notifications").update({ is_read: true }).eq("id", id);
    setNotifications((prev) => prev.map((n) => n.id === id ? { ...n, is_read: true } : n));
  };

  const dismiss = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    await supabase.from("community_notifications").delete().eq("id", id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleClick = async (notif: UnifiedNotification) => {
    if (!notif.is_read) await markRead(notif.id);
    if (notif.link) {
      navigate(notif.link);
    }
  };

  const filtered = notifications.filter((n) => {
    if (filter === "unread") return !n.is_read;
    if (filter === "all") return true;
    return n.source_hub === filter || (filter === "testing" && n.type.includes("bug")) || (filter === "testing" && n.type.includes("test"));
  });

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  // Group by day
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const thisWeek = new Date(today); thisWeek.setDate(thisWeek.getDate() - 7);

  const groups: Record<string, UnifiedNotification[]> = { Today: [], Yesterday: [], "This week": [], Earlier: [] };
  filtered.forEach((n) => {
    const d = new Date(n.created_at);
    if (d >= today) groups["Today"].push(n);
    else if (d >= yesterday) groups["Yesterday"].push(n);
    else if (d >= thisWeek) groups["This week"].push(n);
    else groups["Earlier"].push(n);
  });

  const grouped = Object.entries(groups).filter(([, items]) => items.length > 0).map(([label, items]) => ({ label, items }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Notifications</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>All your updates across every hub in one place</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {unreadCount > 0 && (
            <button onClick={markAllRead} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap" style={{ background: `${accent}10`, border: `1px solid ${accent}25`, color: accent }}>
              <i className="ri-check-double-line text-xs" />Mark all read ({unreadCount})
            </button>
          )}
          <button onClick={fetch} disabled={loading} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
          </button>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl w-fit flex-wrap" style={{ background: sidebarBg }}>
        {(["all", "unread", "testing", "moderation", "fact_check", "spec_review", "admin"] as const).map((f) => {
          const isActive = filter === f;
          const count = f === "unread" ? unreadCount : f === "all" ? notifications.length : notifications.filter((n) => n.source_hub === f).length;
          return (
            <button key={f} onClick={() => setFilter(f)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
              style={isActive ? { background: cardBg, color: text, border: `1px solid ${border}` } : { background: "transparent", color: textFaint, border: "1px solid transparent" }}>
              {f === "all" ? "All" : f === "unread" ? "Unread" : f.replace("_", " ")}
              {count > 0 && <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${accent}15`, color: accent }}>{count}</span>}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <i className={`${filter === "unread" ? "ri-check-double-line" : "ri-notification-off-line"} text-2xl`} style={{ color: textFaint }} />
          </div>
          <p className="text-sm font-semibold" style={{ color: textMuted }}>{filter === "unread" ? "All caught up!" : "No notifications"}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {grouped.map(({ label, items }) => (
            <div key={label}>
              <div className="flex items-center gap-3 mb-3">
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>{label}</p>
                <div className="flex-1 h-px" style={{ background: border }} />
              </div>
              <div className="flex flex-col gap-1.5">
                {items.map((notif) => {
                  const hub = getHubCfg(notif.source_hub);
                  return (
                    <div key={notif.id} onClick={() => handleClick(notif)}
                      className="relative group/card flex items-start gap-3 p-4 rounded-xl cursor-pointer transition-all"
                      style={notif.is_read ? { background: cardBg, border: `1px solid ${border}` } : { background: "#faf8f4", border: `1px solid ${accent}20` }}>
                      <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${hub.color}15` }}>
                        <i className={`${hub.icon} text-base`} style={{ color: hub.color }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold leading-snug" style={{ color: notif.is_read ? textMuted : text }}>{notif.title}</p>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-[10px] whitespace-nowrap" style={{ color: textFaint }}>{timeAgo(notif.created_at)}</span>
                            {!notif.is_read && <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: accent }} />}
                          </div>
                        </div>
                        {notif.body && <p className="text-xs mt-1 leading-relaxed line-clamp-2" style={{ color: textFaint }}>{notif.body}</p>}
                        <div className="flex items-center gap-2 mt-2">
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${hub.color}12`, color: hub.color }}>{hub.label}</span>
                          {notif.link && <span className="text-[10px]" style={{ color: `${accent}80` }}>View &rarr;</span>}
                        </div>
                      </div>
                      <button onClick={(e) => dismiss(e, notif.id)} className="opacity-0 group-hover/card:opacity-100 absolute top-3 right-3 w-6 h-6 flex items-center justify-center rounded-lg transition-all cursor-pointer" style={{ color: textFaint, border: `1px solid ${border}` }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; (e.currentTarget as HTMLElement).style.borderColor = "rgba(239,68,68,0.3)"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; (e.currentTarget as HTMLElement).style.borderColor = border; }}>
                        <i className="ri-close-line text-xs" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]">
          <i className="ri-check-line" />{toast}
        </div>
      )}
    </div>
  );
}