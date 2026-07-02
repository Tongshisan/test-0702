import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function buildRenogyHeaders(
  accessKey: string, secretKey: string, path: string, paramStr: string
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now()));
  const cleanParam = paramStr.startsWith("?") ? paramStr.slice(1) : paramStr;
  const strToSign = `${timestamp}.${path}.${cleanParam}`;
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw", encoder.encode(secretKey),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
  );
  const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(strToSign));
  const signature = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));
  return { "Access-Key": accessKey, "Signature": signature, "Timestamp": timestamp };
}

async function renogyRequest(
  accessKey: string, secretKey: string, path: string, queryParams?: Record<string, string>
): Promise<unknown> {
  const paramStr = queryParams ? "?" + new URLSearchParams(queryParams).toString() : "";
  const headers = await buildRenogyHeaders(accessKey, secretKey, path, paramStr);
  const url = `https://openapi.renogy.com${path}${paramStr}`;
  const res = await fetch(url, { method: "GET", headers });
  const body = await res.text();
  if (!res.ok) throw new Error(`Renogy ${res.status}: ${body}`);
  try { return JSON.parse(body); } catch { return body; }
}

function extractNum(obj: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    if (obj[key] != null) {
      const val = parseFloat(String(obj[key]));
      if (!isNaN(val)) return val;
    }
  }
  return null;
}

interface DaySummary {
  date: string;
  solar_wh: number;
  alt_wh: number;
  shore_wh: number;
  records: number;
}

