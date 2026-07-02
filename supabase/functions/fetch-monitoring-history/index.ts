import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RequestSchema = z.object({
  connection_id: z.string().min(1),
  system_id: z.string().optional(),
  year: z.number().int().min(2020).max(2100).optional(),
  month: z.number().int().min(1).max(12).optional(),
  months_back: z.number().int().min(1).max(24).optional(),
  continuation_token: z.string().optional(),
});

// ─── Renogy auth helpers ──────────────────────────────────────────────────

async function buildRenogyHeaders(
  accessKey: string, secretKey: string, path: string, paramStr: string
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now()));
  // FIX: strip the "?" from paramStr before signing — Renogy API rejects signatures that include it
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
  if (!res.ok) { const body = await res.text(); throw new Error(`Renogy API ${res.status}: ${body}`); }
  return await res.json();
}

// ─── Parse Renogy history response — flexible parser ────────────────────

interface DailyEnergy {
  date: string;
  solar_yield_wh: number;
  alternator_charge_wh: number;
  shore_charge_wh: number;
  other_charge_wh: number;
  total_charge_ah: number | null;
  total_discharge_ah: number | null;
  net_ah: number | null;
  peak_charge_a: number | null;
  peak_discharge_a: number | null;
  min_voltage: number | null;
  max_voltage: number | null;
  min_soc: number | null;
  max_soc: number | null;
  cycle_count: number | null;
  battery_temp_min_c: number | null;
  battery_temp_max_c: number | null;
  full_soc_minutes: number | null;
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

function parseRenogyHistory(
  rawData: unknown, deviceCategory: string, year: number, month: number
): DailyEnergy[] {
  const daily: Map<string, DailyEnergy> = new Map();

  const getOrCreate = (day: string): DailyEnergy => {
    if (!daily.has(day)) {
      daily.set(day, {
        date: `${year}-${String(month).padStart(2, "0")}-${day.padStart(2, "0")}`,
        solar_yield_wh: 0,
        alternator_charge_wh: 0,
        shore_charge_wh: 0,
        other_charge_wh: 0,
        total_charge_ah: null,
        total_discharge_ah: null,
        net_ah: null,
        peak_charge_a: null,
        peak_discharge_a: null,
        min_voltage: null,
        max_voltage: null,
        min_soc: null,
        max_soc: null,
        cycle_count: null,
        battery_temp_min_c: null,
        battery_temp_max_c: null,
        full_soc_minutes: null,
      });
    }
    return daily.get(day)!;
  };

  const cat = deviceCategory.toLowerCase();

  let dataArray: unknown[] = [];

  if (Array.isArray(rawData)) {
    dataArray = rawData;
  } else if (rawData && typeof rawData === "object") {
    const obj = rawData as Record<string, unknown>;
    if (Array.isArray(obj.data)) dataArray = obj.data as unknown[];
    else if (Array.isArray(obj.records)) dataArray = obj.records as unknown[];
    else if (Array.isArray(obj.list)) dataArray = obj.list as unknown[];
    else {
      for (const [key, val] of Object.entries(obj)) {
        if (Array.isArray(val)) { dataArray = val; break; }
      }
    }
  }

  for (const entry of dataArray) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;

    let day: string | null = null;
    const dateFields = ["date", "day", "recordDate", "record_date", "time", "timestamp"];
    for (const f of dateFields) {
      const v = e[f];
      if (v != null) {
        const d = new Date(String(v));
        if (!isNaN(d.getTime())) {
          day = String(d.getDate());
          break;
        }
      }
    }
    if (!day) {
      const idx = dataArray.indexOf(entry);
      day = String(idx + 1);
    }

    const bucket = getOrCreate(day);

    if (cat.includes("controller") || cat.includes("mppt") || cat.includes("roof panels")) {
      const solarWh = extractNum(e, [
        "solarYield", "dailyYield", "yieldToday", "solar_yield", "daily_yield",
        "solarEnergy", "dailySolarYield", "totalYield", "energy", "yield",
        "solarYieldWh", "dailyYieldWh", "solarProduction",
      ]);
      if (solarWh != null && solarWh > 0) {
        bucket.solar_yield_wh += solarWh;
      }
      const peakA = extractNum(e, ["peakChargeAmps", "maxChargeAmps", "peakCurrent", "maxCurrent"]);
      if (peakA != null && (bucket.peak_charge_a == null || peakA > bucket.peak_charge_a)) {
        bucket.peak_charge_a = peakA;
      }
    }

    if (cat.includes("dc-dc") || cat.includes("dc dc") || cat.includes("dcdc") || cat.includes("engine/portable")) {
      const auxWh = extractNum(e, [
        "auxChargeWh", "alternatorChargeWh", "dcDcYield", "alternatorYield",
        "auxChargeEnergy", "dcDcEnergy", "alternatorEnergy", "aux_charge",
        "totalCharge", "chargingWh",
      ]);
      if (auxWh != null && auxWh > 0) {
        bucket.alternator_charge_wh += auxWh;
      }
      const peakA = extractNum(e, ["peakChargeAmps", "maxChargeAmps", "peakCurrent", "maxCurrent"]);
      if (peakA != null && (bucket.peak_charge_a == null || peakA > bucket.peak_charge_a)) {
        bucket.peak_charge_a = peakA;
      }
    }

    if (cat.includes("inverter charger") || cat.includes("inverter") || cat.includes("charger") || cat.includes("ac charger")) {
      const shoreWh = extractNum(e, [
        "gridChargeWh", "shoreChargeWh", "acChargeWh", "gridYield",
        "acChargeEnergy", "gridChargeEnergy", "shoreChargeEnergy",
        "chargingWh", "acChargingWh", "gridCharge",
      ]);
      if (shoreWh != null && shoreWh > 0) {
        bucket.shore_charge_wh += shoreWh;
      }
      const peakA = extractNum(e, ["peakChargeAmps", "maxChargeAmps", "peakCurrent", "maxCurrent", "chargeAmps"]);
      if (peakA != null && (bucket.peak_charge_a == null || peakA > bucket.peak_charge_a)) {
        bucket.peak_charge_a = peakA;
      }
    }

    if (cat.includes("battery monitor") || cat.includes("shunt") || cat.includes("smartshunt")) {
      const chargeAh = extractNum(e, ["chargeAh", "totalChargeAh", "chargeAhToday", "chargedAh"]);
      if (chargeAh != null) bucket.total_charge_ah = (bucket.total_charge_ah ?? 0) + chargeAh;

      const dischargeAh = extractNum(e, ["dischargeAh", "totalDischargeAh", "dischargeAhToday", "dischargedAh"]);
      if (dischargeAh != null) bucket.total_discharge_ah = (bucket.total_discharge_ah ?? 0) + dischargeAh;

      const netAh = extractNum(e, ["netAh", "netDailyAh", "netEnergyAh", "netAmphours"]);
      if (netAh != null) {
        bucket.net_ah = (bucket.net_ah ?? 0) + netAh;
      } else if (chargeAh != null && dischargeAh != null) {
        bucket.net_ah = chargeAh - dischargeAh;
      }

      const peakChargeA = extractNum(e, ["peakChargeCurrent", "maxChargeCurrent", "peakChargeAmps", "maxCurrent"]);
      if (peakChargeA != null && (bucket.peak_charge_a == null || peakChargeA > bucket.peak_charge_a)) {
        bucket.peak_charge_a = peakChargeA;
      }

      const peakDischargeA = extractNum(e, ["peakDischargeCurrent", "maxDischargeCurrent", "peakDischargeAmps"]);
      if (peakDischargeA != null && (bucket.peak_discharge_a == null || peakDischargeA > bucket.peak_discharge_a)) {
        bucket.peak_discharge_a = peakDischargeA;
      }

      const cycles = extractNum(e, ["cycleCount", "cycles", "numberOfCycles", "totalCycles"]);
      if (cycles != null && (bucket.cycle_count == null || cycles > bucket.cycle_count)) {
        bucket.cycle_count = Math.round(cycles);
      }

      const minTemp = extractNum(e, ["minBatteryTemp", "minTemp", "temperatureMin", "batteryTempMin"]);
      if (minTemp != null && (bucket.battery_temp_min_c == null || minTemp < bucket.battery_temp_min_c)) {
        bucket.battery_temp_min_c = minTemp;
      }

      const maxTemp = extractNum(e, ["maxBatteryTemp", "maxTemp", "temperatureMax", "batteryTempMax"]);
      if (maxTemp != null && (bucket.battery_temp_max_c == null || maxTemp > bucket.battery_temp_max_c)) {
        bucket.battery_temp_max_c = maxTemp;
      }

      const fullSocMin = extractNum(e, ["timeAtFullSoc", "fullSocMinutes", "timeAtHundredPercent", "soc100Minutes"]);
      if (fullSocMin != null && (bucket.full_soc_minutes == null || fullSocMin > bucket.full_soc_minutes)) {
        bucket.full_soc_minutes = Math.round(fullSocMin);
      }

      const minV = extractNum(e, ["minVoltage", "minBatteryVoltage", "minVolts", "voltageMin"]);
      if (minV != null && (bucket.min_voltage == null || minV < bucket.min_voltage)) {
        bucket.min_voltage = minV;
      }

      const maxV = extractNum(e, ["maxVoltage", "maxBatteryVoltage", "maxVolts", "voltageMax"]);
      if (maxV != null && (bucket.max_voltage == null || maxV > bucket.max_voltage)) {
        bucket.max_voltage = maxV;
      }

      const minS = extractNum(e, ["minSoc", "minBatterySoc", "socMin"]);
      if (minS != null && (bucket.min_soc == null || minS < bucket.min_soc)) {
        bucket.min_soc = minS;
      }

      const maxS = extractNum(e, ["maxSoc", "maxBatterySoc", "socMax"]);
      if (maxS != null && (bucket.max_soc == null || maxS > bucket.max_soc)) {
        bucket.max_soc = maxS;
      }
    }
  }

