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
  image_url: string | null;
  capabilities?: string[];
  specs?: Array<{ spec_key: string; spec_value: string | number | null; spec_text: string | null; unit: string | null }>;
  voltage_v?: number | null;
  panel_type?: string | null;
}

interface ProductCompactRowProps {
  product: Product;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onApprove: () => void;
  onPreview: () => void;
  categoryIcon: string;
  categoryLabel: string;
}

const TIER_DOT: Record<string, string> = {
  premium: "var(--color-warning)",
  mid: "var(--color-success)",
  budget: "var(--color-info)",
};

export default function ProductCompactRow({
  product,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
  onApprove,
  onPreview,
  categoryIcon,
  categoryLabel,
}: ProductCompactRowProps) {
  const accent = "var(--color-warning)";
  const border = "var(--color-border)";
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const isPending = product.status === "pending";
  const isDiscontinued = product.discontinued;
  const tierColor = TIER_DOT[product.tier] || textFaint;
  const health = getProductHealth(product as unknown as Record<string, unknown>);

  return (
    <div
      className="flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all"
      style={{
        background: cardBg,
        borderColor: isSelected ? accent : border,
        opacity: isDiscontinued ? 0.6 : 1,
      }}
    >
      <input
        type="checkbox"
        checked={isSelected}
        onChange={onSelect}
        className="w-4 h-4 rounded cursor-pointer flex-shrink-0"
        style={{ accentColor: accent }}
      />

      {/* Tiny image or icon */}
      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: sidebarBg }}>
        {product.image_url ? (
          <img src={product.image_url} alt="" className="w-6 h-6 object-contain" loading="lazy" />
        ) : (
          <i className={`${categoryIcon} text-sm`} style={{ color: textFaint }} />
        )}
      </div>

      {/* Name */}
      <button
        onClick={onPreview}
        className="flex-1 min-w-0 text-left text-xs font-semibold truncate cursor-pointer"
        style={{ color: isDiscontinued ? textFaint : text }}
      >
        {product.brand} {product.model_name}
      </button>

      {/* Category */}
      <span className="text-[10px] hidden sm:block" style={{ color: textMuted }}>{categoryLabel}</span>

      {/* Tier dot */}
      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: tierColor }} title={product.tier} />

      {/* Health dots */}
      <div className="hidden md:flex">
        <ProductHealthDot health={health} size={5} />
      </div>

      {/* Price */}
      {product.price_aud && (
        <span className="text-xs font-semibold hidden md:block" style={{ color: "#16a34a" }}>
          ${product.price_aud}
        </span>
      )}

      {/* Status */}
      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: isPending ? "var(--color-warning)" : isDiscontinued ? "var(--color-ink-faint)" : "var(--color-success)" }} />

      {/* Actions */}
      <div className="flex items-center gap-0.5 flex-shrink-0">
        {isPending && (
          <button
            onClick={onApprove}
            className="w-6 h-6 flex items-center justify-center rounded transition-all cursor-pointer"
            style={{ color: "var(--color-success)" }}
            title="Approve"
          >
            <i className="ri-check-line text-sm" />
          </button>
        )}
        <button
          onClick={onPreview}
          className="w-6 h-6 flex items-center justify-center rounded transition-all cursor-pointer"
          style={{ color: textFaint }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
          title="Preview"
        >
          <i className="ri-eye-line text-sm" />
        </button>
        <button
          onClick={onEdit}
          className="w-6 h-6 flex items-center justify-center rounded transition-all cursor-pointer"
          style={{ color: textFaint }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
          title="Edit"
        >
          <i className="ri-edit-line text-sm" />
        </button>
        <button
          onClick={onDelete}
          className="w-6 h-6 flex items-center justify-center rounded transition-all cursor-pointer"
          style={{ color: textFaint }}
          onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; }}
          onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
          title="Delete"
        >
          <i className="ri-delete-bin-line text-sm" />
        </button>
      </div>
    </div>
  );
}