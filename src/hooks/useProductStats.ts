import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export interface BrandStat {
  brand: string;
  total: number;
  byCategory: Record<string, number>;
}

export interface ProductStats {
  total: number;
  byCategory: Record<string, number>;
  byBrand: BrandStat[];
  brandCount: number;
  loading: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  battery: "Batteries",
  inverter: "Inverters",
  solar_panel: "Solar Panels",
  mppt_charger: "MPPT Controllers",
  dc_dc_charger: "DC-DC Chargers",
  alternator_charger: "Alternator Chargers",
};

// Module-level cache so we only fetch once per session
let cachedStats: ProductStats | null = null;
let fetchPromise: Promise<ProductStats> | null = null;

async function fetchStats(): Promise<ProductStats> {
  const { data, error } = await supabase
    .from("products")
    .select("brand, category")
    .eq("status", "approved");

  if (error || !data) {
    return { total: 0, byCategory: {}, byBrand: [], brandCount: 0, loading: false };
  }

  const byCategory: Record<string, number> = {};
  const brandMap: Record<string, Record<string, number>> = {};

  for (const row of data) {
    // Category totals
    byCategory[row.category] = (byCategory[row.category] ?? 0) + 1;

    // Brand breakdown
    if (!brandMap[row.brand]) brandMap[row.brand] = {};
    brandMap[row.brand][row.category] = (brandMap[row.brand][row.category] ?? 0) + 1;
  }

  const byBrand: BrandStat[] = Object.entries(brandMap)
    .map(([brand, cats]) => ({
      brand,
      total: Object.values(cats).reduce((s, n) => s + n, 0),
      byCategory: cats,
    }))
    .sort((a, b) => b.total - a.total);

  return {
    total: data.length,
    byCategory,
    byBrand,
    brandCount: byBrand.length,
    loading: false,
  };
}

export function useProductStats(): ProductStats {
  const [stats, setStats] = useState<ProductStats>(
    cachedStats ?? { total: 0, byCategory: {}, byBrand: [], brandCount: 0, loading: true }
  );

  useEffect(() => {
    if (cachedStats) {
      setStats(cachedStats);
      return;
    }
    if (!fetchPromise) {
      fetchPromise = fetchStats().then((s) => {
        cachedStats = s;
        return s;
      });
    }
    fetchPromise.then((s) => setStats(s));
  }, []);

  return stats;
}

export { CATEGORY_LABELS };
