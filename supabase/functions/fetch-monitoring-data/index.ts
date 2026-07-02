import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ─── Zod request schemas ────────────────────────────────────────────────────
const ListDevicesSchema = z.object({
  action: z.literal("list_renogy_devices"),
  renogy_access_key: z.string().min(1),
  renogy_secret_key: z.string().min(1),
});

const FetchDataSchema = z.object({
  connection_id: z.string().min(1),
  system_id: z.string().optional(),
  action: z.string().optional(),
});

const RequestSchema = z.union([ListDevicesSchema, FetchDataSchema]);

// ─── Renogy helpers — v0.9 API ─────────────────────────────────────────────

async function buildRenogyHeaders(
  accessKey: string,
  secretKey: string,
  path: string,
  paramStr: string
): Promise<Record<string, string>> {
  const timestamp = String(Math.floor(Date.now()));
  const strToSign = `${timestamp}.${path}.${paramStr}`;
  const encoder = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secretKey),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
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
  queryParams?: Record<string, string>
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

async function getRenogyDataMap(accessKey: string, secretKey: string, deviceId: string) {
  const data = await renogyRequest(accessKey, secretKey, `/device/datamap/${deviceId}`);
  return (Array.isArray(data) ? data : (data as Record<string, unknown>)?.data ?? []) as Array<Record<string, unknown>>;
}

// ─── Renogy field extraction helpers ──────────────────────────────────────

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

// ─── Relay / Light / Switch extraction helpers ────────────────────────────

const RELAY_CHANNEL_PATTERNS = [
  { prefix: "relay", label: "Relay" },
  { prefix: "light", label: "Light" },
  { prefix: "channel", label: "Channel" },
  { prefix: "switch", label: "Switch" },
  { prefix: "output", label: "Output" },
  { prefix: "loadTerminal", label: "Load Terminal" },
];

function extractRelayStates(latestData: Record<string, unknown>): Array<{
  channelId: string;
  label: string;
  state: "on" | "off" | "unknown";
  rawValue: unknown;
}> {
  const channels: Array<{
    channelId: string;
    label: string;
    state: "on" | "off" | "unknown";
    rawValue: unknown;
  }> = [];

  for (const [key, value] of Object.entries(latestData)) {
    if (value == null) continue;
    const lowerKey = key.toLowerCase();

    for (const pattern of RELAY_CHANNEL_PATTERNS) {
      const regex = new RegExp(`^${pattern.prefix}(\\d+)(state|status|sts)?$`, "i");
      const match = lowerKey.match(regex);
      if (!match) continue;

      const channelNum = match[1];
      const isStateVariant = !!match[2];

      if (isStateVariant) {
        const stateStr = String(value).toLowerCase();
        channels.push({
          channelId: `${pattern.prefix}${channelNum}`,
          label: `${pattern.label} ${channelNum}`,
          state: stateStr === "on" || stateStr === "1" || stateStr === "true" ? "on"
            : stateStr === "off" || stateStr === "0" || stateStr === "false" ? "off"
            : "unknown",
          rawValue: value,
        });
      } else {
        const numVal = parseFloat(String(value));
        if (numVal === 0 || numVal === 1) {
          channels.push({
            channelId: `${pattern.prefix}${channelNum}`,
            label: `${pattern.label} ${channelNum}`,
            state: numVal === 1 ? "on" : "off",
            rawValue: value,
          });
        }
      }
    }
  }

  const seen = new Set<string>();
  return channels.reverse().filter((c) => {
    if (seen.has(c.channelId)) return false;
    seen.add(c.channelId);
    return true;
  }).reverse();
}

function isSmartDistributionDevice(category: string): boolean {
  const cat = category.toLowerCase();
  return (
    cat.includes("smart distribution") ||
    cat.includes("smart distrib") ||
    cat.includes("sdb") ||
    cat.includes("distribution box") ||
    cat.includes("relay box") ||
    cat.includes("switch panel") ||
    cat.includes("load terminal") ||
    cat.includes("auxiliary control")
  );
}

// ─── Device priority ranking ────────────────────────────────────────────────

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

