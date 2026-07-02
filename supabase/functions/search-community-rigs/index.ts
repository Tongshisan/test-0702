import { createClient } from "npm:@supabase/supabase-js@2.39.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, api-key, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface SearchInput {
  query: string;
  system_type?: string;
  voltage?: number;
  limit?: number;
}

function relevanceScore(row: Record<string, unknown>, query: string): number {
  const q = query.toLowerCase();
  let score = 0;
  const name = ((row.display_name as string) ?? "").toLowerCase();
  const sysType = ((row.system_type as string) ?? "").toLowerCase();
  const tags = (row.tags as string[]) ?? [];
  const snapshot = row.system_snapshot as Record<string, unknown> | null;

  if (name.includes(q)) score += 40;
  const qWords = q.split(/\s+/).filter(w => w.length > 1);
  for (const w of qWords) {
    if (name.includes(w)) score += 12;
    if (sysType.includes(w)) score += 8;
    if (tags.some(t => t.toLowerCase().includes(w))) score += 6;
  }

  // Boost for snapshot data matches
  if (snapshot) {
    const snapText = JSON.stringify(snapshot).toLowerCase();
    for (const w of qWords) {
      if (snapText.includes(w)) score += 4;
    }
  }

  // Popularity boost
  score += Math.min(10, ((row.view_count as number) ?? 0) / 100);
  score += Math.min(5, ((row.upvotes as number) ?? 0) / 5);

  return score;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseKey);

    const input: SearchInput = await req.json();
    const query = (input.query ?? "").trim();
    const limit = Math.min(input.limit ?? 6, 15);

    let rigsQuery = supabase
      .from("community_rigs")
      .select("id, user_id, display_name, system_type, voltage, system_snapshot, location_snapshot, tags, total_cost_aud, upvotes, view_count, is_verified, published_at")
      .eq("is_verified", true)
      .limit(50);

    if (input.system_type) rigsQuery = rigsQuery.eq("system_type", input.system_type);
    if (input.voltage) rigsQuery = rigsQuery.eq("voltage", input.voltage);

    if (query.length >= 2) {
      const qWords = query.split(/\s+/).filter(w => w.length >= 2);
      if (qWords.length > 0) {
        const ors = qWords.map(w => `display_name.ilike.%${w}%`);
        rigsQuery = rigsQuery.or(ors.join(","));
      }
    }

    const { data: rows, error } = await rigsQuery;
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = (rows ?? []).map(r => {
      const snapshot = r.system_snapshot as Record<string, unknown> | null;
      let batteryAh = 0;
      let solarW = 0;
      let batteryChem = "";
      if (snapshot?.battery) {
        const batt = snapshot.battery as Record<string, unknown>;
        batteryAh = (batt.totalAh as number) ?? 0;
        batteryChem = (batt.chemistry as string) ?? "";
      }
      if (snapshot?.solar) {
        const sol = snapshot.solar as Record<string, unknown>;
        solarW = (sol.totalW as number) ?? 0;
      }

      return {
        id: r.id,
        display_name: r.display_name,
        system_type: r.system_type,
        voltage: r.voltage,
        battery: batteryAh > 0 ? `${batteryAh}Ah ${batteryChem}` : null,
        solar: solarW > 0 ? `${solarW}W` : null,
        tags: r.tags,
        total_cost_aud: r.total_cost_aud,
        upvotes: r.upvotes ?? 0,
        view_count: r.view_count ?? 0,
        is_verified: r.is_verified,
        relevance: relevanceScore(r, query),
      };
    });

    results.sort((a, b) => b.relevance - a.relevance);

    return new Response(JSON.stringify({
      results: results.slice(0, limit),
      total: results.length,
      query,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
