/**
 * ProductIntakeCard — Review a user-submitted product for the curated database.
 * Reviewer sees: photo, OCR extraction, user input, AI pre-match suggestions.
 * Actions: Approve (create product), Match to Existing, Reject, Request More Info.
 */
import { useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";

interface ProductSubmission {
  id: string;
  brand: string | null;
  model_name: string | null;
  category: string | null;
  extracted_specs: Record<string, unknown>;
  photo_url: string | null;
  source_type: string;
  region_code: string | null;
  status: string;
  matched_product_id: string | null;
  matched_confidence: number | null;
  reviewer_notes: string | null;
  user_id: string | null;
}

interface PreMatchCandidate {
  product_id: string;
  brand: string;
  model_name: string;
  category: string;
  confidence: number;
  match_reason: string;
  regional_variant?: {
    regional_sku: string;
    region_code: string;
    regional_name: string;
  };
}

interface Props {
  submission: ProductSubmission;
  candidates: PreMatchCandidate[];
  accent: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  cardBg: string;
  sidebarBg: string;
  onComplete: () => void;
}

export default function ProductIntakeCard({
  submission,
  candidates,
  accent,
  border,
  text,
  textMuted,
  textFaint,
  cardBg,
  sidebarBg,
  onComplete,
}: Props) {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const [acting, setActing] = useState(false);
  const [action, setAction] = useState<"approve" | "match" | "reject" | "request_info" | null>(null);
  const [sourceUrl, setSourceUrl] = useState("");
  const [reviewerNote, setReviewerNote] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [requestInfo, setRequestInfo] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string | null>(submission.matched_product_id);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{
    id: string;
    brand: string;
    model_name: string;
    category: string;
    image_url: string | null;
  }> | null>(null);
  const [searching, setSearching] = useState(false);

  const specs = submission.extracted_specs ?? {};

  const searchProducts = useCallback(async () => {
    if (!searchQuery.trim() || searchQuery.length < 2) return;
    setSearching(true);
    const { data } = await supabase
      .from("products")
      .select("id, brand, model_name, category, image_url")
      .eq("is_canonical", true)
      .or(`brand.ilike.%${searchQuery}%,model_name.ilike.%${searchQuery}%`)
      .limit(10);
    setSearchResults(data ?? []);
    setSearching(false);
  }, [searchQuery]);

  const handleApprove = async () => {
    if (!user || !sourceUrl.trim()) return;
    setActing(true);

    // 1. Create the new product in products table
    const { data: newProduct, error: createError } = await supabase
      .from("products")
      .insert({
        brand: submission.brand ?? "Unknown",
        model_name: submission.model_name ?? "Unknown",
        category: submission.category ?? "unknown",
        status: "approved",
        is_canonical: true,
        capacity_ah: specs.capacity_ah ? Number(specs.capacity_ah) : null,
        voltage_v: specs.voltage_v ? Number(specs.voltage_v) : null,
        chemistry: specs.chemistry ? String(specs.chemistry) : null,
        watt_peak_wp: specs.watt_peak_wp ? Number(specs.watt_peak_wp) : null,
        continuous_watts: specs.continuous_watts ? Number(specs.continuous_watts) : null,
        max_pv_voltage_v: specs.max_pv_voltage_v ? Number(specs.max_pv_voltage_v) : null,
        mppt_charge_current_a: specs.mppt_charge_current_a ? Number(specs.mppt_charge_current_a) : null,
        weight_kg: specs.weight_kg ? Number(specs.weight_kg) : null,
        dimensions_mm: specs.dimensions_mm ? String(specs.dimensions_mm) : null,
        warranty_years: specs.warranty_years ? Number(specs.warranty_years) : null,
        cycle_life: specs.cycle_life ? String(specs.cycle_life) : null,
        efficiency_percent: specs.efficiency_percent ? Number(specs.efficiency_percent) : null,
        panel_type: specs.panel_type ? String(specs.panel_type) : null,
        image_url: submission.photo_url,
        spec_source_url: sourceUrl,
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        community_verified: true,
      })
      .select("id")
      .single();

    if (createError || !newProduct) {
      showToast("Failed to create product: " + (createError?.message ?? "unknown error"), "error");
      setActing(false);
      return;
    }

    // 2. If there's a regional SKU, create product_regions entry
    if (submission.region_code && specs.regional_sku) {
      await supabase.from("product_regions").insert({
        product_id: newProduct.id,
        region_code: submission.region_code,
        regional_sku: String(specs.regional_sku),
        regional_name: `${submission.brand} ${submission.model_name} (${submission.region_code})`,
        source_url: sourceUrl,
        verified: true,
        verified_by: user.id,
        verified_at: new Date().toISOString(),
        submitted_by: submission.user_id,
      });
    }

    // 3. Update the submission
    await supabase.from("product_submissions").update({
      status: "approved",
      matched_product_id: newProduct.id,
      matched_confidence: 100,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
      reviewer_notes: reviewerNote || null,
    }).eq("id", submission.id);

    // 4. Update system_devices to link to new product
    if (submission.id) {
      await supabase.from("system_devices")
        .update({
          product_id: newProduct.id,
          matched_confidence: 100,
          matched_at: new Date().toISOString(),
        })
        .eq("id", submission.id);
    }

    // 5. STUB UPGRADE: Link any user stubs (system_devices with product_id=null, matching brand+model+category)
    await supabase.from("system_devices")
      .update({
        product_id: newProduct.id,
        matched_confidence: 95,
        matched_at: new Date().toISOString(),
      })
      .eq("product_id", null)
      .eq("type", submission.category ?? "")
      .ilike("brand", (submission.brand ?? "") + "%")
      .ilike("model", (submission.model_name ?? "") + "%");

    // 6. Log to audit
    await supabase.from("spec_review_audit").insert({
      product_id: newProduct.id,
      field_name: "intake_review",
      field_label: "Product Intake Review",
      old_value: null,
      new_value: `${submission.brand} ${submission.model_name}`,
      action: "intake_approved",
      reviewer_id: user.id,
      reviewer_name: profile?.display_name ?? user.email?.split("@")[0],
      source_url: sourceUrl,
      reviewer_note: reviewerNote || null,
      consensus_count: 1,
    });

    // 7. Award community points to submitter
    if (submission.user_id) {
      await supabase.rpc("increment_community_points", {
        user_id: submission.user_id,
        points: 50,
        reason: "product_pioneer",
      });
    }

    showToast(`Product approved: ${submission.brand} ${submission.model_name}`, "success");
    setActing(false);
    onComplete();
  };

  const handleMatch = async () => {
    if (!user || !selectedProductId || !sourceUrl.trim()) return;
    setActing(true);

    // 1. Update submission as matched
    await supabase.from("product_submissions").update({
      status: "matched",
      matched_product_id: selectedProductId,
      matched_confidence: 100,
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
      reviewer_notes: reviewerNote || `Matched to existing product by reviewer`,
    }).eq("id", submission.id);

    // 2. Update system_devices
    await supabase.from("system_devices")
      .update({
        product_id: selectedProductId,
        matched_confidence: 100,
        matched_at: new Date().toISOString(),
      })
      .eq("id", submission.id);

    // 3. If regional variant, create alias
    if (submission.region_code && specs.regional_sku) {
      await supabase.from("product_regions").insert({
        product_id: selectedProductId,
        region_code: submission.region_code,
        regional_sku: String(specs.regional_sku),
        regional_name: `${submission.brand} ${submission.model_name} (${submission.region_code})`,
        source_url: sourceUrl,
        verified: true,
        verified_by: user.id,
        verified_at: new Date().toISOString(),
        submitted_by: submission.user_id,
      });
    }

    // 4. STUB UPGRADE: Link any user stubs (system_devices with product_id=null, matching brand+model+category)
    await supabase.from("system_devices")
      .update({
        product_id: selectedProductId,
        matched_confidence: 95,
        matched_at: new Date().toISOString(),
      })
      .eq("product_id", null)
      .eq("type", submission.category ?? "")
      .ilike("brand", (submission.brand ?? "") + "%")
      .ilike("model", (submission.model_name ?? "") + "%");

    // 5. Log audit
    await supabase.from("spec_review_audit").insert({
      product_id: selectedProductId,
      field_name: "intake_matched",
      field_label: "Matched to Existing Product",
      old_value: null,
      new_value: `${submission.brand} ${submission.model_name}`,
      action: "intake_matched",
      reviewer_id: user.id,
      reviewer_name: profile?.display_name ?? user.email?.split("@")[0],
      source_url: sourceUrl,
      reviewer_note: reviewerNote || null,
      consensus_count: 1,
    });

    showToast("Matched to existing product", "success");
    setActing(false);
    onComplete();
  };

  const handleReject = async () => {
    if (!user || !rejectionReason.trim()) return;
    setActing(true);

    await supabase.from("product_submissions").update({
      status: "rejected",
      reviewed_at: new Date().toISOString(),
      reviewed_by: user.id,
      rejection_reason: rejectionReason,
      reviewer_notes: reviewerNote || null,
    }).eq("id", submission.id);

    // Log audit
    await supabase.from("spec_review_audit").insert({
      product_id: null,
      field_name: "intake_rejected",
      field_label: "Product Intake Rejected",
      old_value: null,
      new_value: `${submission.brand} ${submission.model_name}`,
      action: "intake_rejected",
      reviewer_id: user.id,
      reviewer_name: profile?.display_name ?? user.email?.split("@")[0],
      reviewer_note: rejectionReason,
      consensus_count: 1,
    });

    showToast("Submission rejected", "success");
    setActing(false);
    onComplete();
  };

  const handleRequestInfo = async () => {
    if (!user || !requestInfo.trim()) return;
    setActing(true);

    await supabase.from("product_submissions").update({
      status: "needs_more_info",
      requested_info: requestInfo,
      reviewer_notes: reviewerNote || null,
    }).eq("id", submission.id);

    // Add to history
    await supabase.from("product_submission_history").insert({
      submission_id: submission.id,
      action: "reviewer_request",
      message: requestInfo,
      created_by: user.id,
    });

    showToast("Info request sent to user", "success");
    setActing(false);
    onComplete();
  };

  const renderSpecs = () => {
    const entries = Object.entries(specs).filter(([_, v]) => v !== null && v !== undefined && v !== "");
    if (entries.length === 0) return null;
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {entries.map(([key, value]) => (
          <div key={key} className="rounded-lg p-2" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
            <p className="text-[9px] font-bold uppercase tracking-wide" style={{ color: textFaint }}>{key.replace(/_/g, " ")}</p>
            <p className="text-xs font-mono font-bold" style={{ color: text }}>{String(value)}</p>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="rounded-2xl overflow-hidden" style={{ border: `2px solid ${accent}`, background: cardBg }}>
      {/* Header */}
      <div className="px-5 py-4 flex items-center justify-between" style={{ background: `${accent}08`, borderBottom: `1px solid ${accent}20` }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: `${accent}15` }}>
            <i className="ri-box-3-line text-sm" style={{ color: accent }} />
          </div>
          <div>
            <p className="text-sm font-bold" style={{ color: text }}>Product Intake Review</p>
            <p className="text-xs" style={{ color: textMuted }}>
              {submission.brand} {submission.model_name} · {submission.category}
              {submission.region_code && ` · ${submission.region_code}`}
            </p>
          </div>
        </div>
        <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${accent}12`, color: accent }}>
          {submission.source_type.replace("_", " ")}
        </span>
      </div>

      <div className="p-5 flex flex-col gap-4">
        {/* Photo */}
        {submission.photo_url && (
          <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
            <img src={submission.photo_url} alt="Product submission" className="w-full max-h-[300px] object-contain" />
          </div>
        )}

        {/* Extracted specs */}
        {renderSpecs()}

        {/* AI Pre-match candidates */}
        {candidates.length > 0 && (
          <div className="rounded-xl p-3" style={{ background: `${accent}06`, border: `1px solid ${accent}15` }}>
            <p className="text-xs font-bold mb-2" style={{ color: text }}>AI Suggested Matches</p>
            <div className="flex flex-col gap-1.5">
              {candidates.map((c) => (
                <button
                  key={c.product_id}
                  onClick={() => setSelectedProductId(c.product_id)}
                  className="flex items-center gap-3 px-3 py-2 rounded-lg text-left cursor-pointer transition-all"
                  style={
                    selectedProductId === c.product_id
                      ? { background: `${accent}15`, border: `1px solid ${accent}30` }
                      : { background: sidebarBg, border: `1px solid ${border}` }
                  }
                >
                  <div className="w-6 h-6 flex items-center justify-center rounded-full flex-shrink-0" style={{ background: c.confidence >= 80 ? "rgba(34,197,94,0.1)" : c.confidence >= 60 ? "rgba(245,158,11,0.1)" : "rgba(239,68,68,0.1)" }}>
                    <span className="text-[9px] font-bold" style={{ color: c.confidence >= 80 ? "#16a34a" : c.confidence >= 60 ? "#d97706" : "#dc2626" }}>{c.confidence}%</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold truncate" style={{ color: text }}>{c.brand} {c.model_name}</p>
                    <p className="text-[10px]" style={{ color: textMuted }}>{c.match_reason}</p>
                  </div>
                  {c.regional_variant && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${accent}10`, color: accent }}>
                      {c.regional_variant.region_code}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Action selector */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setAction("approve")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={action === "approve" ? { background: "rgba(34,197,94,0.15)", border: "1px solid rgba(34,197,94,0.3)", color: "#16a34a" } : { background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
          >
            <i className="ri-check-line text-xs" />Approve as New Product
          </button>
          <button
            onClick={() => setAction("match")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={action === "match" ? { background: `${accent}15`, border: `1px solid ${accent}30`, color: accent } : { background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
          >
            <i className="ri-links-line text-xs" />Match to Existing
          </button>
          <button
            onClick={() => setAction("reject")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={action === "reject" ? { background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)", color: "#dc2626" } : { background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
          >
            <i className="ri-close-line text-xs" />Reject
          </button>
          <button
            onClick={() => setAction("request_info")}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
            style={action === "request_info" ? { background: "rgba(59,130,246,0.15)", border: "1px solid rgba(59,130,246,0.3)", color: "#2563eb" } : { background: sidebarBg, border: `1px solid ${border}`, color: textMuted }}
          >
            <i className="ri-question-line text-xs" />Request More Info
          </button>
        </div>

        {/* Action forms */}
        {action === "approve" && (
          <div className="flex flex-col gap-3">
            <p className="text-xs font-bold" style={{ color: text }}>Approve as New Product</p>
            <p className="text-xs" style={{ color: textMuted }}>
              This will create a new canonical product: <strong>{submission.brand} {submission.model_name}</strong>
            </p>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Manufacturer source URL (required)..."
              className="w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
            />
            <input
              type="text"
              value={reviewerNote}
              onChange={(e) => setReviewerNote(e.target.value)}
              placeholder="Optional reviewer note..."
              className="w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
            />
            <button
              onClick={handleApprove}
              disabled={acting || !sourceUrl.trim()}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: "var(--color-success)" }}
            >
              {acting ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-check-line text-xs" />}
              Approve & Create Product
            </button>
          </div>
        )}

        {action === "match" && (
          <div className="flex flex-col gap-3">
            <p className="text-xs font-bold" style={{ color: text }}>Match to Existing Product</p>

            {/* Search for product */}
            <div className="flex gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && searchProducts()}
                placeholder="Search products..."
                className="flex-1 rounded-xl px-3 py-2.5 text-xs focus:outline-none"
                style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
              />
              <button
                onClick={searchProducts}
                disabled={searching}
                className="px-3 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
                style={{ background: accent, color: "white" }}
              >
                {searching ? <i className="ri-loader-4-line animate-spin" /> : <i className="ri-search-line" />}
              </button>
            </div>

            {/* Search results */}
            {searchResults && (
              <div className="flex flex-col gap-1">
                {searchResults.length === 0 ? (
                  <p className="text-xs" style={{ color: textFaint }}>No products found</p>
                ) : (
                  searchResults.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setSelectedProductId(p.id)}
                      className="flex items-center gap-2 px-3 py-2 rounded-lg text-left cursor-pointer"
                      style={selectedProductId === p.id ? { background: `${accent}15`, border: `1px solid ${accent}30` } : { background: sidebarBg, border: `1px solid ${border}` }}
                    >
                      {p.image_url ? (
                        <img src={p.image_url} alt="" className="w-6 h-6 rounded object-cover" />
                      ) : (
                        <div className="w-6 h-6 rounded flex items-center justify-center" style={{ background: `${accent}12` }}>
                          <i className="ri-box-3-line text-xs" style={{ color: accent }} />
                        </div>
                      )}
                      <span className="text-xs font-bold" style={{ color: text }}>{p.brand} {p.model_name}</span>
                      <span className="text-[9px] capitalize" style={{ color: textMuted }}>{p.category}</span>
                    </button>
                  ))
                )}
              </div>
            )}

            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="Source URL confirming this is the same product (required)..."
              className="w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
            />
            <input
              type="text"
              value={reviewerNote}
              onChange={(e) => setReviewerNote(e.target.value)}
              placeholder="Optional note..."
              className="w-full rounded-xl px-3 py-2.5 text-xs focus:outline-none"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
            />
            <button
              onClick={handleMatch}
              disabled={acting || !selectedProductId || !sourceUrl.trim()}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: accent }}
            >
              {acting ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-links-line text-xs" />}
              Match to Selected Product
            </button>
          </div>
        )}

        {action === "reject" && (
          <div className="flex flex-col gap-3">
            <p className="text-xs font-bold" style={{ color: text }}>Reject Submission</p>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Why is this being rejected? (e.g. 'Unbranded product', 'Cannot verify manufacturer', 'Duplicate submission')..."
              rows={3}
              className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
            />
            <button
              onClick={handleReject}
              disabled={acting || !rejectionReason.trim()}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: "var(--color-danger)" }}
            >
              {acting ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-close-line text-xs" />}
              Reject Submission
            </button>
          </div>
        )}

        {action === "request_info" && (
          <div className="flex flex-col gap-3">
            <p className="text-xs font-bold" style={{ color: text }}>Request More Information</p>
            <p className="text-xs" style={{ color: textMuted }}>
              The user will be notified and can upload additional photos or clarify details.
            </p>
            <textarea
              value={requestInfo}
              onChange={(e) => setRequestInfo(e.target.value)}
              placeholder="What do you need from the user? (e.g. 'Please upload a clearer photo of the spec label', 'What voltage is this battery?')..."
              rows={3}
              className="w-full rounded-xl px-3 py-2.5 text-xs resize-none focus:outline-none"
              style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
            />
            <button
              onClick={handleRequestInfo}
              disabled={acting || !requestInfo.trim()}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 whitespace-nowrap"
              style={{ background: "#3b82f6" }}
            >
              {acting ? <i className="ri-loader-4-line animate-spin text-xs" /> : <i className="ri-send-plane-line text-xs" />}
              Send Request to User
            </button>
          </div>
        )}
      </div>
    </div>
  );
}