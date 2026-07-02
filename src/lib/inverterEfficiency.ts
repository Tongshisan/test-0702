import { supabase } from "@/lib/supabase";

// ── Inverter efficiency constants ─────────────────────────────────────────
// Database average from products table (82 inverter products, 68 with data):
// Average efficiency_percent = 91.57%, Range: 88% → 97%
// The previous hardcoded 1.12 overhead assumed 89.3% efficiency.
// Using the DB average: 1 / 0.916 = ~1.092 overhead.
export const DB_AVERAGE_INVERTER_EFFICIENCY = 0.916;

/**
 * Async fetch: looks up efficiency_percent from the products table.
 * Returns null if no data found or fetch fails.
 */
export async function fetchInverterEfficiency(
  productId: string,
): Promise<number | null> {
  try {
    const { data } = await supabase
      .from("products")
      .select("efficiency_percent")
      .eq("id", productId)
      .maybeSingle();

    if (data?.efficiency_percent != null) {
      const pct = data.efficiency_percent as number;
      return Math.max(0.85, Math.min(0.98, pct / 100));
    }
  } catch {
    // Silent fallback — logging happens at call site if needed
  }
  return null;
}

/**
 * Convenience: get efficiency with async fallback to DB average.
 */
export async function getInverterEfficiency(productId: string): Promise<number> {
  const fetched = await fetchInverterEfficiency(productId);
  return fetched ?? DB_AVERAGE_INVERTER_EFFICIENCY;
}