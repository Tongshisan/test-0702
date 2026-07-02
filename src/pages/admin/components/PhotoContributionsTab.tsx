/**
 * PhotoContributionsTab — Admin review of community-contributed product photos.
 * Pending: Preview → Approve (update products.image_url) or Reject.
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";

interface Contribution {
  id: string;
  product_id: string;
  photo_url: string;
  status: "pending" | "approved" | "rejected";
  reviewer_notes: string | null;
  created_at: string;
  uploaded_by: string | null;
  product_brand: string;
  product_model: string;
  current_product_image: string | null;
  uploader_display_name: string | null;
  uploader_email: string | null;
}

export default function PhotoContributionsTab() {
  const { showToast } = useToast();
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<"pending" | "approved" | "rejected" | "all">("pending");
  const [acting, setActing] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const statusQuery = filterStatus === "all"
      ? supabase.from("product_photo_contributions").select("*").order("created_at", { ascending: false })
      : supabase.from("product_photo_contributions").select("*").eq("status", filterStatus).order("created_at", { ascending: false });

    const { data: contribs, error } = await statusQuery;

    if (error || !contribs) {
      setLoading(false);
      return;
    }

    // Fetch product info for each contribution
    const productIds = [...new Set(contribs.map((c) => c.product_id))];
    const { data: products } = await supabase
      .from("products")
      .select("id, brand, model_name, image_url")
      .in("id", productIds);

    // Fetch uploader profiles
    const uploaderIds = contribs.map((c) => c.uploaded_by).filter(Boolean) as string[];
    let profiles: Array<{ id: string; display_name: string | null; email?: string | null }> = [];
    if (uploaderIds.length > 0) {
      const { data: p } = await supabase
        .from("profiles")
        .select("id, display_name")
        .in("id", uploaderIds);
      profiles = p ?? [];
    }

    const productMap = new Map((products ?? []).map((p) => [p.id, p]));
    const profileMap = new Map(profiles.map((p) => [p.id, p]));

    const enriched: Contribution[] = contribs.map((c) => {
      const product = productMap.get(c.product_id);
      const profile = c.uploaded_by ? profileMap.get(c.uploaded_by) : undefined;
      return {
        ...c,
        product_brand: product?.brand ?? "Unknown",
        product_model: product?.model_name ?? "Unknown",
        current_product_image: product?.image_url ?? null,
        uploader_display_name: profile?.display_name ?? null,
        uploader_email: null,
      };
    });

    setContributions(enriched);
    setLoading(false);
  }, [filterStatus]);

  useEffect(() => { load(); }, [load]);

  const handleApprove = async (c: Contribution) => {
    setActing(c.id);
    try {
      // 1. Update the product's image_url
      const { error: prodErr } = await supabase
        .from("products")
        .update({ image_url: c.photo_url, updated_at: new Date().toISOString() })
        .eq("id", c.product_id);
      if (prodErr) throw prodErr;

      // 2. Mark contribution approved
      const { error: contribErr } = await supabase
        .from("product_photo_contributions")
        .update({ status: "approved", updated_at: new Date().toISOString() })
        .eq("id", c.id);
      if (contribErr) throw contribErr;

      // 3. Award community points to uploader
      if (c.uploaded_by) {
        await supabase.rpc("increment_community_points", {
          user_id: c.uploaded_by,
          points: 15,
          reason: "product_photo_contribution",
        }).maybeSingle();
      }

      showToast("Photo approved and product updated", "success");
      setContributions((prev) =>
        prev.map((x) => x.id === c.id ? { ...x, status: "approved" as const } : x)
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Approve failed", "error");
    } finally {
      setActing(null);
    }
  };

  const handleReject = async (c: Contribution) => {
    setActing(c.id);
    try {
      const { error } = await supabase
        .from("product_photo_contributions")
        .update({ status: "rejected", updated_at: new Date().toISOString() })
        .eq("id", c.id);
      if (error) throw error;
      showToast("Photo rejected", "info");
      setContributions((prev) =>
        prev.map((x) => x.id === c.id ? { ...x, status: "rejected" as const } : x)
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Reject failed", "error");
    } finally {
      setActing(null);
    }
  };

  const pendingCount = contributions.filter((c) => c.status === "pending").length;

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-white">Community Photo Contributions</h2>
          <p className="text-white/35 text-sm mt-0.5">
            {pendingCount > 0 ? (
              <span className="text-[var(--color-warning)] font-semibold">{pendingCount} pending review</span>
            ) : (
              "All caught up"
            )}
            <span className="mx-2 text-[var(--color-ink-faint)]">·</span>
            {contributions.length} total
          </p>
        </div>
        <div className="flex gap-2">
          {(["pending", "approved", "rejected", "all"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilterStatus(s)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
              style={filterStatus === s
                ? { background: "rgba(249,115,22,0.15)", border: "1px solid rgba(249,115,22,0.30)", color: "#f97316" }
                : { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.10)", color: "rgba(255,255,255,0.40)" }
              }
            >
              {s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 border-[#f97316]/30 border-t-[#f97316] rounded-full animate-spin" />
        </div>
      ) : contributions.length === 0 ? (
        <div className="text-center py-16 bg-white/[0.02] border border-[var(--color-border)] border-dashed rounded-2xl">
          <div className="w-14 h-14 flex items-center justify-center bg-[var(--color-surface-alt)] rounded-2xl mx-auto mb-4">
            <i className="ri-camera-line text-white/25 text-2xl" />
          </div>
          <p className="text-[var(--color-ink-muted)] font-medium">No photo contributions</p>
          <p className="text-[var(--color-ink-faint)] text-sm mt-1">Community submissions will appear here</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {contributions.map((c) => (
            <div
              key={c.id}
              className="bg-[var(--color-card)] border rounded-2xl overflow-hidden"
              style={{
                borderColor: c.status === "pending"
                  ? "rgba(249,115,22,0.30)"
                  : c.status === "approved"
                  ? "rgba(34,197,94,0.25)"
                  : "rgba(255,255,255,0.08)",
              }}
            >
              {/* Photo comparison */}
              <div className="grid grid-cols-2 gap-px bg-white/10">
                {/* Submitted photo */}
                <div className="relative">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-black/30">
                    <img src={c.photo_url} alt="Submitted" className="w-full h-full object-contain" loading="lazy" />
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 px-2 py-1 bg-gradient-to-t from-black/70 to-transparent">
                    <p className="text-[9px] font-bold text-[var(--color-ink)]">NEW</p>
                  </div>
                </div>
                {/* Current product image */}
                <div className="relative">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-black/30">
                    {c.current_product_image ? (
                      <img src={c.current_product_image} alt="Current" className="w-full h-full object-contain" loading="lazy" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <i className="ri-image-add-line text-[var(--color-ink-faint)] text-2xl" />
                      </div>
                    )}
                  </div>
                  <div className="absolute bottom-0 left-0 right-0 px-2 py-1 bg-gradient-to-t from-black/70 to-transparent">
                    <p className="text-[9px] font-bold text-[var(--color-ink)]">{c.current_product_image ? "CURRENT" : "NO PHOTO"}</p>
                  </div>
                </div>
              </div>

              {/* Info */}
              <div className="p-3 space-y-3">
                <div>
                  <p className="text-sm font-bold text-white">{c.product_brand} {c.product_model}</p>
                  <p className="text-[10px] text-white/35 mt-0.5">
                    {c.uploader_display_name ?? c.uploaded_by?.slice(0, 8) ?? "Anonymous"}
                    {" · "}
                    {new Date(c.created_at).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
                  </p>
                  {c.reviewer_notes && (
                    <p className="text-[11px] text-white/50 mt-1 italic">&ldquo;{c.reviewer_notes}&rdquo;</p>
                  )}
                </div>

                {/* Status badge or actions */}
                {c.status !== "pending" ? (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-[9px] font-bold"
                    style={c.status === "approved"
                      ? { background: "rgba(34,197,94,0.1)", color: "#22c55e" }
                      : { background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.35)" }
                    }
                  >
                    <i className={c.status === "approved" ? "ri-check-line" : "ri-close-line"} />
                    {c.status.charAt(0).toUpperCase() + c.status.slice(1)}
                  </span>
                ) : (
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleReject(c)}
                      disabled={acting === c.id}
                      className="flex-1 py-2 rounded-xl text-xs font-semibold border border-[var(--color-border)] text-white/50 hover:text-white hover:border-white/20 transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => handleApprove(c)}
                      disabled={acting === c.id}
                      className="flex-1 py-2 rounded-xl text-xs font-bold bg-[#f97316] hover:bg-[#ea580c] text-white transition-colors cursor-pointer disabled:opacity-40 flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      {acting === c.id ? (
                        <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <i className="ri-check-line" />
                      )}
                      Approve
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}