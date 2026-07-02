import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ─── Rate limiter (in-memory, per-IP) ─────────────────────────────────────────

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 30;
const rateLimitMap = new Map<string, number[]>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const timestamps = rateLimitMap.get(ip) ?? [];
  const windowed = timestamps.filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (windowed.length >= RATE_LIMIT_MAX) {
    return false;
  }
  windowed.push(now);
  rateLimitMap.set(ip, windowed);
  return true;
}

// ─── Zod request schema ─────────────────────────────────────────────────────

const GuestRequestSchema = z.object({
  provider: z.enum(["renogy_one"]),
  renogy_access_key: z.string().min(1),
  renogy_secret_key: z.string().min(1),
  renogy_device_id: z.string().optional(),
  raw: z.boolean().optional(),
});

// ─── Renogy helpers — v0.9 API ─────────────────────────────────────────────

async function buildRenogyHeaders(
  accessKey: string,
  secretKey: string,
  path: string,
  paramStr: string,
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now()));
  const strToSign = `${timestamp}.${path}.${paramStr}`;
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secretKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuf = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(strToSign));
  const signature = btoa(String.fromCharCode(...new Uint8Array(sigBuf)));

  return {
    "Access-Key": accessKey,
    "Signature": signature,
    "Timestamp": timestamp,
  };
}

