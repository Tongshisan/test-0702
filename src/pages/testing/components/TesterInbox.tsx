import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import { useNavigate } from "react-router-dom";

interface TesterNotification {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

const TYPE_CONFIG: Record<string, { icon: string; color: string; bg: string; label: string }> = {
  bug_report_update:      { icon: "ri-bug-line",              color: "#22c55e",  bg: "rgba(34,197,94,0.1)",   label: "Bug Resolved" },
  bug_converted:          { icon: "ri-test-tube-line",        color: "#a78bfa",  bg: "rgba(167,139,250,0.1)", label: "Bug → Test Case" },
  critical_bug_filed:     { icon: "ri-alarm-warning-line",    color: "#ef4444",  bg: "rgba(239,68,68,0.1)",   label: "Critical Bug" },
  high_bug_filed:         { icon: "ri-error-warning-line",    color: "#f97316",  bg: "rgba(249,115,22,0.1)",  label: "High Bug" },
  claim_released:         { icon: "ri-lock-unlock-line",      color: "#eab308",  bg: "rgba(234,179,8,0.1)",   label: "Claim Released" },
  test_case_result:       { icon: "ri-checkbox-circle-line",  color: "#22c55e",  bg: "rgba(34,197,94,0.1)",   label: "Test Result" },
  fact_check_reviewed:    { icon: "ri-shield-check-line",     color: "#22c55e",  bg: "rgba(34,197,94,0.1)",   label: "Fact Check Reviewed" },
  fact_check_resolved:    { icon: "ri-shield-check-line",     color: "#22c55e",  bg: "rgba(34,197,94,0.1)",   label: "Fact Check Resolved" },
  verdict_agreed:         { icon: "ri-check-double-line",     color: "#22c55e",  bg: "rgba(34,197,94,0.1)",   label: "Verdict Agreed" },
  verdict_disputed:       { icon: "ri-scales-line",           color: "#eab308",  bg: "rgba(234,179,8,0.1)",   label: "Verdict Disputed" },
  spec_reviewed:          { icon: "ri-database-2-line",       color: "#22c55e",  bg: "rgba(34,197,94,0.1)",   label: "Spec Reviewed" },
  spec_corrected:         { icon: "ri-pencil-line",           color: "#f97316",  bg: "rgba(249,115,22,0.1)",  label: "Spec Corrected" },
  spec_disputed:          { icon: "ri-alert-line",            color: "#eab308",  bg: "rgba(234,179,8,0.1)",   label: "Spec Disputed" },
  escalated_to_testers:   { icon: "ri-test-tube-line",        color: "#a78bfa",  bg: "rgba(167,139,250,0.1)", label: "Escalated to Testers" },
  escalated_to_fc:        { icon: "ri-microscope-line",       color: "#a78bfa",  bg: "rgba(167,139,250,0.1)", label: "Escalated to FC" },
  approved:               { icon: "ri-checkbox-circle-line",  color: "#22c55e",  bg: "rgba(34,197,94,0.1)",   label: "Approved" },
  mod_message:            { icon: "ri-mail-line",             color: "#f97316",  bg: "rgba(249,115,22,0.1)",  label: "Message" },
  mention:                { icon: "ri-at-line",               color: "#f97316",  bg: "rgba(249,115,22,0.1)",  label: "Mention" },
  default:                { icon: "ri-notification-3-line",   color: "#a0b0a4",  bg: "rgba(160,176,164,0.1)", label: "Notification" },
};

function getCfg(type: string) {
  return TYPE_CONFIG[type] ?? TYPE_CONFIG.default;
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

export default function TesterInbox() {
  const { user } = useAuth();
  const palette = usePalette();
  const navigate = useNavigate();
  const [notifications, setNotifications] = useState<TesterNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  const fetch = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("community_notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(80);
    if (data) setNotifications(data as TesterNotification[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetch(); }, [fetch]);

  // Real-time subscription for new notifications
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`tester-inbox-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "community_notifications", filter: `user_id=eq.${user.id}` },
        (payload) => {
          setNotifications((prev) => [payload.new as TesterNotification, ...prev]);
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const markAllRead = async () => {
    if (!user) return;
    await supabase
      .from("community_notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);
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

  const handleClick = async (notif: TesterNotification) => {
    if (!notif.is_read) await markRead(notif.id);
    if (notif.link) {
      navigate(notif.link);
    }
  };

  const filtered = filter === "unread" ? notifications.filter((n) => !n.is_read) : notifications;
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  // Group by day
  const grouped: { label: string; items: TesterNotification[] }[] = [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today); yesterday.setDate(yesterday.getDate() - 1);
  const thisWeek = new Date(today); thisWeek.setDate(thisWeek.getDate() - 7);

  const groups: Record<string, TesterNotification[]> = { Today: [], Yesterday: [], "This week": [], Earlier: [] };
  filtered.forEach((n) => {
    const d = new Date(n.created_at);
    if (d >= today) groups["Today"].push(n);
    else if (d >= yesterday) groups["Yesterday"].push(n);
    else if (d >= thisWeek) groups["This week"].push(n);
    else groups["Earlier"].push(n);
  });
  Object.entries(groups).forEach(([label, items]) => {
    if (items.length > 0) grouped.push({ label, items });
  });

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Inbox</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Updates on your bugs, claims, fact checks, and @mentions
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors"
              style={{ background: `${accent}10`, border: `1px solid ${accent}25`, color: accent }}
            >
              <i className="ri-check-double-line text-xs" />
              Mark all read ({unreadCount})
            </button>
          )}
          <button
            onClick={fetch}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors disabled:opacity-50"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl w-fit" style={{ background: sidebarBg }}>
        {(["all", "unread"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
            style={filter === f
              ? { background: cardBg, color: text, border: `1px solid ${border}` }
              : { background: "transparent", color: textFaint, border: "1px solid transparent" }
            }
          >
            {f === "unread" ? "Unread" : "All"}
            {f === "unread" && unreadCount > 0 && (
              <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full" style={{ background: `${accent}15`, color: accent }}>
                {unreadCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <i className={`text-2xl ${filter === "unread" ? "ri-check-double-line" : "ri-notification-off-line"}`} style={{ color: textFaint }} />
          </div>
          <p className="text-sm font-semibold" style={{ color: textMuted }}>
            {filter === "unread" ? "All caught up — no unread notifications" : "No notifications yet"}
          </p>
          <p className="text-xs text-center max-w-xs" style={{ color: textFaint }}>
            {filter === "unread"
              ? "Switch to All to see your notification history"
              : "You'll get notified here when bugs are resolved, claims are released, or someone @mentions you"}
          </p>
          {filter === "unread" && (
            <button onClick={() => setFilter("all")} className="text-xs cursor-pointer" style={{ color: accent }}>
              View all notifications
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {grouped.map(({ label, items }) => (
            <div key={label}>
              <div className="flex items-center gap-3 mb-3">
                <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>{label}</p>
                <div className="flex-1 h-px" style={{ background: border }} />
                {items.filter((n) => !n.is_read).length > 0 && (
                  <span className="text-[9px]" style={{ color: accent }}>
                    {items.filter((n) => !n.is_read).length} unread
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                {items.map((notif) => {
                  const cfg = getCfg(notif.type);
                  return (
                    <div
                      key={notif.id}
                      className="relative group/card flex items-start gap-3 p-4 rounded-xl cursor-pointer transition-all"
                      style={notif.is_read
                        ? { background: cardBg, border: `1px solid ${border}` }
                        : { background: "#faf8f4", border: `1px solid ${accent}20` }
                      }
                      onClick={() => handleClick(notif)}
                    >
                      {/* Icon */}
                      <div
                        className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                        style={{ background: cfg.bg }}
                      >
                        <i className={`${cfg.icon} text-base`} style={{ color: cfg.color }} />
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-semibold leading-snug" style={{ color: notif.is_read ? textMuted : text }}>
                            {notif.title}
                          </p>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-[10px] whitespace-nowrap" style={{ color: textFaint }}>
                              {timeAgo(notif.created_at)}
                            </span>
                            {!notif.is_read && (
                              <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: accent }} />
                            )}
                          </div>
                        </div>
                        {notif.body && (
                          <p className="text-xs mt-1 leading-relaxed line-clamp-2" style={{ color: textFaint }}>
                            {notif.body}
                          </p>
                        )}
                        <div className="flex items-center gap-3 mt-2">
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: cfg.bg, color: cfg.color }}>
                            {cfg.label}
                          </span>
                          {notif.link && (
                            <span className="text-[10px]" style={{ color: `${accent}80` }}>
                              View →
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Dismiss button */}
                      <button
                        onClick={(e) => dismiss(e, notif.id)}
                        className="opacity-0 group-hover/card:opacity-100 absolute top-3 right-3 w-6 h-6 flex items-center justify-center rounded-lg transition-all cursor-pointer"
                        style={{ color: textFaint, border: `1px solid ${border}` }}
                        onMouseEnter={(e) => {
                          (e.currentTarget as HTMLElement).style.color = "#ef4444";
                          (e.currentTarget as HTMLElement).style.borderColor = "rgba(239,68,68,0.3)";
                        }}
                        onMouseLeave={(e) => {
                          (e.currentTarget as HTMLElement).style.color = textFaint;
                          (e.currentTarget as HTMLElement).style.borderColor = border;
                        }}
                        title="Dismiss"
                      >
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
    </div>
  );
}
