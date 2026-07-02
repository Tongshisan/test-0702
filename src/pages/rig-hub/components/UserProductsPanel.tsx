/**
 * UserProductsPanel — "Your Equipment" inventory for the rig
 *
 * Displays user's equipment from user_products table, filtered by
 * categories relevant to the current rig's voltage and type.
 */

import { useUserProducts } from "@/hooks/useUserProducts";
import type { OffGridSystem } from "@/lib/systemData";

const P = {
  bg: "var(--color-card)",
  surface: "var(--color-surface)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aLight: "rgba(180,83,9,0.10)",
  aText: "#92400e",
};

interface Props {
  system: OffGridSystem;
}

export default function UserProductsPanel({ system }: Props) {
  const { products, loading } = useUserProducts();

  // Filter to products matching this rig's context
  const rigProducts = products.filter((p) => {
    if (p.voltage_v && system.voltage && Math.abs(p.voltage_v - system.voltage) > 12) return false;
    const rigCategories = ["battery", "solar_panel", "inverter", "mppt", "dcdc_charger", "monitoring", "cable"];
    return rigCategories.some((c) => p.category?.toLowerCase().includes(c));
  });

  if (loading) {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center justify-center py-4">
          <i className="ri-loader-4-line animate-spin text-sm" style={{ color: P.inkFaint }} />
        </div>
      </div>
    );
  }

  if (rigProducts.length === 0) return null;

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
      <div className="p-4 border-b" style={{ borderColor: P.border }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: P.aLight }}>
            <i className="ri-archive-line text-lg" style={{ color: P.a }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: P.ink }}>Your Equipment</p>
            <p className="text-[10px]" style={{ color: P.inkFaint }}>{rigProducts.length} items for this rig</p>
          </div>
        </div>
      </div>

      <div className="divide-y" style={{ borderColor: P.border }}>
        {rigProducts.slice(0, 5).map((p) => (
          <div key={p.id} className="flex items-center gap-3 px-4 py-3">
            <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: P.aSoft }}>
              <i className="ri-box-3-line text-sm" style={{ color: P.aText }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold truncate" style={{ color: P.ink }}>{p.brand} {p.model}</p>
              <p className="text-[10px]" style={{ color: P.inkMuted }}>
                {p.category}{p.voltage_v ? ` · ${p.voltage_v}V` : ""}
              </p>
            </div>
          </div>
        ))}
      </div>

      {products.length > rigProducts.length && (
        <a
          href="/components"
          className="block w-full text-center py-2.5 text-[10px] font-bold cursor-pointer"
          style={{ color: P.aText }}
        >
          View all {products.length} items <i className="ri-arrow-right-line text-[9px]" />
        </a>
      )}
    </div>
  );
}