async function fetchRenogyData({
  renogy_access_key,
  renogy_secret_key,
  renogy_device_id,
  connectionId,
  supabase,
  userId,
}: {
  renogy_access_key: string;
  renogy_secret_key: string;
  renogy_device_id: string | null;
  connectionId: string;
  supabase: ReturnType<typeof createClient>;
  userId: string;
}) {
  const allDevices = await listRenogyDevices(renogy_access_key, renogy_secret_key);
  if (allDevices.length === 0) {
    throw new Error("No devices found on this Renogy account — check your Access Key and Secret Key, and ensure the account email matches your DC Home App email");
  }

  let hub = allDevices.find((d) => {
    const cat = String(d.category ?? "").toLowerCase();
    const name = String(d.name ?? "").toLowerCase();
    return cat.includes("renogy one") || name.includes("renogy one") || cat.includes("one core") || name.includes("one core") || cat.includes("m1 hub") || name.includes("m1 hub");
  });

  if (!hub) {
    hub = allDevices.find((d) => {
      const cat = String(d.category ?? "").toLowerCase();
      const name = String(d.name ?? "").toLowerCase();
      return cat.includes("hub") || cat.includes("gateway") || cat.includes("core") || name.includes("hub") || name.includes("gateway") || name.includes("core");
    });
  }

  if (!hub) {
    throw new Error("No Renogy ONE Core hub found in your account. Ensure your hub is paired in the DC Home App and synced recently.");
  }

  const hubId = String(hub.deviceId ?? "");
  const hubName = String(hub.name ?? hub.category ?? "Renogy ONE Core");
  const hubSku = String(hub.sku ?? "");
  const hubFirmware = String(hub.firmware ?? "");
  const isOnline = String(hub.onlineStatus ?? "").toLowerCase() === "online";

  if (!renogy_device_id && hubId) {
    await supabase
      .from("monitoring_connections")
      .update({
        renogy_device_id: hubId,
        device_model: hubSku,
        firmware_version: hubFirmware,
        display_name: hubName,
        updated_at: new Date().toISOString(),
      })
      .eq("id", connectionId)
      .eq("user_id", userId);
  }

  const subDevices = (Array.isArray(hub.sublist) ? hub.sublist : []) as Array<Record<string, unknown>>;

  const hubCapEntry = {
    deviceId: hubId,
    name: hubName,
    category: String(hub.category ?? "ONE Core"),
    sku: hubSku,
    onlineStatus: isOnline ? "online" : "offline",
    isHub: true,
  };

  const capabilities = [
    hubCapEntry,
    ...subDevices.map((d) => ({
      deviceId: String(d.deviceId ?? ""),
      name: String(d.name ?? ""),
      category: String(d.category ?? ""),
      sku: String(d.sku ?? ""),
      onlineStatus: String(d.onlineStatus ?? ""),
    })),
  ];

  await supabase
    .from("monitoring_connections")
    .update({
      discovered_capabilities: capabilities,
      last_discovery_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", connectionId)
    .eq("user_id", userId);

  const deviceReadingsList: Array<{ category: string; readings: Record<string, unknown>; priority: number }> = [];
  const deviceFetchErrors = new Map<string, string>();
  for (const sub of subDevices) {
    const subId = String(sub.deviceId ?? "");
    const subCategory = String(sub.category ?? "").toLowerCase();
    if (!subId) continue;
    try {
      const latest = await getRenogyLatestData(renogy_access_key, renogy_secret_key, subId);
      const prefixed: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(latest)) {
        prefixed[`${subCategory}_${key}`] = value;
      }
      deviceReadingsList.push({
        category: subCategory,
        readings: prefixed,
        priority: getDevicePriority(subCategory),
      });
    } catch (e) {
      const errMsg = e instanceof Error ? e.message : String(e);
      deviceFetchErrors.set(subId, errMsg);
      console.error(`Renogy sub-device fetch failed for ${subId}:`, errMsg);
    }
  }

  deviceReadingsList.sort((a, b) => a.priority - b.priority);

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

  const acLoad = extractAcLoadWithStaleCheck(deviceReadingsList);
  const dcLoad = extractFromPrioritized(["dcLoadPower", "dcLoad", "dc_load_power", "dc_load"]);
  const batteryTemp = extractFromPrioritized(["temperature", "auxiliaryBatteryTemperature", "batteryTemp", "batTemp", "battery_temp", "battery_temperature", "temp"]);
  const chargeState = extractStrFromPrioritized(["chargeState", "chargingState", "workState", "charge_state", "charging_state", "work_state", "chargeMode", "charge_mode"]);
  const mpptState = extractStrFromPrioritized(["mpptState", "mppt_state", "mpptMode", "mppt_mode"]);
  const auxChargeWatts = extractFromPrioritized(["auxiliaryBatteryChargingWatts", "auxChargeWatts", "dcDcChargePower", "dcDcChargingWatts", "alternatorChargeWatts", "aux_charge_watts", "dc_dc_charge_power", "shoreChargeWatts"]);
  const rawAuxChargeAmps = extractFromPrioritized(["auxiliaryBatteryChargingAmps", "auxChargeAmps", "dcDcChargeAmps", "alternatorChargeAmps", "aux_charge_amps", "dc_dc_charge_amps", "shoreChargeAmps"]);
  const auxChargeAmps = normalizeAuxAmps(rawAuxChargeAmps);

  const deviceMetrics: Array<Record<string, unknown>> = [];
  for (const sub of subDevices) {
    const subId = String(sub.deviceId ?? "");
    const subName = String(sub.name ?? "");
    const subCategory = String(sub.category ?? "").toLowerCase();
    const subOnline = String(sub.onlineStatus ?? "") === "online";
    if (!subId) continue;

    const prefix = subCategory + "_";
    const subPower: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(power)) {
      if (key.startsWith(prefix)) {
        subPower[key.slice(prefix.length)] = value;
      }
    }

    if (subPower.solarWatts == null && subPower.solarwatts != null) subPower.solarWatts = subPower.solarwatts;
    if (subPower.loadWatts == null && subPower.loadwatts != null) subPower.loadWatts = subPower.loadwatts;
    if (subPower.loadActiveWatts != null && subPower.loadWatts == null) subPower.loadWatts = subPower.loadActiveWatts;
    if (subPower.auxiliaryBatteryChargingAmps != null) {
      const raw = parseFloat(String(subPower.auxiliaryBatteryChargingAmps));
      if (!isNaN(raw)) subPower.auxiliaryBatteryChargingAmps = normalizeAuxAmps(raw);
    }

    let relays: Array<{ channelId: string; label: string; state: string; rawValue: unknown }> = [];
    if (isSmartDistributionDevice(subCategory)) {
      try {
        const latestRaw = await getRenogyLatestData(renogy_access_key, renogy_secret_key, subId);
        relays = extractRelayStates(latestRaw as Record<string, unknown>);
      } catch (e) {
        console.error(`Relay extraction failed for ${subId}:`, e instanceof Error ? e.message : e);
      }
    }

    const metricEntry: Record<string, unknown> = {
      deviceId: subId,
      name: subName,
      category: subCategory,
      online: subOnline,
      metrics: subPower,
      relays,
    };
    if (deviceFetchErrors.has(subId)) {
      metricEntry._error = deviceFetchErrors.get(subId);
    }
    deviceMetrics.push(metricEntry);
  }

  const tankReadings: Array<Record<string, unknown>> = [];
  const tempReadings: Array<Record<string, unknown>> = [];

  const tankFieldMap = [
    { sub: "fresh", pctKeys: ["tank1Level", "tankLevel1", "freshLevel", "waterLevel1", "fresh_level", "tank_1_level"] },
    { sub: "grey", pctKeys: ["tank2Level", "tankLevel2", "greyLevel", "waterLevel2", "grey_level", "tank_2_level"] },
    { sub: "black", pctKeys: ["tank3Level", "tankLevel3", "blackLevel", "waterLevel3", "black_level", "tank_3_level"] },
    { sub: "lpg", pctKeys: ["lpgLevel", "gasLevel", "tank4Level", "propaneLevel", "lpg_level", "gas_level", "propane_level"] },
  ];

  for (const t of tankFieldMap) {
    const pct = extractNum(power, t.pctKeys);
    if (pct != null) {
      tankReadings.push({
        metric_type: "tank_level",
        sub_type: t.sub,
        channel_type: "liquid",
        value: pct,
        unit: "percent",
        raw_value: null,
        sensor_id: `renogy_${t.sub}`,
      });
    }
  }

  const tempKeys = [
    { key: "batteryTemp", sub: "battery" },
    { key: "ambientTemp", sub: "ambient" },
    { key: "fridgeTemp", sub: "fridge" },
    { key: "heaterTemp", sub: "heater" },
    { key: "battery_temp", sub: "battery" },
    { key: "ambient_temp", sub: "ambient" },
    { key: "fridge_temp", sub: "fridge" },
    { key: "heater_temp", sub: "heater" },
  ];
  for (const t of tempKeys) {
    const val = extractNum(power, [t.key]);
    if (val != null) {
      tempReadings.push({
        metric_type: "temperature",
        sub_type: t.sub,
        channel_type: "thermal",
        value: val,
        unit: "celsius",
        sensor_id: `renogy_${t.key}`,
      });
    }
  }

  return {
    _resolved_device_id: hubId,
    _hub_name: hubName,
    _hub_online: isOnline,
    _device_metrics: deviceMetrics,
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
    solar_charge_w: pvPower,
    solar_charge_amps: pvCurrent,
    _extra_readings: [...tankReadings, ...tempReadings],
  };
}

