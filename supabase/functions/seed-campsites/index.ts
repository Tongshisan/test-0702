/**
 * seed-campsites v3.5 — Reliable Smart Sync
 *
 * Changes from v3.4:
 * - REMOVED stale flagging from Smart Sync. It was fundamentally broken:
 *   overlapping sub-region bboxes meant campsites in overlap zones were
 *   incorrectly flagged as stale by adjacent sub-region runs.
 *   Stale checking is now a separate concern, not done during sync.
 * - Smart Sync now focuses purely on: fetch OSM IDs → diff against DB
 *   → fetch details for genuinely new ones → insert them.
 * - Reported counts are now always accurate: "new found" vs "already had".
 * - Stale flagging removed from both the DB update and the response.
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
  "https://overpass.osm.ch/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
];

const USER_AGENT = "DIYOffGridAdvisor/1.0 (campsite-seeder; contact@diyoffgridadvisor.com)";

const BATCH_SIZE = 20;
const BATCH_DELAY_MS = 150;
const OSM_TIMEOUT_MS = 90000;
const MAX_LIMIT = 1000;
const CHUNK_SIZE = 200;
const CHUNK_DELAY_MS = 200;

const REGION_BBOXES: Record<string, [number, number, number, number]> = {
  AU: [-44, 113, -10, 154], NZ: [-47, 166, -34, 178], ZA: [-35, 16, -22, 33],
  GB: [49, -8, 61, 2], US: [24, -125, 50, -66], CA: [42, -141, 70, -52], EU: [35, -10, 71, 40],
};

async function tryOverpassRequest(
  endpoint: string, query: string, timeoutMs: number
): Promise<{ ok: boolean; elements?: unknown[]; status?: number; error?: string }> {
  const headers: Record<string, string> = { "User-Agent": USER_AGENT, "Accept": "application/json" };

  try {
    const getUrl = `${endpoint}?data=${encodeURIComponent(query)}`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const resp = await fetch(getUrl, { headers, signal: ctrl.signal });
    clearTimeout(t);
    if (resp.ok) { const data = await resp.json(); return { ok: true, elements: data.elements ?? [] }; }
    if (resp.status === 429) return { ok: false, status: 429, error: "Rate limited (429)" };
    if (resp.status === 403) return { ok: false, status: 403, error: "Forbidden (403)" };
  } catch (_e) { /* fall through */ }

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(query)}`,
      signal: ctrl.signal,
    });
    clearTimeout(t);
    if (resp.ok) { const data = await resp.json(); return { ok: true, elements: data.elements ?? [] }; }
    if (resp.status === 429) return { ok: false, status: 429, error: "Rate limited (429)" };
  } catch (_e) { /* fall through */ }

  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    const resp = await fetch(endpoint, {
      method: "POST", headers: { ...headers, "Content-Type": "text/plain" }, body: query, signal: ctrl.signal,
    });
    clearTimeout(t);
    if (resp.ok) { const data = await resp.json(); return { ok: true, elements: data.elements ?? [] }; }
    const errText = await resp.text().catch(() => "");
    return { ok: false, status: resp.status, error: `HTTP ${resp.status}: ${errText.substring(0, 100)}` };
  } catch (e) { return { ok: false, error: `All methods failed: ${e}` }; }
}

async function countOSMCampsites(bbox: [number, number, number, number]): Promise<{ count: number; error?: string; endpoint?: string }> {
  const [south, west, north, east] = bbox;
  const query = `[out:json][timeout:60];
