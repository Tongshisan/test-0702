import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import PageShell from "@/components/feature/PageShell";
import PageSEO from "@/components/base/PageSEO";
import { useRegion } from "@/hooks/useRegion";
import type { PageHelpContent } from "@/components/feature/PageHelpDrawer";
import { usePageHelp } from "@/contexts/PageHelpContext";
import ProductRequestInline from "@/components/feature/ProductRequestInline";
import ProductRelationshipGraph from "@/components/feature/ProductRelationshipGraph";
import { useExperienceStats } from "@/hooks/useExperienceStats";
import type { BrandExperienceStat, ProductExperienceStat } from "@/hooks/useExperienceStats";

const COMPARE_HELP: import("@/components/feature/PageHelpDrawer").PageHelpContent = {
  title: "Product Comparison Tool",
  subtitle: "Side-by-side spec comparison with best-value highlighting",
  icon: "ri-scales-3-line",
  color: "#f97316",
  overview: "Compare up to 3 products side by side from our live database. Pick a category, add products to slots, and see a full spec table with the best value highlighted.",
  steps: [
    { num: "01", icon: "ri-grid-line", title: "Choose a category", desc: "Select Batteries, Inverters, Solar Panels, MPPT Controllers, or DC-DC Chargers. Each category has its own spec table." },
    { num: "02", icon: "ri-add-circle-line", title: "Add products to slots", desc: "Use the 'Add product' button in each empty slot, or use the Quick Add grid at the bottom to click any product card." },
    { num: "03", icon: "ri-table-line", title: "Read the spec table", desc: "Green cells highlight the best value in each row. The trophy row at the bottom shows the overall winner across all scored specs." },
    { num: "04", icon: "ri-refresh-line", title: "Swap or remove products", desc: "Use the 'Swap product' button in any filled slot to replace it, or click the X to remove it." },
    { num: "05", icon: "ri-map-pin-line", title: "Check regional pricing", desc: "Pricing and availability are shown per your detected region. Click 'View / Buy' to see current prices from the retailer." },
  ],
  tips: [
    { icon: "ri-information-line", type: "info", text: "The 'Best Value' trophy is based on winning the most spec categories — not just price." },
    { icon: "ri-check-line", type: "success", text: "Use the Component Wizard for personalised recommendations sized to your actual setup." },
    { icon: "ri-search-line", type: "info", text: "You can search by brand or model name in the Quick Add section at the bottom." },
  ],
  relatedLinks: [
    { label: "My Rigs", to: "/rigs", icon: "ri-tools-line" },
    { label: "Buyer's Guide", to: "/buyers-guide", icon: "ri-book-open-line" },
    { label: "Site Guide", to: "/site-guide", icon: "ri-map-2-line" },
  ],
};

// ── Types ─────────────────────────────────────────────────────────────────────
interface DBProduct {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  tier: "premium" | "mid" | "budget";
  price_aud: number | null;
  affiliate_url: string | null;
  notes: string | null;
  pros: string[];
  status: string;
  capacity_ah: number | null;
  voltage_v: number | null;
  chemistry: string | null;
  dod_percent: number | null;
  max_charge_current_a: number | null;
  max_discharge_current_a: number | null;
  max_continuous_discharge_a: number | null;
  max_parallel_strings: number | null;
  bms_included: boolean | null;
  cycle_life: string | null;
  weight_kg: number | null;
  bluetooth_monitoring: boolean | null;
  continuous_watts: number | null;
  peak_watts: number | null;
  input_voltage_v: number | null;
  output_voltage_v: number | null;
  inverter_type: string | null;
  efficiency_percent: number | null;
  shore_power_input: boolean | null;
  power_assist: boolean | null;
  watt_peak_wp: number | null;
  voc_v: number | null;
  vmp_v: number | null;
  isc_a: number | null;
  imp_a: number | null;
  panel_type: string | null;
  panel_efficiency_percent: number | null;
  dimensions_mm: string | null;
  max_pv_input_watts: number | null;
  max_pv_voltage_v: number | null;
  mppt_charge_current_a: number | null;
  battery_voltage_range: string | null;
  input_voltage_range_v: string | null;
  output_current_a: number | null;
  dual_battery_support: boolean | null;
  smart_alternator_compatible: boolean | null;
  connectivity: string[] | null;
  warranty_years: number | null;
  cycle_life_min: number | null;
}

// ── Category config ───────────────────────────────────────────────────────────
interface CategoryConfig {
  id: string;
  label: string;
  icon: string;
  dbCategory: string;
  description: string;
  color: string;
}

const CATEGORIES: CategoryConfig[] = [
  { id: "battery", label: "Batteries", icon: "ri-battery-2-charge-line", dbCategory: "battery", description: "LiFePO4, AGM, Gel — capacity, DoD, cycle life & BMS", color: "#10b981" },
  { id: "inverter", label: "Inverters", icon: "ri-plug-2-line", dbCategory: "inverter", description: "Pure sine, inverter-chargers — wattage, surge & efficiency", color: "#f97316" },
  { id: "solar_panel", label: "Solar Panels", icon: "ri-sun-line", dbCategory: "solar_panel", description: "Mono, poly, flexible — Wp, Voc, efficiency & dimensions", color: "#eab308" },
  { id: "mppt_charger", label: "MPPT Controllers", icon: "ri-cpu-line", dbCategory: "mppt_charger", description: "Solar charge controllers — charge current & PV input", color: "#06b6d4" },
  { id: "dc_dc_charger", label: "DC-DC Chargers", icon: "ri-car-line", dbCategory: "dc_dc_charger", description: "Alternator-to-battery — output current & smart alt support", color: "#a855f7" },
];

// ── Live community rating helpers ─────────────────────────────────────────────
// These are used by sub-components that don't have direct hook access.
// The main page passes a resolver function down via context or prop drilling.
// For components that need it inline, we keep a module-level ref updated by the page.
let _liveByBrand: BrandExperienceStat[] = [];
let _liveByProduct: Record<string, ProductExperienceStat> = {};

function getLiveRating(product: DBProduct): { rating: number; reviews: number } {
  // 1. Try product-level stat first
  const prodStat = _liveByProduct[product.id];
  if (prodStat && prodStat.count >= 1) {
    return { rating: Math.round(prodStat.avgRating * 10) / 10, reviews: prodStat.count };
  }
  // 2. Fall back to brand-level stat
  const brandStat = _liveByBrand.find(
    (b) => b.brand.toLowerCase() === product.brand.toLowerCase()
  );
  if (brandStat && brandStat.count >= 2) {
    return { rating: Math.round(brandStat.avgRating * 10) / 10, reviews: brandStat.count };
  }
  // 3. No live data — return null signal
  return { rating: 0, reviews: 0 };
}

function getRating(product: DBProduct): { rating: number; reviews: number; warranty: string } {
  const live = getLiveRating(product);
  const warranty = product.warranty_years
    ? `${product.warranty_years} yr${product.warranty_years !== 1 ? "s" : ""}`
    : "—";
  if (live.rating > 0) {
    return { rating: live.rating, reviews: live.reviews, warranty };
  }
  // Fallback: no community data yet
  return { rating: 0, reviews: 0, warranty };
}

// ── Regional enrichment hook ──────────────────────────────────────────────────
interface SlotEnrichment {
  pricing: { price_min: number | null; price_max: number | null; currency_code: string | null } | null;
  availableInRegion: boolean;
}

