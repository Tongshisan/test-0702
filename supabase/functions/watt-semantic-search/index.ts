import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";
import { createClient } from "npm:@supabase/supabase-js@2.39.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, api-key, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CANDIDATE_LIMIT = 30;
const RANKED_LIMIT = 12;

interface IndexResult {
  source_type: string; source_id: string; title: string; content: string;
  category: string | null; tags: string[] | null; brand: string | null;
  popularity: number; rank: number;
}

interface RankedResult extends IndexResult {
  semantic_score: number; relevance_reason: string;
}

async function rerankWithClaude(client: Anthropic, query: string, candidates: IndexResult[]): Promise<RankedResult[]> {
  if (candidates.length === 0) return [];
  const compactCandidates = candidates.map((c, i) => ({ idx: i, type: c.source_type, title: c.title, preview: c.content.slice(0, 250), category: c.category, brand: c.brand, tags: c.tags?.slice(0, 5) ?? [] }));
  const prompt = `Rate relevance of each result to query: "${query}". Respond with JSON array: [{"idx":0,"score":85,"reason":"direct answer"},...]`;
  try {
    const msg = await client.messages.create({ model: CLAUDE_MODEL, max_tokens: 800, messages: [{ role: "user", content: `Candidates:\n${JSON.stringify(compactCandidates)}\n\nQuery: "${query}"\n\nRate each candidate:` }], system: prompt });
    const content = msg.content[0];
    if (content.type !== "text") throw new Error("Unexpected response");
    const cleaned = content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const ratings = JSON.parse(cleaned) as Array<{ idx: number; score: number; reason: string }>;
    return candidates.map((c, i) => {
      const rating = ratings.find(r => r.idx === i);
      return { ...c, semantic_score: rating?.score ?? 0, relevance_reason: rating?.reason ?? "matched keywords" };
    }).sort((a, b) => b.semantic_score - a.semantic_score);
  } catch (err) {
    return candidates.map(c => ({ ...c, semantic_score: Math.round(c.rank * 100), relevance_reason: "text match (no AI rerank)" })).sort((a, b) => b.semantic_score - a.semantic_score);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json();
    const { query, limit = RANKED_LIMIT, voltage, useAiRerank = true } = body;
    if (!query || query.trim().length < 3) return new Response(JSON.stringify({ results: [], total: 0 }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const sb = createClient(supabaseUrl, supabaseKey);
    const searchQuery = query.trim().split(/\s+/).slice(0, 8).join(" & ");
    const { data: candidates, error: searchErr } = await sb.rpc("search_watt_index", { search_query: searchQuery, search_voltage: voltage || null, search_limit: CANDIDATE_LIMIT });
    if (searchErr || !candidates || candidates.length === 0) {
      const words = query.toLowerCase().split(/\s+/).filter(w => w.length >= 3);
      if (words.length === 0) return new Response(JSON.stringify({ results: [], total: 0, search_method: "empty" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const { data: fallback } = await sb.from("watt_search_index").select("source_type, source_id, title, content, category, tags, brand, popularity").eq("is_stale", false).or(words.map(w => `title.ilike.%${w}%,content.ilike.%${w}%`).join(",")).order("popularity", { ascending: false }).limit(limit);
      const results = (fallback ?? []).map(r => ({ ...r, rank: 0.1, semantic_score: 50, relevance_reason: "keyword match (no FTS)" }));
      return new Response(JSON.stringify({ results: results.slice(0, limit), total: results.length, search_method: "fallback-ilike" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const indexed = candidates as IndexResult[];
    if (useAiRerank) {
      const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
      if (apiKey) {
        const client = new Anthropic({ apiKey });
        const ranked = await rerankWithClaude(client, query, indexed);
        return new Response(JSON.stringify({ results: ranked.slice(0, limit), total: indexed.length, search_method: "fts+claude-rerank" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    }
    const results = indexed.map(r => ({ ...r, semantic_score: Math.round(r.rank * 100), relevance_reason: "full-text match" })).slice(0, limit);
    return new Response(JSON.stringify({ results, total: indexed.length, search_method: "fts-only" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err).slice(0, 300) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
