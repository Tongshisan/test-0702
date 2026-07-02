/**
 * Light-themed wrapper for LearnRequestsTab — used inside Fact Check Hub.
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface LearnRequest {
  id: string;
  topic: string;
  description: string | null;
  status: "pending" | "in_progress" | "completed" | "declined";
  priority: "low" | "medium" | "high";
  submitter_email: string | null;
  admin_notes: string | null;
  created_at: string;
}

const STATUS_CFG: Record<string, { label: string; color: string; bg: string; border: string; icon: string }> = {
  pending:     { label: "Pending",     color: "#d97706", bg: "rgba(245,158,11,0.08)",  border: "rgba(245,158,11,0.2)",  icon: "ri-time-line" },
  in_progress: { label: "In Progress", color: "#f97316", bg: "rgba(249,115,22,0.08)",  border: "rgba(249,115,22,0.2)",  icon: "ri-loader-3-line" },
  completed:   { label: "Completed",   color: "#16a34a", bg: "rgba(34,197,94,0.08)",   border: "rgba(34,197,94,0.2)",   icon: "ri-checkbox-circle-line" },
  declined:    { label: "Declined",    color: "var(--color-ink-faint)", bg: "rgba(160,176,164,0.08)", border: "rgba(160,176,164,0.2)", icon: "ri-close-circle-line" },
};

const PRIORITY_CFG: Record<string, { label: string; color: string }> = {
  high:   { label: "High",   color: "#dc2626" },
  medium: { label: "Medium", color: "#d97706" },
  low:    { label: "Low",    color: "var(--color-ink-faint)" },
};

const border = "var(--color-border)";
const text = "var(--color-ink)";
const textMuted = "var(--color-ink-muted)";
const textFaint = "var(--color-ink-faint)";
const cardBg = "var(--color-card)";
const sidebarBg = "var(--color-surface-muted)";

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function LearnRequestsTabLight() {
  const { user } = useAuth();
  const [items, setItems] = useState<LearnRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("pending");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(null), 3000); };

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("learn_requests").select("*").order("created_at", { ascending: false });
    if (filterStatus !== "all") q = q.eq("status", filterStatus);
    const { data } = await q;
    setItems((data ?? []) as LearnRequest[]);
    setLoading(false);
  }, [filterStatus]);

  useEffect(() => { load(); }, [load]);

  const updateStatus = async (id: string, status: string) => {
    if (!user) return;
    setSaving(id);
    await supabase.from("learn_requests").update({
      status,
      admin_notes: notes[id] ?? null,
      updated_at: new Date().toISOString(),
    }).eq("id", id);
    setSaving(null);
    showToast(`Marked as ${STATUS_CFG[status]?.label ?? status}`);
    load();
  };

  const filtered = items.filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.topic?.toLowerCase().includes(q) ||
      item.description?.toLowerCase().includes(q) ||
      item.submitter_email?.toLowerCase().includes(q)
    );
  });

  const counts: Record<string, number> = {
    all: items.length,
    pending: items.filter((i) => i.status === "pending").length,
    in_progress: items.filter((i) => i.status === "in_progress").length,
    completed: items.filter((i) => i.status === "completed").length,
    declined: items.filter((i) => i.status === "declined").length,
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-extrabold" style={{ color: text }}>Content Requests</h2>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>User-submitted requests for new learning content</p>
        </div>
        <button onClick={load} disabled={loading} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-50" style={{ border: `1px solid ${border}`, color: textMuted, background: cardBg }}>
          <i className={`ri-refresh-line text-xs ${loading ? "animate-spin" : ""}`} />Refresh
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-xs" style={{ color: textFaint }} />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by topic, description, or email..."
          className="w-full pl-8 pr-3 py-2 rounded-xl text-sm focus:outline-none"
          style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
        />
        {search && (
          <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer" style={{ color: textFaint }}>
            <i className="ri-close-line text-xs" />
          </button>
        )}
      </div>

      {/* Status filters */}
      <div className="flex flex-wrap gap-1.5">
        {(["all", "pending", "in_progress", "completed", "declined"] as const).map((s) => {
          const cfg = s !== "all" ? STATUS_CFG[s] : null;
          const isActive = filterStatus === s;
          return (
            <button key={s} onClick={() => setFilterStatus(s)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
              style={isActive
                ? { background: cfg ? cfg.bg : "#f2ede6", border: `1px solid ${cfg ? cfg.border : border}`, color: cfg ? cfg.color : text }
                : { background: sidebarBg, border: `1px solid ${border}`, color: textFaint }}>
              {cfg && <i className={`${cfg.icon} text-[10px]`} />}
              {s === "all" ? "All" : cfg?.label ?? s}
              <span className="text-[9px] font-black px-1 rounded" style={{ background: "color-mix(in srgb, #000 6%, transparent)", color: textMuted }}>
                {counts[s] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      <p className="text-xs" style={{ color: textFaint }}>{filtered.length} request{filtered.length !== 1 ? "s" : ""}</p>

      {loading ? (
        <div className="flex flex-col gap-3">{[1,2,3].map((i) => <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: sidebarBg }} />)}</div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <i className="ri-lightbulb-line text-3xl mb-3" style={{ color: textFaint }} />
          <p className="text-sm font-semibold" style={{ color: textMuted }}>No requests match</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((item) => {
            const cfg = STATUS_CFG[item.status] ?? STATUS_CFG.pending;
            const priCfg = PRIORITY_CFG[item.priority] ?? PRIORITY_CFG.medium;
            const isExpanded = expandedId === item.id;
            return (
              <div key={item.id} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
                <button
                  onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer transition-colors"
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = sidebarBg; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                >
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: cfg.bg, border: `1px solid ${cfg.border}` }}>
                    <i className={`${cfg.icon} text-xs`} style={{ color: cfg.color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate mb-0.5" style={{ color: text }}>{item.topic}</p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: cfg.bg, color: cfg.color }}>{cfg.label}</span>
                      <span className="text-[9px] font-bold" style={{ color: priCfg.color }}>{priCfg.label} priority</span>
                      <span className="text-[9px]" style={{ color: textFaint }}>{timeAgo(item.created_at)}</span>
                    </div>
                  </div>
                  <i className={`ri-arrow-down-s-line text-sm flex-shrink-0 transition-transform ${isExpanded ? "rotate-180" : ""}`} style={{ color: textFaint }} />
                </button>

                {isExpanded && (
                  <div className="px-4 pb-4 pt-3 flex flex-col gap-3" style={{ borderTop: `1px solid ${border}` }}>
                    {item.description && (
                      <div className="rounded-lg p-3" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
                        <p className="text-xs leading-relaxed" style={{ color: textMuted }}>{item.description}</p>
                      </div>
                    )}
                    {item.submitter_email && (
                      <p className="text-[10px]" style={{ color: textFaint }}>From: {item.submitter_email}</p>
                    )}
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-wide block mb-1.5" style={{ color: textFaint }}>Admin notes</label>
                      <textarea
                        value={notes[item.id] ?? item.admin_notes ?? ""}
                        onChange={(e) => setNotes((p) => ({ ...p, [item.id]: e.target.value }))}
                        rows={2}
                        maxLength={500}
                        placeholder="Add notes..."
                        className="w-full rounded-xl px-3 py-2 text-xs resize-none focus:outline-none"
                        style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {(["in_progress", "completed", "declined"] as const).map((s) => {
                        const c = STATUS_CFG[s];
                        return (
                          <button key={s} onClick={() => updateStatus(item.id, s)} disabled={saving === item.id || item.status === s}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap transition-all"
                            style={{ background: c.bg, border: `1px solid ${c.border}`, color: c.color }}>
                            {saving === item.id ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className={`${c.icon} text-xs`} />}
                            {c.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]">
          <i className="ri-check-line" />{toast}
        </div>
      )}
    </div>
  );
}
