import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.0";

// Solar API for fetching monthly peak sun hours
// Using PVGIS-like approximation via Open-Meteo solar radiation API
async function fetchMonthlyPSH(lat: number, lng: number): Promise<Record<string, number> | null> {
  try {
    // Open-Meteo solar radiation API — monthly averages
    const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lng}&start_date=2023-01-01&end_date=2023-12-31&monthly=shortwave_radiation_sum&timezone=auto`;
    const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) return null;
    const data = await res.json();
    const months = data.monthly?.time ?? [];
    const radiation = data.monthly?.shortwave_radiation_sum ?? [];
    if (!months.length || !radiation.length) return null;

    const result: Record<string, number> = {};
    const monthKeys = ["psh_jan","psh_feb","psh_mar","psh_apr","psh_may","psh_jun","psh_jul","psh_aug","psh_sep","psh_oct","psh_nov","psh_dec"];
    
    for (let i = 0; i < months.length; i++) {
      const monthIdx = new Date(months[i]).getMonth();
      const key = monthKeys[monthIdx];
      if (key && radiation[i] != null) {
        // Convert MJ/m² to PSH (peak sun hours)
        // 1 kWh/m² = 1 PSH, 1 MJ = 0.278 kWh
        const kwhPerM2 = (radiation[i] as number) * 0.278;
        // Divide by ~30 days to get daily average, or use monthly total directly
        // For PSH "per day", divide by days in month
        const daysInMonth = new Date(2023, monthIdx + 1, 0).getDate();
        result[key] = Math.round((kwhPerM2 / daysInMonth) * 10) / 10;
      }
    }
    return result;
  } catch {
    return null;
  }
}

serve(async (req) => {
  const authHeader = req.headers.get("Authorization");
  const url = Deno.env.get("SUPABASE_URL")!;
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(url, key, { auth: { persistSession: false } });

  // Only allow admin or service role
  if (!authHeader?.includes(key.slice(0, 20))) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { "Content-Type": "application/json" } });
  }

  // Get batch size from query params (default 50)
  const batchSize = parseInt(new URL(req.url).searchParams.get("batch") ?? "50");
  const dryRun = new URL(req.url).searchParams.get("dry_run") === "true";

  // Find campsites missing monthly PSH data
  const { data: campsites, error } = await supabase
    .from("campsites")
    .select("id, lat, lng, name, psh_jan")
    .is("psh_jan", null)
    .limit(batchSize);

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { "Content-Type": "application/json" } });
  }

  const results: Array<{ id: string; name: string; status: string; months?: Record<string, number> }> = [];
  let updated = 0;
  let failed = 0;

  for (const campsite of (campsites ?? [])) {
    const lat = campsite.lat as number;
    const lng = campsite.lng as number;
    
    if (!lat || !lng) {
      results.push({ id: campsite.id as string, name: campsite.name as string, status: "skipped_no_coords" });
      failed++;
      continue;
    }

    const psh = await fetchMonthlyPSH(lat, lng);
    
    if (!psh || Object.keys(psh).length === 0) {
      results.push({ id: campsite.id as string, name: campsite.name as string, status: "api_failed" });
      failed++;
      continue;
    }

    if (!dryRun) {
      const { error: updateError } = await supabase
        .from("campsites")
        .update(psh)
        .eq("id", campsite.id);

      if (updateError) {
        results.push({ id: campsite.id as string, name: campsite.name as string, status: "update_failed", months: psh });
        failed++;
        continue;
      }
    }

    results.push({ id: campsite.id as string, name: campsite.name as string, status: dryRun ? "dry_run" : "updated", months: psh });
    updated++;

    // Small delay to avoid rate limiting
    await new Promise((r) => setTimeout(r, 250));
  }

  return new Response(
    JSON.stringify({
      processed: results.length,
      updated,
      failed,
      dryRun,
      remaining: results.length > 0 && !dryRun ? "Run again to process next batch" : "No more campsites to backfill",
      sample: results.slice(0, 3),
    }),
    { headers: { "Content-Type": "application/json" } }
  );
});
