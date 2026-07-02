import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import SidebarWidget from "@/components/feature/sidebar-widgets/SidebarWidget";

interface ShippedEntry {
  id: string;
  session_date: string;
  title: string;
  entry_type: string;
}

const TYPE_BADGE: Record<string, { icon: string; color: string }> = {
  build: { icon: "ri-hammer-line", color: "var(--color-build)" },
  fix: { icon: "ri-bug-line", color: "var(--color-danger)" },
  refactor: { icon: "ri-refresh-line", color: "var(--color-info)" },
  content: { icon: "ri-file-text-line", color: "var(--color-success)" },
  decision: { icon: "ri-git-branch-line", color: "var(--color-accent)" },
  schema: { icon: "ri-database-2-line", color: "var(--color-warning)" },
};

function relativeDate(dateStr: string) {
  const diff = Date.now() - new Date(dateStr + "T12:00:00").getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  if (days < 14) return "Last week";
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

export default function RecentlyShippedWidget() {
  const [entries, setEntries] = useState<ShippedEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function fetchRecent() {
      const { data } = await supabase
        .from("decision_log")
        .select("id, session_date, title, entry_type")
        .eq("status", "completed")
        .order("session_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(3);
      if (!cancelled && data) setEntries(data as ShippedEntry[]);
      if (!cancelled) setLoading(false);
    }
    fetchRecent();
    return () => { cancelled = true; };
  }, []);

  return (
    <SidebarWidget title="Recently Shipped" icon="ri-rocket-2-line">
      {loading ? (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-start gap-2.5 animate-pulse">
              <div className="w-5 h-5 rounded-md flex-shrink-0 mt-0.5" style={{ background: "var(--color-surface-muted)" }} />
              <div className="flex-1 space-y-1.5">
                <div className="h-3 rounded w-full" style={{ background: "var(--color-surface-muted)" }} />
                <div className="h-2 rounded w-1/3" style={{ background: "var(--color-surface-muted)" }} />
              </div>
            </div>
          ))}
        </div>
      ) : entries.length === 0 ? (
        <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>No recent updates yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {entries.map((entry) => {
            const badge = TYPE_BADGE[entry.entry_type] || TYPE_BADGE.build;
            return (
              <Link
                key={entry.id}
                to="/changelog"
                className="flex items-start gap-2.5 group cursor-pointer"
              >
                <div
                  className="w-5 h-5 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5"
                  style={{ background: `color-mix(in srgb, ${badge.color} 10%, transparent)` }}
                >
                  <i className={`${badge.icon} text-[10px]`} style={{ color: badge.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p
                    className="text-xs font-semibold leading-snug line-clamp-2 transition-colors group-hover:underline"
                    style={{ color: "var(--color-ink)" }}
                  >
                    {entry.title}
                  </p>
                  <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
                    {relativeDate(entry.session_date)}
                  </p>
                </div>
              </Link>
            );
          })}
          <Link
            to="/changelog"
            className="flex items-center justify-center gap-1 w-full py-2 rounded-xl text-[11px] font-bold cursor-pointer whitespace-nowrap mt-1 transition-colors"
            style={{
              background: "color-mix(in srgb, var(--color-learn) 8%, transparent)",
              color: "var(--color-learn)",
              border: "1px solid color-mix(in srgb, var(--color-learn) 15%, transparent)",
            }}
          >
            <i className="ri-history-line" /> View Full Changelog
          </Link>
        </div>
      )}
    </SidebarWidget>
  );
}