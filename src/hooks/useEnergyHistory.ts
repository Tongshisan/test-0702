import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

export interface EnergyDailyRecord {
  id: string;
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

export interface EnergyHistorySummary {
  todaySolarWh: number;
  todayAlternatorWh: number;
  todayShoreWh: number;
  todayTotalChargeWh: number;
  weekSolarWh: number;
  weekAlternatorWh: number;
  weekShoreWh: number;
  weekTotalChargeWh: number;
  weekMinSoc: number | null;
  weekMaxSoc: number | null;
  weekMinVoltage: number | null;
  weekMaxVoltage: number | null;
  weekNetAh: number | null;
  weekPeakChargeA: number | null;
  weekPeakDischargeA: number | null;
  weekCycleCount: number | null;
  weekTempMinC: number | null;
  weekTempMaxC: number | null;
  records: EnergyDailyRecord[];
  isFetching: boolean;
}

export interface UseEnergyHistoryReturn {
  summary: EnergyHistorySummary;
  records: EnergyDailyRecord[];
  isLoading: boolean;
  isFetching: boolean;
  fetchError: string | null;
  /** Currently selected time range in days */
  daysBack: number;
  /** Effective display days — capped to progressive milestones based on actual data */
  effectiveDaysBack: number;
  /** Change the time range (reloads data) */
  setDaysBack: (days: number) => void;
  /** Trigger a Renogy history fetch for the current system */
  fetchHistory: (connectionId: string, year?: number, month?: number) => Promise<void>;
  /** Trigger a multi-month backfill */
  backfillHistory: (connectionId: string, monthsBack: number) => Promise<void>;
  /** Backfill progress */
  backfillProgress: { completed: number; total: number } | null;
  /** Whether there are more months available to backfill */
  hasMoreHistory: boolean;
  /** Reload stored records from DB */
  reload: () => Promise<void>;
  /** Auto-backfill from existing monitoring_readings */
  backfillFromReadings: (systemId: string) => Promise<void>;
}

// Progressive milestones: cap display days to nearest step below actual data count
const PROGRESSIVE_MILESTONES: Record<number, number[]> = {
  30: [14, 21, 30],
  90: [14, 21, 30, 45, 60, 90],
};

function computeEffectiveDays(daysRequested: number, actualDistinctDays: number): number {
  const milestones = PROGRESSIVE_MILESTONES[daysRequested];
  if (!milestones) return Math.min(daysRequested, Math.max(actualDistinctDays, 7));

  // Walk milestones from low to high, return the largest milestone that is <= actual data
  let effective = milestones[0];
  for (const m of milestones) {
    if (actualDistinctDays >= m) effective = m;
  }
  return effective;
}

export function useEnergyHistory(systemId: string): UseEnergyHistoryReturn {
  const { user, authReady } = useAuth();
  const [records, setRecords] = useState<EnergyDailyRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [daysBack, setDaysBack] = useState(7);
  const [effectiveDaysBack, setEffectiveDaysBack] = useState(7);
  const [backfillProgress, setBackfillProgress] = useState<{ completed: number; total: number } | null>(null);
  const [hasMoreHistory, setHasMoreHistory] = useState(false);
  const lastFetchRef = useRef<number>(0);

  const summary = computeSummary(records, isFetching);

  const reload = useCallback(async () => {
    if (!user || !authReady || !systemId) return;
    setIsLoading(true);
    try {
      const now = new Date();
      const startDate = new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000);
      const dateStr = startDate.toISOString().split("T")[0];

      const { data } = await supabase
        .from("monitoring_energy_daily")
        .select("*")
        .eq("user_id", user.id)
        .eq("system_id", systemId)
        .gte("date", dateStr)
        .order("date", { ascending: true });

      if (data) {
        setRecords(data as EnergyDailyRecord[]);
        // Compute progressive effective days
        const distinctDays = new Set(data.map((r: EnergyDailyRecord) => r.date)).size;
        setEffectiveDaysBack(computeEffectiveDays(daysBack, distinctDays));
      } else {
        setRecords([]);
      }
    } catch (e) {
      console.error("useEnergyHistory reload:", e);
    } finally {
      setIsLoading(false);
    }
  }, [user, authReady, systemId, daysBack]);

  const fetchHistory = useCallback(async (connectionId: string, year?: number, month?: number) => {
    if (!user || !authReady) return;
    if (Date.now() - lastFetchRef.current < 60 * 1000) return;
    lastFetchRef.current = Date.now();

    setIsFetching(true);
    setFetchError(null);
    setBackfillProgress(null);
    try {
      const { data, error } = await supabase.functions.invoke("fetch-monitoring-history", {
        body: {
          connection_id: connectionId,
          system_id: systemId,
          year,
          month,
        },
      });

      if (error) {
        setFetchError(error.message);
      }
      // Reload from DB after fetch
      await reload();
      if (data?.has_more) {
        setHasMoreHistory(true);
      }
    } catch (e) {
      setFetchError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setIsFetching(false);
    }
  }, [user, authReady, systemId, reload]);