function useSlotEnrichment(
  productIds: string[],
  regionCode: string,
): Record<string, SlotEnrichment> {
  const [data, setData] = useState<Record<string, SlotEnrichment>>({});

  useEffect(() => {
    if (productIds.length === 0 || !regionCode || regionCode === "GLOBAL") {
      setData({});
      return;
    }
    const controller = new AbortController();
    const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
    const supabaseKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;
    const headers = { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` };
    const ids = productIds.map((id) => `"${id}"`).join(",");

    Promise.all([
      fetch(
        `${supabaseUrl}/rest/v1/product_pricing?product_id=in.(${ids})&region_code=eq.${regionCode}&select=product_id,price_min,price_max,currency_code`,
        { signal: controller.signal, headers }
      ).then((r) => r.json()),
      fetch(
        `${supabaseUrl}/rest/v1/product_regions?product_id=in.(${ids})&region_code=in.(${regionCode},GLOBAL)&select=product_id,region_code`,
        { signal: controller.signal, headers }
      ).then((r) => r.json()),
    ])
      .then(([pricing, regions]: [
        { product_id: string; price_min: number | null; price_max: number | null; currency_code: string }[],
        { product_id: string; region_code: string }[],
      ]) => {
        if (controller.signal.aborted) return;
        const result: Record<string, SlotEnrichment> = {};
        for (const id of productIds) {
          const p = pricing.find((x) => x.product_id === id) ?? null;
          const inRegion = regions.some((x) => x.product_id === id);
          result[id] = {
            pricing: p ? { price_min: p.price_min, price_max: p.price_max, currency_code: p.currency_code } : null,
            availableInRegion: inRegion,
          };
        }
        setData(result);
      })
      .catch(() => { /* silently ignore */ });

    return () => controller.abort();
  }, [productIds.join(","), regionCode]);

  return data;
}

// ── Fetch hook ────────────────────────────────────────────────────────────────
function useCompareProducts(dbCategory: string | null) {
  const [products, setProducts] = useState<DBProduct[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!dbCategory) { setProducts([]); return; }
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
    const supabaseKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;
    const url = `${supabaseUrl}/rest/v1/products?category=eq.${encodeURIComponent(dbCategory)}&status=eq.approved&order=brand.asc&select=*`;
    fetch(url, { signal: controller.signal, headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}`, "Content-Type": "application/json" } })
      .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
      .then((data: DBProduct[]) => { if (!controller.signal.aborted) { setProducts(data ?? []); setLoading(false); } })
      .catch((err) => { if (!controller.signal.aborted) { console.error(err); setError(true); setLoading(false); } });
    return () => controller.abort();
  }, [dbCategory]);

  return { products, loading, error };
}

// ── Stars ─────────────────────────────────────────────────────────────────────
function Stars({ rating }: { rating: number }) {
  if (rating === 0) {
    return (
      <div className="flex items-center gap-1">
        <div className="w-3.5 h-3.5 flex items-center justify-center">
          <i className="ri-star-line text-[var(--color-ink-tertiary)] text-xs" />
        </div>
        <span className="text-xs text-[var(--color-ink-tertiary)] font-medium italic">No reviews yet</span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="w-3.5 h-3.5 flex items-center justify-center">
          <i className={`text-xs ${i <= Math.round(rating) ? "ri-star-fill text-[var(--color-warning)]" : "ri-star-line text-[var(--color-ink-tertiary)]"}`} />
        </div>
      ))}
      <span className="text-xs text-[var(--color-ink-secondary)] ml-1 font-semibold">{rating.toFixed(1)}</span>
    </div>
  );
}

// ── ALWAYS 3 product columns — spec rows pad with empty cells ─────────────────
const GRID_COLS = "160px repeat(3, 1fr)";

