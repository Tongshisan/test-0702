import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

const RequestSchema = z.object({
  label: z.string().min(1),
  watts: z.number().positive(),
  category: z.string(),
  type: z.enum(["dc", "ac"]),
  hoursPerDay: z.number().min(0).max(24),
  qty: z.number().min(1).int(),
});

const ResponseSchema = z.object({
  flag: z.boolean(),
  severity: z.enum(["warning", "error"]).nullable(),
  message: z.string().nullable(),
  suggestion: z.string().nullable(),
  suggestedWatts: z.number().nullable(),
});

async function callClaude(client: Anthropic, params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">) {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try {
      const result = await client.messages.create({ ...params, model });
      if (model === CLAUDE_FALLBACK) console.warn(`[validate-load] Fell back to ${model}`);
      return result;
    } catch (err) {
      const msg = String(err);
      const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529");
      if (isRetryable && model !== CLAUDE_FALLBACK) continue;
      throw err;
    }
  }
  throw new Error("All Claude models failed");
}

const CATEGORY_RANGES: Record<string, { min: number; max: number; typical: number }> = {
  "Lighting": { min: 1, max: 200, typical: 15 },
  "Refrigeration": { min: 20, max: 400, typical: 60 },
  "Electronics": { min: 1, max: 500, typical: 30 },
  "Ventilation": { min: 5, max: 300, typical: 40 },
  "Heating": { min: 50, max: 3000, typical: 500 },
  "Plumbing": { min: 20, max: 1500, typical: 100 },
  "Navigation": { min: 5, max: 200, typical: 30 },
  "Safety": { min: 1, max: 100, typical: 10 },
  "Entertainment": { min: 10, max: 500, typical: 80 },
  "Tools": { min: 50, max: 3000, typical: 500 },
  "Cooking": { min: 100, max: 3000, typical: 800 },
  "Climate": { min: 100, max: 3000, typical: 600 },
  "Hot Water": { min: 500, max: 4000, typical: 1500 },
  "Laundry": { min: 500, max: 3000, typical: 1200 },
  "Power Tools": { min: 100, max: 3000, typical: 800 },
  "Transport": { min: 50, max: 2000, typical: 300 },
  "Custom": { min: 1, max: 10000, typical: 100 },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const rawBody = await req.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) return new Response(JSON.stringify({ flag: false, error: "Invalid request" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const { label, watts, category, type, hoursPerDay, qty } = parsed.data;
    if (!watts || watts <= 0) return new Response(JSON.stringify({ flag: false }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const range = CATEGORY_RANGES[category];
    if (range && watts >= range.min && watts <= range.max) return new Response(JSON.stringify({ flag: false }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ flag: false }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const prompt = `Check if ${watts}W is realistic for "${label}" (${category}, ${type}). Respond ONLY with valid JSON: {"flag":true|false,"severity":"warning"|"error"|null,"message":"..."|null,"suggestion":"..."|null,"suggestedWatts":number|null}`;
    const message = await callClaude(client, { max_tokens: 200, messages: [{ role: "user", content: prompt }] });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response");
    let parsedJson: unknown;
    try { parsedJson = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()); } catch { parsedJson = { flag: false }; }
    const validated = ResponseSchema.safeParse(parsedJson);
    const payload = validated.success ? validated.data : { flag: false, severity: null, message: null, suggestion: null, suggestedWatts: null };
    return new Response(JSON.stringify(payload), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    return new Response(JSON.stringify({ flag: false, error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
