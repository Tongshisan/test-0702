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
      if (!response.ok) { const errText = await response.text(); const isRetryable = response.status === 404 || response.status === 529 || errText.includes("overloaded"); if (isRetryable) { console.warn(`express-build-intake: model ${model} unavailable, trying fallback`); continue; } throw new Error(`Anthropic error ${response.status}`); }
      const aiResponse = await response.json();
      return aiResponse.content?.[0]?.text ?? "";
    } catch (err) { const msg = String(err); const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded"); if (isRetryable) { console.warn(`express-build-intake: model ${model} error, trying fallback`); continue; } throw err; }
  }
  throw new Error("All vision models failed");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = await req.json();
    const { photos = [], textDescription = "", systemType, voltage = 12, step } = body;
    if (!ANTHROPIC_API_KEY) return new Response(JSON.stringify({ error: "AI not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const contentParts: unknown[] = [];
    for (const photo of photos) { contentParts.push({ type: "image", source: { type: "base64", media_type: photo.mediaType, data: photo.base64 } }); contentParts.push({ type: "text", text: `[Image: ${photo.label}]` }); }
    let extractionPrompt = "";
    if (step === "vehicle") extractionPrompt = `You are analysing photos of a ${systemType} to extract vehicle and alternator information. Extract: vehicleMake, vehicleModel, vehicleYear, vehicleColor, alternatorAmps, alternatorType (standard|smart|variable), engineType (diesel|petrol).`;
    else if (step === "panels") extractionPrompt = `You are analysing photos of solar panels on a ${systemType}. Extract: panelBrand, panelModel, panelWatts, panelQty, panelVoc, panelIsc, panelMount (roof_fixed|portable|folding), panelTiltEstimate.`;
    else if (step === "components") extractionPrompt = `You are analysing photos of electrical components in a ${systemType} (${voltage}V). Identify: battery (brand, model, ah, qty, chemistry), inverter (brand, model, watts, type), MPPT (brand, model, maxChargeA, maxPvV), DC-DC (brand, model, outputA).`;
    else extractionPrompt = `Parse free-text description: "${textDescription}". Extract all identifiable electrical system info.`;

    if (textDescription) contentParts.push({ type: "text", text: `User also provided: "${textDescription}"` });
    contentParts.push({ type: "text", text: `${extractionPrompt}\nReturn ONLY valid JSON with all extracted fields, confidence scores, detectedGaps[], suggestedQuestions[], rawSummary.` });
    const rawText = await callWithFallback(contentParts, 2000);
    let parsed: unknown;
    try { parsed = JSON.parse(rawText); } catch { const match = rawText.match(/\{[\s\S]*\}/); if (match) { try { parsed = JSON.parse(match[0]); } catch { parsed = { confidence: { vehicle: 0, panels: 0, battery: 0, inverter: 0, mppt: 0, dcdc: 0 }, detectedGaps: ["Could not parse"], suggestedQuestions: ["Can you describe your system?"], rawSummary: "Unable to parse" }; } } else { parsed = { confidence: { vehicle: 0, panels: 0, battery: 0, inverter: 0, mppt: 0, dcdc: 0 }, detectedGaps: ["Could not parse"], suggestedQuestions: ["Can you describe your system?"], rawSummary: "Unable to parse" }; } }
    return new Response(JSON.stringify(parsed), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) { return new Response(JSON.stringify({ error: "Internal error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }); }
});
