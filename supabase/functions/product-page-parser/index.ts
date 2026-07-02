import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";

const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-haiku-4-5-2";

async function callClaude(client: Anthropic, params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">) {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try { const result = await client.messages.create({ ...params, model }); if (model === CLAUDE_FALLBACK) console.warn(`[product-page-parser] Fell back to ${model}`); return result; }
    catch (err) { const msg = String(err); const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("529"); if (isRetryable && model !== CLAUDE_FALLBACK) { console.warn(`[product-page-parser] ${model} unavailable, trying fallback`); continue; } throw err; }
  }
  throw new Error("All Claude models failed");
}

function stripHtmlToText(html: string, maxChars = 15000): string {
  let text = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<nav[\s\S]*?<\/nav>/gi, " ").replace(/<header[\s\S]*?<\/header>/gi, " ").replace(/<footer[\s\S]*?<\/footer>/gi, " ").replace(/<aside[\s\S]*?<\/aside>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  if (text.length > maxChars) text = text.slice(0, maxChars) + "\n[truncated]";
  return text;
}

async function fetchPageContent(url: string): Promise<{ success: boolean; text: string; error?: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }, signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return { success: false, text: "", error: `HTTP ${res.status}` };
    const text = await res.text();
    return { success: true, text };
  } catch (err) { return { success: false, text: "", error: String(err) }; }
}

const PARSER_SYSTEM_PROMPT = `You extract product data from off-grid solar equipment pages. Return ONLY valid JSON with: brand, model_name, category, price_aud, price_usd, specs{...}, confidence. Never invent values.`;

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json();
    const url = body.url?.trim() ?? "";
    const rawHtml = body.rawHtml?.trim() ?? "";
    if (!url && !rawHtml) return new Response(JSON.stringify({ error: "Provide url or rawHtml" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    let pageText = "";
    if (rawHtml) { pageText = stripHtmlToText(rawHtml); } else { const fetchStatus = await fetchPageContent(url); if (fetchStatus.success && fetchStatus.text) pageText = stripHtmlToText(fetchStatus.text); }
    if (!pageText || pageText.length < 50) return new Response(JSON.stringify({ success: false, error: "Could not extract content" }), { status: 422, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return new Response(JSON.stringify({ error: "API key not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const client = new Anthropic({ apiKey });
    const message = await callClaude(client, { max_tokens: 1500, messages: [{ role: "user", content: `Extract product data. URL: ${url || "user HTML"}\nContent:\n${pageText}\nReturn JSON.` }], system: PARSER_SYSTEM_PROMPT });
    const content = message.content[0];
    if (content.type !== "text") throw new Error("Unexpected response");
    let parsed;
    try { parsed = JSON.parse(content.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim()); } catch { return new Response(JSON.stringify({ success: false, error: "Invalid JSON from AI" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
    return new Response(JSON.stringify({ success: true, product: parsed, contentLength: pageText.length }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