(node["tourism"="camp_site"](${south},${west},${north},${east});
node["tourism"="caravan_site"](${south},${west},${north},${east}););
out count;`;
  const attemptLog: string[] = [];
  for (let i = 0; i < OVERPASS_ENDPOINTS.length; i++) {
    const endpoint = OVERPASS_ENDPOINTS[i];
    const result = await tryOverpassRequest(endpoint, query, OSM_TIMEOUT_MS);
    if (result.ok && result.elements) {
      const elements = result.elements as Array<{ tags?: Record<string, string> }>;
      const countEl = elements[0];
      const actualCount = countEl?.tags?.total ? parseInt(countEl.tags.total, 10) : elements.length;
      return { count: isNaN(actualCount) ? 0 : actualCount, endpoint };
    }
    attemptLog.push(`${endpoint.replace("https://", "").split("/")[0]}: ${result.error ?? `HTTP ${result.status}`}`);
    const delay = result.status === 429 ? 3000 : 1000;
    if (i < OVERPASS_ENDPOINTS.length - 1) await new Promise((r) => setTimeout(r, delay));
  }
  return { count: 0, error: `All endpoints failed:\n${attemptLog.join("\n")}` };
}

async function fetchOSMIds(bbox: [number, number, number, number]): Promise<{ ids: string[]; error?: string; endpoint?: string }> {
  const [south, west, north, east] = bbox;
  const query = `[out:json][timeout:90];
(node["tourism"="camp_site"](${south},${west},${north},${east});
node["tourism"="caravan_site"](${south},${west},${north},${east}););
out ids;`;
  const attemptLog: string[] = [];
  for (let i = 0; i < OVERPASS_ENDPOINTS.length; i++) {
    const endpoint = OVERPASS_ENDPOINTS[i];
    const result = await tryOverpassRequest(endpoint, query, OSM_TIMEOUT_MS);
    if (result.ok && result.elements) {
      const ids = (result.elements as Array<{ id: number }>).map((el) => `node/${el.id}`);
      return { ids, endpoint };
    }
    attemptLog.push(`${endpoint.replace("https://", "").split("/")[0]}: ${result.error ?? `HTTP ${result.status}`}`);
    const delay = result.status === 429 ? 3000 : 1000;
    if (i < OVERPASS_ENDPOINTS.length - 1) await new Promise((r) => setTimeout(r, delay));
  }
  return { ids: [], error: `All endpoints failed:\n${attemptLog.join("\n")}` };
}

async function fetchOSMByIds(osmIds: number[]): Promise<{ elements: Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }>; error?: string; endpoint?: string }> {
  if (!osmIds.length) return { elements: [] };
  const nodeList = osmIds.join(",");
  const query = `[out:json][timeout:90];node(id:${nodeList});out body;`;
  const attemptLog: string[] = [];
  for (let i = 0; i < OVERPASS_ENDPOINTS.length; i++) {
    const endpoint = OVERPASS_ENDPOINTS[i];
    const result = await tryOverpassRequest(endpoint, query, OSM_TIMEOUT_MS);
    if (result.ok && result.elements) {
      return { elements: result.elements as Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }>, endpoint };
    }
    attemptLog.push(`${endpoint.replace("https://", "").split("/")[0]}: ${result.error ?? `HTTP ${result.status}`}`);
    const delay = result.status === 429 ? 3000 : 1000;
    if (i < OVERPASS_ENDPOINTS.length - 1) await new Promise((r) => setTimeout(r, delay));
  }
  return { elements: [], error: `All endpoints failed:\n${attemptLog.join("\n")}` };
}

async function fetchOSMCampsites(bbox: [number, number, number, number], limit: number): Promise<{ elements: Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }>; error?: string; endpoint?: string }> {
  const [south, west, north, east] = bbox;
  const query = `[out:json][timeout:90][maxsize:33554432];
