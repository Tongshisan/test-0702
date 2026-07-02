import { fetchSolarForecast, type SolarForecastResult } from "@/lib/solarApi";
import { getEffectiveSystemEfficiency } from "@/lib/solarRuntime";
import type { OffGridSystem } from "@/lib/systemData";

export interface SolarSlot {
  slot: number;        // 0-47, each 30 min
  hour: number;        // 0-23
  ghiWm2: number;      // Global Horizontal Irradiance (W/m²)
  solarWh: number;     // Estimated solar energy generated (Wh)
  sunUp: boolean;      // Is sun above horizon?
  sunElevation: number;
}

export interface SolarDayResult {
  slots: SolarSlot[];          // 48 slots
  totalDayWh: number;
  peakHourW: number;
  sunriseSlot: number;
  sunsetSlot: number;
  forecast: SolarForecastResult | null;
}

// SYSTEM_EFFICIENCY: removed hardcoded constant — now uses per-rig efficiency
// from getEffectiveSystemEfficiency() which accounts for MPPT type, panel age,
// soiling, and wiring losses.

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** ... rest of geometry functions unchanged ... */
function calcTiltFactor(lat: number, tiltDeg: number): number {
  const optimalTilt = Math.abs(lat);
  const error = Math.abs(tiltDeg - optimalTilt);
  return clamp(1.05 - (error / 90) * 0.5, 0.5, 1.15);
}

function calcAzimuthFactor(lat: number, azimuthDeg: number): number {
  const optimalAz = lat >= 0 ? 180 : 0;
  const error = Math.abs(azimuthDeg - optimalAz);
  const normalizedError = Math.min(error, 360 - error);
  return clamp(1.0 - (normalizedError / 180) * 0.4, 0.6, 1.0);
}

function calcSunElevationSimple(lat: number, dayOfYear: number, hour: number): number {
  const declination = 23.45 * Math.sin(toRad((360 / 365) * (dayOfYear - 81)));
  const hourAngle = 15 * (hour - 12);
  const latRad = toRad(lat);
  const decRad = toRad(declination);
  const haRad = toRad(hourAngle);
  const sinEl = Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  return toRad(Math.asin(clamp(sinEl, -1, 1))) * (180 / Math.PI);
}

