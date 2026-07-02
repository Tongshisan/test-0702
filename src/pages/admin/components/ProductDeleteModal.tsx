interface ProductDeleteModalProps {
  product: { brand: string; model_name: string } | null;
  onCancel: () => void;
  onConfirm: () => void;
  isDeleting: boolean;
}

export default function ProductDeleteModal({
  product,
  onCancel,
  onConfirm,
  isDeleting,
}: ProductDeleteModalProps) {
  if (!product) return null;

  const border = "var(--color-border)";
  const borderColor = border;
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
        onClick={onCancel}
      />
      <div className="relative rounded-2xl border p-6 w-full max-w-sm" style={{ background: cardBg, borderColor }}>
        <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-4" style={{ background: "#dc262610", border: "1px solid #dc262630" }}>
          <i className="ri-delete-bin-line text-xl" style={{ color: "var(--color-danger)" }} />
        </div>
        <h3 className="text-base font-bold text-center mb-2" style={{ color: text }}>
          Delete Product?
        </h3>
        <p className="text-sm text-center mb-6" style={{ color: textMuted }}>
          <span className="font-semibold" style={{ color: text }}>
            {product.brand} {product.model_name}
          </span>{" "}
          will be permanently removed. All capabilities, specs, and connections will also be deleted.
        </p>
        <div className="flex gap-3">
          <button
            onClick={onCancel}
            className="flex-1 py-2.5 rounded-xl border text-sm font-medium transition-all cursor-pointer whitespace-nowrap"
            style={{ borderColor, color: textMuted, background: sidebarBg }}
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={isDeleting}
            className="flex-1 py-2.5 rounded-xl border text-sm font-semibold transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 whitespace-nowrap"
            style={{ background: "#dc262610", borderColor: "#dc262630", color: "var(--color-danger)" }}
          >
            {isDeleting ? (
              <div className="w-3.5 h-3.5 border rounded-full animate-spin" style={{ borderColor: "#dc262630", borderTopColor: "var(--color-danger)" }} />
            ) : (
              <i className="ri-delete-bin-line" />
            )}
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}