function SpecRow({
  label,
  slots,
  highlight,
  format,
}: {
  label: string;
  slots: (DBProduct | null)[];
  highlight?: "high" | "low";
  format: (p: DBProduct) => string;
}) {
  const values = slots.map((s) => (s ? format(s) : null));
  const nums = slots.map((s) => {
    if (!s) return null;
    const raw = format(s);
    const n = parseFloat(raw.replace(/[^0-9.]/g, ""));
    return isNaN(n) ? null : n;
  });
  let bestIdx = -1;
  if (highlight) {
    const valid = nums.filter((n): n is number => n !== null);
    if (valid.length > 1) {
      const best = highlight === "high" ? Math.max(...valid) : Math.min(...valid);
      bestIdx = nums.findIndex((n) => n === best);
    }
  }

  return (
    <div className="grid gap-px" style={{ gridTemplateColumns: GRID_COLS }}>
      <div className="px-4 py-3 flex items-center" style={{ background: "var(--color-surface-muted)" }}>
        <span className="text-[11px] text-[var(--color-ink-secondary)] font-medium leading-tight">{label}</span>
      </div>
      {slots.map((slot, i) => {
        const val = values[i];
        const isBest = i === bestIdx;
        return (
          <div
            key={i}
            className={`px-4 py-3 flex items-center justify-center text-center`}
            style={{ background: !slot ? "var(--color-surface-muted)" : isBest ? "rgba(232,160,32,0.08)" : "var(--color-card)" }}
          >
            {slot ? (
              <span className={`text-sm font-semibold ${isBest ? "text-brand" : "text-[var(--color-ink-primary)]"}`}>
                {val ?? "—"}
              </span>
            ) : (
              <span className="text-[var(--color-ink-tertiary)] text-lg">—</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SpecSection({ label }: { label: string }) {
  return (
    <div className="grid gap-px" style={{ gridTemplateColumns: GRID_COLS }}>
      <div className="px-4 py-2.5 col-span-full" style={{ background: "var(--color-surface-muted)" }}>
        <span className="text-[9px] font-bold uppercase tracking-widest text-[var(--color-brand)]">{label}</span>
      </div>
    </div>
  );
}

// ── Win scoring ───────────────────────────────────────────────────────────────
interface ScoredSpec {
  label: string;
  getValue: (p: DBProduct) => number | null;
  winner: "high" | "low";
}

const SCORED_SPECS: Record<string, ScoredSpec[]> = {
  battery: [
    { label: "Capacity",         getValue: (p) => p.capacity_ah,                                                                                                    winner: "high" },
    { label: "Usable DoD",       getValue: (p) => p.dod_percent,                                                                                                    winner: "high" },
    { label: "Usable Wh",        getValue: (p) => (p.capacity_ah && p.voltage_v && p.dod_percent ? Math.round(p.capacity_ah * p.voltage_v * p.dod_percent / 100) : null), winner: "high" },
    { label: "Max Charge",       getValue: (p) => p.max_charge_current_a,                                                                                           winner: "high" },
    { label: "Max Discharge",    getValue: (p) => p.max_continuous_discharge_a ?? p.max_discharge_current_a,                                                        winner: "high" },
    { label: "Cycle Life",       getValue: (p) => p.cycle_life_min,                                                                                                 winner: "high" },
    { label: "Warranty",         getValue: (p) => p.warranty_years,                                                                                                 winner: "high" },
    { label: "BMS Included",     getValue: (p) => (p.bms_included ? 1 : 0),                                                                                        winner: "high" },
    { label: "Bluetooth",        getValue: (p) => (p.bluetooth_monitoring ? 1 : 0),                                                                                 winner: "high" },
    { label: "Weight",           getValue: (p) => p.weight_kg,                                                                                                      winner: "low"  },
    { label: "Price",            getValue: (p) => p.price_aud,                                                                                                      winner: "low"  },
    { label: "Community Rating", getValue: (p) => getRating(p).rating,                                                                                              winner: "high" },
  ],
  inverter: [
    { label: "Continuous Watts", getValue: (p) => p.continuous_watts,                                                                                               winner: "high" },
    { label: "Peak Watts",       getValue: (p) => p.peak_watts,                                                                                                     winner: "high" },
    { label: "Efficiency",       getValue: (p) => p.efficiency_percent,                                                                                             winner: "high" },
    { label: "Shore Power",      getValue: (p) => (p.shore_power_input ? 1 : 0),                                                                                    winner: "high" },
    { label: "PowerAssist",      getValue: (p) => (p.power_assist ? 1 : 0),                                                                                         winner: "high" },
    { label: "Charger Amps",     getValue: (p) => p.max_charge_current_a,                                                                                           winner: "high" },
    { label: "Warranty",         getValue: (p) => p.warranty_years,                                                                                                 winner: "high" },
    { label: "Price",            getValue: (p) => p.price_aud,                                                                                                      winner: "low"  },
    { label: "Community Rating", getValue: (p) => getRating(p).rating,                                                                                              winner: "high" },
  ],
  solar_panel: [
    { label: "Peak Power",       getValue: (p) => p.watt_peak_wp,                                                                                                   winner: "high" },
    { label: "Efficiency",       getValue: (p) => p.panel_efficiency_percent,                                                                                       winner: "high" },
    { label: "Voc",              getValue: (p) => p.voc_v,                                                                                                          winner: "high" },
    { label: "Isc",              getValue: (p) => p.isc_a,                                                                                                          winner: "high" },
    { label: "Warranty",         getValue: (p) => p.warranty_years,                                                                                                 winner: "high" },
    { label: "Price",            getValue: (p) => p.price_aud,                                                                                                      winner: "low"  },
    { label: "Community Rating", getValue: (p) => getRating(p).rating,                                                                                              winner: "high" },
  ],
  mppt_charger: [
    { label: "Charge Current",   getValue: (p) => p.mppt_charge_current_a,                                                                                          winner: "high" },
    { label: "Max PV Voltage",   getValue: (p) => p.max_pv_voltage_v,                                                                                               winner: "high" },
    { label: "Max PV Input",     getValue: (p) => p.max_pv_input_watts,                                                                                             winner: "high" },
    { label: "Efficiency",       getValue: (p) => p.efficiency_percent,                                                                                             winner: "high" },
    { label: "Connectivity",     getValue: (p) => (p.connectivity ?? []).length,                                                                                    winner: "high" },
    { label: "Warranty",         getValue: (p) => p.warranty_years,                                                                                                 winner: "high" },
    { label: "Price",            getValue: (p) => p.price_aud,                                                                                                      winner: "low"  },
    { label: "Community Rating", getValue: (p) => getRating(p).rating,                                                                                              winner: "high" },
  ],
  dc_dc_charger: [
    { label: "Output Current",      getValue: (p) => p.output_current_a,                                                                                            winner: "high" },
    { label: "Efficiency",          getValue: (p) => p.efficiency_percent,                                                                                          winner: "high" },
    { label: "Smart Alternator",    getValue: (p) => (p.smart_alternator_compatible ? 1 : 0),                                                                       winner: "high" },
    { label: "Dual Battery",        getValue: (p) => (p.dual_battery_support ? 1 : 0),                                                                              winner: "high" },
    { label: "Connectivity",        getValue: (p) => (p.connectivity ?? []).length,                                                                                 winner: "high" },
    { label: "Warranty",            getValue: (p) => p.warranty_years,                                                                                              winner: "high" },
    { label: "Price",               getValue: (p) => p.price_aud,                                                                                                   winner: "low"  },
    { label: "Community Rating",    getValue: (p) => getRating(p).rating,                                                                                           winner: "high" },
  ],
};

function calcWins(slots: (DBProduct | null)[], categoryId: string): number[] {
  const specs = SCORED_SPECS[categoryId] ?? [];
  const wins = slots.map(() => 0);
  for (const spec of specs) {
    const vals = slots.map((s) => (s ? spec.getValue(s) : null));
    const valid = vals.filter((v): v is number => v !== null);
    if (valid.length < 2) continue;
    const best = spec.winner === "high" ? Math.max(...valid) : Math.min(...valid);
    vals.forEach((v, i) => { if (v === best) wins[i]++; });
  }
  return wins;
}

// ── Best Value Row ────────────────────────────────────────────────────────────
function BestValueRow({
  slots,
  wins,
  accentColor,
}: {
  slots: (DBProduct | null)[];
  wins: number[];
  accentColor: string;
}) {
  const filledCount = slots.filter(Boolean).length;
  if (filledCount < 2) return null;

  const maxWins = Math.max(...wins.map((w, i) => slots[i] ? w : -1));
  // Only consider filled slots for winner — find first filled slot with maxWins
  const overallWinnerIdx = wins.findIndex((w, i) => slots[i] !== null && w === maxWins);

  return (
    <div className="grid gap-px border-t-2" style={{ gridTemplateColumns: GRID_COLS, borderColor: "var(--color-surface-border)" }}>
      {/* Label */}
      <div className="px-4 py-5 flex flex-col justify-center gap-1" style={{ background: "var(--color-surface-muted)" }}>
        <div className="flex items-center gap-1.5 mb-1">
          <div className="w-5 h-5 flex items-center justify-center">
            <i className="ri-trophy-line text-[var(--color-warning)] text-sm" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-warning)]">Best Value</span>
        </div>
        <p className="text-[10px] text-[var(--color-ink-tertiary)] leading-snug">Overall winner across all scored specs</p>
      </div>

      {/* Per-slot result */}
      {slots.map((slot, i) => {
        const isWinner = slot !== null && i === overallWinnerIdx && maxWins > 0;
        const isTied = slot !== null && wins[i] === maxWins && maxWins > 0 && wins.filter((w, j) => slots[j] !== null && w === maxWins).length > 1;
        const w = wins[i];

        return (
          <div
            key={i}
            className="px-4 py-5 flex flex-col items-center justify-center gap-2 transition-all"
            style={{ background: !slot ? "var(--color-surface-muted)" : isWinner && !isTied ? "rgba(232,160,32,0.08)" : "var(--color-card)" }}
          >
            {slot ? (
              <>
                {/* Trophy / medal */}
                {isWinner && !isTied ? (
                  <div className="w-10 h-10 flex items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)]">
                    <i className="ri-trophy-fill text-[var(--color-warning)] text-lg" />
                  </div>
                ) : isTied ? (
                  <div className="w-10 h-10 flex items-center justify-center rounded-full border" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                    <i className="ri-medal-line text-[var(--color-ink-secondary)] text-lg" />
                  </div>
                ) : (
                  <div className="w-10 h-10 flex items-center justify-center rounded-full border" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                    <i className="ri-medal-2-line text-[var(--color-ink-tertiary)] text-lg" />
                  </div>
                )}

                {/* Win count */}
                <div className="text-center">
                  <p className={`text-xl font-extrabold leading-none ${isWinner && !isTied ? "text-[var(--color-warning)]" : isTied ? "text-[var(--color-ink-secondary)]" : "text-[var(--color-ink-tertiary)]"}`}>
                    {w}
                  </p>
                  <p className={`text-[10px] font-semibold mt-0.5 ${isWinner && !isTied ? "text-[var(--color-warning)]/70" : "text-[var(--color-ink-tertiary)]"}`}>
                    {w === 1 ? "category win" : "category wins"}
                  </p>
                </div>

                {/* Label */}
                {isWinner && !isTied && (
                  <span className="text-[9px] font-bold px-2.5 py-1 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] text-[var(--color-warning)] whitespace-nowrap">
                    Best Overall
                  </span>
                )}
                {isTied && (
                  <span className="text-[9px] font-bold px-2.5 py-1 rounded-full border text-[var(--color-ink-secondary)] whitespace-nowrap" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                    Tied
                  </span>
                )}
              </>
            ) : (
              <span className="text-[var(--color-ink-tertiary)] text-lg">—</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Quick Add Panel ───────────────────────────────────────────────────────────
function QuickAddPanel({
  products,
  slots,
  onAdd,
  accentColor,
  categoryLabel,
}: {
  products: DBProduct[];
  slots: (DBProduct | null)[];
  onAdd: (slotIdx: number, p: DBProduct) => void;
  accentColor: string;
  categoryLabel: string;
}) {
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState<string>("all");

  const slottedIds = new Set(slots.filter(Boolean).map((s) => s!.id));
  const nextEmptySlot = slots.findIndex((s) => s === null);
  const isFull = nextEmptySlot === -1;

  const tierColors: Record<string, string> = {
    premium: "#f97316",
    mid: "var(--color-learn)",
    budget: "#0891b2",
  };

  const filtered = products.filter((p) => {
    if (tierFilter !== "all" && p.tier !== tierFilter) return false;
    if (!search) return true;
    return `${p.brand} ${p.model_name}`.toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="mb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
        <div className="flex-1">
          <p className="text-xs font-bold text-[var(--color-ink-tertiary)] uppercase tracking-widest mb-1">3. Quick add from full list</p>
          <p className="text-xs text-[var(--color-ink-tertiary)]">
            {products.length} {categoryLabel.toLowerCase()} available — click any card to add to the next empty slot
            {isFull && " · All 3 slots filled"}
          </p>
        </div>
        {/* Tier filter pills */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {["all", "premium", "mid", "budget"].map((t) => (
            <button
              key={t}
              onClick={() => setTierFilter(t)}
              className={`text-[10px] font-bold px-3 py-1.5 rounded-full border transition-all cursor-pointer whitespace-nowrap ${
                tierFilter === t
                  ? "border-brand/40 text-brand bg-brand/10"
                  : "border-[var(--color-surface-border)] text-[var(--color-ink-secondary)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-border)] hover:text-[var(--color-ink-primary)]"
              }`}
            >
              {t === "all" ? "All tiers" : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 border rounded-xl px-3 py-2.5 mb-4 w-full sm:w-80" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
        <i className="ri-search-line text-[var(--color-ink-tertiary)] text-sm flex-shrink-0" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search brand or model..."
          className="flex-1 bg-transparent text-sm text-[var(--color-ink-primary)] placeholder-[var(--color-ink-tertiary)] outline-none min-w-0"
        />
        {search && (
          <button onClick={() => setSearch("")} className="text-[var(--color-ink-tertiary)] hover:text-[var(--color-ink-secondary)] cursor-pointer">
            <i className="ri-close-line text-sm" />
          </button>
        )}
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-10 border border-dashed rounded-2xl" style={{ borderColor: "var(--color-surface-border)" }}>
          <i className="ri-search-line text-[var(--color-ink-tertiary)] text-2xl mb-2 block" />
          <p className="text-sm text-[var(--color-ink-tertiary)]">No products match your filter</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {filtered.map((p) => {
            const isSlotted = slottedIds.has(p.id);
            const rating = getRating(p);
            const tierColor = tierColors[p.tier] ?? "var(--color-ink-secondary)";

            return (
              <button
                key={p.id}
                onClick={() => {
                  if (isSlotted || isFull) return;
                  onAdd(nextEmptySlot, p);
                }}
                disabled={isSlotted || isFull}
                className={`text-left p-4 rounded-xl border transition-all group relative ${
                  isSlotted
                    ? "opacity-60 cursor-default"
                    : isFull
                    ? "opacity-40 cursor-not-allowed"
                    : "cursor-pointer"
                }`}
                style={isSlotted
                  ? { background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }
                  : isFull
                  ? { background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }
                  : { background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
              >
                {/* Already in comparison badge */}
                {isSlotted && (
                  <div className="absolute top-2.5 right-2.5 flex items-center gap-1 bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]0/15 border border-[color-mix(in_srgb,var(--color-success)_25%,transparent)] rounded-full px-2 py-0.5">
                    <i className="ri-check-line text-[var(--color-success)] text-[9px]" />
                    <span className="text-[9px] font-bold text-[var(--color-success)]">Added</span>
                  </div>
                )}

                {/* Tier dot */}
                <div className="flex items-center gap-1.5 mb-2.5">
                  <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: tierColor }} />
                  <span className="text-[9px] font-bold uppercase tracking-wide" style={{ color: tierColor }}>{p.tier}</span>
                </div>

                {/* Brand + model */}
                <p className="text-sm font-bold text-[var(--color-ink-primary)] leading-snug group-hover:text-[var(--color-success)] transition-colors line-clamp-1">{p.brand}</p>
                <p className="text-xs text-[var(--color-ink-secondary)] leading-snug mt-0.5 line-clamp-2 min-h-[2rem]">{p.model_name}</p>

                {/* Price + rating */}
                <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[var(--color-surface)]">
                  {/* Price hidden per directive */}
                  <span className="text-xs text-[var(--color-ink-tertiary)]">View specs &rarr;</span>
                  {rating.rating > 0 ? (
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 flex items-center justify-center">
                        <i className="ri-star-fill text-[var(--color-warning)] text-[9px]" />
                      </div>
                      <span className="text-[10px] text-[var(--color-ink-secondary)] font-semibold">{rating.rating}</span>
                    </div>
                  ) : (
                    <span className="text-[9px] text-[var(--color-ink-tertiary)] italic">No reviews</span>
                  )}
                </div>

                {/* Add hint */}
                {!isSlotted && !isFull && (
                  <div className="mt-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <i className="ri-add-circle-line text-[10px]" style={{ color: accentColor }} />
                    <span className="text-[9px] font-semibold" style={{ color: accentColor }}>Add to slot {nextEmptySlot + 1}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Spec tables ───────────────────────────────────────────────────────────────
function BatterySpecs({ slots }: { slots: (DBProduct | null)[] }) {
  return (
    <>
      <SpecSection label="Capacity & Chemistry" />
      <SpecRow label="Capacity" slots={slots} highlight="high" format={(p) => p.capacity_ah ? `${p.capacity_ah}Ah` : "—"} />
      <SpecRow label="Voltage" slots={slots} format={(p) => p.voltage_v ? `${p.voltage_v}V` : "—"} />
      <SpecRow label="Chemistry" slots={slots} format={(p) => p.chemistry ?? "—"} />
      <SpecRow label="Usable DoD" slots={slots} highlight="high" format={(p) => p.dod_percent ? `${p.dod_percent}%` : "—"} />
      <SpecRow label="Usable Wh" slots={slots} highlight="high" format={(p) => {
        if (!p.capacity_ah || !p.voltage_v || !p.dod_percent) return "—";
        return `${Math.round(p.capacity_ah * p.voltage_v * p.dod_percent / 100)}Wh`;
      }} />
      <SpecSection label="Performance" />
      <SpecRow label="Max Charge" slots={slots} highlight="high" format={(p) => p.max_charge_current_a ? `${p.max_charge_current_a}A` : "—"} />
      <SpecRow label="Max Discharge" slots={slots} highlight="high" format={(p) => {
        const v = p.max_continuous_discharge_a ?? p.max_discharge_current_a;
        return v ? `${v}A` : "—";
      }} />
      <SpecRow label="Cycle Life" slots={slots} format={(p) => p.cycle_life ?? "—"} />
      <SpecRow label="Weight" slots={slots} highlight="low" format={(p) => p.weight_kg ? `${p.weight_kg}kg` : "—"} />
      <SpecSection label="Features" />
      <SpecRow label="BMS Included" slots={slots} format={(p) => p.bms_included ? "✓ Yes" : "✗ No"} />
      <SpecRow label="Bluetooth" slots={slots} format={(p) => p.bluetooth_monitoring ? "✓ Yes" : "✗ No"} />
      <SpecRow label="Max Parallel" slots={slots} format={(p) => p.max_parallel_strings ? `${p.max_parallel_strings}P` : "—"} />
      <SpecSection label="Pricing & Support" />
      <SpecRow label="Price (AUD)" slots={slots} highlight="low" format={(p) => p.price_aud ? `~$${p.price_aud}` : "—"} />
      <SpecRow label="Warranty" slots={slots} highlight="high" format={(p) => p.warranty_years ? `${p.warranty_years} yr${p.warranty_years !== 1 ? "s" : ""}` : "—"} />
      {/* Price row hidden per directive */}
      <SpecRow label="Community Rating" slots={slots} highlight="high" format={(p) => getRating(p).rating > 0 ? `${getRating(p).rating}/5` : "—"} />
      <SpecRow label="Reports" slots={slots} highlight="high" format={(p) => getRating(p).reviews > 0 ? getRating(p).reviews.toLocaleString() : "—"} />
    </>
  );
}

function InverterSpecs({ slots }: { slots: (DBProduct | null)[] }) {
  return (
    <>
      <SpecSection label="Power Output" />
      <SpecRow label="Continuous" slots={slots} highlight="high" format={(p) => p.continuous_watts ? `${p.continuous_watts}W` : "—"} />
      <SpecRow label="Peak / Surge" slots={slots} highlight="high" format={(p) => p.peak_watts ? `${p.peak_watts}W` : "—"} />
      <SpecRow label="Input Voltage" slots={slots} format={(p) => p.input_voltage_v ? `${p.input_voltage_v}V DC` : "—"} />
      <SpecRow label="Output Voltage" slots={slots} format={(p) => p.output_voltage_v ? `${p.output_voltage_v}V AC` : "—"} />
      <SpecSection label="Type & Features" />
      <SpecRow label="Type" slots={slots} format={(p) => p.inverter_type === "inverter-charger" ? "Inv-Charger" : p.inverter_type === "pure-sine" ? "Pure Sine" : p.inverter_type ?? "—"} />
      <SpecRow label="Efficiency" slots={slots} highlight="high" format={(p) => p.efficiency_percent ? `${p.efficiency_percent}%` : "—"} />
      <SpecRow label="Shore Power" slots={slots} format={(p) => p.shore_power_input ? "✓ Yes" : "✗ No"} />
      <SpecRow label="PowerAssist" slots={slots} format={(p) => p.power_assist ? "✓ Yes" : "✗ No"} />
      <SpecRow label="Charger Amps" slots={slots} format={(p) => p.max_charge_current_a ? `${p.max_charge_current_a}A` : "—"} />
      <SpecSection label="Pricing & Support" />
      {/* Price row hidden per directive */}
      <SpecRow label="Warranty" slots={slots} highlight="high" format={(p) => p.warranty_years ? `${p.warranty_years} yrs` : "—"} />
      <SpecRow label="Community Rating" slots={slots} highlight="high" format={(p) => getRating(p).rating > 0 ? `${getRating(p).rating}/5` : "—"} />
    </>
  );
}

function SolarPanelSpecs({ slots }: { slots: (DBProduct | null)[] }) {
  return (
    <>
      <SpecSection label="Output" />
      <SpecRow label="Peak Power" slots={slots} highlight="high" format={(p) => p.watt_peak_wp ? `${p.watt_peak_wp}Wp` : "—"} />
      <SpecRow label="Panel Type" slots={slots} format={(p) => p.panel_type ?? "—"} />
      <SpecRow label="Efficiency" slots={slots} highlight="high" format={(p) => p.panel_efficiency_percent ? `${p.panel_efficiency_percent}%` : "—"} />
      <SpecSection label="Electrical" />
      <SpecRow label="Voc" slots={slots} format={(p) => p.voc_v ? `${p.voc_v}V` : "—"} />
      <SpecRow label="Vmp" slots={slots} format={(p) => p.vmp_v ? `${p.vmp_v}V` : "—"} />
      <SpecRow label="Isc" slots={slots} format={(p) => p.isc_a ? `${p.isc_a}A` : "—"} />
      <SpecRow label="Imp" slots={slots} format={(p) => p.imp_a ? `${p.imp_a}A` : "—"} />
      <SpecSection label="Physical" />
      <SpecRow label="Dimensions" slots={slots} format={(p) => p.dimensions_mm ?? "—"} />
      <SpecSection label="Pricing & Support" />
      {/* Price row hidden per directive */}
      <SpecRow label="Warranty" slots={slots} highlight="high" format={(p) => p.warranty_years ? `${p.warranty_years} yrs` : "—"} />
      <SpecRow label="Community Rating" slots={slots} highlight="high" format={(p) => getRating(p).rating > 0 ? `${getRating(p).rating}/5` : "—"} />
    </>
  );
}

function MpptSpecs({ slots }: { slots: (DBProduct | null)[] }) {
  return (
    <>
      <SpecSection label="Charge Output" />
      <SpecRow label="Charge Current" slots={slots} highlight="high" format={(p) => p.mppt_charge_current_a ? `${p.mppt_charge_current_a}A` : "—"} />
      <SpecRow label="Battery Voltage" slots={slots} format={(p) => p.battery_voltage_range ?? "—"} />
      <SpecRow label="Max PV Voltage" slots={slots} highlight="high" format={(p) => p.max_pv_voltage_v ? `${p.max_pv_voltage_v}V` : "—"} />
      <SpecRow label="Max PV Input" slots={slots} highlight="high" format={(p) => p.max_pv_input_watts ? `${p.max_pv_input_watts}W` : "—"} />
      <SpecRow label="PV Voltage Range" slots={slots} format={(p) => p.input_voltage_range_v ?? "—"} />
      <SpecSection label="Features" />
      <SpecRow label="Efficiency" slots={slots} highlight="high" format={(p) => p.efficiency_percent ? `${p.efficiency_percent}%` : "—"} />
      <SpecRow label="Connectivity" slots={slots} format={(p) => (p.connectivity ?? []).join(", ") || "—"} />
      <SpecSection label="Pricing & Support" />
      {/* Price row hidden per directive */}
      <SpecRow label="Warranty" slots={slots} highlight="high" format={(p) => p.warranty_years ? `${p.warranty_years} yrs` : "—"} />
      <SpecRow label="Community Rating" slots={slots} highlight="high" format={(p) => getRating(p).rating > 0 ? `${getRating(p).rating}/5` : "—"} />
    </>
  );
}

function DcDcSpecs({ slots }: { slots: (DBProduct | null)[] }) {
  return (
    <>
      <SpecSection label="Output" />
      <SpecRow label="Output Current" slots={slots} highlight="high" format={(p) => p.output_current_a ? `${p.output_current_a}A` : "—"} />
      <SpecRow label="Efficiency" slots={slots} highlight="high" format={(p) => p.efficiency_percent ? `${p.efficiency_percent}%` : "—"} />
      <SpecSection label="Features" />
      <SpecRow label="Smart Alternator" slots={slots} format={(p) => p.smart_alternator_compatible ? "✓ Yes" : "✗ No"} />
      <SpecRow label="Dual Input" slots={slots} format={(p) => p.dual_battery_support ? "✓ Yes" : "✗ No"} />
      <SpecRow label="Connectivity" slots={slots} format={(p) => (p.connectivity ?? []).join(", ") || "—"} />
      <SpecSection label="Pricing & Support" />
      {/* Price row hidden per directive */}
      <SpecRow label="Warranty" slots={slots} highlight="high" format={(p) => p.warranty_years ? `${p.warranty_years} yrs` : "—"} />
      <SpecRow label="Community Rating" slots={slots} highlight="high" format={(p) => getRating(p).rating > 0 ? `${getRating(p).rating}/5` : "—"} />
    </>
  );
}

// ── Product picker — full-width modal-style dropdown ──────────────────────────
interface ProductPickerProps {
  excludeIds: string[];
  products: DBProduct[];
  onPick: (p: DBProduct) => void;
  triggerLabel: string;
  triggerIcon: string;
  accentColor: string;
  variant?: "add" | "swap";
  dbCategory?: string;
  categoryLabel?: string;
}

function ProductPicker({ excludeIds, products, onPick, triggerLabel, triggerIcon, accentColor, variant = "add", dbCategory = "battery", categoryLabel = "product" }: ProductPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const updatePos = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    setDropdownPos({
      top: rect.bottom + window.scrollY + 8,
      left: rect.left + window.scrollX,
      width: Math.max(rect.width, 300),
    });
  }, []);

  useEffect(() => {
    if (open) updatePos();
  }, [open, updatePos]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        triggerRef.current && !triggerRef.current.contains(target) &&
        dropdownRef.current && !dropdownRef.current.contains(target)
      ) {
        setOpen(false);
        setSearch("");
      }
    }
    function handleScroll() {
      if (open) updatePos();
    }
    if (open) {
      document.addEventListener("mousedown", handleClick);
      window.addEventListener("scroll", handleScroll, true);
    }
    return () => {
      document.removeEventListener("mousedown", handleClick);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [open, updatePos]);

  const filtered = products.filter((p) => {
    if (excludeIds.includes(p.id)) return false;
    if (!search) return true;
    return `${p.brand} ${p.model_name}`.toLowerCase().includes(search.toLowerCase());
  });

  const tierColors: Record<string, string> = {
    premium: "text-[var(--color-brand)]",
    mid: "text-[var(--color-success)]",
    budget: "text-[var(--color-info)]",
  };

  const dropdown = open && dropdownPos ? createPortal(
    <div
      ref={dropdownRef}
      className="border rounded-2xl overflow-hidden"
      style={{
        position: "absolute",
        top: dropdownPos.top,
        left: dropdownPos.left,
        width: dropdownPos.width,
        zIndex: 9999,
        background: "var(--color-card)",
        borderColor: "var(--color-surface-border)",
        boxShadow: "0 20px 60px color-mix(in srgb, #0000.15)",
      }}
    >
      {/* Search */}
      <div className="p-3 border-b border-[var(--color-surface-border)]">
        <div className="flex items-center gap-2.5 rounded-xl px-3 py-2.5" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-surface-border)" }}>
          <i className="ri-search-line text-[var(--color-ink-tertiary)] text-sm flex-shrink-0" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search brand or model..."
            className="flex-1 bg-transparent text-sm text-[var(--color-ink-primary)] placeholder-[var(--color-ink-tertiary)] outline-none min-w-0"
            autoFocus
          />
          {search && (
            <button onClick={() => setSearch("")} className="text-[var(--color-ink-tertiary)] hover:text-[var(--color-ink-secondary)] cursor-pointer flex-shrink-0">
              <i className="ri-close-line text-sm" />
            </button>
          )}
        </div>
      </div>

      {/* Count */}
      <div className="px-3 py-2 border-b border-[var(--color-surface)]">
        <p className="text-[10px] text-[var(--color-ink-tertiary)]">
          {filtered.length} product{filtered.length !== 1 ? "s" : ""} available
        </p>
      </div>

      {/* List */}
      <div className="max-h-72 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="px-4 py-6 flex flex-col gap-4">
            <div className="text-center">
              <i className="ri-search-line text-[var(--color-ink-tertiary)] text-3xl mb-3 block" />
              <p className="text-sm text-[var(--color-ink-tertiary)]">No products found</p>
              {search && <p className="text-xs text-[var(--color-ink-tertiary)] mt-1">Try a different search term</p>}
            </div>
            <div className="px-1">
              <ProductRequestInline
                category={dbCategory}
                categoryLabel={categoryLabel}
                prefillQuery={search}
                accentColor="#f97316"
                compact
              />
            </div>
          </div>
        ) : (
          filtered.map((p) => (
            <button
              key={p.id}
              onClick={() => { onPick(p); setOpen(false); setSearch(""); }}
              className="w-full text-left px-4 py-3.5 hover:bg-[var(--color-surface-muted)] active:bg-[var(--color-surface)] transition-colors cursor-pointer border-b border-[var(--color-surface)] last:border-0 group"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[var(--color-ink-primary)] font-semibold leading-snug group-hover:text-[var(--color-success)] transition-colors">{p.brand}</p>
                  <p className="text-xs text-[var(--color-ink-secondary)] leading-snug mt-0.5">{p.model_name}</p>
                </div>
                <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                  <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border ${
                    p.tier === "premium" ? "text-[var(--color-brand)] bg-[var(--color-brand)]/10 border-[var(--color-brand)]/20" :
                    p.tier === "mid" ? "text-[var(--color-success)] bg-[var(--color-success)]/10 border-[var(--color-success)]/20" :
                    "text-[var(--color-info)] bg-[var(--color-info)]/10 border-[var(--color-info)]/20"
                  }`}>
                    {p.tier}
                  </span>
                  {p.price_aud && (
                    /* Price hidden per directive */
                    null
                  )}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>,
    document.body
  ) : null;

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-center gap-2 font-semibold py-2.5 px-4 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
          variant === "swap"
            ? "text-sm border text-[var(--color-ink-secondary)] hover:text-[var(--color-ink-primary)] hover:bg-[var(--color-surface)]"
            : "text-sm border border-dashed text-[var(--color-ink-tertiary)] hover:text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-muted)]"
        }`}
        style={open
          ? { borderColor: `${accentColor}50`, color: accentColor, backgroundColor: `${accentColor}10` }
          : variant === "swap"
          ? { borderColor: "var(--color-surface-border)", background: "var(--color-surface-muted)" }
          : { borderColor: "var(--color-surface-border)", background: "transparent" }
        }
      >
        <i className={`${triggerIcon} text-base`} />
        {triggerLabel}
        <i className={`ri-arrow-down-s-line text-sm transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {dropdown}
    </div>
  );
}

// ── Empty slot column ─────────────────────────────────────────────────────────
function EmptySlotColumn({
  slotNum,
  products,
  excludeIds,
  onAdd,
  accentColor,
  dbCategory,
  categoryLabel,
}: {
  slotNum: number;
  products: DBProduct[];
  excludeIds: string[];
  onAdd: (p: DBProduct) => void;
  accentColor: string;
  dbCategory: string;
  categoryLabel: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-5 px-5 py-8 border-b-2 border-dashed min-h-[240px]" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
      <div className="w-14 h-14 flex items-center justify-center rounded-2xl border-2 border-dashed" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
        <i className="ri-add-line text-[var(--color-ink-tertiary)] text-2xl" />
      </div>
      <div className="text-center">
        <p className="text-sm font-bold text-[var(--color-ink-tertiary)]">Slot {slotNum}</p>
        <p className="text-xs text-[var(--color-ink-tertiary)] mt-1 leading-relaxed">Add a product to compare side by side</p>
      </div>
      {products.length > 0 && (
        <div className="w-full">
          <ProductPicker
            excludeIds={excludeIds}
            products={products}
            onPick={onAdd}
            triggerLabel="Add product"
            triggerIcon="ri-add-circle-line"
            accentColor={accentColor}
            variant="add"
            dbCategory={dbCategory}
            categoryLabel={categoryLabel}
          />
        </div>
      )}
    </div>
  );
}

// ── Filled slot column header ─────────────────────────────────────────────────
const CURRENCY_PREFIX: Record<string, string> = {
  AUD: "A$", USD: "$", CAD: "CA$", GBP: "£", EUR: "€",
};

function FilledSlotColumn({
  product,
  products,
  excludeIds,
  accentColor,
  onRemove,
  onSwap,
  enrichment,
  regionCode,
  dbCategory,
  categoryLabel,
}: {
  product: DBProduct;
  products: DBProduct[];
  excludeIds: string[];
  accentColor: string;
  onRemove: () => void;
  onSwap: (p: DBProduct) => void;
  enrichment: SlotEnrichment | null;
  regionCode: string;
  dbCategory: string;
  categoryLabel: string;
}) {
  const rating = getRating(product);
  const tierColors: Record<string, string> = {
    premium: "text-[var(--color-brand)]",
    mid: "text-[var(--color-success)]",
    budget: "text-[var(--color-info)]",
  };

/* Price display hidden per directive — products show specs only */
const priceDisplay = (() => {
  return null;
})();

  // Availability badge
  const availBadge = (() => {
    if (!enrichment) return null;
    if (enrichment.availableInRegion) {
      return { text: `Available in ${regionCode}`, color: "text-[var(--color-success)]", bg: "bg-[color-mix(in_srgb,var(--color-success)_6%,transparent)]0/10 border-[color-mix(in_srgb,var(--color-success)_25%,transparent)]" };
    }
    return { text: "Check availability", color: "text-[var(--color-ink-secondary)]", bg: "border-[var(--color-surface-border)]" };
  })();

  return (
    <div className="px-5 py-5 flex flex-col gap-3 border-b-4 min-h-[240px]" style={{ background: "var(--color-card)", borderBottomColor: accentColor }}>
      {/* Brand + remove */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-base font-bold text-[var(--color-ink-primary)] leading-snug">{product.brand}</p>
          <p className="text-sm text-[var(--color-ink-secondary)] leading-snug mt-0.5">{product.model_name}</p>
        </div>
        <button
          onClick={onRemove}
          className="w-7 h-7 flex items-center justify-center text-[var(--color-ink-tertiary)] hover:text-[var(--color-ink-primary)] cursor-pointer flex-shrink-0 hover:bg-[var(--color-surface)] rounded-lg transition-all"
          title="Remove"
        >
          <i className="ri-close-line text-base" />
        </button>
      </div>

      {/* Tier + availability badges */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className={`text-[10px] font-bold px-2 py-1 rounded-full border bg-[var(--color-surface-muted)] border-[var(--color-surface-border)] ${tierColors[product.tier] ?? "text-[var(--color-ink-secondary)]"}`}>
          {product.tier}
        </span>
        {availBadge && (
          <span className={`text-[10px] font-bold px-2 py-1 rounded-full border flex items-center gap-1 ${availBadge.bg} ${availBadge.color}`}>
            <i className={`text-[9px] ${enrichment?.availableInRegion ? "ri-map-pin-2-fill" : "ri-global-line"}`} />
            {availBadge.text}
          </span>
        )}
      </div>

      {/* Rating */}
      <Stars rating={rating.rating} />
      {rating.reviews > 0 && (
        <p className="text-xs text-[var(--color-ink-tertiary)]">{rating.reviews.toLocaleString()} community report{rating.reviews !== 1 ? "s" : ""} · {rating.warranty} warranty</p>
      )}
      {rating.reviews === 0 && (
        <p className="text-xs text-[var(--color-ink-tertiary)] italic">{rating.warranty} warranty</p>
      )}

      {/* Price — hidden per directive */}

      {/* Actions */}
      <div className="flex flex-col gap-2 mt-auto pt-2">
        <ProductPicker
          excludeIds={excludeIds}
          products={products}
          onPick={onSwap}
          triggerLabel="Swap product"
          triggerIcon="ri-refresh-line"
          accentColor={accentColor}
          variant="swap"
          dbCategory={dbCategory}
          categoryLabel={categoryLabel}
        />
        {product.affiliate_url && (
          <a
            href={product.affiliate_url}
            target="_blank"
            rel="nofollow noopener noreferrer"
            className="flex items-center justify-center gap-1.5 text-xs text-[var(--color-ink-tertiary)] hover:text-[var(--color-success)] transition-colors cursor-pointer py-1"
          >
            <i className="ri-external-link-line" /> View / Buy
          </a>
        )}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ComparePage() {
  const navigate = useNavigate();
  const region = useRegion();
  const { registerHelp, clearHelp } = usePageHelp();
  useEffect(() => { registerHelp(COMPARE_HELP, "#f97316"); return () => clearHelp(); }, [registerHelp, clearHelp]);

  // Live community stats — sync into module-level refs so getRating() picks them up
  const experienceStats = useExperienceStats();
  useEffect(() => {
    _liveByBrand = experienceStats.byBrand;
    _liveByProduct = experienceStats.byProduct;
  }, [experienceStats.byBrand, experienceStats.byProduct]);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [slots, setSlots] = useState<(DBProduct | null)[]>([null, null, null]);
  const [searchFilter, setSearchFilter] = useState("");

  const selectedCategory = CATEGORIES.find((c) => c.id === selectedCategoryId) ?? null;
  const { products, loading, error } = useCompareProducts(selectedCategory?.dbCategory ?? null);

  useEffect(() => {
    setSlots([null, null, null]);
    setSearchFilter("");
  }, [selectedCategoryId]);

  const filledSlots = slots.filter((s): s is DBProduct => s !== null);
  const excludeIds = filledSlots.map((p) => p.id);

  const filteredProducts = searchFilter
    ? products.filter((p) => `${p.brand} ${p.model_name}`.toLowerCase().includes(searchFilter.toLowerCase()))
    : products;

  const handleAdd = useCallback((slotIdx: number, product: DBProduct) => {
    setSlots((prev) => { const next = [...prev]; next[slotIdx] = product; return next; });
  }, []);

  const handleRemove = useCallback((slotIdx: number) => {
    setSlots((prev) => {
      const next = [...prev];
      next[slotIdx] = null;
      const filled = next.filter((s) => s !== null);
      while (filled.length < 3) filled.push(null);
      return filled as (DBProduct | null)[];
    });
  }, []);

  const handleSwap = useCallback((slotIdx: number, newProduct: DBProduct) => {
    setSlots((prev) => { const next = [...prev]; next[slotIdx] = newProduct; return next; });
  }, []);

  const accentColor = selectedCategory?.color ?? "#f97316";
  const hasAnyFilled = filledSlots.length > 0;
  const wins = selectedCategoryId ? calcWins(slots, selectedCategoryId) : [0, 0, 0];

  // Regional enrichment — fetch pricing + availability for filled slots
  const filledIds = filledSlots.map((p) => p.id);
  const enrichmentMap = useSlotEnrichment(filledIds, region.regionCode);

  return (
    <PageShell
      seoTitle="Compare Off-Grid Solar Components | DIY Off-Grid Advisor"
      seoDescription="Side-by-side spec comparison for batteries, inverters, solar panels, MPPT controllers and DC-DC chargers. Best-value highlighting, community ratings, and regional pricing."
      seoKeywords="compare solar batteries, inverter comparison, MPPT controller comparison, off-grid component comparison, LiFePO4 battery comparison"
    >
      <div>

        {/* ── Page header ── */}
        <div className="relative border-b py-10 px-6 overflow-hidden" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
          <div className="absolute inset-0 opacity-5" style={{ backgroundImage: `radial-gradient(circle at 20% 50%, #f97316 0%, transparent 50%), radial-gradient(circle at 80% 50%, #2d6a4f 0%, transparent 50%)` }} />
          <div className="max-w-5xl mx-auto relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-start gap-6">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-3">
                  <Link to="/components" className="text-xs text-[var(--color-ink-tertiary)] hover:text-[var(--color-ink-secondary)] transition-colors cursor-pointer flex items-center gap-1">
                    <i className="ri-arrow-left-line text-[10px]" /> Components
                  </Link>
                  <span className="text-[var(--color-ink-tertiary)] text-xs">/</span>
                  <span className="text-xs text-[var(--color-ink-tertiary)]">Compare</span>
                </div>
                <div className="flex items-center gap-3 mb-3">
                  <h1 className="text-3xl md:text-4xl font-extrabold leading-tight text-[var(--color-ink-primary)]">Product Comparison</h1>

                </div>
                <p className="text-[var(--color-ink-secondary)] text-sm leading-relaxed max-w-xl">
                  Compare up to 3 products side by side from our live database. Pick a category first — this keeps comparisons meaningful.
                </p>
              </div>
              <div className="flex flex-col items-end gap-2 flex-shrink-0">
                <div className="flex items-center gap-1.5 text-xs text-[var(--color-ink-tertiary)]">
                  <i className="ri-map-pin-line text-[10px]" />
                  Region: <span className="text-[var(--color-ink-secondary)] font-semibold">{region.regionCode}</span>
                  <span className="text-[var(--color-ink-tertiary)]">·</span>
                  <span className="text-[var(--color-ink-secondary)]">{region.currency}</span>
                </div>
                <button
                  onClick={() => navigate("/rigs")}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[var(--color-brand)] hover:bg-[var(--color-brand)]/90 transition-all cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-tools-line" /> My Rigs <i className="ri-arrow-right-line" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-6 py-8">

          {/* ── Step 1: Category picker ── */}
          <div className="mb-8">
            <p className="text-xs font-bold text-[var(--color-ink-tertiary)] uppercase tracking-widest mb-4">1. Choose a category</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {CATEGORIES.map((cat) => {
                const isSelected = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setSelectedCategoryId(isSelected ? null : cat.id)}
                    className="flex flex-col gap-3 p-4 rounded-xl border transition-all text-left cursor-pointer"
                    style={isSelected
                      ? { backgroundColor: `${cat.color}12`, borderColor: `${cat.color}45` }
                      : { backgroundColor: "var(--color-card)", borderColor: "var(--color-surface-border)" }
                    }
                  >
                    <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 transition-all"
                      style={isSelected ? { backgroundColor: `${cat.color}25` } : { backgroundColor: "var(--color-surface)" }}
                    >
                      <i className={`${cat.icon} text-base`} style={isSelected ? { color: cat.color } : { color: "var(--color-ink-tertiary)" }} />
                    </div>
                    <div>
                      <p className="text-sm font-bold leading-tight" style={isSelected ? { color: cat.color } : { color: "var(--color-ink-primary)" }}>
                        {cat.label}
                      </p>
                      <p className="text-[10px] text-[var(--color-ink-tertiary)] leading-tight mt-0.5 hidden sm:block">{cat.description}</p>
                    </div>
                    {isSelected && (
                      <div className="flex items-center gap-1 text-[9px] font-bold" style={{ color: cat.color }}>
                        <i className="ri-check-line" /> Selected
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── No category ── */}
          {!selectedCategoryId && (
            <div className="text-center py-16 border border-dashed rounded-2xl" style={{ borderColor: "var(--color-surface-border)" }}>
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl border mx-auto mb-5" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                <i className="ri-bar-chart-horizontal-line text-2xl text-[var(--color-ink-tertiary)]" />
              </div>
              <h2 className="text-lg font-bold text-[var(--color-ink-secondary)] mb-2">Select a category above to start comparing</h2>
              <p className="text-sm text-[var(--color-ink-tertiary)] max-w-sm mx-auto leading-relaxed">
                Each category has its own spec table — batteries show Ah, DoD and cycle life; inverters show watts and surge; panels show Wp and Voc, etc.
              </p>
            </div>
          )}

          {/* ── Category selected ── */}
          {selectedCategoryId && selectedCategory && (
            <>
              {loading && (
                <div className="flex items-center justify-center py-16">
                  <div className="flex items-center gap-3 text-[var(--color-ink-tertiary)]">
                    <div className="w-5 h-5 border-2 border-[var(--color-surface-border)] border-t-[var(--color-success)] rounded-full animate-spin" />
                    <span className="text-sm">Loading {selectedCategory.label.toLowerCase()}...</span>
                  </div>
                </div>
              )}

              {error && !loading && (
                <div className="text-center py-12 border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)] rounded-2xl bg-[color-mix(in_srgb,var(--color-danger)_5%,transparent)]">
                  <i className="ri-error-warning-line text-[var(--color-danger)] text-2xl mb-3 block" />
                  <p className="text-sm text-[color-mix(in_srgb,var(--color-danger)_70%,transparent)]">Failed to load products. Please try again.</p>
                </div>
              )}

              {!loading && !error && (
                <>
                  {/* Step 2 header + search */}
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
                    <div className="flex-1">
                      <p className="text-xs font-bold text-[var(--color-ink-tertiary)] uppercase tracking-widest mb-1">2. Add up to 3 products to compare</p>
                      <p className="text-xs text-[var(--color-ink-tertiary)]">
                        {products.length} {selectedCategory.label.toLowerCase()} in database
                        {filledSlots.length > 0 && ` · ${filledSlots.length} of 3 slots filled`}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 border rounded-xl px-3 py-2.5 w-full sm:w-72" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                      <i className="ri-search-line text-[var(--color-ink-tertiary)] text-sm flex-shrink-0" />
                      <input
                        type="text"
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                        placeholder="Filter by brand or model..."
                        className="flex-1 bg-transparent text-sm text-[var(--color-ink-primary)] placeholder-[var(--color-ink-tertiary)] outline-none min-w-0"
                      />
                      {searchFilter && (
                        <button onClick={() => setSearchFilter("")} className="text-[var(--color-ink-tertiary)] hover:text-[var(--color-ink-secondary)] cursor-pointer">
                          <i className="ri-close-line text-sm" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* ── Compare table ── */}
                  <div className="border rounded-2xl overflow-hidden mb-8" style={{ background: "var(--color-surface-muted)", borderColor: "var(--color-surface-border)" }}>
                    <div className="overflow-x-auto">
                      <div style={{ minWidth: "700px" }}>

                        {/* ── Column headers ── */}
                        <div className="grid gap-px" style={{ gridTemplateColumns: GRID_COLS }}>
                          {/* Label column */}
                          <div className="px-5 py-6 flex flex-col justify-end gap-1.5" style={{ background: "var(--color-surface-muted)" }}>
                            <div className="w-9 h-9 flex items-center justify-center rounded-xl mb-2" style={{ backgroundColor: `${accentColor}20` }}>
                              <i className={`${selectedCategory.icon} text-base`} style={{ color: accentColor }} />
                            </div>
                            <p className="text-sm font-bold text-[var(--color-ink-primary)]">{selectedCategory.label}</p>
                            <p className="text-xs text-[var(--color-ink-tertiary)]">Comparison</p>
                          </div>

                          {/* 3 product slots */}
                          {slots.map((slot, idx) =>
                            slot === null ? (
                              <EmptySlotColumn
                                key={`empty-${idx}`}
                                slotNum={idx + 1}
                                products={filteredProducts}
                                excludeIds={excludeIds}
                                onAdd={(p) => handleAdd(idx, p)}
                                accentColor={accentColor}
                                dbCategory={selectedCategory.dbCategory}
                                categoryLabel={selectedCategory.label}
                              />
                            ) : (
                              <FilledSlotColumn
                                key={slot.id}
                                product={slot}
                                products={filteredProducts}
                                excludeIds={excludeIds}
                                accentColor={accentColor}
                                onRemove={() => handleRemove(idx)}
                                onSwap={(p) => handleSwap(idx, p)}
                                enrichment={enrichmentMap[slot.id] ?? null}
                                regionCode={region.regionCode}
                                dbCategory={selectedCategory.dbCategory}
                                categoryLabel={selectedCategory.label}
                              />
                            )
                          )}
                        </div>

                        {/* ── Spec rows ── */}
                        {hasAnyFilled && (
                          <>
                            {selectedCategoryId === "battery" && <BatterySpecs slots={slots} />}
                            {selectedCategoryId === "inverter" && <InverterSpecs slots={slots} />}
                            {selectedCategoryId === "solar_panel" && <SolarPanelSpecs slots={slots} />}
                            {selectedCategoryId === "mppt_charger" && <MpptSpecs slots={slots} />}
                            {selectedCategoryId === "dc_dc_charger" && <DcDcSpecs slots={slots} />}

                            {/* Notes */}
                            <SpecSection label="Notes" />
                            <div className="grid gap-px" style={{ gridTemplateColumns: GRID_COLS }}>
                              <div className="px-4 py-3 flex items-start" style={{ background: "var(--color-surface-muted)" }}>
                                <span className="text-[11px] text-[var(--color-ink-secondary)] font-medium">Description</span>
                              </div>
                              {slots.map((slot, i) => (
                                <div key={i} className="px-4 py-3" style={{ background: slot ? "var(--color-card)" : "var(--color-surface-muted)" }}>
                                  {slot ? (
                                    <p className="text-xs text-[var(--color-ink-secondary)] leading-relaxed">{slot.notes ?? "—"}</p>
                                  ) : (
                                    <span className="text-[var(--color-ink-tertiary)] text-lg">—</span>
                                  )}
                                </div>
                              ))}
                            </div>

                            {/* Highlights */}
                            <div className="grid gap-px" style={{ gridTemplateColumns: GRID_COLS }}>
                              <div className="px-4 py-3 flex items-start" style={{ background: "var(--color-surface-muted)" }}>
                                <span className="text-[11px] text-[var(--color-ink-secondary)] font-medium">Highlights</span>
                              </div>
                              {slots.map((slot, i) => (
                                <div key={i} className="px-4 py-3" style={{ background: slot ? "var(--color-card)" : "var(--color-surface-muted)" }}>
                                  {slot ? (
                                    slot.pros && slot.pros.length > 0 ? (
                                      <div className="space-y-1.5">
                                        {slot.pros.slice(0, 5).map((pro) => (
                                          <div key={pro} className="flex items-start gap-1.5">
                                            <i className="ri-check-line text-[var(--color-success)] text-[10px] flex-shrink-0 mt-0.5" />
                                            <span className="text-xs text-[var(--color-ink-secondary)] leading-tight">{pro}</span>
                                          </div>
                                        ))}
                                      </div>
                                    ) : <span className="text-xs text-[var(--color-ink-tertiary)]">—</span>
                                  ) : (
                                    <span className="text-[var(--color-ink-tertiary)] text-lg">—</span>
                                  )}
                                </div>
                              ))}
                            </div>

                            {/* Connectivity */}
                            <div className="grid gap-px" style={{ gridTemplateColumns: GRID_COLS }}>
                              <div className="px-4 py-3 flex items-start" style={{ background: "var(--color-surface-muted)" }}>
                                <span className="text-[11px] text-[var(--color-ink-secondary)] font-medium">Connectivity</span>
                              </div>
                              {slots.map((slot, i) => (
                                <div key={i} className="px-4 py-3" style={{ background: slot ? "var(--color-card)" : "var(--color-surface-muted)" }}>
                                  {slot ? (
                                    slot.connectivity && slot.connectivity.length > 0 ? (
                                      <div className="flex flex-wrap gap-1">
                                        {slot.connectivity.map((c) => (
                                          <span key={c} className="text-[10px] px-2 py-0.5 rounded-full border text-[var(--color-ink-secondary)]" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>{c}</span>
                                        ))}
                                      </div>
                                    ) : <span className="text-xs text-[var(--color-ink-tertiary)]">—</span>
                                  ) : (
                                    <span className="text-[var(--color-ink-tertiary)] text-lg">—</span>
                                  )}
                                </div>
                              ))}
                            </div>

                            {/* Best Value Row */}
                            <BestValueRow slots={slots} wins={wins} accentColor={accentColor} />

                            {/* Footer */}
                            <div className="px-5 py-3.5 border-t" style={{ background: "var(--color-surface)", borderColor: "var(--color-surface-border)" }}>
                              <p className="text-[10px] text-[var(--color-ink-tertiary)]">
                                Green highlights show the best value in each row. Trophy shows the overall winner across all scored specs. Community ratings are aggregated from public reviews. Prices are indicative AUD.
                              </p>
                            </div>
                          </>
                        )}

                        {/* Empty state */}
                        {!hasAnyFilled && (
                          <div className="px-6 py-10 text-center border-t" style={{ borderColor: "var(--color-surface-border)" }}>
                            <p className="text-sm text-[var(--color-ink-tertiary)]">Add products to the slots above to see the spec comparison table</p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* ── Quick Add Panel ── */}
                  {products.length > 0 && (
                    <QuickAddPanel
                      products={products}
                      slots={slots}
                      onAdd={handleAdd}
                      accentColor={accentColor}
                      categoryLabel={selectedCategory.label}
                    />
                  )}

                  {/* ── Product relationship graph ── */}
                  {filledSlots.length > 0 && (
                    <div className="mb-8 rounded-2xl border p-5" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
                      <div className="flex items-center gap-2 mb-4">
                        <div className="w-6 h-6 flex items-center justify-center rounded-md" style={{ background: "var(--color-surface-alt)" }}>
                          <i className="ri-node-tree text-xs" style={{ color: "var(--color-ink-muted)" }} />
                        </div>
                        <p className="text-xs font-bold uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Ecosystem Compatibility</p>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {filledSlots.map((product) => (
                          <div key={product.id} className="rounded-xl border p-3" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
                            <p className="text-[10px] font-bold mb-2 truncate" style={{ color: "var(--color-ink-muted)" }}>{product.brand} {product.model_name}</p>
                            <ProductRelationshipGraph
                              productId={product.id}
                              productName={`${product.brand} ${product.model_name}`}
                              maxDepth={1}
                              compact={true}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* ── Wizard nudge ── */}
                  <div className="rounded-2xl p-6 border flex flex-col sm:flex-row items-center gap-5" style={{ borderColor: "rgba(249,115,22,0.2)", background: "rgba(249,115,22,0.05)" }}>
                    <div className="w-12 h-12 flex items-center justify-center rounded-2xl border flex-shrink-0" style={{ background: "rgba(249,115,22,0.1)", borderColor: "rgba(249,115,22,0.2)" }}>
                      <i className="ri-stack-line text-[var(--color-brand)] text-xl" />
                    </div>
                    <div className="flex-1 text-center sm:text-left">
                      <h3 className="text-sm font-bold text-[var(--color-ink-primary)] mb-1">Want personalised recommendations?</h3>
                      <p className="text-xs text-[var(--color-ink-secondary)] leading-relaxed">
                        The Component Wizard sizes every product to your actual setup — voltage, loads, sun hours, alternator type and more. It uses the same database but filters and ranks products for your specific system.
                      </p>
                    </div>
                    <button
                      onClick={() => navigate("/rigs")}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white bg-[var(--color-brand)] hover:bg-[var(--color-brand)]/90 transition-colors cursor-pointer whitespace-nowrap flex-shrink-0"
                    >
                      <i className="ri-stack-line" /> Launch Wizard <i className="ri-arrow-right-line" />
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </PageShell>
  );
}
