// ── Trip Journal Engine ────────────────────────────────────────────────────
// Handles check-ins, predicted vs actual comparisons, and accuracy tracking.

import { supabase } from "@/lib/supabase";
import type { OffGridSystem } from "@/lib/systemData";

export interface TripJournalEntry {
  id: string;
  trip_id: string;
  stop_id: string | null;
  user_id: string;
  entry_date: string;
  actual_soc_arrive: number | null;
  actual_soc_depart: number | null;
  predicted_soc_depart: number | null;
  actual_yield_wh: number | null;
  predicted_yield_wh: number | null;
  actual_cloud_cover: number | null;
  actual_rain: boolean;
  notes: string | null;
  mood: string | null;
  source: "manual" | "monitoring";
  created_at: string;
}

export interface StopPrediction {
  stopId: string;
  stopName: string;
  predictedSocDepart: number;
  predictedYieldWh: number;
  predictedCloudCover: number | null;
}

export interface StopActual {
  stopId: string;
  actualSocDepart: number | null;
  actualYieldWh: number | null;
  actualCloudCover: number | null;
  actualRain: boolean;
  notes: string | null;
  mood: string | null;
  source: string;
}

export interface StopAccuracy {
  stopId: string;
  stopName: string;
  socAccuracy: number | null; // 0-100, 100 = perfect prediction
  yieldAccuracy: number | null; // 0-100
  weatherAccuracy: number | null; // 0-100
  predictedSocDepart: number;
  actualSocDepart: number | null;
  predictedYieldWh: number;
  actualYieldWh: number | null;
  notes: string | null;
  mood: string | null;
  source: string;
}

export interface TripAccuracySummary {
  overallSocAccuracy: number | null;
  overallYieldAccuracy: number | null;
  overallWeatherAccuracy: number | null;
  stopsWithData: number;
  totalStops: number;
  bestPrediction: StopAccuracy | null;
  worstPrediction: StopAccuracy | null;
  trend: "over-predicting" | "under-predicting" | "on-target" | null;
  avgActualYield: number | null;
  avgPredictedYield: number | null;
}

// ── Save a journal entry ─────────────────────────────────────────────────────

export async function saveJournalEntry(
  tripId: string,
  stopId: string | null,
  data: {
    actualSocArrive?: number;
    actualSocDepart?: number;
    predictedSocDepart?: number;
    actualYieldWh?: number;
    predictedYieldWh?: number;
    actualCloudCover?: number;
    actualRain?: boolean;
    notes?: string;
    mood?: string;
    source?: "manual" | "monitoring";
  }
): Promise<TripJournalEntry | null> {
  const { data: result, error } = await supabase
    .from("trip_journal_entries")
    .insert({
      trip_id: tripId,
      stop_id: stopId,
      actual_soc_arrive: data.actualSocArrive ?? null,
      actual_soc_depart: data.actualSocDepart ?? null,
      predicted_soc_depart: data.predictedSocDepart ?? null,
      actual_yield_wh: data.actualYieldWh ?? null,
      predicted_yield_wh: data.predictedYieldWh ?? null,
      actual_cloud_cover: data.actualCloudCover ?? null,
      actual_rain: data.actualRain ?? false,
      notes: data.notes ?? null,
      mood: data.mood ?? null,
      source: data.source ?? "manual",
    })
    .select()
    .maybeSingle();

  if (error) {
    console.error("saveJournalEntry error:", error);
    return null;
  }
  return result as TripJournalEntry;
}

// ── Load journal entries for a trip ──────────────────────────────────────────

export async function loadJournalEntries(tripId: string): Promise<TripJournalEntry[]> {
  const { data, error } = await supabase
    .from("trip_journal_entries")
    .select("*")
    .eq("trip_id", tripId)
    .order("entry_date", { ascending: true });

  if (error) {
    console.error("loadJournalEntries error:", error);
    return [];
  }
  return (data ?? []) as TripJournalEntry[];
}

// ── Get latest monitoring reading for auto-fill ──────────────────────────────

