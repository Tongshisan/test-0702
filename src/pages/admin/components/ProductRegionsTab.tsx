/**
 * ProductRegionsTab — Manage regional SKU variants for a product
 * Used inside ProductFormV2 as the "Regions" tab.
 * Each region row stores: regional_sku, regional_name, warranty_years,
 * certifications, availability, regional_price, currency, source_url
 */
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";

interface RegionEntry {
  id: string;
  product_id: string;
  region_code: string;
  regional_sku: string | null;
  regional_name: string | null;
  warranty_years: number | null;
  certifications: string[] | null;
  availability: string | null;
  regional_price: number | null;
  currency: string | null;
  source_url: string | null;
  verified: boolean;
}

interface Props {
  productId: string;
}

const REGION_OPTIONS = [
  { value: "GLOBAL", label: "Global", flag: "ri-global-line" },
  { value: "AU", label: "Australia", flag: "ri-flag-line" },
  { value: "US", label: "United States", flag: "ri-flag-line" },
  { value: "EU", label: "Europe", flag: "ri-flag-line" },
  { value: "UK", label: "United Kingdom", flag: "ri-flag-line" },
  { value: "CA", label: "Canada", flag: "ri-flag-line" },
  { value: "NZ", label: "New Zealand", flag: "ri-flag-line" },
  { value: "JP", label: "Japan", flag: "ri-flag-line" },
  { value: "ZA", label: "South Africa", flag: "ri-flag-line" },
  { value: "SC", label: "South Korea", flag: "ri-flag-line" },
];

const AVAILABILITY_OPTIONS = [
  { value: "in_stock", label: "In Stock" },
  { value: "backorder", label: "Backorder" },
  { value: "discontinued", label: "Discontinued (this region)" },
  { value: "coming_soon", label: "Coming Soon" },
];

const EMPTY_REGION: Omit<RegionEntry, "id" | "product_id" | "verified"> = {
  region_code: "",
  regional_sku: null,
  regional_name: null,
  warranty_years: null,
  certifications: null,
  availability: null,
  regional_price: null,
  currency: null,
  source_url: null,
};