// ─── v3.3: Stale-data-aware acLoad extraction ──────────────────────────
function extractAcLoadWithStaleCheck(
  deviceReadingsList: Array<{ category: string; readings: Record<string, unknown>; priority: number }>
): number | null {
  const allowedCategories = ["inverter", "inverter charger"];
  const wattKeys = [
    "loadWatts", "loadActiveWatts", "loadPower", "acLoadPower",
    "inverterPower", "acLoad", "load_power", "ac_load_power",
    "inverter_power", "ac_load",
  ];
  const ampKeys = [
    "loadAmps", "loadCurrent", "acLoadAmps",
    "inverterAmps", "load_amps", "load_current",
    "ac_load_amps", "inverter_amps",
  ];

  for (const dr of deviceReadingsList) {
    const cat = dr.category.toLowerCase();
    const matched = allowedCategories.some((ac) => cat.includes(ac.toLowerCase()));
    if (!matched) continue;

    const prefix = dr.category + "_";

    let foundWatts: number | null = null;
    for (const wk of wattKeys) {
      const raw = dr.readings[wk];
      if (raw != null) { foundWatts = parseFloat(String(raw)); break; }
      const prefixed = dr.readings[prefix + wk];
      if (prefixed != null) { foundWatts = parseFloat(String(prefixed)); break; }
    }

    if (foundWatts == null || isNaN(foundWatts)) continue;

    if (foundWatts <= 0) return 0;

    let foundAmps: number | null = null;
    for (const ak of ampKeys) {
      const raw = dr.readings[ak];
      if (raw != null) { foundAmps = parseFloat(String(raw)); break; }
      const prefixed = dr.readings[prefix + ak];
      if (prefixed != null) { foundAmps = parseFloat(String(prefixed)); break; }
    }

    if (foundAmps == null || isNaN(foundAmps)) {
      console.log(
        `[stale-detect] ${cat}: loadWatts=${foundWatts}, loadAmps=NULL ` +
        `→ inverter appears off (remote or physical), returning 0 (was ${foundWatts})`
      );
      return 0;
    }

    return foundWatts;
  }

  return null;
}

