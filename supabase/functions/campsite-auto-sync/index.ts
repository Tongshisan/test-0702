/**
 * campsite-auto-sync — Pro tier optimised
 *
 * Pro changes:
 * - Inter-region delay: 2000ms → 800ms (Pro has higher rate limits)
 * - Supports pg_cron scheduling (no external cron needed)
 */

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const ALL_REGIONS = [
  { regionId: "AU-QLD", regionLabel: "Queensland", country: "AU", bbox: [-29, 138, -10, 154] },
  { regionId: "AU-NSW", regionLabel: "New South Wales", country: "AU", bbox: [-37.5, 141, -28, 154] },
  { regionId: "AU-VIC", regionLabel: "Victoria", country: "AU", bbox: [-39, 140, -34, 150] },
  { regionId: "AU-SA",  regionLabel: "South Australia", country: "AU", bbox: [-38, 129, -26, 141] },
  { regionId: "AU-WA-SW", regionLabel: "WA South-West", country: "AU", bbox: [-35, 114, -28, 122] },
  { regionId: "AU-WA-N",  regionLabel: "WA North", country: "AU", bbox: [-28, 114, -17, 130] },
  { regionId: "AU-NT",  regionLabel: "Northern Territory", country: "AU", bbox: [-26, 129, -11, 138] },
  { regionId: "AU-TAS", regionLabel: "Tasmania", country: "AU", bbox: [-44, 144, -40, 149] },
  { regionId: "NZ-NI", regionLabel: "North Island", country: "NZ", bbox: [-41.5, 172, -34, 178] },
  { regionId: "NZ-SI", regionLabel: "South Island", country: "NZ", bbox: [-47, 166, -40, 174] },
  { regionId: "ZA-W", regionLabel: "Western Cape", country: "ZA", bbox: [-35, 18, -31, 22] },
  { regionId: "ZA-E", regionLabel: "Eastern Cape + KZN", country: "ZA", bbox: [-34, 22, -27, 32] },
  { regionId: "ZA-N", regionLabel: "Limpopo + Mpumalanga", country: "ZA", bbox: [-27, 28, -22, 33] },
  { regionId: "ZA-C", regionLabel: "Northern Cape + Free State", country: "ZA", bbox: [-32, 16, -26, 30] },
  { regionId: "US-W",  regionLabel: "West (CA/OR/WA)", country: "US", bbox: [32, -125, 49, -114] },
  { regionId: "US-SW", regionLabel: "Southwest (AZ/NM/NV/UT)", country: "US", bbox: [31, -114, 42, -102] },
  { regionId: "US-MW", regionLabel: "Mountain West (CO/WY/MT/ID)", country: "US", bbox: [37, -116, 49, -102] },
  { regionId: "US-SE", regionLabel: "Southeast (FL/GA/SC/NC)", country: "US", bbox: [24, -88, 36, -75] },
  { regionId: "US-NE", regionLabel: "Northeast", country: "US", bbox: [38, -80, 47, -66] },
  { regionId: "US-TX", regionLabel: "Texas", country: "US", bbox: [25, -107, 37, -93] },
  { regionId: "CA-BC", regionLabel: "British Columbia", country: "CA", bbox: [48, -139, 60, -114] },
  { regionId: "CA-AB", regionLabel: "Alberta", country: "CA", bbox: [49, -120, 60, -110] },
  { regionId: "CA-ON", regionLabel: "Ontario", country: "CA", bbox: [41, -95, 57, -74] },
  { regionId: "CA-QC", regionLabel: "Quebec", country: "CA", bbox: [44, -80, 62, -57] },
  { regionId: "EU-FR", regionLabel: "France", country: "EU", bbox: [42, -5, 51, 8] },
  { regionId: "EU-DE", regionLabel: "Germany + Austria", country: "EU", bbox: [47, 6, 55, 17] },
  { regionId: "EU-ES", regionLabel: "Spain + Portugal", country: "EU", bbox: [36, -9, 44, 4] },
  { regionId: "EU-IT", regionLabel: "Italy", country: "EU", bbox: [36, 6, 47, 19] },
  { regionId: "EU-SC", regionLabel: "Scandinavia", country: "EU", bbox: [55, 4, 71, 32] },
  { regionId: "EU-UK", regionLabel: "UK + Ireland", country: "EU", bbox: [49, -11, 61, 2] },
];

