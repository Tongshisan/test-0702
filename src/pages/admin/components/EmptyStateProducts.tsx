interface EmptyStateProductsProps {
  hasProducts: boolean;
  hasFilters: boolean;
  onClearFilters: () => void;
  onAddProduct: () => void;
  onRunSeeder: () => void;
}

export default function EmptyStateProducts({
  hasProducts,
  hasFilters,
  onClearFilters,
  onAddProduct,
  onRunSeeder,
}: EmptyStateProductsProps) {
  const border = "var(--color-border)";
  const borderColor = border;
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";
  const accent = "#f97316";

  if (hasFilters) {
    return (
      <div className="rounded-2xl border border-dashed p-12 text-center" style={{ background: cardBg, borderColor }}>
        <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: sidebarBg }}>
          <i className="ri-search-line text-2xl" style={{ color: textFaint }} />
        </div>
        <p className="text-sm font-bold mb-1" style={{ color: text }}>
          No products match your filters
        </p>
        <p className="text-xs mb-5" style={{ color: textMuted }}>
          Try adjusting or clearing your filters
        </p>
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={onClearFilters}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer border whitespace-nowrap"
            style={{ background: sidebarBg, borderColor, color: textMuted }}
          >
            <i className="ri-close-line" /> Clear Filters
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-dashed p-12 text-center" style={{ background: cardBg, borderColor }}>
      <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: sidebarBg }}>
        <i className="ri-database-2-line text-2xl" style={{ color: textFaint }} />
      </div>
      <p className="text-sm font-bold mb-1" style={{ color: text }}>
        Your product catalog is empty
      </p>
      <p className="text-xs mb-5" style={{ color: textMuted }}>
        Add products or run the sprint seeder to get started
      </p>
      <div className="flex items-center justify-center gap-2 flex-wrap">
        <button
          onClick={onAddProduct}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition-all cursor-pointer whitespace-nowrap"
          style={{ background: accent }}
        >
          <i className="ri-add-line" /> Add Product
        </button>
        {hasProducts && (
          <button
            onClick={onRunSeeder}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer border whitespace-nowrap"
            style={{ background: sidebarBg, borderColor, color: textMuted }}
          >
            <i className="ri-rocket-line" /> Run Sprint Seeder
          </button>
        )}
      </div>
    </div>
  );
}