// ─── Victron VRM ────────────────────────────────────────────────────────────

async function fetchVictronData({
  vrm_token,
  vrm_site_id,
}: {
  vrm_token: string;
  vrm_site_id: string;
}) {
  const url = `https://vrmapi.victronenergy.com/v2/installations/${vrm_site_id}/stats?type=custom&interval=15mins`;
  const res = await fetch(url, {
    headers: { "X-Authorization": `Token ${vrm_token}` },
  });
  if (!res.ok) throw new Error(`Victron VRM fetch failed: ${res.status}`);
  const json = await res.json();
  const records = (json.records ?? json.data ?? {}) as Record<string, unknown>;

  const getLast = (arr: unknown) => {
    if (!Array.isArray(arr) || arr.length === 0) return null;
    const last = arr[arr.length - 1];
    return Array.isArray(last) ? last[1] : last;
  };

  const soc = getLast(records["State of charge (System)"] ?? records["State of charge"] ?? records.soc);
  const voltage = getLast(records["Battery voltage (System)"] ?? records["Battery voltage"] ?? records.batteryVoltage);
  const current = getLast(records["Battery current (System)"] ?? records["Battery current"] ?? records.batteryCurrent);
  const power = getLast(records["Battery power (System)"] ?? records["Battery power"] ?? records.batteryPower);
  const solarPower = getLast(records["Solar power (System)"] ?? records["Solar power"] ?? records.pvPower);
  const solarVoltage = getLast(records["PV voltage (System)"] ?? records["PV voltage"] ?? records.pvVoltage);
  const solarCurrent = getLast(records["PV current (System)"] ?? records["PV current"] ?? records.pvCurrent);
  const yieldWh = getLast(records["Yield today (System)"] ?? records["Yield today"] ?? records.dailyYield);
  const acLoad = getLast(records["AC load (System)"] ?? records["AC load"] ?? records.acLoad);
  const dcLoad = getLast(records["DC load (System)"] ?? records["DC load"] ?? records.dcLoad);
  const grid = getLast(records["Grid power (System)"] ?? records["Grid power"] ?? records.gridPower);
  const gen = getLast(records["Generator power (System)"] ?? records["Generator power"] ?? records.generatorPower);
  const temp = getLast(records["Battery temperature (System)"] ?? records["Battery temperature"] ?? records.batteryTemp);

  const auxCharge = getLast(records["DC/DC charger power (System)"] ?? records["DC/DC charger power"] ?? records.dcDcPower);
  const rawAuxAmps = getLast(records["DC/DC charger current (System)"] ?? records["DC/DC charger current"] ?? records.dcDcCurrent);
  const auxChargeAmps = rawAuxAmps != null ? parseFloat(String(rawAuxAmps)) : null;

  const tankReadings: Array<Record<string, unknown>> = [];
  const tempReadings: Array<Record<string, unknown>> = [];

  const tankMap = [
    { key: "Fresh water", sub: "fresh" },
    { key: "Grey water", sub: "grey" },
    { key: "Black water", sub: "black" },
    { key: "LPG", sub: "lpg" },
    { key: "Tank 1", sub: "fresh" },
    { key: "Tank 2", sub: "grey" },
    { key: "Tank 3", sub: "black" },
  ];
  for (const t of tankMap) {
    const val = getLast(records[t.key]);
    if (val != null) {
      const pct = parseFloat(String(val));
      if (!isNaN(pct)) {
        tankReadings.push({
          metric_type: "tank_level",
          sub_type: t.sub,
          channel_type: "liquid",
          value: Math.max(0, Math.min(100, pct)),
          unit: "percent",
          raw_value: null,
          sensor_id: `victron_${t.key.replace(/\s+/g, "_").toLowerCase()}`,
        });
      }
    }
  }

  const tempMap = [
    { key: "Battery temperature", sub: "battery" },
    { key: "Ambient temperature", sub: "ambient" },
    { key: "Fridge temperature", sub: "fridge" },
    { key: "Room temperature", sub: "heater" },
  ];
  for (const t of tempMap) {
    const val = getLast(records[t.key]);
    if (val != null) {
      const tempC = parseFloat(String(val));
      if (!isNaN(tempC)) {
        tempReadings.push({
          metric_type: "temperature",
          sub_type: t.sub,
          channel_type: "thermal",
          value: tempC,
          unit: "celsius",
          sensor_id: `victron_${t.key.replace(/\s+/g, "_").toLowerCase()}`,
        });
      }
    }
  }

  return {
    _hub_name: "Victron VRM",
    _hub_online: true,
    soc_percent: soc != null ? parseFloat(String(soc)) : null,
    battery_voltage: voltage != null ? parseFloat(String(voltage)) : null,
    battery_current: current != null ? parseFloat(String(current)) : null,
    battery_power_w: power != null ? parseFloat(String(power)) : null,
    pv_power_w: solarPower != null ? parseFloat(String(solarPower)) : null,
    pv_voltage: solarVoltage != null ? parseFloat(String(solarVoltage)) : null,
    pv_current: solarCurrent != null ? parseFloat(String(solarCurrent)) : null,
    daily_yield_wh: yieldWh != null ? parseFloat(String(yieldWh)) : null,
    ac_load_w: acLoad != null ? parseFloat(String(acLoad)) : null,
    dc_load_w: dcLoad != null ? parseFloat(String(dcLoad)) : null,
    charge_state: null,
    mppt_state: null,
    grid_power_w: grid != null ? parseFloat(String(grid)) : null,
    generator_on: gen != null ? parseFloat(String(gen)) > 10 : null,
    battery_temp_c: temp != null ? parseFloat(String(temp)) : null,
    aux_charge_w: auxCharge != null ? parseFloat(String(auxCharge)) : null,
    aux_charge_amps: auxChargeAmps,
    solar_charge_w: solarPower != null ? parseFloat(String(solarPower)) : null,
    solar_charge_amps: solarCurrent != null ? parseFloat(String(solarCurrent)) : null,
    _extra_readings: [...tankReadings, ...tempReadings],
  };
}

