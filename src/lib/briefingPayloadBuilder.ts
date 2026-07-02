/**
 * briefingPayloadBuilder — Extracts solar array and forecast data for the morning briefing edge function.
 *
 * Used by LoggedInHero and ConversationalCheckIn to enrich the payload with:
 * - Per-array configuration (name, watts, mount type, tilt, azimuth, type tags)
 * - Tomorrow's hourly sun/cloud forecast
 * - Fixed roof panel daily production estimate (for roof sufficiency check)
 */

import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import type { AtomicInventory, AtomicSolarArray } from "@/lib/atomicComponents";
import { mountTypeToTempRise } from "@/lib/atomicComponents";

export interface BriefingArrayData {
  name: string;
  watts: number;
  mountType: string;
  tilt: number | null;
  azimuth: number | null;
  isFixed: boolean;
  isPortable: boolean;
  isBlanket: boolean;
}

export interface BriefingHourlySlot {
  hour: number;
  sunElevation: number;
  sunAzimuth: number;
  cloudCover: number;
  poa: number;
  productionWh: number;
}

export interface BriefingSolarEnrichment {
  solarArrays: BriefingArrayData[];
  tomorrowHourly: BriefingHourlySlot[];
  fixedRoofDailyWh: number;
}

// ── Helpers ───────────────────────────────────────────────────────────────

function toRad(deg: number): number { return (deg * Math.PI) / 180; }
function toDeg(rad: number): number { return (rad * 180) / Math.PI; }

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

function calcSunPosition(lat: number, date: Date, hour: number): { elevation: number; azimuth: number } {
  const dayOfYear = getDayOfYear(date);
  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));
  const B = toRad((360 / 365) * (dayOfYear - 81));
  const eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const solarNoonHour = 12 - eot / 60;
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

function cloudCoverEstimate(hour: number, avgSunHours: number): number {
  // Simple heuristic: early morning and late afternoon more likely cloudy
  const hourFactor = hour < 7 || hour > 18 ? 1.5 : hour < 9 || hour > 16 ? 1.2 : 1.0;
  // avgSunHours 4-5 = fairly sunny, 2-3 = cloudy
  const baseCloud = avgSunHours >= 5 ? 25 : avgSunHours >= 4 ? 40 : avgSunHours >= 3 ? 60 : 75;
  return Math.min(100, Math.round(baseCloud * hourFactor));
}

function estimatePoaForArray(
  ghi: number,
  sunElevation: number,
  sunAzimuth: number,
  arrayTilt: number,
  arrayAzimuth: number,
): number {
  if (sunElevation <= 0 || ghi <= 0) return 0;
  const zenith = 90 - sunElevation;
  const zRad = toRad(zenith);
  const tRad = toRad(arrayTilt);
  const saRad = toRad(sunAzimuth);
  const paRad = toRad(arrayAzimuth);

  const cosTheta = Math.cos(zRad) * Math.cos(tRad) + Math.sin(zRad) * Math.sin(tRad) * Math.cos(saRad - paRad);
  const cosZenith = Math.max(0.087, Math.cos(zRad));
  const Rb = Math.max(0, cosTheta) / cosZenith;
  const Rd = (1 + Math.cos(tRad)) / 2;
  const Rr = (1 - Math.cos(tRad)) / 2 * 0.2;

  return ghi * (0.6 * Rb + 0.3 * Rd + 0.1 * Rr);
}

function estimateHourlyGhi(hour: number, avgSunHours: number): number {
  if (hour < 5 || hour > 20) return 0;
  // Peak GHI around noon, based on avg sun hours
  const peakGhi = avgSunHours >= 6 ? 900 : avgSunHours >= 5 ? 750 : avgSunHours >= 4 ? 600 : avgSunHours >= 3 ? 450 : 250;
  const hourOffset = Math.abs(hour - 12);
  const factor = Math.max(0, 1 - (hourOffset / 7) ** 1.5);
  return Math.round(peakGhi * factor);
}

// ── Extract array data from rig ───────────────────────────────────────────

