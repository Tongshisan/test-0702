import Anthropic from "npm:@anthropic-ai/sdk@0.27.3";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { description } = await req.json();
    if (!description || typeof description !== "string") return new Response(JSON.stringify({ error: "description required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ error: "API key not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const systemPrompt = "You are a senior frontend developer writing implementation briefs for hero sections for DIY Off-Grid Advisor (React + TailwindCSS). Rewrite rough descriptions as clear structured briefs. Max 250 words, flowing paragraphs. Reference CSS variables (--color-build, --color-learn, --color-connect).";
    let brief = "";
    for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
      try {
        const message = await client.messages.create({ model, max_tokens: 600, system: systemPrompt, messages: [{ role: "user", content: `Rewrite this hero concept as an implementation brief: "${description}"` }] });
        brief = message.content.filter((block) => block.type === "text").map((block) => (block as { type: "text"; text: string }).text).join("\n");
        break;
      } catch (err) { const msg = String(err); const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded"); if (isRetryable && model !== CLAUDE_FALLBACK) { console.warn(`hero-brief-rewriter: ${model} unavailable, trying fallback`); continue; } throw err; }
    }
    return new Response(JSON.stringify({ brief }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) { return new Response(JSON.stringify({ error: String(error) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
