import { createClient } from "npm:@supabase/supabase-js@2.39.7";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

// ── Solar Physics Constants ───────────────────────────────────────────────
const NOCT = 45;
const STANDARD_TEST_TEMP = 25;
const TEMP_COEFF_DEFAULT = -0.004;
const VOC_TEMP_COEFF_DEFAULT = -0.003;
const MPPT_EFFICIENCY_DEFAULT = 0.97;

const MOUNT_THERMAL_FACTOR: Record<string, number> = {
  roof_fixed: 1.35,
  roof_tilting: 1.15,
  portable: 1.0,
  flexible: 1.5,
  ground_deploy: 0.85,
  "standoff-brackets": 1.35,
  "portable-ground": 1.0,
};

const ALBEDO_VALUES: Record<string, number> = {
  grass: 0.20,
  sand: 0.35,
  snow: 0.80,
  concrete: 0.30,
  water: 0.10,
  red_dirt: 0.25,
  asphalt: 0.12,
  vegetation: 0.18,
};

function toRad(deg: number): number { return (deg * Math.PI) / 180; }
function toDeg(rad: number): number { return (rad * 180) / Math.PI; }

function getDayOfYear(date: Date): number {
  const start = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  return Math.floor((date.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

function calcSunPosition(lat: number, lon: number, date: Date, localHour?: number): { elevation: number; azimuth: number } {
  const dayOfYear = getDayOfYear(date);
  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));
  const B = toRad((360 / 365) * (dayOfYear - 81));
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const hour = (localHour !== undefined ? localHour : date.getHours()) + date.getMinutes() / 60;
  const timezoneOffsetHours = Math.round(lon / 15);
  const solarNoonHour = 12 - (lon / 15) - eot / 60 + timezoneOffsetHours;
  const hourAngle = 15 * (hour - solarNoonHour);

  const latRad = toRad(lat);
  const decRad = toRad(declination);
  const haRad = toRad(hourAngle);

  const sinEl = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  const elevation = toDeg(Math.asin(Math.max(-1, Math.min(1, sinEl))));

  if (elevation <= 0) {
    return { elevation, azimuth: lat >= 0 ? 180 : 0 };
  }

  const cosAz = (Math.sin(decRad) - Math.sin(latRad) * Math.sin(toRad(elevation))) / (Math.cos(latRad) * Math.cos(toRad(elevation)));
  let azimuth = toDeg(Math.acos(Math.max(-1, Math.min(1, cosAz))));
  if (hourAngle > 0) azimuth = 360 - azimuth;

  return { elevation, azimuth };
}

function calcIAM(incidenceAngleDeg: number): number {
  if (incidenceAngleDeg >= 90) return 0;
  if (incidenceAngleDeg <= 0) return 1;
  const thetaRad = toRad(incidenceAngleDeg);
  const b0 = -0.05;
  const iam = 1 + b0 * (1 / Math.max(Math.cos(thetaRad), 0.01) - 1);
  return Math.max(0.65, Math.min(1, iam));
}

function calcWindCoolingFactor(windSpeedKmh: number): number {
  const factor = 1 - 0.15 * Math.min(1, windSpeedKmh / 20);
  return Math.max(0.7, factor);
}

function calcLowIrradianceFactor(poa: number): number {
  if (poa >= 200) return 1;
  return 1 - 0.08 * Math.max(0, 1 - poa / 200);
}

function calcPOA(
  ghi: number,
  dni: number,
  dhi: number,
  zenith: number,
  tilt: number,
  sunAzimuth: number,
  panelAzimuth: number,
  albedo: number,
): number {
  if (zenith >= 90) return 0;
  const zRad = toRad(zenith);
  const tRad = toRad(tilt);
  const saRad = toRad(sunAzimuth);
  const paRad = toRad(panelAzimuth);
  const cosTheta = Math.cos(zRad) * Math.cos(tRad) + Math.sin(zRad) * Math.sin(tRad) * Math.cos(saRad - paRad);
  const cosZenith = Math.max(0.087, Math.cos(zRad));
  const Rb = Math.max(0, cosTheta) / cosZenith;
  const Rd = (1 + Math.cos(tRad)) / 2;
  const Rr = (1 - Math.cos(tRad)) / 2 * albedo;
  const iam = calcIAM(Math.abs(toDeg(Math.acos(Math.max(-1, Math.min(1, cosTheta))))));
  const directBeam = dni * Rb * iam;
  return directBeam + dhi * Rd + ghi * Rr;
}

function extractDniDhi(ghi: number, dni: number, sunElevation: number): { dni: number; dhi: number } {
  if (sunElevation <= 0 || ghi <= 0) return { dni: 0, dhi: 0 };
  const sinEl = Math.sin(toRad(sunElevation));
  const horizontalDirect = dni * sinEl;
  const dhi = Math.max(0, ghi - horizontalDirect);
  return { dni, dhi };
}

function getMountThermalFactor(mountType: string): number {
  return MOUNT_THERMAL_FACTOR[mountType] ?? 1.0;
}

function getAlbedo(surfaceType: string): number {
  return ALBEDO_VALUES[surfaceType] ?? ALBEDO_VALUES["grass"] ?? 0.20;
}

// ── Main Calculation ──────────────────────────────────────────────────────

interface ArrayResult {
  arrayId: string;
  arrayName: string;
  panelWatts: number;
  panelQty: number;
  tilt: number;
  azimuth: number;
  sunElevation: number;
  sunAzimuth: number;
  sunUp: boolean;
  poa: number;
  cellTemp: number;
  deratingFactor: number;
  powerPerPanel: number;
  totalPower: number;
  clippedPower: number;
  isClipping: boolean;
  current: number;
  iamFactor: number;
  windCoolingFactor: number;
  mountThermalFactor: number;
  lowIrradianceFactor: number;
  forecastLabel: string;
  vocCold: number;
  vocSafe: boolean;
}

function calculateArrayNow(
  array: Record<string, unknown>,
  controller: Record<string, unknown> | null,
  weather: {
    ghi: number;
    dni: number;
    dhi: number;
    ambientTemp: number;
    windSpeed: number;
    cloudCover: number;
  },
  lat: number,
  lon: number,
  systemVoltage: number,
  date: Date,
): ArrayResult {
  const panelWatts = (array.wattsPerPanel as number) ?? 200;
  const panelQty = (array.qty as number) ?? 1;
  const tilt = (array.tiltAngle as number) ?? 0;
  const azimuth = (array.azimuth as number) ?? 0;
  const voc = (array.voc as number) ?? 36.5;
  const vmp = (array.vmp as number) ?? 31.3;
  const isc = (array.isc as number) ?? 6.86;
  const tempCoeff = (array.tempCoeff as number) ?? TEMP_COEFF_DEFAULT;
  const vocTempCoeff = (array.vocTempCoeff as number) ?? VOC_TEMP_COEFF_DEFAULT;
  const mountType = (array.mountType as string) ?? "roof_fixed";
  const soilingLevel = (array.soilingLevel as string) ?? "moderate";
  const shadeRisk = (array.shadeRisk as string) ?? "light";
  const wiringLoss = (array.wiringLoss as number) ?? 0.02;
  const mismatchLoss = (array.mismatchLoss as number) ?? 0.01;
  const degradationLoss = (array.degradationLoss as number) ?? 0.0;

  const mpptMaxCurrent = controller ? (controller.maxChargeA as number) ?? 40 : 40;
  const mpptMaxVoltage = controller ? (controller.maxPvVoltage as number) ?? 100 : 100;
  const mpptEfficiency = MPPT_EFFICIENCY_DEFAULT;

  const { elevation, azimuth: sunAz } = calcSunPosition(lat, lon, date);
  const zenith = 90 - elevation;
  const sunUp = elevation > 0;

  let poa = 0;
  let cellTemp = weather.ambientTemp;
  let derating = 1;
  let panelPower = 0;
  let systemPower = 0;
  let clippedPower = 0;
  let isClipping = false;
  let current = 0;
  let iamFactor = 1;
  let windCoolingFactor = 1;
  let mountThermalFactor = 1;
  let lowIrradianceFactor = 1;
  let forecastLabel = "No sun";

  if (sunUp && weather.ghi > 0) {
    let dni: number;
    let dhi: number;
    if (weather.dni > 0 || weather.dhi > 0) {
      dni = weather.dni || 0;
      dhi = weather.dhi || 0;
    } else {
      const extracted = extractDniDhi(weather.ghi, weather.dni, elevation);
      dni = extracted.dni;
      dhi = extracted.dhi;
    }

    poa = calcPOA(weather.ghi, dni, dhi, zenith, tilt, sunAz, azimuth, getAlbedo("grass"));

    const zRad = toRad(zenith);
    const tRad = toRad(tilt);
    const saRad = toRad(sunAz);
    const paRad = toRad(azimuth);
    const cosTheta = Math.cos(zRad) * Math.cos(tRad) + Math.sin(zRad) * Math.sin(tRad) * Math.cos(saRad - paRad);
    iamFactor = calcIAM(Math.abs(toDeg(Math.acos(Math.max(-1, Math.min(1, cosTheta))))));
    mountThermalFactor = getMountThermalFactor(mountType);
    windCoolingFactor = calcWindCoolingFactor(weather.windSpeed);
    cellTemp = weather.ambientTemp + (NOCT - 20) / 800 * poa * mountThermalFactor * windCoolingFactor;
    derating = Math.max(0.5, 1 + tempCoeff * (cellTemp - STANDARD_TEST_TEMP));
    lowIrradianceFactor = calcLowIrradianceFactor(poa);
    panelPower = panelWatts * (poa / 1000) * derating * lowIrradianceFactor;

    const systemEff = mpptEfficiency * (1 - wiringLoss) * (1 - mismatchLoss) * (1 - degradationLoss);
    systemPower = panelPower * panelQty * systemEff;

    const mpptMaxW = mpptMaxCurrent * systemVoltage;
    if (mpptMaxW > 0 && systemPower > mpptMaxW) {
      clippedPower = mpptMaxW;
      isClipping = true;
    } else {
      clippedPower = systemPower;
    }

    current = systemVoltage > 0 ? clippedPower / systemVoltage : 0;

    if (isClipping) {
      forecastLabel = poa >= 800
        ? "Peak irradiance — array output exceeds MPPT capacity, clipping active"
        : "Good irradiance — array output exceeds MPPT capacity, clipping active";
    } else {
      let base = "";
      if (poa >= 800) base = "High irradiance — near peak output potential";
      else if (poa >= 500) base = "Moderate irradiance — solid output";
      else if (poa >= 250) base = "Low irradiance — reduced output";
      else if (poa > 0) base = "Very low irradiance — minimal output";
      else base = "No direct irradiance";
      const sky = weather.cloudCover > 80 ? "heavy cloud cover" : weather.cloudCover > 60 ? "mostly cloudy" : weather.cloudCover > 40 ? "partly cloudy" : weather.cloudCover > 15 ? "light cloud or haze" : "clear sky";
      let temp = "";
      if (poa < 250) {
        if (cellTemp > 55) temp = " — hot panels compound the weak light";
        else if (cellTemp > 45) temp = " — warm panels add further drag";
      } else if (cellTemp > 55) temp = " — hot panels, efficiency significantly reduced";
      else if (cellTemp > 45) temp = " — warm panels, some efficiency loss";
      else if (cellTemp > 30) temp = " — mild temperatures, near-optimal efficiency";
      else temp = " — cool panels, above-rated efficiency";
      forecastLabel = `${base} · ${sky}${temp}`;
    }
  }

  const coldestTemp = weather.ambientTemp < 0 ? weather.ambientTemp : 0;
  const seriesCount = (array.seriesCount as number) ?? 1;
  const stringVoc = voc * seriesCount;
  const vocCold = stringVoc * (1 + vocTempCoeff * (coldestTemp - 25));
  const vocSafe = vocCold < mpptMaxVoltage;

  return {
    arrayId: array.id as string,
    arrayName: (array.name as string) || "Array",
    panelWatts,
    panelQty,
    tilt,
    azimuth,
    sunElevation: Math.round(elevation * 10) / 10,
    sunAzimuth: Math.round(sunAz * 10) / 10,
    sunUp,
    poa: Math.round(poa * 10) / 10,
    cellTemp: Math.round(cellTemp * 10) / 10,
    deratingFactor: Math.round(derating * 1000) / 1000,
    powerPerPanel: Math.round(panelPower),
    totalPower: Math.round(systemPower),
    clippedPower: Math.round(clippedPower),
    isClipping,
    current: Math.round(current * 10) / 10,
    iamFactor: Math.round(iamFactor * 1000) / 1000,
    windCoolingFactor: Math.round(windCoolingFactor * 1000) / 1000,
    mountThermalFactor: Math.round(mountThermalFactor * 1000) / 1000,
    lowIrradianceFactor: Math.round(lowIrradianceFactor * 1000) / 1000,
    forecastLabel,
    vocCold: Math.round(vocCold * 10) / 10,
    vocSafe,
  };
}

// ── DCC50S Logic ──────────────────────────────────────────────────────────

function calculateDcc50sOutput(
  pvAmps: number,
  engineRunning: boolean,
  maxChargeA: number,
  lowSolarShutdownA: number,
): {
  mode: string;
  dcDcAmps: number;
  mpptAmps: number;
  totalAmps: number;
  description: string;
} {
  if (!engineRunning) {
    if (pvAmps <= 0) {
      return { mode: "off", dcDcAmps: 0, mpptAmps: 0, totalAmps: 0, description: "No alternator or solar input — no charging" };
    }
    return { mode: "mppt_only", dcDcAmps: 0, mpptAmps: Math.min(maxChargeA, pvAmps), totalAmps: Math.min(maxChargeA, pvAmps), description: `MPPT-only: ${pvAmps.toFixed(1)}A from solar (engine off)` };
  }

  if (pvAmps >= 25) {
    return { mode: "mppt_only", dcDcAmps: 0, mpptAmps: Math.min(maxChargeA, pvAmps), totalAmps: Math.min(maxChargeA, pvAmps), description: `MPPT-only: ${Math.min(maxChargeA, pvAmps).toFixed(1)}A from solar (PV >= 25A, DC-DC disabled)` };
  }

  if (pvAmps <= 0) {
    return { mode: "dc_only", dcDcAmps: Math.min(maxChargeA, 50), mpptAmps: 0, totalAmps: Math.min(maxChargeA, 50), description: `DC-DC only: ${Math.min(maxChargeA, 50).toFixed(1)}A from alternator (no solar)` };
  }

  const threshold = lowSolarShutdownA === 0 ? 0 : (lowSolarShutdownA || 7);
  if (pvAmps < threshold) {
    return { mode: "dc_only", dcDcAmps: 25, mpptAmps: 0, totalAmps: 25, description: `DC-DC only: 25A from alternator (PV ${pvAmps.toFixed(1)}A < ${threshold}A shutdown threshold)` };
  }

  return { mode: "combined", dcDcAmps: 25, mpptAmps: pvAmps, totalAmps: Math.min(maxChargeA, 25 + pvAmps), description: `Combined: 25A DC-DC + ${pvAmps.toFixed(1)}A MPPT = ${Math.min(maxChargeA, 25 + pvAmps).toFixed(1)}A total` };
}

// ── Fetch Weather ──────────────────────────────────────────────────────────

async function fetchCurrentWeather(lat: number, lon: number) {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set("current", "temperature_2m,cloud_cover,shortwave_radiation,direct_radiation,diffuse_radiation,windspeed_10m");
  url.searchParams.set("timezone", "auto");

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Open-Meteo error: ${res.status}`);
  const data = await res.json() as Record<string, unknown>;
  const current = data.current as Record<string, unknown> | undefined;
  if (!current) throw new Error("No current data from Open-Meteo");

  return {
    tempC: current.temperature_2m as number,
    cloudCover: current.cloud_cover as number,
    ghi: current.shortwave_radiation as number,
    dni: current.direct_radiation as number,
    dhi: current.diffuse_radiation as number,
    windSpeed: current.windspeed_10m as number,
    localTime: current.time as string,
  };
}

// ── Handler ───────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const body = await req.json() as Record<string, unknown>;
    const systemId = body.systemId as string;
    const lat = body.lat as number;
    const lon = body.lon as number;
    const engineRunning = (body.engineRunning as boolean) ?? false;
    const systemVoltage = (body.systemVoltage as number) ?? 12;

    if (!systemId || lat === undefined || lon === undefined) {
      return new Response(JSON.stringify({ error: "Missing systemId, lat, or lon" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const supabase = supabaseUrl && supabaseServiceKey ? createClient(supabaseUrl, supabaseServiceKey) : null;

    if (!supabase) {
      return new Response(JSON.stringify({ error: "Supabase not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const weather = await fetchCurrentWeather(lat, lon);

    const { data: system } = await supabase
      .from("saved_systems")
      .select("atomic_inventory, name, voltage_num")
      .eq("id", systemId)
      .maybeSingle();

    if (!system) {
      return new Response(JSON.stringify({ error: "System not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const ai = system.atomic_inventory as Record<string, unknown> | null;
    const solarArrays = (ai?.solarArrays as Array<Record<string, unknown>> | undefined) ?? [];
    const chargeControllers = (ai?.chargeControllers as Array<Record<string, unknown>> | undefined) ?? [];
    const voltage = (system.voltage_num as number) ?? systemVoltage;

    if (solarArrays.length === 0) {
      return new Response(JSON.stringify({ error: "No solar arrays found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const now = new Date();
    const arrayResults: ArrayResult[] = [];
    let totalWatts = 0;
    let totalAmps = 0;

    for (const arr of solarArrays) {
      const ctrlId = (arr.linkedMpptId as string) ?? null;
      let ctrl = chargeControllers.find((c) => c.id === ctrlId) ?? null;
      if (!ctrl) {
        ctrl = chargeControllers.find((c) => {
          const ids = (c.sourceSolarArrayIds as string[]) ?? [];
          return ids.includes(arr.id as string);
        }) ?? null;
      }

      const result = calculateArrayNow(arr, ctrl, weather, lat, lon, voltage, now);
      arrayResults.push(result);
      totalWatts += result.clippedPower;
      totalAmps += result.current;
    }

    const dcc50sCtrl = chargeControllers.find((c) => {
      const type = (c.controllerType as string) ?? "";
      const model = ((c.model as string) ?? "").toUpperCase();
      return type === "dual_mppt_dcdc" || type === "mppt_dcdc_charger" || model.includes("DCC");
    });

    let dcc50sOutput: ReturnType<typeof calculateDcc50sOutput> | null = null;
    if (dcc50sCtrl) {
      const dccArrays = arrayResults.filter((r) => {
        const ctrl = chargeControllers.find((c) => {
          const ids = (c.sourceSolarArrayIds as string[]) ?? [];
          return ids.includes(r.arrayId);
        });
        return ctrl && (ctrl.controllerType === "dual_mppt_dcdc" || (ctrl.model as string)?.toUpperCase().includes("DCC"));
      });
      const dccPvAmps = dccArrays.reduce((sum, r) => sum + r.current, 0);
      const maxA = (dcc50sCtrl.maxChargeA as number) ?? 50;
      const shutdown = (dcc50sCtrl.lowSolarShutdownA as number | null) ?? 7;
      dcc50sOutput = calculateDcc50sOutput(dccPvAmps, engineRunning, maxA, shutdown);
    }

    return new Response(JSON.stringify({
      location: { lat, lon, name: system.name },
      weather,
      systemVoltage: voltage,
      arrays: arrayResults,
      totalWatts,
      totalAmps: Math.round(totalAmps * 10) / 10,
      dcc50s: dcc50sOutput,
      calculatedAt: now.toISOString(),
    }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (err) {
    const errStr = String(err);
    return new Response(JSON.stringify({ error: errStr }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