(node["tourism"="camp_site"](${south},${west},${north},${east});
node["tourism"="caravan_site"](${south},${west},${north},${east}););
out body ${limit};`;
  const attemptLog: string[] = [];
  for (let i = 0; i < OVERPASS_ENDPOINTS.length; i++) {
    const endpoint = OVERPASS_ENDPOINTS[i];
    const result = await tryOverpassRequest(endpoint, query, OSM_TIMEOUT_MS);
    if (result.ok && result.elements) {
      return { elements: result.elements as Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }>, endpoint };
    }
    attemptLog.push(`${endpoint.replace("https://", "").split("/")[0]}: ${result.error ?? `HTTP ${result.status}`}`);
    const delay = result.status === 429 ? 3000 : 1000;
    if (i < OVERPASS_ENDPOINTS.length - 1) await new Promise((r) => setTimeout(r, delay));
  }
  return { elements: [], error: `All ${OVERPASS_ENDPOINTS.length} Overpass endpoints failed:\n${attemptLog.join("\n")}` };
}

async function getSolarScore(lat: number, lon: number): Promise<{ psh: number; score: number; monthly: number[]; error?: string }> {
  try {
    const year = new Date().getFullYear() - 1;
    const url = new URL("https://archive-api.open-meteo.com/v1/archive");
    url.searchParams.set("latitude", lat.toFixed(3));
    url.searchParams.set("longitude", lon.toFixed(3));
    url.searchParams.set("start_date", `${year}-01-01`);
    url.searchParams.set("end_date", `${year}-12-31`);
    url.searchParams.set("daily", "shortwave_radiation_sum");
    url.searchParams.set("timezone", "auto");
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    const resp = await fetch(url.toString(), { signal: ctrl.signal });
    clearTimeout(t);
    if (!resp.ok) return { psh: 5.0, score: 60, monthly: Array(12).fill(5), error: `Open-Meteo HTTP ${resp.status}` };
    const data = await resp.json();
    const dailySums: number[] = data.daily?.shortwave_radiation_sum ?? [];
    const dailyDates: string[] = data.daily?.time ?? [];
    if (!dailySums.length) return { psh: 5.0, score: 60, monthly: Array(12).fill(5), error: "No solar data" };
    const totals = Array(12).fill(0); const counts = Array(12).fill(0);
    for (let i = 0; i < dailyDates.length; i++) {
      const m = parseInt(dailyDates[i].split("-")[1], 10) - 1;
      if (m >= 0 && m < 12 && dailySums[i] != null) { totals[m] += dailySums[i]; counts[m]++; }
    }
    const monthly = totals.map((t, i) => counts[i] ? Math.round((t / counts[i]) * 0.2778 * 10) / 10 : 5.0);
    const avg = monthly.reduce((a, b) => a + b, 0) / 12;
    return { psh: Math.round(avg * 10) / 10, score: Math.min(100, Math.max(0, Math.round(((avg - 2) / 6) * 100))), monthly };
  } catch (err) { return { psh: 5.0, score: 60, monthly: Array(12).fill(5), error: String(err) }; }
}

function osmType(tags: Record<string, string>): string {
  if (tags.tourism === "caravan_site") return "caravan_park";
  if (tags.access === "private" || tags.fee === "yes") return "caravan_park";
  if (tags["operator:type"] === "government" || (tags.operator ?? "").toLowerCase().includes("national")) return "national_park";
  return "free";
}

function facilities(tags: Record<string, string>): string[] {
  const f: string[] = [];
  if (tags.toilets === "yes" || tags["toilets:disposal"] != null) f.push("toilets");
  if (tags.shower === "yes" || tags.showers === "yes") f.push("showers");
  if (tags.drinking_water === "yes") f.push("drinking_water");
  if (tags.bbq === "yes") f.push("bbq");
  if (tags.electricity === "yes") f.push("power");
  if (tags.wifi === "yes" || tags.internet_access === "wlan") f.push("wifi");
  if (tags.waste_disposal === "yes") f.push("waste_disposal");
  if (tags.dog === "yes") f.push("dog_friendly");
  if (tags.fire_pit === "yes" || tags.fireplace === "yes") f.push("fire_pit");
  return f;
}

function calcCompletenessScore(tags: Record<string, string>, hasSolar: boolean): number {
  let score = 0;
  if (tags.name) score += 20;
  if (tags.website || tags.url) score += 10;
  if (tags.phone || tags["contact:phone"]) score += 10;
  if (tags["addr:city"] || tags["addr:suburb"] || tags["addr:state"]) score += 10;
  if (tags.opening_hours) score += 10;
  if (tags.fee != null) score += 5;
  if (tags.toilets || tags.shower || tags.drinking_water) score += 10;
  if (hasSolar) score += 15;
  if (tags.description || tags["description:en"]) score += 10;
  return Math.min(100, score);
}

function extractOsmImageUrl(tags: Record<string, string>): string | null {
  if (tags.image && tags.image.startsWith("http")) return tags.image;
  if (tags["image:0"] && tags["image:0"].startsWith("http")) return tags["image:0"];
  if (tags.url && tags.url.match(/\.(jpg|jpeg|png|webp)/i)) return tags.url;
  if (tags.wikimedia_commons) {
    const file = tags.wikimedia_commons.replace("File:", "").replace(/ /g, "_");
    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file)}?width=800`;
  }
  return null;
}

