import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { useAccordion } from "@/hooks/useAccordion";

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;

interface BrandRequest {
  id: string;
  brand_name: string;
  category: string | null;
  reason: string | null;
  submitter_email: string | null;
  status: string;
  admin_notes: string | null;
  created_at: string;
}

export default function BrandRequestsTab() {
  const { showToast } = useToast();
  const [requests, setRequests] = useState<BrandRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [adminNotes, setAdminNotes] = useState<Record<string, string>>({});
  const [updating, setUpdating] = useState<string | null>(null);

  const STATUS_GROUPS = ["pending", "approved", "rejected"] as const;
  const accordion = useAccordion("admin-brand-requests-accordion", [...STATUS_GROUPS]);

  const grouped = useMemo(() => STATUS_GROUPS.reduce<Record<string, BrandRequest[]>>(
    (acc, s) => { acc[s] = requests.filter((r) => r.status === s); return acc; },
    { pending: [], approved: [], rejected: [] }
  ), [requests]);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("brand_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (!error && data) {
      setRequests(data as BrandRequest[]);
      const notes: Record<string, string> = {};
      (data as BrandRequest[]).forEach((r) => { notes[r.id] = r.admin_notes ?? ""; });
      setAdminNotes(notes);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadRequests(); }, [loadRequests]);

  const updateStatus = async (id: string, status: "approved" | "rejected") => {
    setUpdating(id);
    const req = requests.find((r) => r.id === id);
    const { error } = await supabase
      .from("brand_requests")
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
          body: JSON.stringify({ type: "brand_request_outcome", record: { submitter_email: email, brand_name: req?.brand_name, category: req?.category, outcome: status, notes: adminNotes[id] || null } }),
        }).catch(() => {});
      }
      showToast(`Request ${status}${email ? " · User notified" : ""}`, status === "approved" ? "success" : "info");
    }
    setUpdating(null);
  };

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  const STATUS_STYLES: Record<string, string> = {
    pending: "bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]",
    approved: "bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]",
    rejected: "bg-[color-mix(in_srgb,var(--color-danger)_15%,transparent)] text-[var(--color-danger)] border-[color-mix(in_srgb,var(--color-danger)_25%,transparent)]",
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Brand Requests</h2>
          <p className="text-white/35 text-sm mt-0.5">
            {requests.length} total
            {pendingCount > 0 && (
              <span className="ml-2 text-[var(--color-warning)] font-semibold">{pendingCount} pending</span>
            )}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" />
        </div>
      ) : requests.length === 0 ? (
        <div className="text-center py-16 bg-white/[0.02] border border-[var(--color-border)] border-dashed rounded-2xl">
          <div className="w-14 h-14 flex items-center justify-center bg-[var(--color-surface-alt)] rounded-2xl mx-auto mb-4">
            <i className="ri-building-line text-white/25 text-2xl" />
          </div>
          <p className="text-[var(--color-ink-muted)] font-medium">No brand requests</p>
          <p className="text-[var(--color-ink-faint)] text-sm mt-1">User brand requests will appear here</p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {STATUS_GROUPS.map((statusKey) => {
            const groupItems = grouped[statusKey];
            if (groupItems.length === 0) return null;
            const isOpen = accordion.isOpen(statusKey);
            const statusColor = statusKey === "pending" ? "#f59e0b" : statusKey === "approved" ? "#22c55e" : "#ef4444";
            const statusBg = statusKey === "pending" ? "rgba(245,158,11,0.08)" : statusKey === "approved" ? "rgba(34,197,94,0.08)" : "rgba(239,68,68,0.08)";
            const statusBorder = statusKey === "pending" ? "rgba(245,158,11,0.25)" : statusKey === "approved" ? "rgba(34,197,94,0.25)" : "rgba(239,68,68,0.25)";
            return (
              <div key={statusKey} ref={accordion.setGroupRef(statusKey)} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${isOpen ? statusBorder : "rgba(255,255,255,0.08)"}` }}>
                <button
                  onClick={() => accordion.toggle(statusKey)}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left cursor-pointer transition-colors"
                  style={{ background: isOpen ? statusBg : "rgba(255,255,255,0.02)" }}
                >
                  <i className={isOpen ? "ri-arrow-down-s-line text-sm" : "ri-arrow-right-s-line text-sm"} style={{ color: isOpen ? statusColor : "rgba(255,255,255,0.25)" }} />
                  <span className="text-xs font-black uppercase tracking-widest" style={{ color: isOpen ? statusColor : "rgba(255,255,255,0.6)" }}>{statusKey}</span>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: statusBg, border: `1px solid ${statusBorder}`, color: statusColor }}>
                    {groupItems.length}
                  </span>
                </button>
                {isOpen && (
                  <div className="flex flex-col gap-2 p-3" style={{ background: "#0d0d0d" }}>
                    {groupItems.map((req) => (
                      <div
                        key={req.id}
                        className={`bg-[var(--color-card)] border rounded-xl p-4 ${req.status === "pending" ? "border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]" : "border-[var(--color-border)]"}`}
                      >
                        <div className="flex items-start justify-between gap-4 mb-3">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <p className="text-sm font-bold text-white">{req.brand_name}</p>
                              <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full border ${STATUS_STYLES[req.status] ?? "bg-[var(--color-surface-alt)] text-white/30 border-[var(--color-border)]"}`}>
                                {req.status.toUpperCase()}
                              </span>
                              {req.category && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[var(--color-surface-alt)] text-white/30 border border-[var(--color-border)]">
                                  {req.category}
                                </span>
                              )}
                            </div>
                            {req.submitter_email && (
                              <p className="text-xs text-white/30">From: {req.submitter_email}</p>
                            )}
                            <p className="text-[10px] text-[var(--color-ink-faint)] mt-0.5">
                              {new Date(req.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" })}
                            </p>
                          </div>
                        </div>

                        {req.reason && (
                          <div className="bg-white/[0.03] border border-[var(--color-border)] rounded-lg p-3 mb-3">
                            <p className="text-[10px] text-white/30 uppercase tracking-wide mb-1">User&apos;s reason</p>
                            <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed">{req.reason}</p>
                          </div>
                        )}

                        {req.status === "pending" && (
                          <div className="space-y-3">
                            <div>
                              <label className="block text-[10px] text-white/30 uppercase tracking-wide mb-1.5">Admin Notes (optional)</label>
                              <textarea
                                value={adminNotes[req.id] ?? ""}
                                onChange={(e) => setAdminNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                                placeholder="Internal notes about this request..."
                                rows={2}
                                className="w-full bg-[var(--color-surface-alt)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-xs text-[var(--color-ink)] placeholder-[var(--color-ink-faint)] focus:outline-none focus:border-[#f97316]/50 resize-none"
                              />
                            </div>
                            <div className="flex gap-2">
                              <button
                                onClick={() => updateStatus(req.id, "rejected")}
                                disabled={updating === req.id}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] text-[var(--color-danger)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                <i className="ri-close-line" /> Reject
                              </button>
                              <button
                                onClick={() => updateStatus(req.id, "approved")}
                                disabled={updating === req.id}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-success)_25%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] text-[var(--color-success)] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                              >
                                {updating === req.id ? (
                                  <div className="w-3 h-3 border border-[color-mix(in_srgb,var(--color-success)_30%,transparent)] border-t-[var(--color-success)] rounded-full animate-spin" />
                                ) : (
                                  <i className="ri-check-line" />
                                )}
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
          })}
        </div>
      )}
    </div>
  );
}
