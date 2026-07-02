import type { Season } from "@/hooks/useSeasonalProfile";

export type TripScenario = "weekend" | "week" | "fulltime";

export interface SimulationDay {
  day: number;
  soc: number;
  solarWh: number;
  loadWh: number;
  driveWh: number;
  chargeWh: number;
  netWh: number;
  isRainy: boolean;
}

export interface SimulationResult {
  trajectory: SimulationDay[];
  lowestSoc: number;
  finalSoc: number;
  selfSufficient: boolean;
  netWhPerDay: number;
  surplusPerDay: number;
  deficitPerDay: number;
  driveChargeWh: number;
}

export interface DayDriveBlock {
  total: number;
}

export interface DayDrive {
  [day: number]: DayDriveBlock;
}

export const SCENARIO_META: Record<TripScenario, { label: string; days: number; icon: string }> = {
  weekend: { label: "Weekend", days: 2, icon: "ri-calendar-2-line" },
  week: { label: "Week", days: 7, icon: "ri-calendar-event-line" },
  fulltime: { label: "Full-time", days: 14, icon: "ri-home-3-line" },
};

export const SEASON_META: Record<Season, { label: string; colorVar: string; bgVar: string; icon: string }> = {
  summer: { label: "Summer", colorVar: "var(--color-season-summer)", bgVar: "var(--color-season-summer-10)", icon: "ri-sun-line" },
  autumn: { label: "Autumn", colorVar: "var(--color-season-autumn)", bgVar: "var(--color-season-autumn-10)", icon: "ri-leaf-line" },
  winter: { label: "Winter", colorVar: "var(--color-season-winter)", bgVar: "var(--color-season-winter-10)", icon: "ri-snowflake-line" },
  spring: { label: "Spring", colorVar: "var(--color-season-spring)", bgVar: "var(--color-season-spring-10)", icon: "ri-flower-line" },
};

export const RAINY_OPTIONS: Record<TripScenario, number[]> = {
  weekend: [0, 1, 2],
  week: [0, 1, 2, 3, 4],
  fulltime: [0, 1, 2, 3, 4, 5],
};

/**
 * Run a day-by-day SoC simulation using a "sources-first" battery model.
 *
 * Sources-first logic:
 * 1. Generation (solar + drive) powers loads directly first.
 * 2. Excess generation goes to the battery, up to remaining capacity.
 * 3. If battery is full, excess generation is simply not stored.
 * 4. If generation < load, battery discharges to cover the gap.
 * 5. Charge efficiency applied: only ~95% of excess energy is stored (LiFePO4).
 *
 * Backward compatible: old callers pass (…, driveWhPerDay, days, rainyDaysCount, rainyStartIndex, startingSoC).
 * New callers pass (…, dayDrive, days, noSolarDays, startingSoC, driveWhPerHour).
 *
 * When driveSource is a DayDrive object, the total hours per day are used to compute both
 * reduced solar (driving blocks a portion of the daylight window) and drive charge (Wh from alternator).
 *
 * Solar model: 12-hour daylight window (06:00–18:00). Driving during the day reduces
 * solar proportionally to total hours / 12.
 * Total solar for a day = solarWh * max(0, 1 - totalHours / 12).
 *
 * @param fixedSolarWh — Solar from roof-mounted (non-portable) arrays only.
 *   When portable panels exist, they are treated as stowed during driving hours.
 *   When omitted, all solar is treated as roof-mounted (backward compatible).
 * @param chargeEfficiency — Battery charge efficiency (default 0.95 for LiFePO4).
 *   AGM/GEL typically ~0.85.
 */