export default function ProductRegionsTab({ productId }: Props) {
  const { showToast } = useToast();
  const [regions, setRegions] = useState<RegionEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingSkuId, setEditingSkuId] = useState<string | null>(null);
  const [editSkuValue, setEditSkuValue] = useState("");

  // New region form
  const [newForm, setNewForm] = useState({ ...EMPTY_REGION });

  const loadRegions = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("product_regions")
      .select("*")
      .eq("product_id", productId)
      .order("region_code");

    if (!error && data) {
      setRegions(data as RegionEntry[]);
    }
    setLoading(false);
  }, [productId]);

  useEffect(() => { loadRegions(); }, [loadRegions]);

  const handleAddRegion = async () => {
    if (!newForm.region_code || !productId) {
      showToast("Select a region", "error");
      return;
    }

    // Check duplicate
    if (regions.some((r) => r.region_code === newForm.region_code)) {
      showToast("Region already exists for this product", "error");
      return;
    }

    setSaving(true);
    const { error } = await supabase.from("product_regions").insert({
      product_id: productId,
      region_code: newForm.region_code,
      regional_sku: newForm.regional_sku,
      regional_name: newForm.regional_name,
      warranty_years: newForm.warranty_years,
      certifications: newForm.certifications?.filter(Boolean) ?? null,
      availability: newForm.availability,
      regional_price: newForm.regional_price,
      currency: newForm.currency,
      source_url: newForm.source_url,
    });

    if (error) {
      showToast(`Failed: ${error.message}`, "error");
    } else {
      showToast("Region added", "success");
      setAdding(false);
      setNewForm({ ...EMPTY_REGION });
      loadRegions();
    }
    setSaving(false);
  };

  const handleQuickUpdateSku = async (regionId: string) => {
    if (!editSkuValue.trim()) {
      setEditingSkuId(null);
      return;
    }
    const { error } = await supabase
      .from("product_regions")
      .update({ regional_sku: editSkuValue.trim() || null })
      .eq("id", regionId);

    if (error) {
      showToast(`Update failed: ${error.message}`, "error");
    } else {
      setRegions((prev) =>
        prev.map((r) => (r.id === regionId ? { ...r, regional_sku: editSkuValue.trim() || null } : r))
      );
    }
    setEditingSkuId(null);
  };

  const handleToggleVerified = async (regionId: string, current: boolean) => {
    const { error } = await supabase
      .from("product_regions")
      .update({ verified: !current })
      .eq("id", regionId);

    if (error) {
      showToast(`Update failed: ${error.message}`, "error");
    } else {
      setRegions((prev) =>
        prev.map((r) => (r.id === regionId ? { ...r, verified: !current } : r))
      );
    }
  };

  const handleDeleteRegion = async (regionId: string) => {
    setDeletingId(regionId);
    const { error } = await supabase.from("product_regions").delete().eq("id", regionId);
    if (error) {
      showToast("Failed to delete region", "error");
    } else {
      setRegions((prev) => prev.filter((r) => r.id !== regionId));
      showToast("Region removed", "success");
    }
    setDeletingId(null);
  };

  const regionsWithSkus = regions.filter((r) => r.regional_sku);
  const regionsWithoutSkus = regions.filter((r) => !r.regional_sku);

  return (
    <div className="space-y-5">
      {/* Header + Stats */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            Regional SKU Variants
          </p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
            {regions.length} region{regions.length !== 1 ? "s" : ""} · {regionsWithSkus.length} with SKU · {regions.filter((r) => r.verified).length} verified
          </p>
        </div>
        <button
          onClick={() => setAdding(!adding)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap transition-all"
          style={{ background: adding ? "rgba(239,68,68,0.08)" : "var(--color-warning)", color: adding ? "var(--color-danger)" : "white" }}
        >
          <i className={`ri-${adding ? "close" : "add"}-line`} />
          {adding ? "Cancel" : "Add Region"}
        </button>
      </div>

      {/* Why this matters tip */}
      <div className="flex items-start gap-2 rounded-lg px-3 py-2.5" style={{ background: "rgba(249,115,22,0.05)", border: "1px solid rgba(249,115,22,0.12)" }}>
        <i className="ri-lightbulb-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
        <div>
          <p className="text-[11px] font-semibold" style={{ color: "var(--color-warning)" }}>Why regional SKUs matter</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>
            When users import monitoring data, the SKU their device reports must match what&apos;s here.
            Different regions sell the same product under different SKUs — populate these to ensure
            every device gets matched to the correct product, regardless of where it was purchased.
          </p>
        </div>
      </div>

      {/* Add new region form */}
      {adding && (
        <div className="rounded-xl border p-4 space-y-4" style={{ background: "rgba(249,115,22,0.03)", borderColor: "rgba(249,115,22,0.2)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-warning)" }}>New Region Entry</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Region *</label>
              <select
                value={newForm.region_code}
                onChange={(e) => setNewForm((p) => ({ ...p, region_code: e.target.value }))}
                className="w-full rounded-lg border px-3 py-2 text-xs outline-none cursor-pointer"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              >
                <option value="">Select region...</option>
                {REGION_OPTIONS.map((r) => (
                  <option key={r.value} value={r.value}>{r.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Regional SKU</label>
              <input
                type="text"
                value={newForm.regional_sku ?? ""}
                onChange={(e) => setNewForm((p) => ({ ...p, regional_sku: e.target.value || null }))}
                placeholder="e.g. RNG-DCC50S"
                className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              />
            </div>
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Regional Name</label>
              <input
                type="text"
                value={newForm.regional_name ?? ""}
                onChange={(e) => setNewForm((p) => ({ ...p, regional_name: e.target.value || null }))}
                placeholder="e.g. DCC50S 50A DC-DC MPPT"
                className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              />
            </div>
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Availability</label>
              <select
                value={newForm.availability ?? ""}
                onChange={(e) => setNewForm((p) => ({ ...p, availability: e.target.value || null }))}
                className="w-full rounded-lg border px-3 py-2 text-xs outline-none cursor-pointer"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              >
                <option value="">Unknown</option>
                {AVAILABILITY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Regional Price</label>
              <input
                type="number"
                value={newForm.regional_price ?? ""}
                onChange={(e) => setNewForm((p) => ({ ...p, regional_price: e.target.value ? parseFloat(e.target.value) : null }))}
                placeholder="e.g. 499"
                className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              />
            </div>
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Currency</label>
              <select
                value={newForm.currency ?? ""}
                onChange={(e) => setNewForm((p) => ({ ...p, currency: e.target.value || null }))}
                className="w-full rounded-lg border px-3 py-2 text-xs outline-none cursor-pointer"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              >
                <option value="">Unknown</option>
                <option value="AUD">AUD ($)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="CAD">CAD ($)</option>
                <option value="NZD">NZD ($)</option>
                <option value="JPY">JPY (¥)</option>
              </select>
            </div>
            <div>
              <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Warranty (years)</label>
              <input
                type="number"
                value={newForm.warranty_years ?? ""}
                onChange={(e) => setNewForm((p) => ({ ...p, warranty_years: e.target.value ? parseInt(e.target.value) : null }))}
                placeholder="e.g. 5"
                className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
              />
            </div>
          </div>
          <div>
            <label className="text-[9px] font-bold uppercase tracking-wider mb-1.5 block" style={{ color: "var(--color-ink-faint)" }}>Source URL</label>
            <input
              type="url"
              value={newForm.source_url ?? ""}
              onChange={(e) => setNewForm((p) => ({ ...p, source_url: e.target.value || null }))}
              placeholder="https://au.renogy.com/product-page"
              className="w-full rounded-lg border px-3 py-2 text-xs outline-none"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border)", color: "var(--color-ink)" }}
            />
          </div>
          <button
            onClick={handleAddRegion}
            disabled={!newForm.region_code || saving}
            className="w-full py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40 flex items-center justify-center gap-2 whitespace-nowrap"
            style={{ background: "var(--color-warning)" }}
          >
            {saving ? <><i className="ri-loader-4-line animate-spin" />Saving...</> : <><i className="ri-add-line" />Add Region</>}
          </button>
        </div>
      )}

      {/* Regions list */}
      {loading ? (
        <div className="flex items-center justify-center py-8">
          <i className="ri-loader-4-line animate-spin text-lg" style={{ color: "var(--color-ink-faint)" }} />
        </div>
      ) : regions.length === 0 ? (
        <div className="text-center py-10 rounded-xl border border-dashed" style={{ borderColor: "var(--color-border)" }}>
          <div className="w-10 h-10 flex items-center justify-center rounded-xl mx-auto mb-2" style={{ background: "var(--color-surface-alt)" }}>
            <i className="ri-global-line text-lg" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <p className="text-xs font-semibold" style={{ color: "var(--color-ink-muted)" }}>No regions configured</p>
          <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-faint)" }}>Add at least a GLOBAL region with the primary SKU</p>
        </div>
      ) : (
        <div className="space-y-2">
          {/* Regions WITH SKU — highlighted */}
          {regionsWithSkus.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-black uppercase tracking-widest px-0.5" style={{ color: "#059669" }}>
                <i className="ri-check-double-line mr-1" />SKU Populated ({regionsWithSkus.length})
              </p>
              {regionsWithSkus.map((region) => (
                <RegionRow
                  key={region.id}
                  region={region}
                  editingSkuId={editingSkuId}
                  editSkuValue={editSkuValue}
                  deletingId={deletingId}
                  onEditSku={(id, val) => { setEditingSkuId(id); setEditSkuValue(val); }}
                  onSaveSku={handleQuickUpdateSku}
                  onToggleVerified={handleToggleVerified}
                  onDelete={handleDeleteRegion}
                  onCancelEdit={() => setEditingSkuId(null)}
                  onChangeEditVal={setEditSkuValue}
                  highlight
                />
              ))}
            </div>
          )}

          {/* Regions WITHOUT SKU — needs attention */}
          {regionsWithoutSkus.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-black uppercase tracking-widest px-0.5" style={{ color: "var(--color-warning)" }}>
                <i className="ri-alert-line mr-1" />Needs SKU ({regionsWithoutSkus.length})
              </p>
              {regionsWithoutSkus.map((region) => (
                <RegionRow
                  key={region.id}
                  region={region}
                  editingSkuId={editingSkuId}
                  editSkuValue={editSkuValue}
                  deletingId={deletingId}
                  onEditSku={(id, val) => { setEditingSkuId(id); setEditSkuValue(val); }}
                  onSaveSku={handleQuickUpdateSku}
                  onToggleVerified={handleToggleVerified}
                  onDelete={handleDeleteRegion}
                  onCancelEdit={() => setEditingSkuId(null)}
                  onChangeEditVal={setEditSkuValue}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Region Row ────────────────────────────────────────────────────────────

function RegionRow({
  region,
  editingSkuId,
  editSkuValue,
  deletingId,
  onEditSku,
  onSaveSku,
  onToggleVerified,
  onDelete,
  onCancelEdit,
  onChangeEditVal,
  highlight,
}: {
  region: RegionEntry;
  editingSkuId: string | null;
  editSkuValue: string;
  deletingId: string | null;
  onEditSku: (id: string, currentVal: string) => void;
  onSaveSku: (id: string) => void;
  onToggleVerified: (id: string, current: boolean) => void;
  onDelete: (id: string) => void;
  onCancelEdit: () => void;
  onChangeEditVal: (v: string) => void;
  highlight?: boolean;
}) {
  const regionMeta = REGION_OPTIONS.find((r) => r.value === region.region_code);
  const isEditing = editingSkuId === region.id;
  const isDeleting = deletingId === region.id;

  return (
    <div
      className="flex items-center gap-2 px-3 py-2.5 rounded-lg border group"
      style={{
        background: highlight ? "rgba(5,150,105,0.03)" : "var(--color-card)",
        borderColor: highlight ? "rgba(5,150,105,0.2)" : "var(--color-surface-border)",
      }}
    >
      {/* Region tag */}
      <div className="w-16 flex-shrink-0">
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold"
          style={{ background: "var(--color-surface-muted)", color: "var(--color-ink)" }}
        >
          <i className={regionMeta?.flag ?? "ri-global-line"} style={{ fontSize: "9px" }} />
          {region.region_code}
        </span>
      </div>

      {/* SKU — editable inline */}
      <div className="flex-1 min-w-0">
        {isEditing ? (
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={editSkuValue}
              onChange={(e) => onChangeEditVal(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") onSaveSku(region.id); if (e.key === "Escape") onCancelEdit(); }}
              placeholder="Enter SKU..."
              className="flex-1 rounded-md border px-2 py-1 text-xs outline-none"
              style={{ background: "var(--color-card)", borderColor: "var(--color-warning)", color: "var(--color-ink)" }}
              autoFocus
            />
            <button
              onClick={() => onSaveSku(region.id)}
              className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0"
              style={{ color: "#059669", background: "rgba(5,150,105,0.1)" }}
            >
              <i className="ri-check-line text-xs" />
            </button>
            <button
              onClick={onCancelEdit}
              className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0"
              style={{ color: "var(--color-ink-faint)" }}
            >
              <i className="ri-close-line text-xs" />
            </button>
          </div>
        ) : region.regional_sku ? (
          <div className="flex items-center gap-2">
            <code className="text-[11px] font-mono font-bold" style={{ color: "var(--color-ink)" }}>{region.regional_sku}</code>
            <button
              onClick={() => onEditSku(region.id, region.regional_sku ?? "")}
              className="opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer flex-shrink-0"
              style={{ color: "var(--color-ink-faint)" }}
              title="Edit SKU"
            >
              <i className="ri-edit-line text-[10px]" />
            </button>
          </div>
        ) : (
          <button
            onClick={() => onEditSku(region.id, "")}
            className="text-[10px] italic cursor-pointer hover:underline"
            style={{ color: "var(--color-warning)" }}
          >
            Click to set SKU...
          </button>
        )}
      </div>

      {/* Regional name */}
      {region.regional_name && (
        <span className="text-[10px] hidden sm:inline truncate max-w-[120px]" style={{ color: "var(--color-ink-faint)" }}>
          {region.regional_name}
        </span>
      )}

      {/* Verified toggle */}
      <button
        onClick={() => onToggleVerified(region.id, region.verified)}
        className={`w-6 h-6 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0 transition-all ${region.verified ? "" : "opacity-30 hover:opacity-70"}`}
        style={{ color: region.verified ? "#059669" : "var(--color-ink-faint)" }}
        title={region.verified ? "Verified — click to unverify" : "Unverified — click to verify"}
      >
        <i className={`ri-${region.verified ? "shield-check" : "shield"}-line text-xs`} />
      </button>

      {/* Delete */}
      <button
        onClick={() => onDelete(region.id)}
        disabled={isDeleting}
        className="w-6 h-6 flex items-center justify-center rounded-md cursor-pointer flex-shrink-0 opacity-0 group-hover:opacity-100 transition-all"
        style={{ color: "var(--color-ink-faint)" }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; (e.currentTarget as HTMLElement).style.background = "rgba(239,68,68,0.08)"; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-ink-faint)"; (e.currentTarget as HTMLElement).style.background = "transparent"; }}
        title="Remove region"
      >
        {isDeleting ? <i className="ri-loader-4-line animate-spin text-[10px]" /> : <i className="ri-delete-bin-line text-[10px]" />}
      </button>
    </div>
  );
}