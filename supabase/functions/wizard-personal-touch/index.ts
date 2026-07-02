import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const CLAUDE_MODEL = "claude-haiku-4-5-2";

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "*";
  const corsHeaders = {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { batteryAh, solarW, dailyWh, sunHours, regionLabel, rigLabel, seasonLabel, selectedLoads } = await req.json();
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ sentence: null, error: "AI unavailable" }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const voltage = rigLabel?.toLowerCase().includes("cabin") || rigLabel?.toLowerCase().includes("tiny") || rigLabel?.toLowerCase().includes("skoolie") ? 24 : 12;
    const days = Math.max(1, Math.floor((batteryAh * voltage * 0.9) / Math.max(dailyWh, 1)));
    const prompt = `Write ONE warm, encouraging sentence summarizing an off-grid solar sizing result. Rig: ${rigLabel || "Rig"}, Region: ${regionLabel || "their region"}, ${batteryAh}Ah LiFePO4, ${solarW}W solar, ${dailyWh >= 1000 ? (dailyWh / 1000).toFixed(1) + "kWh" : dailyWh + "Wh"} daily, ${sunHours}h PSH, ${days} days autonomy. Keep under 140 chars. Respond ONLY with the sentence.`;
    const message = await client.messages.create({ model: CLAUDE_MODEL, max_tokens: 150, messages: [{ role: "user", content: prompt }] });
    const content = message.content[0];
    if (content.type !== "text") return new Response(JSON.stringify({ sentence: null }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const sentence = content.text.trim().replace(/^["']|["']$/g, "");
    return new Response(JSON.stringify({ sentence }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ sentence: null, error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