// ─── Generic MQTT / JSON parser ─────────────────────────────────────────────

function parseGenericPayload(payload: Record<string, unknown>): {
  power: Record<string, unknown>;
  extras: Array<Record<string, unknown>>;
} {
  const extras: Array<Record<string, unknown>> = [];

  if (typeof payload.tanks === "object" && payload.tanks !== null) {
    const tanks = payload.tanks as Record<string, unknown>;
    for (const [tankType, data] of Object.entries(tanks)) {
      if (typeof data === "object" && data !== null) {
        const d = data as Record<string, unknown>;
        if (d.level != null) {
          extras.push({
            metric_type: "tank_level",
            sub_type: tankType,
            channel_type: "liquid",
            value: parseFloat(String(d.level)),
            unit: "percent",
            raw_value: d.raw != null ? parseFloat(String(d.raw)) : null,
            sensor_id: d.sensorId != null ? String(d.sensorId) : `mqtt_tank_${tankType}`,
          });
        }
      }
    }
  }

  if (typeof payload.gas === "object" && payload.gas !== null) {
    const gas = payload.gas as Record<string, unknown>;
    if (gas.level != null) {
      extras.push({
        metric_type: "gas_level",
        sub_type: "lpg",
        channel_type: "gas",
        value: parseFloat(String(gas.level)),
        unit: "percent",
        raw_value: gas.pressure != null ? parseFloat(String(gas.pressure)) : null,
        temperature_compensated_value: gas.compensated != null ? parseFloat(String(gas.compensated)) : null,
        sensor_id: gas.sensorId != null ? String(gas.sensorId) : "mqtt_gas_lpg",
      });
    }
  }

  if (typeof payload.temperature === "object" && payload.temperature !== null) {
    const temps = payload.temperature as Record<string, unknown>;
    for (const [zone, val] of Object.entries(temps)) {
      if (val != null) {
        extras.push({
          metric_type: "temperature",
          sub_type: zone,
          channel_type: "thermal",
          value: parseFloat(String(val)),
          unit: "celsius",
          sensor_id: `mqtt_temp_${zone}`,
        });
      }
    }
  }

  return { power: payload, extras };
}

