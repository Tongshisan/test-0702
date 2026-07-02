/**
 * useStandbyDetector — Live monitoring standby mode auto-detector
 *
 * Reads recent monitoring_readings from Supabase and detects whether
 * the rig is exhibiting standby-like power consumption patterns:
 *   - AC load near zero (inverter off)
 *   - DC load very low (only always-on loads: fridge, router, BMS)
 *   - Battery drain rate very slow
 *   - Pattern is STABLE (not fluctuating from someone actively using loads)
 *
 * Returns:
 *   - isStandbyDetected: boolean (true if pattern matches standby)
 *   - confidence: "high" | "medium" | "low"
 *   - detectedAt: ISO string when detection first occurred
 *   - avgAcW / avgDcW / avgTotalW: average load over the detection window
 *   - suggestion: human-readable string explaining what was detected
 *
 * This hook is read-only — it NEVER automatically activates standby mode.
 * It surfaces a suggestion that the user can choose to act on.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

// ── Thresholds ────────────────────────────────────────────────────────────────

/** AC load below this = inverter is probably off */
const STANDBY_AC_THRESHOLD_W = 15;

/** Total system draw below this = standby-like (fridge + router + BMS + parasitic) */
const STANDBY_TOTAL_THRESHOLD_W = 60;

/** Minimum number of readings needed before making a detection call */
const MIN_READINGS = 3;

/** How many hours of readings to look back */
const LOOKBACK_HOURS = 4;

/** Standard deviation threshold for "stable" pattern (not actively using loads) */
const STABILITY_THRESHOLD_W = 25;

// ── Types ─────────────────────────────────────────────────────────────────────

export type StandbyConfidence = "high" | "medium" | "low";

export interface StandbyDetectionResult {
  /** Whether the detection algorithm thinks the rig is in standby */
  isStandbyDetected: boolean;
  /** Confidence level of the detection */
  confidence: StandbyConfidence;
  /** ISO timestamp when this detection was computed */
  detectedAt: string;
  /** Average AC load over the detection window */
  avgAcW: number;
  /** Average DC load over the detection window */
  avgDcW: number;
  /** Average total system load */
  avgTotalW: number;
  /** Load standard deviation — low = stable/standby pattern */
  loadStdDev: number;
  /** Number of readings used for detection */
  readingCount: number;
  /** Human-readable explanation */
  suggestion: string;
  /** Hours of data analysed */
  hoursAnalysed: number;
}

export interface UseStandbyDetectorReturn {
  /** Detection result, null if not enough data yet */
  detection: StandbyDetectionResult | null;
  /** Whether the detector is currently loading data */
  isLoading: boolean;
  /** Error message if detection failed */
  error: string | null;
  /** Manually re-run detection */
  refresh: () => Promise<void>;
  /** Whether monitoring is connected at all (false = can't detect anything) */
  hasMonitoring: boolean;
}

// ── Statistics helpers ────────────────────────────────────────────────────────

