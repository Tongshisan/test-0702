import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import LoginModal from "@/components/feature/LoginModal";
import { useEscClose } from "@/hooks/useEscClose";
import { usePalette } from "@/hooks/usePalette";

export type RequestType = "brand" | "product" | "load";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultType?: RequestType;
}

const CATEGORIES = [
  { value: "battery", label: "Battery" },
  { value: "inverter", label: "Inverter" },
  { value: "solar_panel", label: "Solar Panel" },
  { value: "mppt_charger", label: "MPPT Charger" },
  { value: "dc_dc_charger", label: "DC-DC Charger" },
  { value: "other", label: "Other" },
];

const LOAD_CATEGORIES_DC = [
  "Lighting", "Refrigeration", "Electronics", "Ventilation", "Heating",
  "Plumbing", "Navigation", "Safety", "Entertainment", "Tools", "Cooking", "Climate",
];
const LOAD_CATEGORIES_AC = [
  "Cooking", "Refrigeration", "Climate", "Hot Water", "Entertainment",
  "Electronics", "Laundry", "Power Tools", "Plumbing", "Transport",
];

const TYPE_TABS: { id: RequestType; label: string; icon: string; desc: string }[] = [
  { id: "brand", icon: "ri-building-line", label: "Brand", desc: "A brand not in the wizard" },
  { id: "product", icon: "ri-box-3-line", label: "Product", desc: "A specific product / model" },
  { id: "load", icon: "ri-plug-line", label: "Load", desc: "A DC or AC load for the calculator" },
];

