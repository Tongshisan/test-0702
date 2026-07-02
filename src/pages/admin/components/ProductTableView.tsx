import { useState } from "react";
import ProductHealthDot, { getProductHealth } from "./ProductHealthDot";

interface Product {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  tier: string;
  price_aud: number | null;
  status: string;
  discontinued: boolean;
  created_at: string;
  updated_at: string | null;
  image_url: string | null;
  capabilities?: string[];
  specs?: Array<{ spec_key: string; spec_value: string | number | null; spec_text: string | null; unit: string | null }>;
  voltage_v?: number | null;
  capacity_ah?: number | null;
  continuous_watts?: number | null;
  watt_peak_wp?: number | null;
  panel_type?: string | null;
}

interface ProductTableViewProps {
  products: Product[];
  selectedIds: Set<string>;
  onSelect: (id: string) => void;
  onSelectAll: () => void;
  allSelected: boolean;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onApprove: (product: Product) => void;
  onPreview: (product: Product) => void;
  categoryLabels: Record<string, string>;
  categoryIcons: Record<string, string>;
}

const TIER_COLORS: Record<string, string> = {
  premium: "var(--color-warning)",
  mid: "var(--color-success)",
  budget: "#38bdf8",
};

export default function ProductTableView({
  products,
  selectedIds,
  onSelect,
  onSelectAll,
  allSelected,
  onEdit,
  onDelete,
  onApprove,
  onPreview,
  categoryLabels,
  categoryIcons,
}: ProductTableViewProps) {
  const [sortKey, setSortKey] = useState<string>("brand");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const accent = "var(--color-warning)";
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const sorted = [...products].sort((a, b) => {
    let av: string | number = "";
    let bv: string | number = "";
    switch (sortKey) {
      case "brand": av = a.brand; bv = b.brand; break;
      case "model": av = a.model_name; bv = b.model_name; break;
      case "category": av = a.category; bv = b.category; break;
      case "price": av = a.price_aud ?? 0; bv = b.price_aud ?? 0; break;
      case "status": av = a.status; bv = b.status; break;
      case "tier": av = a.tier; bv = b.tier; break;
      case "created": av = a.created_at; bv = b.created_at; break;
      default: av = a.brand; bv = b.brand;
    }
    if (av < bv) return sortDir === "asc" ? -1 : 1;
    if (av > bv) return sortDir === "asc" ? 1 : -1;
    return 0;
  });

  const headerCell = (key: string, label: string) => (
    <button
      onClick={() => {
        if (sortKey === key) setSortDir(sortDir === "asc" ? "desc" : "asc");
        else { setSortKey(key); setSortDir("asc"); }
      }}
      className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap"
      style={{ color: textFaint }}
    >
      {label}
      {sortKey === key && (
        <i className={sortDir === "asc" ? "ri-arrow-up-line text-[10px]" : "ri-arrow-down-line text-[10px]"} />
      )}
    </button>
  );

  return (
    <div className="rounded-xl border overflow-hidden" style={{ background: cardBg, borderColor: border }}>
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr style={{ borderBottom: `1px solid ${border}`, background: sidebarBg }}>
              <th className="px-3 py-2.5">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={onSelectAll}
                  className="w-4 h-4 rounded cursor-pointer"
                  style={{ accentColor: accent }}
                />
              </th>
              <th className="px-3 py-2.5">{headerCell("brand", "Brand")}</th>
              <th className="px-3 py-2.5">{headerCell("model", "Model")}</th>
              <th className="px-3 py-2.5 hidden sm:table-cell">{headerCell("category", "Category")}</th>
              <th className="px-3 py-2.5">{headerCell("tier", "Tier")}</th>
              <th className="px-3 py-2.5">{headerCell("price", "Price")}</th>
              <th className="px-3 py-2.5">Health</th>
              <th className="px-3 py-2.5">{headerCell("status", "Status")}</th>
              <th className="px-3 py-2.5 hidden md:table-cell">{headerCell("created", "Created")}</th>
              <th className="px-3 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((product) => {
              const isPending = product.status === "pending";
              const isDiscontinued = product.discontinued;
              const tierColor = TIER_COLORS[product.tier] || textFaint;
              const isSelected = selectedIds.has(product.id);
              const health = getProductHealth(product as unknown as Record<string, unknown>);

              return (
                <tr
                  key={product.id}
                  className="transition-colors"
                  style={{
                    borderBottom: `1px solid ${border}`,
                    background: isSelected ? `${accent}04` : cardBg,
                    opacity: isDiscontinued ? 0.6 : 1,
                  }}
                  onMouseEnter={(e) => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = sidebarBg; }}
                  onMouseLeave={(e) => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = cardBg; }}
                >
                  <td className="px-3 py-2.5">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => onSelect(product.id)}
                      className="w-4 h-4 rounded cursor-pointer"
                      style={{ accentColor: accent }}
                    />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2">
                      {product.image_url ? (
                        <img src={product.image_url} alt="" className="w-6 h-6 rounded object-contain" loading="lazy" />
                      ) : (
                        <div className="w-6 h-6 flex items-center justify-center rounded" style={{ background: sidebarBg }}>
                          <i className={`${categoryIcons[product.category]} text-xs`} style={{ color: textFaint }} />
                        </div>
                      )}
                      <span className="text-xs font-semibold" style={{ color: isDiscontinued ? textFaint : text }}>
                        {product.brand}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5">
                    <button
                      onClick={() => onPreview(product)}
                      className="text-xs cursor-pointer text-left"
                      style={{ color: textMuted }}
                    >
                      {product.model_name}
                    </button>
                  </td>
                  <td className="px-3 py-2.5 hidden sm:table-cell">
                    <span className="text-xs" style={{ color: textMuted }}>
                      {categoryLabels[product.category] || product.category}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded border"
                      style={{ color: tierColor, backgroundColor: `${tierColor}12`, borderColor: `${tierColor}30` }}
                    >
                      {product.tier}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className="text-xs font-semibold" style={{ color: product.price_aud ? "var(--color-success)" : textFaint }}>
                      {product.price_aud ? `$${product.price_aud}` : "—"}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">
                    <ProductHealthDot health={health} size={6} showScore />
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <div
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ background: isPending ? "var(--color-warning)" : isDiscontinued ? "var(--color-ink-faint)" : "var(--color-success)" }}
                      />
                      <span className="text-[10px] font-medium" style={{ color: isPending ? "#f59e0b" : textMuted }}>
                        {isPending ? "Pending" : isDiscontinued ? "Discontinued" : "Approved"}
                      </span>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 hidden md:table-cell">
                    <span className="text-[10px]" style={{ color: textFaint }}>
                      {new Date(product.created_at).toLocaleDateString("en-AU", { day: "2-digit", month: "short", year: "2-digit" })}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <div className="flex items-center justify-end gap-0.5">
                      {isPending && (
                        <button
                          onClick={() => onApprove(product)}
                          className="w-6 h-6 flex items-center justify-center rounded transition-all cursor-pointer"
                          style={{ color: "var(--color-success)" }}
                          title="Approve"
                        >
                          <i className="ri-check-line text-sm" />
                        </button>
                      )}
                      <button
                        onClick={() => onPreview(product)}
                        className="w-6 h-6 flex items-center justify-center rounded transition-all cursor-pointer"
                        style={{ color: textFaint }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
                        title="Preview"
                      >
                        <i className="ri-eye-line text-sm" />
                      </button>
                      <button
                        onClick={() => onEdit(product)}
                        className="w-6 h-6 flex items-center justify-center rounded transition-all cursor-pointer"
                        style={{ color: textFaint }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
                        title="Edit"
                      >
                        <i className="ri-edit-line text-sm" />
                      </button>
                      <button
                        onClick={() => onDelete(product)}
                        className="w-6 h-6 flex items-center justify-center rounded transition-all cursor-pointer"
                        style={{ color: textFaint }}
                        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; }}
                        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
                        title="Delete"
                      >
                        <i className="ri-delete-bin-line text-sm" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}