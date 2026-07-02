/**
 * useRigSolarForecast — Client-side solar physics engine
 *
 * v2: Reads ALL derating factors directly from atomicInventory per-array:
 *   - Mount type → thermal rise → NOCT-based cell temp derating
 *   - Soiling level → soiling loss (clean 1%, moderate 4%, heavy 8%, coastal 6%)
 *   - Panel age → degradation loss (new 0%, seasoned 1%, aged 3%, very_old 5%)
 *   - Per-array tilt & azimuth → accurate POA irradiance (Hay-Davies)
 *   - Per-array shade risk → shade loss on top of soiling
 *   - Per charge controller maxChargeA → MPPT clipping per source group
 *
 * Falls back to locationProfile tilt/azimuth/shadeRisk when atomicInventory
 * array-level data is absent (e.g. old rigs using existingComponents).
 *
 * Signature: useRigSolarForecast(activeRig, locationProfile, dailyLoadWh)
 * Returns: SolarForecastState (unchanged — all consumers read .today, .tomorrow etc)
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { fetchSolarForecast, type SolarForecastResult, type HourlyForecast } from "@/lib/solarApi";
import type { LocationProfile, OffGridSystem } from "@/lib/systemData";
import type { AtomicInventory, AtomicSolarArray, AtomicChargeController } from "@/lib/atomicComponents";
import { mountTypeToTempRise, getControllerCapabilities } from "@/lib/atomicComponents";
import { getEffectiveComponents, systemTotalSolarW, systemTotalBatteryAh } from "@/lib/componentsBridge";
import { getModelById } from "@/lib/manufacturerModels";
import {
  calculateControllerOutput,
  buildControllerBehavior,
  type ControllerOutputResult,
} from "@/lib/componentLogic";

export interface ArrayProduction {
  arrayId: string;
  label: string;
  isFixed: boolean;
  isBlanket: boolean;
  isPortable: boolean;
  wattsCapacity: number;
  clippedPowerW: number;
  productionWh: number;
}

export interface HourlySolarSlot {
  hour: number;              // 0–23
  date: string;              // YYYY-MM-DD
  ghi: number;               // W/m² horizontal
  dni: number;               // W/m² direct normal
  dhi: number;               // W/m² diffuse horizontal
  poa: number;               // W/m² on panel plane (weighted average across arrays)
  sunElevation: number;       // degrees
  sunAzimuth: number;         // degrees (0=N, 90=E, 180=S, 270=W)
  cellTemp: number;           // °C (weighted average across arrays)
  deratingFactor: number;     // 0–1 (weighted average)
  panelPowerW: number;        // per panel equivalent W (for display)
  systemPowerW: number;       // total pre-clip, W
  clippedPowerW: number;      // after MPPT clipping, W
  productionWh: number;       // Wh this hour
  productionAh: number;       // Ah this hour at system voltage
  mpptClipping: boolean;
  sunUp: boolean;
  // Per-array production breakdown for split charts
  arrayProductions: ArrayProduction[];
  // Derating breakdown (for diagnostics)
  soilingLossPct?: number;
  tempLossPct?: number;
  shadeLossPct?: number;
  degradationLossPct?: number;
  mountTypeDeratingPct?: number;
}

export interface DailySolarSummary {
  date: string;
  totalWh: number;
  totalAh: number;
  peakW: number;
  peakHour: number;
  sunHours: number;
  sunriseHour: number | null;
  sunsetHour: number | null;
  avgCellTemp: number;
  tempDeratingLossPct: number;
  cloudCoverMean: number;
  conditionLabel: string;
  conditionColor: string;
  yieldVsLoad: {
    loadWh: number;
    surplusWh: number;
    ratio: number;
    status: "surplus" | "balanced" | "shortfall";
  } | null;
}

export interface SolarForecastState {
  daily: DailySolarSummary[];
  hourly: HourlySolarSlot[][]; // per day
  today: DailySolarSummary | null;
  tomorrow: DailySolarSummary | null;
  next7Days: DailySolarSummary[];
  loading: boolean;
  error: string | null;
  lastFetchedAt: number | null;
}

// ── Physical constants ────────────────────────────────────────────────────

const STANDARD_TEST_TEMP = 25;        // °C STC reference
const TEMP_COEFF = -0.0045;           // -0.45%/°C (mono-Si, conservative)
const NOCT_DEFAULT = 45;              // °C Nominal Operating Cell Temp (standard mounting)
const WIRING_LOSS = 0.02;             // 2% wiring & connector losses
const MISMATCH_LOSS = 0.01;           // 1% mismatch between panels
const MPPT_EFFICIENCY = 0.97;         // MPPT converter efficiency
const GROUND_REFLECTANCE = 0.20;      // albedo (grass/dirt average)

// ── Soiling loss by level ─────────────────────────────────────────────────
function soilingLossByLevel(level: AtomicSolarArray["soilingLevel"] | undefined, shadeRisk: string): number {
  // Soiling: dirt, dust, bird droppings
  const base = level === "heavy" ? 0.10 : level === "coastal" ? 0.06 : level === "moderate" ? 0.04 : 0.01;
  // Shade risk adds ontop of soiling (partial shading from trees, buildings)
  const shade = shadeRisk === "high" || shadeRisk === "heavy" ? 0.10
    : shadeRisk === "medium" || shadeRisk === "moderate" ? 0.05
    : 0.00;
  return base + shade;
}

// ── Panel degradation by age ──────────────────────────────────────────────
function degradationByAge(age: AtomicSolarArray["panelAge"] | undefined): number {
  switch (age) {
    case "very_old": return 0.05;   // 5% — 10+ year panels
    case "aged":     return 0.03;   // 3% — 5-10 years
    case "seasoned": return 0.01;   // 1% — 2-5 years
    default:         return 0.005;  // 0.5% — brand new
  }
}

// ── Mount-type NOCT adjustment ────────────────────────────────────────────
// Standard NOCT (45°C) is measured at standoff-brackets (~30mm gap).
// Flush-bonded runs hotter; elevated/portable runs cooler.
// We adjust NOCT from the base 45°C based on mount type.
function effectiveNOCT(mountType: AtomicSolarArray["mountType"]): number {
  const { riseC } = mountTypeToTempRise(mountType);
  // riseC is ambient + rise → NOCT = riseC + 20 (NOCT measured at 20°C ambient)
  // so effective NOCT = 20 + riseC (matches how NOCT is defined)
  return 20 + riseC;
}

// ── Astronomical helpers ──────────────────────────────────────────────────

function toRad(deg: number): number { return (deg * Math.PI) / 180; }
function toDeg(rad: number): number { return (rad * 180) / Math.PI; }

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

function calcSunPosition(lat: number, lon: number, dateStr: string, hour: number): { elevation: number; azimuth: number } {
  const date = new Date(`${dateStr}T${String(hour).padStart(2, "0")}:00:00`);
  const dayOfYear = getDayOfYear(date);

  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));
  const B = toRad((360 / 365) * (dayOfYear - 81));
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const solarNoonHour = 12 - eot / 60;
  // Note: Open-Meteo returns hour in LOCAL time (timezone=auto). We do NOT
  // apply a longitude correction here — that would double-count the timezone
  // offset. For Melbourne at 9:40am local, solarNoonHour ≈ 12.0, giving the
  // correct hourAngle ≈ -35° and elevation ≈ 35° (real sun up).
  const hourAngle = 15 * (hour - solarNoonHour);

  const latRad = toRad(lat);
  const decRad = toRad(declination);
  const haRad = toRad(hourAngle);

  const sinEl = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  const elevation = toDeg(Math.asin(Math.max(-1, Math.min(1, sinEl))));

  if (elevation <= 0) return { elevation, azimuth: lat >= 0 ? 180 : 0 };

  const cosAz = (Math.sin(decRad) - Math.sin(latRad) * Math.sin(toRad(elevation))) /
    (Math.cos(latRad) * Math.cos(toRad(elevation)));
  let azimuth = toDeg(Math.acos(Math.max(-1, Math.min(1, cosAz))));
  if (hourAngle > 0) azimuth = 360 - azimuth;

  return { elevation, azimuth };
}

// ── POA irradiance — Hay-Davies simplified ───────────────────────────────

function calcPOA(
  ghi: number,
  dni: number,
  dhi: number,
  zenith: number,
  tilt: number,
  sunAzimuth: number,
  panelAzimuth: number,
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
  const Rr = (1 - Math.cos(tRad)) / 2 * GROUND_REFLECTANCE;

  return dni * Rb + dhi * Rd + ghi * Rr;
}

// ── DNI/DHI extraction ──────────────────────────────────────────────────

function extractDniDhi(ghi: number, directRad: number, sunElevation: number): { dni: number; dhi: number } {
  if (sunElevation <= 0 || ghi <= 0) return { dni: 0, dhi: 0 };
  const sinEl = Math.sin(toRad(sunElevation));
  const dni = directRad / Math.max(sinEl, 0.01);
  const dhi = Math.max(0, ghi - directRad);
  return { dni, dhi };
}

// ── Array config shape for per-array calculation ─────────────────────────

interface ArrayConfig {
  arrayId: string;
  label: string;
  isFixed: boolean;
  isBlanket: boolean;
  isPortable: boolean;
  wattsCapacity: number;
  totalWp: number;          // total watts for this array
  tilt: number;             // degrees from horizontal
  azimuth: number;          // 0=N, 90=E, 180=S, 270=W
  mpptMaxW: number | null;  // MPPT clipping limit for THIS array's controller
  noct: number;             // effective NOCT for this array's mount type
  soilingLoss: number;      // 0–1 fraction lost to soiling + shade
  degradationLoss: number;  // 0–1 fraction lost to aging
  weight: number;           // fraction of total system Wp (for averaging)
  isDualPath?: boolean;
  ctrlRef?: AtomicChargeController;
}

// ── Extract per-array configs from atomicInventory ───────────────────────

function extractArrayConfigs(
  ai: AtomicInventory,
  systemVoltage: number,
  locationTilt: number,
  locationAzimuth: number,
): ArrayConfig[] {
  const configs: ArrayConfig[] = [];
  const totalSystemWp = ai.solarArrays.reduce((s, arr) => s + arr.wattsPerPanel * arr.qty, 0);
  if (totalSystemWp === 0) return configs;

  for (const arr of ai.solarArrays) {
    const arrWp = arr.wattsPerPanel * arr.qty;
    if (arrWp <= 0) continue;

    // Tilt & azimuth: use per-array if configured, else fall back to location profile
    const tilt = arr.tiltAngle ?? locationTilt;
    const azimuth = arr.azimuth ?? locationAzimuth;

    // Shade risk: array-level only — never fall back to location.
    // Location shade risk is a separate concept (site shadows like buildings, trees).
    // Panel shade risk is a property of the array itself.
    const shadeRisk = arr.shadeRisk ?? "none";
    const soiling = soilingLossByLevel(arr.soilingLevel, shadeRisk);
    const degradation = degradationByAge(arr.panelAge);

    // Thermal model: mount type determines NOCT
    const noct = effectiveNOCT(arr.mountType);

    // Find the MPPT linked to this array (filter(Boolean) ensures no null entries)
    const ctrl = ai.chargeControllers.filter(Boolean).find((c) => c?.sourceSolarArrayIds?.includes(arr.id));

    // Determine whether this controller uses dual-path logic (capability-based)
    const caps = ctrl?.controllerType ? getControllerCapabilities(ctrl.controllerType) : null;
    const isDualPath = ctrl && caps && caps.hasMppt && caps.hasDcdc;

    // For dual-path units: the behavior engine handles output calculation
    // For regular MPPT: cap to maxChargeA × systemVoltage
    const mpptMaxW = isDualPath
      ? null  // behavior engine handles clipping
      : (ctrl ? ctrl.maxChargeA * systemVoltage : null);

    // Build the label: "Brand Model" or fallback
    const brandModel = [arr.brand, arr.model].filter(Boolean).join(" ").trim();
    const isFixedArr = arr.mounting === "roof_fixed" || arr.mountType === "flush-bonded" || arr.mountType === "flush-minimal-gap" || arr.mountType === "standoff-brackets" || arr.mountType === "tilt-rack";
    const isBlanketArr = arr.mountType === "blanket-ground" || arr.mountType === "blanket-propped";
    const isPortableArr = !isFixedArr && !isBlanketArr;
    const typeLabel = isFixedArr ? "roof" : isBlanketArr ? "blanket" : "portable";
    const label = brandModel
      ? `${brandModel} (${arrWp}W ${typeLabel})`
      : arr.name || `${arr.qty}×${arr.wattsPerPanel}W ${typeLabel}`;

    configs.push({
      arrayId: arr.id,
      label,
      isFixed: isFixedArr,
      isBlanket: isBlanketArr,
      isPortable: isPortableArr,
      wattsCapacity: arrWp,
      totalWp: arrWp,
      tilt,
      azimuth,
      mpptMaxW,
      noct,
      soilingLoss: soiling,
      degradationLoss: degradation,
      weight: arrWp / totalSystemWp,
      isDualPath,
      ctrlRef: ctrl,
    });
  }

  return configs;
}

// ── Fallback single-array config from existingComponents ─────────────────

function fallbackArrayConfig(
  panelWatts: number,
  panelQty: number,
  mpptMaxChargeA: number | null,
  systemVoltage: number,
  locationTilt: number,
  locationAzimuth: number,
  shadeRisk: string = "low",
): ArrayConfig[] {
  const totalWp = panelWatts * panelQty;
  if (totalWp <= 0) return [];

  const soilingMap: Record<string, number> = { high: 0.08, medium: 0.04, low: 0.01 };
  const soiling = soilingMap[shadeRisk] ?? 0.02;

  return [{
    arrayId: "fallback-roof",
    label: `${panelWatts}W × ${panelQty} roof`,
    isFixed: true,
    isBlanket: false,
    isPortable: false,
    wattsCapacity: totalWp,
    totalWp,
    tilt: locationTilt,
    azimuth: locationAzimuth,
    mpptMaxW: mpptMaxChargeA ? mpptMaxChargeA * systemVoltage : null,
    noct: NOCT_DEFAULT,
    soilingLoss: soiling,
    degradationLoss: 0.01, // assume 1% — no age info
    weight: 1.0,
    isDualPath: false,
  }];
}

// ── Per-hour calculation across all arrays ───────────────────────────────

function computeArrayHour(
  config: ArrayConfig,
  ghi: number,
  directRad: number,
  dhi: number,
  sunElevation: number,
  sunAzimuth: number,
  ambientTemp: number,
  systemVoltage: number,
): {
  poa: number;
  cellTemp: number;
  derating: number;
  systemPower: number;
  clippedPower: number;
  clipping: boolean;
  soilingLoss: number;
  tempLoss: number;
  degradationLoss: number;
  controllerResult?: ControllerOutputResult;
} {
  const zenith = 90 - sunElevation;
  const { dni } = extractDniDhi(ghi, directRad, sunElevation);
  const adjustedDhi = Math.max(0, ghi - directRad);

  const poa = calcPOA(ghi, dni, adjustedDhi, zenith, config.tilt, sunAzimuth, config.azimuth);

  // NOCT-based cell temperature using mount-type-adjusted NOCT
  // Formula: T_cell = T_ambient + (NOCT - 20) / 800 * G_poa
  const cellTemp = ambientTemp + (config.noct - 20) / 800 * poa;

  // Temperature derating
  const tempDerating = 1 + TEMP_COEFF * (cellTemp - STANDARD_TEST_TEMP);
  const clampedTempDerating = Math.max(0.5, Math.min(1.05, tempDerating));

  // All losses combined in system efficiency
  // Order: MPPT efficiency × wiring × mismatch × degradation × soiling × temp
  const systemEff = MPPT_EFFICIENCY
    * (1 - WIRING_LOSS)
    * (1 - MISMATCH_LOSS)
    * (1 - config.degradationLoss)
    * (1 - config.soilingLoss)
    * clampedTempDerating;

  const systemPower = config.totalWp * (poa / 1000) * systemEff;

  // ── Dual-path / generic controller logic ──────────────────────────────
  if (config.isDualPath && config.ctrlRef) {
    // Convert panel Watts to MPPT input amps (what the MPPT sees from the panels)
    const pvAmps = systemVoltage > 0 ? systemPower / systemVoltage : 0;

    // Build behavior using the generic engine (no hardcoded DCC50S assumptions)
    const behavior = buildControllerBehavior(
      config.ctrlRef,
      systemVoltage,
      [], // product_logic rules would be loaded async — use ctrl userSettings + defaults
      false, // forecast assumes no driving unless live data says otherwise
    );

    const controllerResult = calculateControllerOutput(pvAmps, behavior, systemVoltage);

    const clippedPower = controllerResult.outputW;
    const clipping = controllerResult.mpptShutdown || (systemPower > controllerResult.mpptA * systemVoltage + 1);

    return {
      poa,
      cellTemp,
      derating: clampedTempDerating,
      systemPower,
      clippedPower,
      clipping,
      soilingLoss: config.soilingLoss,
      tempLoss: 1 - clampedTempDerating,
      degradationLoss: config.degradationLoss,
      controllerResult,
    };
  }

  // ── Standard MPPT clipping ─────────────────────────────────────────
  let clippedPower = systemPower;
  let clipping = false;
  if (config.mpptMaxW !== null && systemPower > config.mpptMaxW) {
    clippedPower = config.mpptMaxW;
    clipping = true;
  }

  return {
    poa,
    cellTemp,
    derating: clampedTempDerating,
    systemPower,
    clippedPower,
    clipping,
    soilingLoss: config.soilingLoss,
    tempLoss: 1 - clampedTempDerating,
    degradationLoss: config.degradationLoss,
  };
}

// ── Main hourly computation ───────────────────────────────────────────────

function computeHourlyProduction(
  forecast: SolarForecastResult,
  arrayConfigs: ArrayConfig[],
  systemVoltage: number,
  lat: number,
  lon: number,
  dailyLoadWh: number,
): { daily: DailySolarSummary[]; hourly: HourlySolarSlot[][] } {
  const dailySummaries: DailySolarSummary[] = [];
  const hourlySlots: HourlySolarSlot[][] = [];

  for (const day of forecast.daily) {
    const hourlyData = forecast.hourlyByDay[day.date] ?? [];
    const slots: HourlySolarSlot[] = [];

    let dayTotalWh = 0;
    let dayTotalAh = 0;
    let peakW = 0;
    let peakHour = 0;
    let sunHours = 0;
    let sunriseHour: number | null = null;
    let sunsetHour: number | null = null;
    let totalCellTemp = 0;
    let cellTempCount = 0;
    let totalTempLoss = 0;

    for (const h of hourlyData) {
      const { elevation, azimuth: sunAz } = calcSunPosition(lat, lon, day.date, h.hour);
      const sunUp = elevation > 0;

      const ghi = h.shortwaveRadiation ?? 0;
      const directRad = (h as Record<string, unknown>).direct_radiation as number ?? 0;
      const diffRad = (h as Record<string, unknown>).diffuse_radiation as number ?? 0;
      const hourlyTemp = (h as Record<string, unknown>).temperature_2m as number | undefined;
      const ambientTemp = hourlyTemp ?? ((day.tempMax ?? 25) + (day.tempMin ?? 15)) / 2;

      let totalClippedW = 0;
      let totalSystemW = 0;
      let weightedPoa = 0;
      let weightedCellTemp = 0;
      let weightedDerating = 0;
      let anyClipping = false;
      let weightedSoilingLoss = 0;
      let weightedTempLoss = 0;
      let weightedDegradation = 0;
      const perArrayResults: {
        arrayId: string;
        label: string;
        isFixed: boolean;
        isBlanket: boolean;
        isPortable: boolean;
        wattsCapacity: number;
        clippedPowerW: number;
      }[] = [];

      if (sunUp && ghi > 0) {
        for (const config of arrayConfigs) {
          const result = computeArrayHour(config, ghi, directRad, diffRad, elevation, sunAz, ambientTemp, systemVoltage);
          totalClippedW += result.clippedPower;
          totalSystemW += result.systemPower;
          weightedPoa += result.poa * config.weight;
          weightedCellTemp += result.cellTemp * config.weight;
          weightedDerating += result.derating * config.weight;
          if (result.clipping) anyClipping = true;
          weightedSoilingLoss += result.soilingLoss * config.weight;
          weightedTempLoss += result.tempLoss * config.weight;
          weightedDegradation += result.degradationLoss * config.weight;
          perArrayResults.push({
            arrayId: config.arrayId,
            label: config.label,
            isFixed: config.isFixed,
            isBlanket: config.isBlanket,
            isPortable: config.isPortable,
            wattsCapacity: config.wattsCapacity,
            clippedPowerW: Math.round(result.clippedPower),
          });
        }

        if (weightedPoa > 0) {
          sunHours += 1;
          if (sunriseHour === null) sunriseHour = h.hour;
          sunsetHour = h.hour;
        }

        totalCellTemp += weightedCellTemp;
        cellTempCount++;
        totalTempLoss += weightedTempLoss;
      }

      const wh = totalClippedW * 1; // 1 hour
      const ah = systemVoltage > 0 ? wh / systemVoltage : 0;

      if (totalSystemW > peakW) {
        peakW = totalSystemW;
        peakHour = h.hour;
      }

      dayTotalWh += wh;
      dayTotalAh += ah;

      slots.push({
        hour: h.hour,
        date: day.date,
        ghi,
        dni: extractDniDhi(ghi, directRad, elevation).dni,
        dhi: diffRad,
        poa: weightedPoa,
        sunElevation: elevation,
        sunAzimuth: sunAz,
        cellTemp: weightedCellTemp || ambientTemp,
        deratingFactor: weightedDerating || 1,
        panelPowerW: arrayConfigs.reduce((s, c) => s + c.totalWp, 0) > 0
          ? totalSystemW / (arrayConfigs.reduce((s, c) => s + c.totalWp, 0) / 1000 * (weightedPoa / 1000 || 1))
          : 0,
        systemPowerW: totalSystemW,
        clippedPowerW: totalClippedW,
        productionWh: wh,
        productionAh: ah,
        mpptClipping: anyClipping,
        sunUp,
        arrayProductions: perArrayResults.map((r) => ({
          ...r,
          productionWh: Math.round(r.clippedPowerW * 1), // 1 hour slot
        })),
        soilingLossPct: weightedSoilingLoss * 100,
        tempLossPct: weightedTempLoss * 100,
        degradationLossPct: weightedDegradation * 100,
      });
    }

    const avgCellTemp = cellTempCount > 0 ? totalCellTemp / cellTempCount : 20;
    const tempLossPct = cellTempCount > 0 ? (totalTempLoss / cellTempCount) * 100 : 0;

    let yieldVsLoad: DailySolarSummary["yieldVsLoad"] = null;
    if (dailyLoadWh > 0) {
      const surplus = dayTotalWh - dailyLoadWh;
      const ratio = dayTotalWh / dailyLoadWh;
      const status: "surplus" | "balanced" | "shortfall" =
        ratio >= 1.2 ? "surplus" : ratio >= 0.85 ? "balanced" : "shortfall";
      yieldVsLoad = { loadWh: dailyLoadWh, surplusWh: surplus, ratio, status };
    }

    const cloud = day.cloudCoverMean ?? 50;
    let conditionLabel = "Unknown";
    let conditionColor = "#94a3b8";
    if (cloud < 20) { conditionLabel = "Sunny"; conditionColor = "#22c55e"; }
    else if (cloud < 40) { conditionLabel = "Mostly Sunny"; conditionColor = "#84cc16"; }
    else if (cloud < 60) { conditionLabel = "Partly Cloudy"; conditionColor = "#eab308"; }
    else if (cloud < 80) { conditionLabel = "Mostly Cloudy"; conditionColor = "#f97316"; }
    else { conditionLabel = "Overcast"; conditionColor = "#ef4444"; }

    dailySummaries.push({
      date: day.date,
      totalWh: Math.round(dayTotalWh),
      totalAh: Math.round(dayTotalAh * 10) / 10,
      peakW: Math.round(peakW),
      peakHour,
      sunHours: Math.round(sunHours * 10) / 10,
      sunriseHour,
      sunsetHour,
      avgCellTemp: Math.round(avgCellTemp * 10) / 10,
      tempDeratingLossPct: Math.round(tempLossPct * 10) / 10,
      cloudCoverMean: Math.round(cloud),
      conditionLabel,
      conditionColor,
      yieldVsLoad,
    });

    hourlySlots.push(slots);
  }

  return { daily: dailySummaries, hourly: hourlySlots };
}

// ── Hook ──────────────────────────────────────────────────────────────────

export function useRigSolarForecast(
  activeRig: OffGridSystem | null,
  locationProfile: LocationProfile | null,
  dailyLoadWh: number,
): SolarForecastState {
  const [forecast, setForecast] = useState<SolarForecastResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFetchedAt, setLastFetchedAt] = useState<number | null>(null);

  // Dashboard blanket angle override — read from localStorage, reacts to angle-changed events
  const [dashboardBlanketAngle, setDashboardBlanketAngle] = useState<number | null>(() => {
    try {
      const stored = localStorage.getItem("offgrid_blanket_state_v1");
      if (!stored) return null;
      const parsed = JSON.parse(stored) as { date: string; deployedAngle?: number };
      if (parsed.date !== new Date().toDateString()) return null;
      return typeof parsed.deployedAngle === "number" ? parsed.deployedAngle : null;
    } catch { return null; }
  });

  useEffect(() => {
    const handler = () => {
      try {
        const stored = localStorage.getItem("offgrid_blanket_state_v1");
        if (!stored) { setDashboardBlanketAngle(null); return; }
        const parsed = JSON.parse(stored) as { date: string; deployedAngle?: number };
        if (parsed.date !== new Date().toDateString()) { setDashboardBlanketAngle(null); return; }
        setDashboardBlanketAngle(typeof parsed.deployedAngle === "number" ? parsed.deployedAngle : null);
      } catch { setDashboardBlanketAngle(null); }
    };
    window.addEventListener("offgrid:blanket-angle-changed", handler);
    return () => window.removeEventListener("offgrid:blanket-angle-changed", handler);
  }, []);

  const lat = locationProfile?.lat ?? null;
  const lon = locationProfile?.lon ?? null;
  const systemVoltage = activeRig?.voltage ?? 12;

  // ── Determine array configs ─────────────────────────────────────────────
  // Priority: atomicInventory arrays → existingComponents panels → nothing
  const arrayConfigs = useMemo(() => {
    const locationTilt = locationProfile?.tilt ?? 15;
    const locationAzimuth = locationProfile?.roofDirection ?? (lat !== null && lat < 0 ? 0 : 180);
    const locationShadeRisk = locationProfile?.shadeRisk ?? "low";

    const ai = (activeRig as Record<string, unknown> | null)?.atomicInventory as AtomicInventory | null | undefined;

    let configs: ArrayConfig[] = [];

    // Use atomicInventory if it has solar arrays
    if (ai?.solarArrays && ai.solarArrays.length > 0) {
      // CRITICAL: filter to ONLY active arrays before passing to physics engine.
      // Arrays with isActive === false are packed away and should NOT contribute.
      const activeOnly: AtomicInventory = {
        ...ai,
        solarArrays: ai.solarArrays.filter((a) => a.isActive !== false),
        // Inactive controller means its linked arrays are also excluded
        chargeControllers: ai.chargeControllers.filter((c) => c.isActive !== false),
      };
      if (activeOnly.solarArrays.length > 0) {
        configs = extractArrayConfigs(activeOnly, systemVoltage, locationTilt, locationAzimuth);
      }
    }

    // Fall back to existingComponents
    if (configs.length === 0) {
      const ec = activeRig ? getEffectiveComponents(activeRig) : null;
      if (ec?.panels && ec.panels.watts > 0) {
        const panelWatts = ec.panels.watts;
        const panelQty = ec.panels.qty ?? 1;
        const mpptMaxChargeA = ec.mppt?.maxChargeA ?? null;
        configs = fallbackArrayConfig(panelWatts, panelQty, mpptMaxChargeA, systemVoltage, locationTilt, locationAzimuth, locationShadeRisk);
      }
    }

    // Sprint C.4: Pre-built rig factory spec fallback.
    if (configs.length === 0) {
      const manufacturerModelId = (activeRig as Record<string, unknown> | null)?.manufacturerModelId as string | null | undefined;
      if (manufacturerModelId) {
        const model = getModelById(manufacturerModelId);
        if (model && model.factory.panelWatts > 0 && model.factory.panelQty > 0) {
          const mpptA = model.factory.mpptMaxChargeA ?? null;
          configs = fallbackArrayConfig(
            model.factory.panelWatts,
            model.factory.panelQty,
            mpptA,
            systemVoltage,
            locationTilt,
            locationAzimuth,
            locationShadeRisk,
          );
        }
      }
    }

    // Dashboard blanket angle override — user manually set the angle they propped at
    if (dashboardBlanketAngle !== null && configs.length > 0) {
      configs = configs.map((c) => {
        if (!c.isBlanket) return c;
        return { ...c, tilt: dashboardBlanketAngle };
      });
    }

    return configs;
  }, [activeRig, locationProfile, systemVoltage, lat, dashboardBlanketAngle]);

  const hasSolar = arrayConfigs.length > 0;
  const totalSystemWp = useMemo(() => arrayConfigs.reduce((s, c) => s + c.totalWp, 0), [arrayConfigs]);

  const fetchForecast = useCallback(async () => {
    // Guard: need lat/lon and actual solar panels configured
    if (lat == null || lon == null || !hasSolar || totalSystemWp <= 0) {
      setForecast(null);
      return;
    }

    // Use primary array's tilt/azimuth for Open-Meteo URL (they don't affect our physics calc)
    const primaryArray = arrayConfigs[0];
    const tilt = primaryArray?.tilt ?? 15;
    const azimuth = primaryArray?.azimuth ?? 180;

    setLoading(true);
    setError(null);

    try {
      const result = await fetchSolarForecastWithTemp(lat, lon, tilt, azimuth);
      setForecast(result);
      setLastFetchedAt(Date.now());
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      // Only log, don't crash — solar forecast is non-critical
      console.warn("[useRigSolarForecast] forecast fetch failed:", msg);
      setError(msg);
      setForecast(null);
    } finally {
      setLoading(false);
    }
  }, [lat, lon, hasSolar, totalSystemWp, arrayConfigs]);

  useEffect(() => {
    fetchForecast();
  }, [fetchForecast]);

  const computed = useMemo(() => {
    if (!forecast || !lat || !lon || !hasSolar || arrayConfigs.length === 0) {
      return { daily: [], hourly: [] };
    }

    try {
      return computeHourlyProduction(forecast, arrayConfigs, systemVoltage, lat, lon, dailyLoadWh);
    } catch (err) {
      // Physics engine failure — return empty rather than crashing the hook
      console.warn("[useRigSolarForecast] computeHourlyProduction failed:", err);
      return { daily: [], hourly: [] };
    }
  }, [forecast, lat, lon, hasSolar, arrayConfigs, systemVoltage, dailyLoadWh]);

  const today = computed.daily[0] ?? null;
  const tomorrow = computed.daily[1] ?? null;
  const next7Days = computed.daily.slice(0, 7);

  return {
    daily: computed.daily,
    hourly: computed.hourly,
    today,
    tomorrow,
    next7Days,
    loading,
    error,
    lastFetchedAt,
  };
}

// ── Extended Open-Meteo fetch with all required hourly fields ───────────

async function fetchSolarForecastWithTemp(
  lat: number,
  lon: number,
  tiltDeg: number,
  azimuthDeg: number,
): Promise<SolarForecastResult> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", lat.toFixed(4));
  url.searchParams.set("longitude", lon.toFixed(4));
  url.searchParams.set("daily", "shortwave_radiation_sum,cloud_cover_mean,temperature_2m_max,temperature_2m_min");
  url.searchParams.set("hourly", "shortwave_radiation,cloud_cover,direct_radiation,diffuse_radiation,temperature_2m");
  url.searchParams.set("forecast_days", "14");
  url.searchParams.set("timezone", "auto");

  const response = await fetch(url.toString());
  if (!response.ok) throw new Error(`Open-Meteo API error: ${response.status}`);
  const raw = await response.json() as Record<string, unknown>;

  const timezone = (raw.timezone as string) ?? "UTC";

  const daily = raw.daily as Record<string, unknown[]> | undefined;
  const dailyTimes = daily?.time as string[] ?? [];
  const dailyGhi = daily?.shortwave_radiation_sum as number[] ?? [];
  const dailyCloud = daily?.cloud_cover_mean as number[] ?? [];
  const dailyTempMax = daily?.temperature_2m_max as (number | null)[] ?? [];
  const dailyTempMin = daily?.temperature_2m_min as (number | null)[] ?? [];

  // Tilt factor for daily estimatedPsh (legacy field — not used by our physics but required by SolarForecastResult)
  let omAzimuth = azimuthDeg - 180;
  if (omAzimuth < -180) omAzimuth += 360;
  if (omAzimuth > 180) omAzimuth -= 360;
  const tiltFactor = computeTiltFactorSimple(Math.abs(lat), tiltDeg, omAzimuth);

  const dailyParsed = dailyTimes.map((date, i) => {
    const ghi = dailyGhi[i] ?? 0;
    const cloud = dailyCloud[i] ?? 0;
    const psh = Math.round(ghi * 0.2778 * tiltFactor * 10) / 10;

    let conditionLabel = "Unknown";
    let conditionColor = "#94a3b8";
    if (cloud < 20) { conditionLabel = "Sunny"; conditionColor = "#22c55e"; }
    else if (cloud < 40) { conditionLabel = "Mostly Sunny"; conditionColor = "#84cc16"; }
    else if (cloud < 60) { conditionLabel = "Partly Cloudy"; conditionColor = "#eab308"; }
    else if (cloud < 80) { conditionLabel = "Mostly Cloudy"; conditionColor = "#f97316"; }
    else { conditionLabel = "Overcast"; conditionColor = "#ef4444"; }

    return {
      date,
      shortwaveRadiationSum: ghi,
      estimatedPsh: psh,
      estimatedYieldWh: 0,
      cloudCoverMean: cloud,
      conditionLabel,
      conditionColor,
      tempMax: dailyTempMax[i] != null ? Math.round(dailyTempMax[i] as number) : null,
      tempMin: dailyTempMin[i] != null ? Math.round(dailyTempMin[i] as number) : null,
      tempUnit: "°C" as const,
    };
  });

  // Hourly
  const hourly = raw.hourly as Record<string, unknown[]> | undefined;
  const hourlyTimes = hourly?.time as string[] ?? [];
  const hourlyRad = hourly?.shortwave_radiation as number[] ?? [];
  const hourlyCloud = hourly?.cloud_cover as number[] ?? [];
  const hourlyDirect = hourly?.direct_radiation as number[] ?? [];
  const hourlyDiffuse = hourly?.diffuse_radiation as number[] ?? [];
  const hourlyTemp = hourly?.temperature_2m as number[] ?? [];

  const hourlyByDay: Record<string, HourlyForecast[]> = {};
  hourlyTimes.forEach((timeStr, i) => {
    const [datePart, timePart] = timeStr.split("T");
    const hour = parseInt(timePart?.split(":")[0] ?? "0", 10);
    if (!hourlyByDay[datePart]) hourlyByDay[datePart] = [];
    hourlyByDay[datePart].push({
      hour,
      shortwaveRadiation: hourlyRad[i] ?? 0,
      cloudCover: hourlyCloud[i] ?? 0,
      direct_radiation: hourlyDirect[i] ?? 0,
      diffuse_radiation: hourlyDiffuse[i] ?? 0,
      temperature_2m: hourlyTemp[i] ?? null,
    } as HourlyForecast);
  });

  return { lat, lon, timezone, daily: dailyParsed, hourlyByDay, fetchedAt: Date.now() };
}

function computeTiltFactorSimple(absLat: number, tiltDeg: number, omAzimuth: number): number {
  const optimalTilt = absLat;
  const tiltDev = Math.abs(tiltDeg - optimalTilt);

  let tiltFactor = 1.0;
  if (tiltDev <= 5) tiltFactor = 1.05;
  else if (tiltDev <= 15) tiltFactor = 1.02;
  else if (tiltDev <= 25) tiltFactor = 0.97;
  else if (tiltDev <= 35) tiltFactor = 0.92;
  else tiltFactor = 0.85;

  const azDev = Math.abs(omAzimuth);
  let azFactor = 1.0;
  if (azDev <= 15) azFactor = 1.0;
  else if (azDev <= 30) azFactor = 0.97;
  else if (azDev <= 60) azFactor = 0.92;
  else if (azDev <= 90) azFactor = 0.85;
  else azFactor = 0.75;

  const latFactor = absLat > 40 ? 1.08 : absLat > 25 ? 1.04 : 1.0;

  return tiltFactor * azFactor * latFactor;
}