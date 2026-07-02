import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface Product {
  id: string;
  brand: string;
  model_name: string;
  category: string;
  watt_peak_wp: number | null;
  voc_v: number | null;
  vmp_v: number | null;
  isc_a: number | null;
  imp_a: number | null;
  capacity_ah: number | null;
  voltage_v: number | null;
  max_pv_voltage_v: number | null;
  mppt_charge_current_a: number | null;
  continuous_watts: number | null;
  spec_source: string | null;
}

interface PhysicsResult {
  passed: boolean;
  failures: string[];
  warnings: string[];
  confidence: "high" | "medium" | "low" | "unverified";
}

function runPhysicsChecks(p: Product): PhysicsResult {
  const failures: string[] = [];
  const warnings: string[] = [];

  // ── Solar panel checks ──
  if (p.category === "solar_panel" && p.watt_peak_wp) {
    const wp = p.watt_peak_wp;

    // Vmp < 15V for panels > 50W is physically impossible
    if (p.vmp_v !== null && wp > 50 && p.vmp_v < 15) {
      failures.push(`Vmp ${p.vmp_v}V is impossibly low for a ${wp}W panel (must be ≥15V for panels >50W)`);
    }

    // Voc must be > Vmp
    if (p.voc_v !== null && p.vmp_v !== null && p.vmp_v > 0 && p.vmp_v >= p.voc_v) {
      failures.push(`Vmp (${p.vmp_v}V) cannot equal or exceed Voc (${p.voc_v}V)`);
    }

    // Isc must be > Imp
    if (p.isc_a !== null && p.imp_a !== null && p.imp_a >= p.isc_a) {
      failures.push(`Imp (${p.imp_a}A) cannot equal or exceed Isc (${p.isc_a}A)`);
    }

    // Power sanity: Vmp × Imp should be within 15% of Wp
    if (p.vmp_v !== null && p.imp_a !== null && p.vmp_v > 0 && p.imp_a > 0) {
      const calculatedWp = p.vmp_v * p.imp_a;
      const diff = Math.abs(calculatedWp - wp) / wp;
      if (diff > 0.15) {
        warnings.push(`Vmp×Imp=${calculatedWp.toFixed(0)}W but nameplate is ${wp}W (${(diff * 100).toFixed(0)}% discrepancy)`);
      }
    }

    // Voc implausibly low for 100W+ panel
    if (p.voc_v !== null && wp >= 100 && p.voc_v < 18) {
      failures.push(`Voc ${p.voc_v}V is implausibly low for a ${wp}W panel`);
    }
  }

  // ── MPPT checks ──
  if (p.category === "mppt_charger") {
    if (p.max_pv_voltage_v !== null && p.max_pv_voltage_v < 12) {
      failures.push(`MPPT max PV voltage ${p.max_pv_voltage_v}V is implausibly low`);
    }
    if (p.mppt_charge_current_a !== null && p.mppt_charge_current_a < 1) {
      failures.push(`MPPT charge current ${p.mppt_charge_current_a}A is implausibly low`);
    }
    if (p.mppt_charge_current_a !== null && p.mppt_charge_current_a > 200) {
      warnings.push(`MPPT charge current ${p.mppt_charge_current_a}A seems very high — verify`);
    }
  }

  // ── Battery checks ──
  if (p.category === "battery") {
    if (p.capacity_ah !== null && p.capacity_ah < 1) {
      failures.push(`Battery capacity ${p.capacity_ah}Ah is implausibly low`);
    }
    if (p.voltage_v !== null && ![6, 12, 24, 36, 48, 51.2, 52].includes(p.voltage_v)) {
      warnings.push(`Unusual battery voltage ${p.voltage_v}V — verify this is correct`);
    }
  }

  // ── Inverter checks ──
  if (p.category === "inverter") {
    if (p.continuous_watts !== null && p.continuous_watts < 50) {
      failures.push(`Inverter continuous watts ${p.continuous_watts}W is implausibly low`);
    }
  }

  const passed = failures.length === 0;
  const hasSpecs = (p.vmp_v || p.voc_v || p.capacity_ah || p.mppt_charge_current_a || p.continuous_watts);
  const confidence: PhysicsResult["confidence"] = !hasSpecs
    ? "unverified"
    : !p.spec_source || p.spec_source === "unknown"
    ? "low"
    : p.spec_source === "manufacturer_datasheet"
    ? "high"
    : "medium";

  return { passed, failures, warnings, confidence };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const body = await req.json().catch(() => ({}));
    const { product_id, batch_run = false, limit = 50 } = body;

    if (product_id) {
      // Single product check
      const { data: product, error } = await supabase
        .from("products")
        .select("id, brand, model_name, category, watt_peak_wp, voc_v, vmp_v, isc_a, imp_a, capacity_ah, voltage_v, max_pv_voltage_v, mppt_charge_current_a, continuous_watts, spec_source")
        .eq("id", product_id)
        .maybeSingle();

      if (error || !product) {
        return new Response(JSON.stringify({ error: "Product not found" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 404,
        });
      }

      const result = runPhysicsChecks(product as Product);

      // Update product
      await supabase
        .from("products")
        .update({ spec_physics_check_passed: result.passed })
        .eq("id", product_id);

      return new Response(JSON.stringify({ product_id, ...result }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (batch_run) {
      // Batch run across unverified products
      const { data: products, error } = await supabase
        .from("products")
        .select("id, brand, model_name, category, watt_peak_wp, voc_v, vmp_v, isc_a, imp_a, capacity_ah, voltage_v, max_pv_voltage_v, mppt_charge_current_a, continuous_watts, spec_source")
        .is("spec_physics_check_passed", null)
        .eq("status", "approved")
        .limit(limit);

      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
          status: 500,
        });
      }

      const results: Array<{ id: string; passed: boolean; failures: string[] }> = [];

      for (const product of (products ?? []) as Product[]) {
        const result = runPhysicsChecks(product);
        await supabase
          .from("products")
          .update({ spec_physics_check_passed: result.passed })
          .eq("id", product.id);
        results.push({ id: product.id, passed: result.passed, failures: result.failures });
      }

      return new Response(JSON.stringify({
        processed: results.length,
        passed: results.filter(r => r.passed).length,
        failed: results.filter(r => !r.passed).length,
        results,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Provide product_id or batch_run=true" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 400,
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
