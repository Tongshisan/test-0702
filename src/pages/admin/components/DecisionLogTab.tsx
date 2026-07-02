import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────

type EntryType = "build" | "decision" | "fix" | "refactor" | "content" | "schema";
type EntryStatus = "completed" | "partial" | "reverted" | "in_progress";
type WrittenBy = "ai" | "human";

interface DecisionLogEntry {
  id: string;
  created_at: string;
  session_date: string;
  title: string;
  summary: string;
  pages_affected: string[];
  routes_affected: string[];
  entry_type: EntryType;
  status: EntryStatus;
  written_by: WrittenBy;
  tags: string[];
  linked_tasks: string[];
}

// ── Config ────────────────────────────────────────────────────────────────────

const TYPE_CONFIG: Record<EntryType, { label: string; icon: string; color: string; bg: string; border: string }> = {
  build:    { label: "Build",    icon: "ri-hammer-line",        color: "text-[#f97316]",  bg: "bg-[#f97316]/10",  border: "border-[#f97316]/25" },
  decision: { label: "Decision", icon: "ri-git-branch-line",    color: "text-[var(--color-accent)]", bg: "bg-[color-mix(in_srgb,var(--color-accent)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-accent)_20%,transparent)]" },
  fix:      { label: "Fix",      icon: "ri-bug-line",           color: "text-[var(--color-danger)]",    bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",    border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]" },
  refactor: { label: "Refactor", icon: "ri-refresh-line",       color: "text-[var(--color-info)]",    bg: "bg-[color-mix(in_srgb,var(--color-info)_10%,transparent)]",    border: "border-[color-mix(in_srgb,var(--color-info)_20%,transparent)]" },
  content:  { label: "Content",  icon: "ri-file-text-line",     color: "text-[var(--color-success)]",bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]",border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]" },
  schema:   { label: "Schema",   icon: "ri-database-2-line",    color: "text-[var(--color-warning)]",  bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",  border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]" },
};

const STATUS_CONFIG: Record<EntryStatus, { label: string; color: string; bg: string; border: string; dot: string }> = {
  completed:   { label: "Completed",   color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", dot: "bg-[var(--color-success)]" },
  partial:     { label: "Partial",     color: "text-[var(--color-warning)]",   bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]",   dot: "bg-[var(--color-warning)]" },
  in_progress: { label: "In Progress", color: "text-[#f97316]",   bg: "bg-[#f97316]/10",   border: "border-[#f97316]/25",   dot: "bg-[#f97316]" },
  reverted:    { label: "Reverted",    color: "text-[var(--color-danger)]",     bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",     border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]",     dot: "bg-[var(--color-danger)]" },
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-AU", {
    day: "numeric", month: "short", year: "numeric",
  });
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days === 1) return "yesterday";
  return `${days}d ago`;
}

// ── Add Entry Modal ───────────────────────────────────────────────────────────

interface AddEntryModalProps {
  onClose: () => void;
  onSaved: () => void;
  prefill?: Partial<DecisionLogEntry>;
}

