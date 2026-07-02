import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/contexts/ToastContext";
import ProductFormV2, { ProductFormV2Data, loadProductForEdit } from "./ProductFormV2";
import { CAPABILITY_LABELS, getCapabilityBadges, ProductSpec } from "@/lib/productCapabilities";
import ProductFilterDashboard, { FilterState, EMPTY_FILTERS, ViewMode } from "./ProductFilterDashboard";
import ProductCardLight from "./ProductCardLight";
import ProductGridCard from "./ProductGridCard";
import ProductCompactRow from "./ProductCompactRow";
import ProductTableView from "./ProductTableView";
import ProductPreviewDrawer from "./ProductPreviewDrawer";
import BulkActionBar from "./BulkActionBar";
import EmptyStateProducts from "./EmptyStateProducts";
import ProductDeleteModal from "./ProductDeleteModal";
import { getProductHealth, getHealthScore } from "./ProductHealthDot";

// ── Types ───────────────────────────────────────────────────────────────
interface Product {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  tier: string;
  price_aud: number | null;
  status: string;
  notes: string | null;
  discontinued: boolean;
  created_at: string;
  updated_at: string | null;
  image_url: string | null;
  affiliate_url: string | null;
  manual_url: string | null;
  capabilities?: string[];
  specs?: ProductSpec[];
  voltage_v?: number | null;
  capacity_ah?: number | null;
  continuous_watts?: number | null;
  watt_peak_wp?: number | null;
  max_charge_current_a?: number | null;
  output_current_a?: number | null;
  panel_type?: string | null;
  chemistry?: string | null;
  efficiency_percent?: number | null;
  warranty_years?: number | null;
}

const CATEGORY_LABELS: Record<string, string> = {
  battery: "Battery", inverter: "Inverter", solar_panel: "Solar Panel",
  mppt_charger: "MPPT Charger", dc_dc_charger: "DC-DC Charger", alternator_charger: "Alternator Charger",
  monitoring: "Monitoring", accessory: "Accessory",
};

const CATEGORY_ICONS: Record<string, string> = {
  battery: "ri-battery-2-charge-line", inverter: "ri-plug-2-line", solar_panel: "ri-sun-line",
  mppt_charger: "ri-cpu-line", dc_dc_charger: "ri-car-line", alternator_charger: "ri-car-line",
  monitoring: "ri-dashboard-line", accessory: "ri-puzzle-line",
};

const NOTIFY_URL = "https://brphbpdwbluahdhyasjt.supabase.co/functions/v1/unified-notify";
const ADMIN_EMAIL = "admin@offgridsetup.com.au";