async function renogyRequest(
  accessKey: string,
  secretKey: string,
  path: string,
  queryParams?: Record<string, string>,
): Promise<unknown> {
  const paramStr = queryParams
    ? "?" + new URLSearchParams(queryParams).toString()
    : "";
  const headers = await buildRenogyHeaders(accessKey, secretKey, path, paramStr);
  const url = `https://openapi.renogy.com${path}${paramStr}`;
  const res = await fetch(url, { method: "GET", headers });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Renogy API ${res.status}: ${body}`);
  }
  return await res.json();
}

async function listRenogyDevices(accessKey: string, secretKey: string) {
  const data = await renogyRequest(accessKey, secretKey, "/device/list");
  return (Array.isArray(data) ? data : (data as Record<string, unknown>)?.data ?? []) as Array<Record<string, unknown>>;
}

async function getRenogyLatestData(accessKey: string, secretKey: string, deviceId: string) {
  const data = await renogyRequest(accessKey, secretKey, `/device/data/latest/${deviceId}`);
  return (data as Record<string, unknown>)?.data ?? {};
}

async function getRenogyDatamap(accessKey: string, secretKey: string, deviceId: string) {
  const data = await renogyRequest(accessKey, secretKey, `/device/datamap/${deviceId}`);
  return (Array.isArray(data) ? data : (data as Record<string, unknown>)?.data ?? []);
}

function extractNum(power: Record<string, unknown>, keys: string[]): number | null {
  for (const key of keys) {
    if (power[key] != null) {
      const val = parseFloat(String(power[key]));
      if (!isNaN(val)) return val;
    }
  }
  return null;
}

function extractStr(power: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    if (power[key] != null) return String(power[key]);
  }
  return null;
}

function normalizeCurrent(rawA: number | null): number | null {
  if (rawA == null) return null;
  return Math.abs(rawA) > 1000 ? rawA / 1000 : rawA;
}

function normalizeAuxAmps(raw: number | null): number | null {
  if (raw == null) return null;
  return Math.abs(raw) > 100 ? raw / 1000 : raw;
}

const DEVICE_PRIORITY_ORDER = [
  "shunt", "battery monitor", "smart shunt", "smartshunt",
  "bms", "battery management",
  "controller", "mppt", "solar charge",
  "dc-dc", "dc dc", "dcdc", "battery charger",
  "inverter", "inverter charger",
];

function getDevicePriority(category: string): number {
  const cat = category.toLowerCase();
  for (let i = 0; i < DEVICE_PRIORITY_ORDER.length; i++) {
    if (cat.includes(DEVICE_PRIORITY_ORDER[i])) return i;
  }
  return DEVICE_PRIORITY_ORDER.length;
}

// ─── Renogy data fetch — device tree traversal ─────────────────────────────

async function fetchRenogyData(
  accessKey: string,
  secretKey: string,
  deviceId: string | null,
  rawMode: boolean,
) {
  const allDevices = await listRenogyDevices(accessKey, secretKey);
  if (allDevices.length === 0) {
    throw new Error(
      "No devices found on this Renogy account — check your Access Key and Secret Key, and ensure the account email matches your DC Home App email",
    );
  }

  let hub = allDevices.find((d) => {
    const cat = String(d.category ?? "").toLowerCase();
    const name = String(d.name ?? "").toLowerCase();
    return (
      cat.includes("renogy one") ||
      name.includes("renogy one") ||
      cat.includes("one core") ||
      name.includes("one core") ||
      cat.includes("m1 hub") ||
      name.includes("m1 hub")
    );
  });

  if (!hub) {
    hub = allDevices.find((d) => {
      const cat = String(d.category ?? "").toLowerCase();
      const name = String(d.name ?? "").toLowerCase();
      return (
        cat.includes("hub") ||
        cat.includes("gateway") ||
        cat.includes("core") ||
        name.includes("hub") ||
        name.includes("gateway") ||
        name.includes("core")
      );
    });
  }

  if (!hub) {
    throw new Error(
      "No Renogy ONE Core hub found in your account. Ensure your hub is paired in the DC Home App and synced recently.",
    );
  }

  const hubId = String(hub.deviceId ?? "");
  const hubName = String(hub.name ?? hub.category ?? "Renogy ONE Core");
  const isOnline = String(hub.onlineStatus ?? "").toLowerCase() === "online";

  const subDevices = (Array.isArray(hub.sublist) ? hub.sublist : []) as Array<Record<string, unknown>>;

  const deviceReadingsList: Array<{
    deviceId: string;
    name: string;
    category: string;
    sku: string;
    onlineStatus: string;
    priority: number;
    readings: Record<string, unknown>;
    datamap: unknown;
    error: string | null;
  }> = [];

  for (const sub of subDevices) {
    const subId = String(sub.deviceId ?? "");
    const subName = String(sub.name ?? "");
    const subCategory = String(sub.category ?? "").toLowerCase();
    const subSku = String(sub.sku ?? "");
    const subOnline = String(sub.onlineStatus ?? "");

    if (!subId) {
      deviceReadingsList.push({
        deviceId: "",
        name: subName,
        category: subCategory,
        sku: subSku,
        onlineStatus: subOnline,
        priority: getDevicePriority(subCategory),
        readings: {},
        datamap: null,
        error: "Missing deviceId",
      });
      continue;
    }

    let latest: Record<string, unknown> = {};
    let datamap: unknown = null;
    let error: string | null = null;

    try {
      latest = await getRenogyLatestData(accessKey, secretKey, subId);
    } catch (e) {
      error = e instanceof Error ? e.message : String(e);
    }

    try {
      datamap = await getRenogyDatamap(accessKey, secretKey, subId);
    } catch (e) {
      console.warn(`Datamap failed for ${subId}:`, e instanceof Error ? e.message : e);
    }

    const prefixed: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(latest)) {
      prefixed[`${subCategory}_${key}`] = value;
    }

    deviceReadingsList.push({
      deviceId: subId,
      name: subName,
      category: subCategory,
      sku: subSku,
      onlineStatus: subOnline,
      priority: getDevicePriority(subCategory),
      readings: prefixed,
      datamap,
      error,
    });
  }

  deviceReadingsList.sort((a, b) => a.priority - b.priority);

  // In raw mode, return the full device tree before normalization
  if (rawMode) {
    return {
      _raw: true,
      _hub_name: hubName,
      _hub_online: isOnline,
      _hub: hub,
      _allDevices: allDevices,
      _deviceReadingsList: deviceReadingsList,
    };
  }

  function extractFromPrioritized(keys: string[]): number | null {
    for (const dr of deviceReadingsList) {
      const rawVal = extractNum(dr.readings, keys);
      if (rawVal != null) return rawVal;
      const prefix = dr.category + "_";
      const prefixedKeys = keys.map((k) => prefix + k);
      const prefixedVal = extractNum(dr.readings, prefixedKeys);
      if (prefixedVal != null) return prefixedVal;
    }
    return null;
  }

  function extractStrFromPrioritized(keys: string[]): string | null {
    for (const dr of deviceReadingsList) {
      const rawVal = extractStr(dr.readings, keys);
      if (rawVal != null) return rawVal;
      const prefix = dr.category + "_";
      const prefixedKeys = keys.map((k) => prefix + k);
      const prefixedVal = extractStr(dr.readings, prefixedKeys);
      if (prefixedVal != null) return prefixedVal;
    }
    return null;
  }

  const allReadings: Record<string, unknown> = {};
  for (const dr of deviceReadingsList) {
    Object.assign(allReadings, dr.readings);
  }
  const power = allReadings;

  const soc = extractFromPrioritized(["batteryLevel", "soc", "batterySoc", "stateOfCharge", "presentSoc", "battery_level"]);
  const voltage = extractFromPrioritized(["batteryVolts", "presentVolts", "batteryVoltage", "voltage", "batVoltage", "battery_voltage", "battery_volts"]);
  const current = normalizeCurrent(extractFromPrioritized(["current", "presentAmps", "batteryCurrent", "batCurrent", "battery_current", "battery_amps"]));

  const batteryPower = (() => {
    const direct = extractFromPrioritized(["batteryPower", "auxiliaryBatteryChargingWatts", "battery_power", "batPower"]);
    if (direct != null) return direct;
    if (voltage != null && current != null) return Math.round(voltage * current);
    return null;
  })();

  const pvPower = extractFromPrioritized(["solarWatts", "pvPower", "solarPower", "chargePower", "solarPowerTotal", "solar_power", "pv_power", "solar_power_total"]);
  const pvVoltage = extractFromPrioritized(["solarChargingVolts", "systemVolts", "pvVoltage", "solarVoltage", "pv_voltage", "solar_voltage", "pv_volts", "solar_volts"]);
  const pvCurrent = extractFromPrioritized(["solarChargingAmps", "pvCurrent", "solarCurrent", "pv_current", "solar_current", "pv_amps", "solar_amps"]);
  const dailyYield = extractFromPrioritized(["dailyYield", "dailySolarYield", "yieldToday", "daily_yield", "daily_solar_yield", "yield_today"]);

  const acLoad = extractFromPrioritized(["loadWatts", "loadActiveWatts", "loadPower", "acLoadPower", "inverterPower", "acLoad", "load_power", "ac_load_power", "inverter_power", "ac_load"]);
  const dcLoad = extractFromPrioritized(["dcLoadPower", "dcLoad", "dc_load_power", "dc_load"]);
  const batteryTemp = extractFromPrioritized(["temperature", "auxiliaryBatteryTemperature", "batteryTemp", "batTemp", "battery_temp", "battery_temperature", "temp"]);
  const chargeState = extractStrFromPrioritized(["chargeState", "chargingState", "workState", "charge_state", "charging_state", "work_state", "chargeMode", "charge_mode"]);
  const mpptState = extractStrFromPrioritized(["mpptState", "mppt_state", "mpptMode", "mppt_mode"]);

  const auxChargeWatts = extractFromPrioritized(["auxiliaryBatteryChargingWatts", "auxChargeWatts", "dcDcChargePower", "dcDcChargingWatts", "alternatorChargeWatts", "aux_charge_watts", "dc_dc_charge_power", "shoreChargeWatts"]);
  const rawAuxChargeAmps = extractFromPrioritized(["auxiliaryBatteryChargingAmps", "auxChargeAmps", "dcDcChargeAmps", "alternatorChargeAmps", "aux_charge_amps", "dc_dc_charge_amps", "shoreChargeAmps"]);
  const auxChargeAmps = normalizeAuxAmps(rawAuxChargeAmps);

  return {
    _hub_name: hubName,
    _hub_online: isOnline,
    soc_percent: soc,
    battery_voltage: voltage,
    battery_current: current,
    battery_power_w: batteryPower,
    pv_power_w: pvPower,
    pv_voltage: pvVoltage,
    pv_current: pvCurrent,
    daily_yield_wh: dailyYield,
    ac_load_w: acLoad,
    dc_load_w: dcLoad,
    charge_state: chargeState,
    mppt_state: mpptState,
    grid_power_w: null,
    generator_on: null,
    battery_temp_c: batteryTemp,
    aux_charge_w: auxChargeWatts,
    aux_charge_amps: auxChargeAmps,
  };
}

// ─── Main handler ───────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const clientIp = req.headers.get("x-forwarded-for") ??
      req.headers.get("x-real-ip") ??
      "unknown";
    const ip = clientIp.split(",")[0].trim();

    if (!checkRateLimit(ip)) {
      return new Response(
        JSON.stringify({ error: "Rate limit exceeded. Try again in a minute." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const rawBody = await req.json();
    const parsed = GuestRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: "Invalid request", issues: parsed.error.flatten() }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const body = parsed.data;

    if (body.provider === "renogy_one") {
      const readingData = await fetchRenogyData(
        body.renogy_access_key,
        body.renogy_secret_key,
        body.renogy_device_id ?? null,
        body.raw ?? false,
      );

      return new Response(
        JSON.stringify({
          success: true,
          provider: "renogy_one",
          hub_name: readingData._hub_name,
          hub_online: readingData._hub_online,
          ...(readingData._raw ? {
            raw: true,
            hub: readingData._hub,
            allDevices: readingData._allDevices,
            deviceProbes: readingData._deviceReadingsList,
          } : {
            reading: readingData,
          }),
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ error: "Unsupported provider for guest mode" }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("fetch-monitoring-data-guest error:", err);
    const msg = err instanceof Error ? err.message : "Unknown error";
    const isAuth = msg.toLowerCase().includes("auth") || msg.includes("401") || msg.toLowerCase().includes("signature") || msg.toLowerCase().includes("access key") || msg.toLowerCase().includes("invalid key");
    return new Response(
      JSON.stringify({
        success: false,
        error: msg,
        error_type: isAuth ? "auth" : "unknown",
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
