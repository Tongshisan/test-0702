import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { PaletteProps, formatRelative } from "./types";

interface ActivityEvent {
  id: string;
  label: string;
  detail: string | null;
  created_at: string;
  icon: string;
  color: string;
}

interface Props extends PaletteProps {
  userId: string;
}

export default function ActivityTab({ userId, accent, border, text, textMuted, textFaint }: Props) {
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [auditRes, usageRes, questionsRes, answersRes] = await Promise.all([
        supabase.from("community_audit_log")
          .select("id, action_type, note, created_at")
          .or(`actor_user_id.eq.${userId},target_user_id.eq.${userId}`)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase.from("usage_events")
          .select("id, event_type, properties, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(20),
        supabase.from("community_questions")
          .select("id, title, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(10),
        supabase.from("community_answers")
          .select("id, created_at")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .limit(10),
      ]);

      const combined: ActivityEvent[] = [];

      (auditRes.data ?? []).forEach((e) => {
        combined.push({
          id: `audit-${e.id}`,
          label: (e.action_type as string).replace(/_/g, " "),
          detail: e.note as string | null,
          created_at: e.created_at as string,
          icon: "ri-shield-check-line",
          color: "#dc2626",
        });
      });

      const iconMap: Record<string, { icon: string; color: string }> = {
        page_view:       { icon: "ri-eye-line",          color: "var(--color-ink-muted)" },
        tool_used:       { icon: "ri-tools-line",        color: "#0ea5e9" },
        system_created:  { icon: "ri-add-circle-line",   color: "#16a34a" },
        watt_question:   { icon: "ri-robot-line",        color: "#f59e0b" },
        monitoring_sync: { icon: "ri-wifi-line",         color: "#16a34a" },
        trip_created:    { icon: "ri-map-2-line",        color: "#f59e0b" },
        journal_entry:   { icon: "ri-book-2-line",       color: "#16a34a" },
        photo_uploaded:  { icon: "ri-image-line",        color: "#0ea5e9" },
      };

      (usageRes.data ?? []).forEach((e) => {
        const eventType = e.event_type as string;
        const meta = iconMap[eventType] ?? { icon: "ri-flashlight-line", color: "var(--color-ink-muted)" };
        const props = (e.properties ?? {}) as Record<string, unknown>;
        combined.push({
          id: `usage-${e.id}`,
          label: eventType.replace(/_/g, " "),
          detail: typeof props.page === "string" ? props.page : typeof props.tool === "string" ? props.tool : null,
          created_at: e.created_at as string,
          icon: meta.icon,
          color: meta.color,
        });
      });

      (questionsRes.data ?? []).forEach((q) => {
        combined.push({
          id: `q-${q.id}`,
          label: "asked a question",
          detail: q.title as string,
          created_at: q.created_at as string,
          icon: "ri-question-line",
          color: "#0ea5e9",
        });
      });

      (answersRes.data ?? []).forEach((a) => {
        combined.push({
          id: `a-${a.id}`,
          label: "posted an answer",
          detail: null,
          created_at: a.created_at as string,
          icon: "ri-chat-check-line",
          color: "#16a34a",
        });
      });

      combined.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
      setEvents(combined.slice(0, 40));
      setLoading(false);
    };
    load();
  }, [userId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
      </div>
    );
  }

  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: `${accent}10` }}>
          <i className="ri-history-line text-xl" style={{ color: accent }} />
        </div>
        <p className="text-sm font-semibold" style={{ color: textMuted }}>No activity yet</p>
        <p className="text-xs text-center" style={{ color: textFaint }}>Events will appear here as the user interacts with the platform</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      <p className="text-[10px] font-black uppercase tracking-widest mb-2" style={{ color: textFaint }}>
        Recent Activity ({events.length} events)
      </p>
      <div className="relative">
        <div className="absolute left-[18px] top-0 bottom-0 w-px" style={{ background: border }} />
        <div className="flex flex-col">
          {events.map((e) => (
            <div key={e.id} className="flex items-start gap-3 py-2 pl-1">
              <div className="w-9 h-9 flex items-center justify-center rounded-full flex-shrink-0 z-10" style={{ background: `${e.color}12`, border: `1.5px solid ${e.color}25` }}>
                <i className={`${e.icon} text-[11px]`} style={{ color: e.color }} />
              </div>
              <div className="flex-1 min-w-0 pt-1.5">
                <p className="text-xs font-semibold capitalize" style={{ color: text }}>{e.label}</p>
                {e.detail && (
                  <p className="text-[10px] truncate mt-0.5" style={{ color: textMuted }}>{e.detail}</p>
                )}
                <p className="text-[9px] mt-0.5" style={{ color: textFaint }}>{formatRelative(e.created_at)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
