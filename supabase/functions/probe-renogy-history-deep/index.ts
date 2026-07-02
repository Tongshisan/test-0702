
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function buildRenogyHeaders(
  accessKey: string, secretKey: string, path: string, paramStr: string
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now()));
  const strToSign = `${timestamp}.${path}.${paramStr}`;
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
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Renogy API ${res.status}: ${body}`);
  }
  return await res.json();
}

async function fetchMonthHistory(
  accessKey: string, secretKey: string,
  deviceId: string, deviceName: string, devCat: string,
  year: number, month: number
) {
  const monthLabel = `${year}-${String(month).padStart(2, "0")}`;
  try {
    const historyData = await renogyRequest(accessKey, secretKey, `/device/data/history/${deviceId}`, {
      year: String(year), month: String(month),
    });
    let dataPointCount = 0;
    if (Array.isArray(historyData)) {
      dataPointCount = historyData.length;
    } else if (historyData && typeof historyData === "object") {
      const obj = historyData as Record<string, unknown>;
      const arr = obj.data ?? obj.records ?? obj.list ?? [];
      if (Array.isArray(arr)) dataPointCount = arr.length;
    }
    return { deviceId, deviceName, category: devCat, month: monthLabel, year, monthNum: month, rawData: historyData, error: null, dataPointCount, hasData: dataPointCount > 0 };
  } catch (e) {
    return { deviceId, deviceName, category: devCat, month: monthLabel, year, monthNum: month, rawData: null, error: e instanceof Error ? e.message : String(e), dataPointCount: 0, hasData: false };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const body = await req.json();
    const { connection_id } = body;

    if (!connection_id) {
      return new Response(JSON.stringify({ error: "Missing connection_id" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: connection, error: connError } = await supabase
      .from("monitoring_connections")
      .select("*")
      .eq("id", connection_id)
      .maybeSingle();

    if (connError || !connection) {
      return new Response(JSON.stringify({ error: "Connection not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const accessKey = connection.renogy_access_key;
    const secretKey = connection.renogy_secret_key;
    if (!accessKey || !secretKey) {
      return new Response(JSON.stringify({ error: "Missing Renogy credentials" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 1. List devices
    const deviceListRes = await renogyRequest(accessKey, secretKey, "/device/list");
    const allDevices = (Array.isArray(deviceListRes) ? deviceListRes : (deviceListRes as Record<string, unknown>)?.data ?? []) as Array<Record<string, unknown>>;

    let hub = allDevices.find((d: Record<string, unknown>) => {
      const cat = String(d.category ?? "").toLowerCase();
      const name = String(d.name ?? "").toLowerCase();
      return cat.includes("renogy one") || name.includes("renogy one") || cat.includes("one core") || name.includes("one core");
    });
    if (!hub) {
      hub = allDevices.find((d: Record<string, unknown>) => {
        const cat = String(d.category ?? "").toLowerCase();
        return cat.includes("hub") || cat.includes("gateway") || cat.includes("core");
      });
    }

    const hubName = hub ? String(hub.name ?? hub.category ?? "Unknown") : "NOT FOUND";
    const subDevices = (Array.isArray(hub?.sublist) ? hub.sublist : []) as Array<Record<string, unknown>>;

    // 2. Build months Dec 2025 -> Jul 2026
    const monthsToProbe: Array<{ year: number; month: number }> = [];
    for (let y = 2025; y <= 2026; y++) {
      const startM = y === 2025 ? 12 : 1;
      const endM = y === 2026 ? 7 : 12;
      for (let m = startM; m <= endM; m++) monthsToProbe.push({ year: y, month: m });
    }

    const energyCategories = [
      "controller", "roof panels", "dc-dc", "engine/portable", "battery monitor",
      "inverter charger", "inverter", "charger", "ac charger", "shunt", "smartshunt", "mppt"
    ];

    const energyDevices = subDevices.filter((d: Record<string, unknown>) => {
      const cat = String(d.category ?? "").toLowerCase();
      return energyCategories.some((c) => cat.includes(c));
    });

    // 3. ALL requests in parallel
    const allPromises: ReturnType<typeof fetchMonthHistory>[] = [];
    for (const device of energyDevices) {
      const devId = String(device.deviceId ?? "");
      const devName = String(device.name ?? "");
      const devCat = String(device.category ?? "");
      if (!devId) continue;
      for (const { year, month } of monthsToProbe) {
        allPromises.push(fetchMonthHistory(accessKey, secretKey, devId, devName, devCat, year, month));
      }
    }

    const results = await Promise.all(allPromises);

    // 4. Build summary
    const summary = energyDevices.map((d: Record<string, unknown>) => {
      const devId = String(d.deviceId ?? "");
      const devName = String(d.name ?? "");
      const devCat = String(d.category ?? "");
      const deviceResults = results.filter((r) => r.deviceId === devId);
      const monthsWithData = deviceResults.filter((r) => r.hasData);
      const monthsWithErrors = deviceResults.filter((r) => r.error);
      const monthsEmpty = deviceResults.filter((r) => !r.error && !r.hasData);
      return {
        deviceId: devId, deviceName: devName, category: devCat,
        totalMonthsProbed: deviceResults.length,
        monthsWithData: monthsWithData.map((r) => r.month),
        monthsEmpty: monthsEmpty.map((r) => r.month),
        monthsWithErrors: monthsWithErrors.map((r) => ({ month: r.month, error: r.error })),
        firstDataMonth: monthsWithData.length > 0 ? monthsWithData[0].month : null,
        lastDataMonth: monthsWithData.length > 0 ? monthsWithData[monthsWithData.length - 1].month : null,
        totalDataPoints: monthsWithData.reduce((sum, r) => sum + r.dataPointCount, 0),
      };
    });

    // 5. SOC at end of each day from the raw data
    // Parse raw history data to find SOC at end of each day
    const socByDay: Record<string, { date: string; soc: number | null; deviceName: string; deviceId: string }[]> = {};

    for (const r of results) {
      if (!r.rawData || r.error) continue;
      let arr: unknown[] = [];
      if (Array.isArray(r.rawData)) {
        arr = r.rawData;
      } else if (r.rawData && typeof r.rawData === "object") {
        const obj = r.rawData as Record<string, unknown>;
        arr = (obj.data ?? obj.records ?? obj.list ?? []) as unknown[];
      }
      if (arr.length === 0) continue;

      // Get the last entry for each day
      const dayEntries: Record<string, Record<string, unknown>> = {};
      for (const entry of arr) {
        if (!entry || typeof entry !== "object") continue;
        const e = entry as Record<string, unknown>;
        let dateStr: string | null = null;
        const dateFields = ["date", "day", "recordDate", "record_date", "time", "timestamp"];
        for (const f of dateFields) {
          const v = e[f];
          if (v != null) {
            const d = new Date(String(v));
            if (!isNaN(d.getTime())) {
              dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
              break;
            }
          }
        }
        if (dateStr) dayEntries[dateStr] = e;
      }

      for (const [dateStr, entry] of Object.entries(dayEntries)) {
        // Try to extract SOC from the entry
        const socKeys = ["batteryLevel", "soc", "batterySoc", "stateOfCharge", "presentSoc", "battery_level", "batterySoc", "soc"];
        let soc: number | null = null;
        for (const key of socKeys) {
          if (entry[key] != null) {
            const val = parseFloat(String(entry[key]));
            if (!isNaN(val)) { soc = val; break; }
          }
        }
        if (!socByDay[dateStr]) socByDay[dateStr] = [];
        socByDay[dateStr].push({ date: dateStr, soc, deviceName: r.deviceName, deviceId: r.deviceId });
      }
    }

    const socSummary = Object.entries(socByDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, entries]) => ({
        date,
        lastReadings: entries.map((e) => ({ device: e.deviceName, soc: e.soc })),
      }));

    // 6. Charging data summary from raw data
    const chargeByDay: Record<string, { solarWh: number; auxWh: number; shoreWh: number }> = {};
    for (const r of results) {
      if (!r.rawData || r.error) continue;
      let arr: unknown[] = [];
      if (Array.isArray(r.rawData)) arr = r.rawData;
      else if (r.rawData && typeof r.rawData === "object") {
        const obj = r.rawData as Record<string, unknown>;
        arr = (obj.data ?? obj.records ?? obj.list ?? []) as unknown[];
      }

      const devCat = r.category.toLowerCase();
      for (const entry of arr) {
        if (!entry || typeof entry !== "object") continue;
        const e = entry as Record<string, unknown>;
        let dateStr: string | null = null;
        const dateFields = ["date", "day", "recordDate", "record_date", "time", "timestamp"];
        for (const f of dateFields) {
          const v = e[f]; if (v != null) {
            const d = new Date(String(v));
            if (!isNaN(d.getTime())) {
              dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
              break;
            }
          }
        }
        if (!dateStr) continue;
        if (!chargeByDay[dateStr]) chargeByDay[dateStr] = { solarWh: 0, auxWh: 0, shoreWh: 0 };

        if (devCat.includes("controller") || devCat.includes("mppt") || devCat.includes("roof panels")) {
          const solarWh = extractNum(e, ["solarYield", "dailyYield", "yieldToday", "solar_yield", "daily_yield", "solarEnergy", "dailySolarYield", "totalYield", "energy", "yield"]);
          if (solarWh != null && solarWh > 0) chargeByDay[dateStr].solarWh += solarWh;
        }
        if (devCat.includes("dc-dc") || devCat.includes("dc dc") || devCat.includes("dcdc") || devCat.includes("engine/portable")) {
          const auxWh = extractNum(e, ["auxChargeWh", "alternatorChargeWh", "dcDcYield", "alternatorYield", "auxChargeEnergy", "dcDcEnergy", "alternatorEnergy", "aux_charge", "totalCharge", "chargingWh"]);
          if (auxWh != null && auxWh > 0) chargeByDay[dateStr].auxWh += auxWh;
        }
        if (devCat.includes("inverter charger") || devCat.includes("inverter") || devCat.includes("charger") || devCat.includes("ac charger")) {
          const shoreWh = extractNum(e, ["gridChargeWh", "shoreChargeWh", "acChargeWh", "gridYield", "acChargeEnergy", "gridChargeEnergy", "shoreChargeEnergy", "chargingWh", "acChargingWh", "gridCharge"]);
          if (shoreWh != null && shoreWh > 0) chargeByDay[dateStr].shoreWh += shoreWh;
        }
      }
    }

    const chargeSummary = Object.entries(chargeByDay)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, vals]) => ({
        date,
        solarWh: Math.round(vals.solarWh),
        auxWh: Math.round(vals.auxWh),
        shoreWh: Math.round(vals.shoreWh),
      }));

    return new Response(
      JSON.stringify({
        success: true,
        timestamp: new Date().toISOString(),
        connection: { id: connection_id, provider: connection.provider, display_name: connection.display_name },
        hub: { name: hubName, online: hub ? String(hub.onlineStatus ?? "") : null },
        totalSubDevices: subDevices.length,
        energyDeviceCount: energyDevices.length,
        monthsProbed: monthsToProbe.length,
        monthRange: "2025-12 to 2026-07",
        allSubDevices: subDevices.map((d: Record<string, unknown>) => ({
          deviceId: String(d.deviceId ?? ""),
          name: String(d.name ?? ""),
          category: String(d.category ?? ""),
          sku: String(d.sku ?? ""),
          onlineStatus: String(d.onlineStatus ?? ""),
        })),
        summary,
        socSummary,
        chargeSummary,
      }, null, 2),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    console.error("probe-renogy-history-deep fatal:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function extractNum(obj: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    if (obj[key] != null) {
      const val = parseFloat(String(obj[key]));
      if (!isNaN(val)) return val;
    }
  }
  return null;
}