  return Array.from(daily.values()).sort((a, b) => a.date.localeCompare(b.date));
}

async function aggregateFromReadings(
  supabase: ReturnType<typeof createClient>,
  userId: string, systemId: string, connectionId: string,
  year: number, month: number
): Promise<DailyEnergy[]> {
  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const endYear = month === 12 ? year + 1 : year;
  const endMonth = month === 12 ? 1 : month + 1;
  const endDate = `${endYear}-${String(endMonth).padStart(2, "0")}-01`;

  const { data: readings, error } = await supabase
    .from("monitoring_readings")
    .select("recorded_at, daily_yield_wh, soc_percent, battery_voltage, aux_charge_w, grid_power_w, shore_charge_wh, battery_temp_c, battery_current")
    .eq("user_id", userId)
    .eq("system_id", systemId)
    .eq("connection_id", connectionId)
    .gte("recorded_at", startDate)
    .lt("recorded_at", endDate)
    .order("recorded_at", { ascending: true });

  if (error || !readings || readings.length === 0) return [];

  const dailyMap = new Map<string, {
    solar_yield_wh: number; alternator_charge_wh: number; shore_charge_wh: number;
    min_voltage: number | null; max_voltage: number | null;
    min_soc: number | null; max_soc: number | null;
    min_temp: number | null; max_temp: number | null;
    peak_charge_a: number | null; peak_discharge_a: number | null;
  }>();

  for (const r of readings) {
    const d = new Date(r.recorded_at);
    const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

    if (!dailyMap.has(dayKey)) {
      dailyMap.set(dayKey, { solar_yield_wh: 0, alternator_charge_wh: 0, shore_charge_wh: 0, min_voltage: null, max_voltage: null, min_soc: null, max_soc: null, min_temp: null, max_temp: null, peak_charge_a: null, peak_discharge_a: null });
    }
    const bucket = dailyMap.get(dayKey)!;

    if (r.daily_yield_wh != null && r.daily_yield_wh > bucket.solar_yield_wh) {
      bucket.solar_yield_wh = r.daily_yield_wh;
    }
    if (r.aux_charge_w != null && r.aux_charge_w > 0) {
      bucket.alternator_charge_wh += (r.aux_charge_w * 5) / 60;
    }
    if (r.shore_charge_wh != null && r.shore_charge_wh > 0) {
      bucket.shore_charge_wh = Math.max(bucket.shore_charge_wh, r.shore_charge_wh);
    } else if (r.grid_power_w != null && r.grid_power_w > 0) {
      bucket.shore_charge_wh += (r.grid_power_w * 5) / 60;
    }
    if (r.battery_voltage != null) {
      if (bucket.min_voltage == null || r.battery_voltage < bucket.min_voltage) bucket.min_voltage = r.battery_voltage;
      if (bucket.max_voltage == null || r.battery_voltage > bucket.max_voltage) bucket.max_voltage = r.battery_voltage;
    }
    if (r.soc_percent != null) {
      if (bucket.min_soc == null || r.soc_percent < bucket.min_soc) bucket.min_soc = r.soc_percent;
      if (bucket.max_soc == null || r.soc_percent > bucket.max_soc) bucket.max_soc = r.soc_percent;
    }
    if (r.battery_temp_c != null) {
      if (bucket.min_temp == null || r.battery_temp_c < bucket.min_temp) bucket.min_temp = r.battery_temp_c;
      if (bucket.max_temp == null || r.battery_temp_c > bucket.max_temp) bucket.max_temp = r.battery_temp_c;
    }
    if (r.battery_current != null) {
      if (r.battery_current > 0) {
        if (bucket.peak_charge_a == null || r.battery_current > bucket.peak_charge_a) bucket.peak_charge_a = r.battery_current;
      } else if (r.battery_current < 0) {
        const absA = Math.abs(r.battery_current);
        if (bucket.peak_discharge_a == null || absA > bucket.peak_discharge_a) bucket.peak_discharge_a = absA;
      }
    }
  }

  return Array.from(dailyMap.entries()).map(([date, b]) => ({
    date,
    solar_yield_wh: Math.round(b.solar_yield_wh),
    alternator_charge_wh: Math.round(b.alternator_charge_wh),
    shore_charge_wh: Math.round(b.shore_charge_wh),
    other_charge_wh: 0,
    total_charge_ah: null,
    total_discharge_ah: null,
    net_ah: null,
    peak_charge_a: b.peak_charge_a,
    peak_discharge_a: b.peak_discharge_a,
    min_voltage: b.min_voltage,
    max_voltage: b.max_voltage,
    min_soc: b.min_soc,
    max_soc: b.max_soc,
    cycle_count: null,
    battery_temp_min_c: b.min_temp,
    battery_temp_max_c: b.max_temp,
    full_soc_minutes: null,
  })).sort((a, b) => a.date.localeCompare(b.date));
}

