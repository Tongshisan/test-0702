export interface ProductHealthData {
  hasSpecs: boolean;
  hasCapabilities: boolean;
  hasImage: boolean;
  hasPricing: boolean;
}

export function getProductHealth(
  product: Record<string, unknown>
): ProductHealthData {
  const specs = (product.specs as Array<unknown> | null) ?? [];
  const hasSpecs =
    specs.length > 0 ||
    product.voltage_v != null ||
    product.capacity_ah != null ||
    product.continuous_watts != null ||
    product.watt_peak_wp != null ||
    product.max_charge_current_a != null ||
    product.output_current_a != null ||
    product.panel_type != null ||
    product.chemistry != null ||
    product.efficiency_percent != null;
  const capabilities = (product.capabilities as Array<unknown> | null) ?? [];
  const hasCapabilities = capabilities.length > 0;
  const hasImage = !!product.image_url;
  const hasPricing =
    product.price_aud != null && Number(product.price_aud) > 0;
  return { hasSpecs, hasCapabilities, hasImage, hasPricing };
}

export function getHealthScore(health: ProductHealthData): number {
  return [health.hasSpecs, health.hasCapabilities, health.hasImage, health.hasPricing].filter(Boolean).length;
}

export function isRecentlyUpdated(updatedAt?: string | null): boolean {
  if (!updatedAt) return false;
  const hours = (Date.now() - new Date(updatedAt).getTime()) / (1000 * 60 * 60);
  return hours <= 24;
}

interface ProductHealthDotProps {
  health: ProductHealthData;
  size?: number;
  showScore?: boolean;
}

export default function ProductHealthDot({ health, size = 6, showScore = false }: ProductHealthDotProps) {
  const items = [
    { key: "specs", label: "Specs", ok: health.hasSpecs },
    { key: "caps", label: "Capabilities", ok: health.hasCapabilities },
    { key: "image", label: "Image", ok: health.hasImage },
    { key: "price", label: "Pricing", ok: health.hasPricing },
  ];
  const score = getHealthScore(health);
  const missing = items.filter((i) => !i.ok).map((i) => i.label);
  const titleText = `Health ${score}/4${missing.length > 0 ? ` — missing: ${missing.join(", ")}` : ""}`;

  return (
    <div className="flex items-center gap-1" title={titleText}>
      {items.map((item) => (
        <div
          key={item.key}
          className="rounded-full"
          style={{ width: size, height: size, background: item.ok ? "var(--color-success)" : "var(--color-border)" }}
        />
      ))}
      {showScore && (
        <span className="text-[10px] font-medium ml-0.5" style={{ color: score === 4 ? "var(--color-success)" : score >= 2 ? "var(--color-warning)" : "var(--color-ink-faint)" }}>
          {score}/4
        </span>
      )}
    </div>
  );
}