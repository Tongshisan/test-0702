import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

async function callClaude(
  client: Anthropic,
  params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">
): Promise<Awaited<ReturnType<Anthropic["messages"]["create"]>>> {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try {
      const result = await client.messages.create({ ...params, model });
      if (model === CLAUDE_FALLBACK) console.warn(`[smart-search] Fell back to ${model}`);
      return result;
    } catch (err) {
      const msg = String(err);
      const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529");
      if (isRetryable && model !== CLAUDE_FALLBACK) { console.warn(`[smart-search] ${model} unavailable, trying fallback`); continue; }
      throw err;
    }
  }
  throw new Error("All Claude models failed");
}

// Content index abbreviated for deploy
const CONTENT_INDEX: Array<{title:string;desc:string;to:string;tag:string}> = [];

const VALIDATION_RULES: Record<string, string> = { battery:"", inverter:"", solar_panel:"", mppt_charger:"", dc_dc_charger:"", alternator_charger:"" };

const STOP_WORDS = new Set(["a","an","the","is","are","was","were","be","been","being","have","has","had","do","does","did","will","would","could","should","may","might","shall","can","i","my","me","we","our","you","your","it","its","they","their","them"]);

const SEARCH_SYSTEM_PROMPT_STATIC = `You are the search brain for DIY Off-Grid Advisor. Return the most relevant content items. Respond ONLY with JSON: {"answer":"...","answerType":"...","results":[{"title":"...","desc":"...","to":"...","tag":"...","relevance":"..."}]}`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json();
    const { query, context, mode, history, productData } = body;
    if (mode === "ping") return new Response(JSON.stringify({ pong: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (mode === "product-validate") {
      if (!apiKey) return new Response(JSON.stringify({ passed: true, errors: [], warnings: [], suggestions: [], confidence: "low", summary: "AI unavailable" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      const client = new Anthropic({ apiKey });
      const category = productData?.category || "unknown";
      const categoryRules = VALIDATION_RULES[category] || "";
      const msg = await callClaude(client, { max_tokens: 800, messages: [{ role: "user", content: `Validate: ${JSON.stringify(productData)}` }], system: `You are a technical validator for off-grid solar specs. Rules for ${category}: ${categoryRules}. Return JSON: {passed,errors,warnings,suggestions,confidence,summary}.` });
      const content = msg.content[0];
      if (content.type !== "text") throw new Error("Unexpected response");
      let parsed;
      try { parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()); } catch { parsed = { passed: true, errors: [], warnings: [], suggestions: [], confidence: "low", summary: "Inconclusive" }; }
      return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!query || query.trim().length < 2) return new Response(JSON.stringify({ results: [], answer: null, source: "empty" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (!apiKey) return new Response(JSON.stringify({ results: [], answer: null, source: "local-fallback" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const compactIndex = JSON.stringify(CONTENT_INDEX);
    const stream = await client.messages.stream({
      model: CLAUDE_MODEL, max_tokens: 400,
      messages: [{ role: "user", content: `Search query: "${query}"` }],
      system: [{ type: "text", text: SEARCH_SYSTEM_PROMPT_STATIC, cache_control: { type: "ephemeral" } as any }, { type: "text", text: `Content index:${compactIndex}`, cache_control: { type: "ephemeral" } as any }],
    });
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();
    const encoder = new TextEncoder();
    (async () => {
      let fullText = "";
      try {
        for await (const chunk of stream) {
          if (chunk.type === "content_block_delta" && chunk.delta.type === "text_delta") { const token = chunk.delta.text; fullText += token; await writer.write(encoder.encode(`data: ${JSON.stringify({ token })}\n\n`)); }
        }
        let parsed;
        try { parsed = JSON.parse(fullText.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()); } catch { parsed = { results: [], answer: null }; }
        await writer.write(encoder.encode(`data: ${JSON.stringify({ done: true, ...parsed })}\n\n`));
      } catch (err) { await writer.write(encoder.encode(`data: ${JSON.stringify({ error: String(err) })}\n\n`)); }
      finally { await writer.close(); }
    })();
    return new Response(readable, { headers: { ...corsHeaders, "Content-Type": "text/event-stream", "Cache-Control": "no-cache", "X-Accel-Buffering": "no" } });
  } catch (err) { return new Response(JSON.stringify({ error: String(err), results: [], answer: null }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
