import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { usePalette } from "@/hooks/usePalette";

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY;

interface Product {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  manual_url: string | null;
  status: string;
}

interface LookupResult {
  manual_url: string | null;
  confidence: "high" | "medium" | "low";
  notes: string;
}

const CATEGORY_ICONS: Record<string, string> = {
  battery: "ri-battery-2-charge-line",
  inverter: "ri-plug-line",
  solar_panel: "ri-sun-foggy-line",
  mppt_charger: "ri-sun-line",
  dc_dc_charger: "ri-git-branch-line",
  alternator_charger: "ri-car-line",
};

const CATEGORY_COLORS: Record<string, string> = {
  battery: "#16a34a",
  inverter: "#ea580c",
  solar_panel: "#d97706",
  mppt_charger: "#d97706",
  dc_dc_charger: "#0284c7",
  alternator_charger: "#0284c7",
};

const CONFIDENCE_CONFIG = {
  high:   { label: "High",   style: { background: "rgba(34,197,94,0.08)",  border: "1px solid rgba(34,197,94,0.25)",  color: "#15803d" } },
  medium: { label: "Medium", style: { background: "rgba(234,179,8,0.08)",  border: "1px solid rgba(234,179,8,0.25)",  color: "#a16207" } },
  low:    { label: "Low",    style: { background: "var(--color-surface-muted)", border: "1px solid var(--color-border)", color: "var(--color-ink-faint)" } },
};

