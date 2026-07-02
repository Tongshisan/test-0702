import { useState } from "react";
import ProductHealthDot, { getProductHealth, isRecentlyUpdated } from "./ProductHealthDot";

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

interface ProductCardLightProps {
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

const TIER_COLORS: Record<string, string> = {
  premium: "var(--color-warning)",
  mid: "var(--color-success)",
  budget: "#38bdf8",
};

const TIER_BG: Record<string, string> = {
  premium: "var(--color-warning-10)",
  mid: "var(--color-success-10)",
  budget: "#38bdf815",
};

const TIER_BORDER: Record<string, string> = {
  premium: "var(--color-warning-30)",
  mid: "var(--color-success-30)",
  budget: "#38bdf830",
};

function getKeySpec(product: Product): string | null {
  if (product.capacity_ah) return `${product.capacity_ah}Ah`;
  if (product.continuous_watts) return `${product.continuous_watts}W`;
  if (product.watt_peak_wp) return `${product.watt_peak_wp}Wp`;
  if (product.max_charge_current_a) return `${product.max_charge_current_a}A`;
  if (product.output_current_a) return `${product.output_current_a}A`;
  return null;
}

export default function ProductCardLight({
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
}: ProductCardLightProps) {
  const [showActions, setShowActions] = useState(false);
  const [showAllCaps, setShowAllCaps] = useState(false);

  const accent = "var(--color-warning)";
  const border = "var(--color-border)";
  const borderColor = border;
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  const tierColor = TIER_COLORS[product.tier] || textFaint;
  const tierBg = TIER_BG[product.tier] || "#f2ede6";
  const tierBorder = TIER_BORDER[product.tier] || border;

  const isPending = product.status === "pending";
  const isDiscontinued = product.discontinued;
  const keySpec = getKeySpec(product);
  const health = getProductHealth(product as unknown as Record<string, unknown>);
  const recentlyUpdated = isRecentlyUpdated(product.updated_at);

  return (
    <div
      className="rounded-xl border transition-all group relative"
      style={{
        background: cardBg,
        borderColor: isSelected ? accent : isPending ? "#f59e0b40" : border,
        opacity: isDiscontinued ? 0.6 : 1,
      }}
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* Pending left border accent */}
      {isPending && (
        <div className="absolute left-0 top-3 bottom-3 w-1 rounded-full" style={{ background: "#f59e0b" }} />
      )}

      <div className="flex items-start gap-4 p-4">
        {/* Checkbox */}
        <div className="flex items-center pt-1">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onSelect}
            className="w-4 h-4 rounded cursor-pointer"
            style={{ accentColor: accent }}
          />
        </div>

        {/* Image */}
        {product.image_url ? (
          <div className="w-12 h-12 flex-shrink-0 rounded-xl overflow-hidden border" style={{ borderColor: sidebarBg, background: sidebarBg }}>
            <img
              src={product.image_url}
              alt={`${product.brand} ${product.model_name}`}
              className="w-full h-full object-contain"
              loading="lazy"
            />
          </div>
        ) : (
          <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0 border" style={{ borderColor: sidebarBg, background: sidebarBg }}>
            <i className={`${categoryIcon} text-lg`} style={{ color: textFaint }} />
          </div>
        )}

        {/* Info */}
        <div className="flex-1 min-w-0 space-y-2">
          {/* Name row */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={onPreview}
              className="text-left text-sm font-bold truncate cursor-pointer transition-colors"
              style={{ color: isDiscontinued ? textFaint : text }}
            >
              {product.brand} {product.model_name}
            </button>
            {recentlyUpdated && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border whitespace-nowrap" style={{ background: "#fef3c7", borderColor: "#fde68a", color: "#b45309" }}>
                <i className="ri-flashlight-line mr-0.5" /> Updated
              </span>
            )}
            {isDiscontinued && (
              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border whitespace-nowrap" style={{ background: "var(--color-surface-muted)", borderColor, color: textFaint }}>
                DISCONTINUED
              </span>
            )}
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full border ml-auto whitespace-nowrap"
              style={{ background: tierBg, borderColor: tierBorder, color: tierColor }}
            >
              {product.tier}
            </span>
          </div>

