import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY") ?? "";
const corsHeaders = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const VISION_MODEL_CHAIN = ["claude-haiku-4-5-2", "claude-haiku-4-5-2"];

async function callWithFallback(contentParts: unknown[], maxTokens: number): Promise<string> {
  for (const model of VISION_MODEL_CHAIN) {
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST", headers: { "Content-Type": "application/json", "x-api-key": ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model, max_tokens: maxTokens, messages: [{ role: "user", content: contentParts }] }),
      });
      if (!response.ok) { const errText = await response.text(); const isRetryable = response.status === 404 || response.status === 529 || errText.includes("overloaded"); if (isRetryable) { console.warn(`ocr-receipt: model ${model} unavailable, trying fallback`); continue; } throw new Error(`Anthropic error ${response.status}`); }
      const aiResponse = await response.json();
      return aiResponse.content?.[0]?.text ?? "";
    } catch (err) { const msg = String(err); const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded"); if (isRetryable) { console.warn(`ocr-receipt: model ${model} error, trying fallback`); continue; } throw err; }
  }
  throw new Error("All vision models failed");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json();
    const { photo, currency = "AUD" } = body;
    if (!ANTHROPIC_API_KEY) return new Response(JSON.stringify({ error: "AI not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    if (!photo?.base64 || !photo?.mediaType) return new Response(JSON.stringify({ error: "No photo" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const contentParts: unknown[] = [
      { type: "image", source: { type: "base64", media_type: photo.mediaType, data: photo.base64 } },
      { type: "text", text: `Extract all expense info from this receipt. Currency: ${currency}. Return JSON with: merchant, date, amount, currency, category (fuel|tyres|service|parts|camping|insurance|registration|tolls|food|other), subcategory, litres, pricePerLitre, odometer, gst, items[], confidence, quality, qualityNote, notes.` },
    ];
    const rawText = await callWithFallback(contentParts, 1500);
    let parsed: unknown;
    try { parsed = JSON.parse(rawText); } catch { const match = rawText.match(/\{[\s\S]*\}/); if (match) { try { parsed = JSON.parse(match[0]); } catch { parsed = { merchant: null, date: null, amount: null, currency, category: "other", confidence: 0, quality: "poor", qualityNote: "Could not read receipt" }; } } else { parsed = { merchant: null, date: null, amount: null, currency, category: "other", confidence: 0, quality: "poor", qualityNote: "Could not read receipt" }; } }
    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: "Internal error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
