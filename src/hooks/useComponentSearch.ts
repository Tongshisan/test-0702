import { useState, useEffect, useMemo, useCallback } from "react";
import { filterProductsByQuery } from "@/lib/productSearchFilter";
import { type ProductCapability, type ProductSpec } from "@/lib/productCapabilities";
import type { MonitoringConnectivity, PortSchema } from "@/lib/atomicComponents";

export interface ComponentResult {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  tier: string;
  price_aud: number | null;
  voltage_v: number | null;
  supported_system_voltages: number[] | null;
  capacity_ah: number | null;
  continuous_watts: number | null;
  peak_watts: number | null;
  max_pv_input_watts: number | null;
  mppt_charge_current_a: number | null;
  output_current_a: number | null;
  chemistry: string | null;
  warranty_years: number | null;
  image_url: string | null;
  notes: string | null;
  score?: number;
  max_discharge_current_a: number | null;
  max_charge_current_a: number | null;
  voc_v: number | null;
  isc_a: number | null;
  vmp_v: number | null;
  imp_a: number | null;
  watt_peak_wp: number | null;
  input_voltage_v: number | null;
  output_voltage_v: number | null;
  inverter_type: string | null;
  max_pv_voltage_v: number | null;
  battery_voltage_range: string | null;
  input_voltage_range_v: string | null;
  dual_battery_support: boolean | null;
  smart_alternator_compatible: boolean | null;
  series_allowed: boolean | null;
  max_parallel_strings: number | null;
  // ── Capability-based fields (camelCase from DB mapper) ─────────
  controllerType?: string | null;
  inverterType?: string | null;
  sharedNegative?: boolean | null;
  monitoringConnectivity?: MonitoringConnectivity | null;
  portSpec?: PortSchema | null;
  // ── Capability-based fields (snake_case from raw DB) ────────────
  controller_type?: string | null;
  shared_negative?: boolean | null;
  monitoring_connectivity?: MonitoringConnectivity | null;
  port_spec?: PortSchema | null;
  // ── Cycle life (battery longevity) ──────────────────────────
  cycle_life?: string | null;
  // ── Capability-based fields ──────────────────────────────────────
  capabilities: ProductCapability[];
  specs: ProductSpec[];
  ecosystemWarnings?: Array<{
    type: string;
    target_brand: string;
    target_model: string;
    message: string;
    severity: string;
  }>;
  // ── Spec verification fields ───────────────────────────────────
  spec_verified_at?: string | null;
  spec_physics_check_passed?: boolean | null;
  spec_source?: string | null;
  // User-config fields
  userQty?: number;
  // ── Canonical product (generational superseded) ───────────────
  canonical_product_id?: string | null;
  seriesCount?: number;
  parallelCount?: number;
  mounting?: string;
  tiltAngle?: number | null;
  azimuth?: number | null;
  wiring?: string;
  alternator?: boolean;
  hasCharger?: boolean;
  passthrough?: boolean;
  smartAlternator?: boolean;
  sourceSolarArrayIds?: string[];
  /** User-selected battery chemistry override */
  batteryChemistry?: string;
  /** Battery temperature behaviour profile */
  tempBehavior?: "standard" | "self_heating" | "semi_solid";
  /** Whether user has the required BT dongle for this device */
  hasDongle?: boolean;
  /** Manufacturer SKU / part number */
  sku: string | null;
  /** Regional or generational SKUs from product_regions table */
  regional_skus?: string[];
}

/**
 * Client-side product search hook.
 *
 * Filters the provided product list locally — no network calls, no edge functions,
 * no loading skeletons. Results are instant because everything runs in-memory.
 *
 * Usage:
 *   const { results, search, clear } = useComponentSearch(allProducts);
 *   search("Victron 100/30");
 */
export function useComponentSearch(products: ComponentResult[]) {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Tiny debounce so rapid keystrokes don't re-filter on every frame
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 80);
    return () => clearTimeout(t);
  }, [query]);

  const results = useMemo(() => {
    if (!debouncedQuery || debouncedQuery.length < 2) return [];
    return filterProductsByQuery(products, debouncedQuery);
  }, [products, debouncedQuery]);

  const search = useCallback((q: string) => {
    setQuery(q);
  }, []);

  const clear = useCallback(() => {
    setQuery("");
    setDebouncedQuery("");
  }, []);

  return {
    results,
    loading: false,
    error: null,
    search,
    clear,
  };
}