function extractArrays(
  inv: AtomicInventory,
): BriefingArrayData[] {
  return inv.solarArrays
    .filter((a) => a.isActive !== false)
    .map((a) => {
      const mt = a.mountType ?? "standoff-brackets";
      const isPortable = mt === "portable-ground";
      const isBlanket = mt === "blanket-ground" || mt === "blanket-propped";
      const isFixed = !isPortable && !isBlanket;

      return {
        name: a.name || `${a.brand} ${a.model}`,
        watts: a.wattsPerPanel * a.qty,
        mountType: mt,
        tilt: a.tiltAngle ?? (isPortable || isBlanket ? 0 : null),
        azimuth: a.azimuth ?? null,
        isFixed,
        isPortable,
        isBlanket,
      };
    });
}

// ── Build hourly forecast from location data ──────────────────────────────

function buildHourlyForecast(
  lat: number,
  avgSunHours: number,
  arrays: BriefingArrayData[],
): BriefingHourlySlot[] {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dateStr = tomorrow.toISOString().split("T")[0];

  const slots: BriefingHourlySlot[] = [];

  for (let hour = 5; hour <= 20; hour++) {
    const { elevation, azimuth } = calcSunPosition(lat, tomorrow, hour);
    if (elevation <= 0) continue;

    const ghi = estimateHourlyGhi(hour, avgSunHours);
    const cloud = cloudCoverEstimate(hour, avgSunHours);

    // Average POA across all arrays
    let totalPoa = 0;
    let arrayCount = 0;
    for (const arr of arrays) {
      const tilt = arr.tilt ?? Math.abs(lat);
      const az = arr.azimuth ?? (lat >= 0 ? 180 : 0);
      totalPoa += estimatePoaForArray(ghi, elevation, azimuth, tilt, az);
      arrayCount++;
    }
    const avgPoa = arrayCount > 0 ? totalPoa / arrayCount : ghi;

    // Approximate production using simple derating
    const totalWp = arrays.reduce((s, a) => s + a.watts, 0);
    const derating = 0.7; // combined: temp + wiring + mismatch + soiling
    const productionWh = totalWp * (avgPoa / 1000) * derating;

    slots.push({
      hour,
      sunElevation: Math.round(elevation),
      sunAzimuth: Math.round(azimuth),
      cloudCover: Math.round(cloud),
      poa: Math.round(avgPoa),
      productionWh: Math.round(productionWh),
    });
  }

  return slots;
}

function estimateFixedRoofDailyWh(
  arrays: BriefingArrayData[],
  lat: number,
  avgSunHours: number,
): number {
  const fixedArrays = arrays.filter((a) => a.isFixed);
  if (fixedArrays.length === 0) return 0;

  const totalFixedWp = fixedArrays.reduce((s, a) => s + a.watts, 0);
  // Simple daily estimate: Wp × sun hours × 0.7 derating
  return Math.round(totalFixedWp * avgSunHours * 0.7);
}

// ─── Main export ──────────────────────────────────────────────────────────

export function buildBriefingSolarEnrichment(
  system: OffGridSystem | null,
  locationProfile: LocationProfile | null,
  dailyLoadWh: number,
): BriefingSolarEnrichment | null {
  if (!system || !locationProfile) return null;

  const lat = locationProfile.lat ?? locationProfile.latitude ?? null;
  if (lat == null) return null;

  const avgSunHours = locationProfile.avgSunHours ?? 5;

  // Extract arrays from atomicInventory
  const ai = (system as Record<string, unknown>).atomicInventory as AtomicInventory | null | undefined;
  if (!ai?.solarArrays || ai.solarArrays.length === 0) return null;

  const arrays = extractArrays(ai);
  if (arrays.length === 0) return null;

  const tomorrowHourly = buildHourlyForecast(lat, avgSunHours, arrays);
  const fixedRoofDailyWh = estimateFixedRoofDailyWh(arrays, lat, avgSunHours);

  return {
    solarArrays: arrays,
    tomorrowHourly,
    fixedRoofDailyWh,
  };
}