export default function ManualUrlsTab() {
  const { showToast } = useToast();
  const palette = usePalette();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterMode, setFilterMode] = useState<"missing" | "all">("missing");
  const [filterCategory, setFilterCategory] = useState("all");
  const [editUrls, setEditUrls] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState<string | null>(null);
  const [bulkLooking, setBulkLooking] = useState(false);
  const [lookupResults, setLookupResults] = useState<Record<string, LookupResult>>({});
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);

  const accent = palette.learn;
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const loadProducts = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase.from("products").select("id, brand, model_name, category, manual_url, status").eq("status", "approved").order("brand");
    if (data) {
      setProducts(data as Product[]);
      const urls: Record<string, string> = {};
      (data as Product[]).forEach((p) => { urls[p.id] = p.manual_url ?? ""; });
      setEditUrls(urls);
    }
    setLoading(false);
  }, []);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const saveUrl = async (id: string) => {
    setSaving(id);
    const url = editUrls[id]?.trim() || null;
    const { error } = await supabase.from("products").update({ manual_url: url }).eq("id", id);
    if (error) { showToast("Save failed", "error"); } else {
      setProducts((prev) => prev.map((p) => p.id === id ? { ...p, manual_url: url } : p));
      showToast("Manual URL saved", "success");
    }
    setSaving(null);
  };

  const lookupSingle = async (product: Product) => {
    setLookingUp(product.id);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/smart-search`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
        body: JSON.stringify({ mode: "manual-url-lookup", query: "lookup", productData: { brand: product.brand, model_name: product.model_name, category: product.category } }),
      });
      const data: LookupResult = await res.json();
      setLookupResults((prev) => ({ ...prev, [product.id]: data }));
      if (data.manual_url) setEditUrls((prev) => ({ ...prev, [product.id]: data.manual_url! }));
    } catch { showToast("Lookup failed", "error"); }
    setLookingUp(null);
  };

  const bulkLookup = async () => {
    const missing = products.filter((p) => !p.manual_url && !editUrls[p.id]);
    if (missing.length === 0) { showToast("No products missing manual URLs", "info"); return; }
    setBulkLooking(true);
    setBulkProgress({ done: 0, total: missing.length });
    for (let i = 0; i < missing.length; i++) {
      const product = missing[i];
      try {
        const res = await fetch(`${SUPABASE_URL}/functions/v1/smart-search`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
          body: JSON.stringify({ mode: "manual-url-lookup", query: "lookup", productData: { brand: product.brand, model_name: product.model_name, category: product.category } }),
        });
        const data: LookupResult = await res.json();
        setLookupResults((prev) => ({ ...prev, [product.id]: data }));
        if (data.manual_url) setEditUrls((prev) => ({ ...prev, [product.id]: data.manual_url! }));
      } catch { /* continue */ }
      setBulkProgress({ done: i + 1, total: missing.length });
      await new Promise((r) => setTimeout(r, 300));
    }
    setBulkLooking(false);
    setBulkProgress(null);
    showToast("Bulk lookup complete", "success");
  };

  const categories = [...new Set(products.map((p) => p.category))].sort();
  const filtered = products.filter((p) => {
    const modeMatch = filterMode === "all" || !p.manual_url;
    const catMatch = filterCategory === "all" || p.category === filterCategory;
    return modeMatch && catMatch;
  });
  const withUrl = products.filter((p) => p.manual_url).length;
  const withPending = Object.entries(editUrls).filter(([id, url]) => {
    const product = products.find((p) => p.id === id);
    return url && url !== (product?.manual_url ?? "");
  }).length;

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h2 className="text-lg font-bold" style={{ color: text }}>Product Manuals</h2>
          <p className="text-sm mt-0.5" style={{ color: textMuted }}>
            {withUrl} of {products.length} products have datasheet / manual URLs
            {withPending > 0 && <span className="ml-2 font-semibold" style={{ color: "#d97706" }}>{withPending} unsaved changes</span>}
          </p>
          {/* Coverage bar */}
          <div className="mt-2 w-48 h-1.5 rounded-full overflow-hidden" style={{ background: "var(--color-border)" }}>
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${products.length > 0 ? (withUrl / products.length) * 100 : 0}%`, background: "#16a34a" }}
            />
          </div>
          <p className="text-[10px] mt-1" style={{ color: textFaint }}>
            {products.length > 0 ? Math.round((withUrl / products.length) * 100) : 0}% coverage
          </p>
        </div>
        <button
          onClick={bulkLookup}
          disabled={bulkLooking}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          style={{ background: `${accent}10`, border: `1px solid ${accent}25`, color: accent }}
        >
          {bulkLooking ? (
            <><div className="w-3.5 h-3.5 border rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
            {bulkProgress ? `${bulkProgress.done} / ${bulkProgress.total}` : "Looking up..."}</>
          ) : (
            <><i className="ri-robot-2-line text-sm" />AI Auto-fill Missing</>
          )}
        </button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: sidebarBg, border: `1px solid ${border}` }}>
          {(["missing", "all"] as const).map((m) => (
            <button key={m} onClick={() => setFilterMode(m)}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap"
              style={filterMode === m ? { background: accent, color: "white" } : { color: textMuted }}>
              {m === "missing" ? "Missing URL" : "All Products"}
            </button>
          ))}
        </div>
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="rounded-xl px-3 py-2 text-sm focus:outline-none cursor-pointer"
          style={{ background: cardBg, border: `1px solid ${border}`, color: text }}
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c.replace(/_/g, " ")}</option>
          ))}
        </select>
        <p className="text-xs ml-auto" style={{ color: textFaint }}>{filtered.length} products shown</p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl gap-3" style={{ border: `1px dashed ${border}`, background: sidebarBg }}>
          <div className="w-12 h-12 flex items-center justify-center rounded-2xl" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)" }}>
            <i className="ri-checkbox-circle-line text-2xl" style={{ color: "#16a34a" }} />
          </div>
          <p className="text-sm font-medium" style={{ color: textMuted }}>
            {filterMode === "missing" ? "All products have manual URLs!" : "No products found"}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((product) => {
            const color = CATEGORY_COLORS[product.category] ?? accent;
            const icon = CATEGORY_ICONS[product.category] ?? "ri-stack-line";
            const currentUrl = editUrls[product.id] ?? "";
            const hasChanged = currentUrl !== (product.manual_url ?? "");
            const lookup = lookupResults[product.id];
            const isLookingUpThis = lookingUp === product.id;

            return (
              <div key={product.id} className="rounded-xl p-4" style={{ background: cardBg, border: `1px solid ${border}` }}>
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5" style={{ backgroundColor: `${color}10`, border: `1px solid ${color}20` }}>
                    <i className={`${icon} text-sm`} style={{ color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <p className="text-sm font-bold" style={{ color: text }}>{product.brand} {product.model_name}</p>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full capitalize" style={{ background: sidebarBg, border: `1px solid ${border}`, color: textFaint }}>
                        {product.category.replace(/_/g, " ")}
                      </span>
                      {product.manual_url && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.2)", color: "#15803d" }}>
                          Has URL
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={currentUrl}
                        onChange={(e) => setEditUrls((prev) => ({ ...prev, [product.id]: e.target.value }))}
                        placeholder="https://...manual.pdf"
                        className="flex-1 rounded-lg px-3 py-2 text-xs focus:outline-none transition-colors min-w-0"
                        style={{ background: sidebarBg, border: `1px solid ${border}`, color: text }}
                        onFocus={(e) => { (e.currentTarget as HTMLElement).style.borderColor = accent; }}
                        onBlur={(e) => { (e.currentTarget as HTMLElement).style.borderColor = border; }}
                      />
                      {currentUrl && (
                        <a href={currentUrl} target="_blank" rel="noopener noreferrer nofollow"
                          className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer flex-shrink-0"
                          style={{ border: `1px solid ${border}`, color: textFaint }}>
                          <i className="ri-external-link-line text-xs" />
                        </a>
                      )}
                      <button
                        onClick={() => lookupSingle(product)}
                        disabled={isLookingUpThis || bulkLooking}
                        className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer flex-shrink-0 disabled:opacity-40"
                        style={{ border: `1px solid ${accent}20`, background: `${accent}08`, color: accent }}
                        title="AI lookup"
                      >
                        {isLookingUpThis
                          ? <div className="w-3 h-3 border rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
                          : <i className="ri-robot-2-line text-xs" />}
                      </button>
                      {hasChanged && (
                        <button
                          onClick={() => saveUrl(product.id)}
                          disabled={saving === product.id}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap flex-shrink-0"
                          style={{ background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)", color: "#15803d" }}
                        >
                          {saving === product.id
                            ? <div className="w-3 h-3 border rounded-full animate-spin" style={{ borderColor: "rgba(34,197,94,0.3)", borderTopColor: "#15803d" }} />
                            : <i className="ri-save-3-line text-xs" />}
                          Save
                        </button>
                      )}
                    </div>

                    {lookup && (
                      <div className="mt-2 flex items-start gap-2">
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={CONFIDENCE_CONFIG[lookup.confidence].style}>
                          {CONFIDENCE_CONFIG[lookup.confidence].label}
                        </span>
                        <p className="text-[10px] leading-relaxed" style={{ color: textMuted }}>
                          {lookup.notes}
                          {lookup.manual_url && <span className="ml-1" style={{ color: "#15803d" }}>— URL pre-filled above</span>}
                          {!lookup.manual_url && <span className="ml-1" style={{ color: textFaint }}>— no URL found, paste manually</span>}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
