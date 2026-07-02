import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";

// ── Types ─────────────────────────────────────────────────────────────────────

type SuggestionStatus = "proposed" | "executed" | "wont_do";
type SuggestionSource = "ai" | "human";

interface Suggestion {
  id: string;
  created_at: string;
  updated_at: string;
  fix: string;
  page_label: string;
  status: SuggestionStatus;
  source: SuggestionSource;
  notes: string | null;
  sort_order: number;
}

// ── Config ────────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<SuggestionStatus, {
  label: string; icon: string; color: string; bg: string; border: string; dot: string;
}> = {
  proposed: {
    label: "Proposed",
    icon: "ri-lightbulb-line",
    color: "text-[var(--color-warning)]",
    bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",
    border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
    dot: "bg-[var(--color-warning)]",
  },
  executed: {
    label: "Executed",
    icon: "ri-check-double-line",
    color: "text-[var(--color-success)]",
    bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]",
    border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]",
    dot: "bg-[var(--color-success)]",
  },
  wont_do: {
    label: "Won\'t Do",
    icon: "ri-close-circle-line",
    color: "text-white/30",
    bg: "bg-[var(--color-surface-alt)]",
    border: "border-[var(--color-border)]",
    dot: "bg-white/20",
  },
};

const STATUS_ORDER: SuggestionStatus[] = ["proposed", "executed", "wont_do"];

// ── Brief builder ─────────────────────────────────────────────────────────────

function buildSuggestionBrief(items: Suggestion[]): string {
  const grouped: Record<string, Suggestion[]> = {};
  items.forEach((s) => {
    if (!grouped[s.page_label]) grouped[s.page_label] = [];
    grouped[s.page_label].push(s);
  });

  const lines: string[] = [
    "## Dev Session Brief — Suggestions Queue",
    `Generated: ${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" })}`,
    `Items: ${items.length} suggestion${items.length !== 1 ? "s" : ""} across ${Object.keys(grouped).length} area${Object.keys(grouped).length !== 1 ? "s" : ""}`,
    "",
    "Please implement the following suggestions. Work through each area in order.",
    "",
  ];

  Object.entries(grouped).forEach(([page, pageSuggestions], idx) => {
    lines.push(`### ${idx + 1}. ${page}`);
    pageSuggestions.forEach((s, i) => {
      const noteStr = s.notes ? ` [Note: ${s.notes}]` : "";
      lines.push(`${i + 1}. ${s.fix}${noteStr}`);
    });
    lines.push("");
  });

  lines.push("---");
  lines.push("After completing all items, confirm each one is working correctly and mark them as executed.");
  lines.push("");
  lines.push("<!-- SUGGESTION_IDS:" + items.map((s) => s.id).join(",") + " -->");

  return lines.join("\n");
}

// ── Brief Modal ───────────────────────────────────────────────────────────────