export async function getLatestMonitoringReading(
  systemId: string
): Promise<{ soc: number | null; yieldWh: number | null; voltage: number | null } | null> {
  const { data, error } = await supabase
    .from("monitoring_readings")
    .select("soc_percent, daily_yield_wh, battery_voltage")
    .eq("system_id", systemId)
    .order("recorded_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return {
    soc: data.soc_percent as number | null,
    yieldWh: data.daily_yield_wh as number | null,
    voltage: data.battery_voltage as number | null,
  };
}

// ── Calculate accuracy for a single stop ─────────────────────────────────────

function calculateStopAccuracy(
  prediction: StopPrediction,
  actual: StopActual
): StopAccuracy {
  // SOC accuracy: how close was predicted vs actual depart SOC
  let socAccuracy: number | null = null;
  if (actual.actualSocDepart != null && prediction.predictedSocDepart != null) {
    const diff = Math.abs(prediction.predictedSocDepart - actual.actualSocDepart);
    socAccuracy = Math.max(0, Math.round(100 - diff * 2)); // 5% diff = 90% accuracy
  }

  // Yield accuracy: how close was predicted vs actual yield
  let yieldAccuracy: number | null = null;
  if (actual.actualYieldWh != null && prediction.predictedYieldWh != null && prediction.predictedYieldWh > 0) {
    const ratio = actual.actualYieldWh / prediction.predictedYieldWh;
    // Perfect = 1.0, accuracy drops as ratio deviates
    yieldAccuracy = Math.max(0, Math.round(100 - Math.abs(1 - ratio) * 100));
  }

  // Weather accuracy: did we predict cloud cover correctly?
  let weatherAccuracy: number | null = null;
  if (actual.actualCloudCover != null && prediction.predictedCloudCover != null) {
    const diff = Math.abs(prediction.predictedCloudCover - actual.actualCloudCover);
    weatherAccuracy = Math.max(0, Math.round(100 - diff));
  }

  return {
    stopId: prediction.stopId,
    stopName: prediction.stopName,
    socAccuracy,
    yieldAccuracy,
    weatherAccuracy,
    predictedSocDepart: prediction.predictedSocDepart,
    actualSocDepart: actual.actualSocDepart,
    predictedYieldWh: prediction.predictedYieldWh,
    actualYieldWh: actual.actualYieldWh,
    notes: actual.notes,
    mood: actual.mood,
    source: actual.source,
  };
}

// ── Build predictions from viability result ──────────────────────────────────

export function buildPredictionsFromViability(
  viabilityResult: { stops: Array<{ stopId: string; stopName: string; endingSocPct: number; dailySolarYieldWh: number; forecastCloudCover: number | null }> }
): StopPrediction[] {
  return viabilityResult.stops.map((s) => ({
    stopId: s.stopId,
    stopName: s.stopName,
    predictedSocDepart: s.endingSocPct,
    predictedYieldWh: s.dailySolarYieldWh,
    predictedCloudCover: s.forecastCloudCover,
  }));
}

// ── Compare all stops ────────────────────────────────────────────────────────

export function comparePredictionsVsActuals(
  predictions: StopPrediction[],
  journalEntries: TripJournalEntry[]
): StopAccuracy[] {
  return predictions.map((pred) => {
    const entry = journalEntries.find((e) => e.stop_id === pred.stopId);
    if (!entry) {
      return {
        stopId: pred.stopId,
        stopName: pred.stopName,
        socAccuracy: null,
        yieldAccuracy: null,
        weatherAccuracy: null,
        predictedSocDepart: pred.predictedSocDepart,
        actualSocDepart: null,
        predictedYieldWh: pred.predictedYieldWh,
        actualYieldWh: null,
        notes: null,
        mood: null,
        source: "none",
      };
    }

    return calculateStopAccuracy(pred, {
      stopId: pred.stopId,
      actualSocDepart: entry.actual_soc_depart,
      actualYieldWh: entry.actual_yield_wh,
      actualCloudCover: entry.actual_cloud_cover,
      actualRain: entry.actual_rain,
      notes: entry.notes,
      mood: entry.mood,
      source: entry.source,
    });
  });
}

// ── Trip-level accuracy summary ──────────────────────────────────────────────

