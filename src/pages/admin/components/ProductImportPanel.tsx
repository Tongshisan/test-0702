import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import { usePalette } from "@/hooks/usePalette";
import SeedSprintsPanel from "./SeedSprintsPanel";

interface Feed {
  id: string;
  url: string;
  brand: string;
  category: string | null;
  region_code: string | null;
  active: boolean;
  last_synced_at: string | null;
  last_products_count: number | null;
}

interface SeedAuditEntry {
  id: string;
  run_at: string;
  triggered_by: string;
  mode: string;
  inserted: number;
  updated: number;
  skipped: number;
  duration_ms: number;
  notes: string;
}

interface ParsedProduct {
  brand: string;
  model_name: string;
  category: string;
  tier?: string;
  price_aud?: number | null;
  price_usd?: number | null;
  affiliate_url?: string;
  image_url?: string;
  notes?: string;
  specs: Record<string, unknown>;
  confidence: "high" | "medium" | "low";
  parse_issues?: string[];
}

interface BatchSeedResult {
  feedsChecked: number;
  feedResults: Array<{
    brand: string;
    url: string;
    productsFound: number;
    newProducts: number;
    error?: string;
  }>;
  parsedCount: number;
  parseFailures: Array<{ brand: string; url: string; error: string }>;
  importResult: Record<string, unknown>;
}

const SUPABASE_URL = import.meta.env.VITE_PUBLIC_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY;

const CATEGORY_LABELS: Record<string, string> = {
  battery: "Battery",
  inverter: "Inverter",
  solar_panel: "Solar Panel",
  mppt_charger: "MPPT Charger",
  dc_dc_charger: "DC-DC Charger",
  alternator_charger: "Alternator Charger",
};