function computeMonthRange(
  year: number, month: number, monthsBack: number
): Array<{ year: number; month: number }> {
  const pairs: Array<{ year: number; month: number }> = [];
  let y = year;
  let m = month;
  for (let i = 0; i < monthsBack; i++) {
    pairs.push({ year: y, month: m });
    m--;
    if (m <= 0) {
      m = 12;
      y--;
    }
  }
  return pairs;
}

function parseContinuationToken(token: string): { completedYear: number; completedMonth: number } | null {
  const parts = token.split("-");
  if (parts.length !== 3) return null;
  const y = parseInt(parts[0]);
  const m = parseInt(parts[1]);
  if (isNaN(y) || isNaN(m) || m < 1 || m > 12) return null;
  return { completedYear: y, completedMonth: m };
}

async function upsertDailyRecord(
  supabase: ReturnType<typeof createClient>,
  userId: string, systemId: string, connectionId: string,
  record: DailyEnergy
): Promise<void> {
  const { data: existing } = await supabase
    .from("monitoring_energy_daily")
    .select("id")
    .eq("user_id", userId)
    .eq("system_id", systemId)
    .eq("connection_id", connectionId)
    .eq("date", record.date)
    .maybeSingle();

  const payload = {
    user_id: userId,
    system_id: systemId,
    connection_id: connectionId,
    date: record.date,
    solar_yield_wh: Math.round(record.solar_yield_wh),
    alternator_charge_wh: Math.round(record.alternator_charge_wh),
    shore_charge_wh: Math.round(record.shore_charge_wh),
    other_charge_wh: Math.round(record.other_charge_wh),
    total_charge_ah: record.total_charge_ah != null ? Math.round(record.total_charge_ah * 100) / 100 : null,
    total_discharge_ah: record.total_discharge_ah != null ? Math.round(record.total_discharge_ah * 100) / 100 : null,
    net_ah: record.net_ah != null ? Math.round(record.net_ah * 100) / 100 : null,
    peak_charge_a: record.peak_charge_a != null ? Math.round(record.peak_charge_a * 100) / 100 : null,
    peak_discharge_a: record.peak_discharge_a != null ? Math.round(record.peak_discharge_a * 100) / 100 : null,
    cycle_count: record.cycle_count,
    battery_temp_min_c: record.battery_temp_min_c,
    battery_temp_max_c: record.battery_temp_max_c,
    full_soc_minutes: record.full_soc_minutes,
    min_voltage: record.min_voltage != null ? Math.round(record.min_voltage * 100) / 100 : null,
    max_voltage: record.max_voltage != null ? Math.round(record.max_voltage * 100) / 100 : null,
    min_soc: record.min_soc != null ? Math.round(record.min_soc) : null,
    max_soc: record.max_soc != null ? Math.round(record.max_soc) : null,
    updated_at: new Date().toISOString(),
  };

  if (existing) {
    await supabase.from("monitoring_energy_daily").update(payload).eq("id", existing.id);
  } else {
    await supabase.from("monitoring_energy_daily").insert({ ...payload, created_at: new Date().toISOString() });
  }
}