function getDayOfYear(date: Date): number {
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.floor((date.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

/**
 * Fetch today's solar production for a rig.
 * Uses per-rig system efficiency instead of a hardcoded 0.92.
 */
export async function fetchTodaySolarProduction(
  lat: number | null,
  lon: number | null,
  panelWatts: number,
  panelQty: number,
  tiltDeg: number,
  azimuthDeg: number,
  system?: OffGridSystem | null,
): Promise<SolarDayResult> {
  // Fallback: no location data
  if (lat == null || lon == null) {
    return buildFallbackSlots(panelWatts, panelQty, system);
  }

  try {
    const forecast = await fetchSolarForecast(lat, lon, tiltDeg, azimuthDeg);
    const today = new Date().toISOString().split("T")[0];
    const hourlyData = forecast.hourlyByDay[today] ?? [];

    // If no hourly data for today, try tomorrow (forecast might start tomorrow)
    const effectiveHourly = hourlyData.length > 0
      ? hourlyData
      : forecast.hourlyByDay[getTomorrowStr()] ?? [];

    if (effectiveHourly.length === 0) {
      return buildFallbackSlots(panelWatts, panelQty, system);
    }

    const totalPanelW = panelWatts * panelQty;
    const tiltFactor = calcTiltFactor(lat, tiltDeg);
    const azFactor = calcAzimuthFactor(lat, azimuthDeg);
    // Phase 4 fix: per-rig system efficiency instead of hardcoded 0.92
    const effFactors = getEffectiveSystemEfficiency(system ?? null);
    const systemEff = effFactors.combined;
    const combinedFactor = tiltFactor * azFactor * systemEff;

    const dayOfYear = getDayOfYear(new Date());
    let sunriseSlot = 48;
    let sunsetSlot = 0;
    let peakHourW = 0;
    let totalDayWh = 0;

    const slots: SolarSlot[] = [];

    for (let hour = 0; hour < 24; hour++) {
      const hData = effectiveHourly.find((h) => h.hour === hour);
      const ghi = hData?.shortwaveRadiation ?? 0;
      const sunElevation = calcSunElevationSimple(lat, dayOfYear, hour);
      const sunUp = sunElevation > 0;

      // Solar power in Watts at this hour
      const solarPowerW = sunUp ? (ghi / 1000) * totalPanelW * combinedFactor : 0;
      if (solarPowerW > peakHourW) peakHourW = solarPowerW;

      // Two 30-min slots per hour
      const slotWh = solarPowerW * 0.5; // Wh per 30 min at this power level

      slots.push({ slot: hour * 2, hour, ghiWm2: ghi, solarWh: slotWh, sunUp, sunElevation });
      slots.push({ slot: hour * 2 + 1, hour, ghiWm2: ghi, solarWh: slotWh, sunUp, sunElevation });

      if (sunUp) {
        if (hour * 2 < sunriseSlot) sunriseSlot = hour * 2;
        if (hour * 2 + 1 > sunsetSlot) sunsetSlot = hour * 2 + 1;
        totalDayWh += slotWh * 2; // two slots per hour
      }
    }

    return { slots, totalDayWh, peakHourW, sunriseSlot, sunsetSlot, forecast };
  } catch (err) {
    console.warn("[solarCalc] forecast fetch failed, using fallback:", err);
    return buildFallbackSlots(panelWatts, panelQty, system);
  }
}

function getTomorrowStr(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().split("T")[0];
}

/**
 * Fallback when no weather data: assume 5 PSH, sunrise ~6AM, sunset ~6PM.
 * Uses per-rig system efficiency from solarRuntime.
 */
function buildFallbackSlots(panelWatts: number, panelQty: number, system?: OffGridSystem | null): SolarDayResult {
  const totalPanelW = panelWatts * panelQty;
  const effFactors = getEffectiveSystemEfficiency(system ?? null);
  const systemEff = effFactors.combined;
  const totalDayWh = totalPanelW * 5 * systemEff; // 5 PSH default
  const avgSlotWh = totalDayWh / 24; // spread over daylight hours (approx)
  const sunriseSlot = 12; // 6 AM
  const sunsetSlot = 36; // 6 PM

  const slots: SolarSlot[] = Array.from({ length: 48 }, (_, slot) => {
    const hour = Math.floor(slot / 2);
    const sunUp = slot >= sunriseSlot && slot <= sunsetSlot;
    return {
      slot,
      hour,
      ghiWm2: sunUp ? 500 : 0,
      solarWh: sunUp ? avgSlotWh * 0.5 : 0,
      sunUp,
      sunElevation: sunUp ? 30 : -10,
    };
  });

  return { slots, totalDayWh, peakHourW: totalPanelW * 0.6, sunriseSlot, sunsetSlot, forecast: null };
}

// ... rest of file unchanged (computeSoCWithSolar, computePowerAndSolar, findSolarSurplusSlots, getSolarSummary)
// ── Compute battery SoC curve using real solar slot data + scheduled loads ─────────────────────────────────────────────────────────────────────
export function computeSoCWithSolar(
  scheduledLoads: Array<{ scheduledStartHour: number; scheduledDurationHours: number; watts: number; qty: number }>,
  solarSlots: SolarSlot[],
  system: {
    batteryAh: number;
    batteryQty: number;
    chemistry: string;
    voltage: number;
    initialSocPct: number;
  }
): number[] {
  const totalAh = system.batteryAh * system.batteryQty;
  const usablePercent = system.chemistry === "lifepo4" ? 0.9 : 0.5;
  const usableAh = totalAh * usablePercent;
  const usableWh = usableAh * system.voltage;

  let socWh = usableWh * (system.initialSocPct / 100);
  const maxSoc = usableWh;

  return solarSlots.map((slot, idx) => {
    const h = slot.slot * 0.5; // actual hour
    const activeLoads = scheduledLoads.filter((l) => {
      const end = l.scheduledStartHour + l.scheduledDurationHours;
      return h >= l.scheduledStartHour && h < end;
    });
    const drawW = activeLoads.reduce((sum, l) => sum + l.watts * l.qty, 0);
    const drawWh = drawW * 0.5; // 30-min slot
    const solarWh = slot.solarWh;

    socWh = Math.min(maxSoc, socWh - drawWh + solarWh);
    socWh = Math.max(0, socWh);
    return (socWh / usableWh) * 100;
  });
}

export function computePowerAndSolar(
  scheduledLoads: Array<{ scheduledStartHour: number; scheduledDurationHours: number; watts: number; qty: number }>,
  solarSlots: SolarSlot[]
): { totalPower: number[]; solarPower: number[] } {
  const totalPower = new Array(48).fill(0);
  const solarPower = solarSlots.map((s) => s.solarWh * 2); // convert Wh/30min back to W equivalent for display

  for (const load of scheduledLoads) {
    const startSlot = Math.round(load.scheduledStartHour * 2);
    const endSlot = Math.round((load.scheduledStartHour + load.scheduledDurationHours) * 2);
    for (let i = startSlot; i < endSlot && i < 48; i++) {
      totalPower[i] += load.watts * load.qty;
    }
  }

  return { totalPower, solarPower };
}

export function findSolarSurplusSlots(
  totalPower: number[],
  solarPower: number[]
): number[] {
  return totalPower.map((draw, i) => draw < solarPower[i] ? i : -1).filter((i) => i >= 0);
}

export function getSolarSummary(result: SolarDayResult): string {
  const { totalDayWh, peakHourW, sunriseSlot, sunsetSlot } = result;
  const sunriseH = Math.floor(sunriseSlot / 2);
  const sunsetH = Math.floor(sunsetSlot / 2);
  const sunriseM = (sunriseSlot % 2) * 30;
  const sunsetM = (sunsetSlot % 2) * 30;
  const fmt = (h: number, m: number) =>
    `${h % 12 === 0 ? 12 : h % 12}:${m.toString().padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;

  if (totalDayWh >= 1000) {
    return `${(totalDayWh / 1000).toFixed(1)} kWh today · Peak ${Math.round(peakHourW)}W · Sun ${fmt(sunriseH, sunriseM)}–${fmt(sunsetH, sunsetM)}`;
  }
  return `${Math.round(totalDayWh)} Wh today · Peak ${Math.round(peakHourW)}W · Sun ${fmt(sunriseH, sunriseM)}–${fmt(sunsetH, sunsetM)}`;
}