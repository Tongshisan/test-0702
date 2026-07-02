import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.0";

const GOOGLE_API_KEY = Deno.env.get("GOOGLE_PLACES_API_KEY");

// ── CORS headers for browser access ───────────────────────────────────────
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-client-info, apikey",
};

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (!GOOGLE_API_KEY) {
    return new Response(
      JSON.stringify({ error: "Server configuration error: API key not set" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON body" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  const { type, query, countryCode, placeId, sessionToken } = body;

  // ── Autocomplete ───────────────────────────────────────────────────────
  if (type === "autocomplete") {
    const url = "https://places.googleapis.com/v1/places:autocomplete";
    const payload: Record<string, unknown> = {
      input: query,
      includedPrimaryTypes: [
        "locality",
        "campground",
        "natural_feature",
        "tourist_attraction",
        "point_of_interest",
      ],
      languageCode: "en",
    };
    if (countryCode) payload.regionCode = (countryCode as string).toUpperCase();
    if (sessionToken) payload.sessionToken = sessionToken;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": GOOGLE_API_KEY,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Google Places autocomplete error:", res.status, errText);
      return new Response(
        JSON.stringify({ error: "Places API error", status: res.status, detail: errText }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await res.json();

    const suggestions = (data.suggestions ?? []).map((s: any) => {
      const pred = s.placePrediction;
      const pid = pred.place ? pred.place.replace("places/", "") : "";
      const mainText = pred.structuredFormat?.mainText?.text ?? pred.text?.text ?? "";
      const secondaryText = pred.structuredFormat?.secondaryText?.text ?? "";
      return {
        placeId: pid,
        name: mainText,
        address: secondaryText,
        fullText: pred.text?.text ?? `${mainText}, ${secondaryText}`,
        types: pred.types ?? [],
      };
    });

    return new Response(
      JSON.stringify({ suggestions, sessionToken }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  // ── Place Details ──────────────────────────────────────────────────────
  if (type === "details") {
    const url = `https://places.googleapis.com/v1/places/${placeId}`;
    const res = await fetch(url, {
      headers: {
        "X-Goog-Api-Key": GOOGLE_API_KEY,
        "X-Goog-FieldMask": "id,displayName,location,formattedAddress,addressComponents,types",
      },
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("Google Places details error:", res.status, errText);
      return new Response(
        JSON.stringify({ error: "Place details error", status: res.status, detail: errText }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await res.json();

    const components = data.addressComponents ?? [];
    const getComponent = (types: string[]) =>
      components.find((c: any) => types.some((t) => c.types?.includes(t)))?.longText;

    const getShortComponent = (types: string[]) =>
      components.find((c: any) => types.some((t) => c.types?.includes(t)))?.shortText;

    const result = {
      lat: data.location?.latitude,
      lon: data.location?.longitude,
      name: data.displayName?.text ?? data.formattedAddress,
      formattedAddress: data.formattedAddress,
      country: getComponent(["country"]),
      countryCode: getShortComponent(["country"]),
      state: getComponent(["administrative_area_level_1"]),
      city: getComponent(["locality", "postal_town"]),
      postcode: getComponent(["postal_code"]),
      types: data.types ?? [],
      placeId: data.id,
    };

    return new Response(
      JSON.stringify({ result }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  return new Response(
    JSON.stringify({ error: "Invalid type. Use 'autocomplete' or 'details'." }),
    { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
  );
});