async function fetchRenogyMonth(
  accessKey: string, secretKey: string,
  energyCategories: string[],
  subDevices: Array<Record<string, unknown>>,
  year: number, month: number
): Promise<DailyEnergy[]> {
  const combinedDaily = new Map<string, DailyEnergy>();

  for (const sub of subDevices) {
    const subId = String(sub.deviceId ?? "");
    const subCat = String(sub.category ?? "").toLowerCase();
    if (!subId) continue;

    const isEnergy = energyCategories.some((c) => subCat.includes(c));
    if (!isEnergy) continue;

    try {
      const historyData = await renogyRequest(accessKey, secretKey, `/device/data/history/${subId}`, {
        year: String(year),
        month: String(month),
      });
      const parsed = parseRenogyHistory(historyData, subCat, year, month);

      for (const entry of parsed) {
        const existing = combinedDaily.get(entry.date);
        if (!existing) {
          combinedDaily.set(entry.date, { ...entry });
        } else {
          existing.solar_yield_wh += entry.solar_yield_wh;
          existing.alternator_charge_wh += entry.alternator_charge_wh;
          existing.shore_charge_wh += entry.shore_charge_wh;
          existing.other_charge_wh += entry.other_charge_wh;
          if (entry.total_charge_ah != null) existing.total_charge_ah = (existing.total_charge_ah ?? 0) + entry.total_charge_ah;
          if (entry.total_discharge_ah != null) existing.total_discharge_ah = (existing.total_discharge_ah ?? 0) + entry.total_discharge_ah;
          if (entry.net_ah != null) existing.net_ah = (existing.net_ah ?? 0) + entry.net_ah;
          if (entry.peak_charge_a != null && (existing.peak_charge_a == null || entry.peak_charge_a > existing.peak_charge_a)) existing.peak_charge_a = entry.peak_charge_a;
          if (entry.peak_discharge_a != null && (existing.peak_discharge_a == null || entry.peak_discharge_a > existing.peak_discharge_a)) existing.peak_discharge_a = entry.peak_discharge_a;
          if (entry.min_voltage != null && (existing.min_voltage == null || entry.min_voltage < existing.min_voltage)) existing.min_voltage = entry.min_voltage;
          if (entry.max_voltage != null && (existing.max_voltage == null || entry.max_voltage > existing.max_voltage)) existing.max_voltage = entry.max_voltage;
          if (entry.min_soc != null && (existing.min_soc == null || entry.min_soc < existing.min_soc)) existing.min_soc = entry.min_soc;
          if (entry.max_soc != null && (existing.max_soc == null || entry.max_soc > existing.max_soc)) existing.max_soc = entry.max_soc;
          if (entry.cycle_count != null && (existing.cycle_count == null || entry.cycle_count > existing.cycle_count)) existing.cycle_count = entry.cycle_count;
          if (entry.battery_temp_min_c != null && (existing.battery_temp_min_c == null || entry.battery_temp_min_c < existing.battery_temp_min_c)) existing.battery_temp_min_c = entry.battery_temp_min_c;
          if (entry.battery_temp_max_c != null && (existing.battery_temp_max_c == null || entry.battery_temp_max_c > existing.battery_temp_max_c)) existing.battery_temp_max_c = entry.battery_temp_max_c;
          if (entry.full_soc_minutes != null && (existing.full_soc_minutes == null || entry.full_soc_minutes > existing.full_soc_minutes)) existing.full_soc_minutes = entry.full_soc_minutes;
        }
      }
    } catch (e) {
      console.error(`History fetch failed for ${subId} (${subCat}) in ${year}-${month}:`, e instanceof Error ? e.message : e);
    }
  }

  return Array.from(combinedDaily.values()).sort((a, b) => a.date.localeCompare(b.date));
}

