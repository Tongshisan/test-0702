import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

async function callClaude(client: Anthropic, params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">) {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try { const result = await client.messages.create({ ...params, model }); if (model === CLAUDE_FALLBACK) console.warn(`[offload-classify] Fell back to ${model}`); return result; }
    catch (err) { const msg = String(err); const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529"); if (isRetryable && model !== CLAUDE_FALLBACK) { console.warn(`[offload-classify] ${model} unavailable, trying fallback`); continue; } throw err; }
  }
  throw new Error("All Claude models failed");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { text, activeRig, allRigs, recentItems, brandPreferences, existingComponents, upcomingTrips, healthCheckItems, socPercent, weatherSummary } = await req.json();
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ error: "API key not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const rigContext = allRigs ? `Rigs: ${allRigs.map((r: any) => `${r.name} (${r.type}) [${r.id}]`).join(", ")}` : "No rigs";
    const activeRigContext = activeRig ? `Active: ${activeRig.name} (${activeRig.type}) [${activeRig.id}]` : "No active rig";
    const platformContextParts: string[] = [];
    if (brandPreferences?.length) platformContextParts.push(`Brands: ${brandPreferences.join(", ")}`);
    if (existingComponents?.length) platformContextParts.push(`Components: ${existingComponents.slice(0, 20).join(", ")}`);
    if (socPercent != null) platformContextParts.push(`SOC: ${socPercent}%`);
    if (weatherSummary) platformContextParts.push(`Weather: ${weatherSummary}`);
    const platformContext = platformContextParts.length > 0 ? `\nPlatform: ${platformContextParts.join("\n")}` : "";

    const systemPrompt = `Classify user capture. Return JSON: {type (task|idea|question|part|note|decision), dest (project|journal|watt|shopping|community|maintenance|waiting|someday|dismiss|null), confidence (high|medium|low), suggestedRigId, suggestedRigName, reasoning}`;
    const userPrompt = `Classify: "${text || ""}"\n${activeRigContext}\n${rigContext}${platformContext}\nReturn only JSON.`;

    const message = await callClaude(client, { max_tokens: 400, messages: [{ role: "user", content: userPrompt }], system: systemPrompt });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response");
    let parsed;
    try { parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()); } catch { throw new Error("Invalid JSON"); }
    const validTypes = ["task","idea","question","part","note","decision"];
    const validDests = ["project","journal","watt","shopping","community","maintenance","waiting","someday","dismiss",null];
    if (!validTypes.includes(parsed.type)) parsed.type = "task";
    if (!validDests.includes(parsed.dest)) parsed.dest = null;
    return new Response(JSON.stringify({ result: parsed }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