function parseAndSummarize(rawData: unknown, deviceCategory: string, year: number, month: number): DaySummary[] {
  const daily = new Map<string, { solar: number; alt: number; shore: number; count: number }>();
  
  const getOrCreate = (day: string) => {
    if (!daily.has(day)) daily.set(day, { solar: 0, alt: 0, shore: 0, count: 0 });
    return daily.get(day)!;
  };

  let dataArray: unknown[] = [];
  if (Array.isArray(rawData)) dataArray = rawData;
  else if (rawData && typeof rawData === "object") {
    const obj = rawData as Record<string, unknown>;
    if (Array.isArray(obj.data)) dataArray = obj.data as unknown[];
    else if (Array.isArray(obj.records)) dataArray = obj.records as unknown[];
    else if (Array.isArray(obj.list)) dataArray = obj.list as unknown[];
    else {
      for (const [, val] of Object.entries(obj)) {
        if (Array.isArray(val)) { dataArray = val; break; }
      }
    }
  }

  for (const entry of dataArray) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;

    let day = "?";
    for (const f of ["date", "day", "recordDate", "record_date", "time", "timestamp"]) {
      const v = e[f];
      if (v != null) {
        const d = new Date(String(v));
        if (!isNaN(d.getTime())) { day = String(d.getDate()); break; }
      }
    }
    if (day === "?") day = String(dataArray.indexOf(entry) + 1);

    const bucket = getOrCreate(day);
    bucket.count++;

    if (deviceCategory.includes("controller") || deviceCategory.includes("mppt") || deviceCategory.includes("roof")) {
      const wh = extractNum(e, ["solarYield", "dailyYield", "yieldToday", "solar_yield", "daily_yield", "solarEnergy", "dailySolarYield", "yield", "solarYieldWh", "dailyYieldWh"]);
      if (wh && wh > 0) bucket.solar += wh;
    }
    if (deviceCategory.includes("dc-dc") || deviceCategory.includes("dcdc") || deviceCategory.includes("engine")) {
      const wh = extractNum(e, ["auxChargeWh", "alternatorChargeWh", "dcDcYield", "alternatorYield", "auxChargeEnergy", "dcDcEnergy", "alternatorEnergy", "totalCharge", "chargingWh"]);
      if (wh && wh > 0) bucket.alt += wh;
    }
    if (deviceCategory.includes("inverter") || deviceCategory.includes("charger") || deviceCategory.includes("shore")) {
      const wh = extractNum(e, ["gridChargeWh", "shoreChargeWh", "acChargeWh", "shoreChargeEnergy", "acChargeEnergy", "acChargingWh", "gridCharge"]);
      if (wh && wh > 0) bucket.shore += wh;
    }
    if (deviceCategory.includes("battery") || deviceCategory.includes("shunt")) {
      const chAh = extractNum(e, ["chargeAh", "totalChargeAh", "chargeAhToday", "chargedAh"]);
      if (chAh && chAh > 0) bucket.solar += chAh;
      const disAh = extractNum(e, ["dischargeAh", "totalDischargeAh", "dischargeAhToday", "dischargedAh"]);
      if (disAh && disAh > 0) bucket.alt += disAh;
    }
  }

  return Array.from(daily.entries()).map(([d, b]) => ({
    date: `${year}-${String(month).padStart(2, "0")}-${d.padStart(2, "0")}`,
    solar_wh: Math.round(b.solar),
    alt_wh: Math.round(b.alt),
    shore_wh: Math.round(b.shore),
    records: b.count,
  })).sort((a, b) => a.date.localeCompare(b.date));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: connection, error: connError } = await supabase
      .from("monitoring_connections")
      .select("*")
      .eq("id", "c1d5f6f8-e4f7-49c4-8bc6-b0000acabc79")
      .maybeSingle();

    if (connError || !connection) {
      return new Response(JSON.stringify({ error: "Connection not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const accessKey = connection.renogy_access_key;
    const secretKey = connection.renogy_secret_key;

    const deviceListRes = await renogyRequest(accessKey, secretKey, "/device/list");
    const allDevices = (Array.isArray(deviceListRes) ? deviceListRes : (deviceListRes as Record<string, unknown>)?.data ?? []) as Array<Record<string, unknown>>;

    let hub = allDevices.find((d: Record<string, unknown>) => {
      const cat = String(d.category ?? "").toLowerCase();
      return cat.includes("renogy one") || cat.includes("one core");
    });
    if (!hub) hub = allDevices.find((d: Record<string, unknown>) => {
      const cat = String(d.category ?? "").toLowerCase();
      return cat.includes("hub") || cat.includes("gateway") || cat.includes("core");
    });

    const subDevices = (Array.isArray(hub?.sublist) ? hub.sublist : []) as Array<Record<string, unknown>>;

    const energyDevices = subDevices.filter((d) => {
      const cat = String(d.category ?? "").toLowerCase();
      return ["controller", "roof panels", "dc-dc", "engine/portable", "battery monitor", "shunt", "inverter charger", "inverter", "charger", "ac charger"].some((c) => cat.includes(c));
    });

    const months = [
      { year: 2026, month: 4, label: "Apr 2026" },
      { year: 2026, month: 5, label: "May 2026" },
      { year: 2026, month: 6, label: "Jun 2026" },
      { year: 2026, month: 7, label: "Jul 2026" },
    ];

    const results: Array<any> = [];
    let grandTotalSolar = 0;
    let grandTotalAlt = 0;
    let grandTotalShore = 0;
    let grandTotalDays = 0;

    for (const { year, month, label } of months) {
      // Fire all device requests for this month concurrently
      const devicePromises = energyDevices.map(async (sub) => {
        const subId = String(sub.deviceId ?? "");
        const subName = String(sub.name ?? "");
        const subCat = (String(sub.category ?? "")).toLowerCase();
        if (!subId) return { deviceId: subId, name: subName, category: subCat, days: [], error: "No deviceId" };

        try {
          const historyData = await renogyRequest(accessKey, secretKey, `/device/data/history/${subId}`, {
            year: String(year), month: String(month),
          });
          const days = parseAndSummarize(historyData, subCat, year, month);
          return { deviceId: subId, name: subName, category: subCat, days, error: null };
        } catch (e) {
          return { deviceId: subId, name: subName, category: subCat, days: [], error: e instanceof Error ? e.message : String(e) };
        }
      });

      const deviceResults = await Promise.all(devicePromises);

      // Aggregate and insert
      const monthDaily = new Map<string, { solar: number; alt: number; shore: number }>();
      let monthErrors: string[] = [];

      for (const dr of deviceResults) {
        if (dr.error) {
          monthErrors.push(`${dr.name} (${dr.category}): ${dr.error}`);
          continue;
        }
        for (const day of dr.days) {
          const existing = monthDaily.get(day.date);
          if (!existing) {
            monthDaily.set(day.date, { solar: day.solar_wh, alt: day.alt_wh, shore: day.shore_wh });
          } else {
            existing.solar += day.solar_wh;
            existing.alt += day.alt_wh;
            existing.shore += day.shore_wh;
          }
        }
      }

      let monthSolar = 0, monthAlt = 0, monthShore = 0;

      for (const [date, vals] of monthDaily.entries()) {
        monthSolar += vals.solar;
        monthAlt += vals.alt;
        monthShore += vals.shore;

        const { data: ex } = await supabase
          .from("monitoring_energy_daily")
          .select("id")
          .eq("user_id", connection.user_id)
          .eq("system_id", connection.system_id)
          .eq("connection_id", connection.id)
          .eq("date", date)
          .maybeSingle();

        const payload = {
          user_id: connection.user_id,
          system_id: connection.system_id,
          connection_id: connection.id,
          date,
          solar_yield_wh: vals.solar,
          alternator_charge_wh: vals.alt,
          shore_charge_wh: vals.shore,
          other_charge_wh: 0,
          updated_at: new Date().toISOString(),
        };

        if (ex) {
          await supabase.from("monitoring_energy_daily").update(payload).eq("id", ex.id);
        } else {
          await supabase.from("monitoring_energy_daily").insert({ ...payload, created_at: new Date().toISOString() });
        }
      }

      grandTotalSolar += monthSolar;
      grandTotalAlt += monthAlt;
      grandTotalShore += monthShore;
      grandTotalDays += monthDaily.size;

      results.push({
        month: label,
        devices_queried: energyDevices.length,
        devices_succeeded: deviceResults.filter((d) => !d.error).length,
        days_found: monthDaily.size,
        solar_wh: monthSolar,
        alt_wh: monthAlt,
        shore_wh: monthShore,
        errors: monthErrors,
      });
    }

    await supabase
      .from("monitoring_connections")
      .update({
        last_history_sync_at: new Date().toISOString(),
        history_sync_months_back: 3,
      })
      .eq("id", connection.id);

    return new Response(
      JSON.stringify({
        success: true,
        signature_fix: "Strip '?' from paramStr before HMAC signing",
        energy_devices: energyDevices.map((d) => ({ id: String(d.deviceId ?? ""), name: String(d.name ?? ""), category: String(d.category ?? "") })),
        monthly_results: results,
        totals: {
          months_queried: 4,
          total_days: grandTotalDays,
          total_solar_wh: Math.round(grandTotalSolar),
          total_alt_wh: Math.round(grandTotalAlt),
          total_shore_wh: Math.round(grandTotalShore),
        },
      }, null, 2),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    console.error("pull-90-day-history fatal:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});