export function simulateTrip(
  usableWh: number,
  demandWh: number,
  solarWh: number,
  driveSource: number | ((dayIndex: number) => number) | DayDrive,
  days: number,
  noSolarDays: Set<number> | number[] | number = new Set(),
  startingSoC?: number,
  _legacyArg8?: number,
  driveWhPerHour?: number,
  fixedSolarWh?: number,
  chargeEfficiency = 0.95,
): SimulationResult {
  // ── Normalize noSolarDays ──
  let noSolarSet: Set<number>;
  if (typeof noSolarDays === "number") {
    noSolarSet = new Set();
    for (let i = 1; i <= noSolarDays; i++) noSolarSet.add(i);
  } else if (Array.isArray(noSolarDays)) {
    noSolarSet = new Set(noSolarDays);
  } else {
    noSolarSet = noSolarDays;
  }

  // ── Backward compat: old callers passed startingSoC as 8th arg ──
  const effectiveSoC =
    (startingSoC !== undefined && !Number.isNaN(startingSoC))
      ? startingSoC
      : (_legacyArg8 !== undefined && !Number.isNaN(_legacyArg8))
        ? _legacyArg8
        : 100;

  // Determine drive mode
  const isDayDrive = driveSource !== null && typeof driveSource === "object" && !Array.isArray(driveSource);
  const dayDrive = isDayDrive ? (driveSource as DayDrive) : null;
  const getDriveLegacy = typeof driveSource === "function" ? driveSource : () => (typeof driveSource === "number" ? driveSource : 0);

  const trajectory: SimulationDay[] = [];
  const initSoC = Math.min(100, Math.max(10, effectiveSoC));
  trajectory.push({ day: 0, soc: initSoC, solarWh: 0, loadWh: 0, driveWh: 0, chargeWh: 0, netWh: 0, isRainy: false });
  let currentSoc = initSoC;
  let lowestSoc = initSoC;

  for (let d = 0; d < days; d++) {
    const dayNum = d + 1;
    const isNoSolar = noSolarSet.has(dayNum);

    let daySolar: number;
    let dayDriveWh: number;

    if (dayDrive) {
      const block = dayDrive[dayNum] ?? { total: 0 };
      const totalHours = Math.max(0, Math.min(12, block.total ?? 0));
      const dayDriveHours = totalHours;

      dayDriveWh = dayDriveHours * (driveWhPerHour ?? 0);

      if (fixedSolarWh !== undefined && fixedSolarWh < solarWh - 1) {
        // Roof panels: always collecting, even while driving — no reduction.
        const roofDaySolar = fixedSolarWh;
        // Portable panels: stowed during driving hours.
        // Daylight window = 12 hours (6am–6pm). Driving X hours means (12-X) hours of deployment.
        const portableSolarWh = solarWh - fixedSolarWh;
        const portableDaySolar = portableSolarWh * Math.max(0, 1 - dayDriveHours / 12);
        daySolar = isNoSolar ? 0 : roofDaySolar + portableDaySolar;
      } else {
        // Backward compat: no portable/roof split provided — treat all solar
        // as roof-mounted and apply the legacy solarFactor reduction.
        const solarFactor = Math.max(0, 1 - totalHours / 12);
        daySolar = isNoSolar ? 0 : solarWh * solarFactor;
      }
    } else {
      daySolar = isNoSolar ? 0 : solarWh;
      dayDriveWh = getDriveLegacy(d);
    }

    const totalGeneration = daySolar + dayDriveWh;

    if (usableWh <= 0) {
      trajectory.push({
        day: dayNum,
        soc: 0,
        solarWh: Math.round(daySolar),
        loadWh: demandWh,
        driveWh: Math.round(dayDriveWh),
        chargeWh: 0,
        netWh: 0,
        isRainy: isNoSolar,
      });
      continue;
    }

    // ── Sources-first battery model ──
    // 1. Sources power loads directly
    const excessGeneration = Math.max(0, totalGeneration - demandWh);
    const unmetLoad = Math.max(0, demandWh - totalGeneration);

    // 2. Battery accepts excess up to remaining capacity, with charge efficiency
    const energyNeededToFill = (100 - currentSoc) / 100 * usableWh;
    const chargeWh = Math.min(excessGeneration * chargeEfficiency, energyNeededToFill);

    // 3. Battery discharges to cover unmet load
    const dischargeWh = unmetLoad;

    // 4. Net energy change in the battery
    const actualNetWh = chargeWh - dischargeWh;
    const rawSoc = currentSoc + (actualNetWh / usableWh) * 100;
    const clampedSoc = Math.max(0, Math.min(100, rawSoc));

    trajectory.push({
      day: dayNum,
      soc: Math.round(rawSoc * 10) / 10,
      solarWh: Math.round(daySolar),
      loadWh: demandWh,
      driveWh: Math.round(dayDriveWh),
      chargeWh: Math.round(chargeWh),
      netWh: Math.round(actualNetWh),
      isRainy: isNoSolar,
    });
    currentSoc = clampedSoc;
    lowestSoc = Math.min(lowestSoc, clampedSoc);
  }

  const rawFinalSoc = trajectory.length > 0 ? trajectory[trajectory.length - 1].soc : 100;
  const finalSoc = Math.max(0, rawFinalSoc);
  const selfSufficient = finalSoc > 0 && lowestSoc > 0;

  const totalNet = trajectory.reduce((sum, d) => sum + d.netWh, 0);
  const netWhPerDay = Math.round(totalNet / days);
  const surplusPerDay = netWhPerDay > 0 ? netWhPerDay : 0;
  const deficitPerDay = netWhPerDay < 0 ? Math.round(Math.abs(netWhPerDay)) : 0;

  const totalDriveWh = trajectory.reduce((sum, d) => sum + d.driveWh, 0);
  const driveChargeWh = Math.round(totalDriveWh / days);

  return {
    trajectory,
    lowestSoc: Math.round(lowestSoc * 10) / 10,
    finalSoc: Math.round(Math.max(0, rawFinalSoc) * 10) / 10,
    selfSufficient,
    netWhPerDay,
    surplusPerDay,
    deficitPerDay,
    driveChargeWh,
  };
}