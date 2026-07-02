import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";

interface FeedbackRow {
  id: string;
  type: string;
  title: string | null;
  message: string;
  status: string;
  upvotes: number;
  context_page: string | null;
  context_product: string | null;
  field_name: string | null;
  reported_value: string | null;
  correct_value: string | null;
  source_url: string | null;
  submitter_email: string | null;
  admin_notes: string | null;
  created_at: string;
  resolved_at: string | null;
}

type FeedbackType = "all" | "bug" | "data" | "feature";

const TYPE_CONFIG: Record<string, { label: string; icon: string; color: string; bg: string; border: string }> = {
  bug:     { label: "Bug",        icon: "ri-bug-line",        color: "text-[var(--color-danger)]",     bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]",     border: "border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]"     },
  data:    { label: "Data Issue", icon: "ri-database-2-line", color: "text-[var(--color-warning)]",   bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]",   border: "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]"   },
  feature: { label: "Feature",    icon: "ri-lightbulb-line",  color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]" },
  general: { label: "General",    icon: "ri-chat-3-line",     color: "text-[var(--color-ink-muted)]",    bg: "bg-[var(--color-surface-alt)]",        border: "border-[var(--color-border)]"       },
};

const STATUS_OPTIONS = [
  { value: "pending",      label: "Pending",      color: "text-[var(--color-ink-muted)]"    },
  { value: "under-review", label: "Under Review", color: "text-[var(--color-warning)]"   },
  { value: "planned",      label: "Planned",      color: "text-[var(--color-success)]" },
  { value: "in-progress",  label: "In Progress",  color: "text-[#f97316]"   },
  { value: "shipped",      label: "Shipped",      color: "text-[var(--color-success)]" },
  { value: "declined",     label: "Declined",     color: "text-white/25"    },
  { value: "resolved",     label: "Resolved",     color: "text-white/25"    },
];

// ── Data Quality Panel ────────────────────────────────────────────────────────
interface ProductHotspot {
  name: string;
  count: number;
  types: string[];
}

