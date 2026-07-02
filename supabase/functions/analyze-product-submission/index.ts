import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface SubmissionInput {
  brand?: string;
  model_name?: string;
  category?: string;
  extracted_specs?: Record<string, unknown>;
  photo_url?: string;
  region_code?: string;
  system_device_id?: string;
  user_id?: string;
}

interface MatchCandidate {
  product_id: string;
  brand: string;
  model_name: string;
  category: string;
  confidence: number;
  match_reason: string;
  regional_variant?: {
    regional_sku: string;
    region_code: string;
    regional_name: string;
  };
}

// Simple Levenshtein distance for fuzzy matching
function levenshtein(a: string, b: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      matrix[i][j] = b.charAt(i - 1) === a.charAt(j - 1)
        ? matrix[i - 1][j - 1]
        : Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
    }
  }
  return matrix[b.length][a.length];
}

function fuzzyScore(input: string, target: string): number {
  const inputLower = input.toLowerCase().trim();
  const targetLower = target.toLowerCase().trim();
  if (inputLower === targetLower) return 100;
  if (targetLower.includes(inputLower)) return 95;
  if (inputLower.includes(targetLower)) return 90;
  const maxLen = Math.max(inputLower.length, targetLower.length);
  if (maxLen === 0) return 0;
  const dist = levenshtein(inputLower, targetLower);
  return Math.round(((maxLen - dist) / maxLen) * 100);
}

function combinedScore(brandScore: number, modelScore: number, specScore: number): number {
  // Brand match is most important, then model, then specs
  return Math.round(brandScore * 0.4 + modelScore * 0.45 + specScore * 0.15);
}

async function findMatches(
  supabase: ReturnType<typeof createClient>,
  input: SubmissionInput
): Promise<{ candidates: MatchCandidate[]; regionalMatches: MatchCandidate[] }> {
  const candidates: MatchCandidate[] = [];
  const regionalMatches: MatchCandidate[] = [];

  const brandQuery = input.brand?.toLowerCase().trim() ?? "";
  const modelQuery = input.model_name?.toLowerCase().trim() ?? "";
  const category = input.category?.toLowerCase().trim() ?? "";
  const regionCode = input.region_code?.toUpperCase() ?? "";

  // 1. Search canonical products
  const { data: products } = await supabase
    .from("products")
    .select("id, brand, model_name, category, capacity_ah, voltage_v, chemistry, watt_peak_wp, continuous_watts, max_pv_voltage_v, mppt_charge_current_a, image_url")
    .eq("is_canonical", true)
    .or(`brand.ilike.%${brandQuery}%,model_name.ilike.%${modelQuery}%`)
    .limit(20);

  if (products) {
    for (const p of products) {
      const brandScore = fuzzyScore(brandQuery, p.brand ?? "");
      const modelScore = fuzzyScore(modelQuery, p.model_name ?? "");

      // Spec matching
      let specScore = 0;
      const specs = input.extracted_specs ?? {};
      if (specs.capacity_ah && p.capacity_ah) {
        const capDiff = Math.abs(Number(specs.capacity_ah) - Number(p.capacity_ah));
        specScore += capDiff < 5 ? 100 : capDiff < 20 ? 70 : capDiff < 50 ? 40 : 10;
      }
      if (specs.voltage_v && p.voltage_v) {
        specScore += Number(specs.voltage_v) === Number(p.voltage_v) ? 100 : 0;
      }
      if (specs.chemistry && p.chemistry) {
        specScore += (specs.chemistry as string).toLowerCase() === (p.chemistry ?? "").toLowerCase() ? 100 : 0;
      }
      if (specs.watt_peak_wp && p.watt_peak_wp) {
        specScore += Math.abs(Number(specs.watt_peak_wp) - Number(p.watt_peak_wp)) < 10 ? 100 : 50;
      }
      specScore = specScore > 0 ? specScore / (
        (specs.capacity_ah ? 1 : 0) + (specs.voltage_v ? 1 : 0) + (specs.chemistry ? 1 : 0) + (specs.watt_peak_wp ? 1 : 0) || 1
      ) : 50;

      const confidence = combinedScore(brandScore, modelScore, specScore);
      if (confidence >= 50) {
        candidates.push({
          product_id: p.id,
          brand: p.brand,
          model_name: p.model_name,
          category: p.category,
          confidence,
          match_reason: `Brand: ${brandScore}%, Model: ${modelScore}%, Specs: ${Math.round(specScore)}%`,
        });
      }
    }
  }

  // 2. Search regional variants if region provided
  if (regionCode) {
    const { data: regionalProducts } = await supabase
      .from("product_regions")
      .select("id, product_id, region_code, regional_sku, regional_name, products(id, brand, model_name, category)")
      .eq("region_code", regionCode)
      .or(`regional_sku.ilike.%${modelQuery}%,regional_name.ilike.%${modelQuery}%`)
      .limit(10);

    if (regionalProducts) {
      for (const rp of regionalProducts) {
        const p = rp.products as Record<string, unknown>;
        const brandScore = fuzzyScore(brandQuery, (p.brand as string) ?? "");
        const modelScore = fuzzyScore(modelQuery, (rp.regional_name as string) ?? "");
        const skuScore = fuzzyScore(modelQuery, (rp.regional_sku as string) ?? "");
        const confidence = combinedScore(brandScore, Math.max(modelScore, skuScore), 50);

        if (confidence >= 60) {
          regionalMatches.push({
            product_id: rp.product_id,
            brand: (p.brand as string) ?? "",
            model_name: (p.model_name as string) ?? "",
            category: (p.category as string) ?? "",
            confidence,
            match_reason: `Regional SKU match: ${rp.regional_sku} (${regionCode})`,
            regional_variant: {
              regional_sku: rp.regional_sku ?? "",
              region_code: rp.region_code,
              regional_name: rp.regional_name ?? "",
            },
          });
        }
      }
    }
  }

  // Sort by confidence descending
  candidates.sort((a, b) => b.confidence - a.confidence);
  regionalMatches.sort((a, b) => b.confidence - a.confidence);

  return { candidates, regionalMatches };
}

