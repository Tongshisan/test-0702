import Anthropic from "npm:@anthropic-ai/sdk@0.24.3";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const CLAUDE_MODEL = "claude-haiku-4-5-2";
const CLAUDE_FALLBACK = "claude-sonnet-5";

async function callClaudeVision(
  client: Anthropic,
  params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">
): Promise<Awaited<ReturnType<Anthropic["messages"]["create"]>>> {
  try {
    const result = await client.messages.create({ ...params, model: CLAUDE_MODEL });
    return result;
  } catch (err) {
    const msg = String(err);
    const isRetryable = msg.includes("overloaded") || msg.includes("529");
    if (isRetryable) {
      console.warn(`[identify-product-photo] ${CLAUDE_MODEL} overloaded, retrying once...`);
      await new Promise((r) => setTimeout(r, 1500));
      return client.messages.create({ ...params, model: CLAUDE_MODEL });
    }
    throw err;
  }
}

async function callClaudeText(
  client: Anthropic,
  params: Omit<Parameters<Anthropic["messages"]["create"]>[0], "model">
): Promise<Awaited<ReturnType<Anthropic["messages"]["create"]>>> {
  for (const model of [CLAUDE_MODEL, CLAUDE_FALLBACK]) {
    try {
      const result = await client.messages.create({ ...params, model });
      if (model === CLAUDE_FALLBACK) console.warn(`[identify-product-photo] Fell back to ${model} for text matching`);
      return result;
    } catch (err) {
      const msg = String(err);
      const isRetryable = msg.includes("overloaded") || msg.includes("529");
      if (isRetryable && model !== CLAUDE_FALLBACK) {
        console.warn(`[identify-product-photo] ${model} overloaded, trying fallback for text step`);
        continue;
      }
      throw err;
    }
  }
  throw new Error("All Claude models failed");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const { photo_url, category_hint, system_voltage } = body;

    if (!photo_url) {
      return new Response(JSON.stringify({ error: "Missing photo_url" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseKey);

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({
        action: "new_product",
        confidence: 0,
        top_candidate: null,
        candidates: [],
        questions: ["AI analysis unavailable — API key not configured"],
        needs_photo_analysis: false,
        message: "Photo analysis is currently unavailable. Try searching by brand and model name instead.",
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const client = new Anthropic({ apiKey });

    // Phase 1: Extract brand / model / specs from the image (vision step)
    const extractionPrompt = `You are an expert at reading product labels on off-grid solar equipment.

Look at the photo and extract ONLY these fields:
- brand (text exactly as shown, or "Unknown")
- model (text exactly as shown)
- category (one of: battery, solar_panel, mppt_charger, charge_controller, dc_dc_charger, inverter, inverter_charger, monitoring, portable_power_station, accessories)
- specs: list any numeric specs you see with units (e.g. "100Ah", "200W", "12V", "30A")
- confidence (0-100 how clearly you can read the label)

Respond ONLY with valid JSON. No markdown, no prose:
{
  "brand": "...",
  "model": "...",
  "category": "...",
  "specs": ["100Ah", "12V"],
  "confidence": 85
}`;

    const extractionMsg = await callClaudeVision(client, {
      max_tokens: 400,
      messages: [
        {
          role: "user",
          content: [
            { type: "image", source: { type: "url", url: photo_url } },
            { type: "text", text: extractionPrompt },
          ],
        },
      ],
    });

    const extractContent = extractionMsg.content[0];
    if (extractContent.type !== "text") {
      throw new Error("Unexpected response type from extraction");
    }

    let extracted: {
      brand?: string;
      model?: string;
      category?: string;
      specs?: string[];
      confidence?: number;
    };
    try {
      extracted = JSON.parse(extractContent.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim());
    } catch {
      extracted = { brand: "Unknown", model: "", category: "accessories", specs: [], confidence: 0 };
    }

    // Phase 2: Query DB for candidates matching extracted brand
    const brandQuery = (extracted.brand ?? "").trim();
    let dbCandidates: Array<{
      id: string;
      brand: string;
      model_name: string;
      category: string;
      voltage_v: number | null;
      capabilities: string[];
      spec_summary: string;
    }> = [];

    if (brandQuery && brandQuery !== "Unknown") {
      const { data: brandMatches } = await supabase
        .from("products")
        .select("id, brand, model_name, category, voltage_v, product_capabilities(capability), product_specs(spec_key, spec_value, spec_text)")
        .ilike("brand", `%${brandQuery}%`)
        .eq("status", "approved")
        .limit(40);

      dbCandidates = (brandMatches ?? []).map((p: any) => ({
        id: p.id,
        brand: p.brand,
        model_name: p.model_name,
        category: p.category,
        voltage_v: p.voltage_v,
        capabilities: (p.product_capabilities ?? []).map((c: any) => c.capability),
        spec_summary: (p.product_specs ?? [])
          .map((s: any) => `${s.spec_key}=${s.spec_value ?? s.spec_text}`)
          .join(", "),
      }));
    }

    if (dbCandidates.length === 0 && extracted.category && extracted.category !== "accessories") {
      const { data: catMatches } = await supabase
        .from("products")
        .select("id, brand, model_name, category, voltage_v, product_capabilities(capability), product_specs(spec_key, spec_value, spec_text)")
        .eq("category", extracted.category)
        .eq("status", "approved")
        .limit(30);

      dbCandidates = (catMatches ?? []).map((p: any) => ({
        id: p.id,
        brand: p.brand,
        model_name: p.model_name,
        category: p.category,
        voltage_v: p.voltage_v,
        capabilities: (p.product_capabilities ?? []).map((c: any) => c.capability),
        spec_summary: (p.product_specs ?? [])
          .map((s: any) => `${s.spec_key}=${s.spec_value ?? s.spec_text}`)
          .join(", "),
      }));
    }

    // Phase 3: Match against narrowed candidates (text-only step)
    const matchPrompt = `You previously read a product photo label and extracted:
Brand: "${extracted.brand ?? "Unknown"}"
Model: "${extracted.model ?? ""}"
Category: ${extracted.category ?? "unknown"}
Specs: ${(extracted.specs ?? []).join(", ")}

Here are candidate products from our database. Pick the best match:
${JSON.stringify(dbCandidates.slice(0, 15), null, 2)}

${category_hint ? `Category hint from user: ${category_hint}` : ""}
${system_voltage ? `System voltage: ${system_voltage}V` : ""}

MATCHING RULES:
- Exact model number match = highest confidence
- Brand + similar model series = medium confidence
- Same category + similar specs = low confidence
- No match = recommend creating a new product

Respond ONLY with valid JSON:
{
  "action": "confirm_match" | "disambiguate" | "new_product",
  "confidence": 0-100,
  "top_candidate": { "product_id": "...", "brand": "...", "model_name": "...", "category": "...", "confidence": 85, "match_reason": "..." } or null,
  "candidates": [ ...same shape... ],
  "questions": [ "..." ],
  "needs_photo_analysis": true | false,
  "message": "Human-readable summary"
}`;

    const matchMsg = await callClaudeText(client, {
      max_tokens: 600,
      messages: [{ role: "user", content: matchPrompt }],
    });

    const matchContent = matchMsg.content[0];
    if (matchContent.type !== "text") throw new Error("Unexpected response type from matching");

    let parsed;
    try {
      parsed = JSON.parse(matchContent.text.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim());
    } catch {
      parsed = {
        action: "new_product",
        confidence: 0,
        top_candidate: null,
        candidates: [],
        questions: ["Could not parse AI response"],
        needs_photo_analysis: false,
        message: "Could not analyze photo. Please try a clearer image of the product label.",
      };
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[identify-product-photo] error:", err);
    return new Response(JSON.stringify({
      action: "new_product",
      confidence: 0,
      top_candidate: null,
      candidates: [],
      questions: [String(err)],
      needs_photo_analysis: false,
      message: "Analysis failed. Please try again with a clearer photo.",
    }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});