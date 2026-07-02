import { useState, useEffect } from "react";

export interface DBProduct {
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
  series_allowed: boolean | null;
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
  has_built_in_controller: boolean | null;
  max_pv_input_watts: number | null;
  max_pv_voltage_v: number | null;
  mppt_charge_current_a: number | null;
  battery_voltage_range: string | null;
  mppt_algorithm: string | null;
  input_voltage_range_v: string | null;
  output_current_a: number | null;
  dual_battery_support: boolean | null;
  smart_alternator_compatible: boolean | null;
  charger_type: string | null;
  is_dual_mppt_dcdc: boolean | null;
  built_in_mppt_current_a: number | null;
  built_in_mppt_max_pv_v: number | null;
  warranty_years: number | null;
  connectivity: string[] | null;
  image_url: string | null;
  regional?: {
    availableRegions: string[];
    regionalSku: string | null;
    priceMin: number | null;
    priceMax: number | null;
    currency: string | null;
    priceUpdatedAt: string | null;
  };
}

interface UseProductsResult {
  products: DBProduct[];
  loading: boolean;
  error: boolean;
  hasDbProducts: boolean;
}

export function useProducts(category: string): UseProductsResult {
  const [products, setProducts] = useState<DBProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);

    const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL as string;
    const supabaseKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY as string;
    const url = `${supabaseUrl}/rest/v1/products?category=eq.${encodeURIComponent(category)}&status=eq.approved&order=brand.asc&select=*`;

    fetch(url, {
      signal: controller.signal,
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`,
        "Content-Type": "application/json",
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: DBProduct[]) => {
        if (controller.signal.aborted) return;
        setProducts(data ?? []);
        setLoading(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        console.error("useProducts: fetch error:", err);
        setError(true);
        setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [category]);

  return { products, loading, error, hasDbProducts: products.length > 0 };
}