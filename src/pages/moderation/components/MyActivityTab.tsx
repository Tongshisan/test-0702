import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface ActivityEntry {
  id: string;
  action_type: string;
  target_id: string | null;
  target_type: string | null;
  notes: string | null;
  created_at: string;
}

interface ActivityStats {
  totalActions: number;
  outreachSent: number;
  questionsAnswered: number;
  ticketsResolved: number;
  specTasksDone: number;
  signalsHandled: number;
  streakDays: number;
}

const ACTION_META: Record<string, { label: string; icon: string; color: string }> = {
  question_approved: { label: "Approved a question", icon: "ri-checkbox-circle-line", color: "var(--color-success)" },
  question_rejected: { label: "Rejected a question", icon: "ri-close-circle-line", color: "var(--color-danger)" },
  content_removed: { label: "Removed content", icon: "ri-delete-bin-line", color: "var(--color-danger)" },
  flag_dismissed: { label: "Dismissed a flag", icon: "ri-flag-line", color: "#e8a020" },
  warning_issued: { label: "Issued a warning", icon: "ri-alert-line", color: "var(--color-warning)" },
  user_suspended: { label: "Suspended a user", icon: "ri-user-forbid-line", color: "var(--color-danger)" },
  user_unsuspended: { label: "Unsuspended a user", icon: "ri-user-follow-line", color: "var(--color-success)" },
  outreach_sent: { label: "Sent outreach message", icon: "ri-send-plane-line", color: "#8b5cf6" },
  signal_handled: { label: "Handled adoption signal", icon: "ri-heart-pulse-line", color: "#8b5cf6" },
  ticket_resolved: { label: "Resolved support ticket", icon: "ri-ticket-line", color: "var(--color-success)" },
  spec_reviewed: { label: "Reviewed a spec", icon: "ri-database-2-line", color: "#14b8a6" },
};