function AddEntryModal({ onClose, onSaved, prefill }: AddEntryModalProps) {
  const [form, setForm] = useState({
    title: prefill?.title ?? "",
    summary: prefill?.summary ?? "",
    entry_type: (prefill?.entry_type ?? "build") as EntryType,
    status: (prefill?.status ?? "completed") as EntryStatus,
    written_by: (prefill?.written_by ?? "ai") as WrittenBy,
    pages_affected: prefill?.pages_affected?.join(", ") ?? "",
    routes_affected: prefill?.routes_affected?.join(", ") ?? "",
    tags: prefill?.tags?.join(", ") ?? "",
    session_date: prefill?.session_date ?? new Date().toISOString().split("T")[0],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!form.title.trim() || !form.summary.trim()) {
      setError("Title and summary are required.");
      return;
    }
    setSaving(true);
    setError(null);
    const { error: dbErr } = await supabase.from("decision_log").insert({
      title: form.title.trim(),
      summary: form.summary.trim(),
      entry_type: form.entry_type,
      status: form.status,
      written_by: form.written_by,
      session_date: form.session_date,
      pages_affected: form.pages_affected.split(",").map((s) => s.trim()).filter(Boolean),
      routes_affected: form.routes_affected.split(",").map((s) => s.trim()).filter(Boolean),
      tags: form.tags.split(",").map((s) => s.trim()).filter(Boolean),
    });
    setSaving(false);
    if (dbErr) { setError(dbErr.message); return; }
    onSaved();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div>
            <p className="text-sm font-extrabold text-white">Add Log Entry</p>
            <p className="text-[10px] text-white/35 mt-0.5">Record what was built or decided in this session</p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/8 text-[var(--color-ink-muted)] hover:text-white transition-colors cursor-pointer">
            <i className="ri-close-line text-base" />
          </button>
        </div>

        {/* Form */}
        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {/* Type + Status row */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Type</label>
              <select
                value={form.entry_type}
                onChange={(e) => setForm((f) => ({ ...f, entry_type: e.target.value as EntryType }))}
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-build)] cursor-pointer"
              >
                {(Object.keys(TYPE_CONFIG) as EntryType[]).map((t) => (
                  <option key={t} value={t}>{TYPE_CONFIG[t].label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as EntryStatus }))}
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-build)] cursor-pointer"
              >
                {(Object.keys(STATUS_CONFIG) as EntryStatus[]).map((s) => (
                  <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Written by + Date */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Written By</label>
              <select
                value={form.written_by}
                onChange={(e) => setForm((f) => ({ ...f, written_by: e.target.value as WrittenBy }))}
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-build)] cursor-pointer"
              >
                <option value="ai">AI (auto-logged)</option>
                <option value="human">Human (manual)</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Session Date</label>
              <input
                type="date"
                value={form.session_date}
                onChange={(e) => setForm((f) => ({ ...f, session_date: e.target.value }))}
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-build)]"
              />
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Title <span className="text-[var(--color-danger)]400">*</span></label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              placeholder="e.g. Added 'What to Read Next' links to Electrical 101"
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]"
            />
          </div>

          {/* Summary */}
          <div>
            <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Summary <span className="text-[var(--color-danger)]400">*</span></label>
            <textarea
              value={form.summary}
              onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
              placeholder="What was built, decided, or changed — and why. Be specific enough that a future session can understand the context."
              rows={4}
              maxLength={500}
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] resize-none leading-relaxed"
            />
            <p className="text-[10px] text-[var(--color-ink-faint)] mt-1 text-right">{form.summary.length}/500</p>
          </div>

          {/* Pages + Routes */}
          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Pages Affected <span className="text-[var(--color-ink-faint)]">(comma separated)</span></label>
              <input
                type="text"
                value={form.pages_affected}
                onChange={(e) => setForm((f) => ({ ...f, pages_affected: e.target.value }))}
                placeholder="e.g. Electrical 101, Site Guide"
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Routes Affected <span className="text-[var(--color-ink-faint)]">(comma separated)</span></label>
              <input
                type="text"
                value={form.routes_affected}
                onChange={(e) => setForm((f) => ({ ...f, routes_affected: e.target.value }))}
                placeholder="e.g. /electrical-basics, /site-guide"
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]"
              />
            </div>
          </div>

          {/* Tags */}
          <div>
            <label className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest block mb-1.5">Tags <span className="text-[var(--color-ink-faint)]">(comma separated)</span></label>
            <input
              type="text"
              value={form.tags}
              onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))}
              placeholder="e.g. content, navigation, ux"
              className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)]"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]400/10 border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]400/25 rounded-lg px-3 py-2">
              <i className="ri-error-warning-line text-[var(--color-danger)]400 text-xs" />
              <p className="text-xs text-[var(--color-danger)]400">{error}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-[var(--color-border)] flex items-center justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold bg-[#f97316] text-white hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
          >
            {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-save-line text-xs" />}
            {saving ? "Saving..." : "Save Entry"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Entry Card ────────────────────────────────────────────────────────────────

function EntryCard({ entry, onDeleted }: { entry: DecisionLogEntry; onDeleted: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const typeCfg = TYPE_CONFIG[entry.entry_type];
  const statusCfg = STATUS_CONFIG[entry.status];

  const handleDelete = async () => {
    if (!window.confirm("Delete this log entry? This cannot be undone.")) return;
    setDeleting(true);
    await supabase.from("decision_log").delete().eq("id", entry.id);
    onDeleted();
  };

  return (
    <div className={`bg-[var(--color-card)] border rounded-xl overflow-hidden transition-all ${expanded ? "border-[var(--color-border)]" : "border-[var(--color-border-light)] hover:border-[var(--color-border)]"}`}>
      {/* Header row */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-start gap-3 px-4 py-3.5 text-left cursor-pointer hover:bg-white/[0.02] transition-colors"
      >
        {/* Type icon */}
        <div className={`w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5 ${typeCfg.bg} border ${typeCfg.border}`}>
          <i className={`${typeCfg.icon} text-sm ${typeCfg.color}`} />
        </div>

        <div className="flex-1 min-w-0">
          {/* Badges row */}
          <div className="flex items-center gap-1.5 flex-wrap mb-1">
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${typeCfg.bg} ${typeCfg.border} ${typeCfg.color}`}>
              {typeCfg.label}
            </span>
            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${statusCfg.bg} ${statusCfg.border} ${statusCfg.color}`}>
              {statusCfg.label}
            </span>
            <span className="text-[9px] text-[var(--color-ink-faint)] flex items-center gap-1">
              <i className={`${entry.written_by === "ai" ? "ri-robot-line" : "ri-user-line"} text-[9px]`} />
              {entry.written_by === "ai" ? "AI" : "Human"}
            </span>
            <span className="text-[9px] text-[var(--color-ink-faint)] ml-auto flex-shrink-0">{timeAgo(entry.created_at)}</span>
          </div>

          {/* Title */}
          <p className="text-sm font-semibold text-white/80 leading-snug">{entry.title}</p>

          {/* Pages affected pills */}
          {entry.pages_affected.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {entry.pages_affected.map((p) => (
                <span key={p} className="text-[9px] px-1.5 py-0.5 rounded-md bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-white/35">{p}</span>
              ))}
            </div>
          )}
        </div>

        <i className={`ri-arrow-down-s-line text-white/25 text-sm flex-shrink-0 mt-1 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} />
      </button>

      {/* Expanded content */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-white/5">
          {/* Summary */}
          <p className="text-sm text-white/50 leading-relaxed pt-3 mb-3">{entry.summary}</p>

          {/* Routes */}
          {entry.routes_affected.length > 0 && (
            <div className="mb-3">
              <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest mb-1.5">Routes Affected</p>
              <div className="flex flex-wrap gap-1.5">
                {entry.routes_affected.map((r) => (
                  <span key={r} className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-[#f97316]/8 border border-[#f97316]/20 text-[#f97316]/70">{r}</span>
                ))}
              </div>
            </div>
          )}

          {/* Tags */}
          {entry.tags.length > 0 && (
            <div className="mb-3">
              <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest mb-1.5">Tags</p>
              <div className="flex flex-wrap gap-1.5">
                {entry.tags.map((t) => (
                  <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-white/35">#{t}</span>
                ))}
              </div>
            </div>
          )}

          {/* Footer meta + delete */}
          <div className="flex items-center justify-between pt-2 border-t border-white/5">
            <p className="text-[10px] text-[var(--color-ink-faint)]">
              Logged {formatDate(entry.created_at)} · Session {entry.session_date}
            </p>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-1 text-[10px] text-[var(--color-ink-faint)] hover:text-[var(--color-danger)]400 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40"
            >
              <i className="ri-delete-bin-line text-[10px]" />
              {deleting ? "Deleting..." : "Delete"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main Tab ──────────────────────────────────────────────────────────────────

export default function DecisionLogTab() {
  const [entries, setEntries] = useState<DecisionLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [filterType, setFilterType] = useState<EntryType | "all">("all");
  const [filterStatus, setFilterStatus] = useState<EntryStatus | "all">("all");
  const [search, setSearch] = useState("");

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("decision_log")
      .select("*")
      .order("created_at", { ascending: false });
    if (data) setEntries(data as DecisionLogEntry[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const filtered = entries.filter((e) => {
    if (filterType !== "all" && e.entry_type !== filterType) return false;
    if (filterStatus !== "all" && e.status !== filterStatus) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        e.title.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        e.pages_affected.some((p) => p.toLowerCase().includes(q)) ||
        e.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  // Group by session date
  const grouped = filtered.reduce<Record<string, DecisionLogEntry[]>>((acc, e) => {
    const key = e.session_date;
    if (!acc[key]) acc[key] = [];
    acc[key].push(e);
    return acc;
  }, {});
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  const totalAi = entries.filter((e) => e.written_by === "ai").length;
  const totalHuman = entries.filter((e) => e.written_by === "human").length;

  return (
    <div className="flex flex-col gap-5">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-base font-extrabold text-white">Decision Log</h3>
          <p className="text-[11px] text-white/35 mt-0.5">
            Every significant build decision and change — written by AI during sessions or manually by you.
          </p>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f97316] text-white text-xs font-bold hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap"
        >
          <i className="ri-add-line text-xs" />
          Add Entry
        </button>
      </div>

      {/* ── Stats strip ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Total Entries", value: entries.length, icon: "ri-file-list-3-line", color: "#f97316" },
          { label: "Sessions Logged", value: sortedDates.length, icon: "ri-calendar-line", color: "#38bdf8" },
          { label: "AI Written", value: totalAi, icon: "ri-robot-line", color: "#a78bfa" },
          { label: "Human Written", value: totalHuman, icon: "ri-user-line", color: "#22c55e" },
        ].map((s) => (
          <div key={s.label} className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-3 flex items-center gap-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ backgroundColor: `${s.color}15` }}>
              <i className={`${s.icon} text-sm`} style={{ color: s.color }} />
            </div>
            <div>
              <p className="text-lg font-black text-white leading-none">{s.value}</p>
              <p className="text-[10px] text-white/30 mt-0.5">{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── How this works banner (shown when empty) ── */}
      {entries.length === 0 && !loading && (
        <div className="bg-[#f97316]/8 border border-[#f97316]/20 rounded-xl p-5 flex items-start gap-4">
          <div className="w-10 h-10 flex items-center justify-center rounded-xl bg-[#f97316]/15 flex-shrink-0">
            <i className="ri-robot-line text-[#f97316] text-lg" />
          </div>
          <div>
            <p className="text-sm font-bold text-white mb-1">This log is written by the AI during build sessions</p>
            <p className="text-xs text-white/45 leading-relaxed mb-3">
              At the end of each session, ask the AI to &ldquo;log this session&rdquo; — it will write structured entries directly to this table covering everything that was built, decided, or changed. No copy-paste needed.
            </p>
            <div className="flex flex-col gap-1.5">
              {[
                "Every significant code change gets a Build entry",
                "Architecture decisions get a Decision entry",
                "Bug fixes get a Fix entry",
                "You can also add entries manually using the button above",
              ].map((tip) => (
                <div key={tip} className="flex items-start gap-2">
                  <i className="ri-arrow-right-s-line text-[#f97316] text-xs flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-[var(--color-ink-muted)]">{tip}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Filters ── */}
      {entries.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center">
          {/* Search */}
          <div className="flex items-center gap-2 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 flex-1 min-w-[180px]">
            <i className="ri-search-line text-white/25 text-xs" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search entries..."
              className="bg-transparent text-xs text-white placeholder-white/20 focus:outline-none flex-1"
            />
            {search && (
              <button onClick={() => setSearch("")} className="text-white/25 hover:text-[var(--color-ink-muted)] cursor-pointer">
                <i className="ri-close-line text-xs" />
              </button>
            )}
          </div>

          {/* Type filter */}
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as EntryType | "all")}
            className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink-muted)] focus:outline-none cursor-pointer"
          >
            <option value="all">All Types</option>
            {(Object.keys(TYPE_CONFIG) as EntryType[]).map((t) => (
              <option key={t} value={t}>{TYPE_CONFIG[t].label}</option>
            ))}
          </select>

          {/* Status filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as EntryStatus | "all")}
            className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink-muted)] focus:outline-none cursor-pointer"
          >
            <option value="all">All Statuses</option>
            {(Object.keys(STATUS_CONFIG) as EntryStatus[]).map((s) => (
              <option key={s} value={s}>{STATUS_CONFIG[s].label}</option>
            ))}
          </select>

          {(filterType !== "all" || filterStatus !== "all" || search) && (
            <button
              onClick={() => { setFilterType("all"); setFilterStatus("all"); setSearch(""); }}
              className="text-xs text-white/30 hover:text-[var(--color-ink-muted)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Clear filters
            </button>
          )}

          <span className="text-[10px] text-[var(--color-ink-faint)] ml-auto whitespace-nowrap">
            {filtered.length} of {entries.length} entries
          </span>
        </div>
      )}

      {/* ── Entries grouped by date ── */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <i className="ri-loader-4-line text-2xl text-white/30 animate-spin" />
        </div>
      ) : filtered.length === 0 && entries.length > 0 ? (
        <div className="text-center py-12">
          <p className="text-white/30 text-sm">No entries match your filters</p>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {sortedDates.map((date) => (
            <div key={date}>
              {/* Date header */}
              <div className="flex items-center gap-3 mb-3">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--color-surface-alt)] border border-[var(--color-border)]">
                  <i className="ri-calendar-line text-white/30 text-xs" />
                  <span className="text-xs font-bold text-white/50">
                    {new Date(date + "T12:00:00").toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
                  </span>
                </div>
                <div className="flex-1 h-px bg-[var(--color-surface-alt)]" />
                <span className="text-[10px] text-[var(--color-ink-faint)]">{grouped[date].length} entr{grouped[date].length !== 1 ? "ies" : "y"}</span>
              </div>

              {/* Entries for this date */}
              <div className="flex flex-col gap-2">
                {grouped[date].map((entry) => (
                  <EntryCard key={entry.id} entry={entry} onDeleted={fetchEntries} />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Add modal ── */}
      {showAdd && (
        <AddEntryModal
          onClose={() => setShowAdd(false)}
          onSaved={fetchEntries}
        />
      )}
    </div>
  );
}