// ─── Helper: insert extra channel readings ─────────────────────────────────

async function insertExtraReadings(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  systemId: string,
  connectionId: string,
  provider: string,
  extras: Array<Record<string, unknown>>
) {
  if (extras.length === 0) return;
  const rows = extras.map((r) => ({
    user_id: userId,
    system_id: systemId,
    connection_id: connectionId,
    provider,
    channel_type: r.channel_type ?? "power",
    sub_type: r.sub_type ?? null,
    sensor_id: r.sensor_id ?? null,
    raw_value: r.raw_value != null ? parseFloat(String(r.raw_value)) : null,
    temperature_compensated_value: r.temperature_compensated_value != null ? parseFloat(String(r.temperature_compensated_value)) : null,
    soc_percent: r.metric_type === "soc" ? parseFloat(String(r.value)) : null,
    battery_voltage: r.metric_type === "voltage" ? parseFloat(String(r.value)) : null,
    battery_current: r.metric_type === "current" ? parseFloat(String(r.value)) : null,
    battery_power_w: r.metric_type === "power" ? parseFloat(String(r.value)) : null,
    pv_power_w: r.metric_type === "pv_power" ? parseFloat(String(r.value)) : null,
    pv_voltage: r.metric_type === "pv_voltage" ? parseFloat(String(r.value)) : null,
    pv_current: r.metric_type === "pv_current" ? parseFloat(String(r.value)) : null,
    daily_yield_wh: r.metric_type === "daily_yield" ? parseFloat(String(r.value)) : null,
    ac_load_w: r.metric_type === "ac_load" ? parseFloat(String(r.value)) : null,
    dc_load_w: r.metric_type === "dc_load" ? parseFloat(String(r.value)) : null,
    charge_state: r.metric_type === "charge_state" ? String(r.value) : null,
    mppt_state: r.metric_type === "mppt_state" ? String(r.value) : null,
    grid_power_w: r.metric_type === "grid_power" ? parseFloat(String(r.value)) : null,
    generator_on: r.metric_type === "generator" ? Boolean(r.value) : null,
    battery_temp_c: r.metric_type === "temperature" && r.sub_type === "battery" ? parseFloat(String(r.value)) : null,
    recorded_at: new Date().toISOString(),
    source: "api",
  }));

  const { error } = await supabase.from("monitoring_readings").insert(rows);
  if (error) console.error("Insert extra readings error:", error.message);
}

