import { useState } from "react";
import { supabase } from "@/lib/supabase";

const NOTIFY_URL = "https://brphbpdwbluahdhyasjt.supabase.co/functions/v1/unified-notify";

interface ProductRequestInlineProps {
  /** DB category slug e.g. "battery", "inverter", "solar_panel" */
  category: string;
  /** Human label e.g. "Battery", "Inverter" */
  categoryLabel: string;
  /** Pre-fill brand/model from whatever the user searched */
  prefillQuery?: string;
  /** Accent colour for the component */
  accentColor?: string;
  /** Called after a successful submission */
  onSubmitted?: (brandModel: string) => void;
  /** Compact mode — smaller padding, used inside wizard steps */
  compact?: boolean;
  /** Pre-fill panel_type tag (e.g. "Portable") — shown as a hidden note in the request */
  panelType?: string;
}

/**
 * Shared inline product request form.
 * Drop this anywhere a product search returns no results.
 * Handles duplicate check, submission, and email notification.
 */
export default function ProductRequestInline({
  category,
  categoryLabel,
  prefillQuery = "",
  accentColor = "#f97316",
  onSubmitted,
  compact = false,
  panelType,
}: ProductRequestInlineProps) {
  const parts = prefillQuery.trim().split(" ");
  const [brand, setBrand] = useState(parts[0] ?? "");
  const [model, setModel] = useState(parts.slice(1).join(" "));
  const [productUrl, setProductUrl] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [duplicateMatch, setDuplicateMatch] = useState<{ brand: string; model_name: string } | null>(null);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);
  const [open, setOpen] = useState(false);

  const checkDuplicate = async (b: string, m: string) => {
    if (!b.trim() || !m.trim()) { setDuplicateMatch(null); return; }
    setCheckingDuplicate(true);
    const { data } = await supabase
      .from("products")
      .select("brand, model_name")
      .eq("category", category)
      .ilike("brand", `%${b.trim()}%`)
      .ilike("model_name", `%${m.trim()}%`)
      .limit(1)
      .maybeSingle();
    setDuplicateMatch(data ?? null);
    setCheckingDuplicate(false);
  };

  const handleSubmit = async () => {
    if (!brand.trim() || !model.trim()) return;
    setSubmitting(true);
    const reasonText = reason.trim()
      || `Requested via ${categoryLabel} selector — not found in database${panelType ? ` [panel_type: ${panelType}]` : ""}`;
    const { data: inserted } = await supabase
      .from("product_requests")
      .insert({
        brand_name: brand.trim(),
        product_name: model.trim(),
        category,
        product_url: productUrl.trim() || null,
        reason: reasonText,
        status: "pending",
      })
      .select()
      .maybeSingle();

    if (inserted) {
      fetch(NOTIFY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "product_request", record: inserted }),
      }).catch(() => {/* non-blocking */});
    }

    // Store timestamp for "requested X ago" display
    const key = `product_request_${brand.trim().toLowerCase()}_${model.trim().toLowerCase()}`;
    try { localStorage.setItem(key, new Date().toISOString()); } catch { /* ignore */ }

    setSubmitting(false);
    setSubmitted(true);
    onSubmitted?.(`${brand.trim()} ${model.trim()}`);
  };

  if (submitted) {
    return (
      <div className={`rounded-xl border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/8 flex items-center gap-3 ${compact ? "px-3 py-2.5" : "px-4 py-3"}`}>
        <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-success)_5%,transparent)]0/15 flex-shrink-0">
          <i className="ri-check-line text-[var(--color-success)] text-sm" />
        </div>
        <div>
          <p className="text-xs font-bold text-[var(--color-success)]">Request submitted!</p>
          <p className="text-[10px] text-[var(--color-success)]/60 mt-0.5">
            We&apos;ll verify and add <strong className="text-[var(--color-success)]/80">{brand} {model}</strong> to the database — usually within 24–48hrs.
          </p>
        </div>
      </div>
    );
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className={`w-full flex items-center gap-2.5 rounded-xl border border-dashed transition-all cursor-pointer group ${
          compact ? "px-3 py-2.5 border-white/10 hover:border-white/20 bg-white/2 hover:bg-white/4" : "px-4 py-3 border-white/10 hover:border-white/20 bg-white/2 hover:bg-white/4"
        }`}
      >
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 transition-colors"
          style={{ backgroundColor: `${accentColor}15` }}
        >
          <i className="ri-add-circle-line text-sm" style={{ color: accentColor }} />
        </div>
        <div className="flex-1 text-left min-w-0">
          <p className="text-xs font-semibold text-white/60 group-hover:text-white/80 transition-colors">
            Can&apos;t find your {categoryLabel.toLowerCase()}?
          </p>
          <p className="text-[10px] text-white/25 mt-0.5">
            Request it be added to the database — usually within 24–48hrs
          </p>
        </div>
        <i className="ri-arrow-right-line text-white/20 text-xs flex-shrink-0 group-hover:text-white/40 transition-colors" />
      </button>
    );
  }

  return (
    <div className={`rounded-xl border border-white/12 bg-white/3 ${compact ? "p-3" : "p-4"} space-y-3`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <div
            className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0"
            style={{ backgroundColor: `${accentColor}15` }}
          >
            <i className="ri-add-circle-line text-xs" style={{ color: accentColor }} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-white">Request a {categoryLabel}</p>
            <p className="text-[9px] text-white/30">We&apos;ll verify and add it — usually 24–48hrs</p>
          </div>
        </div>
        <button
          onClick={() => setOpen(false)}
          className="text-white/20 hover:text-white/50 transition-colors cursor-pointer flex-shrink-0"
        >
          <i className="ri-close-line text-xs" />
        </button>
      </div>

      {/* Brand + Model */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <p className="text-[9px] text-white/30 uppercase tracking-widest mb-1">Brand *</p>
          <input
            type="text"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            onBlur={() => checkDuplicate(brand, model)}
            placeholder="e.g. Victron"
            className="w-full bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-white/20 outline-none focus:border-white/25 transition-colors"
          />
        </div>
        <div>
          <p className="text-[9px] text-white/30 uppercase tracking-widest mb-1">Model *</p>
          <input
            type="text"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            onBlur={() => checkDuplicate(brand, model)}
            placeholder="e.g. SmartSolar 100/30"
            className="w-full bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-white/20 outline-none focus:border-white/25 transition-colors"
          />
        </div>
      </div>

      {/* Duplicate check feedback */}
      {checkingDuplicate && (
        <div className="flex items-center gap-1.5 text-[9px] text-white/30">
          <div className="w-2.5 h-2.5 border border-white/20 border-t-white/50 rounded-full animate-spin" />
          Checking database...
        </div>
      )}
      {duplicateMatch && !checkingDuplicate && (
        <div className="flex items-start gap-2 bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)]0/8 border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] rounded-lg px-3 py-2">
          <i className="ri-error-warning-line text-[var(--color-warning)]/70 text-xs mt-0.5 flex-shrink-0" />
          <div>
            <p className="text-[10px] font-semibold text-[var(--color-warning)]/90">Possible match already in database</p>
            <p className="text-[9px] text-[var(--color-warning)]/50 mt-0.5 leading-relaxed">
              Found <strong className="text-[var(--color-warning)]/80">{duplicateMatch.brand} {duplicateMatch.model_name}</strong> — try searching for it above. It may be listed under a slightly different name.
            </p>
          </div>
        </div>
      )}

      {/* Product URL */}
      <div>
        <p className="text-[9px] text-white/30 uppercase tracking-widest mb-1">
          Product page URL <span className="normal-case text-white/20">(optional — helps us verify faster)</span>
        </p>
        <input
          type="url"
          value={productUrl}
          onChange={(e) => setProductUrl(e.target.value)}
          placeholder="https://..."
          className="w-full bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-white/20 outline-none focus:border-white/25 transition-colors"
        />
      </div>

      {/* Reason */}
      <div>
        <p className="text-[9px] text-white/30 uppercase tracking-widest mb-1">
          Why do you need this? <span className="normal-case text-white/20">(optional)</span>
        </p>
        <input
          type="text"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. It's the only 24V 200Ah option in my budget"
          className="w-full bg-black/30 border border-white/10 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-white/20 outline-none focus:border-white/25 transition-colors"
        />
      </div>

      {/* Submit */}
      <div className="flex items-center gap-2 pt-0.5">
        <button
          onClick={handleSubmit}
          disabled={submitting || !brand.trim() || !model.trim()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-white transition-all cursor-pointer disabled:opacity-40 whitespace-nowrap"
          style={{ backgroundColor: `${accentColor}25`, border: `1px solid ${accentColor}40` }}
        >
          {submitting ? (
            <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <i className="ri-send-plane-line text-[10px]" />
          )}
          {duplicateMatch ? "Submit anyway" : "Submit request"}
        </button>
        <p className="text-[9px] text-white/20 leading-tight">
          We&apos;ll email you when it&apos;s added
        </p>
      </div>
    </div>
  );
}
