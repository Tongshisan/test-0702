import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { usePalette } from "@/hooks/usePalette";

interface CrashReport {
  id: string;
  title: string;
  message: string;
  page: string | null;
  created_at: string;
  status: string | null;
  user_id: string | null;
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function extractHookFromMessage(message: string): string | null {
  const match = message.match(/\[Hook: ([^\]]+)\]/);
  if (match) return match[1];
  const KNOWN_HOOKS = [
    "useRigBriefing", "useActiveRig", "useUnifiedPowerModel", "useRigSolarForecast",
    "useLiveMonitoring", "useSocHistory", "useMonitoringAnomalies", "useRigHealthScore",
    "useMaintenanceReminders", "useAuth", "useDynamicDecisions", "useWattDailyBriefing",
  ];
  for (const h of KNOWN_HOOKS) {
    if (message.includes(h)) return h;
  }
  return null;
}

function extractErrorMessage(message: string): string {
  const errLineMatch = message.match(/Error: (.+?)(?:\n|$)/);
  if (errLineMatch) return errLineMatch[1].trim();
  return message.split("\n")[1]?.trim() ?? message.split("\n")[0] ?? "Unknown error";
}

function extractComponent(title: string): string {
  // "[AUTO CRASH] ComponentName [Hook: hookName]" => "ComponentName"
  const match = title.match(/\[AUTO CRASH\]\s+([^\[]+?)(?:\s+\[|$)/);
  return match ? match[1].trim() : title.replace("[AUTO CRASH]", "").trim();
}

export default function CrashLogTab() {
  const palette = usePalette();
  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const [reports, setReports] = useState<CrashReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<CrashReport | null>(null);
  const [filter, setFilter] = useState<"all" | "unread" | "resolved">("unread");
  const [resolving, setResolving] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(0);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("feedback")
        .select("id, title, message, page, created_at, status, user_id", { count: "exact" })
        .eq("type", "bug")
        .ilike("title", "[AUTO CRASH]%")
        .order("created_at", { ascending: false })
        .limit(100);

      if (filter === "unread") query = query.not("status", "eq", "resolved");
      if (filter === "resolved") query = query.eq("status", "resolved");

      const { data, error, count } = await query;
      if (!error && data) {
        setReports(data as CrashReport[]);
        setTotalCount(count ?? data.length);
      }
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { fetchReports(); }, [fetchReports]);

  const handleResolve = async (reportId: string) => {
    setResolving(reportId);
    await supabase
      .from("feedback")
      .update({ status: "resolved" })
      .eq("id", reportId);
    setReports((prev) => prev.map((r) => r.id === reportId ? { ...r, status: "resolved" } : r));
    if (selectedReport?.id === reportId) {
      setSelectedReport((prev) => prev ? { ...prev, status: "resolved" } : null);
    }
    setResolving(null);
  };

  const handleDelete = async (reportId: string) => {
    if (!confirm("Delete this crash report permanently?")) return;
    await supabase.from("feedback").delete().eq("id", reportId);
    setReports((prev) => prev.filter((r) => r.id !== reportId));
    if (selectedReport?.id === reportId) setSelectedReport(null);
  };

  // Grouped by component name
  const groupedByComponent = reports.reduce<Record<string, CrashReport[]>>((acc, r) => {
    const comp = extractComponent(r.title);
    if (!acc[comp]) acc[comp] = [];
    acc[comp].push(r);
    return acc;
  }, {});

  const sortedComponents = Object.entries(groupedByComponent)
    .sort(([, a], [, b]) => b.length - a.length);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Crash Log Dashboard</h2>
          <p className="text-xs mt-0.5" style={{ color: textFaint }}>
            Auto-captured from SafeRender boundaries · {totalCount} total reports
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Filter tabs */}
          <div className="flex items-center rounded-lg overflow-hidden" style={{ border: `1px solid ${border}` }}>
            {(["all", "unread", "resolved"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className="px-3 py-1.5 text-xs font-semibold cursor-pointer capitalize transition-all whitespace-nowrap"
                style={{
                  background: filter === f ? accent : sidebarBg,
                  color: filter === f ? "white" : textMuted,
                }}
              >
                {f}
              </button>
            ))}
          </div>
          <button
            onClick={fetchReports}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50"
            style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Top crashers summary */}
      {sortedComponents.length > 0 && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>
            Top Crash Sources
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {sortedComponents.slice(0, 8).map(([comp, crashes]) => {
              const unresolved = crashes.filter((c) => c.status !== "resolved").length;
              const hookName = extractHookFromMessage(crashes[0]?.title ?? "");
              return (
                <button
                  key={comp}
                  onClick={() => setSelectedReport(crashes[0])}
                  className="rounded-xl p-4 text-left cursor-pointer transition-all"
                  style={{
                    background: cardBg,
                    border: `1px solid ${unresolved > 0 ? "color-mix(in srgb, var(--color-danger) 30%, transparent)" : border}`,
                  }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.borderColor = "var(--color-danger)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.borderColor = unresolved > 0 ? "color-mix(in srgb, var(--color-danger) 30%, transparent)" : border; }}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
                      style={{ background: "color-mix(in srgb, var(--color-danger) 10%, transparent)" }}>
                      <i className="ri-bug-line text-xs" style={{ color: "var(--color-danger)" }} />
                    </div>
                    {unresolved > 0 && (
                      <span className="text-[9px] font-black px-1.5 py-0.5 rounded-full"
                        style={{ background: "color-mix(in srgb, var(--color-danger) 12%, transparent)", color: "var(--color-danger)" }}>
                        {unresolved} open
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold truncate" style={{ color: text }}>{comp}</p>
                  {hookName && (
                    <p className="text-[9px] mt-0.5 truncate font-mono" style={{ color: "var(--color-danger)" }}>{hookName}</p>
                  )}
                  <p className="text-[9px] mt-1" style={{ color: textFaint }}>{crashes.length} crash{crashes.length !== 1 ? "es" : ""}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {loading && reports.length === 0 ? (
        <div className="flex items-center justify-center py-16">
          <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: textFaint }} />
        </div>
      ) : reports.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4"
            style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)" }}>
            <i className="ri-checkbox-circle-line text-2xl" style={{ color: "var(--color-success)" }} />
          </div>
          <p className="text-sm font-bold" style={{ color: text }}>
            {filter === "unread" ? "No open crash reports!" : "No crash reports found"}
          </p>
          <p className="text-xs mt-1" style={{ color: textFaint }}>
            Auto-captured crash logs appear here when SafeRender boundaries catch errors.
          </p>
        </div>
      ) : (
        <div className="flex gap-5" style={{ minHeight: 400 }}>
          {/* Report list */}
          <div className="flex flex-col gap-2 overflow-y-auto" style={{ width: 380, maxHeight: 700, flexShrink: 0 }}>
            {reports.map((r) => {
              const comp = extractComponent(r.title);
              const hookName = extractHookFromMessage(r.message);
              const errMsg = extractErrorMessage(r.message);
              const isResolved = r.status === "resolved";
              const isSelected = selectedReport?.id === r.id;

              return (
                <button
                  key={r.id}
                  onClick={() => setSelectedReport(r)}
                  className="w-full rounded-xl p-3 text-left cursor-pointer transition-all"
                  style={{
                    background: isSelected ? `${accent}10` : cardBg,
                    border: `1px solid ${isSelected ? `${accent}40` : isResolved ? border : "color-mix(in srgb, var(--color-danger) 20%, transparent)"}`,
                    opacity: isResolved ? 0.6 : 1,
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                      style={{ background: isResolved ? sidebarBg : "color-mix(in srgb, var(--color-danger) 10%, transparent)" }}>
                      <i className={`${isResolved ? "ri-checkbox-circle-line" : "ri-bug-line"} text-xs`}
                        style={{ color: isResolved ? "var(--color-success)" : "var(--color-danger)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                        <span className="text-xs font-bold truncate" style={{ color: text }}>{comp}</span>
                        {hookName && (
                          <span className="text-[8px] font-mono px-1.5 py-0.5 rounded flex-shrink-0"
                            style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)" }}>
                            {hookName}
                          </span>
                        )}
                        {isResolved && (
                          <span className="text-[8px] font-bold px-1.5 py-0.5 rounded flex-shrink-0"
                            style={{ background: "color-mix(in srgb, var(--color-success) 8%, transparent)", color: "var(--color-success)" }}>
                            resolved
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] truncate" style={{ color: textMuted }}>{errMsg}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[9px]" style={{ color: textFaint }}>{timeAgo(r.created_at)}</span>
                        {r.page && <span className="text-[9px] font-mono" style={{ color: textFaint }}>{r.page}</span>}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Detail panel */}
          {selectedReport ? (
            <div className="flex-1 rounded-2xl overflow-hidden flex flex-col"
              style={{ border: `1px solid ${border}`, background: cardBg, minWidth: 0 }}>
              {/* Header */}
              <div className="flex items-start justify-between gap-3 p-5 border-b" style={{ borderColor: border }}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-sm font-black truncate" style={{ color: text }}>
                      {extractComponent(selectedReport.title)}
                    </span>
                    {extractHookFromMessage(selectedReport.message) && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded"
                        style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)" }}>
                        {extractHookFromMessage(selectedReport.message)}
                      </span>
                    )}
                    {selectedReport.status === "resolved" && (
                      <span className="text-[9px] font-bold px-2 py-0.5 rounded"
                        style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                        resolved
                      </span>
                    )}
                  </div>
                  <p className="text-xs" style={{ color: textFaint }}>
                    {new Date(selectedReport.created_at).toLocaleString("en-AU")} · {selectedReport.page ?? "unknown page"}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {selectedReport.status !== "resolved" && (
                    <button
                      onClick={() => handleResolve(selectedReport.id)}
                      disabled={resolving === selectedReport.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap disabled:opacity-50"
                      style={{
                        background: "color-mix(in srgb, var(--color-success) 10%, transparent)",
                        color: "var(--color-success)",
                        border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)",
                      }}
                    >
                      <i className={`${resolving === selectedReport.id ? "ri-loader-4-line animate-spin" : "ri-checkbox-circle-line"} text-xs`} />
                      {resolving === selectedReport.id ? "Resolving..." : "Mark resolved"}
                    </button>
                  )}
                  <button
                    onClick={() => handleDelete(selectedReport.id)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
                    style={{
                      background: "color-mix(in srgb, var(--color-danger) 8%, transparent)",
                      color: "var(--color-danger)",
                      border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)",
                    }}
                  >
                    <i className="ri-delete-bin-line text-xs" />
                    Delete
                  </button>
                </div>
              </div>

              {/* Error message */}
              <div className="p-5 flex-1 overflow-auto">
                <div className="flex flex-col gap-5">
                  {/* Error summary */}
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Error Message</p>
                    <pre className="text-xs whitespace-pre-wrap break-all p-3 rounded-xl leading-relaxed"
                      style={{ background: "color-mix(in srgb, var(--color-danger) 6%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 15%, transparent)" }}>
                      {extractErrorMessage(selectedReport.message)}
                    </pre>
                  </div>

                  {/* Full diagnostic message */}
                  <div>
                    <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Full Report</p>
                    <pre className="text-[10px] whitespace-pre-wrap break-all p-3 rounded-xl leading-relaxed max-h-80 overflow-auto"
                      style={{ background: sidebarBg, color: textMuted, border: `1px solid ${border}` }}>
                      {selectedReport.message}
                    </pre>
                  </div>

                  {/* Metadata */}
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: "Page", value: selectedReport.page ?? "—" },
                      { label: "Report ID", value: selectedReport.id.slice(0, 8) + "..." },
                      { label: "Status", value: selectedReport.status ?? "pending" },
                      { label: "Time", value: new Date(selectedReport.created_at).toLocaleString("en-AU") },
                    ].map((m) => (
                      <div key={m.label} className="rounded-lg p-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                        <p className="text-[9px] font-bold uppercase tracking-wider mb-0.5" style={{ color: textFaint }}>{m.label}</p>
                        <p className="text-xs font-mono truncate" style={{ color: text }}>{m.value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center rounded-2xl" style={{ border: `1px dashed ${border}` }}>
              <p className="text-sm" style={{ color: textFaint }}>Select a report to view details</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}