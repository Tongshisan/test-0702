import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

interface LoadRequest {
  id: string;
  load_name: string;
  load_type: "dc" | "ac";
  typical_watts: number | null;
  category: string | null;
  description: string | null;
  submitter_email: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
}

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
  approved: "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]",
  rejected: "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",
};

export default function LoadRequestsTab() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<LoadRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [updating, setUpdating] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("load_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) {
      setRequests(data as LoadRequest[]);
      const notes: Record<string, string> = {};
      (data as LoadRequest[]).forEach((r) => { notes[r.id] = r.admin_notes ?? ""; });
      setAdminNotes(notes);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadRequests(); }, [loadRequests]);

  const updateStatus = async (id: string, status: "approved" | "rejected") => {
    setUpdating(id);
    const req = requests.find((r) => r.id === id);
    const { error } = await supabase
      .from("load_requests")
      .update({ status, admin_notes: adminNotes[id] ?? null })
      .eq("id", id);
    if (error) {
      showToast("Update failed", "error");
    } else {
      setRequests((prev) => prev.map((r) => r.id === id ? { ...r, status, admin_notes: adminNotes[id] ?? null } : r));
      const email = req?.submitter_email;
      if (email) {
        fetch(`${SUPABASE_URL}/functions/v1/unified-notify`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${SUPABASE_ANON_KEY}` },
          body: JSON.stringify({ type: "load_request_outcome", record: { submitter_email: email, load_name: req?.load_name, load_type: req?.load_type, typical_watts: req?.typical_watts, outcome: status, notes: adminNotes[id] || null } }),
        }).catch(() => {});
      }
      showToast(`Request ${status}${email ? " · User notified" : ""}`, status === "approved" ? "success" : "info");
    }
    setUpdating(null);
  };

  const filtered = requests.filter((r) => {
    if (filterStatus !== "all" && r.status !== filterStatus) return false;
    if (filterType !== "all" && r.load_type !== filterType) return false;
    return true;
  });
  const pendingCount = requests.filter((r) => r.status === "pending").length;

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Load Requests</h2>
          <p className="text-white/35 text-sm mt-0.5">
            {requests.length} total
            {pendingCount > 0 && <span className="ml-2 text-[var(--color-warning)] font-semibold">{pendingCount} pending</span>}
          </p>
        </div>
        <div className="flex gap-2">
          <select value={filterType} onChange={(e) => setFilterType(e.target.value)}
            className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-xl px-3 py-2 text-sm text-[var(--color-ink)] focus:outline-none cursor-pointer">
            <option value="all">DC + AC</option>
            <option value="dc">DC only</option>
            <option value="ac">AC only</option>
          </select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-xl px-3 py-2 text-sm text-[var(--color-ink)] focus:outline-none cursor-pointer">
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-16 bg-white/[0.02] border border-[var(--color-border)] border-dashed rounded-2xl">
          <div className="w-14 h-14 flex items-center justify-center bg-[var(--color-surface-alt)] rounded-2xl mx-auto mb-4">
            <i className="ri-plug-line text-white/25 text-2xl" />
          </div>
          <p className="text-[var(--color-ink-muted)] font-medium">No load requests</p>
          <p className="text-[var(--color-ink-faint)] text-sm mt-1">User load suggestions will appear here</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((req) => (
            <div key={req.id} className={`bg-[var(--color-card)] border rounded-xl p-4 ${req.status === "pending" ? "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]" : "border-[var(--color-border)]"}`}>
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <p className="text-sm font-bold text-white">{req.load_name}</p>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${req.load_type === "dc" ? "bg-[#f97316]/15 text-[#f97316] border-[#f97316]/25" : "bg-[var(--color-info)]/15 text-[var(--color-info)] border-[var(--color-info)]/25"}`}>
                      {req.load_type.toUpperCase()}
                    </span>
                    <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${STATUS_STYLES[req.status] ?? "bg-[var(--color-surface-alt)] text-white/30 border-[var(--color-border)]"}`}>
                      {req.status.toUpperCase()}
                    </span>
                    {req.category && (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[var(--color-surface-alt)] text-white/30 border border-[var(--color-border)]">
                        {req.category}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 text-xs text-white/30">
                    {req.typical_watts && <span><span className="text-white/50 font-semibold">{req.typical_watts}W</span> typical</span>}
                    {req.submitter_email && <span>From: {req.submitter_email}</span>}
                  </div>
                  <p className="text-[10px] text-[var(--color-ink-faint)] mt-0.5">
                    {new Date(req.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                  </p>
                </div>
              </div>

              {req.description && (
                <div className="bg-white/[0.03] border border-[var(--color-border)] rounded-lg p-3 mb-3">
                  <p className="text-[10px] text-white/30 uppercase tracking-wide mb-1">User&apos;s notes</p>
                  <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">{req.description}</p>
                </div>
              )}

              {req.status === "pending" && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[10px] text-white/30 uppercase tracking-wide mb-1.5">Admin Notes (shown to user)</label>
                    <textarea
                      value={adminNotes[req.id] ?? ""}
                      onChange={(e) => setAdminNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                      placeholder="Optional response..."
                      rows={2}
                      className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[#f97316]/50 resize-none"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => updateStatus(req.id, "rejected")} disabled={updating === req.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap">
                      <i className="ri-close-line" /> Reject
                    </button>
                    <button onClick={() => updateStatus(req.id, "approved")} disabled={updating === req.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-success)_25%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap">
                      {updating === req.id
                        ? <div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] border-t-[var(--color-success)] rounded-full animate-spin" />
                        : <i className="ri-check-line" />}
                      Approve
                    </button>
                  </div>
                </div>
              )}

              {req.admin_notes && req.status !== "pending" && (
                <div className="bg-white/[0.02] border border-white/5 rounded-lg p-2.5 mt-2">
                  <p className="text-[10px] text-white/25 uppercase tracking-wide mb-1">Admin notes</p>
                  <p className="text-xs text-[var(--color-ink-muted)]">{req.admin_notes}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