function determineAction(
  candidates: MatchCandidate[],
  regionalMatches: MatchCandidate[],
  input: SubmissionInput
): {
  action: "confirm_match" | "disambiguate" | "regional_alias" | "new_product";
  topCandidate?: MatchCandidate;
  allCandidates: MatchCandidate[];
  confidence: number;
  questions?: string[];
} {
  const all = [...regionalMatches, ...candidates];
  all.sort((a, b) => b.confidence - a.confidence);

  // High confidence single match
  if (all.length === 1 && all[0].confidence >= 90) {
    return {
      action: all[0].regional_variant ? "regional_alias" : "confirm_match",
      topCandidate: all[0],
      allCandidates: all,
      confidence: all[0].confidence,
    };
  }

  // Multiple high confidence matches — need disambiguation
  if (all.length >= 2 && all[0].confidence >= 70) {
    const top = all[0];
    const second = all[1];
    const gap = top.confidence - second.confidence;

    if (gap >= 15 && top.confidence >= 85) {
      return {
        action: top.regional_variant ? "regional_alias" : "confirm_match",
        topCandidate: top,
        allCandidates: all,
        confidence: top.confidence,
      };
    }

    // Close match — disambiguate
    const questions = generateDisambiguationQuestions(all.slice(0, 4), input);
    return {
      action: "disambiguate",
      topCandidate: top,
      allCandidates: all.slice(0, 4),
      confidence: top.confidence,
      questions,
    };
  }

  // Low confidence or no matches
  if (all.length > 0 && all[0].confidence >= 60) {
    return {
      action: "disambiguate",
      topCandidate: all[0],
      allCandidates: all.slice(0, 3),
      confidence: all[0].confidence,
      questions: generateDisambiguationQuestions(all.slice(0, 3), input),
    };
  }

  return {
    action: "new_product",
    allCandidates: [],
    confidence: 0,
    questions: generateIntakeQuestions(input),
  };
}

