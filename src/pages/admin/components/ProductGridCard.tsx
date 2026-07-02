import ProductHealthDot, { getProductHealth, isRecentlyUpdated } from "./ProductHealthDot";

interface Product {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  tier: string;
  price_aud: number | null;
  status: string;
  image_url: string | null;
  discontinued: boolean;
  created_at: string;
  updated_at: string | null;
  capabilities?: string[];
  specs?: Array<{ spec_key: string; spec_value: string | number | null; spec_text: string | null; unit: string | null }>;
  voltage_v?: number | null;
  capacity_ah?: number | null;
  continuous_watts?: number | null;
  watt_peak_wp?: number | null;
  max_charge_current_a?: number | null;
  output_current_a?: number | null;
  panel_type?: string | null;
}

interface CapabilityBadge {
  label: string;
  detail?: string;
  color: string;
}

interface ProductGridCardProps {
  product: Product;
  badges: CapabilityBadge[];
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onApprove: () => void;
  onPreview: () => void;
  categoryIcon: string;
  categoryLabel: string;
}

const TIER_CORNER: Record<string, string> = {
  premium: "var(--color-warning)",
  mid: "var(--color-success)",
  budget: "#38bdf8",
};

export default function ProductGridCard({
  product,
  badges,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
  onApprove,
  onPreview,
  categoryIcon,
  categoryLabel,
}: ProductGridCardProps) {
  const accent = "var(--color-warning)";
  const border = "var(--color-border)";
  const borderColor = border;
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const isPending = product.status === "pending";
  const isDiscontinued = product.discontinued;
  const tierColor = TIER_CORNER[product.tier] || textFaint;
  const health = getProductHealth(product as unknown as Record<string, unknown>);
  const recentlyUpdated = isRecentlyUpdated(product.updated_at);

  return (
    <div
      className="rounded-xl border transition-all group relative overflow-hidden"
      style={{
        background: cardBg,
        borderColor: isSelected ? accent : border,
        opacity: isDiscontinued ? 0.6 : 1,
      }}
    >
      {/* Recently Updated ribbon */}
      {recentlyUpdated && (
        <div className="absolute top-0 left-0 z-10">
          <div className="px-2 py-0.5 rounded-br-lg text-[8px] font-bold border-r border-b whitespace-nowrap" style={{ background: "#fef3c7", borderColor: "#fde68a", color: "#b45309" }}>
            <i className="ri-flashlight-line mr-0.5" />Updated
          </div>
        </div>
      )}

      {/* Tier corner ribbon */}
      <div
        className="absolute top-0 right-0 w-12 h-12 flex items-start justify-end p-1.5"
        style={{
          background: `linear-gradient(225deg, ${tierColor}30 50%, transparent 50%)`,
        }}
      >
        <span className="text-[8px] font-bold" style={{ color: tierColor }}>
          {product.tier.charAt(0).toUpperCase()}
        </span>
      </div>

      {/* Checkbox */}
      <div className="absolute top-3 left-3 z-10">
        <input
          type="checkbox"
          checked={isSelected}
          onChange={onSelect}
          className="w-4 h-4 rounded cursor-pointer"
          style={{ accentColor: accent }}
        />
      </div>

      {/* Image area */}
      <div className="h-32 flex items-center justify-center border-b" style={{ background: sidebarBg, borderColor }}>
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={`${product.brand} ${product.model_name}`}
            className="h-24 w-auto object-contain"
            loading="lazy"
          />
        ) : (
          <div className="flex flex-col items-center gap-1">
            <i className={`${categoryIcon} text-3xl`} style={{ color: textFaint }} />
            <span className="text-[10px]" style={{ color: textFaint }}>{categoryLabel}</span>
          </div>
        )}
      </div>

      {/* Content */}
      <div className="p-4 space-y-3">
        {/* Name + status */}
        <div className="space-y-1">
          <button
            onClick={onPreview}
            className="text-left text-sm font-bold truncate w-full cursor-pointer"
            style={{ color: isDiscontinued ? textFaint : text }}
          >
            {product.brand} {product.model_name}
          </button>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <div
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: isPending ? "var(--color-warning)" : isDiscontinued ? "var(--color-ink-faint)" : "var(--color-success)" }}
              />
              <span className="text-[10px]" style={{ color: textFaint }}>
                {isPending ? "Pending" : isDiscontinued ? "Discontinued" : "Approved"}
              </span>
            </div>
            <ProductHealthDot health={health} size={5} />
          </div>
        </div>

        {/* Price */}
        {product.price_aud && (
          <p className="text-sm font-bold" style={{ color: "var(--color-success)" }}>
            ~${product.price_aud} AUD
          </p>
        )}

        {/* Badges */}
        {badges.length > 0 && (
          <div className="flex items-center gap-1 flex-wrap">
            {badges.slice(0, 3).map((b, i) => (
              <span
                key={i}
                className="inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium"
                style={{
                  backgroundColor: `${b.color}12`,
                  color: b.color,
                }}
              >
                {b.label}
              </span>
            ))}
            {badges.length > 3 && (
              <span className="text-[9px]" style={{ color: textFaint }}>
                +{badges.length - 3}
              </span>
            )}
          </div>
        )}

        {/* Hover actions */}
        <div className="flex items-center gap-1 pt-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {isPending && (
            <button
              onClick={onApprove}
              className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-semibold transition-all cursor-pointer border"
              style={{ background: "var(--color-success-10)", borderColor: "var(--color-success-30)", color: "var(--color-success)" }}
            >
              <i className="ri-check-line" /> Approve
            </button>
          )}
          <button
            onClick={onPreview}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
            style={{ color: textFaint }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
          >
            <i className="ri-eye-line text-sm" />
          </button>
          <button
            onClick={onEdit}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
            style={{ color: textFaint }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
          >
            <i className="ri-edit-line text-sm" />
          </button>
          <button
            onClick={onDelete}
            className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
            style={{ color: textFaint }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; }}
          >
            <i className="ri-delete-bin-line text-sm" />
          </button>
        </div>
      </div>
    </div>
  );
}