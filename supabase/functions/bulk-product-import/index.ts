import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const VALID_CATEGORIES = [
  "battery", "inverter", "solar_panel", "mppt_charger",
  "dc_dc_charger", "alternator_charger", "monitoring", "accessory",
];

const VALID_TIERS = ["premium", "mid", "budget"];

interface ImportProduct {
  brand: string;
  model_name: string;
  category: string;
  [key: string]: unknown;
}

interface ImportResult {
  inserted: number;
  updated: number;
  skipped: number;
  errors: Array<{ index: number; reason: string; product?: string }>;
  durationMs: number;
}

/** Parse "3000+" or "4000 cycles" into integer for cycle_life_min */
function parseCycleLifeMin(raw: unknown): number | null {
  if (raw === undefined || raw === null) return null;
  const str = String(raw).trim();
  const match = str.match(/(\d+)/);
  if (match) {
    const n = parseInt(match[1], 10);
    if (!Number.isNaN(n)) return n;
  }
  return null;
}

function validateProduct(p: ImportProduct, idx: number): { valid: boolean; error?: string; cleaned?: Record<string, unknown> } {
  if (!p.brand || typeof p.brand !== "string" || p.brand.trim().length < 1) {
    return { valid: false, error: "Missing or invalid 'brand'" };
  }
  if (!p.model_name || typeof p.model_name !== "string" || p.model_name.trim().length < 1) {
    return { valid: false, error: "Missing or invalid 'model_name'" };
  }
  const cat = (p.category as string)?.toLowerCase().trim() ?? "";
  if (!VALID_CATEGORIES.includes(cat)) {
    return { valid: false, error: `Invalid category '${p.category}'. Must be one of: ${VALID_CATEGORIES.join(", ")}` };
  }

  const brand = p.brand.trim();
  const model = p.model_name.trim();

  // Build cleaned payload
  const cleaned: Record<string, unknown> = {
    brand,
    model_name: model,
    category: cat,
    status: "approved",
    updated_at: new Date().toISOString(),
  };

  // Optional fields with type coercion
  const numFields = [
    "price_aud", "capacity_ah", "voltage_v", "dod_percent",
    "max_charge_current_a", "max_discharge_current_a", "weight_kg",
    "continuous_watts", "peak_watts", "input_voltage_v", "output_voltage_v",
    "efficiency_percent", "watt_peak_wp", "voc_v", "vmp_v", "isc_a", "imp_a",
    "panel_efficiency_percent", "max_pv_input_watts", "max_pv_voltage_v",
    "mppt_charge_current_a", "output_current_a", "warranty_years",
    "cycle_life_min", "max_parallel_strings", "max_continuous_discharge_a",
  ];
  for (const f of numFields) {
    const v = p[f];
    if (v !== undefined && v !== null && v !== "") {
      const n = Number(v);
      if (!Number.isNaN(n)) cleaned[f] = n;
    }
  }

  const boolFields = [
    "bms_included", "bluetooth_monitoring", "shore_power_input", "power_assist",
    "dual_battery_support", "smart_alternator_compatible", "series_allowed",
    "has_built_in_controller", "is_dual_mppt_dcdc", "community_verified",
  ];
  for (const f of boolFields) {
    if (p[f] !== undefined && p[f] !== null) {
      cleaned[f] = Boolean(p[f]);
    }
  }

  const textFields = [
    "tier", "chemistry", "cycle_life", "inverter_type", "panel_type",
    "dimensions_mm", "battery_voltage_range", "mppt_algorithm",
    "input_voltage_range_v", "charger_type", "notes", "affiliate_url",
    "manual_url", "spec_source_url", "image_url",
  ];
  for (const f of textFields) {
    if (p[f] !== undefined && p[f] !== null && String(p[f]).trim() !== "") {
      cleaned[f] = String(p[f]).trim();
    }
  }

  // Tier default
  if (!cleaned.tier || !VALID_TIERS.includes(String(cleaned.tier))) {
    cleaned.tier = "mid";
  }

  // Pros array
  if (p.pros !== undefined && p.pros !== null) {
    if (Array.isArray(p.pros)) {
      cleaned.pros = p.pros.filter((x) => typeof x === "string" && x.trim()).map((x) => String(x).trim());
    } else if (typeof p.pros === "string") {
      cleaned.pros = p.pros.split(",").map((s) => s.trim()).filter(Boolean);
    }
  }

  // Connectivity array
  if (p.connectivity !== undefined && p.connectivity !== null) {
    if (Array.isArray(p.connectivity)) {
      cleaned.connectivity = p.connectivity.filter((x) => typeof x === "string").map(String);
    }
  }

  // Derive cycle_life_min from cycle_life string if present and not explicitly provided
  if (cleaned.cycle_life && !cleaned.cycle_life_min) {
    const parsed = parseCycleLifeMin(cleaned.cycle_life);
    if (parsed !== null) {
      cleaned.cycle_life_min = parsed;
    }
  }

  return { valid: true, cleaned };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json();
    const products: ImportProduct[] = body.products ?? [];
    const dryRun = Boolean(body.dryRun);
    const triggeredBy = body.triggeredBy ?? "bulk-import-api";

    if (!Array.isArray(products) || products.length === 0) {
      return new Response(
        JSON.stringify({ success: false, error: "'products' must be a non-empty array" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const start = Date.now();
    const result: ImportResult = { inserted: 0, updated: 0, skipped: 0, errors: [], durationMs: 0 };
    const toUpsert: Record<string, unknown>[] = [];

    for (let i = 0; i < products.length; i++) {
      const validation = validateProduct(products[i], i);
      if (!validation.valid) {
        result.errors.push({
          index: i,
          reason: validation.error ?? "Unknown validation error",
          product: `${products[i].brand ?? "?"} ${products[i].model_name ?? "?"}`,
        });
        result.skipped++;
        continue;
      }
      toUpsert.push(validation.cleaned!);
    }

    if (!dryRun && toUpsert.length > 0) {
      // Upsert in batches of 50
      const BATCH = 50;
      for (let i = 0; i < toUpsert.length; i += BATCH) {
        const batch = toUpsert.slice(i, i + BATCH);
        const { data, error } = await supabase
          .from("products")
          .upsert(batch, { onConflict: "brand,model_name,category", ignoreDuplicates: false })
          .select("brand,model_name,created_at");

        if (error) {
          // Detect missing unique constraint
          if (error.message?.includes("no unique or exclusion constraint")) {
            const msg = "Database schema error: the unique constraint on (brand, model_name, category) is missing. Please run: ALTER TABLE products ADD CONSTRAINT products_brand_model_category_unique UNIQUE (brand, model_name, category);";
            result.errors.push({ index: i, reason: msg });
          } else {
            result.errors.push({ index: i, reason: `Batch upsert failed: ${error.message}` });
          }
          result.skipped += batch.length;
          continue;
        }

        if (data) {
          for (const row of data) {
            const createdAt = row.created_at ? new Date(row.created_at).getTime() : 0;
            const now = Date.now();
            if (now - createdAt < 5000) {
              result.inserted++;
            } else {
              result.updated++;
            }
          }
        }
      }
    }

    result.durationMs = Date.now() - start;

    // Log to seed_audit_log
    if (!dryRun) {
      try {
        await supabase.from("seed_audit_log").insert({
          triggered_by: triggeredBy,
          mode: "bulk_product_import",
          inserted: result.inserted,
          updated: result.updated,
          skipped: result.skipped,
          errors: result.errors,
          duration_ms: result.durationMs,
          notes: `Bulk import: ${products.length} received, ${toUpsert.length} valid, ${result.inserted} inserted, ${result.updated} updated`,
        });
      } catch {
        // Non-blocking
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        dryRun,
        totalReceived: products.length,
        validCount: toUpsert.length,
        ...result,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("bulk-product-import error:", err);
    return new Response(
      JSON.stringify({ success: false, error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
