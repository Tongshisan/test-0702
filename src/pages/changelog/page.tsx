import { useState, useEffect, useCallback, useRef, FormEvent } from "react";
import { Link } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import { ContentHero } from "@/components/feature/HeroShell";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import PageSEO from "@/components/base/PageSEO";
import CommunityCredits from "./components/CommunityCredits";

// ── Types ─────────────────────────────────────────────────────────────────────

type EntryType = "build" | "decision" | "fix" | "refactor" | "content" | "schema";
type EntryStatus = "completed" | "partial" | "reverted" | "in_progress";

interface ChangelogEntry {
  id: string;
  created_at: string;
  session_date: string;
  title: string;
  summary: string;
  pages_affected: string[];
  routes_affected: string[];
  entry_type: EntryType;
  status: EntryStatus;
  tags: string[];
}

// ── Config ────────────────────────────────────────────────────────────────────

const TYPE_CONFIG: Record<EntryType, { label: string; icon: string; color: string; bg: string; border: string }> = {
  build:    { label: "New Feature",   icon: "ri-hammer-line",        color: "text-[var(--color-build)]",  bg: "bg-[color-mix(in_srgb,var(--color-build)_10%,transparent)]",  border: "border-[color-mix(in_srgb,var(--color-build)_25%,transparent)]" },
  decision: { label: "Decision",      icon: "ri-git-branch-line",    color: "text-[var(--color-accent)]", bg: "bg-[var(--color-accent)]/10", border: "border-[var(--color-accent)]/25" },
  fix:      { label: "Fix",           icon: "ri-bug-line",           color: "text-[var(--color-danger)]",    bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",    border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]" },
  refactor: { label: "Improvement",   icon: "ri-refresh-line",       color: "text-[var(--color-info)]",    bg: "bg-[var(--color-info)]/10",    border: "border-[var(--color-info)]/25" },
  content:  { label: "Content",       icon: "ri-file-text-line",     color: "text-[var(--color-success)]",bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]",border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]" },
  schema:   { label: "Infrastructure",icon: "ri-database-2-line",    color: "text-[var(--color-warning)]",  bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",  border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]" },
};

const STATUS_CONFIG: Record<EntryStatus, { label: string; color: string; dot: string }> = {
  completed:   { label: "Shipped",     color: "text-[var(--color-success)]", dot: "bg-[var(--color-success)]" },
  partial:     { label: "Partial",     color: "text-[var(--color-warning)]",   dot: "bg-[var(--color-warning)]" },
  in_progress: { label: "In Progress", color: "text-[var(--color-build)]",   dot: "bg-[var(--color-build)]" },
  reverted:    { label: "Reverted",    color: "text-[var(--color-danger)]",     dot: "bg-[var(--color-danger)]" },
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDate(dateStr: string) {
  return new Date(dateStr + "T12:00:00").toLocaleDateString("en-AU", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
  });
}

function relativeDate(dateStr: string) {
  const diff = Date.now() - new Date(dateStr + "T12:00:00").getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  if (days < 14) return "Last week";
  if (days < 30) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
}

// ── Rollback Confirm Modal ────────────────────────────────────────────────────

interface RollbackModalProps {
  entry: ChangelogEntry;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

function RollbackModal({ entry, onConfirm, onCancel }: RollbackModalProps) {
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState("");

  const handleConfirm = async () => {
    setLoading(true);
    await onConfirm();
    setLoading(false);
  };

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 60%, transparent)" }}>
      <div className="w-full max-w-md rounded-2xl overflow-hidden bg-white border" style={{ borderColor: "var(--color-surface-border)" }}>
        {/* Header */}
        <div className="px-6 py-5 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
              <i className="ri-arrow-go-back-line text-base text-[var(--color-danger)]" />
            </div>
            <h2 className="text-base font-bold" style={{ color: "var(--color-ink)" }}>Mark as Reverted</h2>
          </div>
          <p className="text-sm leading-relaxed mt-2" style={{ color: "var(--color-ink-muted)" }}>
            This marks the changelog entry as <strong className="text-[var(--color-danger)]">Reverted</strong> — meaning this change was rolled back or undone. It stays in the log for history but is flagged as no longer active.
          </p>
        </div>

