import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ApplianceSpec {
  id: string;
  label: string;
  brand: string;
  model: string;
  category: string;
  type: "dc" | "ac";
  setup_types: string[];
  watts: number;
  continuous_watts: number | null;
  peak_watts: number | null;
  load_cycle: number | null;
  hours_per_day: number | null;
  fuel_modes: Array<{
    fuel: string;
    watts: number;
    dutyCycle?: number;
    label?: string;
  }> | null;
  default_fuel_index: number | null;
  seasons: string[] | null;
  notes: string | null;
  priority: string | null;
  usage_mode: string | null;
  concurrent_group: string | null;
  cycle_count: number | null;
  cycle_duration_minutes: number | null;
  source: string | null;
  verified: boolean | null;
  grouping_name: string | null;
  seasonal_defaults: Record<string, { times_per_day: number; hours_per_use: number }> | null;
  times_per: string | null;
}

function snakeToCamel(obj: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase());
    result[camelKey] = value;
  }
  return result;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
  if (req.method !== "GET" && req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  try {
    const url = new URL(req.url);
    const rigType = url.searchParams.get("rig_type") ?? "";
    const type = url.searchParams.get("type") ?? null;
    const country = url.searchParams.get("country") ?? "";
    const limit = Math.min(parseInt(url.searchParams.get("limit") ?? "200", 10), 500);
    const offset = parseInt(url.searchParams.get("offset") ?? "0", 10);
    const category = url.searchParams.get("category") ?? null;
    const search = url.searchParams.get("search") ?? null;
    const verified = url.searchParams.get("verified") === "true" ? true : null;

    let query = supabase.from("appliance_specs").select("*", { count: "exact" });

    if (rigType) {
      query = query.contains("setup_types", [rigType]);
    }
    if (type) {
      query = query.eq("type", type);
    }
    if (category) {
      query = query.eq("category", category);
    }
    if (verified) {
      query = query.eq("verified", true);
    }
    if (search && search.trim()) {
      const q = `%${search.trim()}%`;
      query = query.or(
        `label.ilike.${q},brand.ilike.${q},model.ilike.${q},notes.ilike.${q}`
      );
    }

    query = query
      .order("verified", { ascending: false })
      .order("category", { ascending: true })
      .order("label", { ascending: true });

    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      console.error("Supabase error:", error);
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const transformed = (data ?? []).map((row) => {
      const camel = snakeToCamel(row);
      if (camel.fuelModes && Array.isArray(camel.fuelModes)) {
        camel.fuelModes = camel.fuelModes.map((fm: Record<string, unknown>) => snakeToCamel(fm));
      }
      return camel;
    });

    const grouped: Record<string, ApplianceSpec[]> = {};
    for (const appliance of transformed) {
      const cat = String(appliance.category ?? "Uncategorised");
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(appliance as ApplianceSpec);
    }

    return new Response(
      JSON.stringify({
        appliances: transformed,
        grouped,
        total: count ?? transformed.length,
        limit,
        offset,
        rigType,
        country,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (err) {
    console.error("Edge function error:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
