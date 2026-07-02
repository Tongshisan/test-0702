import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

async function callClaude(client: Anthropic, params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">) {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try { const result = await client.messages.create({ ...params, model }); if (model === CLAUDE_FALLBACK) console.warn(`[test-scenarios] Fell back to ${model}`); return result; }
    catch (err) { const msg = String(err); const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529"); if (isRetryable && model !== CLAUDE_FALLBACK) { console.warn(`[test-scenarios] ${model} unavailable, trying fallback`); continue; } throw err; }
  }
  throw new Error("All Claude models failed");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { featureLabel, category, path } = await req.json();
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ error: "API key not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const systemPrompt = "You are a QA engineer writing test scenarios for an off-grid solar web app. Write 4-6 specific, actionable scenarios. Return JSON array: [{scenario,expected_result,priority}].";
    const message = await callClaude(client, { max_tokens: 1200, messages: [{ role: "user", content: `Feature: ${featureLabel}\nCategory: ${category}\nRoute: ${path}\nWrite test scenarios.` }], system: systemPrompt });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response");
    let scenarios;
    try { const cleaned = content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim(); const parsed = JSON.parse(cleaned); scenarios = Array.isArray(parsed) ? parsed : (parsed.scenarios ?? []); } catch { scenarios = []; }
    const valid = scenarios.filter((s: any) => typeof s.scenario === "string" && typeof s.expected_result === "string" && ["critical","standard","low"].includes(s.priority)).slice(0, 8);
    return new Response(JSON.stringify({ scenarios: valid }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