function getActionMeta(actionType: string) {
  return ACTION_META[actionType] ?? {
    label: actionType.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    icon: "ri-checkbox-blank-circle-line",
    color: "#a0b0a4",
  };
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function MyActivityTab({
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
  sidebarBg,
}: {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}) {
  const { user } = useAuth();
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [stats, setStats] = useState<ActivityStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<"today" | "week" | "month">("week");

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      setLoading(true);
      try {
        const now = Date.now();
        const cutoff =
          period === "today"
            ? new Date(now - 86400000).toISOString()
            : period === "week"
            ? new Date(now - 7 * 86400000).toISOString()
            : new Date(now - 30 * 86400000).toISOString();

        const { data: auditRows } = await supabase
          .from("community_audit_log")
          .select("id, action_type, target_id, target_type, notes, created_at")
          .eq("mod_id", user.id)
          .gte("created_at", cutoff)
          .order("created_at", { ascending: false })
          .limit(100);

        const { data: resolvedTickets } = await supabase
          .from("support_tickets")
          .select("id, resolved_at")
          .eq("assigned_to", user.id)
          .eq("status", "resolved")
          .gte("resolved_at", cutoff)
          .limit(50);

        const { data: specReviews } = await supabase
          .from("product_spec_reviews")
          .select("id, last_reviewed_at")
          .eq("claimed_by", user.id)
          .eq("status", "confirmed")
          .gte("last_reviewed_at", cutoff)
          .limit(50);

        const rows: ActivityEntry[] = [
          ...(auditRows ?? []).map((r) => ({
            id: r.id,
            action_type: r.action_type,
            target_id: r.target_id ?? null,
            target_type: r.target_type ?? null,
            notes: r.notes ?? null,
            created_at: r.created_at,
          })),
          ...(resolvedTickets ?? []).map((t) => ({
            id: `ticket_${t.id}`,
            action_type: "ticket_resolved",
            target_id: t.id,
            target_type: "ticket",
            notes: null,
            created_at: t.resolved_at ?? new Date().toISOString(),
          })),
          ...(specReviews ?? []).map((s) => ({
            id: `spec_${s.id}`,
            action_type: "spec_reviewed",
            target_id: s.id,
            target_type: "spec",
            notes: null,
            created_at: s.last_reviewed_at ?? new Date().toISOString(),
          })),
        ].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

        setActivity(rows);

        // Compute stats
        const s: ActivityStats = {
          totalActions: rows.length,
          outreachSent: rows.filter((r) => r.action_type === "outreach_sent").length,
          questionsAnswered: rows.filter((r) =>
            ["question_approved", "answer_posted"].includes(r.action_type)
          ).length,
          ticketsResolved: rows.filter((r) => r.action_type === "ticket_resolved").length,
          specTasksDone: rows.filter((r) => r.action_type === "spec_reviewed").length,
          signalsHandled: rows.filter((r) => r.action_type === "signal_handled").length,
          streakDays: 0,
        };

        // Compute streak
        const activeDays = new Set(rows.map((r) => r.created_at.slice(0, 10)));
        let streak = 0;
        for (let i = 0; i < 30; i++) {
          const d = new Date(now - i * 86400000).toISOString().slice(0, 10);
          if (activeDays.has(d)) streak++;
          else if (i > 0) break;
        }
        s.streakDays = streak;

        setStats(s);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user, period]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div
        className="rounded-xl p-4"
        style={{ background: `${accent}08`, border: `1px solid ${accent}20` }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ background: `${accent}15` }}
          >
            <i className="ri-history-line text-sm" style={{ color: accent }} />
          </div>
          <div>
            <p className="text-sm font-bold mb-1" style={{ color: text }}>
              My Activity
            </p>
            <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
              Your personal contribution record — everything you&apos;ve done as an advocate.
              This is your impact log.
            </p>
          </div>
        </div>
      </div>

      {/* Period selector */}
      <div className="flex items-center gap-2">
        {(["today", "week", "month"] as const).map((p) => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
            style={{
              border: `1px solid ${period === p ? accent : border}`,
              color: period === p ? accent : textMuted,
              background: period === p ? `${accent}10` : cardBg,
            }}
          >
            {p === "today" ? "Today" : p === "week" ? "This Week" : "This Month"}
          </button>
        ))}
      </div>

      {/* Stats grid */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {[
            { label: "Total actions", value: stats.totalActions, icon: "ri-bar-chart-line", color: accent },
            { label: "Outreach sent", value: stats.outreachSent, icon: "ri-send-plane-line", color: "#8b5cf6" },
            { label: "Tickets resolved", value: stats.ticketsResolved, icon: "ri-ticket-line", color: "#22c55e" },
            { label: "Specs reviewed", value: stats.specTasksDone, icon: "ri-database-2-line", color: "#14b8a6" },
            { label: "Signals handled", value: stats.signalsHandled, icon: "ri-heart-pulse-line", color: "#f97316" },
            { label: "Questions answered", value: stats.questionsAnswered, icon: "ri-question-answer-line", color: "#e8a020" },
            {
              label: "Activity streak",
              value: `${stats.streakDays}d`,
              icon: "ri-fire-line",
              color: stats.streakDays >= 7 ? "#ef4444" : stats.streakDays >= 3 ? "#f97316" : textMuted,
            },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-xl p-4"
              style={{ border: `1px solid ${border}`, background: cardBg }}
            >
              <div
                className="w-7 h-7 flex items-center justify-center rounded-lg mb-2"
                style={{ background: `${s.color}15` }}
              >
                <i className={`${s.icon} text-xs`} style={{ color: s.color }} />
              </div>
              <p className="text-xl font-black leading-none" style={{ color: text }}>
                {s.value}
              </p>
              <p className="text-[10px] mt-1" style={{ color: textMuted }}>
                {s.label}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Activity feed */}
      {loading ? (
        <div className="flex flex-col gap-2">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="h-12 rounded-xl animate-pulse"
              style={{ background: `${accent}06`, border: `1px solid ${border}` }}
            />
          ))}
        </div>
      ) : activity.length === 0 ? (
        <div
          className="flex flex-col items-center justify-center py-16 rounded-2xl text-center"
          style={{ border: `1px solid ${border}`, background: `${accent}04` }}
        >
          <div
            className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4"
            style={{ background: `${accent}12`, border: `1px solid ${accent}20` }}
          >
            <i className="ri-history-line text-2xl" style={{ color: accent }} />
          </div>
          <p className="text-base font-bold mb-1" style={{ color: text }}>
            No activity yet
          </p>
          <p className="text-sm" style={{ color: textMuted }}>
            Start handling signals, answering questions, and resolving tickets to build your record.
          </p>
        </div>
      ) : (
        <div>
          <p
            className="text-[10px] font-bold uppercase tracking-widest mb-3"
            style={{ color: textFaint }}
          >
            Activity Log
          </p>
          <div className="flex flex-col gap-1.5">
            {activity.map((entry) => {
              const meta = getActionMeta(entry.action_type);
              return (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
                  style={{ border: `1px solid ${border}`, background: cardBg }}
                >
                  <div
                    className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${meta.color}12` }}
                  >
                    <i className={`${meta.icon} text-xs`} style={{ color: meta.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate" style={{ color: text }}>
                      {meta.label}
                    </p>
                    {entry.notes && (
                      <p className="text-[10px] truncate" style={{ color: textFaint }}>
                        {entry.notes}
                      </p>
                    )}
                  </div>
                  <span className="text-[10px] flex-shrink-0" style={{ color: textFaint }}>
                    {timeAgo(entry.created_at)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
