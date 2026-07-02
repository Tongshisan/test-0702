import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { awardPoints } from "@/lib/communityPoints";

const bg = "#f8f6f1";
const border = "#e0dbd0";
const text = "#1c2b1e";
const textMuted = "#6b7c6e";
const textFaint = "#a0b0a4";
const cardBg = "#ffffff";
const accent = "#2d6a4f";

interface ApprovalItem {
  id: string;
  type: "spec" | "fact";
  title: string;
  description: string;
  suggested_value: string;
  current_value: string | null;
  source_url: string | null;
  created_at: string;
  reporter_name: string | null;
  peer_reviews: number;
  avg_score: number | null;
}

export default function GuardianApprovalsPage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<ApprovalItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState<string | null>(null);
  const [approvalNote, setApprovalNote] = useState("");

  const userPoints = (profile as { community_points_total?: number } | null)?.community_points_total ?? 0;
  const isGuardian = userPoints >= 1000;

  useEffect(() => {
    if (!user) { navigate("/"); return; }
    if (!isGuardian) { navigate("/profile?tab=reputation"); return; }

    const fetchItems = async () => {
      setLoading(true);
      const [specs, facts] = await Promise.all([
        supabase
          .from("product_spec_reviews")
          .select("id, product_name, field_name, current_value, suggested_value, source_url, created_at, reported_by, review_count")
          .eq("status", "pending")
          .gte("review_count", 1)
          .order("review_count", { ascending: false })
          .limit(15),
        supabase
          .from("fact_checks")
          .select("id, page_label, flagged_text, suggested_correction, source_url, created_at, user_id, duplicate_count")
          .eq("status", "pending")
          .gte("duplicate_count", 1)
          .order("duplicate_count", { ascending: false })
          .limit(15),
      ]);

      const reporterIds = [
        ...new Set([
          ...(specs.data ?? []).map((s) => s.reported_by).filter(Boolean),
          ...(facts.data ?? []).map((f) => f.user_id).filter(Boolean),
        ]),
      ];

      const { data: names } = reporterIds.length > 0
        ? await supabase.from("profiles").select("id, display_name").in("id", reporterIds)
        : { data: [] };

      const nameMap = new Map<string, string>();
      (names ?? []).forEach((n) => nameMap.set(n.id, n.display_name ?? "Anonymous"));

      const mapped: ApprovalItem[] = [
        ...(specs.data ?? []).map((s) => ({
          id: s.id,
          type: "spec" as const,
          title: `${s.product_name} · ${s.field_name}`,
          description: `Current: ${s.current_value ?? "N/A"}`,
          suggested_value: s.suggested_value,
          current_value: s.current_value,
          source_url: s.source_url,
          created_at: s.created_at,
          reporter_name: nameMap.get(s.reported_by) ?? "Anonymous",
          peer_reviews: s.review_count ?? 0,
          avg_score: null,
        })),
        ...(facts.data ?? []).map((f) => ({
          id: f.id,
          type: "fact" as const,
          title: f.page_label,
          description: `Flagged: ${f.flagged_text.slice(0, 80)}...`,
          suggested_value: f.suggested_correction,
          current_value: null,
          source_url: f.source_url,
          created_at: f.created_at,
          reporter_name: nameMap.get(f.user_id) ?? "Anonymous",
          peer_reviews: f.duplicate_count ?? 0,
          avg_score: null,
        })),
      ];

      setItems(mapped);
      setLoading(false);
    };
    fetchItems();
  }, [user, isGuardian, navigate]);

  const handleApprove = async (itemId: string, type: "spec" | "fact") => {
    if (!user) return;
    setApproving(itemId);

    const table = type === "spec" ? "product_spec_reviews" : "fact_checks";
    const { error } = await supabase
      .from(table)
      .update({
        status: "approved",
        reviewer_id: user.id,
        reviewer_note: approvalNote.trim() || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", itemId);

    if (error) {
      showToast("Failed to approve", "error");
      setApproving(null);
      return;
    }

    const { data: original } = await supabase
      .from(table)
      .select("reported_by, user_id")
      .eq("id", itemId)
      .maybeSingle();
    const reporterId = original?.reported_by ?? original?.user_id;
    if (reporterId) {
      await awardPoints(reporterId, "CORRECTION_APPROVED", itemId, "question", "Guardian-approved correction");
    }

    setItems((prev) => prev.filter((i) => i.id !== itemId));
    setApprovalNote("");
    setApproving(null);
    showToast("Approved · Reporter awarded +50 pts", "success");
  };

  if (!isGuardian) {
    return (
      <div style={{ background: bg }}>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "#22c55e12" }}>
              <i className="ri-shield-user-line text-2xl" style={{ color: "var(--color-success)" }} />
            </div>
            <p className="text-lg font-bold mb-2" style={{ color: text }}>Guardian Access Required</p>
            <p className="text-sm mb-4" style={{ color: textMuted }}>Approval workflow unlocks at 1000+ reputation points.</p>
            <button
              onClick={() => navigate("/report-issue")}
              className="px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: accent }}
            >
              Submit Reports to Earn Points
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: bg, color: text }}>
      <div className="max-w-4xl mx-auto px-6 py-12">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 flex items-center justify-center rounded-2xl" style={{ background: "#22c55e12", border: "1px solid #22c55e25" }}>
            <i className="ri-shield-check-line text-lg" style={{ color: "var(--color-success)" }} />
          </div>
          <div>
            <h1 className="text-2xl font-black" style={{ color: text }}>Guardian Approvals</h1>
            <p className="text-sm" style={{ color: textMuted }}>Fast-track peer-reviewed corrections · Approve with one click</p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: textFaint }} />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl p-12 text-center" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "#22c55e10" }}>
              <i className="ri-check-double-line text-2xl" style={{ color: "var(--color-success)" }} />
            </div>
            <p className="text-base font-bold mb-1" style={{ color: text }}>Nothing to approve</p>
            <p className="text-sm" style={{ color: textMuted }}>All peer-reviewed items are either approved or need more reviews first.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {items.map((item) => (
              <div key={item.id} className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "#22c55e10" }}>
                    <i className={`${item.type === "spec" ? "ri-database-2-line" : "ri-check-double-line"} text-sm`} style={{ color: "var(--color-success)" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold" style={{ color: text }}>{item.title}</p>
                    <p className="text-xs mt-0.5" style={{ color: textMuted }}>{item.description}</p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className="text-[10px]" style={{ color: textFaint }}>By {item.reporter_name}</span>
                      <span className="text-[10px]" style={{ color: textFaint }}>·</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#06b6d412", color: "#06b6d4" }}>
                        {item.peer_reviews} peer review{item.peer_reviews !== 1 ? "s" : ""}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl p-3 mb-3" style={{ background: "#f0ece4", border: `1px solid ${border}` }}>
                  <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: textFaint }}>Suggested correction</p>
                  <p className="text-sm font-semibold" style={{ color: text }}>{item.suggested_value}</p>
                  {item.source_url && (
                    <a href={item.source_url} target="_blank" rel="noopener noreferrer" className="text-xs flex items-center gap-1 mt-1 cursor-pointer" style={{ color: accent }}>
                      <i className="ri-external-link-line text-[10px]" /> Source
                    </a>
                  )}
                </div>

                {approving === item.id ? (
                  <div className="flex flex-col gap-3">
                    <textarea
                      value={approvalNote}
                      onChange={(e) => setApprovalNote(e.target.value)}
                      placeholder="Optional approval note..."
                      rows={2}
                      maxLength={300}
                      className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none resize-none"
                      style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => { setApproving(null); setApprovalNote(""); }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                        style={{ border: `1px solid ${border}`, color: textMuted }}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleApprove(item.id, item.type)}
                        className="flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                        style={{ background: "var(--color-success)" }}
                      >
                        <i className="ri-check-line" />Approve &amp; Award
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setApproving(item.id)}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                      style={{ background: "var(--color-success)" }}
                    >
                      <i className="ri-check-line" />Approve
                    </button>
                    <span className="text-[10px]" style={{ color: textFaint }}>Reporter gets +50 pts on approval</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}