function DataQualityPanel({ allItems }: { allItems: FeedbackRow[] }) {
  const [expanded, setExpanded] = useState(false);

  const hotspots = useMemo((): ProductHotspot[] => {
    const map = new Map<string, { count: number; types: Set<string> }>();
    allItems.forEach((item) => {
      const key = item.context_product ?? item.context_page ?? null;
      if (!key) return;
      const existing = map.get(key) ?? { count: 0, types: new Set<string>() };
      existing.count += 1;
      existing.types.add(item.type);
      map.set(key, existing);
    });
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, count: v.count, types: Array.from(v.types) }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [allItems]);

  const openCount  = allItems.filter(i => !["resolved", "shipped", "declined"].includes(i.status)).length;
  const dataCount  = allItems.filter(i => i.type === "data").length;
  const bugCount   = allItems.filter(i => i.type === "bug").length;
  const featCount  = allItems.filter(i => i.type === "feature").length;

  if (hotspots.length === 0 && allItems.length === 0) return null;

  return (
    <div className="mb-5 bg-[var(--color-surface-muted)] border border-[var(--color-border)] rounded-xl overflow-hidden">
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-white/2 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 flex items-center justify-center rounded-md bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15">
            <i className="ri-bar-chart-2-line text-[var(--color-warning)] text-xs" />
          </div>
          <span className="text-xs font-bold text-[var(--color-ink)]">Data Quality Overview</span>
          {openCount > 0 && (
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/15 border border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)] text-[var(--color-danger)]">
              {openCount} open
            </span>
          )}
        </div>
        <i className={`text-white/25 text-sm ${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
      </button>

      {expanded && (
        <div className="px-4 pb-4 border-t border-white/6 pt-4">
          {/* Summary stats */}
          <div className="grid grid-cols-4 gap-2 mb-4">
            {[
              { label: "Open",     value: openCount, color: "text-[var(--color-danger)]",     bg: "bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)]"     },
              { label: "Data",     value: dataCount, color: "text-[var(--color-warning)]",   bg: "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/8"   },
              { label: "Bugs",     value: bugCount,  color: "text-[var(--color-danger)]",     bg: "bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)]"     },
              { label: "Features", value: featCount, color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)]" },
            ].map(s => (
              <div key={s.label} className={`${s.bg} rounded-lg px-3 py-2 text-center border border-white/6`}>
                <p className={`text-base font-black ${s.color}`}>{s.value}</p>
                <p className="text-[9px] text-white/30 uppercase tracking-widest">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Most reported products */}
          {hotspots.length > 0 && (
            <>
              <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest mb-2">Most Reported Products / Pages</p>
              <div className="space-y-1.5">
                {hotspots.map((h, i) => {
                  const maxCount = hotspots[0]?.count ?? 1;
                  const pct = Math.round((h.count / maxCount) * 100);
                  return (
                    <div key={h.name} className="flex items-center gap-3">
                      <span className="text-[9px] text-[var(--color-ink-faint)] w-4 text-right flex-shrink-0">#{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <p className="text-[10px] text-[var(--color-ink-muted)] truncate font-medium">{h.name}</p>
                          <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                            {h.types.map(t => {
                              const cfg = TYPE_CONFIG[t];
                              return cfg ? (
                                <i key={t} className={`${cfg.icon} text-[9px] ${cfg.color}`} title={cfg.label} />
                              ) : null;
                            })}
                            <span className="text-[9px] font-bold text-[var(--color-ink-muted)] ml-1">{h.count}</span>
                          </div>
                        </div>
                        <div className="h-1 bg-white/6 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[var(--color-warning)]/50 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {hotspots.length === 0 && (
            <p className="text-xs text-white/25 text-center py-3">No product-level reports yet</p>
          )}
        </div>
      )}
    </div>
  );
}

// ── Email secrets reminder ────────────────────────────────────────────────────
function EmailSecretsReminder() {
  const [dismissed, setDismissed] = useState(() =>
    localStorage.getItem("feedback_email_reminder_dismissed") === "1"
  );

  if (dismissed) return null;

  return (
    <div className="mb-5 flex items-start gap-3 bg-[#f97316]/6 border border-[#f97316]/20 rounded-xl px-4 py-3">
      <div className="w-6 h-6 flex items-center justify-center rounded-md bg-[#f97316]/15 flex-shrink-0 mt-0.5">
        <i className="ri-mail-settings-line text-[#f97316] text-xs" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold text-[#f97316] mb-0.5">Email notifications not yet active</p>
        <p className="text-[10px] text-[var(--color-ink-muted)] leading-relaxed">
          Add <code className="text-[var(--color-ink-muted)] bg-white/8 px-1 rounded">RESEND_API_KEY</code> and{" "}
          <code className="text-[var(--color-ink-muted)] bg-white/8 px-1 rounded">ADMIN_EMAIL</code> to your Supabase edge function secrets to receive email alerts for every new feedback submission.
        </p>
      </div>
      <button
        onClick={() => { setDismissed(true); localStorage.setItem("feedback_email_reminder_dismissed", "1"); }}
        className="text-[var(--color-ink-faint)] hover:text-white/50 transition-colors cursor-pointer flex-shrink-0 mt-0.5"
        title="Dismiss"
      >
        <i className="ri-close-line text-sm" />
      </button>
    </div>
  );
}

// ── Feedback card ─────────────────────────────────────────────────────────────
function FeedbackCard({ item, onUpdate }: { item: FeedbackRow; onUpdate: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [status, setStatus] = useState(item.status);
  const [adminNotes, setAdminNotes] = useState(item.admin_notes ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [resolving, setResolving] = useState(false);

  const typeCfg = TYPE_CONFIG[item.type] ?? TYPE_CONFIG.general;
  const date = new Date(item.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
  const isOpen = !["resolved", "shipped", "declined"].includes(status);

  const handleSave = async () => {
    setSaving(true);
    const updates: Record<string, unknown> = { status, admin_notes: adminNotes || null };
    if (["resolved", "shipped", "declined"].includes(status) && !item.resolved_at) {
      updates.resolved_at = new Date().toISOString();
    }
    await supabase.from("feedback").update(updates).eq("id", item.id);
    setSaving(false);
    setSaved(true);
    setTimeout(() => { setSaved(false); onUpdate(); }, 1200);
  };

  // One-click resolve
  const handleQuickResolve = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setResolving(true);
    await supabase.from("feedback").update({
      status: "resolved",
      resolved_at: new Date().toISOString(),
    }).eq("id", item.id);
    setStatus("resolved");
    setResolving(false);
    onUpdate();
  };

  return (
    <div className={`bg-[var(--color-card)] border rounded-xl overflow-hidden transition-all ${typeCfg.border}`}>
      {/* Header row */}
      <button
        onClick={() => setExpanded(v => !v)}
        className="w-full flex items-start gap-3 px-4 py-3.5 text-left cursor-pointer hover:bg-white/2 transition-colors"
      >
        <div className={`w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5 ${typeCfg.bg} border ${typeCfg.border}`}>
          <i className={`${typeCfg.icon} text-xs ${typeCfg.color}`} />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span className={`text-[9px] font-bold uppercase tracking-widest ${typeCfg.color}`}>{typeCfg.label}</span>
            <span className={`text-[9px] px-1.5 py-0.5 rounded-full border ${
              STATUS_OPTIONS.find(s => s.value === status)?.color ?? "text-white/30"
            } bg-[var(--color-surface-alt)] border-[var(--color-border)]`}>
              {STATUS_OPTIONS.find(s => s.value === status)?.label ?? status}
            </span>
            {item.upvotes > 0 && (
              <span className="flex items-center gap-0.5 text-[9px] text-[var(--color-warning)]/70 font-bold">
                <i className="ri-arrow-up-s-line text-[10px]" />{item.upvotes}
              </span>
            )}
            <span className="text-[9px] text-[var(--color-ink-faint)] ml-auto">{date}</span>
          </div>
          <p className="text-xs font-semibold text-white truncate">
            {item.title ?? item.message.slice(0, 80)}
          </p>
          {item.submitter_email && (
            <p className="text-[9px] text-white/25 mt-0.5">{item.submitter_email}</p>
          )}
        </div>

        {/* Quick resolve button — only on open items */}
        {isOpen && (
          <button
            onClick={handleQuickResolve}
            disabled={resolving}
            title="Mark as resolved"
            className="flex-shrink-0 flex items-center gap-1 px-2 py-1 rounded-lg bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)] text-[9px] font-bold hover:bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/20 transition-all cursor-pointer whitespace-nowrap disabled:opacity-50 mt-0.5"
          >
            {resolving
              ? <div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] border-t-[var(--color-success)] rounded-full animate-spin" />
              : <i className="ri-check-double-line text-[10px]" />
            }
            <span className="hidden sm:inline">Resolve</span>
          </button>
        )}

        <i className={`text-white/25 text-sm flex-shrink-0 mt-1 ${expanded ? "ri-arrow-up-s-line" : "ri-arrow-down-s-line"}`} />
      </button>

      {/* Expanded detail */}
      {expanded && (
        <div className="px-4 pb-4 border-t border-white/6 pt-4 space-y-3">
          {/* Message */}
          <div>
            <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest mb-1.5">Message</p>
            <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed whitespace-pre-wrap bg-black/20 rounded-lg px-3 py-2.5 border border-white/6">
              {item.message}
            </p>
          </div>

          {/* Data issue specifics */}
          {item.type === "data" && (item.field_name || item.reported_value || item.correct_value) && (
            <div className="grid grid-cols-3 gap-2">
              {item.field_name && (
                <div className="bg-black/20 rounded-lg px-2.5 py-2 border border-white/6">
                  <p className="text-[8px] text-white/25 uppercase tracking-widest mb-1">Field</p>
                  <p className="text-[10px] text-[var(--color-ink-muted)] font-semibold">{item.field_name}</p>
                </div>
              )}
              {item.reported_value && (
                <div className="bg-[color-mix(in_srgb,var(--color-danger)_6%,transparent)] rounded-lg px-2.5 py-2 border border-[color-mix(in_srgb,var(--color-danger)_15%,transparent)]">
                  <p className="text-[8px] text-[var(--color-danger)]/50 uppercase tracking-widest mb-1">Shown (wrong)</p>
                  <p className="text-[10px] text-[var(--color-danger)]/80 font-semibold">{item.reported_value}</p>
                </div>
              )}
              {item.correct_value && (
                <div className="bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] rounded-lg px-2.5 py-2 border border-[color-mix(in_srgb,var(--color-success)_15%,transparent)]">
                  <p className="text-[8px] text-[var(--color-success)]/50 uppercase tracking-widest mb-1">Correct value</p>
                  <p className="text-[10px] text-[var(--color-success)]/80 font-semibold">{item.correct_value}</p>
                </div>
              )}
            </div>
          )}

          {/* Source URL */}
          {item.source_url && (
            <div>
              <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest mb-1">Source</p>
              <a href={item.source_url} target="_blank" rel="noopener noreferrer"
                className="text-[10px] text-[#f97316]/70 hover:text-[#f97316] underline break-all transition-colors">
                {item.source_url}
              </a>
            </div>
          )}

          {/* Context */}
          <div className="flex items-center gap-3 flex-wrap">
            {item.context_page && (
              <span className="flex items-center gap-1 text-[9px] text-white/25 bg-white/4 border border-[var(--color-border)] rounded-md px-2 py-1">
                <i className="ri-map-pin-line text-[8px]" /> {item.context_page}
              </span>
            )}
            {item.context_product && (
              <span className="flex items-center gap-1 text-[9px] text-white/25 bg-white/4 border border-[var(--color-border)] rounded-md px-2 py-1">
                <i className="ri-box-3-line text-[8px]" /> {item.context_product}
              </span>
            )}
            {item.resolved_at && (
              <span className="flex items-center gap-1 text-[9px] text-[var(--color-success)]/50 bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_15%,transparent)] rounded-md px-2 py-1">
                <i className="ri-check-double-line text-[8px]" />
                Resolved {new Date(item.resolved_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
              </span>
            )}
          </div>

          {/* Admin controls */}
          <div className="pt-2 border-t border-white/6 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest">Status</p>
              <select
                value={status}
                onChange={e => setStatus(e.target.value)}
                className="flex-1 bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--color-ink)] outline-none focus:border-[var(--color-border-light)] transition-colors cursor-pointer"
              >
                {STATUS_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div>
              <p className="text-[9px] font-bold text-white/25 uppercase tracking-widest mb-1.5">Admin notes (internal)</p>
              <textarea
                value={adminNotes}
                onChange={e => setAdminNotes(e.target.value)}
                rows={2}
                placeholder="Internal notes — not shown to users"
                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-2.5 py-1.5 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] outline-none focus:border-[var(--color-border-light)] transition-colors resize-none"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f97316]/15 border border-[#f97316]/30 text-[#f97316] text-xs font-bold hover:bg-[#f97316]/25 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                {saved
                  ? <><i className="ri-check-line" />Saved!</>
                  : saving
                    ? <><div className="w-3 h-3 border border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" />Saving...</>
                    : <><i className="ri-save-line" />Save changes</>
                }
              </button>
              {isOpen && (
                <button
                  onClick={handleQuickResolve}
                  disabled={resolving}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)] text-xs font-bold hover:bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/20 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <i className="ri-check-double-line text-xs" />
                  Mark resolved
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Main tab ──────────────────────────────────────────────────────────────────
export default function FeedbackTab() {
  const [items, setItems] = useState<FeedbackRow[]>([]);
  const [allItems, setAllItems] = useState<FeedbackRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState<FeedbackType>("all");
  const [statusFilter, setStatusFilter] = useState<string>("pending");
  const [search, setSearch] = useState("");
  const [sortMode, setSortMode] = useState<"newest" | "most_upvoted">("newest");

  // Fetch all items for the quality panel (unfiltered)
  const fetchAll = useCallback(async () => {
    const { data } = await supabase.from("feedback").select("*").order("created_at", { ascending: false });
    setAllItems((data ?? []) as FeedbackRow[]);
  }, []);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    let query = supabase.from("feedback").select("*").order("created_at", { ascending: false });
    if (typeFilter !== "all") query = query.eq("type", typeFilter);
    if (statusFilter !== "all") query = query.eq("status", statusFilter);
    const { data } = await query;
    setItems((data ?? []) as FeedbackRow[]);
    setLoading(false);
  }, [typeFilter, statusFilter]);

  useEffect(() => { fetchAll(); }, [fetchAll]);
  useEffect(() => { fetchItems(); }, [fetchItems]);

  const handleUpdate = useCallback(() => {
    fetchItems();
    fetchAll();
  }, [fetchItems, fetchAll]);

  const counts = {
    bug:     allItems.filter(i => i.type === "bug").length,
    data:    allItems.filter(i => i.type === "data").length,
    feature: allItems.filter(i => i.type === "feature").length,
  };

  const displayItems = items
    .filter((item) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        (item.message ?? "").toLowerCase().includes(s) ||
        (item.title ?? "").toLowerCase().includes(s) ||
        (item.submitter_email ?? "").toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      if (sortMode === "most_upvoted") return (b.upvotes ?? 0) - (a.upvotes ?? 0);
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h2 className="text-base font-bold text-white">Feedback &amp; Reports</h2>
          <p className="text-xs text-white/30 mt-0.5">Bug reports, data issues, and feature requests from users</p>
        </div>
        <a href="/roadmap" target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-success)_12%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)] text-xs font-semibold hover:bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/20 transition-all cursor-pointer whitespace-nowrap">
          <i className="ri-map-2-line text-[10px]" /> View public roadmap
        </a>
      </div>

      <EmailSecretsReminder />
      <DataQualityPanel allItems={allItems} />

      {/* Type filter */}
      <div className="flex items-center gap-2 mb-3 flex-wrap">
        {(["all", "bug", "data", "feature"] as FeedbackType[]).map(t => {
          const cfg = t !== "all" ? TYPE_CONFIG[t] : null;
          const count = t === "all" ? allItems.length : counts[t as keyof typeof counts];
          return (
            <button key={t} onClick={() => setTypeFilter(t)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${
                typeFilter === t
                  ? cfg ? `${cfg.bg} ${cfg.border} ${cfg.color}` : "bg-white/10 border-white/25 text-white"
                  : "bg-[var(--color-surface-alt)] border-[var(--color-border)] text-white/35 hover:text-[var(--color-ink-muted)]"
              }`}>
              {cfg && <i className={`${cfg.icon} text-[10px]`} />}
              {t === "all" ? "All" : TYPE_CONFIG[t].label}
              <span className="text-[9px] opacity-60">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Status filter */}
      <div className="flex items-center gap-2 mb-4 flex-wrap">
        <span className="text-[9px] text-white/25 uppercase tracking-widest font-bold">Status:</span>
        {[{ value: "all", label: "All" }, ...STATUS_OPTIONS].map(opt => (
          <button key={opt.value} onClick={() => setStatusFilter(opt.value)}
            className={`px-2.5 py-1 rounded-lg text-[10px] font-semibold border transition-all cursor-pointer whitespace-nowrap ${
              statusFilter === opt.value ? "bg-white/10 border-white/25 text-white" : "bg-[var(--color-surface-alt)] border-[var(--color-border)] text-white/30 hover:text-white/55"
            }`}>
            {opt.label}
          </button>
        ))}
      </div>

      {/* Search + Sort */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs text-white/30" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by message, title, or email..."
            className="w-full pl-8 pr-8 py-2 rounded-xl text-xs focus:outline-none bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:border-[var(--color-border-light)] transition-colors"
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-white/30 hover:text-[var(--color-ink-muted)]">
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>
        <select
          value={sortMode}
          onChange={(e) => setSortMode(e.target.value as typeof sortMode)}
          className="rounded-xl px-3 py-2 text-xs focus:outline-none cursor-pointer bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-[var(--color-ink-muted)]"
        >
          <option value="newest">Newest first</option>
          <option value="most_upvoted">Most upvoted first</option>
        </select>
      </div>

      {/* List */}
      {loading ? (
        <div className="flex items-center justify-center py-10">
          <div className="w-5 h-5 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin mr-3" />
          <span className="text-sm text-white/30">Loading...</span>
        </div>
      ) : displayItems.length === 0 ? (
        <div className="text-center py-10 bg-white/2 border border-white/6 rounded-xl">
          <i className="ri-inbox-line text-white/15 text-3xl mb-2 block" />
          <p className="text-sm text-white/30">
            {search ? `No feedback matching "${search}"` : "No feedback matching these filters"}
          </p>
          {search && (
            <button onClick={() => setSearch("")} className="mt-2 text-xs text-[#f97316]/70 hover:text-[#f97316] cursor-pointer">Clear search</button>
          )}
        </div>
      ) : (
        <>
          <p className="text-[10px] text-white/25 mb-3">
            {displayItems.length} item{displayItems.length !== 1 ? "s" : ""}
            {search && ` matching "${search}"`}
          </p>
          <div className="space-y-2">
            {displayItems.map(item => (
              <FeedbackCard key={item.id} item={item} onUpdate={handleUpdate} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
