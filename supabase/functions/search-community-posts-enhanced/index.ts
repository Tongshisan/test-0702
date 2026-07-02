import { createClient } from "npm:@supabase/supabase-js@2.39.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, api-key, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface SearchInput {
  query: string;
  tags?: string[];
  system_type?: string;
  voltage?: number;
  limit?: number;
}

function relevanceScore(row: Record<string, unknown>, query: string): number {
  const q = query.toLowerCase();
  let score = 0;
  const title = ((row.title as string) ?? "").toLowerCase();
  const body = ((row.body as string) ?? "").toLowerCase();
  const tags = (row.tags as string[]) ?? [];

  if (title.includes(q)) score += 45;
  const qWords = q.split(/\s+/).filter(w => w.length > 1);
  for (const w of qWords) {
    if (title.includes(w)) score += 14;
    if (body.slice(0, 500).includes(w)) score += 10;
    if (tags.some(t => t.toLowerCase().includes(w))) score += 6;
  }

  // Engagement boost
  score += Math.min(8, ((row.comment_count as number) ?? 0) / 2);
  const reactions = row.reaction_counts as Record<string, number> | null;
  if (reactions) {
    const total = Object.values(reactions).reduce((s, v) => s + v, 0);
    score += Math.min(5, total / 5);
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
    const limit = Math.min(input.limit ?? 8, 15);

    let postsQuery = supabase
      .from("community_posts")
      .select("id, title, body, post_type, tags, system_type, voltage, chemistry, reaction_counts, comment_count, view_count, created_at")
      .eq("is_published", true)
      .limit(40);

    if (input.system_type) postsQuery = postsQuery.eq("system_type", input.system_type);
    if (input.voltage) postsQuery = postsQuery.eq("voltage", input.voltage);
    if (input.tags && input.tags.length > 0) {
      postsQuery = postsQuery.contains("tags", input.tags);
    }

    if (query.length >= 2) {
      const qWords = query.split(/\s+/).filter(w => w.length >= 2);
      if (qWords.length > 0) {
        const ors = qWords.map(w => `title.ilike.%${w}%`);
        postsQuery = postsQuery.or(ors.join(","));
      }
    }

    const { data: rows, error } = await postsQuery;
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const results = (rows ?? []).map(r => ({
      id: r.id,
      title: r.title,
      body_preview: ((r.body as string) ?? "").slice(0, 250),
      post_type: r.post_type,
      tags: r.tags,
      system_type: r.system_type,
      voltage: r.voltage,
      chemistry: r.chemistry,
      comment_count: r.comment_count ?? 0,
      reaction_counts: r.reaction_counts,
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