// Pro tier: reduced inter-region delay
const INTER_REGION_DELAY_MS = 800; // was 2000ms

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const startTime = Date.now();

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const sb = createClient(supabaseUrl, supabaseKey);

    const body = await req.json().catch(() => ({}));
    const targetCountries: string[] | null = body.countries ?? null;
    const triggeredBy: string = body.triggeredBy ?? "cron";

    const regionsToSync = targetCountries
      ? ALL_REGIONS.filter((r) => targetCountries.includes(r.country))
      : ALL_REGIONS;

    console.log(`Auto-sync (pro) starting: ${regionsToSync.length} regions, triggered by: ${triggeredBy}`);

    const results: Array<{
      regionId: string; regionLabel: string; country: string;
      inserted: number; staleFlagged: number; newCount: number;
      existingCount: number; staleCount: number; error?: string;
    }> = [];

    let totalInserted = 0;
    let totalStaleFlagged = 0;
    let totalErrors = 0;

    for (const region of regionsToSync) {
      console.log(`Syncing ${region.regionLabel} (${region.country})...`);

      try {
        const seedUrl = `${supabaseUrl}/functions/v1/seed-campsites`;
        const resp = await fetch(seedUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${supabaseKey}`,
          },
          body: JSON.stringify({
            bbox: region.bbox,
            country: region.country,
            regionId: region.regionId,
            regionLabel: region.regionLabel,
            smartSync: true,
            triggeredBy,
          }),
        });

        if (!resp.ok) {
          const errText = await resp.text().catch(() => "");
          results.push({
            ...region, inserted: 0, staleFlagged: 0, newCount: 0,
            existingCount: 0, staleCount: 0,
            error: `HTTP ${resp.status}: ${errText.substring(0, 100)}`,
          });
          totalErrors++;
          continue;
        }

        const data = await resp.json();
        results.push({
          regionId: region.regionId,
          regionLabel: region.regionLabel,
          country: region.country,
          inserted: data.inserted ?? 0,
          staleFlagged: data.staleFlagged ?? 0,
          newCount: data.newCount ?? 0,
          existingCount: data.existingCount ?? 0,
          staleCount: data.staleCount ?? 0,
          error: data.errors?.[0],
        });

        totalInserted += data.inserted ?? 0;
        totalStaleFlagged += data.staleFlagged ?? 0;
        if (data.errors?.length) totalErrors++;

        console.log(`${region.regionLabel}: +${data.inserted ?? 0} new, ${data.staleFlagged ?? 0} stale flagged`);

      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        results.push({
          ...region, inserted: 0, staleFlagged: 0, newCount: 0,
          existingCount: 0, staleCount: 0, error: msg,
        });
        totalErrors++;
      }

      await new Promise((r) => setTimeout(r, INTER_REGION_DELAY_MS));
    }

    const durationMs = Date.now() - startTime;
    const durationMin = Math.round(durationMs / 60000 * 10) / 10;

    await sb.from("seed_audit_log").insert({
      region_id: "ALL",
      region_label: targetCountries ? targetCountries.join(", ") : "All Regions",
      country: targetCountries ? targetCountries.join(", ") : "ALL",
      mode: "auto_sync",
      triggered_by: triggeredBy,
      osm_fetched: results.reduce((s, r) => s + r.newCount + r.existingCount, 0),
      inserted: totalInserted,
      updated: 0,
      skipped: results.reduce((s, r) => s + r.existingCount, 0),
      stale_flagged: totalStaleFlagged,
      errors: results.filter((r) => r.error).map((r) => `${r.regionLabel}: ${r.error}`),
      duration_ms: durationMs,
      notes: `Auto-sync (pro) of ${regionsToSync.length} regions. ${totalErrors} errors.`,
    });

    console.log(`Auto-sync complete: +${totalInserted} inserted, ${totalStaleFlagged} stale flagged, ${durationMin}min`);

    return new Response(JSON.stringify({
      success: true,
      triggeredBy,
      regionsProcessed: regionsToSync.length,
      totalInserted,
      totalStaleFlagged,
      totalErrors,
      durationMs,
      durationMin,
      results,
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Auto-sync fatal error:", msg);
    return new Response(JSON.stringify({ success: false, error: msg }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