const MAX_MONTHS_PER_INVOCATION = 3;
const MONTH_REQUEST_DELAY_MS = 500;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rawBody = await req.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "Invalid request", issues: parsed.error.flatten() }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { connection_id, system_id, year: reqYear, month: reqMonth, months_back, continuation_token } = parsed.data;
    const now = new Date();

    const { data: connection, error: connError } = await supabase
      .from("monitoring_connections")
      .select("*")
      .eq("id", connection_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (connError || !connection) {
      return new Response(JSON.stringify({ error: "Connection not found" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const targetSystemId = system_id ?? connection.system_id;

    const baseYear = reqYear ?? now.getFullYear();
    const baseMonth = reqMonth ?? (now.getMonth() + 1);

    let monthsToProcess: Array<{ year: number; month: number }> = [];

    if (continuation_token) {
      const ct = parseContinuationToken(continuation_token);
      if (!ct) {
        return new Response(JSON.stringify({ error: "Invalid continuation token" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const allMonths = computeMonthRange(baseYear, baseMonth, months_back ?? 1);
      const remaining = allMonths.filter(
        (p) => !(p.year === ct.completedYear && p.month === ct.completedMonth)
      );
      monthsToProcess = remaining.slice(0, MAX_MONTHS_PER_INVOCATION);
    } else if (months_back && months_back > 1) {
      const allMonths = computeMonthRange(baseYear, baseMonth, months_back);
      monthsToProcess = allMonths.slice(0, MAX_MONTHS_PER_INVOCATION);
    } else {
      monthsToProcess = [{ year: baseYear, month: baseMonth }];
    }

    if (connection.provider !== "renogy_one") {
      const allRecords: DailyEnergy[] = [];
      for (const { year, month } of monthsToProcess) {
        const records = await aggregateFromReadings(
          supabase, user.id, targetSystemId, connection_id, year, month
        );
        for (const record of records) {
          await upsertDailyRecord(supabase, user.id, targetSystemId, connection_id, record);
        }
        allRecords.push(...records);
      }

      const { data: storedRecords } = await supabase
        .from("monitoring_energy_daily")
        .select("*")
        .eq("user_id", user.id)
        .eq("system_id", targetSystemId)
        .eq("connection_id", connection_id)
        .order("date", { ascending: true });

      return new Response(
        JSON.stringify({
          success: true,
          provider: connection.provider,
          daily: storedRecords ?? allRecords,
          completed_months: monthsToProcess.length,
          total_months: months_back ?? 1,
          has_more: false,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const accessKey = connection.renogy_access_key;
    const secretKey = connection.renogy_secret_key;
    if (!accessKey || !secretKey) {
      return new Response(JSON.stringify({ error: "Missing Renogy API credentials" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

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

    const subDevices = (Array.isArray(hub?.sublist) ? hub.sublist : []) as Array<Record<string, unknown>>;

    const energyCategories = [
      "controller", "roof panels", "dc-dc", "engine/portable", "battery monitor",
      "inverter charger", "inverter", "charger", "ac charger",
    ];

    const allDailyRecords: DailyEnergy[] = [];
    let completedCount = 0;
    let lastCompletedYear = 0;
    let lastCompletedMonth = 0;

    for (const { year, month } of monthsToProcess) {
      const records = await fetchRenogyMonth(accessKey, secretKey, energyCategories, subDevices, year, month);

      for (const record of records) {
        await upsertDailyRecord(supabase, user.id, targetSystemId, connection_id, record);
      }
      allDailyRecords.push(...records);
      completedCount++;
      lastCompletedYear = year;
      lastCompletedMonth = month;

      if (monthsToProcess.length > 1) {
        await new Promise((r) => setTimeout(r, MONTH_REQUEST_DELAY_MS));
      }
    }

    const totalMonthsBack = months_back ?? 1;
    const isFullBackfill = completedCount >= totalMonthsBack;

    await supabase
      .from("monitoring_connections")
      .update({
        last_history_sync_at: now.toISOString(),
        history_sync_months_back: isFullBackfill ? totalMonthsBack : connection.history_sync_months_back ?? 0,
      })
      .eq("id", connection_id);

    const allRequestedMonths = computeMonthRange(baseYear, baseMonth, months_back ?? 1);
    const hasMore = allRequestedMonths.length > monthsToProcess.length && !continuation_token;

    const nextContinuationToken = hasMore && lastCompletedMonth > 0
      ? `${lastCompletedYear}-${lastCompletedMonth}-completed`
      : null;

    const displayYear = reqYear ?? now.getFullYear();
    const displayMonth = reqMonth ?? (now.getMonth() + 1);

    const { data: storedRecords } = await supabase
      .from("monitoring_energy_daily")
      .select("*")
      .eq("user_id", user.id)
      .eq("system_id", targetSystemId)
      .eq("connection_id", connection_id)
      .order("date", { ascending: true });

    return new Response(
      JSON.stringify({
        success: true,
        provider: connection.provider,
        year: displayYear,
        month: displayMonth,
        completed_months: completedCount,
        total_months: months_back ?? 1,
        has_more: hasMore,
        continuation_token: nextContinuationToken,
        daily_count: allDailyRecords.length,
        stored_count: storedRecords?.length ?? 0,
        daily: storedRecords ?? allDailyRecords,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    console.error("fetch-monitoring-history fatal:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});