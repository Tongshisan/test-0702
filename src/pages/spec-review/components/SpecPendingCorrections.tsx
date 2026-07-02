/**
 * SpecPendingCorrections — shows corrections awaiting a 2nd reviewer's agreement.
 * When a 2nd reviewer agrees, the value is automatically written to the products table.
 * Admins can also force-apply or reject.
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface PendingCorrection {
  id: string;
  product_id: string;
  field_name: string;
  field_label: string;
  old_value: string | null;
  proposed_value: string;
  first_reviewer_id: string | null;
  first_reviewer_name: string | null;
  first_source_url: string | null;
  first_reviewer_note: string | null;
  second_reviewer_id: string | null;
  status: string;
  created_at: string;
  product?: { brand: string; model_name: string; category: string; image_url: string | null };
}

interface Props {
  accent: string; border: string; text: string; textMuted: string; textFaint: string; cardBg: string; sidebarBg: string;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3600000);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function SpecPendingCorrections({ accent, border, text, textMuted, textFaint, cardBg, sidebarBg }: Props) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<PendingCorrection[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<string | null>(null);
  const [sourceUrls, setSourceUrls] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});

  const isAdmin = profile?.role === "admin";

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("spec_pending_corrections")
      .select("*, product:products(brand, model_name, category, image_url)")
      .eq("status", "awaiting_second")
      .order("created_at", { ascending: true })
      .limit(50);
    setItems((data ?? []) as PendingCorrection[]);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const applyToProduct = async (item: PendingCorrection) => {
    // Write the corrected value to the products table
    const update: Record<string, unknown> = {
      [item.field_name]: item.proposed_value,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from("products").update(update).eq("id", item.product_id);
    if (error) {
      showToast("Could not apply to products table — field may not exist directly", "error");
      return false;
    }
    // Log to audit
    await supabase.from("spec_review_audit").insert({
      product_id: item.product_id,
      field_name: item.field_name,
      field_label: item.field_label,
      old_value: item.old_value,
      new_value: item.proposed_value,
      action: "applied_to_product",
      reviewer_id: user?.id,
      reviewer_name: profile?.display_name ?? user?.email?.split("@")[0],
      consensus_count: 2,
    });
    return true;
  };

  const agreeWithCorrection = async (item: PendingCorrection) => {
    if (!user) return;
    if (item.first_reviewer_id === user.id) {
      showToast("You submitted this correction — a different reviewer must confirm it", "error");
      return;
    }
    const sourceUrl = sourceUrls[item.id]?.trim();
    if (!sourceUrl) {
      showToast("Please provide your source URL to confirm", "error");
      return;
    }
    setActing(item.id);

    // Mark as agreed
    await supabase.from("spec_pending_corrections").update({
      status: "agreed",
      second_reviewer_id: user.id,
      second_reviewer_name: profile?.display_name ?? user.email?.split("@")[0],
      second_source_url: sourceUrl,
      second_reviewer_note: notes[item.id] ?? null,
      updated_at: new Date().toISOString(),
    }).eq("id", item.id);

    // Apply to products table
    const applied = await applyToProduct(item);

    if (applied) {
      // Update the spec_review record status
      await supabase.from("product_spec_reviews")
        .update({ status: "confirmed", last_reviewed_at: new Date().toISOString() })
        .eq("product_id", item.product_id)
        .eq("field_name", item.field_name);

      showToast(`Correction confirmed! "${item.field_label}" updated on ${item.product?.brand} ${item.product?.model_name}`, "success");
    } else {
      showToast("Agreed — but could not auto-apply. Admin will review.", "success");
    }

    setActing(null);
    load();
  };

  const disagreeWithCorrection = async (item: PendingCorrection) => {
    if (!user) return;
    if (item.first_reviewer_id === user.id) {
      showToast("You submitted this correction — a different reviewer must review it", "error");
      return;
    }
    setActing(item.id);
    await supabase.from("spec_pending_corrections").update({
      status: "disagreed",
      second_reviewer_id: user.id,
      second_reviewer_name: profile?.display_name ?? user.email?.split("@")[0],
      second_reviewer_note: notes[item.id] ?? "Reviewer disagreed with proposed correction",
      updated_at: new Date().toISOString(),
    }).eq("id", item.id);

    // Log disagreement
    await supabase.from("spec_review_audit").insert({
      product_id: item.product_id,
      field_name: item.field_name,
      field_label: item.field_label,
      old_value: item.old_value,
      new_value: item.proposed_value,
      action: "disputed",
      reviewer_id: user.id,
      reviewer_name: profile?.display_name ?? user.email?.split("@")[0],
      reviewer_note: notes[item.id] ?? "Reviewer disagreed",
      consensus_count: 0,
    });

    showToast("Disagreement recorded — escalated for admin review", "success");
    setActing(null);
    load();
  };

  const adminForceApply = async (item: PendingCorrection) => {
    if (!isAdmin) return;
    setActing(item.id);
    await supabase.from("spec_pending_corrections").update({
      status: "applied",
      updated_at: new Date().toISOString(),
    }).eq("id", item.id);
    await applyToProduct(item);
    showToast("Force-applied by admin", "success");
    setActing(null);
    load();
  };

  if (loading) return (
    <div className="flex items-center justify-center py-12">
      <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
    </div>
  );

  if (items.length === 0) return (
    <div className="flex flex-col items-center justify-center py-14 rounded-2xl" style={{ border: `1px solid ${border}`, background: sidebarBg }}>
      <i className="ri-check-double-line text-3xl mb-3" style={{ color: textFaint }} />
      <p className="text-sm font-semibold" style={{ color: textMuted }}>No corrections awaiting review</p>
      <p className="text-xs mt-1" style={{ color: textFaint }}>When a reviewer submits a correction, it appears here for a second opinion</p>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl p-3 flex items-start gap-3" style={{ background: `rgba(245,158,11,0.06)`, border: `1px solid rgba(245,158,11,0.2)` }}>
        <i className="ri-shield-check-line text-[var(--color-warning)] text-sm flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-bold" style={{ color: text }}>2-reviewer consensus required</p>
          <p className="text-xs mt-0.5" style={{ color: textMuted }}>
            These corrections were submitted by one reviewer. A <strong>different</strong> reviewer must independently verify and agree before the value is written to the product database. This prevents single-reviewer errors.
          </p>
        </div>
      </div>

      {items.map((item) => {
        const isMySubmission = item.first_reviewer_id === user?.id;
        return (
          <div key={item.id} className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}`, background: cardBg }}>
            <div className="px-4 py-3 flex items-center gap-3" style={{ background: sidebarBg, borderBottom: `1px solid ${border}` }}>
              {item.product?.image_url ? (
                <img src={item.product.image_url} alt="" className="w-8 h-8 rounded-lg object-cover flex-shrink-0" />
              ) : (
                <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${accent}12` }}>
                  <i className="ri-box-3-line text-xs" style={{ color: accent }} />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate" style={{ color: text }}>{item.product?.brand} {item.product?.model_name}</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] capitalize" style={{ color: textMuted }}>{item.product?.category}</span>
                  <span className="text-[9px]" style={{ color: textFaint }}>·</span>
                  <span className="text-[9px]" style={{ color: textFaint }}>Submitted {timeAgo(item.created_at)} by {item.first_reviewer_name ?? "reviewer"}</span>
                </div>
              </div>
              {isMySubmission && (
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: `${accent}12`, color: accent }}>Your submission</span>
              )}
            </div>

            <div className="p-4 flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg p-3" style={{ background: "rgba(239,68,68,0.05)", border: "1px solid rgba(239,68,68,0.15)" }}>
                  <p className="text-[9px] font-bold uppercase tracking-wide mb-1" style={{ color: "#dc2626" }}>Current value</p>
                  <p className="text-sm font-mono font-bold" style={{ color: text }}>{item.old_value ?? <em style={{ color: textFaint }}>empty</em>}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: textMuted }}>{item.field_label}</p>
                </div>
                <div className="rounded-lg p-3" style={{ background: "rgba(34,197,94,0.05)", border: "1px solid rgba(34,197,94,0.15)" }}>
                  <p className="text-[9px] font-bold uppercase tracking-wide mb-1" style={{ color: "#16a34a" }}>Proposed correction</p>
                  <p className="text-sm font-mono font-bold" style={{ color: text }}>{item.proposed_value}</p>
                  <p className="text-[10px] mt-0.5" style={{ color: textMuted }}>{item.field_label}</p>
                </div>
              </div>

              {item.first_source_url && (
                <a href={item.first_source_url} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-xs font-semibold cursor-pointer w-fit"
                  style={{ color: accent }}>
                  <i className="ri-external-link-line text-xs" />First reviewer&apos;s source
                </a>
              )}
              {item.first_reviewer_note && (
                <p className="text-xs italic" style={{ color: textMuted }}>&ldquo;{item.first_reviewer_note}&rdquo;</p>
              )}

              {!isMySubmission && (
                <div className="flex flex-col gap-2 pt-2" style={{ borderTop: `1px solid ${border}` }}>
                  <p className="text-[10px] font-bold uppercase tracking-wide" style={{ color: textFaint }}>Your independent verification</p>
                  <input
                    type="url"
                    value={sourceUrls[item.id] ?? ""}
                    onChange={(e) => setSourceUrls((p) => ({ ...p, [item.id]: e.target.value }))}
                    placeholder="Your source URL (required to agree)..."
                    className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                    style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
                  />
                  <input
                    type="text"
                    value={notes[item.id] ?? ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [item.id]: e.target.value }))}
                    placeholder="Optional note..."
                    className="w-full rounded-xl px-3 py-2 text-xs focus:outline-none"
                    style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
                  />
                  <div className="flex gap-2 flex-wrap">
                    <button
                      onClick={() => agreeWithCorrection(item)}
                      disabled={acting === item.id || !sourceUrls[item.id]?.trim()}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)", color: "#16a34a" }}>
                      {acting === item.id ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-check-double-line text-xs" />}
                      Agree — Apply to Product
                    </button>
                    <button
                      onClick={() => disagreeWithCorrection(item)}
                      disabled={acting === item.id}
                      className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap"
                      style={{ background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)", color: "#dc2626" }}>
                      <i className="ri-close-line text-xs" />Disagree
                    </button>
                    {isAdmin && (
                      <button
                        onClick={() => adminForceApply(item)}
                        disabled={acting === item.id}
                        className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 whitespace-nowrap ml-auto"
                        style={{ background: `${accent}10`, border: `1px solid ${accent}25`, color: accent }}>
                        <i className="ri-shield-user-line text-xs" />Admin: Force Apply
                      </button>
                    )}
                  </div>
                </div>
              )}

              {isMySubmission && (
                <div className="flex items-center gap-2 pt-2" style={{ borderTop: `1px solid ${border}` }}>
                  <i className="ri-time-line text-xs" style={{ color: textFaint }} />
                  <p className="text-xs" style={{ color: textFaint }}>Waiting for a second reviewer to independently verify this correction</p>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