          {/* Meta row */}
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs" style={{ color: textMuted }}>{categoryLabel}</span>
            {product.voltage_v && (
              <span className="text-xs" style={{ color: textMuted }}>· {product.voltage_v}V</span>
            )}
            {product.price_aud && (
              <span className="text-xs font-semibold" style={{ color: "var(--color-success)" }}>~${product.price_aud} AUD</span>
            )}
            {keySpec && (
              <span className="text-xs font-semibold" style={{ color: accent }}>· {keySpec}</span>
            )}
            {product.panel_type && (
              <span className="text-xs" style={{ color: textMuted }}>· {product.panel_type}</span>
            )}
            <div className="ml-auto">
              <ProductHealthDot health={health} size={6} />
            </div>
          </div>

          {/* Capability badges */}
          {badges.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              {badges.slice(0, 4).map((b, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium"
                  style={{
                    borderColor: `${b.color}40`,
                    backgroundColor: `${b.color}12`,
                    color: b.color,
                  }}
                >
                  {b.detail ? `${b.label} ${b.detail}` : b.label}
                </span>
              ))}
              {badges.length > 4 && !showAllCaps && (
                <button
                  onClick={() => setShowAllCaps(true)}
                  className="text-[10px] cursor-pointer transition-colors"
                  style={{ color: textFaint }}
                >
                  +{badges.length - 4} more
                </button>
              )}
              {showAllCaps &&
                badges.slice(4).map((b, i) => (
                  <span
                    key={`more-${i}`}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[10px] font-medium"
                    style={{
                      borderColor: `${b.color}40`,
                      backgroundColor: `${b.color}12`,
                      color: b.color,
                    }}
                  >
                    {b.detail ? `${b.label} ${b.detail}` : b.label}
                  </span>
                ))}
            </div>
          )}
        </div>

        {/* Status + Actions */}
        <div className="flex flex-col items-end gap-2 flex-shrink-0">
          {/* Status dot */}
          <div className="flex items-center gap-1.5">
            <div
              className="w-2 h-2 rounded-full"
              style={{
                background: isPending ? "var(--color-warning)" : isDiscontinued ? "var(--color-ink-faint)" : "var(--color-success)",
              }}
            />
            <span className="text-[10px] font-medium" style={{ color: isPending ? "#f59e0b" : textFaint }}>
              {isPending ? "Pending" : isDiscontinued ? "Discontinued" : "Approved"}
            </span>
          </div>

          {/* Hover actions */}
          <div className="flex items-center gap-1">
            {isPending && (
              <button
                onClick={onApprove}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap border"
                style={{
                  background: "var(--color-success-10)",
                  borderColor: "var(--color-success-30)",
                  color: "var(--color-success)",
                }}
              >
                <i className="ri-check-line" /> Approve
              </button>
            )}
            <button
              onClick={onPreview}
              className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
              style={{ color: textFaint }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; (e.currentTarget as HTMLElement).style.background = `${accent}10`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              title="Quick preview"
            >
              <i className="ri-eye-line text-sm" />
            </button>
            <button
              onClick={onEdit}
              className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
              style={{ color: textFaint }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; (e.currentTarget as HTMLElement).style.background = `${accent}10`; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              title="Edit"
            >
              <i className="ri-edit-line text-sm" />
            </button>
            <button
              onClick={onDelete}
              className="w-7 h-7 flex items-center justify-center rounded-lg transition-all cursor-pointer"
              style={{ color: textFaint }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = "var(--color-danger)"; (e.currentTarget as HTMLElement).style.background = "var(--color-danger-10)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textFaint; (e.currentTarget as HTMLElement).style.background = "transparent"; }}
              title="Delete"
            >
              <i className="ri-delete-bin-line text-sm" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}