function BriefModal({
  items,
  onClose,
  onMarkExecuted,
}: {
  items: Suggestion[];
  onClose: () => void;
  onMarkExecuted: () => void;
}) {
  const prompt = buildSuggestionBrief(items);
  const [copied, setCopied] = useState(false);
  const [marking, setMarking] = useState(false);
  const [marked, setMarked] = useState(false);

  const grouped: Record<string, Suggestion[]> = {};
  items.forEach((s) => {
    if (!grouped[s.page_label]) grouped[s.page_label] = [];
    grouped[s.page_label].push(s);
  });

  const handleCopy = () => {
    navigator.clipboard.writeText(prompt).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    });
  };

  const handleMarkExecuted = async () => {
    setMarking(true);
    await supabase
      .from("project_suggestions")
      .update({ status: "executed", updated_at: new Date().toISOString() })
      .in("id", items.map((s) => s.id));
    setMarking(false);
    setMarked(true);
    setTimeout(() => { onMarkExecuted(); onClose(); }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
      <div className="bg-[var(--color-card)] border border-[var(--color-border)] rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div>
            <p className="text-sm font-extrabold text-white">Dev Session Brief</p>
            <p className="text-[10px] text-white/35 mt-0.5">
              {items.length} suggestion{items.length !== 1 ? "s" : ""} across {Object.keys(grouped).length} area{Object.keys(grouped).length !== 1 ? "s" : ""} — copy and paste into the chat
            </p>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-white/8 text-[var(--color-ink-muted)] hover:text-white transition-colors cursor-pointer">
            <i className="ri-close-line text-base" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-white/6 flex flex-col gap-1.5 max-h-36 overflow-y-auto">
          {Object.entries(grouped).map(([page, pageSuggestions]) => (
            <div key={page} className="flex items-center gap-2">
              <span className="text-xs font-semibold text-[var(--color-ink)] flex-1">{page}</span>
              <span className="text-[10px] text-white/30">{pageSuggestions.length} item{pageSuggestions.length !== 1 ? "s" : ""}</span>
            </div>
          ))}
        </div>

        <div className="flex-1 overflow-hidden flex flex-col px-5 py-4 gap-3">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest">Generated Prompt</p>
            <p className="text-[10px] text-[var(--color-ink-faint)]">Copy → paste into the chat below</p>
          </div>
          <textarea
            readOnly
            value={prompt}
            className="flex-1 min-h-[180px] bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-4 text-[11px] text-[var(--color-ink-muted)] font-mono leading-relaxed resize-none focus:outline-none focus:border-[var(--color-border)] transition-colors"
          />
        </div>

        <div className="px-5 py-4 border-t border-[var(--color-border)] flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[10px] text-[var(--color-ink-faint)] max-w-xs leading-relaxed">
            Paste into the chat — AI implements all items in order and confirms each one.
          </p>
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap">
              Cancel
            </button>
            <button
              onClick={handleMarkExecuted}
              disabled={marking || marked}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                marked
                  ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]"
                  : "border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20"
              }`}
            >
              {marking ? <i className="ri-loader-4-line animate-spin text-xs" /> : marked ? <i className="ri-check-double-line text-xs" /> : <i className="ri-checkbox-circle-line text-xs" />}
              {marked ? "Marked Executed!" : "Mark All Executed"}
            </button>
            <button
              onClick={handleCopy}
              className={`flex items-center gap-2 px-5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                copied
                  ? "bg-[color-mix(in_srgb,var(--color-success)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]"
                  : "bg-[#f97316] text-white hover:bg-[#ea6c0a]"
              }`}
            >
              <i className={copied ? "ri-check-line" : "ri-clipboard-line"} />
              {copied ? "Copied!" : "Copy to Clipboard"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Add Suggestion inline row ─────────────────────────────────────────────────

function AddSuggestionRow({ onAdded }: { onAdded: () => void }) {
  const [active, setActive] = useState(false);
  const [fix, setFix] = useState("");
  const [page, setPage] = useState("");
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleActivate = () => {
    setActive(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const handleSave = async () => {
    if (!fix.trim()) return;
    setSaving(true);
    await supabase.from("project_suggestions").insert({
      fix: fix.trim(),
      page_label: page.trim() || "General",
      status: "proposed",
      source: "human",
      updated_at: new Date().toISOString(),
    });
    setSaving(false);
    setFix("");
    setPage("");
    setActive(false);
    onAdded();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSave(); }
    if (e.key === "Escape") { setActive(false); setFix(""); setPage(""); }
  };

  if (!active) {
    return (
      <button
        onClick={handleActivate}
        className="w-full flex items-center gap-3 px-4 py-3 border border-dashed border-[var(--color-border)] rounded-xl text-white/25 hover:text-white/50 hover:border-white/20 transition-all cursor-pointer group"
      >
        <i className="ri-add-line text-sm group-hover:text-[#f97316] transition-colors" />
        <span className="text-xs">Add suggestion...</span>
      </button>
    );
  }

  return (
    <div className="bg-[var(--color-surface-muted)] border border-[var(--color-build)] rounded-xl px-4 py-3 flex flex-col gap-2.5">
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: "var(--color-warning)" }} />
        <span className="text-[10px] font-bold text-[var(--color-ink-muted)] uppercase tracking-widest">New Suggestion</span>
      </div>
      <input
        ref={inputRef}
        type="text"
        value={fix}
        onChange={(e) => setFix(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Describe the fix or improvement..."
        className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] transition-colors"
      />
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={page}
          onChange={(e) => setPage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Page / area (e.g. Home / Hero)"
          className="flex-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[var(--color-build)] transition-colors"
        />
        <button
          onClick={() => { setActive(false); setFix(""); setPage(""); }}
          className="px-3 py-2 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap"
        >
          Cancel
        </button>
        <button
          onClick={handleSave}
          disabled={saving || !fix.trim()}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-[#f97316] text-white hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
        >
          {saving ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-add-line text-xs" />}
          Add
        </button>
      </div>
      <p className="text-[9px] text-[var(--color-ink-faint)]">Press Enter to save · Esc to cancel</p>
    </div>
  );
}

// ── Status cycle dropdown ─────────────────────────────────────────────────────

function StatusCycle({
  status,
  onChange,
  saving,
}: {
  status: SuggestionStatus;
  onChange: (next: SuggestionStatus) => void;
  saving: boolean;
}) {
  const [open, setOpen] = useState(false);
  const cfg = STATUS_CONFIG[status];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        disabled={saving}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer whitespace-nowrap ${cfg.bg} ${cfg.border} ${cfg.color} hover:opacity-80 disabled:opacity-40`}
      >
        {saving
          ? <i className="ri-loader-4-line animate-spin text-[10px]" />
          : <i className={`${cfg.icon} text-[10px]`} />
        }
        {cfg.label}
        <i className="ri-arrow-down-s-line text-[10px] opacity-60" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-1 z-20 bg-[var(--color-card)] border border-[var(--color-border)] rounded-xl overflow-hidden min-w-[140px]">
            {STATUS_ORDER.map((s) => {
              const c = STATUS_CONFIG[s];
              return (
                <button
                  key={s}
                  onClick={() => { onChange(s); setOpen(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap hover:bg-[var(--color-surface-alt)] ${s === status ? c.color : "text-[var(--color-ink-muted)]"}`}
                >
                  <i className={`${c.icon} text-[10px]`} />
                  {c.label}
                  {s === status && <i className="ri-check-line text-[10px] ml-auto" />}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// ── Suggestion Row ────────────────────────────────────────────────────────────

function SuggestionRow({
  item,
  index,
  checked,
  onToggle,
  onStatusChange,
  onDelete,
  saving,
}: {
  item: Suggestion;
  index: number;
  checked: boolean;
  onToggle: () => void;
  onStatusChange: (status: SuggestionStatus) => void;
  onDelete: () => void;
  saving: boolean;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const cfg = STATUS_CONFIG[item.status];
  const isExecuted = item.status === "executed";
  const isWontDo = item.status === "wont_do";
  const dimmed = isExecuted || isWontDo;
  const canCheck = item.status === "proposed";

  return (
    <div className={`flex items-center gap-3 px-4 py-3 hover:bg-white/[0.02] transition-colors group border-b border-white/[0.04] last:border-0 ${dimmed ? "opacity-50" : ""}`}>

      {/* Row number */}
      <span className="text-[10px] text-[var(--color-ink-faint)] font-mono w-5 flex-shrink-0 text-right">{index + 1}</span>

      {/* Checkbox — only for proposed items */}
      <div className="w-4 h-4 flex-shrink-0 flex items-center justify-center">
        {canCheck ? (
          <button onClick={onToggle} className="cursor-pointer">
            <div className={`w-4 h-4 rounded border flex items-center justify-center transition-all ${
              checked ? "bg-[#f97316] border-[#f97316]" : "border-white/20 hover:border-[#f97316]/60"
            }`}>
              {checked && <i className="ri-check-line text-[8px] text-white" />}
            </div>
          </button>
        ) : (
          <div className={`w-3 h-3 rounded-full ${cfg.dot}`} />
        )}
      </div>

      {/* Fix description */}
      <div className="flex-1 min-w-0">
        <p className={`text-sm leading-snug ${isExecuted ? "line-through text-white/30 decoration-white/20" : isWontDo ? "line-through text-[var(--color-ink-faint)] decoration-white/10" : "text-white/75"}`}>
          {item.fix}
        </p>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <span className="text-[10px] text-white/25">{item.page_label}</span>
          {item.source === "ai" && (
            <span className="text-[9px] text-[var(--color-ink-faint)] flex items-center gap-0.5">
              <i className="ri-sparkling-line text-[9px]" />
              AI
            </span>
          )}
          {item.notes && (
            <span className="text-[9px] text-[var(--color-ink-faint)] flex items-center gap-0.5" title={item.notes}>
              <i className="ri-sticky-note-line text-[9px]" />
              Note
            </span>
          )}
        </div>
      </div>

      {/* Status */}
      <div className="flex-shrink-0">
        <StatusCycle status={item.status} onChange={onStatusChange} saving={saving} />
      </div>

      {/* Delete */}
      <div className="flex-shrink-0 flex items-center gap-1">
        {confirmDelete ? (
          <>
            <button
              onClick={onDelete}
              className="text-[10px] font-bold text-[var(--color-danger)] hover:opacity-80 cursor-pointer whitespace-nowrap px-2 py-1 rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]"
            >
              Delete
            </button>
            <button
              onClick={() => setConfirmDelete(false)}
              className="text-[10px] text-white/30 hover:text-[var(--color-ink-muted)] cursor-pointer whitespace-nowrap"
            >
              Cancel
            </button>
          </>
        ) : (
          <button
            onClick={() => setConfirmDelete(true)}
            className="w-6 h-6 flex items-center justify-center rounded hover:bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] text-white/15 hover:text-[var(--color-danger)] transition-all cursor-pointer opacity-0 group-hover:opacity-100"
          >
            <i className="ri-delete-bin-line text-[10px]" />
          </button>
        )}
      </div>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export default function SuggestionsTab() {
  const [items, setItems] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [showBrief, setShowBrief] = useState(false);
  const [filterStatus, setFilterStatus] = useState<SuggestionStatus | "all">("all");
  const [filterPage, setFilterPage] = useState<string>("all");
  const [toast, setToast] = useState<string | null>(null);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("project_suggestions")
      .select("*")
      .order("sort_order")
      .order("created_at");
    if (data) setItems(data as Suggestion[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }, []);

  const handleStatusChange = async (id: string, status: SuggestionStatus) => {
    setSavingId(id);
    await supabase
      .from("project_suggestions")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", id);
    setItems((prev) => prev.map((s) => s.id === id ? { ...s, status } : s));
    setSavingId(null);
    showToast("Status updated");
  };

  const handleDelete = async (id: string) => {
    await supabase.from("project_suggestions").delete().eq("id", id);
    setItems((prev) => prev.filter((s) => s.id !== id));
    setCheckedIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
    showToast("Suggestion removed");
  };

  const handleToggle = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) { next.delete(id); } else { next.add(id); }
      return next;
    });
  };

  const handleBriefMarkExecuted = useCallback(() => {
    fetchItems();
    setCheckedIds(new Set());
    showToast("Marked as executed");
  }, [fetchItems, showToast]);

  // Unique pages for filter
  const allPages = Array.from(new Set(items.map((s) => s.page_label))).sort();

  // Filtered
  const filtered = items.filter((s) => {
    if (filterStatus !== "all" && s.status !== filterStatus) return false;
    if (filterPage !== "all" && s.page_label !== filterPage) return false;
    return true;
  });

  const checkedItems = items.filter((s) => checkedIds.has(s.id));

  // Stats
  const proposed  = items.filter((s) => s.status === "proposed").length;
  const executed  = items.filter((s) => s.status === "executed").length;
  const wontDo    = items.filter((s) => s.status === "wont_do").length;
  const total     = items.length;
  const pct       = total > 0 ? Math.round((executed / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-5 pb-8">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h3 className="text-base font-extrabold text-white">Suggestions</h3>
          <p className="text-[11px] text-white/35 mt-0.5">
            Running list of proposed fixes and improvements. Tick proposed items to generate a dev brief — mark executed when done, delete what you no longer want.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {checkedItems.length > 0 && (
            <button
              onClick={() => setShowBrief(true)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#f97316] text-white text-xs font-bold hover:bg-[#ea6c0a] transition-colors cursor-pointer whitespace-nowrap"
            >
              <i className="ri-code-s-slash-line text-xs" />
              Generate Brief ({checkedItems.length})
            </button>
          )}
          <button
            onClick={fetchItems}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-white hover:border-white/20 transition-all cursor-pointer whitespace-nowrap disabled:opacity-40"
          >
            <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* ── Stats strip ── */}
      <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl p-4">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <div>
              <span className="text-2xl font-black text-white">{pct}%</span>
              <span className="text-white/35 text-sm ml-2">executed</span>
            </div>
            <span className="text-[10px] text-[var(--color-ink-faint)]">{executed}/{total} items</span>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            {([
              { s: "proposed" as SuggestionStatus,  v: proposed,  label: "Proposed" },
              { s: "executed" as SuggestionStatus,  v: executed,  label: "Executed" },
              { s: "wont_do"  as SuggestionStatus,  v: wontDo,    label: "Won\'t Do" },
            ]).map(({ s, v, label }) => {
              const cfg = STATUS_CONFIG[s];
              return (
                <button
                  key={s}
                  onClick={() => setFilterStatus(filterStatus === s ? "all" : s)}
                  className={`flex items-center gap-1.5 cursor-pointer transition-opacity ${filterStatus !== "all" && filterStatus !== s ? "opacity-40" : ""}`}
                >
                  <div className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                  <span className="text-[11px] text-[var(--color-ink-muted)]">{label} <strong className="text-[var(--color-ink-muted)]">{v}</strong></span>
                </button>
              );
            })}
          </div>
        </div>
        {/* Progress bar */}
        <div className="w-full h-2 bg-white/8 rounded-full overflow-hidden flex">
          <div className="h-full transition-all duration-700" style={{ width: `${pct}%`, background: "var(--color-success)" }} />
          <div className="h-full bg-white/10 transition-all duration-700" style={{ width: `${total > 0 ? (wontDo / total) * 100 : 0}%` }} />
        </div>
      </div>

      {/* ── Filters ── */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg p-1">
          {(["all", "proposed", "executed", "wont_do"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className={`px-3 py-1 rounded-md text-[10px] font-bold transition-all cursor-pointer whitespace-nowrap ${filterStatus === s ? "bg-[#f97316] text-white" : "text-white/35 hover:text-[var(--color-ink-muted)]"}`}
            >
              {s === "all" ? "All" : STATUS_CONFIG[s].label}
            </button>
          ))}
        </div>

        {allPages.length > 1 && (
          <select
            value={filterPage}
            onChange={(e) => setFilterPage(e.target.value)}
            className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink-muted)] focus:outline-none cursor-pointer"
          >
            <option value="all">All Pages</option>
            {allPages.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        )}

        {(filterStatus !== "all" || filterPage !== "all") && (
          <button
            onClick={() => { setFilterStatus("all"); setFilterPage("all"); }}
            className="text-xs text-white/30 hover:text-[var(--color-ink-muted)] cursor-pointer whitespace-nowrap"
          >
            Reset
          </button>
        )}

        <span className="text-[10px] text-[var(--color-ink-faint)] ml-auto whitespace-nowrap">
          {filtered.length} item{filtered.length !== 1 ? "s" : ""}
          {checkedIds.size > 0 && ` · ${checkedIds.size} selected`}
        </span>
      </div>

      {/* ── Table ── */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <i className="ri-loader-4-line text-2xl text-white/30 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl">
          <i className="ri-lightbulb-line text-[var(--color-warning)]/40 text-3xl mb-3 block" />
          <p className="text-white/50 text-sm font-semibold">No suggestions yet</p>
          <p className="text-white/25 text-xs mt-1">Add one below or adjust your filters</p>
        </div>
      ) : (
        <div className="bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl overflow-hidden">
          {/* Column headers */}
          <div className="flex items-center gap-3 px-4 py-2 border-b border-white/6 bg-white/[0.02]">
            <span className="text-[9px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest w-5 text-right flex-shrink-0">#</span>
            <span className="w-4 flex-shrink-0" />
            <span className="text-[9px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest flex-1">Fix / Suggestion</span>
            <span className="text-[9px] font-black text-[var(--color-ink-faint)] uppercase tracking-widest flex-shrink-0 w-28 text-right">Status</span>
            <span className="w-6 flex-shrink-0" />
          </div>

          {filtered.map((item, idx) => (
            <SuggestionRow
              key={item.id}
              item={item}
              index={idx}
              checked={checkedIds.has(item.id)}
              onToggle={() => handleToggle(item.id)}
              onStatusChange={(status) => handleStatusChange(item.id, status)}
              onDelete={() => handleDelete(item.id)}
              saving={savingId === item.id}
            />
          ))}
        </div>
      )}

      {/* ── Add row ── */}
      <AddSuggestionRow onAdded={fetchItems} />

      {/* ── Brief modal ── */}
      {showBrief && (
        <BriefModal
          items={checkedItems}
          onClose={() => setShowBrief(false)}
          onMarkExecuted={handleBriefMarkExecuted}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)] text-xs font-bold px-4 py-2.5 rounded-xl pointer-events-none">
          <i className="ri-check-line" />
          {toast}
        </div>
      )}
    </div>
  );
}