// ─── Helper: auto-populate tank_levels from sensor readings ──────────────────

async function syncTankLevelsFromReadings(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  systemId: string | undefined,
  extras: Array<Record<string, unknown>>
) {
  if (!systemId) return;
  const tankReadings = extras.filter((r) => r.metric_type === "tank_level" && r.sub_type);
  if (tankReadings.length === 0) return;

  const { data: existingTanks } = await supabase
    .from("tank_levels")
    .select("id, tank_type, capacity_liters")
    .eq("user_id", userId)
    .eq("system_id", systemId);

  const tankMap = new Map((existingTanks ?? []).map((t) => [t.tank_type, t]));

  for (const reading of tankReadings) {
    const tankType = String(reading.sub_type);
    const pct = parseFloat(String(reading.value));
    if (isNaN(pct)) continue;

    const existing = tankMap.get(tankType);
    if (existing) {
      const liters = Math.round((pct / 100) * existing.capacity_liters);
      await supabase
        .from("tank_levels")
        .update({
          current_level_liters: Math.max(0, Math.min(existing.capacity_liters, liters)),
          level_source: "sensor",
          last_updated: new Date().toISOString(),
        })
        .eq("id", existing.id);
    } else {
      const defaults: Record<string, { capacity: number; label: string }> = {
        fresh: { capacity: 80, label: "Fresh Water" },
        grey: { capacity: 60, label: "Grey Water" },
        black: { capacity: 30, label: "Black Water" },
        lpg: { capacity: 9, label: "LPG" },
      };
      const def = defaults[tankType];
      if (def) {
        const liters = Math.round((pct / 100) * def.capacity);
        await supabase.from("tank_levels").insert({
          user_id: userId,
          system_id: systemId,
          tank_type: tankType,
          label: def.label,
          capacity_liters: def.capacity,
          current_level_liters: Math.max(0, Math.min(def.capacity, liters)),
          level_source: "sensor",
          display_order: tankMap.size,
          last_updated: new Date().toISOString(),
        });
      }
    }
  }
}

