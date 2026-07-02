import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";

interface HistoryEntry {
  id: string;
  test_case_id: string;
  result: string;
  notes: string | null;
  created_at: string;
  scenario: string | null;
  feature_label: string | null;
  priority: string | null;
}

interface PersonalStats {
  total: number;
  passed: number;
  failed: number;
  firstPasses: number;
}

const RESULT_CFG: Record<string, { label: string; color: string; bg: string; border: string; icon: string }> = {
  passed:      { label: "Passed",      color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)",   border: "color-mix(in srgb, var(--color-success) 25%, transparent)",   icon: "ri-check-double-line" },
  failed:      { label: "Failed",      color: "var(--color-danger)",  bg: "color-mix(in srgb, var(--color-danger) 8%, transparent)",    border: "color-mix(in srgb, var(--color-danger) 25%, transparent)",   icon: "ri-close-circle-line" },
  first_pass:  { label: "First Pass",  color: "var(--color-success)", bg: "color-mix(in srgb, var(--color-success) 8%, transparent)",   border: "color-mix(in srgb, var(--color-success) 25%, transparent)",   icon: "ri-check-line" },
  second_pass: { label: "2nd Pass",    color: "#10b981", bg: "rgba(16,185,129,0.08)",  border: "rgba(16,185,129,0.25)",  icon: "ri-check-double-line" },
};

function timeSince(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString("en-AU", { day: "numeric", month: "short" });
}