export function calculateTripAccuracySummary(
  stopAccuracies: StopAccuracy[]
): TripAccuracySummary {
  const withData = stopAccuracies.filter((s) => s.actualSocDepart != null || s.actualYieldWh != null);

  if (withData.length === 0) {
    return {
      overallSocAccuracy: null,
      overallYieldAccuracy: null,
      overallWeatherAccuracy: null,
      stopsWithData: 0,
      totalStops: stopAccuracies.length,
      bestPrediction: null,
      worstPrediction: null,
      trend: null,
      avgActualYield: null,
      avgPredictedYield: null,
    };
  }

  const socAccuracies = withData.map((s) => s.socAccuracy).filter((a): a is number => a != null);
  const yieldAccuracies = withData.map((s) => s.yieldAccuracy).filter((a): a is number => a != null);
  const weatherAccuracies = withData.map((s) => s.weatherAccuracy).filter((a): a is number => a != null);

  const avgSoc = socAccuracies.length > 0 ? Math.round(socAccuracies.reduce((a, b) => a + b, 0) / socAccuracies.length) : null;
  const avgYield = yieldAccuracies.length > 0 ? Math.round(yieldAccuracies.reduce((a, b) => a + b, 0) / yieldAccuracies.length) : null;
  const avgWeather = weatherAccuracies.length > 0 ? Math.round(weatherAccuracies.reduce((a, b) => a + b, 0) / weatherAccuracies.length) : null;

  // Best and worst predictions (by combined accuracy)
  const scored = withData.map((s) => ({
    ...s,
    combined: (s.socAccuracy ?? 50) + (s.yieldAccuracy ?? 50) + (s.weatherAccuracy ?? 50),
  }));
  const best = scored.reduce((b, s) => (s.combined > b.combined ? s : b), scored[0]);
  const worst = scored.reduce((w, s) => (s.combined < w.combined ? s : w), scored[0]);

  // Trend: are we consistently over or under predicting?
  const yieldDiffs = withData
    .filter((s) => s.actualYieldWh != null && s.predictedYieldWh > 0)
    .map((s) => (s.actualYieldWh! - s.predictedYieldWh) / s.predictedYieldWh);

  const avgDiff = yieldDiffs.length > 0 ? yieldDiffs.reduce((a, b) => a + b, 0) / yieldDiffs.length : 0;
  const trend = Math.abs(avgDiff) < 0.1 ? "on-target" : avgDiff > 0 ? "under-predicting" : "over-predicting";

  const actualYields = withData.map((s) => s.actualYieldWh).filter((y): y is number => y != null);
  const predictedYields = withData.map((s) => s.predictedYieldWh);

  return {
    overallSocAccuracy: avgSoc,
    overallYieldAccuracy: avgYield,
    overallWeatherAccuracy: avgWeather,
    stopsWithData: withData.length,
    totalStops: stopAccuracies.length,
    bestPrediction: best,
    worstPrediction: worst,
    trend,
    avgActualYield: actualYields.length > 0 ? Math.round(actualYields.reduce((a, b) => a + b, 0) / actualYields.length) : null,
    avgPredictedYield: predictedYields.length > 0 ? Math.round(predictedYields.reduce((a, b) => a + b, 0) / predictedYields.length) : null,
  };
}

// ── Auto-fill from monitoring ─────────────────────────────────────────────────

export async function autoFillFromMonitoring(
  tripId: string,
  stopId: string | null,
  systemId: string,
  predictedSocDepart: number,
  predictedYieldWh: number,
  predictedCloudCover: number | null
): Promise<TripJournalEntry | null> {
  const reading = await getLatestMonitoringReading(systemId);
  if (!reading || reading.soc == null) return null;

  return saveJournalEntry(tripId, stopId, {
    actualSocDepart: reading.soc,
    predictedSocDepart,
    actualYieldWh: reading.yieldWh ?? undefined,
    predictedYieldWh,
    actualCloudCover: predictedCloudCover ?? undefined,
    source: "monitoring",
  });
}

// ── Get journal entry for a specific stop ────────────────────────────────────

export async function getJournalEntryForStop(
  tripId: string,
  stopId: string
): Promise<TripJournalEntry | null> {
  const { data, error } = await supabase
    .from("trip_journal_entries")
    .select("*")
    .eq("trip_id", tripId)
    .eq("stop_id", stopId)
    .maybeSingle();

  if (error) {
    console.error("getJournalEntryForStop error:", error);
    return null;
  }
  return data as TripJournalEntry | null;
}