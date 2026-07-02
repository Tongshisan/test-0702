import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const FETCH_TIMEOUT_MS = 120000;

const MODEL_CHAIN = [
  "claude-sonnet-5",
  "claude-opus-4-8",
];

interface TripBuilderRequest {
  prompt: string;
  userId: string;
  systemContext?: {
    panelWatts?: number;
    batteryAh?: number;
    batteryChemistry?: string;
    voltage?: number;
    vehicleType?: string;
  };
  preferences?: {
    country?: string;
    maxDailyDriveKm?: number;
    preferFree?: boolean;
    minSolarScore?: number;
    startDate?: string;
    nights?: number;
  };
}

interface GeneratedStop {
  location_name: string;
  lat: number;
  lng: number;
  nights: number;
  arrival_date: string;
  notes: string;
  solar_rationale: string;
  estimated_psh: number;
  campsite_type: string;
  is_free: boolean;
}

interface TripBuilderResponse {
  trip_name: string;
  trip_description: string;
  stops: GeneratedStop[];
  total_nights: number;
  total_distance_km: number;
  solar_summary: string;
  ai_tips: string[];
  matched_campsites: Array<{ stop_index: number; campsite_id: string; campsite_name: string }>;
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
          console.warn(`ai-trip-builder: model ${model} unavailable, trying fallback`);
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
        console.warn(`ai-trip-builder: model ${model} error, trying fallback`);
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

    const body: TripBuilderRequest = await req.json();
    const { prompt, systemContext, preferences } = body;

    let campsiteQuery = supabase
      .from("campsites")
      .select("id,name,lat,lng,type,country,state_region,avg_sun_hours,solar_score,is_free,avg_signal_bars,avg_road_condition")
      .order("solar_score", { ascending: false })
      .limit(80);

    if (preferences?.country) campsiteQuery = campsiteQuery.eq("country", preferences.country);
    if (preferences?.minSolarScore) campsiteQuery = campsiteQuery.gte("solar_score", preferences.minSolarScore);
    if (preferences?.preferFree) campsiteQuery = campsiteQuery.eq("is_free", true);

    const { data: campsites } = await campsiteQuery;
    const campsiteList = (campsites ?? []).slice(0, 40).map((c) => ({
      id: c.id, name: c.name, lat: c.lat, lng: c.lng, type: c.type,
      region: c.state_region, solar_score: c.solar_score, avg_sun_hours: c.avg_sun_hours,
      is_free: c.is_free, signal: c.avg_signal_bars, road: c.avg_road_condition,
    }));

    const today = new Date();
    const startDate = preferences?.startDate ?? today.toISOString().split("T")[0];

    const systemPrompt = `You are an expert off-grid van life trip planner with deep knowledge of solar power systems and camping in Australia, New Zealand, South Africa, USA, Canada, and Europe.

Your job is to create detailed, realistic trip itineraries optimised for solar power generation. You understand:
- Peak sun hours (PSH) vary by location, season, and latitude
- Van lifers need to balance driving distance with charging time
- Free camps are preferred but caravan parks are sometimes needed for power
- Starlink works best in open areas away from trees
- Road conditions matter for different vehicle types

User's solar system:
${systemContext ? JSON.stringify(systemContext, null, 2) : "Unknown system — assume a typical 400W panel, 200Ah LiFePO4 setup"}

Available real campsites in the database (use these IDs when possible):
${JSON.stringify(campsiteList, null, 2)}

Today's date: ${today.toISOString().split("T")[0]}
Trip start date: ${startDate}

IMPORTANT: Respond ONLY with valid JSON matching this exact schema:
{
  "trip_name": "string — catchy, descriptive name",
  "trip_description": "string — 2-3 sentence overview",
  "stops": [
    {
      "location_name": "string",
      "lat": number,
      "lng": number,
      "nights": number (1-7),
      "arrival_date": "YYYY-MM-DD",
      "notes": "string — what to do/see here",
      "solar_rationale": "string — why this stop is good/bad for solar",
      "estimated_psh": number (2.0-10.0),
      "campsite_type": "free|caravan_park|national_park|station|rest_area",
      "is_free": boolean,
      "matched_campsite_id": "string|null — use real campsite ID from the list if matching"
    }
  ],
  "total_nights": number,
  "total_distance_km": number,
  "solar_summary": "string — overall solar viability assessment",
  "ai_tips": ["string", "string", "string"] — 3 practical tips for this specific route
}`;

    const userMessage = `Plan a trip based on this request: "${prompt}"

${preferences?.nights ? `Target duration: ${preferences.nights} nights` : ""}
${preferences?.maxDailyDriveKm ? `Max daily drive: ${preferences.maxDailyDriveKm}km` : ""}
${preferences?.preferFree ? "Preference: free camps only where possible" : ""}
${preferences?.minSolarScore ? `Minimum solar score: ${preferences.minSolarScore}` : ""}

Create a realistic, detailed itinerary with 3-8 stops. Use real campsite IDs from the provided list where the location matches. Calculate realistic driving distances between stops. Optimise for solar charging opportunities.`;

    const rawText = await callWithFallback(anthropicKey, systemPrompt, userMessage, 4096);

    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found in Claude response");

    const tripData = JSON.parse(jsonMatch[0]) as TripBuilderResponse & {
      stops: Array<GeneratedStop & { matched_campsite_id?: string }>;
    };

    const matchedCampsites: TripBuilderResponse["matched_campsites"] = [];
    tripData.stops.forEach((stop, idx) => {
      if (stop.matched_campsite_id) {
        const cs = campsiteList.find((c) => c.id === stop.matched_campsite_id);
        if (cs) matchedCampsites.push({ stop_index: idx, campsite_id: cs.id, campsite_name: cs.name });
      }
    });

    const result: TripBuilderResponse = {
      trip_name: tripData.trip_name,
      trip_description: tripData.trip_description,
      stops: tripData.stops,
      total_nights: tripData.total_nights,
      total_distance_km: tripData.total_distance_km,
      solar_summary: tripData.solar_summary,
      ai_tips: tripData.ai_tips ?? [],
      matched_campsites: matchedCampsites,
    };

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("ai-trip-builder error:", err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});