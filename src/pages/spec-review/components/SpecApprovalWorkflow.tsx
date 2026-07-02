import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface SpecApproval {
  id: string;
  spec_review_id: string;
  approver_id: string;
  approver_name: string | null;
  approval_status: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface PendingSpec {
  id: string;
  product_name: string;
  field_name: string;
  current_value: string | null;
  status: string;
}

interface Props {
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
}

export default function SpecApprovalWorkflow({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user, profile } = useAuth();
  const [pendingSpecs, setPendingSpecs] = useState<PendingSpec[]>([]);
  const [approvals, setApprovals] = useState<SpecApproval[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [approvalNotes, setApprovalNotes] = useState("");
  const isAdmin = profile?.role === "admin";
  const isSR = (profile?.roles ?? []).includes("spec_reviewer") || isAdmin;

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [{ data: specData }, { data: approvalData }] = await Promise.all([
      supabase.from("product_spec_reviews").select("id, product_name, field_name, current_value, status").eq("status", "pending").limit(50),
      supabase.from("spec_approvals").select("*").order("created_at", { ascending: false }).limit(100),
    ]);
    if (specData) setPendingSpecs(specData as PendingSpec[]);
    if (approvalData) setApprovals(approvalData as SpecApproval[]);
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleApprove = async (specId: string, status: "approved" | "rejected") => {
    if (!user) return;
    setApprovingId(specId);
    const { error } = await supabase.from("spec_approvals").insert({
      spec_review_id: specId,
      approver_id: user.id,
      approver_name: profile?.display_name ?? user.email?.split("@")[0],
      approval_status: status,
      notes: approvalNotes.trim() || null,
    });
    if (error) { setToast("Failed to submit approval"); setTimeout(() => setToast(null), 3000); setApprovingId(null); return; }

    // Update spec review status if approved
    if (status === "approved") {
      await supabase.from("product_spec_reviews").update({ status: "confirmed", updated_at: new Date().toISOString() }).eq("id", specId);
    }

    setApprovalNotes("");
    setApprovingId(null);
    fetchData();
    setToast(status === "approved" ? "Spec approved!" : "Spec rejected");
    setTimeout(() => setToast(null), 3000);
  };

  const myApprovals = approvals.filter((a) => a.approver_id === user?.id);
  const pendingForMe = pendingSpecs.filter((s) => !approvals.some((a) => a.spec_review_id === s.id && a.approver_id === user?.id));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h2 className="text-lg font-extrabold" style={{ color: text }}>Approval Workflow</h2>
        <p className="text-xs mt-0.5" style={{ color: textMuted }}>Review and approve pending specification changes</p>
      </div>

      {/* Pending for me */}
      <div>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>Pending Your Approval ({pendingForMe.length})</p>
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
          </div>
        ) : pendingForMe.length === 0 ? (
          <div className="rounded-xl p-4 text-center" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <i className="ri-check-double-line text-lg mb-1" style={{ color: "var(--color-success)" }} />
            <p className="text-xs font-semibold" style={{ color: textMuted }}>All caught up — nothing pending your approval</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {pendingForMe.map((s) => {
              const isApproving = approvingId === s.id;
              return (
                <div key={s.id} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold" style={{ color: text }}>{s.product_name}</p>
                      <p className="text-[10px] font-bold uppercase tracking-wider mt-0.5" style={{ color: textFaint }}>{s.field_name}</p>
                      {s.current_value && <p className="text-xs mt-1" style={{ color: textMuted }}>{s.current_value}</p>}
                    </div>
                    <span className="text-[9px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "rgba(234,179,8,0.1)", color: "#92400e", border: "1px solid rgba(234,179,8,0.25)" }}>Pending</span>
                  </div>
                  {isApproving ? (
                    <div className="flex flex-col gap-2 mt-3">
                      <textarea value={approvalNotes} onChange={(e) => setApprovalNotes(e.target.value)} placeholder="Approval notes (optional)..." rows={2} maxLength={200} className="w-full rounded-lg px-3 py-2 text-xs resize-none focus:outline-none" style={{ border: `1px solid ${border}`, color: text, background: "#f8f6f1" }} />
                      <div className="flex items-center gap-2">
                        <button onClick={() => handleApprove(s.id, "approved")} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[var(--color-success)] hover:bg-[color-mix(in_srgb,var(--color-success)_80%,transparent)] cursor-pointer whitespace-nowrap">
                          <i className="ri-check-line text-xs" />Approve
                        </button>
                        <button onClick={() => handleApprove(s.id, "rejected")} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[var(--color-danger)] hover:bg-[color-mix(in_srgb,var(--color-danger)_80%,transparent)] cursor-pointer whitespace-nowrap">
                          <i className="ri-close-line text-xs" />Reject
                        </button>
                        <button onClick={() => setApprovingId(null)} className="px-3 py-2 rounded-xl text-xs cursor-pointer whitespace-nowrap" style={{ color: textFaint }}>Cancel</button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 mt-3">
                      <button onClick={() => setApprovingId(s.id)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: accent }}>
                        <i className="ri-shield-check-line text-xs" />Review
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* My approval history */}
      {myApprovals.length > 0 && (
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: textFaint }}>My Approval History</p>
          <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
            <div className="px-4 py-2 flex items-center gap-3" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
              <span className="text-[10px] font-bold flex-1" style={{ color: textFaint }}>Spec</span>
              <span className="text-[10px] font-bold w-20 text-center" style={{ color: textFaint }}>Status</span>
              <span className="text-[10px] font-bold w-24 text-right" style={{ color: textFaint }}>Date</span>
            </div>
            <div className="divide-y" style={{ borderColor: border }}>
              {myApprovals.map((a) => (
                <div key={a.id} className="flex items-center gap-3 px-4 py-2.5">
                  <span className="text-xs flex-1 truncate" style={{ color: text }}>Spec #{a.spec_review_id.slice(0, 8)}</span>
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full w-20 text-center flex-shrink-0"
                    style={a.approval_status === "approved"
                      ? { background: "rgba(34,197,94,0.1)", color: "#15803d", border: "1px solid rgba(34,197,94,0.25)" }
                      : { background: "rgba(239,68,68,0.1)", color: "#dc2626", border: "1px solid rgba(239,68,68,0.25)" }
                    }>
                    {a.approval_status}
                  </span>
                  <span className="text-[10px] w-24 text-right flex-shrink-0" style={{ color: textFaint }}>
                    {new Date(a.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 text-xs font-bold px-4 py-2.5 rounded-xl border bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)] border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] text-[var(--color-success)]">
          <i className="ri-check-line" />{toast}
        </div>
      )}
    </div>
  );
}