export default function MyTestHistory() {
  const { user } = useAuth();
  const palette = usePalette();
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterResult, setFilterResult] = useState<"all" | "passed" | "failed">("all");
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 20;

  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";
  const sidebarBg = "#f2ede6";

  const fetchHistory = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("test_result_history")
      .select("id, test_case_id, result, notes, created_at")
      .eq("tester_id", user.id)
      .order("created_at", { ascending: false });

    if (!data) { setLoading(false); return; }

    // Enrich with test case info
    const caseIds = [...new Set(data.map((h: { test_case_id: string }) => h.test_case_id))];
    const { data: cases } = await supabase
      .from("test_cases")
      .select("id, scenario, feature_label, priority")
      .in("id", caseIds);

    const caseMap = new Map<string, { scenario: string; feature_label: string; priority: string }>();
    (cases ?? []).forEach((c: { id: string; scenario: string; feature_label: string; priority: string }) => {
      caseMap.set(c.id, c);
    });

    const enriched: HistoryEntry[] = (data as { id: string; test_case_id: string; result: string; notes: string | null; created_at: string }[]).map((h) => ({
      ...h,
      scenario: caseMap.get(h.test_case_id)?.scenario ?? null,
      feature_label: caseMap.get(h.test_case_id)?.feature_label ?? null,
      priority: caseMap.get(h.test_case_id)?.priority ?? null,
    }));

    setHistory(enriched);
    setLoading(false);
  }, [user]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const filtered = history.filter((h) => {
    if (filterResult === "all") return true;
    if (filterResult === "passed") return h.result === "passed" || h.result === "first_pass" || h.result === "second_pass";
    if (filterResult === "failed") return h.result === "failed";
    return true;
  });

  const paginated = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);

  const stats: PersonalStats = {
    total: history.length,
    passed: history.filter((h) => h.result === "passed" || h.result === "first_pass" || h.result === "second_pass").length,
    failed: history.filter((h) => h.result === "failed").length,
    firstPasses: history.filter((h) => h.result === "first_pass").length,
  };
  const passRate = stats.total > 0 ? Math.round((stats.passed / stats.total) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>My Test History</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Every test result you&apos;ve submitted — pass, fail, and audit trail
          </p>
        </div>
        <button
          onClick={fetchHistory}
          disabled={loading}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
          style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
        >
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {/* Personal stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Tests Run",    value: stats.total,      color: accent,    icon: "ri-test-tube-line" },
          { label: "Passed",       value: stats.passed,     color: "var(--color-success)", icon: "ri-check-double-line" },
          { label: "Failed",       value: stats.failed,     color: "#ef4444", icon: "ri-close-circle-line" },
          { label: "Pass Rate",    value: `${passRate}%`,   color: passRate >= 70 ? "var(--color-success)" : passRate >= 40 ? "#f97316" : "#ef4444", icon: "ri-percent-line" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-4 flex items-center gap-3" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${s.color}12` }}>
              <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
            </div>
            <div>
              <p className="text-xl font-black leading-none" style={{ color: s.color }}>{s.value}</p>
              <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pass rate bar */}
      {stats.total > 0 && (
        <div className="rounded-xl p-4" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold" style={{ color: textMuted }}>Your Pass Rate</span>
            <span className="text-sm font-black" style={{ color: passRate >= 70 ? "var(--color-success)" : passRate >= 40 ? "#f97316" : "#ef4444" }}>{passRate}%</span>
          </div>
          <div className="w-full h-2 rounded-full overflow-hidden flex" style={{ background: border }}>
            <div className="h-full bg-[var(--color-success)] transition-all duration-700" style={{ width: `${(stats.passed / stats.total) * 100}%` }} />
            <div className="h-full bg-[var(--color-danger)] transition-all duration-700" style={{ width: `${(stats.failed / stats.total) * 100}%` }} />
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        {([
          { id: "all" as const, label: "All Results" },
          { id: "passed" as const, label: "Passed" },
          { id: "failed" as const, label: "Failed" },
        ]).map((f) => (
          <button
            key={f.id}
            onClick={() => { setFilterResult(f.id); setPage(0); }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
            style={filterResult === f.id
              ? { background: `${accent}15`, borderColor: `${accent}30`, color: accent }
              : { background: "transparent", borderColor: border, color: textFaint }
            }
          >
            {f.label}
            {f.id !== "all" && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black" style={{ background: filterResult === f.id ? "color-mix(in srgb, #0000.08)" : "#f2ede6", color: textMuted }}>
                {f.id === "passed" ? stats.passed : stats.failed}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* History list */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-xl" style={{ border: `1px dashed ${border}` }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl mb-3" style={{ background: `${accent}10` }}>
            <i className="ri-history-line text-2xl" style={{ color: textFaint }} />
          </div>
          <p className="text-sm font-semibold" style={{ color: textMuted }}>No test history yet</p>
          <p className="text-xs mt-1" style={{ color: textFaint }}>Your results will appear here once you start completing test cases</p>
        </div>
      ) : (
        <>
          <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
            {/* Table header */}
            <div className="hidden sm:grid grid-cols-[auto_1fr_auto_auto] gap-4 px-4 py-2.5" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
              <span className="text-[10px] font-black uppercase tracking-widest w-20" style={{ color: textFaint }}>Result</span>
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Test Case</span>
              <span className="text-[10px] font-black uppercase tracking-widest w-20 text-right" style={{ color: textFaint }}>Feature</span>
              <span className="text-[10px] font-black uppercase tracking-widest w-20 text-right" style={{ color: textFaint }}>When</span>
            </div>

            <div className="divide-y" style={{ borderColor: border, background: cardBg }}>
              {paginated.map((entry) => {
                const cfg = RESULT_CFG[entry.result] ?? RESULT_CFG.passed;
                return (
                  <div key={entry.id} className="px-4 py-3 flex flex-col sm:grid sm:grid-cols-[auto_1fr_auto_auto] sm:items-center gap-2 sm:gap-4 transition-colors"
                    onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "#f8f6f1"; }}
                    onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
                  >
                    {/* Result badge */}
                    <div className="w-20 flex-shrink-0">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold border whitespace-nowrap"
                        style={{ background: cfg.bg, borderColor: cfg.border, color: cfg.color }}>
                        <i className={`${cfg.icon} text-[9px]`} />
                        {cfg.label}
                      </span>
                    </div>

                    {/* Scenario */}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold leading-snug line-clamp-2" style={{ color: text }}>
                        {entry.scenario ?? `Test case ${entry.test_case_id.slice(0, 8)}…`}
                      </p>
                      {entry.notes && (
                        <p className="text-[10px] mt-0.5 line-clamp-1 italic" style={{ color: textFaint }}>
                          &ldquo;{entry.notes}&rdquo;
                        </p>
                      )}
                    </div>

                    {/* Feature label */}
                    <div className="w-20 text-right">
                      <span className="text-[9px] font-mono px-1.5 py-0.5 rounded whitespace-nowrap" style={{ background: "#f2ede6", color: textFaint }}>
                        {entry.feature_label ? entry.feature_label.slice(0, 12) : "—"}
                      </span>
                    </div>

                    {/* Time */}
                    <div className="w-20 text-right">
                      <span className="text-[10px]" style={{ color: textFaint }}>{timeSince(entry.created_at)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-1">
              <span className="text-xs" style={{ color: textFaint }}>
                Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, filtered.length)} of {filtered.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                  style={{ border: `1px solid ${border}`, color: textMuted }}
                >
                  Previous
                </button>
                <span className="text-xs" style={{ color: textMuted }}>
                  Page {page + 1} / {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page === totalPages - 1}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                  style={{ border: `1px solid ${border}`, color: textMuted }}
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
