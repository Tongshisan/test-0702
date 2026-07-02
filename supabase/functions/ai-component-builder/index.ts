import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const MODEL_CHAIN = [
  "claude-sonnet-5",
  "claude-opus-4-8",
];

const FETCH_TIMEOUT_MS = 90000;

interface ComponentBuilderRequest {
  prompt: string;
  userId?: string;
  rigContext?: string;
  voltage?: number;
  rigType?: string;
  dailyWh?: number;
  peakLoadW?: number;
  sunHours?: number;
  preferredBrands?: string[];
  locationName?: string;
  budgetTier?: string;
  monitoringStyle?: string;
  shorePowerAccess?: string;
  drivingPattern?: string;
  existingGear?: string | null;
  autonomyDays?: number;
}

interface GeneratedComponent {
  category: string;
  brand: string;
  model: string;
  specs: string;
  qty: number;
  why: string;
  estimatedPrice: string;
  priority: "critical" | "important" | "recommended";
  capCategory: string;
}

interface ComponentBuilderResponse {
  summary: string;
  components: GeneratedComponent[];
  totalEstimatedCost: string;
  nextSteps: string[];
}

async function callWithFallback(
  anthropicKey: string,
  systemPrompt: string,
  userMessage: string,
  maxTokens: number
): Promise<string> {
  for (const model of MODEL_CHAIN) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": anthropicKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model,
          max_tokens: maxTokens,
          system: systemPrompt,
          messages: [{ role: "user", content: userMessage }],
        }),
        signal: ctrl.signal,
      });
      clearTimeout(t);

      if (!response.ok) {
        const err = await response.text();
        const isRetryable = response.status === 404 || response.status === 529 || err.includes("overloaded");
        if (isRetryable) {
          console.warn(`ai-component-builder: model ${model} unavailable, trying fallback`);
          continue;
        }
        throw new Error(`Claude API error: ${err}`);
      }

      const claudeData = await response.json();
      return claudeData.content?.[0]?.text ?? "";
    } catch (err) {
      const msg = String(err);
      const isRetryable = msg.includes("404") || msg.includes("not_found") || msg.includes("overloaded") || msg.includes("AbortError");
      if (isRetryable) {
        console.warn(`ai-component-builder: model ${model} error, trying fallback`);
        continue;
      }
      throw err;
    }
  }
  throw new Error("All models in fallback chain failed");
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const anthropicKey = Deno.env.get("ANTHROPIC_API_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body: ComponentBuilderRequest = await req.json();
    const { prompt, rigContext, voltage = 12, rigType = "van", dailyWh, peakLoadW, sunHours, preferredBrands, locationName, drivingPattern } = body;

    // Fetch compatible products from the database for reference
    let productContext = "";
    try {
      const { data: products } = await supabase
        .from("products")
        .select("brand, model_name, category, price_aud, capacity_ah, voltage_v, continuous_watts, watt_peak_wp, mppt_charge_current_a, output_current_a, chemistry, monitoring_connectivity")
        .or(`voltage_v.eq.${voltage},supported_system_voltages.cs.{${voltage}}`)
        .eq("status", "active")
        .order("popularity_score", { ascending: false })
        .limit(60);

      if (products && products.length > 0) {
        const lines: string[] = ["=== AVAILABLE PRODUCTS (from platform database) ==="];
        lines.push("Use these real products in your recommendations when possible. Cite as [product: Brand Model].");
        lines.push("");

        const byCategory: Record<string, typeof products> = {};
        for (const p of products) {
          const cat = p.category ?? "other";
          if (!byCategory[cat]) byCategory[cat] = [];
          byCategory[cat].push(p);
        }

        for (const [cat, items] of Object.entries(byCategory)) {
          lines.push(`--- ${cat.replace(/_/g, " ").toUpperCase()} ---`);
          for (const p of items.slice(0, 8)) {
            const specs = [
              p.capacity_ah ? `${p.capacity_ah}Ah` : "",
              p.continuous_watts ? `${p.continuous_watts}W` : "",
              p.watt_peak_wp ? `${p.watt_peak_wp}Wp` : "",
              p.mppt_charge_current_a ? `${p.mppt_charge_current_a}A MPPT` : "",
              p.output_current_a ? `${p.output_current_a}A output` : "",
              p.chemistry ?? "",
            ].filter(Boolean).join(" \u00b7 ");
            const price = p.price_aud ? `AUD ${p.price_aud}` : "N/A";
            lines.push(`  [product: ${p.brand} ${p.model_name}] | ${specs || "N/A"} | ${price}`);
          }
        }
        productContext = lines.join("\n");
      }
    } catch {
      productContext = "Product database unavailable \u2014 use your knowledge of common brands (Victron, Renogy, Redarc, Enerdrive, Kings, EcoFlow, Bluetti, Dometic).";
    }

    const dcDcRule = drivingPattern === "no_charge"
      ? "DO NOT recommend a DC-DC charger. The user explicitly does NOT want to charge from the alternator while driving. Size solar and battery accordingly."
      : "DC-DC chargers should be sized at \u224830-50A for most vans \u2014 enough to capture alternator output without straining.";

    const systemPrompt = `You are an expert off-grid electrical system designer. You specialise in designing complete 12V/24V systems for vans, caravans, motorhomes, utes, boats, and cabins.

Your job is to recommend a complete, matched set of components based on the user's rig details and load profile. You understand:
- Battery sizing: daily Wh \u00d7 autonomy days \u00f7 depth of discharge
- Solar sizing: daily Wh \u00f7 peak sun hours \u00f7 0.65 (flat roof derating)
- MPPT sizing: realistic peak current (\u224855-65% of STC on flat van roof)
- Inverter sizing: peak AC load + 30% headroom
- DC-DC sizing: alternator amps, driving patterns
- Wiring: cable gauge vs current vs distance
- Component compatibility: Victron ecosystem (VE.Smart), Redarc Manager30 integration, etc.

${rigContext || "No rig context provided \u2014 use the numbers in the user's message."}

${productContext}

SYSTEM DESIGN RULES:
1. ALWAYS recommend LiFePO4 batteries (95% DoD) unless the user specifically asks for AGM/lead.
2. Flat roof panels on vans produce \u224855-65% of STC nameplate. Size MPPT for realistic current, not STC.
3. Each solar array needs its own MPPT controller (or a multi-input controller). Don't combine arrays with different orientations onto one MPPT.
4. ${dcDcRule}
5. Include monitoring recommendations (shunt, display, or app-based) for every system.
6. If the rig has AC loads, recommend a pure sine wave inverter with at least 30% surge headroom.
7. For Victron ecosystems, recommend VE.Smart networking components together.
8. Prices should be in AUD for Australian rigs, USD for US, etc. Use realistic market prices.

${preferredBrands?.length ? `USER PREFERS THESE BRANDS: ${preferredBrands.join(", ")}. Prioritise these brands unless they don't make a suitable product for this voltage/use case.` : ""}

${drivingPattern === "no_charge" ? "IMPORTANT: The user does NOT want to charge from the alternator while driving. Skip DC-DC charger entirely. Rely on solar + shore power (if applicable). Size battery and solar larger if needed to compensate for no alternator charging." : ""}

IMPORTANT: Respond ONLY with valid JSON matching this exact schema:
{
  "summary": "string \u2014 2-3 sentence overview of the complete system",
  "components": [
    {
      "category": "string \u2014 one of: battery, solar_panel, mppt_charger, inverter, inverter_charger, dc_dc_charger, monitoring, power_hub",
      "brand": "string \u2014 real brand name from the product database",
      "model": "string \u2014 real model name/number",
      "specs": "string \u2014 key specs e.g. '200Ah \u00b7 LiFePO4 \u00b7 12.8V \u00b7 2560Wh'",
      "qty": number \u2014 how many of this item,
      "why": "string \u2014 1-2 sentences explaining why this specific component fits their rig",
      "estimatedPrice": "string \u2014 e.g. 'AUD 1,200' or 'AUD 350-450'",
      "priority": "critical" | "important" | "recommended",
      "capCategory": "battery_storage" | "solar_generation" | "mppt_charging" | "ac_inversion" | "dc_dc_charging" | "monitoring" | "portable_power_station"
    }
  ],
  "totalEstimatedCost": "string \u2014 e.g. 'AUD 4,500-5,500'",
  "nextSteps": ["string", "string", "string"] \u2014 3 practical next steps for the builder
}`;

    const userMessage = `Design a complete off-grid electrical system based on this request: "${prompt}"

Rig details:
- Voltage: ${voltage}V
- Type: ${rigType}
${dailyWh ? `- Daily load: ${Math.round(dailyWh)}Wh/day` : ""}
${peakLoadW ? `- Peak AC load: ${peakLoadW}W` : ""}
${sunHours ? `- Average sun hours: ${sunHours}h PSH` : ""}
${locationName ? `- Location: ${locationName}` : ""}
${drivingPattern ? `- Driving pattern: ${drivingPattern}` : ""}

Recommend all the components this rig needs \u2014 battery, solar, MPPT, inverter (if AC loads), DC-DC charger (if applicable), monitoring, and any accessories. Be specific with real brands and models. Explain WHY each component fits this rig.`;

    const rawText = await callWithFallback(anthropicKey, systemPrompt, userMessage, 4096);

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found in Claude response");

    const result = JSON.parse(jsonMatch[0]) as ComponentBuilderResponse;

    // Validate the response has required fields
    if (!result.components || !Array.isArray(result.components)) {
      throw new Error("Invalid response: missing components array");
    }

    // Ensure each component has required fields
    result.components = result.components.map((c) => ({
      category: c.category || "battery",
      brand: c.brand || "Unknown",
      model: c.model || "Unknown",
      specs: c.specs || "",
      qty: c.qty || 1,
      why: c.why || "",
      estimatedPrice: c.estimatedPrice || "",
      priority: c.priority || "important",
      capCategory: c.capCategory || mapCategoryToCap(c.category),
    }));

    if (!result.summary) {
      result.summary = `Complete ${voltage}V system with ${result.components.length} components for ${rigType}`;
    }
    if (!result.totalEstimatedCost) {
      result.totalEstimatedCost = "Contact suppliers for pricing";
    }
    if (!result.nextSteps) {
      result.nextSteps = [
        "Purchase the recommended components from your preferred supplier",
        "Wire everything according to the manufacturer's instructions",
        "Test the system with a multimeter before connecting loads",
      ];
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("ai-component-builder error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

function mapCategoryToCap(category: string): string {
  const map: Record<string, string> = {
    battery: "battery_storage",
    solar_panel: "solar_generation",
    mppt_charger: "mppt_charging",
    inverter: "ac_inversion",
    inverter_charger: "ac_inversion",
    dc_dc_charger: "dc_dc_charging",
    monitoring: "monitoring",
    power_hub: "portable_power_station",
  };
  return map[category] || "battery_storage";
}