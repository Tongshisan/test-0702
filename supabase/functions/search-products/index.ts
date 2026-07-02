import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SearchInput {
  query: string;
  capabilities?: string[];
  must_have_capabilities?: string[];
  category?: string;
  region_code?: string;
  limit?: number;
  include_unverified?: boolean;
  existing_product_ids?: string[];
  system_voltage?: number;
}

function fuzzyScore(input: string, target: string): number {
  const inputLower = input.toLowerCase().trim();
  const targetLower = target.toLowerCase().trim();
  if (inputLower === targetLower) return 100;
  if (targetLower.includes(inputLower)) return 95;
  if (inputLower.includes(targetLower)) return 90;

  // Levenshtein distance
  const maxLen = Math.max(inputLower.length, targetLower.length);
  if (maxLen === 0) return 0;
  const matrix: number[][] = [];
  for (let i = 0; i <= targetLower.length; i++) matrix[i] = [i];
  for (let j = 0; j <= inputLower.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= targetLower.length; i++) {
    for (let j = 1; j <= inputLower.length; j++) {
      matrix[i][j] = targetLower.charAt(i - 1) === inputLower.charAt(j - 1)
        ? matrix[i - 1][j - 1]
        : Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
    }
  }
  const dist = matrix[targetLower.length][inputLower.length];
  return Math.round(((maxLen - dist) / maxLen) * 100);
}

function tokenize(str: string): string[] {
  return str.toLowerCase().split(/\s+/).filter((t) => t.length > 1);
}

function tokenOverlapScore(query: string, target: string): number {
  const qTokens = tokenize(query);
  const tTokens = tokenize(target);
  if (qTokens.length === 0 || tTokens.length === 0) return 0;
  const matches = qTokens.filter((qt) => tTokens.some((tt) => tt.includes(qt) || qt.includes(tt)));
  return Math.round((matches.length / qTokens.length) * 100);
}

async function buildProductResults(
  supabase: ReturnType<typeof createClient>,
  productRows: Array<Record<string, unknown>>,
): Promise<Array<Record<string, unknown>>> {
  if (productRows.length === 0) return [];
  const ids = productRows.map((p) => p.id as string);
  const { data: capsData } = await supabase.from("product_capabilities").select("product_id, capability").in("product_id", ids);
  const capsByProduct = new Map<string, string[]>();
  if (capsData) { for (const c of capsData) { const arr = capsByProduct.get(c.product_id) ?? []; arr.push(c.capability); capsByProduct.set(c.product_id, arr); } }
  const { data: specsData } = await supabase.from("product_specs").select("product_id, spec_key, spec_value, spec_text, unit").in("product_id", ids);
  const specsByProduct = new Map<string, Array<Record<string, unknown>>>();
  if (specsData) { for (const s of specsData) { const arr = specsByProduct.get(s.product_id) ?? []; arr.push({ spec_key: s.spec_key, spec_value: s.spec_value, spec_text: s.spec_text, unit: s.unit }); specsByProduct.set(s.product_id, arr); } }
  return productRows.map((p) => ({ ...p, capabilities: capsByProduct.get(p.id as string) ?? [], specs: specsByProduct.get(p.id as string) ?? [] }));
}

async function checkEcosystemCompat(supabase: ReturnType<typeof createClient>, productId: string, existingIds: string[]): Promise<Array<Record<string, unknown>>> {
  if (existingIds.length === 0) return [];
  const warnings: Array<Record<string, unknown>> = [];
  const { data: connections } = await supabase.from("product_connections").select("connection_type, product_b_id, notes, products!product_connections_product_b_id_fkey(brand, model_name)").eq("product_a_id", productId).in("product_b_id", existingIds);
  if (connections) { for (const conn of connections) { const product = (conn as unknown as Record<string, unknown>).products as Record<string, string> | undefined; warnings.push({ type: conn.connection_type, target_brand: product?.brand ?? "Unknown", target_model: product?.model_name ?? "Unknown", message: conn.notes ?? `${conn.connection_type.replace(/_/g, " ")} ${product?.brand ?? ""} ${product?.model_name ?? ""}`, severity: conn.connection_type === "not_compatible_with" ? "error" : "warn" }); } }
  const { data: reverseConnections } = await supabase.from("product_connections").select("connection_type, product_a_id, notes, products!product_connections_product_a_id_fkey(brand, model_name)").eq("product_b_id", productId).in("product_a_id", existingIds);
  if (reverseConnections) { for (const conn of reverseConnections) { const product = (conn as unknown as Record<string, unknown>).products as Record<string, string> | undefined; warnings.push({ type: conn.connection_type, target_brand: product?.brand ?? "Unknown", target_model: product?.model_name ?? "Unknown", message: conn.notes ?? `${conn.connection_type.replace(/_/g, " ")} ${product?.brand ?? ""} ${product?.model_name ?? ""}`, severity: conn.connection_type === "not_compatible_with" ? "error" : "warn" }); } }
  return warnings;
}