// ─── Main handler ─────────────────────────────────────────────────────────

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
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: { user }, error: authError } = await supabase.auth.getUser(
      authHeader.replace("Bearer ", "")
    );
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rawBody = await req.json();
    const parsed = RequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: "Invalid request", issues: parsed.error.flatten() }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const body = parsed.data;

    if (body.action === "list_renogy_devices") {
      const { renogy_access_key, renogy_secret_key } = body;
      try {
        const devices = await listRenogyDevices(renogy_access_key, renogy_secret_key);
        const flat = devices.flatMap((d) => [d, ...((Array.isArray(d.sublist) ? d.sublist : []) as Array<Record<string, unknown>>)]);
        return new Response(JSON.stringify({ success: true, devices: flat, hubs: devices }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        const isAuth = msg.toLowerCase().includes("auth") || msg.includes("401") || msg.toLowerCase().includes("signature") || msg.toLowerCase().includes("access key") || msg.toLowerCase().includes("invalid key");
        const isTimeout = msg.toLowerCase().includes("timeout") || msg.toLowerCase().includes("took >");
        const isEmpty = msg.toLowerCase().includes("no devices found");
        return new Response(JSON.stringify({
          success: false,
          error: msg,
          error_type: isAuth ? "auth" : isTimeout ? "timeout" : isEmpty ? "empty" : "unknown",
        }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const { connection_id, system_id } = body;
    const { data: connection, error: connError } = await supabase
      .from("monitoring_connections")
      .select("*")
      .eq("id", connection_id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (connError || !connection) {
      return new Response(JSON.stringify({ error: "Connection not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let readingData: Record<string, unknown> | null = null;
    let fetchError: string | null = null;
    let extraReadings: Array<Record<string, unknown>> = [];
    let deviceMetrics: Array<Record<string, unknown>> = [];

    try {
      if (connection.provider === "victron_vrm") {
        readingData = await fetchVictronData({
          vrm_token: connection.vrm_token,
          vrm_site_id: connection.vrm_site_id,
        });
      } else if (connection.provider === "renogy_one") {
        readingData = await fetchRenogyData({
          renogy_access_key: connection.renogy_access_key,
          renogy_secret_key: connection.renogy_secret_key,
          renogy_device_id: connection.renogy_device_id ?? null,
          connectionId: connection_id,
          supabase,
          userId: user.id,
        });
      } else if (connection.provider === "generic_mqtt") {
        const mqttPayload = rawBody.payload as Record<string, unknown> | undefined;
        if (!mqttPayload) throw new Error("Generic MQTT requires payload in request body");
        const parsedMqtt = parseGenericPayload(mqttPayload);
        readingData = parsedMqtt.power;
        extraReadings = parsedMqtt.extras;
      } else {
        throw new Error(`Unsupported provider: ${connection.provider}`);
      }

      if (readingData && Array.isArray(readingData._extra_readings)) {
        extraReadings = readingData._extra_readings as Array<Record<string, unknown>>;
        delete readingData._extra_readings;
      }
      if (readingData && Array.isArray(readingData._device_metrics)) {
        deviceMetrics = readingData._device_metrics as Array<Record<string, unknown>>;
        delete readingData._device_metrics;
      }
    } catch (e) {
      fetchError = e instanceof Error ? e.message : String(e);
      console.error(`[${connection.provider}] fetch error:`, fetchError);
    }

    await supabase
      .from("monitoring_connections")
      .update({
        last_sync_at: new Date().toISOString(),
        last_error: fetchError,
        updated_at: new Date().toISOString(),
      })
      .eq("id", connection_id);

    if (fetchError || !readingData) {
      return new Response(
        JSON.stringify({ success: false, error: fetchError, connection_id, provider: connection.provider }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { _resolved_device_id, _hub_name, _hub_online, ...cleanReading } = readingData;

    const { data: reading, error: insertError } = await supabase
      .from("monitoring_readings")
      .insert({
        user_id: user.id,
        system_id: system_id ?? connection.system_id,
        connection_id: connection.id,
        provider: connection.provider,
        ...cleanReading,
        device_metrics: deviceMetrics.length > 0 ? deviceMetrics : null,
        source: "api",
      })
      .select()
      .maybeSingle();

    if (insertError) console.error("Insert reading error:", insertError);

    if (extraReadings.length > 0) {
      await insertExtraReadings(
        supabase,
        user.id,
        system_id ?? connection.system_id,
        connection.id,
        connection.provider,
        extraReadings
      );

      await syncTankLevelsFromReadings(
        supabase,
        user.id,
        system_id ?? connection.system_id,
        extraReadings
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        provider: connection.provider,
        hub_name: _hub_name ?? null,
        hub_online: _hub_online ?? null,
        extra_channels_count: extraReadings.length,
        tank_synced: extraReadings.filter((r) => r.metric_type === "tank_level").length,
        device_metrics: deviceMetrics,
        reading: reading ?? { ...cleanReading, recorded_at: new Date().toISOString() },
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );

  } catch (err) {
    console.error("fetch-monitoring-data fatal:", err);
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});