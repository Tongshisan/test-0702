import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

async function callClaude(prompt: string, maxTokens: number): Promise<string> {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json", "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: maxTokens, messages: [{ role: "user", content: prompt }] }),
      });
      if (!response.ok) { const errText = await response.text(); const isRetryable = response.status === 404 || response.status === 529 || errText.includes("overloaded"); if (isRetryable) { console.warn(`[analyse-trip-result] ${model} unavailable, trying fallback`); continue; } throw new Error(`Anthropic error: ${response.status}`); }
      const data = await response.json();
      return data.content?.[0]?.text ?? "";
    } catch (err) { const msg = String(err); const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded"); if (isRetryable) continue; throw err; }
  }
  throw new Error("All models failed");
}

function describeComponents(system: Record<string, unknown> | null): { battery: string; solar: string; dcdc: string } {
  const ai = (system as any)?.atomicInventory;
  const ec = (system as any)?.existingComponents ?? {};
  let battery = "none"; if (ai?.batteries?.length > 0) { const totalAh = ai.batteries.reduce((s: number, b: any) => s + b.nominalAh * (b.parallelCount ?? 1), 0); battery = `${totalAh}Ah ${ai.batteries[0]?.chemistry ?? "lifepo4"}`; } else if (ec.battery) battery = `${ec.battery.ah * ec.battery.qty}Ah ${ec.battery.chemistry}`;
  let solar = "none"; if (ai?.solarArrays?.length > 0) { const totalW = ai.solarArrays.filter((a: any) => a.isActive !== false).reduce((s: number, a: any) => s + a.wattsPerPanel * a.qty, 0); solar = `${totalW}W`; } else if (ec.panels) solar = `${ec.panels.watts * ec.panels.qty}W`;
  let dcdc = "none"; if (ai?.dcdcChargers?.length > 0) dcdc = `${ai.dcdcChargers.reduce((s: number, d: any) => s + d.outputA, 0)}A`; else if (ec.dcdc) dcdc = `${ec.dcdc.outputA}A`;
  return { battery, solar, dcdc };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { system, tripResult, tripDays, month } = await req.json();
    const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
    const monthName = months[(month ?? 1) - 1];
    const { battery, solar, dcdc } = describeComponents(system);
    const prompt = `Analyse trip: ${tripDays} days to ${tripResult.location} in ${monthName}. System: ${system.name} (${system.type}, ${system.voltage}V), Battery: ${battery}, Solar: ${solar}, DC-DC: ${dcdc}. Sun: ${tripResult.avgSunHours}h/day, Yield: ${tripResult.dailyYieldWh}Wh, Load: ${tripResult.dailyLoadWh}Wh, Coverage: ${tripResult.coveragePercent}%, Autonomy: ${tripResult.autonomyDays}d, Verdict: ${tripResult.verdict}. Return JSON: {verdict, biggestFactor, recommendations[], worstCase}.`;
    const text = await callClaude(prompt, 500);
    let result: Record<string, unknown> = {};
    try { result = JSON.parse(text); } catch { const match = text.match(/\{[\s\S]*\}/); if (match) result = JSON.parse(match[0]); }
    return new Response(JSON.stringify(result), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
