/**
 * useRigSizing — Shared sizing math for WizardResultStep and WizardOutcomeStep
 *
 * Centralises the duplicated calculations for:
 *   - Autonomy days (battery days without sun)
 *   - Display solar W (roof-capped)
 *   - Solar adequacy / capacity check
 *   - Display daily Wh (buffered or raw)
 */
import { useMemo } from "react";
import { checkSolarCapacity, computeTripAwareSolarW } from "@/lib/solarCapacity";
import { roundToNearestPracticalW } from "@/components/feature/wizard/loads/LoadDailyBreakdown";

export interface SizingInput {
  batteryAh: number;
  solarW: number;
  dailyWh: number;
  bufferedDailyWh?: number;
  sunHours: number;
}

export interface UseRigSizingResult {
  /** Display daily Wh — uses bufferedDailyWh if available */
  displayDailyWh: number;
  /** Solar W capped to roof capacity */
  displaySolarW: number;
  /** Whether calculated solar exceeds roof capacity */
  solarFitsOnRoof: boolean;
  /** How many watts over the roof limit */
  solarOverByW: number;
  /** Autonomy days from battery (no sun days) */
  autonomyDaysCalc: number;
  /** Trip-aware solar install W (rounded to nearest practical size) */
  solarInstallW: number;
  /** Raw capacity check result for further inspection */
  capacityCheck: ReturnType<typeof checkSolarCapacity>;
}

/**
 * Compute all shared sizing values needed by ResultStep and OutcomeStep.
 */
export function useRigSizing(
  sizingResult: SizingInput,
  systemType: string,
  voltage: number,
  systemEfficiency: number,
  autonomyDays: number,
  tripDays?: number,
): UseRigSizingResult {
  const capacityCheck = useMemo(
    () => checkSolarCapacity(systemType, sizingResult.solarW),
    [systemType, sizingResult.solarW],
  );

  const displaySolarW = capacityCheck.cappedSolarW;
  const solarFitsOnRoof = capacityCheck.fits;
  const solarOverByW = capacityCheck.overByW;

  const displayDailyWh = sizingResult.bufferedDailyWh ?? sizingResult.dailyWh;

  // Days of autonomy from this battery (no-solar survival)
  const autonomyDaysCalc = useMemo(
    () => Math.max(1, Math.floor((sizingResult.batteryAh * voltage * 0.9) / Math.max(displayDailyWh, 1))),
    [sizingResult.batteryAh, voltage, displayDailyWh],
  );

  // Trip-aware install watts — how much panel to physically install
  const solarInstallW = useMemo(() => {
    const raw = tripDays != null
      ? computeTripAwareSolarW(
          displayDailyWh,
          sizingResult.batteryAh,
          voltage,
          sizingResult.sunHours,
          systemEfficiency,
          tripDays,
          autonomyDays,
        )
      : displayDailyWh / (sizingResult.sunHours * systemEfficiency);
    return roundToNearestPracticalW(Math.round(raw));
  }, [displayDailyWh, sizingResult.batteryAh, sizingResult.sunHours, voltage, systemEfficiency, tripDays, autonomyDays]);

  return {
    displayDailyWh,
    displaySolarW,
    solarFitsOnRoof,
    solarOverByW,
    autonomyDaysCalc,
    solarInstallW,
    capacityCheck,
  };
}