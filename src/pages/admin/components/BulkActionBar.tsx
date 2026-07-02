interface BulkActionBarProps {
  selectedCount: number;
  totalCount: number;
  onClear: () => void;
  onApprove: () => void;
  onDelete: () => void;
  onSetTier: (tier: string) => void;
  onSetStatus: (status: string) => void;
  onExport: () => void;
}

export default function BulkActionBar({
  selectedCount,
  totalCount,
  onClear,
  onApprove,
  onDelete,
  onSetTier,
  onSetStatus,
  onExport,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  const accent = "var(--color-warning)";
  const border = "var(--color-border)";
  const borderColor = border;
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  return (
    <div
      className="sticky bottom-4 z-40 rounded-xl border shadow-lg px-5 py-3 flex items-center gap-3 flex-wrap"
      style={{ background: cardBg, borderColor, boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}
    >
      <div className="flex items-center gap-2">
        <div className="w-5 h-5 flex items-center justify-center rounded" style={{ background: `${accent}15` }}>
          <i className="ri-check-line text-xs" style={{ color: accent }} />
        </div>
        <span className="text-sm font-bold" style={{ color: text }}>
          {selectedCount} selected
        </span>
        <span className="text-xs" style={{ color: textMuted }}>
          of {totalCount}
        </span>
      </div>

      <div className="w-px h-6" style={{ background: border }} />

      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={onApprove}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap"
          style={{ background: "var(--color-success-10)", borderColor: "var(--color-success-30)", color: "var(--color-success)" }}
        >
          <i className="ri-check-line" /> Approve
        </button>

        <div className="relative group">
          <button
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap"
            style={{ background: sidebarBg, borderColor, color: textMuted }}
          >
            <i className="ri-price-tag-3-line" /> Set Tier
            <i className="ri-arrow-down-s-line text-[10px]" />
          </button>
          <div className="absolute bottom-full left-0 mb-1 hidden group-hover:block rounded-lg border overflow-hidden shadow-lg" style={{ background: cardBg, borderColor }}>
            {["premium", "mid", "budget"].map((tier) => (
              <button
                key={tier}
                onClick={() => onSetTier(tier)}
                className="flex items-center gap-2 px-3 py-2 text-xs cursor-pointer w-full text-left transition-colors whitespace-nowrap"
                style={{ color: textMuted }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = sidebarBg; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = cardBg; }}
              >
                <div className="w-2 h-2 rounded-full" style={{
                  background: tier === "premium" ? "var(--color-warning)" : tier === "mid" ? "var(--color-success)" : "var(--color-info)",
                }} />
                {tier.charAt(0).toUpperCase() + tier.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="relative group">
          <button
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap"
            style={{ background: sidebarBg, borderColor, color: textMuted }}
          >
            <i className="ri-toggle-line" /> Set Status
            <i className="ri-arrow-down-s-line text-[10px]" />
          </button>
          <div className="absolute bottom-full left-0 mb-1 hidden group-hover:block rounded-lg border overflow-hidden shadow-lg" style={{ background: cardBg, borderColor }}>
            {["approved", "pending", "discontinued"].map((status) => (
              <button
                key={status}
                onClick={() => onSetStatus(status)}
                className="flex items-center gap-2 px-3 py-2 text-xs cursor-pointer w-full text-left transition-colors whitespace-nowrap"
                style={{ color: textMuted }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = sidebarBg; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = cardBg; }}
              >
                <div className="w-2 h-2 rounded-full" style={{
                  background: status === "approved" ? "var(--color-success)" : status === "pending" ? "var(--color-warning)" : "var(--color-ink-faint)",
                }} />
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={onExport}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap"
          style={{ background: sidebarBg, borderColor, color: textMuted }}
        >
          <i className="ri-download-line" /> Export
        </button>

        <button
          onClick={onDelete}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer border whitespace-nowrap"
          style={{ background: "var(--color-danger-10)", borderColor: "var(--color-danger-30)", color: "var(--color-danger)" }}
        >
          <i className="ri-delete-bin-line" /> Delete
        </button>
      </div>

      <button
        onClick={onClear}
        className="ml-auto flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs transition-all cursor-pointer"
        style={{ color: textMuted }}
        onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }}
        onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textMuted; }}
      >
        <i className="ri-close-line" /> Clear
      </button>
    </div>
  );
}