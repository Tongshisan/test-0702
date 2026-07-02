/**
 * generate-campsite-photo
 *
 * Generates a highly contextual AI photo for a campsite using:
 * - Exact coordinates → elevation, climate zone, hemisphere
 * - OSM nearby features (beach, forest, river, cliff within 2km)
 * - Campsite type, facilities, solar score
 * - Country + region for cultural/landscape accuracy
 * - Transparent AI_GENERATED labelling
 *
 * Also supports batch mode: pass campsite_ids[] to process multiple at once.
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.openstreetmap.ru/api/interpreter",
];

const USER_AGENT = "DIYOffGridAdvisor/1.0 (campsite-photo-gen; contact@diyoffgridadvisor.com)";

// ── Fetch nearby OSM features within radius_m metres ────────────────────────

async function fetchNearbyFeatures(lat: number, lon: number, radiusM = 2000): Promise<{
  hasBeach: boolean; hasForest: boolean; hasRiver: boolean; hasLake: boolean;
  hasCliff: boolean; hasMountain: boolean; hasDesert: boolean; hasFarmland: boolean;
  hasHeathland: boolean; naturalType: string | null; surfaceType: string | null;
  nearestWaterName: string | null;
}> {
  const query = `[out:json][timeout:15];
(
  node["natural"~"beach|water|cliff|peak|volcano|heath|scrub|grassland|wood"](around:${radiusM},${lat},${lon});
  way["natural"~"beach|water|cliff|wood|scrub|heath|grassland"](around:${radiusM},${lat},${lon});
  way["landuse"~"forest|farmland|meadow|orchard|vineyard"](around:${radiusM},${lat},${lon});
  way["waterway"~"river|stream|canal"](around:${radiusM},${lat},${lon});
  node["waterway"~"river|stream"](around:${radiusM},${lat},${lon});
  way["leisure"="nature_reserve"](around:${radiusM},${lat},${lon});
);
out tags 20;`;

  const result = { hasBeach: false, hasForest: false, hasRiver: false, hasLake: false,
    hasCliff: false, hasMountain: false, hasDesert: false, hasFarmland: false,
    hasHeathland: false, naturalType: null as string | null, surfaceType: null as string | null,
    nearestWaterName: null as string | null };

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 18000);
      const resp = await fetch(`${endpoint}?data=${encodeURIComponent(query)}`, {
        headers: { "User-Agent": USER_AGENT, "Accept": "application/json" },
        signal: ctrl.signal,
      });
      clearTimeout(t);

      if (!resp.ok) continue;
      const data = await resp.json();
      const elements = (data.elements ?? []) as Array<{ tags?: Record<string, string> }>;

      for (const el of elements) {
        const tags = el.tags ?? {};
        const nat = tags.natural ?? "";
        const landuse = tags.landuse ?? "";
        const waterway = tags.waterway ?? "";

        if (nat === "beach") result.hasBeach = true;
        if (nat === "wood" || landuse === "forest") result.hasForest = true;
        if (waterway === "river" || waterway === "stream") {
          result.hasRiver = true;
          if (tags.name && !result.nearestWaterName) result.nearestWaterName = tags.name;
        }
        if (nat === "water" || nat === "lake") {
          result.hasLake = true;
          if (tags.name && !result.nearestWaterName) result.nearestWaterName = tags.name;
        }
        if (nat === "cliff") result.hasCliff = true;
        if (nat === "peak" || nat === "volcano") result.hasMountain = true;
        if (nat === "heath" || nat === "scrub") result.hasHeathland = true;
        if (landuse === "farmland" || landuse === "meadow") result.hasFarmland = true;
        if (!result.naturalType && nat) result.naturalType = nat;
      }

      return result;
    } catch (_e) { continue; }
  }

  return result;
}

// ── Get elevation from Open-Elevation ───────────────────────────────────────

async function getElevation(lat: number, lon: number): Promise<number> {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 8000);
    const resp = await fetch(
      `https://api.open-elevation.com/api/v1/lookup?locations=${lat},${lon}`,
      { signal: ctrl.signal }
    );
    clearTimeout(t);
    if (!resp.ok) return 0;
    const data = await resp.json();
    return data.results?.[0]?.elevation ?? 0;
  } catch { return 0; }
}

// ── Derive climate zone from coordinates ────────────────────────────────────

function getClimateZone(lat: number, lon: number): string {
  const absLat = Math.abs(lat);
  const isSouthern = lat < 0;

  if (absLat < 10) return "tropical rainforest";
  if (absLat < 23.5) return isSouthern ? "subtropical" : "tropical savanna";
  if (absLat < 35) {
    if ((lon > -10 && lon < 40) || (lon > 110 && lon < 155 && isSouthern) ||
        (lon > 15 && lon < 35 && isSouthern)) return "mediterranean";
    return "subtropical";
  }
  if (absLat < 50) return "temperate";
  if (absLat < 60) return "continental";
  return "subarctic";
}

// ── Build the rich image prompt ──────────────────────────────────────────────

function buildImagePrompt(params: {
  name: string; country: string; locationName: string | null;
  type: string; isFree: boolean; facilities: string[];
  solarScore: number; avgSunHours: number;
  lat: number; lon: number; elevation: number;
  nearby: Awaited<ReturnType<typeof fetchNearbyFeatures>>;
  climateZone: string;
}): string {
  const { name, country, locationName, type, isFree, facilities,
    solarScore, avgSunHours, lat, lon, elevation, nearby, climateZone } = params;

  const parts: string[] = [];

  // Terrain / landscape
  if (nearby.hasBeach) parts.push("coastal campsite with ocean views, sandy beach nearby");
  else if (nearby.hasRiver) parts.push(`riverside campsite${nearby.nearestWaterName ? ` near ${nearby.nearestWaterName}` : ", river flowing past"}`);
  else if (nearby.hasLake) parts.push(`lakeside campsite${nearby.nearestWaterName ? ` on ${nearby.nearestWaterName}` : ", calm lake nearby"}`);
  else if (nearby.hasCliff && elevation > 200) parts.push("dramatic clifftop campsite with sweeping views");
  else if (nearby.hasMountain || elevation > 1500) parts.push("high altitude mountain campsite, alpine terrain");
  else if (elevation > 800) parts.push("highland plateau campsite, elevated terrain");
  else if (nearby.hasForest) parts.push("forested campsite, trees surrounding clearing");
  else if (nearby.hasHeathland) parts.push("open heathland campsite, low scrubby vegetation");
  else if (nearby.hasFarmland) parts.push("rural campsite in open farmland");
  else parts.push("open bush campsite, natural clearing");

  // Country
  const countryDescriptors: Record<string, string> = {
    AU: "Australian outback wilderness",
    NZ: "New Zealand native bush",
    ZA: "South African landscape",
    US: "American wilderness",
    CA: "Canadian wilderness",
    EU: "European countryside",
  };
  parts.push(countryDescriptors[country] ?? "wilderness landscape");

  // Climate vegetation
  if (climateZone === "mediterranean") parts.push("fynbos scrubland, protea bushes" + (country === "ZA" ? ", Cape flora" : ", mediterranean vegetation"));
  else if (climateZone === "tropical rainforest") parts.push("lush tropical vegetation, dense green foliage");
  else if (climateZone === "tropical savanna") parts.push("savanna grassland, acacia trees");
  else if (climateZone === "subtropical" && country === "AU") parts.push("eucalyptus trees, dry grass");
  else if (climateZone === "temperate") parts.push("green rolling hills, mixed woodland");
  else if (climateZone === "continental") parts.push("pine forest, rocky terrain");
  else if (climateZone === "subarctic") parts.push("sparse boreal forest, tundra");

  // Elevation
  if (elevation > 2000) parts.push("snow-capped peaks visible in distance");
  else if (elevation > 1000) parts.push("mountain ridgelines visible");
  else if (elevation < 20 && nearby.hasBeach) parts.push("sea level, ocean horizon visible");

  // Campsite type
  if (type === "national_park") parts.push("national park campsite, well-maintained, signage");
  else if (type === "caravan_park") parts.push("caravan park, level sites, some infrastructure");
  else if (isFree) parts.push("free bush camp, minimal infrastructure, raw natural setting");

  // Facilities
  const visibleFacilities: string[] = [];
  if (facilities.includes("fire_pit") || facilities.includes("bbq")) visibleFacilities.push("stone fire ring");
  if (facilities.includes("toilets")) visibleFacilities.push("small amenity block");
  if (facilities.includes("power")) visibleFacilities.push("power posts");
  if (visibleFacilities.length) parts.push(visibleFacilities.join(", "));

  // Solar / sky
  if (solarScore > 70 || avgSunHours > 6) parts.push("wide open sky, minimal shade, excellent solar exposure");
  else if (solarScore > 40) parts.push("partly open sky, dappled light through trees");
  else parts.push("sheltered site, tree canopy overhead");

  // Hemisphere lighting
  const isSouthern = lat < 0;
  parts.push(isSouthern ? "southern hemisphere lighting, sun from north" : "northern hemisphere lighting");
  parts.push("golden hour late afternoon light, long shadows");

  // Photography style
  parts.push("photorealistic landscape photography, wide angle 24mm, natural colours, no people, no text, no watermarks, high detail");

  return parts.join(", ");
}

// ── Generate image via Stable Diffusion / readdy API ────────────────────────

async function generateImage(prompt: string, campsiteId: string): Promise<string | null> {
  try {
    const imageUrl = `https://readdy.ai/api/search-image?query=${encodeURIComponent(prompt)}&width=800&height=500&seq=${campsiteId}&orientation=landscape`;

    // Guard: URL length limit. Most servers choke past ~3000 chars total.
    if (imageUrl.length > 2800) {
      console.warn(`[${campsiteId}] Prompt URL too long (${imageUrl.length} chars). Truncating prompt.`);
      const maxPromptChars = 2800 - `https://readdy.ai/api/search-image?query=&width=800&height=500&seq=${campsiteId}&orientation=landscape`.length;
      const truncatedPrompt = prompt.slice(0, maxPromptChars - 10);
      const truncatedUrl = `https://readdy.ai/api/search-image?query=${encodeURIComponent(truncatedPrompt)}&width=800&height=500&seq=${campsiteId}&orientation=landscape`;

      const ctrl2 = new AbortController();
      const t2 = setTimeout(() => ctrl2.abort(), 15000);
      const resp2 = await fetch(truncatedUrl, { method: "GET", signal: ctrl2.signal });
      clearTimeout(t2);
      console.log(`[${campsiteId}] Truncated prompt GET status: ${resp2.status}`);
      if (resp2.ok) return truncatedUrl;
      return null;
    }

    // Try GET first — HEAD often fails on image-gen endpoints
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 15000);
    const resp = await fetch(imageUrl, { method: "GET", signal: ctrl.signal });
    clearTimeout(t);

    console.log(`[${campsiteId}] Rich prompt GET status: ${resp.status}`);
    if (resp.ok) return imageUrl;

    // If GET failed, try once more with a shorter fallback prompt
    console.warn(`[${campsiteId}] Rich prompt failed (${resp.status}), trying fallback...`);
    const fallbackPrompt = `photorealistic landscape of a campsite, ${prompt.split(",")[0]}, natural colours, no people, no text, no watermarks`;
    const fallbackUrl = `https://readdy.ai/api/search-image?query=${encodeURIComponent(fallbackPrompt)}&width=800&height=500&seq=${campsiteId}_fb&orientation=landscape`;

    const ctrlFb = new AbortController();
    const tFb = setTimeout(() => ctrlFb.abort(), 15000);
    const respFb = await fetch(fallbackUrl, { method: "GET", signal: ctrlFb.signal });
    clearTimeout(tFb);

    console.log(`[${campsiteId}] Fallback prompt GET status: ${respFb.status}`);
    if (respFb.ok) return fallbackUrl;

    return null;
  } catch (err) {
    console.error(`[${campsiteId}] Image generation error:`, err instanceof Error ? err.message : String(err));
    return null;
  }
}

// ── Process a single campsite ────────────────────────────────────────────────

async function processCampsite(
  sb: ReturnType<typeof createClient>,
  campsite: {
    id: string; name: string; lat: number; lng: number;
    country: string; location_name: string | null; type: string;
    is_free: boolean; facilities: string[]; solar_score: number;
    avg_sun_hours: number;
  }
): Promise<{ success: boolean; photoUrl?: string; error?: string }> {
  try {
    const [nearby, elevation] = await Promise.all([
      fetchNearbyFeatures(campsite.lat, campsite.lng),
      getElevation(campsite.lat, campsite.lng),
    ]);

    const climateZone = getClimateZone(campsite.lat, campsite.lng);

    const prompt = buildImagePrompt({
      name: campsite.name,
      country: campsite.country,
      locationName: campsite.location_name,
      type: campsite.type,
      isFree: campsite.is_free,
      facilities: campsite.facilities ?? [],
      solarScore: campsite.solar_score ?? 50,
      avgSunHours: campsite.avg_sun_hours ?? 5,
      lat: campsite.lat,
      lon: campsite.lng,
      elevation,
      nearby,
      climateZone,
    });

    const photoUrl = await generateImage(prompt, campsite.id);

    if (photoUrl) {
      await sb.from("campsites").update({
        photo_url: photoUrl,
        photo_source: "ai_generated",
        photo_prompt: prompt,
        nearby_features: nearby,
        updated_at: new Date().toISOString(),
      }).eq("id", campsite.id);

      return { success: true, photoUrl };
    }

    return { success: false, error: "Image generation failed — endpoint returned non-OK or timed out" };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

// ── Main handler ─────────────────────────────────────────────────────────────

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(supabaseUrl, supabaseKey);

    const body = await req.json().catch(() => ({}) as Record<string, unknown>);
    const campsiteId: string | null = body.campsite_id ?? null;
    const batchSize: number = Math.min(body.batch_size ?? 10, 20);
    const country: string | null = body.country ?? null;
    const onlyMissingPhotos: boolean = body.only_missing ?? true;

    // Single campsite mode
    if (campsiteId) {
      const { data: campsite, error } = await sb
        .from("campsites")
        .select("id, name, lat, lng, country, location_name, type, is_free, facilities, solar_score, avg_sun_hours")
        .eq("id", campsiteId)
        .maybeSingle();

      if (error || !campsite) {
        return new Response(JSON.stringify({ success: false, error: "Campsite not found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const result = await processCampsite(sb, campsite as Parameters<typeof processCampsite>[1]);
      return new Response(JSON.stringify(result),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Batch mode
    let query = sb
      .from("campsites")
      .select("id, name, lat, lng, country, location_name, type, is_free, facilities, solar_score, avg_sun_hours")
      .limit(batchSize);

    if (onlyMissingPhotos) query = query.is("photo_url", null);
    if (country) query = query.eq("country", country);

    const { data: campsites, error: fetchErr } = await query;
    if (fetchErr) throw new Error(fetchErr.message);

    if (!campsites?.length) {
      return new Response(JSON.stringify({ success: true, processed: 0, message: "No campsites need photos" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    let succeeded = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const campsite of campsites) {
      const result = await processCampsite(sb, campsite as Parameters<typeof processCampsite>[1]);
      if (result.success) succeeded++;
      else { failed++; if (result.error) errors.push(`${campsite.name}: ${result.error}`); }
      // Rate-limit friendly delay — 1200ms between each call
      await new Promise((r) => setTimeout(r, 1200));
    }

    // Get remaining count
    const { count: remaining } = await sb
      .from("campsites")
      .select("*", { count: "exact", head: true })
      .is("photo_url", null);

    return new Response(JSON.stringify({
      success: true,
      processed: campsites.length,
      succeeded,
      failed,
      remaining: remaining ?? 0,
      errors: errors.length ? errors : undefined,
      message: `Generated ${succeeded}/${campsites.length} photos. ${remaining ?? 0} campsites still need photos.`,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ success: false, error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