        {/* Entry preview */}
        <div className="px-6 py-4 border-b" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-alt)" }}>
          <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Entry being reverted</p>
          <p className="text-sm font-semibold" style={{ color: "var(--color-ink)" }}>{entry.title}</p>
          <p className="text-xs mt-1 line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>{entry.summary}</p>
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {entry.pages_affected.slice(0, 3).map((p) => (
              <span key={p} className="text-[9px] px-1.5 py-0.5 rounded-md bg-white border" style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}>{p}</span>
            ))}
          </div>
        </div>

        {/* Note */}
        <div className="px-6 py-4 border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          <label className="block text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>
            Revert note <span className="font-normal normal-case tracking-normal">(optional)</span>
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="Why was this reverted? e.g. Caused layout regression on mobile..."
            className="w-full px-3 py-2.5 rounded-lg text-sm border focus:outline-none resize-none"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink)", background: "var(--color-surface-alt)" }}
          />
          <p className="text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>{note.length}/300</p>
        </div>

        {/* Actions */}
        <div className="px-6 py-4 flex items-center justify-between gap-3">
          <button
            onClick={onCancel}
            className="px-4 py-2 rounded-xl text-sm font-medium cursor-pointer whitespace-nowrap border transition-colors"
            style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
          >
            Cancel
          </button>
          <button
            onClick={handleConfirm}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-bold cursor-pointer whitespace-nowrap text-white disabled:opacity-60 transition-all"
            style={{ background: loading ? "var(--color-ink-faint)" : "var(--color-danger)" }}

          >
            {loading ? (
              <><i className="ri-loader-4-line animate-spin" /> Marking reverted...</>
            ) : (
              <><i className="ri-arrow-go-back-line" /> Mark as Reverted</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Entry Card ────────────────────────────────────────────────────────────────

interface ChangelogCardProps {
  entry: ChangelogEntry;
  isAdmin: boolean;
  onRevert: (entry: ChangelogEntry) => void;
  onUnrevert: (entry: ChangelogEntry) => void;
}

function ChangelogCard({ entry, isAdmin, onRevert, onUnrevert }: ChangelogCardProps) {
  const [expanded, setExpanded] = useState(false);
  const typeCfg = TYPE_CONFIG[entry.entry_type];
  const statusCfg = STATUS_CONFIG[entry.status];
  const isReverted = entry.status === "reverted";

  return (
    <div
      className="bg-white border rounded-2xl overflow-hidden transition-all duration-200"
      style={{
        borderColor: isReverted ? "color-mix(in srgb, var(--color-danger) 20%, transparent)" : expanded ? "color-mix(in srgb, var(--color-learn) 30%, transparent)" : "var(--color-border)",
        opacity: isReverted ? 0.75 : 1,
      }}
    >
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-start gap-4 px-6 py-5 text-left cursor-pointer hover:bg-[var(--color-surface-alt)] transition-colors"
      >
        {/* Type icon */}
        <div className={`w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5 ${typeCfg.bg} border ${typeCfg.border}`}>
          <i className={`${typeCfg.icon} text-base ${typeCfg.color}`} />
        </div>

        <div className="flex-1 min-w-0">
          {/* Badges */}
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${typeCfg.bg} ${typeCfg.border} ${typeCfg.color}`}>
              {typeCfg.label}
            </span>
            <div className="flex items-center gap-1.5">
              <div className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
              <span className={`text-[10px] font-semibold ${statusCfg.color}`}>{statusCfg.label}</span>
            </div>
            {isReverted && (
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] flex items-center gap-1">
                <i className="ri-arrow-go-back-line" /> Rolled back
              </span>
            )}
            {entry.pages_affected.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap">
                {entry.pages_affected.slice(0, 2).map((p) => (
                  <span key={p} className="text-[9px] px-1.5 py-0.5 rounded-md bg-[var(--color-surface-muted)] border border-[var(--color-border)]" style={{ color: "var(--color-ink-muted)" }}>{p}</span>
                ))}
                {entry.pages_affected.length > 2 && (
                  <span className="text-[9px]" style={{ color: "var(--color-ink-faint)" }}>+{entry.pages_affected.length - 2} more</span>
                )}
              </div>
            )}
          </div>

          {/* Title */}
          <h3 className={`text-base font-bold leading-snug ${isReverted ? "line-through opacity-60" : ""}`} style={{ color: "var(--color-ink)" }}>
            {entry.title}
          </h3>

          {/* Summary preview */}
          {!expanded && (
            <p className="text-sm leading-relaxed mt-1.5 line-clamp-2" style={{ color: "var(--color-ink-muted)" }}>{entry.summary}</p>
          )}
        </div>

        <i className={`ri-arrow-down-s-line text-lg flex-shrink-0 mt-1 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`} style={{ color: "var(--color-ink-faint)" }} />
      </button>

      {/* Expanded */}
      {expanded && (
        <div className="px-6 pb-6 border-t pt-4 flex flex-col gap-4" style={{ borderColor: "var(--color-surface-border)" }}>
          <p className="text-sm leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{entry.summary}</p>

          {/* Routes */}
          {entry.routes_affected.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: "var(--color-ink-faint)" }}>Pages Updated</p>
              <div className="flex flex-wrap gap-2">
                {entry.routes_affected.map((r) => (
                  <Link
                    key={r}
                    to={r}
                    className="text-[11px] font-mono px-2.5 py-1 rounded-lg border transition-colors cursor-pointer"
                    style={{ background: "color-mix(in srgb, var(--color-learn) 0.08)", borderColor: "color-mix(in srgb, var(--color-learn) 0.2)", color: "var(--color-learn)" }}                  >
                    {r}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Tags */}
          {entry.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {entry.tags.map((t) => (
                <span key={t} className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--color-surface-muted)] border border-[var(--color-border)]" style={{ color: "var(--color-ink-muted)" }}>#{t}</span>
              ))}
            </div>
          )}

          {/* Admin rollback controls */}
          {isAdmin && (
            <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: "var(--color-surface-border)" }}>
              {isReverted ? (
                <button
                  onClick={(e) => { e.stopPropagation(); onUnrevert(entry); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap border transition-colors"
                  style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
                >
                  <i className="ri-arrow-go-forward-line" /> Restore (mark as completed)
                </button>
              ) : (
                <button
                  onClick={(e) => { e.stopPropagation(); onRevert(entry); }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)] transition-colors"
                >
                  <i className="ri-arrow-go-back-line" /> Mark as Reverted
                </button>
              )}
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
                {isReverted ? "This change is flagged as rolled back in the log" : "Flag this change as rolled back / undone"}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Subscribe Strip ───────────────────────────────────────────────────────────

const CHANGELOG_SUBSCRIBE_URL = "https://readdy.ai/api/form/d7i78646o6v9400gqb4g";

function ChangelogSubscribeStrip() {
  const { user } = useAuth();
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const val = email.trim() || user?.email?.trim();
    if (!val) return;
    setLoading(true);
    try {
      const body = new URLSearchParams({ email: val });
      await fetch(CHANGELOG_SUBSCRIBE_URL, { method: "POST", body });
      setDone(true);
    } catch { /* non-critical */ } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="flex items-center gap-3">
        <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 0.12)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.25)" }}>
          <i className="ri-check-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>You&apos;re subscribed!</p>
          <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>We&apos;ll email you when new features ship. No spam, unsubscribe any time.</p>
        </div>
      </div>
    );
  }

  return (
    <form
      data-readdy-form
      onSubmit={handleSubmit}
      className="flex flex-col sm:flex-row items-start sm:items-center gap-3"
    >
      <div className="flex items-center gap-2.5 flex-1 min-w-0">
        <div className="w-7 h-7 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)", border: "1px solid color-mix(in srgb, var(--color-learn) 0.2)" }}>
          <i className="ri-mail-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>Get notified when we ship</p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>One email per update. No spam.</p>
        </div>
      </div>
      <div className="flex items-center gap-2 w-full sm:w-auto">
        <input
          type="email"
          name="email"
          required
          value={user?.email ?? email}
          onChange={(e) => setEmail(e.target.value)}
          readOnly={!!user?.email}
          placeholder="your@email.com"
          className="flex-1 sm:w-52 border rounded-xl px-3 py-2 text-xs outline-none transition-colors"
          style={{ borderColor: "var(--color-border)", color: "var(--color-ink)", background: user?.email ? "var(--color-surface-muted)" : "var(--color-card)" }}
        />
        <button
          type="submit"
          disabled={loading}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-60 flex-shrink-0"
          style={{ backgroundColor: "var(--color-learn)" }}
        >
          {loading ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-notification-line" />}
          Subscribe
        </button>
      </div>
    </form>
  );
}

// ── Sticky Month Header ───────────────────────────────────────────────────────

function useStickyMonth(
  sortedDates: string[],
  monthRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>
) {
  const [stickyMonth, setStickyMonth] = useState<string | null>(null);

  useEffect(() => {
    if (sortedDates.length === 0) return;

    const observers: IntersectionObserver[] = [];

    sortedDates.forEach((date) => {
      const el = monthRefs.current[date];
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            const monthKey = date.slice(0, 7);
            setStickyMonth(monthKey);
          }
        },
        { rootMargin: "-80px 0px -60% 0px", threshold: 0 }
      );
      obs.observe(el);
      observers.push(obs);
    });

    return () => observers.forEach((o) => o.disconnect());
  }, [sortedDates, monthRefs]);

  return stickyMonth;
}

// ── Main Page ─────────────────────────────────────────────────────────────────

export default function ChangelogPage() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin";

  const [entries, setEntries] = useState<ChangelogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<EntryType | "all">("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "active" | "reverted">("active");
  const [search, setSearch] = useState("");
  const [revertTarget, setRevertTarget] = useState<ChangelogEntry | null>(null);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "error" } | null>(null);
  const [jumpOpen, setJumpOpen] = useState(false);
  const jumpRef = useRef<HTMLDivElement>(null);
  const monthRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchEntries = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("decision_log")
      .select("id, created_at, session_date, title, summary, pages_affected, routes_affected, entry_type, status, tags")
      .in("status", ["completed", "partial", "reverted", "in_progress"])
      .order("session_date", { ascending: false })
      .order("created_at", { ascending: false });
    if (data) setEntries(data as ChangelogEntry[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchEntries(); }, [fetchEntries]);

  const handleRevert = async () => {
    if (!revertTarget) return;
    const { error } = await supabase
      .from("decision_log")
      .update({ status: "reverted" })
      .eq("id", revertTarget.id);
    if (error) {
      showToast("Failed to mark as reverted", "error");
    } else {
      setEntries((prev) => prev.map((e) => e.id === revertTarget.id ? { ...e, status: "reverted" } : e));
      showToast(`"${revertTarget.title}" marked as reverted`);
    }
    setRevertTarget(null);
  };

  const handleUnrevert = async (entry: ChangelogEntry) => {
    const { error } = await supabase
      .from("decision_log")
      .update({ status: "completed" })
      .eq("id", entry.id);
    if (error) {
      showToast("Failed to restore entry", "error");
    } else {
      setEntries((prev) => prev.map((e) => e.id === entry.id ? { ...e, status: "completed" } : e));
      showToast(`"${entry.title}" restored to Shipped`);
    }
  };

  const filtered = entries.filter((e) => {
    if (filterType !== "all" && e.entry_type !== filterType) return false;
    if (filterStatus === "active" && e.status === "reverted") return false;
    if (filterStatus === "reverted" && e.status !== "reverted") return false;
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
  const grouped = filtered.reduce<Record<string, ChangelogEntry[]>>((acc, e) => {
    if (!acc[e.session_date]) acc[e.session_date] = [];
    acc[e.session_date].push(e);
    return acc;
  }, {});
  const sortedDates = Object.keys(grouped).sort((a, b) => b.localeCompare(a));

  // Month groups for jump nav
  const monthGroups = sortedDates.reduce<Record<string, string[]>>((acc, date) => {
    const key = date.slice(0, 7); // "YYYY-MM"
    if (!acc[key]) acc[key] = [];
    acc[key].push(date);
    return acc;
  }, {});
  const sortedMonths = Object.keys(monthGroups).sort((a, b) => b.localeCompare(a));

  function formatMonthKey(key: string) {
    const [y, m] = key.split("-");
    return new Date(Number(y), Number(m) - 1, 1).toLocaleDateString("en-AU", { month: "long", year: "numeric" });
  }

  function jumpToMonth(key: string) {
    const firstDate = monthGroups[key]?.[0];
    if (!firstDate) return;
    const el = monthRefs.current[firstDate];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    setJumpOpen(false);
  }

  // Close jump dropdown on outside click
  useEffect(() => {
    if (!jumpOpen) return;
    const handler = (e: MouseEvent) => {
      if (jumpRef.current && !jumpRef.current.contains(e.target as Node)) setJumpOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [jumpOpen]);

  // Stats
  const totalBuilds   = entries.filter((e) => e.entry_type === "build" && e.status !== "reverted").length;
  const totalFixes    = entries.filter((e) => e.entry_type === "fix" && e.status !== "reverted").length;
  const totalContent  = entries.filter((e) => e.entry_type === "content" && e.status !== "reverted").length;
  const totalReverted = entries.filter((e) => e.status === "reverted").length;
  const uniqueDays    = new Set(entries.map((e) => e.session_date)).size;

  const stickyMonth = useStickyMonth(sortedDates, monthRefs);

  return (
    <PageShell
      seoTitle="Changelog — What's Been Built | DIY Off-Grid Advisor"
      seoDescription="Every feature, fix, and improvement to DIY Off-Grid Advisor — logged automatically after every development session. See what's new and what's been shipped."
      seoKeywords="DIY Off-Grid Advisor changelog, platform updates, new features, bug fixes, product updates"
      canonical="https://diyoffgridadvisor.com/changelog"
      hero={
        <ContentHero
          breadcrumbs={[{ label: "Home", to: "/" }, { label: "Changelog" }]}
          title="Changelog"
          subtitle="Every feature, fix, and improvement — logged automatically as we build. Updated after every dev session."
          badge={{ label: "What's Been Built", color: "var(--color-warning)", icon: "ri-history-line" }}
        />
      }
    >

      {/* Toast */}
      {toast && (
        <div
          className="fixed bottom-6 right-6 z-[600] flex items-center gap-3 px-5 py-3 rounded-2xl text-sm font-semibold text-white shadow-lg transition-all"
          style={{ background: toast.type === "success" ? "var(--color-learn)" : "var(--color-danger)" }}
        >
          <i className={toast.type === "success" ? "ri-check-line" : "ri-error-warning-line"} />
          {toast.msg}
        </div>
      )}

      {/* Rollback modal */}
      {revertTarget && (
        <RollbackModal
          entry={revertTarget}
          onConfirm={handleRevert}
          onCancel={() => setRevertTarget(null)}
        />
      )}

      {/* Stats strip */}
      {!loading && entries.length > 0 && (
        <div className="flex items-center justify-center gap-6 py-4 flex-wrap border-b" style={{ borderColor: "var(--color-surface-border)" }}>
          {[
            { label: "Features Built",  value: totalBuilds,   icon: "ri-hammer-line" },
            { label: "Fixes Shipped",   value: totalFixes,    icon: "ri-bug-line" },
            { label: "Content Updates", value: totalContent,  icon: "ri-file-text-line" },
            { label: "Build Days",      value: uniqueDays,    icon: "ri-calendar-line" },
            ...(totalReverted > 0 ? [{ label: "Reverted", value: totalReverted, icon: "ri-arrow-go-back-line" }] : []),
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-2">
              <i className={`${s.icon} text-sm`} style={{ color: "var(--color-learn)" }} />
              <span className="font-black text-lg" style={{ color: "var(--color-ink)" }}>{s.value}</span>
              <span className="text-sm" style={{ color: "var(--color-ink-muted)" }}>{s.label}</span>
            </div>
          ))}
        </div>
      )}

      {/* ── Subscribe strip ── */}
      <div className="border-b max-w-4xl mx-auto px-6 py-4" style={{ borderColor: "var(--color-border)", background: "var(--color-surface-muted)" }}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 justify-between">
          <ChangelogSubscribeStrip />
          <a
            href="https://brphbpdwbluahdhyasjt.supabase.co/functions/v1/changelog-rss"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors flex-shrink-0"
            style={{ color: "var(--color-ink-muted)" }}
          >
            <i className="ri-rss-line" /> RSS Feed
          </a>
        </div>
      </div>

      {/* ── Filters ── */}
      <div className="max-w-4xl mx-auto px-6 py-6">
        <div className="flex flex-wrap gap-3 items-center">
          {/* Search */}
          <div className="flex items-center gap-2 bg-white border rounded-xl px-4 py-2.5 flex-1 min-w-[200px]" style={{ borderColor: "var(--color-surface-border)" }}>
            <i className="ri-search-line text-sm" style={{ color: "var(--color-ink-faint)" }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search changelog..."
              className="bg-transparent text-sm focus:outline-none flex-1 placeholder-[var(--color-ink-faint)]"
              style={{ color: "var(--color-ink)" }}
            />
            {search && (
              <button onClick={() => setSearch("")} className="cursor-pointer" style={{ color: "var(--color-ink-faint)" }}>
                <i className="ri-close-line text-sm" />
              </button>
            )}
          </div>

          {/* Status filter */}
          <div className="flex items-center gap-1 border rounded-xl p-1" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
            {(["active", "all", "reverted"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilterStatus(s)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap capitalize"
                style={filterStatus === s ? { backgroundColor: "var(--color-learn)", color: "white" } : { color: "var(--color-ink-muted)" }}
              >
                {s === "active" ? "Active" : s === "reverted" ? "Reverted" : "All"}
              </button>
            ))}
          </div>

          {/* Type filter pills */}
          <div className="flex items-center gap-1 border rounded-xl p-1 flex-wrap" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
            <button
              onClick={() => setFilterType("all")}
              className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
              style={filterType === "all" ? { backgroundColor: "var(--color-learn)", color: "white" } : { color: "var(--color-ink-muted)" }}
            >
              All
            </button>
            {(["build", "fix", "content", "refactor"] as EntryType[]).map((t) => {
              const cfg = TYPE_CONFIG[t];
              return (
                <button
                  key={t}
                  onClick={() => setFilterType(t)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap"
                  style={filterType === t ? { backgroundColor: "var(--color-learn)", color: "white" } : { color: "var(--color-ink-muted)" }}
                >
                  {cfg.label}
                </button>
              );
            })}
          </div>

          {filtered.length !== entries.length && (
            <span className="text-xs" style={{ color: "var(--color-ink-faint)" }}>{filtered.length} of {entries.length} entries</span>
          )}

          {/* Jump to month */}
          {sortedMonths.length > 1 && (
            <div className="relative" ref={jumpRef}>
              <button
                onClick={() => setJumpOpen((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl border bg-[var(--color-card)] text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors hover:bg-[var(--color-surface-muted)]"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                <i className="ri-calendar-line text-xs" />
                Jump to month
                {jumpOpen ? <i className="ri-arrow-up-s-line text-xs" /> : <i className="ri-arrow-down-s-line text-xs" />}
              </button>
              {jumpOpen && (
                <div
                  className="absolute right-0 top-full mt-1 z-50 bg-white border rounded-xl overflow-hidden"
                  style={{ borderColor: "var(--color-border)", minWidth: 180, maxHeight: 280, overflowY: "auto" }}
                >
                  {sortedMonths.map((key) => (
                    <button
                      key={key}
                      onClick={() => jumpToMonth(key)}
                      className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left text-xs font-semibold cursor-pointer transition-colors hover:bg-[var(--color-surface-alt)] whitespace-nowrap"
                      style={{ color: "var(--color-ink)" }}
                    >
                      <span>{formatMonthKey(key)}</span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)" }}>
                        {monthGroups[key].length}d
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Admin hint */}
        {isAdmin && (
          <div className="mt-3 flex items-center gap-2 text-xs" style={{ color: "var(--color-ink-faint)" }}>
            <i className="ri-shield-star-line" />
            Admin: expand any entry to mark it as reverted or restore it
          </div>
        )}
      </div>

      {/* ── Entries ── */}
      <div className="max-w-4xl mx-auto px-6 pb-20">
        {loading ? (
          <div className="flex items-center justify-center py-24">
            <i className="ri-loader-4-line text-3xl animate-spin" style={{ color: "var(--color-ink-faint)" }} />
          </div>
        ) : entries.length === 0 ? (
          <div className="text-center py-24">
            <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-5" style={{ background: "var(--color-surface-muted)" }}>
              <i className="ri-history-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
            </div>
            <p className="text-base font-semibold" style={{ color: "var(--color-ink-muted)" }}>No entries yet</p>
            <p className="text-sm mt-2" style={{ color: "var(--color-ink-faint)" }}>Changelog entries are written automatically during build sessions.</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-sm" style={{ color: "var(--color-ink-muted)" }}>No entries match your search</p>
            <button onClick={() => { setSearch(""); setFilterType("all"); setFilterStatus("active"); }} className="mt-3 text-xs cursor-pointer" style={{ color: "var(--color-learn)" }}>
              Clear filters
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-10">
            {sortedDates.map((date, dateIdx) => (
              <div key={date} ref={(el) => { monthRefs.current[date] = el; }}>
                {/* Date header */}
                <div className="flex items-center gap-4 mb-5">
                  <div className="flex flex-col">
                    <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--color-learn)" }}>{relativeDate(date)}</span>
                    <span className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{formatDate(date)}</span>
                  </div>
                  <div className="flex-1 h-px" style={{ background: "var(--color-border)" }} />
                  <span className="text-[10px] whitespace-nowrap" style={{ color: "var(--color-ink-faint)" }}>
                    {grouped[date].length} update{grouped[date].length !== 1 ? "s" : ""}
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  {grouped[date].map((entry) => (
                    <ChangelogCard
                      key={entry.id}
                      entry={entry}
                      isAdmin={isAdmin}
                      onRevert={setRevertTarget}
                      onUnrevert={handleUnrevert}
                    />
                  ))}
                </div>

                {dateIdx < sortedDates.length - 1 && (
                  <div className="mt-10 flex items-center gap-3">
                    <div className="flex-1 h-px" style={{ background: "var(--color-border)" }} />
                    <i className="ri-more-line text-xs" style={{ color: "var(--color-border)" }} />
                    <div className="flex-1 h-px" style={{ background: "var(--color-border)" }} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* ── Bottom CTA ── */}
        {!loading && entries.length > 0 && (
          <div className="mt-16 bg-white border rounded-2xl p-8 text-center" style={{ borderColor: "var(--color-surface-border)" }}>
            <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-4" style={{ background: "color-mix(in srgb, var(--color-learn) 0.1)" }}>
              <i className="ri-rocket-2-line text-xl" style={{ color: "var(--color-learn)" }} />
            </div>
            <h3 className="text-lg font-bold mb-2" style={{ color: "var(--color-ink)" }}>Want to see what&apos;s coming next?</h3>
            <p className="text-sm leading-relaxed mb-5 max-w-sm mx-auto" style={{ color: "var(--color-ink-muted)" }}>
              Check the public roadmap to see what&apos;s planned, in progress, and recently shipped.
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <Link
                to="/roadmap"
                className="flex items-center gap-2 text-white text-sm font-bold px-5 py-2.5 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                style={{ backgroundColor: "var(--color-learn)" }}
              >
                <i className="ri-map-2-line" />
                View Roadmap
              </Link>
              <Link
                to="/signup"
                className="flex items-center gap-2 border text-sm font-semibold px-5 py-2.5 rounded-full transition-colors cursor-pointer whitespace-nowrap"
                style={{ borderColor: "var(--color-border)", color: "var(--color-ink-muted)" }}
              >
                Get Early Access
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Sticky month indicator */}
      {stickyMonth && !loading && filtered.length > 0 && (
      <div
        className="fixed top-[72px] left-1/2 -translate-x-1/2 z-[200] pointer-events-none"
        style={{ width: "min(896px, 100vw)", padding: "0 24px" }}
      >
        <div
          className="flex items-center gap-2 px-4 py-2 rounded-full w-fit mx-auto mt-3 transition-all"
          style={{
            background: "rgba(28,43,30,0.88)",
            backdropFilter: "blur(8px)",
            border: "1px solid rgba(168,213,181,0.2)",
          }}
        >
          <i className="ri-calendar-line text-xs" style={{ color: "#a8d5b5" }} />
          <span className="text-xs font-bold text-white">{formatMonthKey(stickyMonth)}</span>
        </div>
      </div>
    )}
    </PageShell>
  );
}
