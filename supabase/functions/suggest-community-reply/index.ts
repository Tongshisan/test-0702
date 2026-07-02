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
      if (!response.ok) { const errText = await response.text(); const isRetryable = response.status === 404 || response.status === 529 || errText.includes("overloaded"); if (isRetryable) { console.warn(`[suggest-community-reply] ${model} unavailable, trying fallback`); continue; } throw new Error(`Anthropic error: ${response.status}`); }
      const data = await response.json();
      return data.content?.[0]?.text ?? "";
    } catch (err) { const msg = String(err); const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded"); if (isRetryable) continue; throw err; }
  }
  throw new Error("All models failed");
}

function describeSystem(userSystem: Record<string, unknown> | null): string {
  if (!userSystem) return "";
  const ai = (userSystem as any)?.atomicInventory;
  const ec = (userSystem as any)?.existingComponents ?? {};
  let battery = "no battery";
  if (ai?.batteries?.length > 0) { const totalAh = ai.batteries.reduce((s: number, b: any) => s + b.nominalAh * (b.parallelCount ?? 1), 0); battery = `${totalAh}Ah ${ai.batteries[0]?.chemistry ?? "lifepo4"}`; } else if (ec.battery) battery = `${ec.battery.ah * ec.battery.qty}Ah ${ec.battery.chemistry}`;
  let solar = "no panels";
  if (ai?.solarArrays?.length > 0) { const totalW = ai.solarArrays.filter((a: any) => a.isActive !== false).reduce((s: number, a: any) => s + a.wattsPerPanel * a.qty, 0); solar = `${totalW}W`; } else if (ec.panels) solar = `${ec.panels.watts * ec.panels.qty}W`;
  return `The user has a ${(userSystem as any).type} build: ${(userSystem as any).voltage}V, ${battery}, ${solar}.`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { postTitle, postBody, postType, existingComments, userSystem } = await req.json();
    const systemContext = describeSystem(userSystem);
    const commentsContext = existingComments?.length > 0 ? `\nExisting comments:\n${existingComments.slice(-5).map((c: { display_name: string; body: string }) => `- ${c.display_name}: ${c.body}`).join("\n")}` : "";
    const prompt = `Generate 3 short, helpful reply suggestions for this post.\nPost: ${postTitle}\nBody: ${postBody}\n${commentsContext}\n${systemContext}\nReturn JSON array of 3 strings.`;
    const text = await callClaude(prompt, 300);
    let suggestions: string[] = [];
    try { suggestions = JSON.parse(text); } catch { const match = text.match(/\[[\s\S]*\]/); if (match) suggestions = JSON.parse(match[0]); }
    return new Response(JSON.stringify({ suggestions: suggestions.slice(0, 3) }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: String(err), suggestions: [] }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
