import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

interface Review {
  id: string;
  field_label: string;
  status: string;
  current_value: string | null;
  corrected_value: string | null;
  reviewed_at: string | null;
  product?: { brand: string; model_name: string; category: string };
}

interface Props {
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}

export default function SpecReviewerHistory({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user } = useAuth();
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("product_spec_reviews")
      .select("id, field_label, status, current_value, corrected_value, reviewed_at, product:products(brand, model_name, category)")
      .eq("reviewer_id", user.id)
      .not("status", "eq", "pending")
      .order("reviewed_at", { ascending: false })
      .limit(60);
    setReviews((data ?? []) as Review[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const statusStyle = (s: string) => {
    if (s === "confirmed") return { bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_20%,transparent)]", color: "#16a34a", icon: "ri-check-line" };
    if (s === "corrected") return { bg: "bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)]", color: "#d97706", icon: "ri-pencil-line" };
    if (s === "disputed") return { bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]", color: "#dc2626", icon: "ri-close-line" };
    return { bg: "bg-gray-50", border: "border-gray-100", color: "#9ca3af", icon: "ri-skip-right-line" };
  };

  const total = reviews.length;
  const confirmed = reviews.filter((r) => r.status === "confirmed").length;
  const corrected = reviews.filter((r) => r.status === "corrected").length;

  return (
    <div className="flex flex-col gap-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { label: "Total reviewed", value: total, icon: "ri-list-check-3" },
          { label: "Confirmed correct", value: confirmed, icon: "ri-check-line" },
          { label: "Corrections found", value: corrected, icon: "ri-pencil-line" },
        ].map(({ label, value, icon }) => (
          <div key={label} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
            <div className="w-8 h-8 flex items-center justify-center rounded-lg mb-2" style={{ background: `${accent}12` }}>
              <i className={`${icon} text-sm`} style={{ color: accent }} />
            </div>
            <p className="text-xl font-black" style={{ color: text }}>{value}</p>
            <p className="text-xs" style={{ color: textMuted }}>{label}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="flex flex-col gap-2">{[1, 2, 3].map((i) => <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: sidebarBg }} />)}</div>
      ) : reviews.length === 0 ? (
        <div className="flex flex-col items-center py-14 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
          <i className="ri-history-line text-3xl mb-3" style={{ color: textFaint }} />
          <p className="font-semibold text-sm" style={{ color: textMuted }}>No history yet</p>
          <p className="text-xs mt-1" style={{ color: textFaint }}>Your completed spec reviews will appear here</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {reviews.map((r) => {
            const s = statusStyle(r.status);
            return (
              <div key={r.id} className="rounded-xl p-3 flex items-start gap-3" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <div className={`w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 border ${s.bg} ${s.border}`}>
                  <i className={`${s.icon} text-xs`} style={{ color: s.color }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold" style={{ color: text }}>
                    {r.product?.brand} {r.product?.model_name}
                    <span className="ml-2 font-normal" style={{ color: textMuted }}>— {r.field_label}</span>
                  </p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="text-[10px] font-mono" style={{ color: textFaint }}>{r.current_value ?? "empty"}</span>
                    {r.corrected_value && <><i className="ri-arrow-right-s-line text-[10px]" style={{ color: textFaint }} /><span className="text-[10px] font-mono font-bold" style={{ color: "#d97706" }}>{r.corrected_value}</span></>}
                  </div>
                </div>
                <div className="text-right flex-shrink-0">
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full capitalize border ${s.bg} ${s.border}`} style={{ color: s.color }}>{r.status}</span>
                  {r.reviewed_at && <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>{new Date(r.reviewed_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