function mean(arr: number[]): number {
  if (arr.length === 0) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stdDev(arr: number[]): number {
  if (arr.length < 2) return 0;
  const avg = mean(arr);
  const variance = arr.reduce((s, v) => s + Math.pow(v - avg, 2), 0) / (arr.length - 1);
  return Math.sqrt(variance);
}

// ── Main hook ─────────────────────────────────────────────────────────────────

export function useStandbyDetector(systemId: string | null | undefined): UseStandbyDetectorReturn {
  const { user, authReady } = useAuth();
  const [detection, setDetection] = useState<StandbyDetectionResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMonitoring, setHasMonitoring] = useState(false);
  const lastRunRef = useRef<number>(0);

  const runDetection = useCallback(async () => {
    if (!user || !authReady || !systemId) return;

    // Rate-limit: don't run more than once per 5 minutes
    if (Date.now() - lastRunRef.current < 5 * 60 * 1000) return;
    lastRunRef.current = Date.now();

    setIsLoading(true);
    setError(null);

    try {
      // First check if there's an active monitoring connection
      const { data: connections } = await supabase
        .from("monitoring_connections")
        .select("id, is_active")
        .eq("user_id", user.id)
        .eq("system_id", systemId)
        .eq("is_active", true)
        .limit(1);

      if (!connections || connections.length === 0) {
        setHasMonitoring(false);
        setDetection(null);
        return;
      }

      setHasMonitoring(true);

      // Fetch recent readings from the last LOOKBACK_HOURS hours
      const since = new Date(Date.now() - LOOKBACK_HOURS * 60 * 60 * 1000).toISOString();
      const { data: readings, error: readErr } = await supabase
        .from("monitoring_readings")
        .select("soc_percent, battery_power_w, pv_power_w, ac_load_w, dc_load_w, recorded_at")
        .eq("user_id", user.id)
        .eq("system_id", systemId)
        .gte("recorded_at", since)
        .order("recorded_at", { ascending: false })
        .limit(48); // ~4h of 5-minute intervals

      if (readErr) {
        setError(`Detection query failed: ${readErr.message}`);
        return;
      }

      if (!readings || readings.length < MIN_READINGS) {
        // Not enough data yet — clear detection
        setDetection(null);
        return;
      }

      // Compute actual hours analysed
      const newestTs = new Date(readings[0].recorded_at as string).getTime();
      const oldestTs = new Date(readings[readings.length - 1].recorded_at as string).getTime();
      const hoursAnalysed = Math.round(((newestTs - oldestTs) / (1000 * 60 * 60)) * 10) / 10;

      // Extract load values, handling nulls
      const acLoads = readings.map((r) => Math.max(0, (r.ac_load_w as number | null) ?? 0));
      const dcLoads = readings.map((r) => Math.max(0, (r.dc_load_w as number | null) ?? 0));
      const pvPowers = readings.map((r) => Math.max(0, (r.pv_power_w as number | null) ?? 0));
      const batPowers = readings.map((r) => (r.battery_power_w as number | null) ?? 0);

      // Total system draw per reading: DC + AC (or infer from solar/battery balance)
      const totalLoads = readings.map((r, i) => {
        const ac = acLoads[i];
        const dc = dcLoads[i];
        if (ac > 0 || dc > 0) return ac + dc;
        // Infer from power balance: pvW - batW (when discharging, batW is negative)
        const pv = pvPowers[i];
        const bat = batPowers[i];
        const inferred = Math.max(0, pv - bat);
        return inferred;
      });

      const avgAcW = Math.round(mean(acLoads));
      const avgDcW = Math.round(mean(dcLoads));
      const avgTotalW = Math.round(mean(totalLoads));
      const loadStdDev = Math.round(stdDev(totalLoads));

      // ── Detection logic ───────────────────────────────────────────────────
      // Criteria for standby detection:
      // 1. AC average is very low (inverter likely off)
      // 2. Total draw is below the standby threshold
      // 3. Pattern is stable (low standard deviation — not actively using loads)
      const acIsLow = avgAcW <= STANDBY_AC_THRESHOLD_W;
      const totalIsLow = avgTotalW <= STANDBY_TOTAL_THRESHOLD_W;
      const patternIsStable = loadStdDev <= STABILITY_THRESHOLD_W;

      let isStandbyDetected = false;
      let confidence: StandbyConfidence = "low";
      let suggestion = "";

      if (acIsLow && totalIsLow && patternIsStable) {
        isStandbyDetected = true;

        // Confidence tiers
        if (avgAcW <= 5 && avgTotalW <= 35 && loadStdDev <= 15) {
          confidence = "high";
          suggestion = `Your rig has been drawing only ~${avgTotalW}W avg for the past ${hoursAnalysed}h with the inverter off — this looks like standby mode. Want to activate standby mode to see accurate battery autonomy?`;
        } else if (avgAcW <= 10 && avgTotalW <= 50) {
          confidence = "medium";
          suggestion = `Your rig's power draw (~${avgTotalW}W avg) has been low for ${hoursAnalysed}h. Are you in standby? Activating standby mode will give you more accurate autonomy estimates.`;
        } else {
          confidence = "low";
          suggestion = `Your rig's consumption looks low (~${avgTotalW}W over ${hoursAnalysed}h). You might be in standby mode — if so, activate it to see correct battery runtime.`;
        }
      } else {
        // Not standby — give a descriptive non-detection
        suggestion = `Rig looks actively in use: ~${avgTotalW}W avg load, AC draw ~${avgAcW}W over ${hoursAnalysed}h.`;
      }

      setDetection({
        isStandbyDetected,
        confidence,
        detectedAt: new Date().toISOString(),
        avgAcW,
        avgDcW,
        avgTotalW,
        loadStdDev,
        readingCount: readings.length,
        suggestion,
        hoursAnalysed,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Standby detection failed");
    } finally {
      setIsLoading(false);
    }
  }, [user, authReady, systemId]);

  // Run once on mount, then every 10 minutes
  useEffect(() => {
    if (!user || !authReady || !systemId) return;
    runDetection();
    const interval = setInterval(runDetection, 10 * 60 * 1000);
    return () => clearInterval(interval);
  }, [user, authReady, systemId, runDetection]);

  return {
    detection,
    isLoading,
    error,
    refresh: runDetection,
    hasMonitoring,
  };
}