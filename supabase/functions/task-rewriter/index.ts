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
      if (model === CLAUDE_FALLBACK) console.warn(`[task-rewriter] Fell back to ${model}`);
      return result;
    } catch (err) {
      const msg = String(err);
      const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529");
      if (isRetryable && model !== CLAUDE_FALLBACK) {
        console.warn(`[task-rewriter] ${model} unavailable, trying fallback`);
        continue;
      }
      throw err;
    }
  }
  throw new Error("All Claude models failed");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { rawTitle, rawDescription, pageLabel, route } = await req.json();
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ error: "ANTHROPIC_API_KEY not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const systemPrompt = `You are a project task formatter for an off-grid solar education website. Reformat rough task notes into clean JSON. Respond with ONLY valid JSON. Fields: task (verb-first sentence, max 120 chars), description (2-4 sentences), category (improvement|content|bug|blocker|audit), priority (critical|high|medium|low), notes (string, max 200 chars).`;
    const userPrompt = `Page: ${pageLabel || "Unknown"}${route ? ` (${route})` : ""}\n\nRaw title: ${rawTitle || "(none)"}\n\nRaw description: ${rawDescription || "(none)"}\n\nReformat into structured JSON.`;
    const message = await callClaude(client, { max_tokens: 600, messages: [{ role: "user", content: userPrompt }], system: systemPrompt });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response type");
    let parsed;
    try {
      parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim());
    } catch { throw new Error("Claude returned invalid JSON"); }
    return new Response(JSON.stringify({ result: parsed }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