function capabilityToCategories(capability: string): string[] {
  switch (capability) {
    case "mppt_charging": return ["mppt_charger", "charge_controller", "dc_dc_charger", "inverter_charger"];
    case "dc_dc_charging": return ["dc_dc_charger"];
    case "ac_inversion": return ["inverter", "inverter_charger"];
    case "battery_storage": return ["battery"];
    case "solar_generation": return ["solar_panel"];
    case "monitoring": return ["monitoring"];
    case "portable_power_station": return ["portable_power_station"];
    case "ac_charging": return ["inverter_charger"];
    default: return [];
  }
}

/**
 * Check if a product's supported_system_voltages array includes the target voltage.
 * NULL or missing array means no restriction (solar panels, accessories, monitoring).
 * Empty array means explicitly incompatible (placeholder / uncurated).
 */
function voltageMatches(product: Record<string, unknown>, systemVoltage: number | undefined): boolean {
  if (!systemVoltage) return true;
  const cat = (product.category as string) ?? "";
  const voltageSensitive = new Set(["battery", "inverter", "mppt_charger", "charge_controller", "dc_dc_charger", "inverter_charger"]);
  if (!voltageSensitive.has(cat)) return true;

  const ssv = product.supported_system_voltages as number[] | null | undefined;
  if (ssv === null || ssv === undefined) return true; // no restriction
  if (ssv.length === 0) return false; // explicitly incompatible
  return ssv.includes(systemVoltage);
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseKey);
    const input: SearchInput = await req.json();
    const limit = Math.min(input.limit ?? 10, 50);
    const systemVoltage = input.system_voltage;

    // Keep query raw — no alias expansion, no spelling correction, no category inference from text.
    // Client-side filterProductsByQuery() handles all intelligent matching.
    const rawQuery = (input.query ?? "").toLowerCase().trim();
    const query = rawQuery;

    const results: Array<Record<string, unknown>> = [];
    let capabilityFilteredIds: Set<string> | null = null;

    if (input.capabilities && input.capabilities.length > 0) {
      const capIds = new Set<string>();
      const { data: capFilteredData } = await supabase.from("product_capabilities").select("product_id").in("capability", input.capabilities);
      if (capFilteredData) { for (const c of capFilteredData) capIds.add(c.product_id); }
      for (const cap of input.capabilities) {
        const fallbackCats = capabilityToCategories(cap);
        if (fallbackCats.length > 0) {
          const { data: catProducts } = await supabase.from("products").select("id").in("category", fallbackCats).eq("status", "approved");
          if (catProducts) { for (const p of catProducts) capIds.add(p.id); }
        }
      }
      capabilityFilteredIds = capIds;
      if (capIds.size === 0) {
        return new Response(JSON.stringify({ products: [], regional_variants: [], message: "No products match these capabilities" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }

    if (input.must_have_capabilities && input.must_have_capabilities.length > 0) {
      const { data: mustHaveData } = await supabase.from("product_capabilities").select("product_id, capability").in("capability", input.must_have_capabilities);
      if (mustHaveData) {
        const productCapCounts = new Map<string, number>();
        for (const c of mustHaveData) { productCapCounts.set(c.product_id, (productCapCounts.get(c.product_id) ?? 0) + 1); }
        const requiredCount = input.must_have_capabilities.length;
        const matchingIds = [...productCapCounts.entries()].filter(([, count]) => count >= requiredCount).map(([id]) => id);
        if (matchingIds.length > 0) {
          if (capabilityFilteredIds) { for (const id of [...capabilityFilteredIds]) { if (!matchingIds.includes(id)) capabilityFilteredIds.delete(id); } }
        } else {
          return new Response(JSON.stringify({ products: [], regional_variants: [], message: "No products match all required capabilities" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
      }
    }

    // Build base query — category ONLY comes from explicit frontend input.category, never inferred from query text
    let productQuery = supabase.from("products").select("id, brand, model_name, category, tier, price_aud, image_url, status, voltage_v, supported_system_voltages").eq("status", "approved").limit(limit * 3);
    if (input.category) productQuery = productQuery.eq("category", input.category);
    if (capabilityFilteredIds && capabilityFilteredIds.size > 0) productQuery = productQuery.in("id", [...capabilityFilteredIds]);

    // Token-based OR matching on brand and model_name — simple, predictable, no magic
    if (query.length >= 2) {
      const ors: string[] = [];
      ors.push(`brand.ilike.%${query}%`);
      ors.push(`model_name.ilike.%${query}%`);
      const tokens = query.split(/\s+/).filter((t) => t.length >= 2);
      for (const token of tokens) {
        ors.push(`brand.ilike.%${token}%`);
        ors.push(`model_name.ilike.%${token}%`);
      }
      productQuery = productQuery.or(ors.join(","));
    }

    const { data: products } = await productQuery;
    if (products && products.length > 0) {
      const enriched = await buildProductResults(supabase, products);
      for (const p of enriched) {
        if (!voltageMatches(p, systemVoltage)) continue;

        const brandScore = fuzzyScore(query, (p.brand as string) ?? "");
        const modelScore = fuzzyScore(query, (p.model_name as string) ?? "");
        const tokenScore = tokenOverlapScore(query, `${p.brand} ${p.model_name}`);
        const confidence = query.length >= 2 ? Math.max(brandScore, modelScore, tokenScore) : 80;

        let ecosystemWarnings: Array<Record<string, unknown>> | undefined;
        if (input.existing_product_ids && input.existing_product_ids.length > 0) {
          ecosystemWarnings = await checkEcosystemCompat(supabase, p.id as string, input.existing_product_ids);
        }
        results.push({
          product_id: p.id as string,
          brand: (p.brand as string) ?? "",
          model_name: (p.model_name as string) ?? "",
          category: (p.category as string) ?? "",
          image_url: (p.image_url as string) ?? null,
          supported_system_voltages: p.supported_system_voltages as number[] | null,
          confidence,
          match_type: confidence >= 80 ? "exact" : confidence >= 60 ? "strong" : "fuzzy",
          capabilities: (p.capabilities as string[]) ?? [],
          specs: (p.specs as Array<Record<string, unknown>>) ?? [],
          ecosystem_warnings: ecosystemWarnings,
        });
      }
    }

    // Spec text fallback — when brand/model don't match but spec text does
    if (results.length < limit && query.length >= 2) {
      const tokens = query.split(/\s+/).filter((t) => t.length >= 2);
      if (tokens.length > 0) {
        const { data: specMatches } = await supabase.from("product_specs").select("product_id, spec_key, spec_value, spec_text, products(id, brand, model_name, category, image_url, status, voltage_v, supported_system_voltages)").eq("products.status", "approved").or(tokens.map((t) => `spec_text.ilike.%${t}%`).join(",")).limit(limit - results.length);
        if (specMatches) {
          for (const s of specMatches) {
            const product = (s as unknown as Record<string, unknown>).products as Record<string, unknown>;
            if (!product || results.find((r) => r.product_id === product.id)) continue;
            if (capabilityFilteredIds && !capabilityFilteredIds.has(product.id as string)) continue;
            if (!voltageMatches(product, systemVoltage)) continue;

            const enriched = await buildProductResults(supabase, [product]);
            const p = enriched[0];
            if (!p) continue;
            results.push({
              product_id: p.id as string,
              brand: (p.brand as string) ?? "",
              model_name: (p.model_name as string) ?? "",
              category: (p.category as string) ?? "",
              image_url: (p.image_url as string) ?? null,
              supported_system_voltages: p.supported_system_voltages as number[] | null,
              confidence: 65,
              match_type: "spec",
              capabilities: (p.capabilities as string[]) ?? [],
              specs: (p.specs as Array<Record<string, unknown>>) ?? [],
            });
          }
        }
      }
    }

    // Ah exact-match fallback
    const ahMatch = query.match(/(\d+)\s*ah/i);
    if (ahMatch && results.length < limit) {
      const { data: specMatches } = await supabase.from("product_specs").select("product_id, spec_value, spec_key, products(id, brand, model_name, category, image_url, status, voltage_v, supported_system_voltages)").eq("spec_key", "capacity_ah").eq("spec_value", Number(ahMatch[1])).eq("products.status", "approved").limit(limit - results.length);
      if (specMatches) {
        for (const s of specMatches) {
          const product = (s as unknown as Record<string, unknown>).products as Record<string, unknown>;
          if (!product || results.find((r) => r.product_id === product.id)) continue;
          if (!voltageMatches(product, systemVoltage)) continue;

          const enriched = await buildProductResults(supabase, [product]);
          const p = enriched[0];
          if (!p) continue;
          results.push({
            product_id: p.id as string,
            brand: (p.brand as string) ?? "",
            model_name: (p.model_name as string) ?? "",
            category: (p.category as string) ?? "",
            image_url: (p.image_url as string) ?? null,
            supported_system_voltages: p.supported_system_voltages as number[] | null,
            confidence: 75,
            match_type: "spec",
            capabilities: (p.capabilities as string[]) ?? [],
            specs: (p.specs as Array<Record<string, unknown>>) ?? [],
          });
        }
      }
    }

    results.sort((a, b) => (b.confidence as number) - (a.confidence as number));
    const unique = results.filter((r, i, arr) => arr.findIndex((x) => x.product_id === r.product_id) === i);
    const exactMatches = unique.filter((r) => (r.confidence as number) >= 85);
    const strongMatches = unique.filter((r) => (r.confidence as number) >= 60 && (r.confidence as number) < 85);
    const fuzzyMatches = unique.filter((r) => (r.confidence as number) < 60);

    return new Response(JSON.stringify({
      query: input.query,
      total_found: unique.length,
      exact_matches: exactMatches.slice(0, limit),
      strong_matches: strongMatches.slice(0, limit - exactMatches.length),
      fuzzy_matches: fuzzyMatches.slice(0, Math.max(0, limit - exactMatches.length - strongMatches.length)),
      message: exactMatches.length > 0 ? `Found ${exactMatches.length} strong match${exactMatches.length > 1 ? "es" : ""}` : strongMatches.length > 0 ? `Found ${strongMatches.length} possible match${strongMatches.length > 1 ? "es" : ""}` : unique.length > 0 ? `Found ${unique.length} potential match${unique.length > 1 ? "es" : ""}` : "No matches found in database",
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