function generateDisambiguationQuestions(candidates: MatchCandidate[], input: SubmissionInput): string[] {
  const questions: string[] = [];
  const specs = input.extracted_specs ?? {};

  // Check voltage differences
  const voltages = [...new Set(candidates.map((c) => {
    // We'd need to fetch full specs here, but for now use a simple heuristic
    return null;
  }).filter(Boolean))];

  if (candidates.length >= 2) {
    questions.push(`I found ${candidates.length} possible matches. Is yours the ${candidates[0].brand} ${candidates[0].model_name}, or one of the others shown?`);
  }

  if (!specs.voltage_v) {
    questions.push("What voltage is your battery? (12V, 24V, or 48V)");
  }
  if (!specs.chemistry && input.category === "battery") {
    questions.push("Is this a lithium (LiFePO4) or lead-acid (AGM/Gel) battery?");
  }

  return questions;
}

function generateIntakeQuestions(input: SubmissionInput): string[] {
  const questions: string[] = [];
  const specs = input.extracted_specs ?? {};

  if (!input.brand) questions.push("What brand is this product?");
  if (!input.model_name) questions.push("What's the model name or number?");
  if (!input.category) questions.push("What type of product is this? (battery, solar panel, MPPT, inverter, etc.)");

  if (input.category === "battery" || (!input.category && !specs.capacity_ah)) {
    if (!specs.capacity_ah) questions.push("What's the capacity in Ah?");
    if (!specs.voltage_v) questions.push("What's the voltage? (12V, 24V, 48V)");
    if (!specs.chemistry) questions.push("What chemistry? (LiFePO4, AGM, Gel, Flooded)");
  }

  if (input.category === "panel" || input.category === "solar_panel") {
    if (!specs.watt_peak_wp) questions.push("What's the watt rating? (e.g. 200W)");
  }

  if (input.category === "mppt") {
    if (!specs.max_pv_voltage_v) questions.push("What's the max PV input voltage?");
    if (!specs.mppt_charge_current_a) questions.push("What's the charge current rating?");
  }

  return questions;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseKey);

    const input: SubmissionInput = await req.json();

    // Find matches
    const { candidates, regionalMatches } = await findMatches(supabase, input);

    // Determine action
    const result = determineAction(candidates, regionalMatches, input);

    // If we have a photo_url and low confidence, we could call Claude Vision here
    // For now, we return the fuzzy match results
    const needsPhotoAnalysis = result.action === "new_product" && input.photo_url && !input.extracted_specs;

    return new Response(
      JSON.stringify({
        action: result.action,
        confidence: result.confidence,
        top_candidate: result.topCandidate ?? null,
        candidates: result.allCandidates,
        questions: result.questions ?? [],
        needs_photo_analysis: needsPhotoAnalysis,
        region_code: input.region_code,
        message: getActionMessage(result.action, result.topCandidate, result.confidence),
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function getActionMessage(
  action: string,
  candidate?: MatchCandidate,
  confidence?: number
): string {
  switch (action) {
    case "confirm_match":
      return `We found a strong match (${confidence}% confidence): ${candidate?.brand} ${candidate?.model_name}. Is this correct?`;
    case "regional_alias":
      return `We found the ${candidate?.regional_variant?.region_code} variant: ${candidate?.brand} ${candidate?.model_name} (${candidate?.regional_variant?.regional_sku}). Is this your product?`;
    case "disambiguate":
      return "We found a few possible matches. Help me narrow it down:";
    case "new_product":
      return "We don't have this exact product in our database yet. Let me ask a few quick questions to help identify it.";
    default:
      return "Analyzing your submission...";
  }
}
