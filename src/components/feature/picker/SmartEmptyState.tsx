import { useMemo } from "react";
import { type ComponentResult } from "@/hooks/useComponentSearch";
import { type ProductCapability, CAPABILITY_LABELS } from "@/lib/productCapabilities";
import SolarQuickAddPanel from "./SolarQuickAddPanel";
import ProductRequestInline from "../ProductRequestInline";

const RELATED_CAP_SUGGESTIONS: Partial<Record<ProductCapability | "all", ProductCapability[]>> = {
  mppt_charging:        ["battery_storage", "solar_generation"],
  solar_generation:     ["mppt_charging"],
  battery_storage:      ["mppt_charging", "ac_inversion"],
  ac_inversion:         ["battery_storage"],
  dc_dc_charging:       ["mppt_charging"],
};

const FUNCTIONAL_CHIP_LABELS: Partial<Record<ProductCapability, string>> = {
  ac_inversion: "Inverting",
  battery_storage: "Battery",
  solar_generation: "Solar",
  mppt_charging: "Charging",
  portable_power_station: "All-in-one",
  monitoring: "Monitoring",
};

interface SmartEmptyStateProps {
  activeBrands: string[];
  activeCap: ProductCapability | "all";
  activeSize: number | "all";
  dbProducts: ComponentResult[];
  preferredBrands: string[];
  mode: "shop" | "existing";
  showSolarQuickAdd: boolean;
  onClearBrands: () => void;
  onClearSize: () => void;
  onClearAll: () => void;
  onSwitchCap: (cap: ProductCapability | "all") => void;
  onShowSolarQuickAdd: () => void;
  onSolarCreate: (item: ComponentResult) => void;
  onSolarCancel: () => void;
}

export default function SmartEmptyState({
  activeBrands,
  activeCap,
  dbProducts,
  mode,
  showSolarQuickAdd,
  onClearBrands,
  onClearAll,
  onSwitchCap,
  onShowSolarQuickAdd,
  onSolarCreate,
  onSolarCancel,
}: SmartEmptyStateProps) {
  // Compute related category suggestions
  const relatedSuggestions = useMemo(() => {
    if (activeBrands.length === 0 || dbProducts.length === 0) return [];
    const relatedCaps = RELATED_CAP_SUGGESTIONS[activeCap] ?? [];
    return relatedCaps.flatMap((cap) => {
      const matchingItems = dbProducts.filter(
        (p) => activeBrands.some((b) => p.brand === b) && p.capabilities?.includes(cap)
      );
      if (matchingItems.length === 0) return [];
      const otherBrandItems = dbProducts.filter(
        (p) => !activeBrands.includes(p.brand) && p.capabilities?.includes(cap)
      );
      return [{ cap, matchCount: matchingItems.length, altBrandCount: otherBrandItems.length }];
    });
  }, [activeBrands, activeCap, dbProducts]);

  // For no-brand-match: show how many OTHER brands have results for this category
  const alternativeBrandCount = useMemo(() => {
    if (activeBrands.length === 0 || activeCap === "all") return 0;
    return new Set(
      dbProducts
        .filter((p) => !activeBrands.includes(p.brand) && p.capabilities?.includes(activeCap as ProductCapability))
        .map((p) => p.brand)
    ).size;
  }, [activeBrands, activeCap, dbProducts]);

  const capLabel = activeCap !== "all"
    ? (FUNCTIONAL_CHIP_LABELS[activeCap as ProductCapability] ?? activeCap).toLowerCase()
    : "products";

  return (
    <div className="flex flex-col items-center justify-center py-10 text-center space-y-4">
      <div className="w-14 h-14 flex items-center justify-center rounded-2xl" style={{ background: "var(--color-surface-muted)" }}>
        <i className="ri-filter-off-line text-xl" style={{ color: "var(--color-ink-faint)" }} />
      </div>

      {activeBrands.length > 0 ? (
        <>
          <div className="space-y-1">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>
              No {activeBrands.join(" + ")} {capLabel} in our database
            </p>
            {alternativeBrandCount > 0 && activeCap !== "all" && (
              <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
                But we have {capLabel} from {alternativeBrandCount} other brand{alternativeBrandCount > 1 ? "s" : ""}
              </p>
            )}
          </div>

          <div className="w-full max-w-sm space-y-2">
            {relatedSuggestions.map((sug) => (
              <button
                key={sug.cap}
                onClick={() => onSwitchCap(sug.cap)}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left cursor-pointer transition-all hover:opacity-80"
                style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-border)" }}
              >
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${CAPABILITY_LABELS[sug.cap]?.color ?? "#64748b"}12` }}>
                  <i className={`${CAPABILITY_LABELS[sug.cap]?.icon ?? "ri-box-3-line"} text-sm`} style={{ color: CAPABILITY_LABELS[sug.cap]?.color ?? "#64748b" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold" style={{ color: "var(--color-ink)" }}>
                    {activeBrands.join(" + ")} {(FUNCTIONAL_CHIP_LABELS[sug.cap] ?? sug.cap).toLowerCase()}s available
                  </p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    {sug.matchCount} item{sug.matchCount > 1 ? "s" : ""} found — tap to view
                  </p>
                </div>
                <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              </button>
            ))}

            {alternativeBrandCount > 0 && activeCap !== "all" && (
              <button
                onClick={onClearBrands}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left cursor-pointer transition-all hover:opacity-80"
                style={{ background: "#2d6a4f06", borderColor: "#2d6a4f25" }}
              >
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "#2d6a4f12" }}>
                  <i className="ri-group-line text-sm" style={{ color: "#2d6a4f" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-bold" style={{ color: "#2d6a4f" }}>
                    Show all {capLabel}s — {alternativeBrandCount} other brand{alternativeBrandCount > 1 ? "s" : ""}
                  </p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Remove brand filter to see everything</p>
                </div>
                <i className="ri-arrow-right-s-line text-sm flex-shrink-0" style={{ color: "var(--color-ink-faint)" }} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-center">
            <button onClick={onClearAll} className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer" style={{ color: "var(--color-ink-muted)", background: "var(--color-surface-alt)" }}>
              Clear all filters
            </button>
          </div>

          {activeCap === "solar_generation" && mode === "existing" && (
            <div className="mt-2 w-full max-w-md">
              <SolarQuickAddPanel onCreate={onSolarCreate} onCancel={onSolarCancel} />
            </div>
          )}
        </>
      ) : (
        <>
          <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>
            {activeCap === "solar_generation" && mode === "existing"
              ? "No solar panels in our database yet — most are unbranded"
              : "No matches with these filters"}
          </p>
          <div className="flex items-center gap-2 flex-wrap justify-center">
            {activeCap === "solar_generation" && mode === "existing" && (
              <button onClick={onShowSolarQuickAdd} className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer" style={{ color: "var(--color-build)", background: "color-mix(in srgb, var(--color-build) 8%, var(--color-surface))" }}>
                <i className="ri-sun-line mr-1" /> I don&apos;t know my brand
              </button>
            )}
            <button onClick={onClearAll} className="px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer" style={{ color: "#2d6a4f", background: "#2d6a4f10" }}>
              Clear all filters
            </button>
          </div>
          {activeCap === "solar_generation" && mode === "existing" && showSolarQuickAdd && (
            <div className="mt-2 w-full max-w-md">
              <SolarQuickAddPanel onCreate={onSolarCreate} onCancel={onSolarCancel} />
            </div>
          )}
        </>
      )}
    </div>
  );
}