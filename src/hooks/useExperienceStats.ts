import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

export interface BrandExperienceStat {
  brand: string;
  count: number;
  avgRating: number;
  recommendPct: number;
  positiveCount: number;
  negativeCount: number;
  mixedCount: number;
}

export interface ProductExperienceStat {
  product_id: string;
  count: number;
  avgRating: number;
  recommendPct: number;
}

export interface ExperienceStats {
  byBrand: BrandExperienceStat[];
  byProduct: Record<string, ProductExperienceStat>;
  loading: boolean;
}

// Module-level cache
let cachedStats: ExperienceStats | null = null;
let fetchPromise: Promise<ExperienceStats> | null = null;

async function fetchExperienceStats(): Promise<ExperienceStats> {
  const { data, error } = await supabase
    .from("experience_reports")
    .select("brand, product_id, rating, would_recommend, experience_type")
    .eq("status", "approved");

  if (error || !data) {
    return { byBrand: [], byProduct: {}, loading: false };
  }

  // Brand aggregation
  const brandMap: Record<string, { ratings: number[]; recommends: number[]; pos: number; neg: number; mix: number }> = {};
  const productMap: Record<string, { ratings: number[]; recommends: number[] }> = {};

  for (const row of data) {
    // Brand
    if (!brandMap[row.brand]) brandMap[row.brand] = { ratings: [], recommends: [], pos: 0, neg: 0, mix: 0 };
    if (row.rating) brandMap[row.brand].ratings.push(row.rating);
    if (row.would_recommend !== null) brandMap[row.brand].recommends.push(row.would_recommend ? 1 : 0);
    if (row.experience_type === "positive") brandMap[row.brand].pos++;
    else if (row.experience_type === "negative") brandMap[row.brand].neg++;
    else brandMap[row.brand].mix++;

    // Product
    if (row.product_id) {
      if (!productMap[row.product_id]) productMap[row.product_id] = { ratings: [], recommends: [] };
      if (row.rating) productMap[row.product_id].ratings.push(row.rating);
      if (row.would_recommend !== null) productMap[row.product_id].recommends.push(row.would_recommend ? 1 : 0);
    }
  }

  const byBrand: BrandExperienceStat[] = Object.entries(brandMap)
    .map(([brand, d]) => ({
      brand,
      count: d.ratings.length + (d.pos + d.neg + d.mix - d.ratings.length > 0 ? d.pos + d.neg + d.mix - d.ratings.length : 0),
      avgRating: d.ratings.length > 0 ? d.ratings.reduce((s, r) => s + r, 0) / d.ratings.length : 0,
      recommendPct: d.recommends.length > 0 ? (d.recommends.reduce((s, r) => s + r, 0) / d.recommends.length) * 100 : 0,
      positiveCount: d.pos,
      negativeCount: d.neg,
      mixedCount: d.mix,
    }))
    .sort((a, b) => b.count - a.count);

  const byProduct: Record<string, ProductExperienceStat> = {};
  for (const [product_id, d] of Object.entries(productMap)) {
    byProduct[product_id] = {
      product_id,
      count: d.ratings.length,
      avgRating: d.ratings.length > 0 ? d.ratings.reduce((s, r) => s + r, 0) / d.ratings.length : 0,
      recommendPct: d.recommends.length > 0 ? (d.recommends.reduce((s, r) => s + r, 0) / d.recommends.length) * 100 : 0,
    };
  }

  return { byBrand, byProduct, loading: false };
}

export function useExperienceStats(): ExperienceStats {
  const [stats, setStats] = useState<ExperienceStats>(
    cachedStats ?? { byBrand: [], byProduct: {}, loading: true }
  );

  useEffect(() => {
    if (cachedStats) { setStats(cachedStats); return; }
    if (!fetchPromise) {
      fetchPromise = fetchExperienceStats().then((s) => { cachedStats = s; return s; });
    }
    fetchPromise.then((s) => setStats(s));
  }, []);

  return stats;
}
