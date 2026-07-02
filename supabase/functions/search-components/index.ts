import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { query, category, systemVoltage, limit = 10 } = await req.json();
    if (!query || query.length < 2) {
      return new Response(JSON.stringify({ results: [] }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""
    );

    const q = query.toLowerCase().trim();
    const words = q.split(/\s+/).filter((w) => w.length > 1);

    // Build text search OR conditions
    const orConditions: string[] = [];
    if (words.length > 0) {
      const textOr = words.map((w) => `brand.ilike.%${w}%,model_name.ilike.%${w}%`).join(",");
      orConditions.push(textOr);
    }

    let dbQuery = supabase
      .from("products")
      .select(
        "id, brand, model_name, category, tier, price_aud, voltage_v, capacity_ah, continuous_watts, peak_watts, " +
        "max_pv_input_watts, mppt_charge_current_a, output_current_a, chemistry, warranty_years, " +
        "max_discharge_current_a, max_charge_current_a, voc_v, isc_a, vmp_v, imp_a, watt_peak_wp, " +
        "input_voltage_v, output_voltage_v, inverter_type, max_pv_voltage_v, battery_voltage_range, " +
        "input_voltage_range_v, dual_battery_support, smart_alternator_compatible, series_allowed, " +
        "max_parallel_strings, image_url, notes"
      )
      .eq("status", "approved")
      .limit(Math.min(limit, 100));

    if (category) dbQuery = dbQuery.eq("category", category);

    if (orConditions.length > 0) {
      dbQuery = dbQuery.or(orConditions.join(","));
    }

    const { data, error } = await dbQuery;
    if (error) throw error;

    let results = data ?? [];

    // ── Fuzzy fallback: if exact search returned few results, use pg_trgm similarity ──
    if (results.length < 3 && words.length > 0) {
      const fuzzyOr = words.map((w) => `brand %> ${w}, model_name %> ${w}`).join(",");
      const { data: fuzzyData } = await supabase
        .from("products")
        .select(
          "id, brand, model_name, category, tier, price_aud, voltage_v, capacity_ah, continuous_watts, peak_watts, " +
          "max_pv_input_watts, mppt_charge_current_a, output_current_a, chemistry, warranty_years, " +
          "max_discharge_current_a, max_charge_current_a, voc_v, isc_a, vmp_v, imp_a, watt_peak_wp, " +
          "input_voltage_v, output_voltage_v, inverter_type, max_pv_voltage_v, battery_voltage_range, " +
          "input_voltage_range_v, dual_battery_support, smart_alternator_compatible, series_allowed, " +
          "max_parallel_strings, image_url, notes"
        )
        .eq("status", "approved")
        .or(fuzzyOr)
        .order("brand", { ascending: true })
        .limit(Math.min(limit, 50));

      if (fuzzyData && fuzzyData.length > 0) {
        // Merge fuzzy results, preferring exact matches, dedup by id
        const seen = new Set(results.map((r) => r.id));
        for (const item of fuzzyData) {
          if (!seen.has(item.id)) {
            results.push(item);
            seen.add(item.id);
          }
        }
      }
    }

    // ── Post-filter by voltage ──
    const voltageSensitiveCategories = new Set([
      "battery", "inverter", "mppt_charger", "charge_controller", "dcdc_charger"
    ]);
    if (systemVoltage && category && voltageSensitiveCategories.has(category)) {
      results = results.filter((item) => {
        return item.voltage_v === null || item.voltage_v === systemVoltage;
      });
    }

    // Score and rank results
    const scored = results.map((item) => {
      let score = 0;
      const brandLower = (item.brand ?? "").toLowerCase();
      const modelLower = (item.model_name ?? "").toLowerCase();
      words.forEach((w) => {
        if (brandLower.includes(w)) score += 3;
        if (modelLower.includes(w)) score += 2;
        if (brandLower.startsWith(w)) score += 2;
        if (modelLower.startsWith(w)) score += 1;
      });
      return { ...item, score };
    }).sort((a, b) => b.score - a.score);

    return new Response(JSON.stringify({ results: scored }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