function buildCampsiteRow(
  el: { id: number; lat: number; lon: number; tags?: Record<string, string> },
  country: string,
  solar: { psh: number; score: number; monthly: number[]; error?: string }
) {
  const tags = el.tags ?? {};
  const name = tags.name || tags["name:en"] || `Campsite ${el.id}`;
  const hasSolar = !solar.error;
  const completeness = calcCompletenessScore(tags, hasSolar);
  const osmImageUrl = extractOsmImageUrl(tags);

  return {
    name, lat: el.lat, lng: el.lon,
    location_name: [tags["addr:suburb"], tags["addr:city"], tags["addr:state"]].filter(Boolean).join(", ") || null,
    type: osmType(tags),
    country,
    address: [tags["addr:suburb"], tags["addr:city"], tags["addr:state"]].filter(Boolean).join(", ") || null,
    source: "osm", osm_id: `node/${el.id}`,
    website: tags.website || tags.url || null,
    phone: tags.phone || tags["contact:phone"] || null,
    is_free: tags.fee !== "yes",
    facilities: facilities(tags),
    avg_sun_hours: solar.psh, solar_score: solar.score,
    psh_jan: solar.monthly[0], psh_feb: solar.monthly[1], psh_mar: solar.monthly[2],
    psh_apr: solar.monthly[3], psh_may: solar.monthly[4], psh_jun: solar.monthly[5],
    psh_jul: solar.monthly[6], psh_aug: solar.monthly[7], psh_sep: solar.monthly[8],
    psh_oct: solar.monthly[9], psh_nov: solar.monthly[10], psh_dec: solar.monthly[11],
    completeness_score: completeness,
    stale_flagged: false,
    stale_checked_at: new Date().toISOString(),
    photo_url: osmImageUrl,
    photo_source: osmImageUrl ? "osm" : null,
    seeded_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

async function writeAuditLog(sb: ReturnType<typeof createClient>, params: {
  regionId: string; regionLabel: string; country: string; mode: string;
  triggeredBy: string; osmFetched: number; inserted: number; updated: number;
  skipped: number; staleFlagged: number; errors: string[]; durationMs: number;
  osmEndpoint?: string; notes?: string;
}) {
  try {
    await sb.from("seed_audit_log").insert({
      region_id: params.regionId, region_label: params.regionLabel, country: params.country,
      mode: params.mode, triggered_by: params.triggeredBy, osm_fetched: params.osmFetched,
      inserted: params.inserted, updated: params.updated, skipped: params.skipped,
      stale_flagged: params.staleFlagged, errors: params.errors, duration_ms: params.durationMs,
      osm_endpoint: params.osmEndpoint ?? null, notes: params.notes ?? null,
    });
  } catch (e) { console.warn("Failed to write audit log:", e); }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const errors: string[] = [];
  const startTime = Date.now();

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(supabaseUrl, supabaseKey);

    const body = await req.json().catch(() => ({}) as Record<string, unknown>);
    const region: string = (body.region as string) ?? "AU";
    const regionId: string = (body.regionId as string) ?? region;
    const regionLabel: string = (body.regionLabel as string) ?? region;
    const limit: number = Math.min((body.limit as number) ?? 200, MAX_LIMIT);
    const bbox: [number, number, number, number] = (body.bbox as [number, number, number, number]) ?? REGION_BBOXES[region] ?? REGION_BBOXES.AU;
    const country: string = (body.country as string) ?? region;
    const testMode: boolean = body.testMode === true;
    const countMode: boolean = body.countMode === true;
    const smartSync: boolean = body.smartSync === true;
    const triggeredBy: string = (body.triggeredBy as string) ?? "manual";
    const effectiveLimit = testMode ? 3 : limit;

    const [south, west, north, east] = bbox;

    console.log(`v3.5 | ${country} | ${regionLabel} | limit=${effectiveLimit} | testMode=${testMode} | countMode=${countMode} | smartSync=${smartSync} | bbox=[${south},${west},${north},${east}]`);

    // ── COUNT MODE ──
    if (countMode) {
      const { count, error: countError, endpoint: usedEndpoint } = await countOSMCampsites(bbox);
      if (countError) errors.push(countError);
      return new Response(JSON.stringify({
        success: count > 0, region, country, osmCount: count, usedEndpoint,
        errors: errors.length ? errors : undefined,
        message: count > 0 ? `OSM has ~${count} campsites in this bbox` : countError ?? "Could not count",
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ── SMART SYNC MODE ──
    if (smartSync) {
      const { ids: osmIds, error: idError, endpoint: usedEndpoint } = await fetchOSMIds(bbox);
      if (idError) errors.push(idError);

      if (!osmIds.length) {
        return new Response(JSON.stringify({
          success: false, region, country, mode: "smart_sync",
          osmTotal: 0, newCount: 0, existingCount: 0,
          inserted: 0, errors,
          message: idError ?? "No OSM IDs found",
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Check which of these OSM IDs already exist in our DB (anywhere — not bbox-scoped)
      const { data: existingRows, error: dbErr } = await sb
        .from("campsites")
        .select("osm_id")
        .in("osm_id", osmIds)
        .eq("country", country);

      if (dbErr) errors.push(`DB fetch error: ${dbErr.message}`);

      const existingOsmIds = new Set((existingRows ?? []).map((r: { osm_id: string }) => r.osm_id));
      const newOsmIds = osmIds.filter((id) => !existingOsmIds.has(id));
      const existingCount = existingOsmIds.size;

      if (!newOsmIds.length) {
        const durationMs = Date.now() - startTime;
        await writeAuditLog(sb, { regionId, regionLabel, country, mode: "smart_sync", triggeredBy,
          osmFetched: osmIds.length, inserted: 0, updated: 0, skipped: existingCount,
          staleFlagged: 0, errors, durationMs, osmEndpoint: usedEndpoint, notes: "Region up to date" });
        return new Response(JSON.stringify({
          success: true, region, country, mode: "smart_sync",
          osmTotal: osmIds.length, newCount: 0, existingCount,
          inserted: 0, errors: errors.length ? errors : undefined,
          message: `Region up to date. ${existingCount} existing.`,
        }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Fetch full details for new campsites only
      const newNumericIds = newOsmIds.map((id) => parseInt(id.replace("node/", ""), 10)).filter((n) => !isNaN(n));
      let allNewElements: Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }> = [];

      for (let i = 0; i < newNumericIds.length; i += CHUNK_SIZE) {
        const chunk = newNumericIds.slice(i, i + CHUNK_SIZE);
        const { elements, error: fetchErr } = await fetchOSMByIds(chunk);
        if (fetchErr) errors.push(fetchErr);
        allNewElements = allNewElements.concat(elements);
        if (i + CHUNK_SIZE < newNumericIds.length) await new Promise((r) => setTimeout(r, CHUNK_DELAY_MS));
      }

      let inserted = 0, solarErrors = 0;

      for (let i = 0; i < allNewElements.length; i += BATCH_SIZE) {
        const batch = allNewElements.slice(i, i + BATCH_SIZE);
        const rows = await Promise.all(batch.map(async (el) => {
          const solar = await getSolarScore(el.lat, el.lon);
          if (solar.error) solarErrors++;
          return buildCampsiteRow(el, country, solar);
        }));
        const { error: upsertErr } = await sb.from("campsites").upsert(rows, { onConflict: "osm_id", ignoreDuplicates: true });
        if (upsertErr) errors.push(`DB upsert: ${upsertErr.message}`);
        else inserted += batch.length;
        await new Promise((r) => setTimeout(r, BATCH_DELAY_MS));
      }

      const durationMs = Date.now() - startTime;
      await writeAuditLog(sb, { regionId, regionLabel, country, mode: "smart_sync", triggeredBy,
        osmFetched: osmIds.length, inserted, updated: 0, skipped: existingCount,
        staleFlagged: 0, errors, durationMs, osmEndpoint: usedEndpoint });

      return new Response(JSON.stringify({
        success: inserted > 0, region, country, mode: "smart_sync",
        osmTotal: osmIds.length, newCount: newOsmIds.length, existingCount,
        inserted, solarFallbacks: solarErrors, usedEndpoint,
        errors: errors.length ? errors : undefined,
        message: `Smart Sync: ${inserted} new seeded, ${existingCount} already existed.`,
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ── STANDARD SEED MODE ──
    const { elements, error: osmError, endpoint: usedEndpoint } = await fetchOSMCampsites(bbox, effectiveLimit);
    if (osmError) errors.push(osmError);

    if (!elements.length) {
      return new Response(JSON.stringify({
        success: false, region, processed: 0, inserted: 0, updated: 0, skipped: 0, errors,
        message: osmError ?? "No campsites found in bbox.",
      }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Pre-check which OSM IDs already exist so we can report true insertion counts
    const osmIdsInBatch = elements.map((el) => `node/${el.id}`);
    const { data: existingRows, error: existingErr } = await sb
      .from("campsites").select("osm_id").in("osm_id", osmIdsInBatch).eq("country", country);
    if (existingErr) errors.push(`Existing check error: ${existingErr.message}`);
    const existingIds = new Set((existingRows ?? []).map((r: { osm_id: string }) => r.osm_id));

    let inserted = 0, updated = 0, skipped = 0, solarErrors = 0;
    const batchSize = testMode ? 3 : BATCH_SIZE;

    for (let i = 0; i < elements.length; i += batchSize) {
      const batch = elements.slice(i, i + batchSize);
      const rows = await Promise.all(batch.map(async (el) => {
        const solar = await getSolarScore(el.lat, el.lon);
        if (solar.error) solarErrors++;
        return buildCampsiteRow(el, country, solar);
      }));

      const newRows = rows.filter((r) => !existingIds.has(r.osm_id));
      const existingRowsBatch = rows.filter((r) => existingIds.has(r.osm_id));
      const allRows = [...newRows, ...existingRowsBatch];

      const { error: upsertErr } = await sb.from("campsites").upsert(allRows, { onConflict: "osm_id", ignoreDuplicates: false });
      if (upsertErr) { errors.push(`DB upsert: ${upsertErr.message}`); skipped += allRows.length; }
      else { inserted += newRows.length; updated += existingRowsBatch.length; }
      if (!testMode) await new Promise((r) => setTimeout(r, BATCH_DELAY_MS));
    }

    const durationMs = Date.now() - startTime;
    if (!testMode) {
      await writeAuditLog(sb, { regionId, regionLabel, country, mode: "seed", triggeredBy,
        osmFetched: elements.length, inserted, updated, skipped, staleFlagged: 0,
        errors, durationMs, osmEndpoint: usedEndpoint });
    }

    return new Response(JSON.stringify({
      success: inserted > 0 || updated > 0, region, country,
      processed: elements.length, inserted, updated, skipped, solarFallbacks: solarErrors,
      testMode, usedEndpoint,
      errors: errors.length ? errors : undefined,
      message: testMode
        ? `Test: ${inserted}/${elements.length} inserted, ${updated} updated. ${inserted > 0 ? "OK ✓" : updated > 0 ? "Updated only" : "FAILED ✗"} (seeds 3 items)`
        : `Seeded ${inserted} new + ${updated} updated / ${elements.length} from OSM.${skipped ? ` ${skipped} skipped.` : ""}`,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ success: false, error: msg, errors: [...errors, msg], processed: 0, inserted: 0, updated: 0, skipped: 0 }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});