  const backfillHistory = useCallback(async (connectionId: string, monthsBack: number) => {
    if (!user || !authReady) return;
    if (Date.now() - lastFetchRef.current < 5 * 1000) return;
    lastFetchRef.current = Date.now();

    setIsFetching(true);
    setFetchError(null);
    setBackfillProgress({ completed: 0, total: monthsBack });
    setHasMoreHistory(false);

    try {
      let continuationToken: string | null = null;
      let totalCompleted = 0;

      do {
        const { data, error } = await supabase.functions.invoke("fetch-monitoring-history", {
          body: {
            connection_id: connectionId,
            system_id: systemId,
            months_back: monthsBack,
            continuation_token: continuationToken,
          },
        });

        if (error) {
          setFetchError(error.message);
          break;
        }

        if (data?.completed_months) {
          totalCompleted += data.completed_months;
          setBackfillProgress({ completed: totalCompleted, total: monthsBack });
        }

        continuationToken = data?.continuation_token ?? null;
        setHasMoreHistory(data?.has_more ?? false);
      } while (continuationToken);

      await reload();
    } catch (e) {
      setFetchError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setIsFetching(false);
      setBackfillProgress(null);
    }
  }, [user, authReady, systemId, reload]);

  // Auto-backfill from existing monitoring_readings (cumulative delta method)
  const backfillFromReadings = useCallback(async (sid: string) => {
    if (!user || !authReady) return;
    setIsFetching(true);
    setFetchError(null);
    try {
      const { data, error } = await supabase.functions.invoke("backfill-energy-daily", {
        body: { system_id: sid, user_id: user.id },
      });
      if (error) setFetchError(error.message);
      // Reload after backfill
      await reload();
    } catch (e) {
      setFetchError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setIsFetching(false);
    }
  }, [user, authReady, reload]);

  // Initial load + reload when daysBack changes
  useEffect(() => {
    if (!user || !authReady || !systemId) return;
    reload();
  }, [user, authReady, systemId, reload]);

  return {
    summary,
    records,
    isLoading,
    isFetching,
    fetchError,
    daysBack,
    effectiveDaysBack,
    setDaysBack,
    fetchHistory,
    backfillHistory,
    backfillProgress,
    hasMoreHistory,
    reload,
    backfillFromReadings,
  };
}

function computeSummary(records: EnergyDailyRecord[], isFetching: boolean): EnergyHistorySummary {
  const today = new Date().toISOString().split("T")[0];
  const todayRec = records.find((r) => r.date === today);

  let weekSolarWh = 0;
  let weekAlternatorWh = 0;
  let weekShoreWh = 0;
  let weekMinSoc: number | null = null;
  let weekMaxSoc: number | null = null;
  let weekMinVoltage: number | null = null;
  let weekMaxVoltage: number | null = null;
  let weekNetAh = 0;
  let weekPeakChargeA: number | null = null;
  let weekPeakDischargeA: number | null = null;
  let weekCycleCount: number | null = null;
  let weekTempMinC: number | null = null;
  let weekTempMaxC: number | null = null;

  for (const r of records) {
    weekSolarWh += r.solar_yield_wh;
    weekAlternatorWh += r.alternator_charge_wh;
    weekShoreWh += r.shore_charge_wh;
    if (r.min_soc != null && (weekMinSoc == null || r.min_soc < weekMinSoc)) weekMinSoc = r.min_soc;
    if (r.max_soc != null && (weekMaxSoc == null || r.max_soc > weekMaxSoc)) weekMaxSoc = r.max_soc;
    if (r.min_voltage != null && (weekMinVoltage == null || r.min_voltage < weekMinVoltage)) weekMinVoltage = r.min_voltage;
    if (r.max_voltage != null && (weekMaxVoltage == null || r.max_voltage > weekMaxVoltage)) weekMaxVoltage = r.max_voltage;
    if (r.net_ah != null) weekNetAh += r.net_ah;
    if (r.peak_charge_a != null && (weekPeakChargeA == null || r.peak_charge_a > weekPeakChargeA)) weekPeakChargeA = r.peak_charge_a;
    if (r.peak_discharge_a != null && (weekPeakDischargeA == null || r.peak_discharge_a > weekPeakDischargeA)) weekPeakDischargeA = r.peak_discharge_a;
    if (r.cycle_count != null && (weekCycleCount == null || r.cycle_count > weekCycleCount)) weekCycleCount = r.cycle_count;
    if (r.battery_temp_min_c != null && (weekTempMinC == null || r.battery_temp_min_c < weekTempMinC)) weekTempMinC = r.battery_temp_min_c;
    if (r.battery_temp_max_c != null && (weekTempMaxC == null || r.battery_temp_max_c > weekTempMaxC)) weekTempMaxC = r.battery_temp_max_c;
  }

  const weekTotalChargeWh = weekSolarWh + weekAlternatorWh + weekShoreWh;

  return {
    todaySolarWh: todayRec?.solar_yield_wh ?? 0,
    todayAlternatorWh: todayRec?.alternator_charge_wh ?? 0,
    todayShoreWh: todayRec?.shore_charge_wh ?? 0,
    todayTotalChargeWh: todayRec
      ? todayRec.solar_yield_wh + todayRec.alternator_charge_wh + todayRec.shore_charge_wh
      : 0,
    weekSolarWh,
    weekAlternatorWh,
    weekShoreWh,
    weekTotalChargeWh,
    weekMinSoc,
    weekMaxSoc,
    weekMinVoltage,
    weekMaxVoltage,
    weekNetAh: Math.round(weekNetAh * 100) / 100,
    weekPeakChargeA,
    weekPeakDischargeA,
    weekCycleCount,
    weekTempMinC,
    weekTempMaxC,
    records,
    isFetching,
  };
}