import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface AuditEntry {
  id: string;
  action_type: string;
  note: string | null;
  created_at: string;
}

const ACTION_COLORS: Record<string, string> = {
  question_approved: "var(--color-success)",
  question_rejected: "var(--color-danger)",
  content_removed: "var(--color-danger)",
  flag_dismissed: "#6b7c6e",
  warning_issued: "var(--color-warning)",
  user_suspended: "var(--color-danger)",
  user_unsuspended: "var(--color-success)",
  mod_message_sent: "#0284c7",
  fact_check_corrected: "var(--color-success)",
  fact_check_dismissed: "#6b7c6e",
  fact_check_investigating: "#0284c7",
};

const ACTION_ICONS: Record<string, string> = {
  question_approved: "ri-checkbox-circle-line",
  question_rejected: "ri-close-circle-line",
  content_removed: "ri-delete-bin-line",
  flag_dismissed: "ri-flag-line",
  warning_issued: "ri-alert-line",
  user_suspended: "ri-forbid-line",
  user_unsuspended: "ri-user-follow-line",
  mod_message_sent: "ri-mail-send-line",
  fact_check_corrected: "ri-shield-check-line",
  fact_check_dismissed: "ri-shield-line",
  fact_check_investigating: "ri-search-line",
};

function timeAgo(d: string) {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const sidebarBg = "#f2ede6";

interface ModMyActionsProps {
  filterActions?: string[];
}

export default function ModMyActions({ filterActions }: ModMyActionsProps = {}) {
  const { user } = useAuth();
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!user) return;
    let query = supabase
      .from("community_audit_log")
      .select("id, action_type, note, created_at")
      .eq("actor_user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (filterActions && filterActions.length > 0) {
      query = query.in("action_type", filterActions);
    }

    query.then(({ data }) => {
      setEntries((data as AuditEntry[]) ?? []);
      setLoading(false);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, (filterActions ?? []).join(",")]);

  if (loading || entries.length === 0) return null;

  const visible = expanded ? entries : entries.slice(0, 5);

  return (
    <div className="mt-6 pt-5" style={{ borderTop: `1px solid ${border}` }}>
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex items-center gap-2 mb-3 cursor-pointer group w-full"
      >
        <p className="text-[10px] font-black uppercase tracking-widest transition-colors" style={{ color: textFaint }}>
          My Recent Actions
        </p>
        <span className="text-[9px] transition-colors" style={{ color: textFaint }}>({entries.length})</span>
        <i className={`${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"} text-xs ml-auto`} style={{ color: textFaint }} />
      </button>
      <div className="flex flex-col gap-1.5">
        {visible.map((entry) => {
          const color = ACTION_COLORS[entry.action_type] ?? textFaint;
          const icon = ACTION_ICONS[entry.action_type] ?? "ri-shield-line";
          return (
            <div key={entry.id} className="flex items-start gap-2.5 px-3 py-2 rounded-lg" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
              <div className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ backgroundColor: `${color}12`, border: `1px solid ${color}20` }}>
                <i className={`${icon} text-[10px]`} style={{ color }} />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-semibold" style={{ color }}>
                  {entry.action_type.replace(/_/g, " ")}
                </span>
                {entry.note && (
                  <p className="text-[10px] truncate" style={{ color: textMuted }}>{entry.note}</p>
                )}
              </div>
              <span className="text-[9px] flex-shrink-0 whitespace-nowrap" style={{ color: textFaint }}>{timeAgo(entry.created_at)}</span>
            </div>
          );
        })}
      </div>
      {entries.length > 5 && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-2 text-[10px] cursor-pointer transition-colors"
          style={{ color: textFaint }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
        >
          {expanded ? "Show less" : `Show all ${entries.length} actions`}
        </button>
      )}
    </div>
  );
}
