import { useState, useRef, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useEscClose } from "@/hooks/useEscClose";

// Fetched from canonical brands table at runtime
interface BrandRow { id: string; name: string; tier: string; tagline: string | null; }
interface ProductMatch { id: string; model_name: string; brand: string; category: string; }

interface Props {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
  prefillBrand?: string;
}

export default function ExperienceReportModal({ open, onClose, onSubmitted, prefillBrand }: Props) {
  const { user, profile } = useAuth();
  const [step, setStep] = useState(1);

  // Live brands from DB
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [productMatches, setProductMatches] = useState<ProductMatch[]>([]);
  const [matchedProductId, setMatchedProductId] = useState<string | null>(null);
  const [matchedBrandId, setMatchedBrandId] = useState<string | null>(null);

  // Step 1 — Product details
  const [brand, setBrand] = useState(prefillBrand ?? "");
  const [brandSearch, setBrandSearch] = useState(prefillBrand ?? "");
  const [showBrandDropdown, setShowBrandDropdown] = useState(false);
  const [productName, setProductName] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [showProductDropdown, setShowProductDropdown] = useState(false);
  const [category, setCategory] = useState("");
  const [purchaseDate, setPurchaseDate] = useState("");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [purchaseCountry, setPurchaseCountry] = useState("Australia");

  // Step 2 — Experience
  const [experienceType, setExperienceType] = useState<"positive" | "negative" | "mixed">("negative");
  const [issueType, setIssueType] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [resolutionStatus, setResolutionStatus] = useState("unresolved");
  const [resolutionDetail, setResolutionDetail] = useState("");

  // Step 3 — Rating
  const [rating, setRating] = useState(3);
  const [wouldRecommend, setWouldRecommend] = useState<boolean | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEscClose(onClose, { enabled: open });

  // Fetch canonical brands on mount
  useEffect(() => {
    supabase.from("brands").select("id, name, tier, tagline").eq("is_active", true).order("name")
      .then(({ data }) => { if (data) setBrands(data as BrandRow[]); });
  }, []);

  // Search products when brand + productSearch changes
  const searchProducts = useCallback(async (brandName: string, query: string) => {
    if (!brandName || query.length < 2) { setProductMatches([]); return; }
    const { data } = await supabase
      .from("products")
      .select("id, model_name, brand, category")
      .eq("brand", brandName)
      .eq("status", "approved")
      .ilike("model_name", `%${query}%`)
      .limit(8);
    setProductMatches((data as ProductMatch[]) ?? []);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => searchProducts(brand, productSearch), 300);
    return () => clearTimeout(t);
  }, [brand, productSearch, searchProducts]);

  useEffect(() => {
    if (!open) {
      setStep(1); setBrand(prefillBrand ?? ""); setBrandSearch(prefillBrand ?? "");
      setProductName(""); setProductSearch(""); setCategory("");
      setPurchaseDate(""); setPurchasePrice(""); setPurchaseCountry("Australia");
      setExperienceType("negative"); setIssueType(""); setTitle(""); setBody("");
      setResolutionStatus("unresolved"); setResolutionDetail(""); setRating(3);
      setWouldRecommend(null); setError(null); setPhotos([]); setPhotoPreviews([]);
      setMatchedProductId(null); setMatchedBrandId(null); setProductMatches([]);
    }
  }, [open, prefillBrand]);

  if (!open) return null;

  const filteredBrands = brands.filter((b) =>
    b.name.toLowerCase().includes(brandSearch.toLowerCase())
  );

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, 3 - photos.length);
    setPhotos((prev) => [...prev, ...files]);
    files.forEach((f) => {
      const r = new FileReader();
      r.onload = (ev) => setPhotoPreviews((prev) => [...prev, ev.target?.result as string]);
      r.readAsDataURL(f);
    });
    e.target.value = "";
  };

  const removePhoto = (i: number) => {
    setPhotos((prev) => prev.filter((_, idx) => idx !== i));
    setPhotoPreviews((prev) => prev.filter((_, idx) => idx !== i));
  };

  const canProceedStep1 = brand.trim() && productName.trim() && category;
  const canProceedStep2 = issueType && title.trim().length >= 10 && body.trim().length >= 30;
  const canSubmit = wouldRecommend !== null;

  const handleSubmit = async () => {
    if (!user) return;
    setSubmitting(true);
    setError(null);
    try {
      const photoUrls: string[] = [];
      for (let i = 0; i < photos.length; i++) {
        const file = photos[i];
        const ext = file.name.split(".").pop() ?? "jpg";
        const path = `experience/${user.id}/${Date.now()}-${i}.${ext}`;
        const { error: upErr } = await supabase.storage.from("community-photos").upload(path, file);
        if (upErr) throw upErr;
        const { data } = supabase.storage.from("community-photos").getPublicUrl(path);
        photoUrls.push(data.publicUrl);
      }

      const { error: err } = await supabase.from("experience_reports").insert({
        user_id: user.id,
        display_name: profile?.display_name ?? user.email?.split("@")[0] ?? "Anonymous",
        brand: brand.trim(),
        brand_id: matchedBrandId ?? null,
        product_name: productName.trim(),
        product_id: matchedProductId ?? null,
        category,
        purchase_date: purchaseDate || null,
        purchase_price: purchasePrice ? parseFloat(purchasePrice) : null,
        purchase_country: purchaseCountry,
        experience_type: experienceType,
        issue_type: issueType,
        title: title.trim(),
        body: body.trim(),
        resolution_status: resolutionStatus,
        resolution_detail: resolutionDetail.trim() || null,
        rating,
        would_recommend: wouldRecommend,
        photo_urls: photoUrls,
        status: "pending",
      });
      if (err) throw err;

      // Notify admin of new experience report (fire-and-forget)
      fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/unified-notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY}` },
        body: JSON.stringify({
          type: "new_experience_report",
          reportId: "new",
          title: title.trim(),
          brand: brand.trim(),
          productName: productName.trim(),
          category,
          experienceType,
          issueType,
          rating,
          displayName: profile?.display_name ?? user.email?.split("@")[0] ?? "Anonymous",
          userId: user.id,
          resolutionStatus,
          wouldRecommend,
        }),
      }).catch(() => {/* silent */});

      onSubmitted();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to submit — please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const CATEGORIES = [
    { id: "battery", label: "Battery", icon: "ri-battery-2-charge-line" },
    { id: "mppt", label: "MPPT Controller", icon: "ri-cpu-line" },
    { id: "inverter", label: "Inverter", icon: "ri-plug-2-line" },
    { id: "solar_panel", label: "Solar Panel", icon: "ri-sun-line" },
    { id: "dc_dc", label: "DC-DC Charger", icon: "ri-car-line" },
    { id: "monitor", label: "Battery Monitor", icon: "ri-dashboard-line" },
    { id: "wiring", label: "Wiring / Fuses", icon: "ri-git-branch-line" },
    { id: "other", label: "Other", icon: "ri-box-3-line" },
  ];

  const ISSUE_TYPES = [
    "Product failure / defect", "Warranty claim", "Poor customer service",
    "Misleading specifications", "Compatibility issue", "Installation problem",
    "Performance below spec", "Positive experience", "Exceptional support", "Outstanding performance",
  ];

  const RESOLUTION_STATUSES = [
    { id: "resolved", label: "Resolved", icon: "ri-checkbox-circle-line", color: "#22c55e" },
    { id: "partial", label: "Partially resolved", icon: "ri-indeterminate-circle-line", color: "#f97316" },
    { id: "unresolved", label: "Unresolved", icon: "ri-close-circle-line", color: "#ef4444" },
    { id: "ongoing", label: "Ongoing", icon: "ri-time-line", color: "#38bdf8" },
    { id: "na", label: "N/A (positive)", icon: "ri-star-line", color: "#f59e0b" },
  ];

  const COUNTRIES = ["Australia", "New Zealand", "United States", "Canada", "United Kingdom", "Germany", "France", "Netherlands", "Other"];

  const expTypeConfig = {
    positive: { label: "Positive", icon: "ri-thumb-up-line", color: "#22c55e", bg: "bg-[color-mix(in_srgb,var(--color-success)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-success)_30%,transparent)]" },
    negative: { label: "Negative", icon: "ri-thumb-down-line", color: "#ef4444", bg: "bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)]", border: "border-[color-mix(in_srgb,var(--color-danger)_30%,transparent)]" },
    mixed: { label: "Mixed", icon: "ri-scales-3-line", color: "#f97316", bg: "bg-[#f97316]/10", border: "border-[#f97316]/30" },
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="border rounded-t-2xl sm:rounded-2xl w-full max-w-2xl max-h-[95vh] flex flex-col overflow-hidden" style={{ background: "var(--color-surface-subtle)", borderColor: "var(--color-surface-border)" }}>

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0" style={{ borderColor: "var(--color-surface-border)" }}>
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15 border border-[color-mix(in_srgb,var(--color-warning)_25%,transparent)]">
              <i className="ri-star-smile-line text-[var(--color-warning)] text-sm" />
            </div>
            <div>
              <p className="text-sm font-bold text-ink">Product Experience Report</p>
              <p className="text-[10px] text-ink-muted">Step {step} of 3 — {step === 1 ? "Product Details" : step === 2 ? "Your Experience" : "Rating & Recommendation"}</p>
            </div>
          </div>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-muted text-ink-faint hover:text-ink transition-colors cursor-pointer">
            <i className="ri-close-line" />
          </button>
        </div>

        {/* Step progress */}
        <div className="flex gap-1 px-5 py-3 border-b flex-shrink-0" style={{ borderColor: "#e8e2d8" }}>
          {[1, 2, 3].map((s) => (
            <div key={s} className="flex-1 h-1 rounded-full transition-all duration-300"
              style={{ background: s <= step ? "#e8a020" : "#e0dbd0" }} />
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">

          {/* ── STEP 1 ── */}
          {step === 1 && (
            <div className="flex flex-col gap-4">
              <div className="flex items-start gap-2 px-3 py-2.5 bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/6 border border-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] rounded-xl">
                <i className="ri-information-line text-[var(--color-warning)] text-xs mt-0.5 flex-shrink-0" />
                <p className="text-[11px] text-ink-muted leading-relaxed">
                  Experience reports help the community make better buying decisions and feed into the Buyers Guide. Be factual and specific.
                </p>
              </div>

              {/* Brand — live from DB */}
              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Brand *</label>
                <div className="relative">
                  <input
                    type="text"
                    value={brandSearch}
                    onChange={(e) => { setBrandSearch(e.target.value); setBrand(""); setMatchedBrandId(null); setShowBrandDropdown(true); }}
                    onFocus={() => setShowBrandDropdown(true)}
                    placeholder="Search brands..."
                    className="w-full border rounded-xl px-4 py-2.5 text-sm text-ink placeholder-[#a0b0a4] focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)]"
                    style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }} />
                  {brand && (
                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      <i className="ri-check-line text-[var(--color-success)] text-xs" />
                      <span className="text-[10px] text-[var(--color-success)]">Matched</span>
                    </div>
                  )}
                  {showBrandDropdown && brandSearch && (
                    <div className="absolute top-full left-0 right-0 mt-1 border rounded-xl overflow-hidden z-10 max-h-48 overflow-y-auto" style={{ background: "#ffffff", borderColor: "#d6cfc4", boxShadow: "0 4px 16px color-mix(in srgb, #0000.1)" }}>
                      {filteredBrands.map((b) => (
                        <button key={b.id} onClick={() => {
                          setBrand(b.name); setBrandSearch(b.name);
                          setMatchedBrandId(b.id); setShowBrandDropdown(false);
                          setProductName(""); setProductSearch(""); setMatchedProductId(null);
                        }}
                          className="w-full text-left px-4 py-2.5 hover:bg-surface-subtle transition-colors cursor-pointer flex items-center justify-between gap-3"
                        >
                          <span className="text-sm text-ink">{b.name}</span>
                          {b.tagline && <span className="text-[10px] text-ink-faint truncate">{b.tagline}</span>}
                        </button>
                      ))}
                      {filteredBrands.length === 0 && (
                        <button onClick={() => { setBrand(brandSearch); setShowBrandDropdown(false); }}
                          className="w-full text-left px-4 py-2 text-xs text-ink-faint hover:bg-surface-subtle transition-colors cursor-pointer">
                          Use &quot;{brandSearch}&quot; (not in database)
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Product name */}
              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">
                  Product Name / Model *
                  {matchedProductId && (
                    <span className="ml-2 text-[9px] font-bold text-[var(--color-success)] normal-case">
                      <i className="ri-link-m text-[9px]" /> Linked to product database
                    </span>
                  )}
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={productSearch || productName}
                    onChange={(e) => {
                      setProductSearch(e.target.value);
                      setProductName(e.target.value);
                      setMatchedProductId(null);
                      setShowProductDropdown(true);
                    }}
                    onFocus={() => setShowProductDropdown(true)}
                    placeholder={brand ? `Search ${brand} products...` : "Select a brand first..."}
                    disabled={!brand}
                    className="w-full border rounded-xl px-4 py-2.5 text-sm text-ink placeholder-[#a0b0a4] focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] disabled:opacity-40"
                    style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }} />
                  {showProductDropdown && productMatches.length > 0 && (
                    <div className="absolute top-full left-0 right-0 mt-1 border rounded-xl overflow-hidden z-10 max-h-48 overflow-y-auto" style={{ background: "#ffffff", borderColor: "#d6cfc4", boxShadow: "0 4px 16px color-mix(in srgb, #0000.1)" }}>
                      {productMatches.map((p) => (
                        <button key={p.id} onClick={() => {
                          setProductName(p.model_name); setProductSearch(p.model_name);
                          setMatchedProductId(p.id);
                          if (!category) setCategory(p.category);
                          setShowProductDropdown(false);
                        }}
                          className="w-full text-left px-4 py-2.5 hover:bg-surface-subtle transition-colors cursor-pointer flex items-center justify-between gap-3"
                        >
                          <span className="text-sm text-ink">{p.model_name}</span>
                          <span className="text-[10px] text-[var(--color-success)] flex-shrink-0 flex items-center gap-1">
                            <i className="ri-link-m text-[9px]" />In database
                          </span>
                        </button>
                      ))}
                      <button onClick={() => { setProductName(productSearch); setMatchedProductId(null); setShowProductDropdown(false); }}
                        className="w-full text-left px-4 py-2 text-xs text-ink-faint hover:bg-surface-subtle transition-colors cursor-pointer border-t border-[#f0ece4]">
                        Use &quot;{productSearch}&quot; (not in database)
                      </button>
                    </div>
                  )}
                </div>
                {!matchedProductId && productName && brand && (
                  <p className="text-[10px] text-ink-faint mt-1 flex items-center gap-1">
                    <i className="ri-information-line text-[10px]" />
                    No exact match found — your report will still be published, just not linked to a product page.
                  </p>
                )}
              </div>

              {/* Category */}
              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Category *</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {CATEGORIES.map((cat) => (
                    <button key={cat.id} onClick={() => setCategory(cat.id)}
                      className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-center transition-all cursor-pointer ${
                        category === cat.id ? "border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/10 text-[var(--color-warning)]" : "border-surface-border bg-surface-subtle text-ink-muted hover:bg-surface-muted hover:text-ink"
                      }`}>
                      <i className={`${cat.icon} text-sm`} />
                      <span className="text-[9px] font-semibold leading-tight">{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Purchase details */}
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Purchase Date</label>
                  <input type="month" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)}
                    className="w-full border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)]"
                    style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }} />
                </div>
                <div>
                  <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Price Paid (AUD)</label>
                  <input type="number" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} placeholder="e.g. 350"
                    className="w-full border rounded-xl px-3 py-2.5 text-sm text-ink placeholder-[#a0b0a4] focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)]"
                    style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }} />
                </div>
                <div>
                  <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Country</label>
                  <select value={purchaseCountry} onChange={(e) => setPurchaseCountry(e.target.value)}
                    className="w-full border rounded-xl px-3 py-2.5 text-sm text-ink focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] cursor-pointer"
                    style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                    {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 2 ── */}
          {step === 2 && (
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Overall Experience *</label>
                <div className="flex gap-2">
                  {(["positive", "negative", "mixed"] as const).map((type) => {
                    const cfg = expTypeConfig[type];
                    return (
                      <button key={type} onClick={() => setExperienceType(type)}
                        className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-bold transition-all cursor-pointer ${
                          experienceType === type ? `${cfg.bg} ${cfg.border}` : "border-surface-border bg-surface-subtle text-ink-muted hover:bg-surface-muted"
                        }`} style={{ color: experienceType === type ? cfg.color : undefined }}>
                        <i className={cfg.icon} />{cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Experience Type *</label>
                <div className="flex flex-wrap gap-1.5">
                  {ISSUE_TYPES.map((issue) => (
                    <button key={issue} onClick={() => setIssueType(issue)}
                      className={`text-xs px-3 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                        issueType === issue ? "bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15 border-[color-mix(in_srgb,var(--color-warning)_35%,transparent)] text-[var(--color-warning)]" : "border-[#d6cfc4] text-ink-muted hover:border-[#c8c0b4] hover:text-ink"
                      }`}>{issue}</button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Report Title * <span className="text-ink-faint font-normal normal-case">(min 10 chars)</span></label>
                <input type="text" value={title} onChange={(e) => setTitle(e.target.value.slice(0, 120))}
                  placeholder={`e.g. "${brand || "Product"} failed after 8 months — warranty handled well"`}
                  className="w-full border rounded-xl px-4 py-2.5 text-sm text-ink placeholder-[#a0b0a4] focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)]"
                  style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }} />
                <p className="text-[10px] text-ink-faint mt-1">{title.length}/120</p>
              </div>

              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Full Experience * <span className="text-ink-faint font-normal normal-case">(min 30 chars)</span></label>
                <textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 2000))}
                  placeholder="Describe what happened in detail — when it occurred, what you tried, how the brand responded, and the outcome."
                  rows={5} className="w-full border rounded-xl px-4 py-2.5 text-sm text-ink placeholder-[#a0b0a4] focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)] resize-none leading-relaxed"
                  style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }} />
                <p className="text-[10px] text-ink-faint mt-1">{body.length}/2000</p>
              </div>

              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Resolution Status *</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {RESOLUTION_STATUSES.map((rs) => (
                    <button key={rs.id} onClick={() => setResolutionStatus(rs.id)}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-xl border text-center transition-all cursor-pointer ${
                        resolutionStatus === rs.id ? "border-[#c8c0b4] bg-surface-muted" : "border-surface-border bg-surface-subtle hover:bg-surface-muted"
                      }`}>
                      <i className={`${rs.icon} text-sm`} style={{ color: resolutionStatus === rs.id ? rs.color : "#a0b0a4" }} />
                      <span className="text-[9px] font-semibold text-ink-muted leading-tight">{rs.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {resolutionStatus !== "na" && (
                <div>
                  <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Resolution Detail <span className="text-ink-faint font-normal normal-case">(optional)</span></label>
                  <input type="text" value={resolutionDetail} onChange={(e) => setResolutionDetail(e.target.value.slice(0, 300))}
                    placeholder="e.g. Replaced under warranty after 3 weeks, no questions asked"
                    className="w-full border rounded-xl px-4 py-2.5 text-sm text-ink placeholder-[#a0b0a4] focus:outline-none focus:border-[color-mix(in_srgb,var(--color-warning)_40%,transparent)]"
                    style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }} />
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-2 block">Photos <span className="text-ink-faint font-normal normal-case">(optional, max 3)</span></label>
                {photoPreviews.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    {photoPreviews.map((src, i) => (
                      <div key={i} className="relative rounded-xl overflow-hidden aspect-video" style={{ background: "#f0ece4" }}>
                        <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" />
                        <button onClick={() => removePhoto(i)} className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center rounded-full bg-black/60 text-white cursor-pointer">
                          <i className="ri-close-line text-[10px]" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {photos.length < 3 && (
                  <button onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed text-xs text-ink-faint hover:text-ink-muted hover:border-[#c8c0b4] transition-colors cursor-pointer"
                    style={{ borderColor: "var(--color-surface-border)" }}>
                    <i className="ri-image-add-line" />Add photo evidence
                  </button>
                )}
                <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden" onChange={handlePhotoSelect} />
              </div>
            </div>
          )}

          {/* ── STEP 3 ── */}
          {step === 3 && (
            <div className="flex flex-col gap-5">
              <div className="rounded-xl p-4" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/15 flex-shrink-0">
                    <i className={`${expTypeConfig[experienceType].icon} text-sm`} style={{ color: expTypeConfig[experienceType].color }} />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-ink">{brand} — {productName}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p className="text-[10px] text-ink-muted">{issueType}</p>
                      {matchedProductId && (
                        <span className="text-[9px] text-[var(--color-success)] flex items-center gap-0.5">
                          <i className="ri-link-m text-[9px]" />Linked to product DB
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-ink-muted leading-relaxed line-clamp-2">{title}</p>
              </div>

              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-3 block">Overall Rating *</label>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button key={star} onClick={() => setRating(star)}
                      className="w-10 h-10 flex items-center justify-center rounded-xl transition-all cursor-pointer hover:scale-110"
                      style={{ background: star <= rating ? "rgba(232,160,32,0.15)" : "#f0ece4" }}>
                      <i className={`${star <= rating ? "ri-star-fill" : "ri-star-line"} text-xl`} style={{ color: star <= rating ? "#e8a020" : "#c0ccc4" }} />
                    </button>
                  ))}
                  <span className="ml-2 text-sm font-bold text-ink-muted">
                    {rating === 1 ? "Very poor" : rating === 2 ? "Poor" : rating === 3 ? "Average" : rating === 4 ? "Good" : "Excellent"}
                  </span>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-ink-muted uppercase tracking-widest mb-3 block">Would you recommend this product? *</label>
                <div className="flex gap-3">
                  <button onClick={() => setWouldRecommend(true)}
                    className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-bold transition-all cursor-pointer ${
                      wouldRecommend === true ? "bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/15 border-[color-mix(in_srgb,var(--color-success)_35%,transparent)] text-[var(--color-success)]" : "border-surface-border text-ink-muted hover:bg-surface-muted"
                    }`}>
                    <i className="ri-thumb-up-line" />Yes, recommend
                  </button>
                  <button onClick={() => setWouldRecommend(false)}
                    className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border text-sm font-bold transition-all cursor-pointer ${
                      wouldRecommend === false ? "bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]0/15 border-[color-mix(in_srgb,var(--color-danger)_35%,transparent)] text-[var(--color-danger)]" : "border-surface-border text-ink-muted hover:bg-surface-muted"
                    }`}>
                    <i className="ri-thumb-down-line" />Would not recommend
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-2 px-3 py-2.5 bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-xl">
                <i className="ri-time-line text-[var(--color-warning)] text-xs mt-0.5 flex-shrink-0" />
                <p className="text-[11px] text-[var(--color-warning)]/70 leading-relaxed">
                  Your report will be reviewed before going live. Usually reviewed within 24 hours.
                </p>
              </div>

              {error && (
                <div className="flex items-center gap-2 px-3 py-2 bg-[color-mix(in_srgb,var(--color-danger)_10%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-xl text-xs text-[var(--color-danger)]">
                  <i className="ri-error-warning-line flex-shrink-0" />{error}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-t flex-shrink-0" style={{ borderColor: "var(--color-surface-border)" }}>
          <button onClick={() => step > 1 ? setStep(step - 1) : onClose()}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl border text-ink-muted hover:text-ink hover:bg-surface-muted text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            style={{ borderColor: "var(--color-surface-border)" }}>
            <i className="ri-arrow-left-line text-sm" />
            {step === 1 ? "Cancel" : "Back"}
          </button>
          {step < 3 ? (
            <button onClick={() => setStep(step + 1)} disabled={step === 1 ? !canProceedStep1 : !canProceedStep2}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0 hover:bg-[var(--color-warning)] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap">
              Continue <i className="ri-arrow-right-line text-sm" />
            </button>
          ) : (
            <button onClick={handleSubmit} disabled={submitting || !canSubmit}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0 hover:bg-[var(--color-warning)] text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap">
              {submitting
                ? <><div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Submitting...</>
                : <><i className="ri-send-plane-line" />Submit Report</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