export default function SubmitRequestModal({ isOpen, onClose, defaultType = "brand" }: Props) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const palette = usePalette();
  const [loginOpen, setLoginOpen] = useState(false);
  const [activeType, setActiveType] = useState<RequestType>(defaultType);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // Brand fields
  const [brandName, setBrandName] = useState("");
  const [brandCategory, setBrandCategory] = useState("");
  const [brandReason, setBrandReason] = useState("");

  // Product fields
  const [prodBrand, setProdBrand] = useState("");
  const [prodName, setProdName] = useState("");
  const [prodCategory, setProdCategory] = useState("");
  const [prodReason, setProdReason] = useState("");
  const [prodUrl, setProdUrl] = useState("");

  // Load fields
  const [loadName, setLoadName] = useState("");
  const [loadType, setLoadType] = useState<"dc" | "ac">("dc");
  const [loadWatts, setLoadWatts] = useState<string>("");
  const [loadCategory, setLoadCategory] = useState("");
  const [loadDesc, setLoadDesc] = useState("");

  const T = {
    accent: palette.primary,
    bg: "var(--color-surface)",
    surface: "var(--color-surface-subtle)",
    border: "var(--color-surface-border)",
    text: "var(--color-ink)",
    textMuted: "var(--color-ink-muted)",
    textFaint: "var(--color-ink-faint)",
  };

  useEscClose(onClose, {
    enabled: isOpen,
    confirmIfDirty: true,
    isDirty: brandName.trim().length > 0,
    confirmMessage: "You have unsaved request data. Are you sure you want to close?",
  });

  if (!isOpen) return null;

  const handleClose = () => {
    setSubmitted(false);
    onClose();
  };

  const resetForms = () => {
    setBrandName(""); setBrandCategory(""); setBrandReason("");
    setProdBrand(""); setProdName(""); setProdCategory(""); setProdReason(""); setProdUrl("");
    setLoadName(""); setLoadType("dc"); setLoadWatts(""); setLoadCategory(""); setLoadDesc("");
  };

  const handleSubmit = async () => {
    if (!user) { setLoginOpen(true); return; }

    if (activeType === "brand" && !brandName.trim()) { showToast("Brand name is required", "error"); return; }
    if (activeType === "product" && (!prodBrand.trim() || !prodName.trim())) { showToast("Brand and product name are required", "error"); return; }
    if (activeType === "load" && !loadName.trim()) { showToast("Load name is required", "error"); return; }

    setSubmitting(true);
    let error = null;

    if (activeType === "brand") {
      ({ error } = await supabase.from("brand_requests").insert({
        brand_name: brandName.trim(),
        category: brandCategory || null,
        reason: brandReason.trim() || null,
        submitted_by: user.id,
        submitter_email: user.email ?? null,
        status: "pending",
      }));
    } else if (activeType === "product") {
      ({ error } = await supabase.from("product_requests").insert({
        user_id: user.id,
        submitter_email: user.email ?? null,
        brand_name: prodBrand.trim(),
        product_name: prodName.trim(),
        category: prodCategory || null,
        reason: prodReason.trim() || null,
        product_url: prodUrl.trim() || null,
        status: "pending",
      }));
    } else {
      ({ error } = await supabase.from("load_requests").insert({
        user_id: user.id,
        submitter_email: user.email ?? null,
        load_name: loadName.trim(),
        load_type: loadType,
        typical_watts: loadWatts ? parseInt(loadWatts) : null,
        category: loadCategory || null,
        description: loadDesc.trim() || null,
        status: "pending",
      }));
    }

    if (error) {
      showToast("Failed to submit request", "error");
    } else {
      // Fire unified-notify (non-blocking)
      const notifyType = activeType === "brand" ? "brand_request" : activeType === "product" ? "product_request" : "load_request";
      const notifyRecord = activeType === "brand"
        ? { brand_name: brandName.trim(), category: brandCategory || null, reason: brandReason.trim() || null, submitted_by: user?.id, submitter_email: user?.email }
        : activeType === "product"
        ? { brand_name: prodBrand.trim(), product_name: prodName.trim(), category: prodCategory || null, reason: prodReason.trim() || null, user_id: user?.id, submitter_email: user?.email }
        : { load_name: loadName.trim(), load_type: loadType, typical_watts: loadWatts ? parseInt(loadWatts) : null, category: loadCategory || null, description: loadDesc.trim() || null, user_id: user?.id, submitter_email: user?.email };
      fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/unified-notify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: notifyType, record: notifyRecord }),
      }).catch(() => {});
      setSubmitted(true);
      resetForms();
      showToast("Request submitted — thanks!", "success");
    }
    setSubmitting(false);
  };

  const loadCategories = loadType === "dc" ? LOAD_CATEGORIES_DC : LOAD_CATEGORIES_AC;

  const inputCls = "w-full rounded-xl px-3 py-2.5 text-sm focus:outline-none transition-colors";
  const inputStyle = {
    background: T.surface,
    border: `1px solid ${T.border}`,
    color: T.text,
  };

  return (
    <>
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={handleClose} />
        <div
          className="relative w-full max-w-lg rounded-2xl flex flex-col max-h-[90vh]"
          style={{ background: T.bg, border: `1px solid ${T.border}` }}
        >

          {/* Header */}
          <div
            className="flex items-center justify-between px-5 pt-5 pb-4 flex-shrink-0"
            style={{ borderBottom: `1px solid ${T.border}` }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `color-mix(in srgb, ${T.accent} 12%, transparent)` }}
              >
                <i className="ri-add-circle-line text-base" style={{ color: T.accent }} />
              </div>
              <div>
                <h3 className="text-base font-bold" style={{ color: T.text }}>Submit a Request</h3>
                <p className="text-xs mt-0.5" style={{ color: T.textFaint }}>Help us grow the database</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
              style={{ color: T.textFaint }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = `color-mix(in srgb, ${T.accent} 8%, transparent)`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <i className="ri-close-line" />
            </button>
          </div>

          {submitted ? (
            <div className="flex flex-col items-center justify-center py-14 px-6 text-center">
              <div
                className="w-14 h-14 flex items-center justify-center rounded-2xl mb-4"
                style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}
              >
                <i className="ri-check-double-line text-[var(--color-success)] text-2xl" />
              </div>
              <p className="text-lg font-bold mb-1" style={{ color: T.text }}>Request submitted!</p>
              <p className="text-sm leading-relaxed mb-6" style={{ color: T.textMuted }}>
                We&apos;ll review it and update the status in your profile. Thanks for helping improve the platform.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => { setSubmitted(false); resetForms(); }}
                  className="px-4 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap"
                  style={{ border: `1px solid ${T.border}`, color: T.textMuted }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = T.text; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = T.textMuted; }}
                >
                  Submit another
                </button>
                <button
                  onClick={handleClose}
                  className="px-5 py-2 rounded-xl text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  style={{ background: T.accent }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Type tabs */}
              <div className="px-5 pt-4 flex-shrink-0">
                <div className="flex gap-2">
                  {TYPE_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveType(tab.id)}
                      className="flex-1 flex flex-col items-center gap-1 py-2.5 px-2 rounded-xl border text-center transition-all cursor-pointer"
                      style={
                        activeType === tab.id
                          ? { background: `color-mix(in srgb, ${T.accent} 10%, transparent)`, borderColor: `color-mix(in srgb, ${T.accent} 35%, transparent)`, color: T.accent }
                          : { background: T.surface, borderColor: T.border, color: T.textFaint }
                      }
                      onMouseEnter={(e) => {
                        if (activeType !== tab.id) {
                          (e.currentTarget as HTMLElement).style.color = T.textMuted;
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (activeType !== tab.id) {
                          (e.currentTarget as HTMLElement).style.color = T.textFaint;
                        }
                      }}
                    >
                      <div className="w-6 h-6 flex items-center justify-center">
                        <i className={`${tab.icon} text-base`} />
                      </div>
                      <span className="text-xs font-bold">{tab.label}</span>
                      <span className="text-[9px] leading-tight opacity-70">{tab.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Form body */}
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">

                {/* ── Brand form ── */}
                {activeType === "brand" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>
                        Brand Name <span style={{ color: T.accent }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        placeholder="e.g. Victron Energy"
                        className={inputCls}
                        style={inputStyle}
                        onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 60%, transparent)`; }}
                        onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>Category</label>
                      <select
                        value={brandCategory}
                        onChange={(e) => setBrandCategory(e.target.value)}
                        className={`${inputCls} cursor-pointer`}
                        style={inputStyle}
                      >
                        <option value="">Select category (optional)</option>
                        {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>Why should we add this brand?</label>
                      <textarea
                        value={brandReason}
                        onChange={(e) => setBrandReason(e.target.value)}
                        placeholder="Tell us why this brand is worth adding..."
                        rows={3}
                        maxLength={500}
                        className={`${inputCls} resize-none`}
                        style={inputStyle}
                        onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 60%, transparent)`; }}
                        onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                      />
                      <p className="text-[10px] text-right mt-1" style={{ color: T.textFaint }}>{brandReason.length}/500</p>
                    </div>
                  </>
                )}

                {/* ── Product form ── */}
                {activeType === "product" && (
                  <>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>
                          Brand <span style={{ color: T.accent }}>*</span>
                        </label>
                        <input
                          type="text"
                          value={prodBrand}
                          onChange={(e) => setProdBrand(e.target.value)}
                          placeholder="e.g. Victron"
                          className={inputCls}
                          style={inputStyle}
                          onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 60%, transparent)`; }}
                          onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>
                          Product / Model <span style={{ color: T.accent }}>*</span>
                        </label>
                        <input
                          type="text"
                          value={prodName}
                          onChange={(e) => setProdName(e.target.value)}
                          placeholder="e.g. SmartSolar 100/30"
                          className={inputCls}
                          style={inputStyle}
                          onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 60%, transparent)`; }}
                          onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>Category</label>
                      <select
                        value={prodCategory}
                        onChange={(e) => setProdCategory(e.target.value)}
                        className={`${inputCls} cursor-pointer`}
                        style={inputStyle}
                      >
                        <option value="">Select category (optional)</option>
                        {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>Product Page / Datasheet URL</label>
                      <input
                        type="url"
                        value={prodUrl}
                        onChange={(e) => setProdUrl(e.target.value)}
                        placeholder="https://..."
                        className={inputCls}
                        style={inputStyle}
                        onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 60%, transparent)`; }}
                        onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>Why should we add this?</label>
                      <textarea
                        value={prodReason}
                        onChange={(e) => setProdReason(e.target.value)}
                        placeholder="Any context that would help us add it correctly..."
                        rows={3}
                        maxLength={500}
                        className={`${inputCls} resize-none`}
                        style={inputStyle}
                        onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 60%, transparent)`; }}
                        onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                      />
                      <p className="text-[10px] text-right mt-1" style={{ color: T.textFaint }}>{prodReason.length}/500</p>
                    </div>
                  </>
                )}

                {/* ── Load form ── */}
                {activeType === "load" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>
                        Load Name <span style={{ color: T.accent }}>*</span>
                      </label>
                      <input
                        type="text"
                        value={loadName}
                        onChange={(e) => setLoadName(e.target.value)}
                        placeholder="e.g. Diesel Transfer Pump"
                        className={inputCls}
                        style={inputStyle}
                        onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 60%, transparent)`; }}
                        onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>
                        Load Type <span style={{ color: T.accent }}>*</span>
                      </label>
                      <div className="flex gap-2">
                        {(["dc", "ac"] as const).map((t) => (
                          <button
                            key={t}
                            onClick={() => { setLoadType(t); setLoadCategory(""); }}
                            className="flex-1 py-2.5 rounded-xl border text-sm font-bold transition-all cursor-pointer"
                            style={
                              loadType === t
                                ? { background: `color-mix(in srgb, ${T.accent} 12%, transparent)`, borderColor: `color-mix(in srgb, ${T.accent} 40%, transparent)`, color: T.accent }
                                : { background: T.surface, borderColor: T.border, color: T.textFaint }
                            }
                          >
                            {t.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>Typical Watts</label>
                        <input
                          type="number"
                          value={loadWatts}
                          onChange={(e) => setLoadWatts(e.target.value)}
                          placeholder="e.g. 120"
                          min={1}
                          className={inputCls}
                          style={inputStyle}
                          onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 60%, transparent)`; }}
                          onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>Category</label>
                        <select
                          value={loadCategory}
                          onChange={(e) => setLoadCategory(e.target.value)}
                          className={`${inputCls} cursor-pointer`}
                          style={inputStyle}
                        >
                          <option value="">Category (optional)</option>
                          {loadCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider mb-1.5" style={{ color: T.textFaint }}>Description / Notes</label>
                      <textarea
                        value={loadDesc}
                        onChange={(e) => setLoadDesc(e.target.value)}
                        placeholder="Any details that would help us add it accurately (duty cycle, peak watts, typical use case)..."
                        rows={3}
                        maxLength={500}
                        className={`${inputCls} resize-none`}
                        style={inputStyle}
                        onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = `color-mix(in srgb, ${T.accent} 60%, transparent)`; }}
                        onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = T.border; }}
                      />
                      <p className="text-[10px] text-right mt-1" style={{ color: T.textFaint }}>{loadDesc.length}/500</p>
                    </div>
                  </>
                )}

                {/* Login prompt */}
                {!user && (
                  <div
                    className="rounded-xl p-3 flex items-center gap-3"
                    style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.2)" }}
                  >
                    <div className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(245,158,11,0.12)" }}>
                      <i className="ri-lock-line text-[var(--color-warning)] text-sm" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[var(--color-warning)]">Sign in required</p>
                      <p className="text-[10px] text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)] mt-0.5">You need an account to track your submissions</p>
                    </div>
                    <button
                      onClick={() => setLoginOpen(true)}
                      className="text-xs font-bold text-[var(--color-warning)] hover:text-[color-mix(in_srgb,var(--color-warning)_70%,transparent)] cursor-pointer whitespace-nowrap"
                    >
                      Sign in
                    </button>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div
                className="px-5 pb-5 pt-3 flex-shrink-0 flex items-center justify-between gap-3"
                style={{ borderTop: `1px solid ${T.border}` }}
              >
                <p className="text-[10px] leading-relaxed" style={{ color: T.textFaint }}>
                  Submissions are reviewed manually. You&apos;ll see the status in your profile.
                </p>
                <button
                  onClick={handleSubmit}
                  disabled={submitting || !user}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-bold transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap flex-shrink-0"
                  style={{ background: T.accent }}
                  onMouseEnter={(e) => { if (!submitting && user) (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
                >
                  {submitting ? (
                    <><div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />Submitting...</>
                  ) : (
                    <><i className="ri-send-plane-line" />Submit</>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <LoginModal open={loginOpen} onClose={() => setLoginOpen(false)} />
    </>
  );
}
