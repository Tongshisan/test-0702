import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const url = new URL(req.url);
    const country = url.searchParams.get("country")?.toUpperCase() ?? null;
    const region = url.searchParams.get("region")?.toUpperCase() ?? null;

    if (!country) {
      return new Response(JSON.stringify({ error: "country param required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let query = supabase
      .from("regional_sanitation_rules")
      .select("*")
      .eq("country_code", country);

    if (region) {
      // Try exact region match first, fall back to country-level
      const { data: regionData } = await supabase
        .from("regional_sanitation_rules")
        .select("*")
        .eq("country_code", country)
        .eq("region_code", region)
        .maybeSingle();

      if (regionData) {
        return new Response(JSON.stringify({ success: true, rule: regionData, scope: "region" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    // Fall back to country-level rule
    const { data: countryData } = await query.is("region_code", null).maybeSingle();

    if (countryData) {
      return new Response(JSON.stringify({ success: true, rule: countryData, scope: "country" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // No rule found — return a safe default
    return new Response(JSON.stringify({
      success: true,
      rule: null,
      scope: "none",
      message: `No sanitation rules found for ${country}${region ? `/${region}` : ""}. Always check with local authorities.`,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