export default function ProductsTab() {
  const { showToast } = useToast();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try { return (localStorage.getItem("admin_products_view") as ViewMode) || "list"; } catch { return "list"; }
  });
  const [sortValue, setSortValue] = useState("brand_asc");
  const [showForm, setShowForm] = useState(false);
  const [editFormData, setEditFormData] = useState<Partial<ProductFormV2Data> & { id?: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const accent = "var(--color-warning)";
  const border = "var(--color-border)";
  const borderColor = border;
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data, error } = await supabase
        .from("products")
        .select(`*, product_capabilities!left(capability), product_specs!left(spec_key, spec_value, spec_text, unit)`)
        .order("brand", { ascending: true });
      if (error) {
        setLoadError(error.message);
        showToast(`Failed to load products: ${error.message}`, "error");
      } else if (data) {
        const mapped: Product[] = [];
        for (const row of data as Array<Record<string, unknown>>) {
          try {
            const capsRaw = row["product_capabilities"];
            const caps = Array.isArray(capsRaw) ? capsRaw as Array<{ capability: string }> : [];
            const specsRaw = row["product_specs"];
            const specs = Array.isArray(specsRaw) ? specsRaw as ProductSpec[] : [];
            const { product_capabilities, product_specs, ...base } = row;
            mapped.push({ ...base, capabilities: caps.map((c) => c.capability), specs } as Product);
          } catch {
            // Skip malformed rows
          }
        }
        setProducts(mapped);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setLoadError(msg);
      showToast(`Failed to load products: ${msg}`, "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => { loadProducts(); }, [loadProducts]);

  const availableCapabilities = useMemo(() => {
    const caps = new Set<string>();
    for (const p of products) {
      for (const c of p.capabilities ?? []) caps.add(c);
    }
    return Array.from(caps).sort();
  }, [products]);

  const healthStats = useMemo(() => {
    let totalScore = 0;
    let needsLoveCount = 0;
    for (const p of products) {
      const score = getHealthScore(getProductHealth(p as unknown as Record<string, unknown>));
      totalScore += score;
      if (score <= 2) needsLoveCount++;
    }
    return {
      average: products.length > 0 ? (totalScore / products.length / 4 * 100).toFixed(0) : "0",
      needsLoveCount,
    };
  }, [products]);

  const filtered = useMemo(() => {
    let result = products.filter((p) => {
      if (filters.category !== "all" && p.category !== filters.category) return false;
      if (filters.status === "pending" && p.status !== "pending") return false;
      if (filters.status === "approved" && p.status !== "approved") return false;
      if (filters.status === "discontinued" && !p.discontinued) return false;
      if (filters.tier !== "all" && p.tier !== filters.tier) return false;
      if (filters.voltage !== "all" && String(p.voltage_v) !== filters.voltage) return false;
      if (filters.priceRange !== "all") {
        const price = p.price_aud ?? 0;
        if (filters.priceRange === "under200" && price >= 200) return false;
        if (filters.priceRange === "200to500" && (price < 200 || price >= 500)) return false;
        if (filters.priceRange === "500to1000" && (price < 500 || price >= 1000)) return false;
        if (filters.priceRange === "over1000" && price < 1000) return false;
      }
      if (filters.panelType !== "all" && p.panel_type !== filters.panelType) return false;
      if (filters.capabilities.length > 0) {
        const pcaps = new Set(p.capabilities ?? []);
        for (const cap of filters.capabilities) if (!pcaps.has(cap)) return false;
      }
      if (filters.needsLove) {
        const score = getHealthScore(getProductHealth(p as unknown as Record<string, unknown>));
        if (score > 2) return false;
      }
      if (filters.search) {
        const q = filters.search.toLowerCase();
        const searchText = `${p.brand} ${p.model_name} ${p.notes ?? ""} ${p.capabilities?.join(" ") ?? ""}`.toLowerCase();
        if (!searchText.includes(q)) return false;
      }
      return true;
    });
    // Sort
    const parts = sortValue.split("_");
    const sortKey = parts[0];
    const sortDir = parts[1] ?? "asc";
    result = [...result].sort((a, b) => {
      let av: string | number = "";
      let bv: string | number = "";
      switch (sortKey) {
        case "brand": av = a.brand; bv = b.brand; break;
        case "price": av = a.price_aud ?? 0; bv = b.price_aud ?? 0; break;
        case "newest": av = a.created_at; bv = b.created_at; break;
        case "oldest": av = a.created_at; bv = b.created_at; break;
        case "pending": av = a.status === "pending" ? 0 : 1; bv = b.status === "pending" ? 0 : 1; break;
        default: av = a.brand; bv = b.brand;
      }
      if (av < bv) return sortDir === "asc" || sortKey === "newest" || sortKey === "pending" ? -1 : 1;
      if (av > bv) return sortDir === "asc" || sortKey === "newest" || sortKey === "pending" ? 1 : -1;
      return 0;
    });
    return result;
  }, [products, filters, sortValue]);

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

  useEffect(() => { setPage(1); }, [filters, pageSize]);
  useEffect(() => { setSelectedIds(new Set()); }, [filters, page]);
  useEffect(() => {
    try { localStorage.setItem("admin_products_view", viewMode); } catch { /* ignore */ }
  }, [viewMode]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await supabase.from("product_connections").delete().or(`product_a_id.eq.${deleteTarget.id},product_b_id.eq.${deleteTarget.id}`);
      await supabase.from("product_specs").delete().eq("product_id", deleteTarget.id);
      await supabase.from("product_capabilities").delete().eq("product_id", deleteTarget.id);
      await supabase.from("product_photo_contributions").delete().eq("product_id", deleteTarget.id);
      const { error } = await supabase.from("products").delete().eq("id", deleteTarget.id);
      if (error) showToast(`Delete failed: ${error.message}`, "error");
      else {
        setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
        showToast(`${deleteTarget.brand} ${deleteTarget.model_name} deleted`, "info");
      }
    } catch (err) {
      showToast(`Delete failed: ${err instanceof Error ? err.message : "Unknown error"}`, "error");
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  const handleApprove = async (product: Product) => {
    const { error } = await supabase.from("products").update({ status: "approved", reviewed_at: new Date().toISOString() }).eq("id", product.id);
    if (error) showToast("Failed to approve", "error");
    else {
      setProducts((prev) => prev.map((p) => p.id === product.id ? { ...p, status: "approved" } : p));
      showToast(`${product.brand} ${product.model_name} approved`, "success");
    }
  };

  const handleBulkApprove = async () => {
    const ids = Array.from(selectedIds);
    const { error } = await supabase.from("products").update({ status: "approved", reviewed_at: new Date().toISOString() }).in("id", ids);
    if (error) showToast("Bulk approve failed", "error");
    else {
      setProducts((prev) => prev.map((p) => selectedIds.has(p.id) ? { ...p, status: "approved" } : p));
      showToast(`${ids.length} products approved`, "success");
      setSelectedIds(new Set());
    }
  };

  const handleBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    try {
      for (const id of ids) {
        await supabase.from("product_connections").delete().or(`product_a_id.eq.${id},product_b_id.eq.${id}`);
        await supabase.from("product_specs").delete().eq("product_id", id);
        await supabase.from("product_capabilities").delete().eq("product_id", id);
        await supabase.from("product_photo_contributions").delete().eq("product_id", id);
      }
      const { error } = await supabase.from("products").delete().in("id", ids);
      if (error) showToast("Bulk delete failed", "error");
      else {
        setProducts((prev) => prev.filter((p) => !selectedIds.has(p.id)));
        showToast(`${ids.length} products deleted`, "info");
        setSelectedIds(new Set());
      }
    } catch (err) {
      showToast(`Bulk delete failed: ${err instanceof Error ? err.message : "Unknown error"}`, "error");
    }
  };

  const handleBulkSetTier = async (tier: string) => {
    const ids = Array.from(selectedIds);
    const { error } = await supabase.from("products").update({ tier }).in("id", ids);
    if (error) showToast("Failed to set tier", "error");
    else {
      setProducts((prev) => prev.map((p) => selectedIds.has(p.id) ? { ...p, tier } : p));
      showToast(`${ids.length} products set to ${tier}`, "success");
      setSelectedIds(new Set());
    }
  };

  const handleBulkSetStatus = async (status: string) => {
    const ids = Array.from(selectedIds);
    const { error } = await supabase.from("products").update({ status, discontinued: status === "discontinued" }).in("id", ids);
    if (error) showToast("Failed to set status", "error");
    else {
      setProducts((prev) => prev.map((p) => selectedIds.has(p.id) ? { ...p, status, discontinued: status === "discontinued" } : p));
      showToast(`${ids.length} products set to ${status}`, "success");
      setSelectedIds(new Set());
    }
  };

  const handleExport = () => {
    const selected = products.filter((p) => selectedIds.has(p.id));
    const csv = [
      ["Brand", "Model", "Category", "Tier", "Price", "Status", "Voltage", "Capabilities"].join(","),
      ...selected.map((p) => [
        p.brand, p.model_name, p.category, p.tier,
        p.price_aud ?? "", p.status, p.voltage_v ?? "",
        (p.capabilities ?? []).join("; "),
      ].join(",")),
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `products-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${selected.length} products exported`, "success");
    setSelectedIds(new Set());
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    const allOnPage = new Set(paginated.map((p) => p.id));
    const allSelected = paginated.every((p) => selectedIds.has(p.id));
    if (allSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of allOnPage) next.delete(id);
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        for (const id of allOnPage) next.add(id);
        return next;
      });
    }
  };

  const allPageSelected = paginated.length > 0 && paginated.every((p) => selectedIds.has(p.id));

  const handleEditClick = async (product: Product) => {
    try {
      const data = await loadProductForEdit(product.id);
      if (data) { setEditFormData(data); setShowForm(true); }
      else showToast("Failed to load product for editing", "error");
    } catch (err) {
      showToast(`Failed to load product: ${err instanceof Error ? err.message : "Unknown error"}`, "error");
    }
  };

  const renderProductList = () => {
    if (viewMode === "list") {
      return (
        <div className="space-y-2">
          {paginated.map((product) => (
            <ProductCardLight
              key={product.id}
              product={product}
              badges={getCapabilityBadges(product.capabilities ?? [], product.specs ?? [])}
              isSelected={selectedIds.has(product.id)}
              onSelect={() => toggleSelect(product.id)}
              onEdit={() => handleEditClick(product)}
              onDelete={() => setDeleteTarget(product)}
              onApprove={() => handleApprove(product)}
              onPreview={() => setPreviewProduct(product)}
              categoryIcon={CATEGORY_ICONS[product.category] ?? "ri-box-3-line"}
              categoryLabel={CATEGORY_LABELS[product.category] ?? product.category}
            />
          ))}
        </div>
      );
    }
    if (viewMode === "grid") {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {paginated.map((product) => (
            <ProductGridCard
              key={product.id}
              product={product}
              badges={getCapabilityBadges(product.capabilities ?? [], product.specs ?? [])}
              isSelected={selectedIds.has(product.id)}
              onSelect={() => toggleSelect(product.id)}
              onEdit={() => handleEditClick(product)}
              onDelete={() => setDeleteTarget(product)}
              onApprove={() => handleApprove(product)}
              onPreview={() => setPreviewProduct(product)}
              categoryIcon={CATEGORY_ICONS[product.category] ?? "ri-box-3-line"}
              categoryLabel={CATEGORY_LABELS[product.category] ?? product.category}
            />
          ))}
        </div>
      );
    }
    if (viewMode === "compact") {
      return (
        <div className="space-y-1">
          {paginated.map((product) => (
            <ProductCompactRow
              key={product.id}
              product={product}
              isSelected={selectedIds.has(product.id)}
              onSelect={() => toggleSelect(product.id)}
              onEdit={() => handleEditClick(product)}
              onDelete={() => setDeleteTarget(product)}
              onApprove={() => handleApprove(product)}
              onPreview={() => setPreviewProduct(product)}
              categoryIcon={CATEGORY_ICONS[product.category] ?? "ri-box-3-line"}
              categoryLabel={CATEGORY_LABELS[product.category] ?? product.category}
            />
          ))}
        </div>
      );
    }
    return (
      <ProductTableView
        products={paginated}
        selectedIds={selectedIds}
        onSelect={toggleSelect}
        onSelectAll={selectAll}
        allSelected={allPageSelected}
        onEdit={handleEditClick}
        onDelete={setDeleteTarget}
        onApprove={handleApprove}
        onPreview={setPreviewProduct}
        categoryLabels={CATEGORY_LABELS}
        categoryIcons={CATEGORY_ICONS}
      />
    );
  };

  return (
    <div className="space-y-5">
      {/* Delete modal */}
      <ProductDeleteModal
        product={deleteTarget}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        isDeleting={deleting}
      />

      {/* Form modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4 overflow-y-auto">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => { setShowForm(false); setEditFormData(null); }} />
          <div className="relative rounded-2xl border p-6 w-full max-w-2xl my-8" style={{ background: cardBg, borderColor }}>
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-base font-bold" style={{ color: text }}>
                {editFormData?.id ? "Edit Product" : "Add New Product"}
              </h3>
              <button
                onClick={() => { setShowForm(false); setEditFormData(null); }}
                className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors cursor-pointer"
                style={{ color: textFaint }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; (e.currentTarget as HTMLElement).style.background = sidebarBg; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              >
                <i className="ri-close-line" />
              </button>
            </div>
            <ProductFormV2
              initial={editFormData ?? undefined}
              notifyUrl={NOTIFY_URL}
              adminEmail={ADMIN_EMAIL}
              onSaved={() => { setShowForm(false); setEditFormData(null); loadProducts(); }}
              onCancel={() => { setShowForm(false); setEditFormData(null); }}
            />
          </div>
        </div>
      )}

      {/* Preview drawer */}
      <ProductPreviewDrawer
        product={previewProduct}
        onClose={() => setPreviewProduct(null)}
        onEdit={() => { setPreviewProduct(null); if (previewProduct) handleEditClick(previewProduct); }}
        onApprove={() => { if (previewProduct) handleApprove(previewProduct); setPreviewProduct(null); }}
        onDelete={() => { if (previewProduct) setDeleteTarget(previewProduct); setPreviewProduct(null); }}
        categoryLabel={previewProduct ? (CATEGORY_LABELS[previewProduct.category] ?? previewProduct.category) : ""}
        categoryIcon={previewProduct ? (CATEGORY_ICONS[previewProduct.category] ?? "ri-box-3-line") : "ri-box-3-line"}
      />

      {/* Filter dashboard */}
      <ProductFilterDashboard
        products={products}
        filters={filters}
        onChange={setFilters}
        viewMode={viewMode}
        onViewModeChange={setViewMode}
        onAddProduct={() => { setEditFormData(null); setShowForm(true); }}
        resultCount={filtered.length}
        availableCapabilities={availableCapabilities}
        onSortChange={setSortValue}
        sortValue={sortValue}
        healthStats={healthStats}
      />

      {/* Bulk action bar */}
      <BulkActionBar
        selectedCount={selectedIds.size}
        totalCount={products.length}
        onClear={() => setSelectedIds(new Set())}
        onApprove={handleBulkApprove}
        onDelete={handleBulkDelete}
        onSetTier={handleBulkSetTier}
        onSetStatus={handleBulkSetStatus}
        onExport={handleExport}
      />

      {/* Loading / Error / Empty / Content */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="w-6 h-6 border-2 rounded-full animate-spin" style={{ borderColor: `${accent}30`, borderTopColor: accent }} />
        </div>
      ) : loadError ? (
        <div className="rounded-2xl border border-dashed p-12 text-center" style={{ background: cardBg, borderColor }}>
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: sidebarBg }}>
            <i className="ri-error-warning-line text-2xl" style={{ color: "var(--color-danger)" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: text }}>
            Couldn&apos;t load products
          </p>
          <p className="text-xs mb-5" style={{ color: textMuted }}>
            {loadError}
          </p>
          <button
            onClick={loadProducts}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer border whitespace-nowrap mx-auto"
            style={{ background: sidebarBg, borderColor, color: textMuted }}
          >
            <i className="ri-refresh-line" /> Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <EmptyStateProducts
          hasProducts={products.length > 0}
          hasFilters={
            filters.category !== "all" || filters.status !== "all" || filters.tier !== "all" ||
            filters.voltage !== "all" || filters.priceRange !== "all" || filters.panelType !== "all" ||
            filters.capabilities.length > 0 || filters.search !== "" || filters.needsLove
          }
          onClearFilters={() => setFilters(EMPTY_FILTERS)}
          onAddProduct={() => { setEditFormData(null); setShowForm(true); }}
          onRunSeeder={() => { /* noop — handled by SeedSprintsPanel */ }}
        />
      ) : (
        <>
          {renderProductList()}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4" style={{ borderTop: `1px solid ${border}` }}>
              <div className="flex items-center gap-2">
                <span className="text-xs" style={{ color: textMuted }}>
                  Page {page} of {totalPages}
                </span>
                <select
                  value={pageSize}
                  onChange={(e) => setPageSize(Number(e.target.value))}
                  className="px-2 py-1 rounded-lg text-xs border cursor-pointer"
                  style={{ background: sidebarBg, borderColor, color: textMuted }}
                >
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
                  <option value={50}>50 / page</option>
                  <option value={100}>100 / page</option>
                </select>
              </div>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border text-xs transition-all cursor-pointer disabled:opacity-30"
                  style={{ borderColor, color: textMuted }}
                >
                  <i className="ri-arrow-left-s-line" />
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  const p = i + 1;
                  return (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-all cursor-pointer"
                      style={
                        page === p
                          ? { background: `${accent}15`, color: accent, border: `1px solid ${accent}30` }
                          : { color: textMuted, border: "1px solid transparent" }
                      }
                    >
                      {p}
                    </button>
                  );
                })}
                {totalPages > 5 && (
                  <>
                    <span className="text-xs px-1" style={{ color: textFaint }}>...</span>
                    <button
                      onClick={() => setPage(totalPages)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg text-xs font-semibold transition-all cursor-pointer"
                      style={{ color: textMuted, border: "1px solid transparent" }}
                    >
                      {totalPages}
                    </button>
                  </>
                )}
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="w-8 h-8 flex items-center justify-center rounded-lg border text-xs transition-all cursor-pointer disabled:opacity-30"
                  style={{ borderColor, color: textMuted }}
                >
                  <i className="ri-arrow-right-s-line" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}