import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { usePalette } from "@/hooks/usePalette";
import {
  type BugPriority,
  type BugStatus,
  type BugReport,
  PRIORITY_CONFIG,
  STATUS_CONFIG,
  timeSince,
} from "./bugReportConstants";
import { FileBugModal } from "./FileBugModal";

// Re-export so existing imports from this file still work
export { FileBugModal } from "./FileBugModal";

interface BugCardProps {
  bug: BugReport;
  isAdmin: boolean;
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  onStatusChange: (id: string, status: BugStatus, adminNotes?: string) => Promise<void>;
}

function BugCard({ bug, isAdmin, accent, border, text, textMuted, textFaint, onStatusChange }: BugCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [adminNotes, setAdminNotes] = useState(bug.admin_notes ?? "");

  const priCfg = PRIORITY_CONFIG[bug.priority];
  const stsCfg = STATUS_CONFIG[bug.status];

  const handleStatusChange = async (newStatus: BugStatus) => {
    setUpdatingStatus(true);
    await onStatusChange(bug.id, newStatus, adminNotes || undefined);
    setUpdatingStatus(false);
  };

  return (
    <div
      className="rounded-xl overflow-hidden transition-all"
      style={{ border: `1px solid ${bug.status === "open" ? priCfg.border : border}`, background: "#fff" }}
    >
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-start gap-3 p-4 text-left cursor-pointer transition-colors"
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "#f8f6f1"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.backgroundColor = "transparent"; }}
      >
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
          <i className={`${priCfg.icon} text-sm`} style={{ color: priCfg.color }} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-[9px] font-black px-2 py-0.5 rounded-full border whitespace-nowrap"
              style={{ background: priCfg.bg, borderColor: priCfg.border, color: priCfg.color }}>
              {priCfg.label}
            </span>
            <span className="text-[9px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap"
              style={{ background: stsCfg.bg, borderColor: stsCfg.border, color: stsCfg.color }}>
              <i className={`${stsCfg.icon} text-[9px] mr-0.5`} />{stsCfg.label}
            </span>
            <span className="text-[9px] font-mono px-1.5 py-0.5 rounded-md whitespace-nowrap" style={{ background: "#f2ede6", color: textFaint }}>
              {bug.page_path}
            </span>
          </div>
          <p className="text-sm font-semibold leading-snug" style={{ color: text }}>{bug.title}</p>
          <div className="flex items-center gap-3 mt-1 flex-wrap">
            <span className="text-[10px]" style={{ color: textFaint }}>{bug.filed_by_name ?? bug.filed_by_email ?? "Unknown"}</span>
            <span className="text-[10px]" style={{ color: textFaint }}>{timeSince(bug.created_at)}</span>
            {bug.tester_simulated_role && (
              <span className="text-[9px] px-1.5 py-0.5 rounded-md" style={{ background: `${accent}10`, color: accent }}>
                simulated: {bug.tester_simulated_role}
              </span>
            )}
          </div>
        </div>

        <i className={`ri-arrow-down-s-line text-sm flex-shrink-0 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} style={{ color: textFaint }} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 flex flex-col gap-4" style={{ borderTop: `1px solid ${border}` }}>
          <div className="pt-4">
            <p className="text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Description</p>
            <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: textMuted }}>{bug.description}</p>
          </div>

          {bug.steps_to_reproduce && (
            <div>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Steps to Reproduce</p>
              <p className="text-xs leading-relaxed whitespace-pre-wrap" style={{ color: textMuted }}>{bug.steps_to_reproduce}</p>
            </div>
          )}

          {(bug.browser_info || bug.screen_size) && (
            <div className="rounded-xl p-3" style={{ background: "#f8f6f1", border: `1px solid ${border}` }}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1.5" style={{ color: textFaint }}>Environment</p>
              {bug.screen_size && <p className="text-[10px]" style={{ color: textFaint }}>Screen: {bug.screen_size}</p>}
              {bug.browser_info && <p className="text-[10px] mt-0.5 truncate" style={{ color: textFaint }}>{bug.browser_info}</p>}
            </div>
          )}

          {bug.admin_notes && !isAdmin && (
            <div className="rounded-xl p-3" style={{ background: "rgba(34,197,94,0.06)", border: "1px solid rgba(34,197,94,0.2)" }}>
              <p className="text-[10px] font-black uppercase tracking-widest mb-1" style={{ color: "#22c55e" }}>Admin Notes</p>
              <p className="text-xs" style={{ color: textMuted }}>{bug.admin_notes}</p>
            </div>
          )}

          {isAdmin && (
            <div className="rounded-xl p-4 flex flex-col gap-3" style={{ background: "#f8f6f1", border: `1px solid ${border}` }}>
              <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: textFaint }}>Admin Controls</p>
              <div>
                <p className="text-[10px] font-semibold mb-1.5" style={{ color: textMuted }}>Change Status</p>
                <div className="flex flex-wrap gap-2">
                  {(["open", "investigating", "fixed", "wont_fix", "duplicate"] as BugStatus[]).map((s) => {
                    const cfg = STATUS_CONFIG[s];
                    const isActive = bug.status === s;
                    return (
                      <button
                        key={s}
                        onClick={() => handleStatusChange(s)}
                        disabled={updatingStatus}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap disabled:opacity-50"
                        style={isActive
                          ? { background: cfg.bg, borderColor: cfg.border, color: cfg.color }
                          : { background: "transparent", borderColor: border, color: textMuted }
                        }
                      >
                        <i className={`${cfg.icon} text-[10px]`} />{cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="text-[10px] font-semibold mb-1.5" style={{ color: textMuted }}>Admin Notes (visible to tester)</p>
                <textarea
                  value={adminNotes}
                  onChange={(e) => { if (e.target.value.length <= 500) setAdminNotes(e.target.value); }}
                  placeholder="Add context for the tester — e.g. 'Fixed in v1.2.3' or 'Known issue, duplicate of #123'"
                  rows={2}
                  maxLength={500}
                  className="w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none"
                  style={{ background: "#fff", border: `1px solid ${border}`, color: text }}
                />
                <button
                  onClick={() => handleStatusChange(bug.status)}
                  disabled={updatingStatus}
                  className="mt-1.5 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  style={{ background: `${accent}12`, color: accent, border: `1px solid ${accent}25` }}
                >
                  <i className="ri-save-line text-xs" />Save Notes
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function BugReportsTab({ openFileBug = false, onFileBugClear }: { openFileBug?: boolean; onFileBugClear?: () => void }) {
  const { user, profile } = useAuth();
  const palette = usePalette();
  const [bugs, setBugs] = useState<BugReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<BugStatus | "all">("all");
  const [filterPriority, setFilterPriority] = useState<BugPriority | "all">("all");
  const [filterMine, setFilterMine] = useState(false);
  const [showFileBug, setShowFileBug] = useState(openFileBug);
  const [toast, setToast] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const isAdmin = profile?.role === "admin";
  const accent = palette.learn;
  const border = "#e0dbd0";
  const text = "#1c2b1e";
  const textMuted = "#6b7c6e";
  const textFaint = "#a0b0a4";
  const cardBg = "#ffffff";

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const fetchBugs = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("bug_reports")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setBugs(data as BugReport[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchBugs(); }, [fetchBugs]);

  useEffect(() => {
    if (openFileBug) setShowFileBug(true);
  }, [openFileBug]);

  const handleStatusChange = async (id: string, status: BugStatus, adminNotes?: string) => {
    const update: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
    };
    if (adminNotes !== undefined) update.admin_notes = adminNotes;
    if (status === "fixed" || status === "wont_fix") {
      update.resolved_at = new Date().toISOString();
      update.resolved_by = user?.id ?? null;
    }
    const { error } = await supabase.from("bug_reports").update(update).eq("id", id);
    if (error) { showToast("Failed to update status"); return; }
    setBugs((prev) => prev.map((b) => b.id === id ? { ...b, ...update, status } : b));
    showToast(`Marked as ${STATUS_CONFIG[status].label}`);
  };

  const filtered = bugs.filter((b) => {
    if (filterStatus !== "all" && b.status !== filterStatus) return false;
    if (filterPriority !== "all" && b.priority !== filterPriority) return false;
    if (filterMine && b.filed_by !== user?.id) return false;
    if (search.trim()) {
      const s = search.toLowerCase();
      if (
        !b.title.toLowerCase().includes(s) &&
        !b.page_path.toLowerCase().includes(s) &&
        !(b.description ?? "").toLowerCase().includes(s)
      ) return false;
    }
    return true;
  });

  const openCount = bugs.filter((b) => b.status === "open").length;
  const criticalCount = bugs.filter((b) => b.priority === "critical" && b.status === "open").length;

  const statusCounts = {
    all: bugs.length,
    open: bugs.filter((b) => b.status === "open").length,
    investigating: bugs.filter((b) => b.status === "investigating").length,
    fixed: bugs.filter((b) => b.status === "fixed").length,
    wont_fix: bugs.filter((b) => b.status === "wont_fix").length,
    duplicate: bugs.filter((b) => b.status === "duplicate").length,
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Bug Reports</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            Free-form bugs found while testing — outside of scripted test cases
          </p>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
          {criticalCount > 0 && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
              <i className="ri-alarm-warning-line text-[var(--color-danger)] text-xs" />
              <span className="text-xs font-bold text-[var(--color-danger)]">{criticalCount} critical open</span>
            </div>
          )}
          <button onClick={fetchBugs} disabled={loading} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap disabled:opacity-50" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
          </button>
          <button onClick={() => setShowFileBug(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
            <i className="ri-bug-line text-xs" />Report a Bug
          </button>
        </div>
      </div>

      <div className="relative">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by title, page path, or description..."
          className="w-full pl-8 pr-8 py-2 rounded-xl text-sm focus:outline-none"
          style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
        />
        {search && (
          <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" style={{ color: textFaint }}>
            <i className="ri-close-line text-xs" />
          </button>
        )}
      </div>

      {!loading && criticalCount > 0 && (
        <div className="rounded-2xl border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] p-4 flex items-start gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] flex-shrink-0">
            <i className="ri-alarm-warning-line text-[var(--color-danger)] text-sm" />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: text }}>Critical bugs open</p>
            <p className="text-xs mt-0.5" style={{ color: textMuted }}>
              {criticalCount} critical bug{criticalCount > 1 ? "s are" : " is"} open — these need immediate attention.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Filed",   value: bugs.length,             color: accent },
          { label: "Open",          value: openCount,               color: "var(--color-danger)" },
          { label: "Investigating", value: statusCounts.investigating, color: "#f97316" },
          { label: "Fixed",         value: statusCounts.fixed,      color: "#22c55e" },
        ].map((s) => (
          <div key={s.label} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <p className="text-2xl font-black" style={{ color: s.color }}>{s.value}</p>
            <p className="text-[11px] mt-0.5" style={{ color: textMuted }}>{s.label}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "open", "investigating", "fixed", "wont_fix", "duplicate"] as (BugStatus | "all")[]).map((s) => {
            const isActive = filterStatus === s;
            const cfg = s !== "all" ? STATUS_CONFIG[s] : null;
            const count = statusCounts[s as keyof typeof statusCounts];
            return (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
                style={isActive
                  ? { background: cfg ? cfg.bg : `${accent}12`, borderColor: cfg ? cfg.border : `${accent}30`, color: cfg ? cfg.color : accent }
                  : { background: "transparent", borderColor: border, color: textFaint }
                }
              >
                {cfg && <i className={`${cfg.icon} text-[10px]`} />}
                {s === "all" ? "All" : s === "wont_fix" ? "Won't Fix" : STATUS_CONFIG[s as BugStatus].label}
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-black" style={{ background: "color-mix(in srgb, #0000.06)", color: textMuted }}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <button
          onClick={() => setFilterMine((v) => !v)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap ml-auto"
          style={filterMine
            ? { background: `${accent}12`, borderColor: `${accent}30`, color: accent }
            : { background: "transparent", borderColor: border, color: textFaint }
          }
        >
          <i className="ri-user-line text-[10px]" />My Reports
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5 -mt-3">
        {(["all", "critical", "high", "medium", "low"] as (BugPriority | "all")[]).map((p) => {
          const isActive = filterPriority === p;
          const cfg = p !== "all" ? PRIORITY_CONFIG[p] : null;
          return (
            <button
              key={p}
              onClick={() => setFilterPriority(p)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer whitespace-nowrap"
              style={isActive
                ? { background: cfg ? cfg.bg : `${accent}12`, borderColor: cfg ? cfg.border : `${accent}30`, color: cfg ? cfg.color : accent }
                : { background: "transparent", borderColor: border, color: textFaint }
              }
            >
              {cfg && <i className={`${cfg.icon} text-[10px]`} />}
              {p === "all" ? "All priorities" : PRIORITY_CONFIG[p as BugPriority].label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-3">
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: "#f2ede6" }}>
            <i className="ri-bug-line text-2xl" style={{ color: textFaint }} />
          </div>
          <p className="text-sm font-medium" style={{ color: textMuted }}>
            {search ? `No bugs match "${search}"` : filterMine ? "You haven't filed any bug reports yet" : "No bugs match your filters"}
          </p>
          {search ? (
            <button onClick={() => setSearch("")} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap" style={{ background: `${accent}12`, color: accent, border: `1px solid ${accent}25` }}>
              Clear search
            </button>
          ) : (
            <button onClick={() => setShowFileBug(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
              <i className="ri-bug-line text-xs" />Report the first one
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="text-xs -mt-3" style={{ color: textFaint }}>
            {filtered.length} bug{filtered.length !== 1 ? "s" : ""}
            {search && ` matching "${search}"`}
          </p>
          <div className="flex flex-col gap-2">
            {filtered.map((bug) => (
              <BugCard key={bug.id} bug={bug} isAdmin={isAdmin} accent={accent} border={border} text={text} textMuted={textMuted} textFaint={textFaint} onStatusChange={handleStatusChange} />
            ))}
          </div>
        </>
      )}

      {showFileBug && (
        <FileBugModal
          onClose={() => { setShowFileBug(false); onFileBugClear?.(); }}
          onSubmitted={() => { fetchBugs(); showToast("Bug report filed — thanks!"); }}
          accent={accent}
          border={border}
          text={text}
          textMuted={textMuted}
          textFaint={textFaint}
        />
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]">
          <i className="ri-check-line" />{toast}
        </div>
      )}
    </div>
  );
}