/**
 * RelatedProductsSuggestion — Inline panel that appears after the user
 * adds a real product, showing related items they might also need.
 *
 * Fades in smoothly, can be dismissed, and each suggestion has an
 * "Add to rig" button that goes through the same UnifiedPickerModal flow.
 */

import { useEffect, useState } from "react";
import { useRelatedProducts, type RelatedProduct } from "@/hooks/useRelatedProducts";
import { type ProductCapability } from "@/lib/productCapabilities";
import { type ComponentResult } from "@/hooks/useComponentSearch";

interface RelatedProductsSuggestionProps {
  productId: string | null;
  productCategory?: string;
  productCapabilities?: ProductCapability[];
  systemVoltage?: number;
  onAddRelated: (item: ComponentResult) => void;
  onDismiss: () => void;
}

export default function RelatedProductsSuggestion({
  productId,
  productCategory,
  productCapabilities,
  systemVoltage,
  onAddRelated,
  onDismiss,
}: RelatedProductsSuggestionProps) {
  const { related, loading, fetchRelated, clear } = useRelatedProducts();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!productId) {
      setVisible(false);
      clear();
      return;
    }
    setVisible(true);
    fetchRelated(productId, productCategory, productCapabilities);
  }, [productId, productCategory, productCapabilities, fetchRelated, clear]);

  const handleAdd = (item: RelatedProduct) => {
    // Build a minimal ComponentResult stub so the parent can open the picker
    const stub: ComponentResult = {
      id: item.id,
      brand: item.brand,
      model_name: item.model_name,
      category: item.category,
      tier: "verified",
      price_aud: null,
      voltage_v: null,
      capacity_ah: null,
      continuous_watts: null,
      peak_watts: null,
      max_pv_input_watts: null,
      mppt_charge_current_a: null,
      output_current_a: null,
      chemistry: null,
      warranty_years: null,
      image_url: null,
      notes: item.reason,
      max_discharge_current_a: null,
      max_charge_current_a: null,
      voc_v: null,
      isc_a: null,
      vmp_v: null,
      imp_a: null,
      watt_peak_wp: null,
      input_voltage_v: null,
      output_voltage_v: null,
      inverter_type: null,
      max_pv_voltage_v: null,
      battery_voltage_range: null,
      input_voltage_range_v: null,
      dual_battery_support: null,
      smart_alternator_compatible: null,
      series_allowed: null,
      max_parallel_strings: null,
      capabilities: item.capabilities,
      specs: [],
    };
    onAddRelated(stub);
  };

  if (!visible || !productId) return null;

  return (
    <div
      className="rounded-2xl border overflow-hidden animate-fade-up mt-4"
      style={{
        background: "var(--color-card)",
        borderColor: "var(--color-border)",
      }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-3 px-4 py-3"
        style={{
          background: "color-mix(in srgb, var(--color-learn) 4%, var(--color-surface))",
          borderBottom: "1px solid var(--color-border)",
        }}
      >
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{
            background: "color-mix(in srgb, var(--color-learn) 12%, var(--color-surface))",
          }}
        >
          <i className="ri-lightbulb-flash-line text-sm" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
            You might also need…
          </p>
          <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
            Based on what you just added
          </p>
        </div>
        <button
          onClick={onDismiss}
          className="w-7 h-7 flex items-center justify-center rounded-md cursor-pointer transition-all hover:opacity-70 flex-shrink-0"
          style={{ color: "var(--color-ink-faint)", background: "var(--color-surface)" }}
        >
          <i className="ri-close-line text-xs" />
        </button>
      </div>

      {/* Body */}
      <div className="p-3 space-y-2">
        {loading && (
          <div className="flex items-center gap-2 py-2">
            <i className="ri-loader-4-line animate-spin text-sm" style={{ color: "var(--color-ink-faint)" }} />
            <span className="text-xs" style={{ color: "var(--color-ink-muted)" }}>Finding related items…</span>
          </div>
        )}

        {!loading && related.length === 0 && (
          <div className="py-2 text-center">
            <p className="text-[11px]" style={{ color: "var(--color-ink-muted)" }}>
              No specific related items in our database yet.
            </p>
          </div>
        )}

        {related.map((item) => (
          <RelatedItemRow
            key={item.id}
            item={item}
            onAdd={() => handleAdd(item)}
          />
        ))}
      </div>
    </div>
  );
}

function RelatedItemRow({
  item,
  onAdd,
}: {
  item: RelatedProduct;
  onAdd: () => void;
}) {
  const isRequired = item.connectionType === "requires" || item.connectionType === "requires_dongle_for";
  const isSmart = item.connectionType === "smart_suggestion";

  return (
    <div
      className="flex items-start gap-3 px-3 py-2.5 rounded-xl border"
      style={{
        background: isRequired
          ? "color-mix(in srgb, var(--color-warning) 4%, var(--color-surface))"
          : isSmart
          ? "color-mix(in srgb, var(--color-learn) 4%, var(--color-surface))"
          : "var(--color-surface-alt)",
        borderColor: isRequired
          ? "color-mix(in srgb, var(--color-warning) 20%, var(--color-border))"
          : isSmart
          ? "color-mix(in srgb, var(--color-learn) 20%, var(--color-border))"
          : "var(--color-border)",
      }}
    >
      <div
        className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
        style={{
          background: isRequired
            ? "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))"
            : isSmart
            ? "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))"
            : "color-mix(in srgb, var(--color-success) 10%, var(--color-surface))",
        }}
      >
        <i
          className={`${
            isRequired ? "ri-link" : isSmart ? "ri-lightbulb-line" : "ri-check-double-line"
          } text-[11px]`}
          style={{
            color: isRequired
              ? "var(--color-warning)"
              : isSmart
              ? "var(--color-learn)"
              : "var(--color-success)",
          }}
        />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <p className="text-[11px] font-semibold" style={{ color: "var(--color-ink)" }}>
            {item.brand} {item.model_name}
          </p>
          {isRequired && (
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: "color-mix(in srgb, var(--color-warning) 8%, var(--color-surface))",
                color: "var(--color-warning)",
              }}
            >
              Required
            </span>
          )}
          {isSmart && (
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: "color-mix(in srgb, var(--color-learn) 8%, var(--color-surface))",
                color: "var(--color-learn)",
              }}
            >
              Recommended
            </span>
          )}
        </div>
        <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
          {item.reason}
        </p>
      </div>
      <button
        onClick={onAdd}
        className="flex-shrink-0 flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
        style={{
          background: isRequired
            ? "color-mix(in srgb, var(--color-warning) 10%, var(--color-surface))"
            : "color-mix(in srgb, var(--color-learn) 10%, var(--color-surface))",
          color: isRequired ? "var(--color-warning)" : "var(--color-learn)",
        }}
      >
        <i className="ri-add-line text-[9px]" />
        Add
      </button>
    </div>
  );
}