export default function ProductImportPanel() {
  const palette = usePalette();
  const { showToast } = useToast();

  // Warm light theme tokens — matches the admin page
  const accent = palette.learn;
  const bg = "var(--color-surface)";
  const cardBg = "var(--color-card)";
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const surface = "#f2ede6";

  const [mode, setMode] = useState<"bulk" | "url" | "feeds" | "batch" | "history" | "sprints">("sprints");

  // ── Bulk import state ───────────────────────────────────────────────────
  const [bulkJson, setBulkJson] = useState("");
  const [bulkPreview, setBulkPreview] = useState<Array<Record<string, unknown>> | null>(null);
  const [bulkValidating, setBulkValidating] = useState(false);
  const [bulkImporting, setBulkImporting] = useState(false);
  const [bulkDryRun, setBulkDryRun] = useState(true);
  const [bulkResult, setBulkResult] = useState<Record<string, unknown> | null>(null);

  // ── URL parser state ──────────────────────────────────────────────────────
  const [parseUrl, setParseUrl] = useState("");
  const [parseRawHtml, setParseRawHtml] = useState("");
  const [parseRegion, setParseRegion] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parsedProduct, setParsedProduct] = useState<ParsedProduct | null>(null);
  const [savingParsed, setSavingParsed] = useState(false);
  const [editingSpecs, setEditingSpecs] = useState<Record<string, unknown>>();

  // ── Feed sync state ─────────────────────────────────────────────────────
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [feedsLoading, setFeedsLoading] = useState(false);
  const [syncingFeed, setSyncingFeed] = useState<string | null>(null);
  const [syncResults, setSyncResults] = useState<Record<string, unknown> | null>(null);
  const [newFeedUrl, setNewFeedUrl] = useState("");
  const [newFeedBrand, setNewFeedBrand] = useState("");
  const [newFeedCategory, setNewFeedCategory] = useState("");
  const [newFeedRegion, setNewFeedRegion] = useState("");
  const [addingFeed, setAddingFeed] = useState(false);

  // ── Batch seed state ────────────────────────────────────────────────────
  const [batchSeeding, setBatchSeeding] = useState(false);
  const [batchSeedDryRun, setBatchSeedDryRun] = useState(true);
  const [batchSeedResult, setBatchSeedResult] = useState<BatchSeedResult | null>(null);

  // ── History state ────────────────────────────────────────────────────────
  const [history, setHistory] = useState<SeedAuditEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // ── Load feeds ──────────────────────────────────────────────────────────
  const loadFeeds = useCallback(async () => {
    setFeedsLoading(true);
    const { data } = await supabase
      .from("brand_feeds")
      .select("*")
      .order("brand", { ascending: true });
    setFeeds((data ?? []) as Feed[]);
    setFeedsLoading(false);
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    const { data } = await supabase
      .from("seed_audit_log")
      .select("id, run_at, triggered_by, mode, inserted, updated, skipped, duration_ms, notes")
      .or("mode.eq.bulk_product_import,mode.eq.feed_poll,mode.eq.batch_feed_seed")
      .order("run_at", { ascending: false })
      .limit(50);
    setHistory((data ?? []) as SeedAuditEntry[]);
    setHistoryLoading(false);
  }, []);

  useEffect(() => {
    if (mode === "feeds" || mode === "batch") loadFeeds();
    if (mode === "history") loadHistory();
  }, [mode, loadFeeds, loadHistory]);

  const handleBulkValidate = () => {
    setBulkValidating(true);
    try {
      const parsed = JSON.parse(bulkJson);
      const arr = Array.isArray(parsed) ? parsed : [parsed];
      setBulkPreview(arr);
      showToast(`${arr.length} product(s) ready to preview`, "success");
    } catch {
      showToast("Invalid JSON — check syntax", "error");
      setBulkPreview(null);
    }
    setBulkValidating(false);
  };

  const handleBulkImport = async () => {
    if (!bulkPreview || bulkPreview.length === 0) {
      showToast("Nothing to import — validate first", "error");
      return;
    }
    setBulkImporting(true);
    setBulkResult(null);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/bulk-product-import`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
        body: JSON.stringify({ products: bulkPreview, dryRun: bulkDryRun, triggeredBy: "admin-panel" }),
      });
      const data = await res.json();
      setBulkResult(data);
      if (data.success) {
        showToast(
          bulkDryRun
            ? `Dry run: ${data.validCount} valid, ${data.skipped} skipped`
            : `Imported: ${data.inserted} new, ${data.updated} updated`,
          "success"
        );
      } else {
        showToast(data.error ?? "Import failed", "error");
      }
    } catch {
      showToast("Import request failed", "error");
    }
    setBulkImporting(false);
  };

  const handleParseUrl = async () => {
    if (!parseUrl && !parseRawHtml) {
      showToast("Enter a URL or paste HTML", "error");
      return;
    }
    setParsing(true);
    setParsedProduct(null);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/product-page-parser`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
        body: JSON.stringify({
          url: parseUrl,
          rawHtml: parseRawHtml || undefined,
          regionCode: parseRegion,
        }),
      });
      const data = await res.json();
      if (data.success && data.product) {
        setParsedProduct(data.product);
        setEditingSpecs({ ...data.product.specs, ...data.product });
        showToast(`Parsed ${data.product.brand} ${data.product.model_name} (${data.product.confidence} confidence)`, "success");
      } else {
        showToast(data.error ?? "Parse failed", "error");
      }
    } catch {
      showToast("Parse request failed", "error");
    }
    setParsing(false);
  };

  const handleSaveParsed = async () => {
    if (!parsedProduct) return;

    const payload = {
      brand: (editingSpecs.brand as string)?.trim() || parsedProduct.brand,
      model_name: (editingSpecs.model_name as string)?.trim() || parsedProduct.model_name,
      category: (editingSpecs.category as string) || parsedProduct.category || "",
      tier: (editingSpecs.tier as string) || parsedProduct.tier || "mid",
      price_aud: editingSpecs.price_aud != null ? Number(editingSpecs.price_aud) : parsedProduct.price_aud ?? null,
      affiliate_url: (editingSpecs.affiliate_url as string) || parsedProduct.affiliate_url || null,
      image_url: (editingSpecs.image_url as string) || parsedProduct.image_url || null,
      notes: (editingSpecs.notes as string) || parsedProduct.notes || null,
      status: "approved",
      spec_source_url: parseUrl || null,
      ...((editingSpecs.specs as Record<string, unknown>) ?? {}),
    };

    if (!payload.brand || !payload.model_name || !payload.category) {
      showToast("Brand, model name, and category are required", "error");
      return;
    }

    setSavingParsed(true);
    const { error } = await supabase.from("products").insert(payload);
    if (error) {
      showToast(`Save failed: ${error.message}`, "error");
    } else {
      showToast(`${payload.brand} ${payload.model_name} saved`, "success");
      setParsedProduct(null);
      setEditingSpecs({});
      setParseUrl("");
      setParseRawHtml("");
    }
    setSavingParsed(false);
  };

  const handleSyncFeed = async (feed: Feed) => {
    setSyncingFeed(feed.id);
    setSyncResults(null);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/feed-product-sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
        body: JSON.stringify({ feedId: feed.id }),
      });
      const data = await res.json();
      setSyncResults(data);
      if (data.success) {
        const r = data.results?.[0];
        showToast(
          `${feed.brand}: ${r?.productsFound ?? 0} found, ${r?.newProducts ?? 0} new`,
          "success"
        );
        loadFeeds();
      } else {
        showToast(data.error ?? "Sync failed", "error");
      }
    } catch {
      showToast("Sync request failed", "error");
    }
    setSyncingFeed(null);
  };

  const handleAddFeed = async () => {
    if (!newFeedUrl || !newFeedBrand) {
      showToast("URL and brand are required", "error");
      return;
    }
    setAddingFeed(true);
    const { error } = await supabase.from("brand_feeds").insert({
      url: newFeedUrl.trim(),
      brand: newFeedBrand.trim(),
      category: newFeedCategory || null,
      region_code: newFeedRegion || null,
      active: true,
    });
    if (error) {
      showToast(`Failed to add feed: ${error.message}`, "error");
    } else {
      showToast("Feed added", "success");
      setNewFeedUrl("");
      setNewFeedBrand("");
      setNewFeedCategory("");
      setNewFeedRegion("");
      loadFeeds();
    }
    setAddingFeed(false);
  };

  const handleBatchSeed = async () => {
    setBatchSeeding(true);
    setBatchSeedResult(null);
    try {
      const res = await fetch(`${SUPABASE_URL}/functions/v1/batch-feed-seed`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${SUPABASE_KEY}` },
        body: JSON.stringify({ dryRun: batchSeedDryRun, maxNewPerFeed: 5 }),
      });
      const data = await res.json();
      if (data.success) {
        setBatchSeedResult(data as unknown as BatchSeedResult);
        if (batchSeedDryRun) {
          showToast(`Dry run: ${data.feedsChecked} feeds checked`, "success");
        } else {
          showToast(`Seeded: ${data.importResult?.inserted ?? 0} new, ${data.importResult?.updated ?? 0} updated`, "success");
        }
        loadFeeds();
        loadHistory();
      } else {
        showToast(data.error ?? "Batch seed failed", "error");
      }
    } catch {
      showToast("Batch seed request failed", "error");
    }
    setBatchSeeding(false);
  };

  // ── Helper for themed input classes ───────────────────────────────────────
  const inputClass = "w-full rounded-xl px-4 py-2.5 text-sm focus:outline-none transition-colors";
  const inputStyle = {
    background: surface,
    border: `1px solid ${border}`,
    color: text,
  } as React.CSSProperties;
  const inputFocusStyle = { borderColor: `${accent}80` } as React.CSSProperties;

  const btnBase = "flex items-center gap-2 rounded-xl text-sm font-semibold transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap";

  return (
    <div className="space-y-6">
      {/* Mode tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl w-fit" style={{ background: surface, border: `1px solid ${border}` }}>
        {([
          { id: "bulk" as const, label: "Bulk JSON", icon: "ri-file-list-3-line" },
          { id: "url" as const, label: "URL Parser", icon: "ri-link" },
          { id: "feeds" as const, label: "Feed Sync", icon: "ri-rss-line" },
          { id: "batch" as const, label: "Batch Seed", icon: "ri-rocket-line" },
          { id: "history" as const, label: "History", icon: "ri-history-line" },
          { id: "sprints" as const, label: "Sprint Seed", icon: "ri-stack-line" },
        ]).map((m) => (
          <button
            key={m.id}
            onClick={() => setMode(m.id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              mode === m.id
                ? "text-white"
                : ""
            }`}
            style={mode === m.id
              ? { background: accent, color: "#fff" }
              : { color: textMuted }
            }
          >
            <i className={`${m.icon} text-xs`} />
            {m.label}
          </button>
        ))}
      </div>

      {/* ── BULK IMPORT ───────────────────────────────────────────────────── */}
      {mode === "bulk" && (
        <div className="space-y-5">
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold" style={{ color: textMuted }}>Paste Product JSON Array</label>
              <span className="text-[10px]" style={{ color: textFaint }}>Each object needs brand, model_name, category</span>
            </div>
            <textarea
              value={bulkJson}
              onChange={(e) => setBulkJson(e.target.value)}
              placeholder={`[\n  {\n    "brand": "Renogy",\n    "model_name": "RNG-100D-SS",\n    "category": "solar_panel",\n    "watt_peak_wp": 100,\n    "voc_v": 22.3,\n    "vmp_v": 18.5\n  }\n]`}
              rows={10}
              className={`${inputClass} font-mono resize-none`}
              style={{ ...inputStyle, color: text }}
              onFocus={(e) => Object.assign(e.currentTarget.style, inputFocusStyle)}
              onBlur={(e) => Object.assign(e.currentTarget.style, { borderColor: border })}
            />
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={handleBulkValidate}
              disabled={bulkValidating || !bulkJson.trim()}
              className={`${btnBase} px-4 py-2.5`}
              style={{ background: surface, border: `1px solid ${border}`, color: text }}
            >
              {bulkValidating ? <div className="w-3.5 h-3.5 border rounded-full animate-spin" style={{ borderColor: `${textMuted}40`, borderTopColor: textMuted }} /> : <i className="ri-eye-line" />}
              Preview
            </button>
            <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: textFaint }}>
              <input
                type="checkbox"
                checked={bulkDryRun}
                onChange={(e) => setBulkDryRun(e.target.checked)}
                className="w-3.5 h-3.5 rounded cursor-pointer"
                style={{ accentColor: accent }}
              />
              Dry run (no DB writes)
            </label>
            <button
              onClick={handleBulkImport}
              disabled={bulkImporting || !bulkPreview || bulkPreview.length === 0}
              className={`${btnBase} px-4 py-2.5 ml-auto text-white`}
              style={{ background: accent }}
            >
              {bulkImporting ? <div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" /> : <i className="ri-upload-cloud-2-line" />}
              {bulkImporting ? "Importing..." : bulkDryRun ? "Test Import" : "Import to DB"}
            </button>
          </div>

          {/* Preview table */}
          {bulkPreview && bulkPreview.length > 0 && (
            <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
              <div className="px-4 py-2.5 flex items-center justify-between" style={{ background: surface, borderBottom: `1px solid ${border}` }}>
                <span className="text-xs font-semibold" style={{ color: textMuted }}>{bulkPreview.length} products</span>
                <span className="text-[10px]" style={{ color: textFaint }}>First 5 shown</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${border}` }}>
                      <th className="text-left px-4 py-2 font-semibold" style={{ color: textFaint }}>Brand</th>
                      <th className="text-left px-4 py-2 font-semibold" style={{ color: textFaint }}>Model</th>
                      <th className="text-left px-4 py-2 font-semibold" style={{ color: textFaint }}>Category</th>
                      <th className="text-left px-4 py-2 font-semibold" style={{ color: textFaint }}>Key Specs</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkPreview.slice(0, 5).map((p, i) => (
                      <tr key={i} style={{ borderBottom: `1px solid ${border}20` }}>
                        <td className="px-4 py-2 font-medium" style={{ color: text }}>{String(p.brand ?? "")}</td>
                        <td className="px-4 py-2" style={{ color: textMuted }}>{String(p.model_name ?? "")}</td>
                        <td className="px-4 py-2" style={{ color: textFaint }}>{CATEGORY_LABELS[String(p.category ?? "")] ?? String(p.category ?? "")}</td>
                        <td className="px-4 py-2" style={{ color: textFaint }}>
                          {p.continuous_watts ? `${p.continuous_watts}W` : ""}
                          {p.capacity_ah ? `${p.capacity_ah}Ah` : ""}
                          {p.watt_peak_wp ? `${p.watt_peak_wp}Wp` : ""}
                          {p.voltage_v ? `${p.voltage_v}V` : ""}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Result */}
          {bulkResult && (
            <div className="rounded-xl p-4 border" style={{
              borderColor: bulkResult.dryRun ? "#f59e0b40" : bulkResult.inserted > 0 || bulkResult.updated > 0 ? "#22c55e40" : "#ef444440",
              background: bulkResult.dryRun ? "#f59e0b08" : bulkResult.inserted > 0 || bulkResult.updated > 0 ? "#22c55e08" : "#ef444408",
            }}>
              <div className="flex items-center gap-2 mb-2">
                <i className={`${bulkResult.dryRun ? "ri-flask-line" : bulkResult.inserted > 0 || bulkResult.updated > 0 ? "ri-check-double-line" : "ri-error-warning-line"} text-sm`}
                  style={{ color: bulkResult.dryRun ? "#d97706" : bulkResult.inserted > 0 || bulkResult.updated > 0 ? "#16a34a" : "#dc2626" }} />
                <span className="text-xs font-bold" style={{ color: bulkResult.dryRun ? "#d97706" : bulkResult.inserted > 0 || bulkResult.updated > 0 ? "#16a34a" : "#dc2626" }}>
                  {bulkResult.dryRun ? "Dry Run Results" : "Import Results"}
                </span>
              </div>
              <div className="flex flex-wrap gap-4 text-xs">
                <span style={{ color: textFaint }}>Received: <span className="font-semibold" style={{ color: text }}>{bulkResult.totalReceived}</span></span>
                <span style={{ color: textFaint }}>Valid: <span className="font-semibold" style={{ color: text }}>{bulkResult.validCount}</span></span>
                <span style={{ color: textFaint }}>Inserted: <span className="font-semibold" style={{ color: "#16a34a" }}>{bulkResult.inserted}</span></span>
                <span style={{ color: textFaint }}>Updated: <span className="font-semibold" style={{ color: accent }}>{bulkResult.updated}</span></span>
                <span style={{ color: textFaint }}>Skipped: <span className="font-semibold" style={{ color: "#dc2626" }}>{bulkResult.skipped}</span></span>
                <span style={{ color: textFaint }}>Duration: <span style={{ color: textMuted }}>{bulkResult.durationMs}ms</span></span>
              </div>
              {bulkResult.errors?.length > 0 && (
                <div className="mt-3 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#dc262680" }}>Errors</p>
                  {bulkResult.errors.slice(0, 5).map((e: Record<string, unknown>, i: number) => (
                    <p key={i} className="text-[11px]" style={{ color: "#dc2626a0" }}>{e.index + 1}. {String(e.product ?? "?")}: {String(e.reason ?? "")}</p>
                  ))}
                  {bulkResult.errors.length > 5 && (
                    <p className="text-[11px]" style={{ color: textFaint }}>+{bulkResult.errors.length - 5} more errors</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── URL PARSER ────────────────────────────────────────────────────── */}
      {mode === "url" && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5" style={{ color: textMuted }}>Product URL</label>
              <input
                type="url"
                value={parseUrl}
                onChange={(e) => setParseUrl(e.target.value)}
                placeholder="https://www.renogy.com/products/..."
                className={inputClass}
                style={inputStyle}
                onFocus={(e) => Object.assign(e.currentTarget.style, inputFocusStyle)}
                onBlur={(e) => Object.assign(e.currentTarget.style, { borderColor: border })}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5" style={{ color: textMuted }}>Region</label>
              <select
                value={parseRegion}
                onChange={(e) => setParseRegion(e.target.value)}
                className={inputClass}
                style={{ ...inputStyle, cursor: "pointer" }}
              >
                <option value="">Auto-detect</option>
                <option value="AU">Australia</option>
                <option value="US">United States</option>
                <option value="UK">United Kingdom</option>
                <option value="EU">Europe</option>
                <option value="ZA">South Africa</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5" style={{ color: textMuted }}>Raw HTML (optional — if URL fetch fails)</label>
            <textarea
              value={parseRawHtml}
              onChange={(e) => setParseRawHtml(e.target.value)}
              placeholder="Paste page source HTML here if the URL fetch is blocked..."
              rows={4}
              className={`${inputClass} font-mono text-[11px] resize-none`}
              style={inputStyle}
              onFocus={(e) => Object.assign(e.currentTarget.style, inputFocusStyle)}
              onBlur={(e) => Object.assign(e.currentTarget.style, { borderColor: border })}
            />
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleParseUrl}
              disabled={parsing || (!parseUrl && !parseRawHtml)}
              className={`${btnBase} px-5 py-2.5 text-white`}
              style={{ background: accent }}
            >
              {parsing ? <div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" /> : <i className="ri-sparkling-2-line" />}
              {parsing ? "Claude is reading..." : "Parse with AI"}
            </button>
          </div>

          {/* Parsed result */}
          {parsedProduct && (
            <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
              <div className="px-4 py-3 flex items-center justify-between" style={{ background: surface, borderBottom: `1px solid ${border}` }}>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold" style={{ color: text }}>{parsedProduct.brand} {parsedProduct.model_name}</span>
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border whitespace-nowrap ${
                    parsedProduct.confidence === "high"
                      ? ""
                      : parsedProduct.confidence === "medium"
                      ? ""
                      : ""
                  }`}
                    style={parsedProduct.confidence === "high"
                      ? { background: "#dcfce7", borderColor: "#22c55e40", color: "#16a34a" }
                      : parsedProduct.confidence === "medium"
                      ? { background: "#fef3c7", borderColor: "#f59e0b40", color: "#d97706" }
                      : { background: "#fee2e2", borderColor: "#ef444440", color: "#dc2626" }
                    }
                  >
                    {parsedProduct.confidence} confidence
                  </span>
                </div>
                <span className="text-[10px]" style={{ color: textFaint }}>{CATEGORY_LABELS[parsedProduct.category] ?? parsedProduct.category}</span>
              </div>

              <div className="p-4 space-y-4" style={{ background: cardBg }}>
                {/* Core fields */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[10px] font-semibold" style={{ color: textFaint }}>Brand</label>
                    <input
                      value={String(editingSpecs.brand ?? parsedProduct.brand ?? "")}
                      onChange={(e) => setEditingSpecs((s) => ({ ...s, brand: e.target.value }))}
                      className={`w-full mt-1 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none`}
                      style={{ background: surface, border: `1px solid ${border}`, color: text }}
                      onFocus={(e) => Object.assign(e.currentTarget.style, inputFocusStyle)}
                      onBlur={(e) => Object.assign(e.currentTarget.style, { borderColor: border })}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold" style={{ color: textFaint }}>Model</label>
                    <input
                      value={String(editingSpecs.model_name ?? parsedProduct.model_name ?? "")}
                      onChange={(e) => setEditingSpecs((s) => ({ ...s, model_name: e.target.value }))}
                      className={`w-full mt-1 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none`}
                      style={{ background: surface, border: `1px solid ${border}`, color: text }}
                      onFocus={(e) => Object.assign(e.currentTarget.style, inputFocusStyle)}
                      onBlur={(e) => Object.assign(e.currentTarget.style, { borderColor: border })}
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold" style={{ color: textFaint }}>Category</label>
                    <select
                      value={String(editingSpecs.category ?? parsedProduct.category ?? "")}
                      onChange={(e) => setEditingSpecs((s) => ({ ...s, category: e.target.value }))}
                      className={`w-full mt-1 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none cursor-pointer`}
                      style={{ background: surface, border: `1px solid ${border}`, color: text }}
                    >
                      <option value="">Select...</option>
                      {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
                        <option key={v} value={v}>{l}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold" style={{ color: textFaint }}>Price (AUD)</label>
                    <input
                      type="number"
                      value={String(editingSpecs.price_aud ?? parsedProduct.price_aud ?? "")}
                      onChange={(e) => setEditingSpecs((s) => ({ ...s, price_aud: e.target.value }))}
                      className={`w-full mt-1 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none`}
                      style={{ background: surface, border: `1px solid ${border}`, color: text }}
                      onFocus={(e) => Object.assign(e.currentTarget.style, inputFocusStyle)}
                      onBlur={(e) => Object.assign(e.currentTarget.style, { borderColor: border })}
                    />
                  </div>
                </div>

                {/* Image preview */}
                {(editingSpecs.image_url || parsedProduct.image_url) && (
                  <div className="flex items-start gap-3">
                    <img
                      src={String(editingSpecs.image_url ?? parsedProduct.image_url ?? "")}
                      alt="product"
                      className="w-24 h-24 object-contain rounded-lg"
                      style={{ border: `1px solid ${border}`, background: surface }}
                      onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                    />
                    <input
                      value={String(editingSpecs.image_url ?? parsedProduct.image_url ?? "")}
                      onChange={(e) => setEditingSpecs((s) => ({ ...s, image_url: e.target.value }))}
                      placeholder="Image URL"
                      className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none`}
                      style={{ background: surface, border: `1px solid ${border}`, color: text }}
                      onFocus={(e) => Object.assign(e.currentTarget.style, inputFocusStyle)}
                      onBlur={(e) => Object.assign(e.currentTarget.style, { borderColor: border })}
                    />
                  </div>
                )}

                {/* Specs grid */}
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>Extracted Specs</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {Object.entries((editingSpecs.specs as Record<string, unknown>) ?? {})
                      .filter(([, v]) => v !== null && v !== undefined && v !== "")
                      .slice(0, 12)
                      .map(([k, v]) => (
                        <div key={k} className="rounded-lg px-2.5 py-2" style={{ background: surface, border: `1px solid ${border}60` }}>
                          <p className="text-[9px] uppercase tracking-wider" style={{ color: textFaint }}>{k.replace(/_/g, " ")}</p>
                          <p className="text-xs font-medium" style={{ color: textMuted }}>{String(v)}</p>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Parse issues */}
                {parsedProduct.parse_issues && parsedProduct.parse_issues.length > 0 && (
                  <div className="rounded-lg px-3 py-2" style={{ background: "#fef3c7", border: "1px solid #f59e0b30" }}>
                    <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: "#b45309" }}>Parser Notes</p>
                    {parsedProduct.parse_issues.map((issue, i) => (
                      <p key={i} className="text-[11px]" style={{ color: "#92400e" }}>{issue}</p>
                    ))}
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => { setParsedProduct(null); setEditingSpecs({}); }}
                    className={`${btnBase} px-4 py-2`}
                    style={{ border: `1px solid ${border}`, color: textFaint }}
                  >
                    Discard
                  </button>
                  <button
                    onClick={handleSaveParsed}
                    disabled={savingParsed}
                    className={`${btnBase} px-5 py-2 ml-auto text-white`}
                    style={{ background: accent }}
                  >
                    {savingParsed ? <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" /> : <i className="ri-save-3-line" />}
                    {savingParsed ? "Saving..." : "Save to Products"}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── FEED SYNC ─────────────────────────────────────────────────────── */}
      {mode === "feeds" && (
        <div className="space-y-5">
          {/* Add feed */}
          <div className="rounded-xl p-4 space-y-3" style={{ border: `1px solid ${border}`, background: cardBg }}>
            <p className="text-xs font-bold uppercase tracking-widest" style={{ color: textMuted }}>Add New Feed</p>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                value={newFeedUrl}
                onChange={(e) => setNewFeedUrl(e.target.value)}
                placeholder="Feed URL"
                className={`rounded-lg px-3 py-2 text-xs focus:outline-none`}
                style={{ background: surface, border: `1px solid ${border}`, color: text }}
                onFocus={(e) => Object.assign(e.currentTarget.style, inputFocusStyle)}
                onBlur={(e) => Object.assign(e.currentTarget.style, { borderColor: border })}
              />
              <input
                value={newFeedBrand}
                onChange={(e) => setNewFeedBrand(e.target.value)}
                placeholder="Brand"
                className={`rounded-lg px-3 py-2 text-xs focus:outline-none`}
                style={{ background: surface, border: `1px solid ${border}`, color: text }}
                onFocus={(e) => Object.assign(e.currentTarget.style, inputFocusStyle)}
                onBlur={(e) => Object.assign(e.currentTarget.style, { borderColor: border })}
              />
              <select
                value={newFeedCategory}
                onChange={(e) => setNewFeedCategory(e.target.value)}
                className="rounded-lg px-3 py-2 text-xs focus:outline-none cursor-pointer"
                style={{ background: surface, border: `1px solid ${border}`, color: text }}
              >
                <option value="">Any category</option>
                {Object.entries(CATEGORY_LABELS).map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
              <select
                value={newFeedRegion}
                onChange={(e) => setNewFeedRegion(e.target.value)}
                className="rounded-lg px-3 py-2 text-xs focus:outline-none cursor-pointer"
                style={{ background: surface, border: `1px solid ${border}`, color: text }}
              >
                <option value="">Any region</option>
                <option value="AU">AU</option>
                <option value="US">US</option>
                <option value="UK">UK</option>
                <option value="EU">EU</option>
                <option value="ZA">ZA</option>
              </select>
            </div>
            <button
              onClick={handleAddFeed}
              disabled={addingFeed}
              className={`${btnBase} px-4 py-2`}
              style={{ background: surface, border: `1px solid ${border}`, color: text }}
            >
              {addingFeed ? <div className="w-3 h-3 border rounded-full animate-spin" style={{ borderColor: `${textMuted}40`, borderTopColor: textMuted }} /> : <i className="ri-add-line" />}
              Add Feed
            </button>
          </div>

          {/* Feed list */}
          {feedsLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
            </div>
          ) : feeds.length === 0 ? (
            <div className="text-center py-8 rounded-xl border border-dashed" style={{ borderColor: `${border}80` }}>
              <p className="text-sm" style={{ color: textFaint }}>No feeds configured yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {feeds.map((feed) => (
                <div key={feed.id} className="rounded-xl p-4 flex items-center gap-4" style={{ background: cardBg, border: `1px solid ${border}80` }}>
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: surface }}>
                    <i className="ri-rss-line" style={{ color: textFaint }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold" style={{ color: text }}>{feed.brand}</p>
                      {feed.category && (
                        <span className="text-[9px]" style={{ color: textFaint }}>{CATEGORY_LABELS[feed.category]}</span>
                      )}
                      {feed.region_code && (
                        <span className="text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: surface, color: textFaint, border: `1px solid ${border}` }}>{feed.region_code}</span>
                      )}
                    </div>
                    <p className="text-[10px] truncate mt-0.5" style={{ color: textFaint }}>{feed.url}</p>
                    {feed.last_synced_at && (
                      <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>
                        Last sync: {new Date(feed.last_synced_at).toLocaleString("en-AU")}
                        {feed.last_products_count != null && ` · ${feed.last_products_count} products found`}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => handleSyncFeed(feed)}
                    disabled={syncingFeed === feed.id}
                    className={`${btnBase} px-3 py-1.5 flex-shrink-0`}
                    style={{ background: `${accent}12`, border: `1px solid ${accent}30`, color: accent }}
                  >
                    {syncingFeed === feed.id ? (
                      <div className="w-3 h-3 border rounded-full animate-spin" style={{ borderColor: `${accent}40`, borderTopColor: accent }} />
                    ) : (
                      <i className="ri-refresh-line text-xs" />
                    )}
                    {syncingFeed === feed.id ? "Syncing..." : "Sync Now"}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Sync results */}
          {syncResults?.results && (syncResults.results as Array<Record<string, unknown>>).length > 0 && (
            <div className="rounded-xl p-4" style={{ border: "1px solid #22c55e30", background: "#22c55e06" }}>
              <p className="text-xs font-bold mb-2" style={{ color: "#16a34a" }}>Sync Results</p>
              {(syncResults.results as Array<Record<string, unknown>>).map((r: Record<string, unknown>, i: number) => (
                <div key={i} className="text-xs" style={{ color: textMuted }}>
                  <span className="font-semibold" style={{ color: text }}>{r.brand}</span>: {String(r.productsFound ?? 0)} found,{" "}
                  <span className="font-semibold" style={{ color: "#16a34a" }}>{String(r.newProducts ?? 0)} new</span>
                  {r.error && <span className="ml-2" style={{ color: "#dc2626" }}>Error: {String(r.error)}</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── BATCH SEED ────────────────────────────────────────────────────── */}
      {mode === "batch" && (
        <div className="space-y-5">
          {/* Hero card */}
          <div className="rounded-xl p-5" style={{ border: `1px solid ${border}`, background: `${accent}04` }}>
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${accent}12` }}>
                <i className="ri-rocket-line text-lg" style={{ color: accent }} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold mb-1" style={{ color: text }}>Full Pipeline — Feed Sync + AI Parse + Bulk Import</p>
                <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                  This runs the complete product seeding pipeline: checks all active feeds for new product URLs, sends each new URL to Claude for spec extraction, then bulk imports into the products table. This costs ~$0.03 per product parsed.
                </p>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-3 flex-wrap">
            <label className="flex items-center gap-2 text-xs cursor-pointer" style={{ color: textFaint }}>
              <input
                type="checkbox"
                checked={batchSeedDryRun}
                onChange={(e) => setBatchSeedDryRun(e.target.checked)}
                className="w-3.5 h-3.5 rounded cursor-pointer"
                style={{ accentColor: accent }}
              />
              Dry run (discover only, no AI parsing or DB writes)
            </label>
            <button
              onClick={handleBatchSeed}
              disabled={batchSeeding}
              className={`${btnBase} px-5 py-2.5 ml-auto text-white`}
              style={{ background: accent }}
            >
              {batchSeeding ? (
                <div className="w-3.5 h-3.5 border border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <i className="ri-rocket-line" />
              )}
              {batchSeeding ? "Running pipeline..." : batchSeedDryRun ? "Test Pipeline" : "Run Full Pipeline"}
            </button>
          </div>

          {/* Feed summary */}
          {feedsLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
            </div>
          ) : feeds.length === 0 ? (
            <div className="text-center py-8 rounded-xl border border-dashed" style={{ borderColor: `${border}80` }}>
              <p className="text-sm" style={{ color: textFaint }}>No active feeds configured</p>
            </div>
          ) : (
            <div className="rounded-xl overflow-hidden" style={{ border: `1px solid ${border}` }}>
              <div className="px-4 py-2.5" style={{ background: surface, borderBottom: `1px solid ${border}` }}>
                <span className="text-xs font-semibold" style={{ color: textMuted }}>{feeds.length} active feeds</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr style={{ borderBottom: `1px solid ${border}` }}>
                      <th className="text-left px-4 py-2 font-semibold" style={{ color: textFaint }}>Brand</th>
                      <th className="text-left px-4 py-2 font-semibold" style={{ color: textFaint }}>Region</th>
                      <th className="text-left px-4 py-2 font-semibold" style={{ color: textFaint }}>URL</th>
                      <th className="text-left px-4 py-2 font-semibold" style={{ color: textFaint }}>Last Sync</th>
                      <th className="text-left px-4 py-2 font-semibold" style={{ color: textFaint }}>Products Found</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feeds.map((feed) => (
                      <tr key={feed.id} style={{ borderBottom: `1px solid ${border}30` }}>
                        <td className="px-4 py-2 font-medium" style={{ color: text }}>{feed.brand}</td>
                        <td className="px-4 py-2" style={{ color: textMuted }}>{feed.region_code}</td>
                        <td className="px-4 py-2 truncate max-w-[200px]" style={{ color: textFaint }}>{feed.url}</td>
                        <td className="px-4 py-2" style={{ color: textFaint }}>
                          {feed.last_synced_at ? new Date(feed.last_synced_at).toLocaleDateString("en-AU") : "Never"}
                        </td>
                        <td className="px-4 py-2" style={{ color: textFaint }}>
                          {feed.last_products_count != null ? feed.last_products_count : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Results */}
          {batchSeedResult && (
            <div className="space-y-4">
              {/* Feed scan summary */}
              <div className="rounded-xl p-4" style={{ border: `1px solid ${accent}30`, background: `${accent}06` }}>
                <div className="flex items-center gap-2 mb-3">
                  <i className="ri-radar-line text-sm" style={{ color: accent }} />
                  <span className="text-xs font-bold" style={{ color: accent }}>Feed Scan Results</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {batchSeedResult.feedResults.map((r, i) => (
                    <div key={i} className="rounded-lg p-3" style={{ background: cardBg, border: `1px solid ${border}60` }}>
                      <p className="text-xs font-bold" style={{ color: text }}>{r.brand}</p>
                      <p className="text-[10px] mt-1" style={{ color: textMuted }}>{r.productsFound} found · <span style={{ color: "#16a34a" }}>{r.newProducts} new</span></p>
                      {r.error && <p className="text-[10px] mt-1" style={{ color: "#dc2626" }}>{r.error}</p>}
                    </div>
                  ))}
                </div>
              </div>

              {/* Parse & import results */}
              {!batchSeedDryRun && (
                <>
                  <div className="rounded-xl p-4" style={{ border: "1px solid #22c55e30", background: "#22c55e06" }}>
                    <div className="flex items-center gap-2 mb-3">
                      <i className="ri-sparkling-2-line text-sm" style={{ color: "#16a34a" }} />
                      <span className="text-xs font-bold" style={{ color: "#16a34a" }}>AI Parse Results</span>
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs">
                      <span style={{ color: textFaint }}>Products parsed: <span className="font-semibold" style={{ color: text }}>{batchSeedResult.parsedCount}</span></span>
                      <span style={{ color: textFaint }}>Parse failures: <span className="font-semibold" style={{ color: "#dc2626" }}>{batchSeedResult.parseFailures.length}</span></span>
                    </div>
                    {batchSeedResult.parseFailures.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {batchSeedResult.parseFailures.slice(0, 3).map((f, i) => (
                          <p key={i} className="text-[10px]" style={{ color: "#dc2626a0" }}>{f.brand}: {f.url} — {f.error}</p>
                        ))}
                        {batchSeedResult.parseFailures.length > 3 && (
                          <p className="text-[10px]" style={{ color: textFaint }}>+{batchSeedResult.parseFailures.length - 3} more</p>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl p-4" style={{ border: `1px solid ${accent}30`, background: `${accent}06` }}>
                    <div className="flex items-center gap-2 mb-3">
                      <i className="ri-database-2-line text-sm" style={{ color: accent }} />
                      <span className="text-xs font-bold" style={{ color: accent }}>Bulk Import Results</span>
                    </div>
                    <div className="flex flex-wrap gap-4 text-xs">
                      <span style={{ color: textFaint }}>Inserted: <span className="font-semibold" style={{ color: "#16a34a" }}>{(batchSeedResult.importResult?.inserted as number) ?? 0}</span></span>
                      <span style={{ color: textFaint }}>Updated: <span className="font-semibold" style={{ color: accent }}>{(batchSeedResult.importResult?.updated as number) ?? 0}</span></span>
                      <span style={{ color: textFaint }}>Skipped: <span className="font-semibold" style={{ color: "#dc2626" }}>{(batchSeedResult.importResult?.skipped as number) ?? 0}</span></span>
                      <span style={{ color: textFaint }}>Duration: <span style={{ color: textMuted }}>{(batchSeedResult.importResult?.durationMs as number) ?? 0}ms</span></span>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── SPRINT SEED ─────────────────────────────────────────────────── */}
      {mode === "sprints" && <SeedSprintsPanel />}

      {/* ── HISTORY ───────────────────────────────────────────────────────── */}
      {mode === "history" && (
        <div>
          {historyLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="w-5 h-5 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
            </div>
          ) : history.length === 0 ? (
            <div className="text-center py-8 rounded-xl border border-dashed" style={{ borderColor: `${border}80` }}>
              <p className="text-sm" style={{ color: textFaint }}>No import history yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {history.map((entry) => (
                <div key={entry.id} className="rounded-xl p-4 flex items-center gap-4" style={{ background: cardBg, border: `1px solid ${border}80` }}>
                  <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: surface }}>
                    <i className={`${entry.mode === "feed_poll" ? "ri-rss-line" : entry.mode === "batch_feed_seed" ? "ri-rocket-line" : "ri-upload-cloud-2-line"}`} style={{ color: textFaint }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold" style={{ color: text }}>{entry.triggered_by}</p>
                      <span className="text-[9px] px-1.5 py-0.5 rounded-full whitespace-nowrap" style={{ background: surface, color: textFaint, border: `1px solid ${border}` }}>
                        {entry.mode}
                      </span>
                    </div>
                    <p className="text-[10px] mt-0.5" style={{ color: textFaint }}>{entry.notes}</p>
                    <div className="flex items-center gap-3 mt-1.5 text-[10px]">
                      <span style={{ color: "#16a34aa0" }}>+{entry.inserted} new</span>
                      <span style={{ color: `${accent}a0` }}>~{entry.updated} updated</span>
                      <span style={{ color: textFaint }}>{entry.skipped} skipped</span>
                      <span style={{ color: textFaint }}>{entry.duration_ms}ms</span>
                    </div>
                  </div>
                  <p className="text-[10px] flex-shrink-0" style={{ color: textFaint }}>
                    {new Date(entry.run_at).toLocaleDateString("en-AU")}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}