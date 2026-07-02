import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { q, lat, lng, type, free_only, solar_min, signal_min, limit = 50, offset = 0 } = await req.json();
    const url = Deno.env.get("SUPABASE_URL")!;
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(url, key, { auth: { persistSession: false } });

    let query = supabase
      .from("campsites")
      .select("*, campsite_photos!left(count)", { count: "exact" })
      .limit(Math.min(limit, 100));

    // Text search
    if (q && q.trim().length >= 2) {
      const searchTerm = q.trim().toLowerCase();
      query = query.or(`name.ilike.%${searchTerm}%,address.ilike.%${searchTerm}%,state_region.ilike.%${searchTerm}%`);
    }

    // Filters
    if (type && type !== "all") query = query.eq("type", type);
    if (free_only) query = query.eq("is_free", true);
    if (solar_min) query = query.gte("solar_score", solar_min);
    if (signal_min) query = query.gte("avg_signal_bars", signal_min);

    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) throw error;

    let results = (data ?? []).map((r: Record<string, unknown>) => ({
      ...r,
      photo_count: (r.campsite_photos as Array<{ count: number }>)?.[0]?.count ?? 0,
    }));

    let fuzzyUsed = false;

    // ── Fuzzy fallback with pg_trgm ───────────────────────────────────────
    if (q && q.trim().length >= 3 && results.length < 3) {
      fuzzyUsed = true;
      const searchTerm = q.trim().toLowerCase();
      const fuzzyPatterns = [
        `name.%${searchTerm}`,
        `address.%${searchTerm}`,
        `state_region.%${searchTerm}`,
      ];

      let fuzzyQuery = supabase
        .from("campsites")
        .select("*, campsite_photos!left(count)", { count: "exact" })
        .or(fuzzyPatterns.join(","))
        .limit(Math.min(limit, 50));

      if (type && type !== "all") fuzzyQuery = fuzzyQuery.eq("type", type);
      if (free_only) fuzzyQuery = fuzzyQuery.eq("is_free", true);
      if (solar_min) fuzzyQuery = fuzzyQuery.gte("solar_score", solar_min);
      if (signal_min) fuzzyQuery = fuzzyQuery.gte("avg_signal_bars", signal_min);

      const { data: fuzzyData } = await fuzzyQuery;

      if (fuzzyData && fuzzyData.length > 0) {
        const seen = new Set(results.map((r: { id: string }) => r.id));
        for (const fr of fuzzyData) {
          if (!seen.has(fr.id)) {
            results.push({
              ...fr,
              photo_count: (fr.campsite_photos as Array<{ count: number }>)?.[0]?.count ?? 0,
            });
            seen.add(fr.id);
          }
        }
      }
    }

    return new Response(
      JSON.stringify({ results, total: count ?? 0, fuzzy: fuzzyUsed }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(
      JSON.stringify({ error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});