import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

interface AuditEntry {
  id: string;
  actor_user_id: string;
  target_user_id: string | null;
  action_type: string;
  target_id: string | null;
  target_type: string | null;
  note: string | null;
  is_public: boolean;
  created_at: string;
  actor_name?: string;
  target_name?: string;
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
  fact_check_verified: "var(--color-success)",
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
  fact_check_verified: "ri-shield-check-line",
};

const PAGE_SIZE = 50;
const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";
const sidebarBg = "#f2ede6";

function timeAgo(d: string) {
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-AU", {
    day: "numeric", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export default function ModAuditTab() {
  const [allEntries, setAllEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);

  const [filterAction, setFilterAction] = useState("all");
  const [searchActor, setSearchActor] = useState("");
  const [searchTarget, setSearchTarget] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const enrichEntries = async (data: AuditEntry[]): Promise<AuditEntry[]> => {
    const userIds = new Set<string>();
    data.forEach((e) => {
      if (e.actor_user_id) userIds.add(e.actor_user_id);
      if (e.target_user_id) userIds.add(e.target_user_id);
    });

    const nameMap: Record<string, string> = {};
    if (userIds.size > 0) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", Array.from(userIds));
      (profiles ?? []).forEach((p: { id: string; display_name: string | null }) => {
        nameMap[p.id] = p.display_name ?? "Unknown";
      });
    }

    return data.map((e) => ({
      ...e,
      actor_name: nameMap[e.actor_user_id] ?? "Unknown",
      target_name: e.target_user_id ? (nameMap[e.target_user_id] ?? "Unknown") : null,
    }));
  };

  const loadPage = useCallback(async (currentOffset: number, replace: boolean) => {
    if (replace) setLoading(true); else setLoadingMore(true);

    let query = supabase
      .from("community_audit_log")
      .select("*")
      .order("created_at", { ascending: false })
      .range(currentOffset, currentOffset + PAGE_SIZE - 1);

    if (dateFrom) query = query.gte("created_at", new Date(dateFrom).toISOString());
    if (dateTo) {
      const end = new Date(dateTo);
      end.setHours(23, 59, 59, 999);
      query = query.lte("created_at", end.toISOString());
    }

    const { data } = await query;
    const enriched = await enrichEntries((data as AuditEntry[]) ?? []);

    if (replace) setAllEntries(enriched);
    else setAllEntries((prev) => [...prev, ...enriched]);

    setHasMore(enriched.length === PAGE_SIZE);
    setOffset(currentOffset + enriched.length);
    if (replace) setLoading(false); else setLoadingMore(false);
  }, [dateFrom, dateTo]);

  useEffect(() => {
    setOffset(0);
    loadPage(0, true);
  }, [loadPage]);

  const handleLoadMore = () => loadPage(offset, false);
  const handleRefresh = () => { setOffset(0); loadPage(0, true); };

  const actionTypes = ["all", ...Array.from(new Set(allEntries.map((e) => e.action_type))).sort()];

  const filtered = allEntries.filter((e) => {
    if (filterAction !== "all" && e.action_type !== filterAction) return false;
    if (searchActor && !e.actor_name?.toLowerCase().includes(searchActor.toLowerCase())) return false;
    if (searchTarget && !e.target_name?.toLowerCase().includes(searchTarget.toLowerCase())) return false;
    return true;
  });

  const exportCSV = () => {
    const rows = [
      ["Date", "Moderator", "Action", "Target User", "Note", "Public"],
      ...filtered.map((e) => [
        formatDate(e.created_at),
        e.actor_name ?? e.actor_user_id,
        e.action_type.replace(/_/g, " "),
        e.target_name ?? (e.target_id ? e.target_id.slice(0, 8) + "…" : ""),
        (e.note ?? "").replace(/,/g, ";").replace(/"/g, "'"),
        e.is_public ? "yes" : "no",
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Filters row */}
      <div className="flex flex-col sm:flex-row gap-3 flex-wrap">
        <input
          value={searchActor}
          onChange={(e) => setSearchActor(e.target.value)}
          placeholder="Filter by moderator name..."
          className="flex-1 min-w-[160px] rounded-lg px-3 py-2 text-sm focus:outline-none"
          style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
        />
        <input
          value={searchTarget}
          onChange={(e) => setSearchTarget(e.target.value)}
          placeholder="Filter by target user..."
          className="flex-1 min-w-[160px] rounded-lg px-3 py-2 text-sm focus:outline-none"
          style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
        />
        <select
          value={filterAction}
          onChange={(e) => setFilterAction(e.target.value)}
          className="rounded-lg px-3 py-2 text-sm focus:outline-none cursor-pointer"
          style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
        >
          {actionTypes.map((a) => (
            <option key={a} value={a}>
              {a === "all" ? "All actions" : a.replace(/_/g, " ")}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg px-3 py-2 text-xs focus:outline-none cursor-pointer"
            style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
            title="From date"
          />
          <span className="text-xs" style={{ color: textFaint }}>to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg px-3 py-2 text-xs focus:outline-none cursor-pointer"
            style={{ background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
            title="To date"
          />
          {(dateFrom || dateTo) && (
            <button onClick={() => { setDateFrom(""); setDateTo(""); }} className="text-[10px] cursor-pointer whitespace-nowrap transition-colors" style={{ color: textFaint }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}>
              Clear
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <button onClick={handleRefresh} className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs cursor-pointer whitespace-nowrap transition-colors" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textMuted; }}>
            <i className="ri-refresh-line text-xs" />Refresh
          </button>
          <button
            onClick={exportCSV}
            disabled={filtered.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs cursor-pointer whitespace-nowrap transition-colors disabled:opacity-40"
            style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)", color: "#16a34a" }}
          >
            <i className="ri-download-line text-xs" />Export CSV
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 flex-wrap">
        <p className="text-[11px]" style={{ color: textFaint }}>{filtered.length} entries shown{hasMore ? " (more available)" : ""}</p>
        {(dateFrom || dateTo) && (
          <span className="text-[10px] px-2 py-0.5 rounded-full" style={{ background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.2)", color: "#d97706" }}>
            Date filtered
          </span>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: border, borderTopColor: textFaint }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-xl" style={{ border: `1px solid ${border}` }}>
          <p className="text-sm" style={{ color: textMuted }}>No audit entries found</p>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {filtered.map((entry) => {
              const color = ACTION_COLORS[entry.action_type] ?? textFaint;
              const icon = ACTION_ICONS[entry.action_type] ?? "ri-shield-line";
              return (
                <div key={entry.id} className="flex items-start gap-3 p-3 rounded-xl transition-colors" style={{ background: sidebarBg, border: `1px solid ${border}` }} onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "#ede8e1"; }} onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = sidebarBg; }}>
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ backgroundColor: `${color}15`, border: `1px solid ${color}25` }}>
                    <i className={`${icon} text-xs`} style={{ color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="text-xs font-semibold" style={{ color: text }}>{entry.actor_name}</span>
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border whitespace-nowrap" style={{ color, borderColor: `${color}30`, backgroundColor: `${color}10` }}>
                        {entry.action_type.replace(/_/g, " ")}
                      </span>
                      {entry.target_name && (
                        <span className="text-[10px]" style={{ color: textMuted }}>→ {entry.target_name}</span>
                      )}
                      {entry.is_public && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)", color: "#16a34a" }}>public</span>
                      )}
                      <span className="text-[9px] ml-auto whitespace-nowrap" style={{ color: textFaint }} title={formatDate(entry.created_at)}>{timeAgo(entry.created_at)}</span>
                    </div>
                    {entry.note && <p className="text-[11px] leading-relaxed" style={{ color: textMuted }}>{entry.note}</p>}
                  </div>
                </div>
              );
            })}
          </div>

          {hasMore && (
            <button
              onClick={handleLoadMore}
              disabled={loadingMore}
              className="flex items-center justify-center gap-2 py-3 rounded-xl text-sm transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textMuted; }}
            >
              {loadingMore ? (
                <><div className="w-4 h-4 border-2 rounded-full animate-spin" style={{ borderColor: border, borderTopColor: textFaint }} />Loading more...</>
              ) : (
                <><i className="ri-arrow-down-line text-sm" />Load more entries</>
              )}
            </button>
          )}
        </>
      )}
    </div>
  );
}
