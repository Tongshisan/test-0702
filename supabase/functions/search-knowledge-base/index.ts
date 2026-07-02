import { createClient } from "npm:@supabase/supabase-js@2.39.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, api-key, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface SearchInput {
  query: string;
  category?: string;
  component_type?: string;
  tags?: string[];
  limit?: number;
}

function relevanceScore(row: Record<string, unknown>, query: string): number {
  const q = query.toLowerCase();
  let score = 0;
  const title = ((row.title as string) ?? "").toLowerCase();
  const problem = ((row.problem as string) ?? "").toLowerCase();
  const solution = ((row.solution as string) ?? "").toLowerCase();
  const category = ((row.category as string) ?? "").toLowerCase();
  const tags = (row.tags as string[]) ?? [];

  // Title match is strongest signal
  if (title.includes(q)) score += 50;
  const qWords = q.split(/\s+/).filter(w => w.length > 1);
  for (const w of qWords) {
    if (title.includes(w)) score += 15;
    if (problem.includes(w)) score += 10;
    if (solution.includes(w)) score += 8;
    if (category.includes(w)) score += 5;
    if (tags.some(t => t.toLowerCase().includes(w))) score += 6;
  }
  
  // Partial word overlap bonus
  for (const w of qWords) {
    const wLower = w.toLowerCase();
    if (title.split(/\s+/).some(tw => tw.startsWith(wLower) || wLower.startsWith(tw))) score += 5;
  }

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
    const limit = Math.min(input.limit ?? 8, 20);

    if (!query) {
      return new Response(JSON.stringify({ results: [], total: 0 }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let kbQuery = supabase
      .from("knowledge_base")
      .select("id, title, problem, solution, category, tags, component_type, difficulty, region, helpful_count, view_count, created_at")
      .eq("is_published", true)
      .limit(50);

    if (input.category) kbQuery = kbQuery.eq("category", input.category);
    if (input.component_type) kbQuery = kbQuery.eq("component_type", input.component_type);

    // ILIKE search on title and problem
    const qWords = query.split(/\s+/).filter(w => w.length >= 2);
    if (qWords.length > 0) {
      const orClauses = qWords.map(w => `title.ilike.%${w}%,problem.ilike.%${w}%`).join(",");
      kbQuery = kbQuery.or(orClauses);
    }

    const { data: rows, error } = await kbQuery;
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!rows || rows.length === 0) {
      // Try broader search if no results
      const { data: fallbackRows } = await supabase
        .from("knowledge_base")
        .select("id, title, problem, solution, category, tags, component_type, difficulty, region, helpful_count, view_count, created_at")
        .eq("is_published", true)
        .or(`title.ilike.%${qWords[0]}%,problem.ilike.%${qWords[0]}%,solution.ilike.%${qWords[0]}%`)
        .limit(limit);

      const results = (fallbackRows ?? []).map(r => ({
        id: r.id,
        title: r.title,
        problem_preview: ((r.problem as string) ?? "").slice(0, 200),
        solution_preview: ((r.solution as string) ?? "").slice(0, 300),
        category: r.category,
        tags: r.tags,
        component_type: r.component_type,
        difficulty: r.difficulty,
        region: r.region,
        helpful_count: r.helpful_count ?? 0,
        view_count: r.view_count ?? 0,
        relevance: relevanceScore(r, query),
      })).sort((a, b) => b.relevance - a.relevance);

      return new Response(JSON.stringify({ results, total: results.length, query }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = rows.map(r => ({
      id: r.id,
      title: r.title,
      problem_preview: ((r.problem as string) ?? "").slice(0, 200),
      solution_preview: ((r.solution as string) ?? "").slice(0, 300),
      category: r.category,
      tags: r.tags,
      component_type: r.component_type,
      difficulty: r.difficulty,
      region: r.region,
      helpful_count: r.helpful_count ?? 0,
      view_count: r.view_count ?? 0,
      relevance: relevanceScore(r, query),
    }));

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
