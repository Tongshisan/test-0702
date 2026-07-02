import { useEffect, useRef } from "react";
import { getProductHealth, getHealthScore } from "./ProductHealthDot";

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
  specs?: Array<{ spec_key: string; spec_value: string | number | null; spec_text: string | null; unit: string | null }>;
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

interface ProductPreviewDrawerProps {
  product: Product | null;
  onClose: () => void;
  onEdit: () => void;
  onApprove: () => void;
  onDelete: () => void;
  categoryLabel: string;
  categoryIcon: string;
}

export default function ProductPreviewDrawer({
  product,
  onClose,
  onEdit,
  onApprove,
  onDelete,
  categoryLabel,
  categoryIcon,
}: ProductPreviewDrawerProps) {
  const drawerRef = useRef<HTMLDivElement>(null);
  const accent = "var(--color-warning)";
  const border = "var(--color-border)";
  const borderColor = border;
  const text = "var(--color-ink)";
  const textMuted = "var(--color-ink-muted)";
  const textFaint = "var(--color-ink-faint)";
  const cardBg = "var(--color-card)";
  const sidebarBg = "var(--color-surface-muted)";

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (product) window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [product, onClose]);

  if (!product) return null;

  const isPending = product.status === "pending";
  const isDiscontinued = product.discontinued;

  const statusColor = isPending ? "var(--color-warning)" : isDiscontinued ? "var(--color-ink-faint)" : "var(--color-success)";
  const statusLabel = isPending ? "Pending Review" : isDiscontinued ? "Discontinued" : "Approved";

  const tierColor = product.tier === "premium" ? "var(--color-warning)" : product.tier === "mid" ? "var(--color-success)" : "var(--color-info)";

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-AU", {
      day: "numeric",
      month: "long",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });

  const specRows = [
    { key: "voltage_v", label: "Voltage", unit: "V" },
    { key: "capacity_ah", label: "Capacity", unit: "Ah" },
    { key: "continuous_watts", label: "Continuous", unit: "W" },
    { key: "watt_peak_wp", label: "Watt Peak", unit: "Wp" },
    { key: "max_charge_current_a", label: "Max Charge", unit: "A" },
    { key: "output_current_a", label: "Output Current", unit: "A" },
    { key: "efficiency_percent", label: "Efficiency", unit: "%" },
    { key: "warranty_years", label: "Warranty", unit: "yr" },
  ];

  // Quick fix hints
  const health = getProductHealth(product as unknown as Record<string, unknown>);
  const healthScore = getHealthScore(health);
  const quickFixes: { label: string; hint: string; icon: string; color: string; action: string }[] = [];
  if (!health.hasImage) {
    quickFixes.push({
      label: "No image",
      hint: "Upload a product photo for the picker and wizard",
      icon: "ri-camera-line",
      color: "var(--color-danger)",
      action: "Edit",
    });
  }
  if (!health.hasPricing) {
    quickFixes.push({
      label: "No pricing",
      hint: "Add an approximate AUD price",
      icon: "ri-price-tag-3-line",
      color: "#f59e0b",
      action: "Edit",
    });
  }
  if (!health.hasCapabilities) {
    const suggestedCaps = product.category === "mppt_charger" || product.category === "solar_panel"
      ? "MPPT"
      : product.category === "battery"
      ? "BMS"
      : product.category === "inverter"
      ? "Bluetooth"
      : "Bluetooth";
    quickFixes.push({
      label: "No capabilities",
      hint: `Add capabilities like ${suggestedCaps} to improve discoverability`,
      icon: "ri-toggle-line",
      color: "#f59e0b",
      action: "Edit",
    });
  }
  if (!health.hasSpecs) {
    const suggestedSpec = product.category === "battery"
      ? "capacity and voltage"
      : product.category === "inverter"
      ? "continuous watts and voltage"
      : product.category === "solar_panel"
      ? "watt peak and VOC"
      : "key specs";
    quickFixes.push({
      label: "No specs",
      hint: `Add ${suggestedSpec} so the calculator can use this product`,
      icon: "ri-list-settings-line",
      color: "#f59e0b",
      action: "Edit",
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Drawer */}
      <div
        ref={drawerRef}
        className="relative w-full max-w-[600px] h-full overflow-y-auto shadow-2xl"
        style={{ background: cardBg, borderLeft: `1px solid ${border}` }}
      >
        {/* Header image */}
        <div className="h-48 flex items-center justify-center relative" style={{ background: sidebarBg }}>
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={`${product.brand} ${product.model_name}`}
              className="h-40 w-auto object-contain"
            />
          ) : (
            <div className="flex flex-col items-center gap-2">
              <i className={`${categoryIcon} text-5xl`} style={{ color: textFaint }} />
              <span className="text-sm" style={{ color: textFaint }}>{categoryLabel}</span>
            </div>
          )}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-lg transition-all cursor-pointer"
            style={{ background: cardBg, border: `1px solid ${border}`, color: textMuted }}
            onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = text; }}
            onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textMuted; }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Title + badges */}
          <div className="space-y-3">
            <h2 className="text-xl font-extrabold" style={{ color: text }}>
              {product.brand} {product.model_name}
            </h2>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className="text-[10px] font-bold px-2 py-1 rounded-full border"
                style={{ background: `${statusColor}12`, borderColor: `${statusColor}30`, color: statusColor }}
              >
                {statusLabel}
              </span>
              <span
                className="text-[10px] font-bold px-2 py-1 rounded-full border"
                style={{ background: `${tierColor}12`, borderColor: `${tierColor}30`, color: tierColor }}
              >
                {product.tier}
              </span>
              <span className="text-xs" style={{ color: textMuted }}>{categoryLabel}</span>
              {product.price_aud && (
                <span className="text-sm font-bold" style={{ color: "var(--color-success)" }}>
                  ~${product.price_aud} AUD
                </span>
              )}
            </div>
          </div>

          {/* Quick Fixes */}
          {quickFixes.length > 0 && (
            <div className="rounded-xl border p-4 space-y-3" style={{ borderColor: "#f59e0b30", background: "#fef3c708" }}>
              <div className="flex items-center gap-2">
                <i className="ri-lightbulb-flash-line text-sm" style={{ color: "#f59e0b" }} />
                <p className="text-[10px] font-bold uppercase tracking-widest" style={{ color: "#b45309" }}>
                  Quick Fixes — Health {healthScore}/4
                </p>
              </div>
              <div className="space-y-2">
                {quickFixes.map((fix, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <div className="w-6 h-6 flex items-center justify-center rounded-md flex-shrink-0 mt-0.5" style={{ background: `${fix.color}12` }}>
                      <i className={`${fix.icon} text-[10px]`} style={{ color: fix.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold" style={{ color: text }}>{fix.label}</span>
                        <button
                          onClick={onEdit}
                          className="text-[10px] font-bold px-1.5 py-0.5 rounded border cursor-pointer transition-all whitespace-nowrap"
                          style={{ borderColor: `${accent}30`, color: accent, background: `${accent}08` }}
                        >
                          {fix.action}
                        </button>
                      </div>
                      <p className="text-[11px] leading-relaxed" style={{ color: textMuted }}>{fix.hint}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Spec grid */}
          <div className="rounded-xl border p-4" style={{ borderColor, background: sidebarBg }}>
            <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>
              Key Specs
            </p>
            <div className="grid grid-cols-2 gap-3">
              {specRows.map((row) => {
                const val = (product as Record<string, unknown>)[row.key];
                if (val === null || val === undefined || val === "") return null;
                return (
                  <div key={row.key} className="flex items-center justify-between">
                    <span className="text-xs" style={{ color: textMuted }}>{row.label}</span>
                    <span className="text-xs font-bold" style={{ color: text }}>
                      {val} {row.unit}
                    </span>
                  </div>
                );
              })}
              {product.panel_type && (
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: textMuted }}>Panel Type</span>
                  <span className="text-xs font-bold" style={{ color: text }}>{product.panel_type}</span>
                </div>
              )}
              {product.chemistry && (
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: textMuted }}>Chemistry</span>
                  <span className="text-xs font-bold" style={{ color: text }}>{product.chemistry}</span>
                </div>
              )}
              {product.voltage_v && (
                <div className="flex items-center justify-between">
                  <span className="text-xs" style={{ color: textMuted }}>Voltage</span>
                  <span className="text-xs font-bold" style={{ color: text }}>{product.voltage_v}V</span>
                </div>
              )}
              {healthScore < 4 && (
                <div className="col-span-2 flex items-center gap-1.5 pt-1">
                  <div className="flex items-center gap-1">
                    {[0,1,2,3].map((i) => (
                      <div
                        key={i}
                        className="w-1.5 h-1.5 rounded-full"
                        style={{
                          background: i < healthScore ? "var(--color-success)" : "var(--color-border)",
                        }}
                      />
                    ))}
                  </div>
                  <span className="text-[10px]" style={{ color: textFaint }}>
                    Health {healthScore}/4
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Capabilities */}
          {product.capabilities && product.capabilities.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: textFaint }}>
                Capabilities
              </p>
              <div className="flex flex-wrap gap-1.5">
                {product.capabilities.map((cap, i) => (
                  <span
                    key={i}
                    className="text-[10px] font-medium px-2 py-1 rounded border"
                    style={{ background: sidebarBg, borderColor, color: textMuted }}
                  >
                    {cap}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Notes */}
          {product.notes && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest mb-2" style={{ color: textFaint }}>
                Notes
              </p>
              <p className="text-xs leading-relaxed" style={{ color: textMuted }}>
                {product.notes}
              </p>
            </div>
          )}

          {/* Links */}
          <div className="space-y-2">
            {product.affiliate_url && (
              <a
                href={product.affiliate_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs transition-colors"
                style={{ color: accent }}
              >
                <i className="ri-external-link-line" />
                Affiliate / Buy Link
              </a>
            )}
            {product.manual_url && (
              <a
                href={product.manual_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 text-xs transition-colors"
                style={{ color: accent }}
              >
                <i className="ri-file-pdf-line" />
                Product Manual
              </a>
            )}
          </div>

          {/* Meta */}
          <div className="text-[10px] space-y-1" style={{ color: textFaint }}>
            <p>Created: {formatDate(product.created_at)}</p>
            {product.updated_at && <p>Updated: {formatDate(product.updated_at)}</p>}
            <p>ID: {product.id}</p>
          </div>

          {/* Actions bar */}
          <div className="flex items-center gap-3 pt-4" style={{ borderTop: `1px solid ${border}` }}>
            {isPending && (
              <button
                onClick={onApprove}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer border"
                style={{ background: "var(--color-success-10)", borderColor: "var(--color-success-30)", color: "var(--color-success)" }}
              >
                <i className="ri-check-line" /> Approve
              </button>
            )}
            <button
              onClick={onEdit}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer border"
              style={{ background: sidebarBg, borderColor, color: textMuted }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.color = accent; (e.currentTarget as HTMLElement).style.borderColor = accent; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.color = textMuted; (e.currentTarget as HTMLElement).style.borderColor = border; }}
            >
              <i className="ri-edit-line" /> Edit
            </button>
            <button
              onClick={onDelete}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer border ml-auto"
              style={{ background: "var(--color-danger-10)", borderColor: "var(--color-danger-30)", color: "var(--color-danger)" }}
            >
              <i className="ri-delete-bin-line" /> Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}