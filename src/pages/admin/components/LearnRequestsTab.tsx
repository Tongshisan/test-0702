import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

interface LearnRequest {
  id: string;
  user_id: string;
  page: string;
  page_label: string;
  request_text: string;
  status: "pending" | "approved" | "declined" | "implemented";
  admin_note: string | null;
  created_at: string;
  updated_at: string;
  profiles?: { display_name: string | null; email?: string };
}

interface FeedbackSummary {
  page: string;
  section_label: string;
  helpful_count: number;
  not_helpful_count: number;
  total: number;
  score: number;
}

const STATUS_STYLES = {
  pending: "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
  approved: "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]",
  declined: "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",
  implemented: "bg-[var(--color-info)]/15 text-[var(--color-info)] border-[var(--color-info)]/25",
};

export default function LearnRequestsTab() {
  const [activeView, setActiveView] = useState<"requests" | "feedback">("requests");
  const [requests, setRequests] = useState<LearnRequest[]>([]);
  const [feedback, setFeedback] = useState<FeedbackSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [adminNote, setAdminNote] = useState("");
  const [filterStatus, setFilterStatus] = useState<string>("pending");

  useEffect(() => {
    if (activeView === "requests") loadRequests();
    else loadFeedback();
  }, [activeView]);

  const loadRequests = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("learn_requests")
      .select("*, profiles(display_name)")
      .order("created_at", { ascending: false });
    setRequests((data as LearnRequest[]) ?? []);
    setLoading(false);
  };

  const loadFeedback = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("section_feedback")
      .select("page, section_label, helpful");
    if (data) {
      const map: Record<string, FeedbackSummary> = {};
      data.forEach((row: { page: string; section_label: string; helpful: boolean }) => {
        const key = `${row.page}::${row.section_label}`;
        if (!map[key]) map[key] = { page: row.page, section_label: row.section_label, helpful_count: 0, not_helpful_count: 0, total: 0, score: 0 };
        if (row.helpful) map[key].helpful_count++;
        else map[key].not_helpful_count++;
        map[key].total++;
      });
      const summaries = Object.values(map).map((s) => ({ ...s, score: s.total > 0 ? Math.round((s.helpful_count / s.total) * 100) : 0 }));
      summaries.sort((a, b) => a.score - b.score);
      setFeedback(summaries);
    }
    setLoading(false);
  };

  const updateStatus = async (id: string, status: string) => {
    setUpdatingId(id);
    await supabase.from("learn_requests").update({ status, admin_note: adminNote || null, updated_at: new Date().toISOString() }).eq("id", id);
    setRequests((prev) => prev.map((r) => r.id === id ? { ...r, status: status as LearnRequest["status"], admin_note: adminNote || null } : r));
    setExpandedId(null);
    setAdminNote("");
    setUpdatingId(null);
  };

  const filtered = requests.filter((r) => filterStatus === "all" || r.status === filterStatus);

  return (
    <div>
      {/* Sub-tabs */}
      <div className="flex gap-2 mb-6">
        {(["requests", "feedback"] as const).map((v) => (
          <button key={v} onClick={() => setActiveView(v)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer whitespace-nowrap ${activeView === v ? "bg-[#f97316] text-white" : "bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]"}`}>
            {v === "requests" ? "Content Requests" : "Section Feedback"}
          </button>
        ))}
      </div>

      {activeView === "requests" && (
        <>
          {/* Filter */}
          <div className="flex gap-2 mb-4 flex-wrap">
            {["all", "pending", "approved", "declined", "implemented"].map((s) => (
              <button key={s} onClick={() => setFilterStatus(s)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap capitalize ${filterStatus === s ? "bg-[#f97316]/20 border border-[#f97316]/40 text-[#f97316]" : "bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink-muted)]"}`}>
                {s}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16"><div className="w-6 h-6 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-white/30 text-sm">No {filterStatus !== "all" ? filterStatus : ""} requests</div>
          ) : (
            <div className="space-y-3">
              {filtered.map((req) => (
                <div key={req.id} className="bg-white/[0.03] border border-[var(--color-border)] rounded-xl overflow-hidden">
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="text-xs font-bold text-[#f97316]">{req.page_label}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border capitalize ${STATUS_STYLES[req.status]}`}>{req.status}</span>
                        </div>
                        <p className="text-sm text-[var(--color-ink)] leading-relaxed">{req.request_text}</p>
                        {req.admin_note && <p className="text-xs text-white/35 mt-1 italic">Note: {req.admin_note}</p>}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-[10px] text-white/25">{new Date(req.created_at).toLocaleDateString()}</p>
                        <p className="text-[10px] text-[var(--color-ink-faint)] mt-0.5">{req.profiles?.display_name ?? "User"}</p>
                      </div>
                    </div>
                    {req.status === "pending" && (
                      <button onClick={() => { setExpandedId(expandedId === req.id ? null : req.id); setAdminNote(""); }}
                        className="text-xs text-[#f97316] hover:text-[#ea580c] cursor-pointer mt-1">
                        {expandedId === req.id ? "Cancel" : "Review"}
                      </button>
                    )}
                  </div>
                  {expandedId === req.id && (
                    <div className="px-4 pb-4 border-t border-white/5 pt-3">
                      <textarea value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Optional note to user (will be visible in their profile)..."
                        rows={2} maxLength={300}
                        className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-white placeholder-white/20 focus:outline-none focus:border-[#f97316]/40 resize-none mb-3" />
                      <div className="flex gap-2">
                        {["approved", "declined", "implemented"].map((s) => (
                          <button key={s} onClick={() => updateStatus(req.id, s)} disabled={updatingId === req.id}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer capitalize disabled:opacity-50 whitespace-nowrap ${s === "approved" ? "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] text-[var(--color-success)]" : s === "declined" ? "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)] text-[var(--color-danger)]" : "bg-[var(--color-info)]/15 border border-[var(--color-info)]/30 text-[var(--color-info)]"}`}>
                            {updatingId === req.id ? "..." : `Mark ${s}`}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {activeView === "feedback" && (
        <>
          <p className="text-xs text-white/35 mb-4">Sections sorted by helpfulness score — lowest first. Low scores indicate content that needs improvement.</p>
          {loading ? (
            <div className="flex items-center justify-center py-16"><div className="w-6 h-6 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" /></div>
          ) : feedback.length === 0 ? (
            <div className="text-center py-16 text-white/30 text-sm">No feedback data yet</div>
          ) : (
            <div className="space-y-2">
              {feedback.map((f) => (
                <div key={`${f.page}-${f.section_label}`} className="bg-white/[0.03] border border-[var(--color-border)] rounded-xl p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[var(--color-ink)]">{f.section_label}</p>
                      <p className="text-[10px] text-white/30 capitalize">{f.page.replace(/-/g, " ")}</p>
                    </div>
                    <div className="flex items-center gap-4 flex-shrink-0">
                      <div className="flex items-center gap-1.5 text-xs text-[var(--color-success)]">
                        <i className="ri-thumb-up-line text-xs" />{f.helpful_count}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[var(--color-danger)]">
                        <i className="ri-thumb-down-line text-xs" />{f.not_helpful_count}
                      </div>
                      <div className={`text-sm font-bold w-12 text-right ${f.score >= 70 ? "text-[var(--color-success)]" : f.score >= 40 ? "text-[var(--color-warning)]" : "text-[var(--color-danger)]"}`}>
                        {f.score}%
                      </div>
                    </div>
                  </div>
                  <div className="mt-2 h-1.5 bg-white/8 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${f.score >= 70 ? "bg-[var(--color-success)]" : f.score >= 40 ? "bg-[var(--color-warning)]" : "bg-[var(--color-danger)]"}`} style={{ width: `${f.score}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
