import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { setup, loads, selections } = await req.json();
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ error: "AI unavailable" }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const selectionList = (selections || []).map((s: any) => `${s.label}: ${s.model}${s.extra ? ` (${s.extra})` : ""}`).join("\n");
    const prompt = `Explain why these components were recommended. SYSTEM: ${setup?.system_label || setup?.setup_label || "unknown"} (${setup?.voltage || "?"}V), Daily: ${loads?.totalWh ? Math.round(loads.totalWh) + "Wh/day" : "unknown"}, Location: ${setup?.location_name || "unknown"} (${setup?.avg_sun_hours || "?"}h PSH), Autonomy: ${setup?.autonomy_days || 2}d.\n\nCOMPONENTS:\n${selectionList}\n\nRespond with JSON: {"explanations":[{"component":"...","rationale":"...","keyFact":"..."}],"systemNote":"..."}`;
    const message = await client.messages.create({ model: CLAUDE_MODEL, max_tokens: 800, messages: [{ role: "user", content: prompt }] });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response type");
    let parsed;
    try { parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()); } catch { parsed = { explanations: [], systemNote: "Could not generate explanation." }; }
    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
