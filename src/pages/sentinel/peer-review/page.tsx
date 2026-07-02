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

interface ReviewableItem {
  id: string;
  type: "spec" | "fact";
  title: string;
  description: string;
  suggested_value: string;
  current_value: string | null;
  source_url: string | null;
  created_at: string;
  reporter_name: string | null;
}

export default function PeerReviewPage() {
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<ReviewableItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [reviewVerdict, setReviewVerdict] = useState<"approve" | "reject" | null>(null);

  const userPoints = (profile as { community_points_total?: number } | null)?.community_points_total ?? 0;
  const isSleuth = userPoints >= 500;

  useEffect(() => {
    if (!user) { navigate("/"); return; }
    if (!isSleuth) { navigate("/profile?tab=reputation"); return; }

    const fetchItems = async () => {
      setLoading(true);
      const [specs, facts] = await Promise.all([
        supabase
          .from("product_spec_reviews")
          .select("id, product_name, field_name, current_value, suggested_value, source_url, created_at, reported_by")
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(10),
        supabase
          .from("fact_checks")
          .select("id, page_label, flagged_text, suggested_correction, source_url, created_at, user_id")
          .eq("status", "pending")
          .order("created_at", { ascending: false })
          .limit(10),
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

      const mapped: ReviewableItem[] = [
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
        })),
      ];

      setItems(mapped);
      setLoading(false);
    };
    fetchItems();
  }, [user, isSleuth, navigate]);

  const handleReview = async (itemId: string, type: "spec" | "fact") => {
    if (!reviewVerdict || !user) return;
    setReviewing(itemId);

    const table = type === "spec" ? "product_spec_reviews" : "fact_checks";
    const { error } = await supabase
      .from(table)
      .update({
        status: reviewVerdict === "approve" ? "approved" : "rejected",
        reviewer_id: user.id,
        reviewer_note: reviewNote.trim() || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", itemId);

    if (error) {
      showToast("Failed to submit review", "error");
      setReviewing(null);
      return;
    }

    await awardPoints(user.id, "PEER_REVIEW", itemId, "question", `Peer review: ${type} #${itemId.slice(0, 8)}`);

    if (reviewVerdict === "approve") {
      const item = items.find((i) => i.id === itemId);
      if (item) {
        const { data: original } = await supabase
          .from(table)
          .select("reported_by, user_id")
          .eq("id", itemId)
          .maybeSingle();
        const reporterId = original?.reported_by ?? original?.user_id;
        if (reporterId) {
          await awardPoints(reporterId, "CORRECTION_APPROVED", itemId, "question", `Correction approved: ${item.title}`);
        }
      }
    }

    setItems((prev) => prev.filter((i) => i.id !== itemId));
    setReviewNote("");
    setReviewVerdict(null);
    setReviewing(null);
    showToast(`Review ${reviewVerdict === "approve" ? "approved" : "rejected"} · +15 pts`, "success");
  };

  if (!isSleuth) {
    return (
      <div style={{ background: bg }}>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: `${accent}12` }}>
              <i className="ri-lock-line text-2xl" style={{ color: accent }} />
            </div>
            <p className="text-lg font-bold mb-2" style={{ color: text }}>Sleuth Access Required</p>
            <p className="text-sm mb-4" style={{ color: textMuted }}>Peer review unlocks at 500+ reputation points.</p>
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
          <div className="w-10 h-10 flex items-center justify-center rounded-2xl" style={{ background: "#06b6d412", border: "1px solid #06b6d425" }}>
            <i className="ri-search-eye-line text-lg" style={{ color: "#06b6d4" }} />
          </div>
          <div>
            <h1 className="text-2xl font-black" style={{ color: text }}>Peer Review</h1>
            <p className="text-sm" style={{ color: textMuted }}>Review and verify community submissions · +15 pts per review</p>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <i className="ri-loader-4-line text-2xl animate-spin" style={{ color: textFaint }} />
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl p-12 text-center" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: `${accent}10` }}>
              <i className="ri-check-double-line text-2xl" style={{ color: accent }} />
            </div>
            <p className="text-base font-bold mb-1" style={{ color: text }}>All caught up!</p>
            <p className="text-sm" style={{ color: textMuted }}>No pending submissions need review right now. Check back later.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {items.map((item) => (
              <div key={item.id} className="rounded-2xl p-5" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${accent}10` }}>
                    <i className={`${item.type === "spec" ? "ri-database-2-line" : "ri-check-double-line"} text-sm`} style={{ color: accent }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold" style={{ color: text }}>{item.title}</p>
                    <p className="text-xs mt-0.5" style={{ color: textMuted }}>{item.description}</p>
                    <p className="text-xs mt-1" style={{ color: textFaint }}>Reported by {item.reporter_name} · {new Date(item.created_at).toLocaleDateString("en-AU", { month: "short", day: "numeric" })}</p>
                  </div>
                </div>

                <div className="rounded-xl p-3 mb-4" style={{ background: "#f0ece4", border: `1px solid ${border}` }}>
                  <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: textFaint }}>Suggested correction</p>
                  <p className="text-sm font-semibold" style={{ color: text }}>{item.suggested_value}</p>
                  {item.source_url && (
                    <a href={item.source_url} target="_blank" rel="noopener noreferrer" className="text-xs flex items-center gap-1 mt-1 cursor-pointer" style={{ color: accent }}>
                      <i className="ri-external-link-line text-[10px]" /> Source
                    </a>
                  )}
                </div>

                {reviewing === item.id ? (
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => setReviewVerdict("approve")}
                        className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                        style={reviewVerdict === "approve" ? { background: "var(--color-success)", color: "#fff" } : { background: "#f0ece4", color: textMuted, border: `1px solid ${border}` }}
                      >
                        <i className="ri-check-line mr-1" />Approve
                      </button>
                      <button
                        onClick={() => setReviewVerdict("reject")}
                        className="flex-1 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                        style={reviewVerdict === "reject" ? { background: "#ef4444", color: "#fff" } : { background: "#f0ece4", color: textMuted, border: `1px solid ${border}` }}
                      >
                        <i className="ri-close-line mr-1" />Reject
                      </button>
                    </div>
                    <textarea
                      value={reviewNote}
                      onChange={(e) => setReviewNote(e.target.value)}
                      placeholder="Optional review note..."
                      rows={2}
                      maxLength={300}
                      className="w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none resize-none"
                      style={{ background: "#f8f6f1", border: `1px solid ${border}`, color: text }}
                    />
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => { setReviewing(null); setReviewVerdict(null); setReviewNote(""); }}
                        className="px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                        style={{ border: `1px solid ${border}`, color: textMuted }}
                      >
                        Cancel
                      </button>
                      <button
                        onClick={() => handleReview(item.id, item.type)}
                        disabled={!reviewVerdict}
                        className="px-5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-40"
                        style={{ background: accent }}
                      >
                        Submit Review
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={() => setReviewing(item.id)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={{ background: `${accent}10`, border: `1px solid ${accent}20`, color: accent }}
                  >
                    <i className="ri-search-eye-line" />Review This
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}