/**
 * useMetricSnapshots — weekly metric snapshots for trend tracking
 *
 * Stores point-in-time metrics so we can show:
 *   "28% adoption (was 22% last week, +6%)"
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface MetricSnapshot {
  id: string;
  week_start: string;
  metric_name: string;
  metric_value: number;
  metric_unit?: string;
  sample_size?: number;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export function useMetricSnapshots(metricName?: string, weeks = 12) {
  const [snapshots, setSnapshots] = useState<MetricSnapshot[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSnapshots = useCallback(async () => {
    setLoading(true);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - weeks * 7);

    let query = supabase
      .from("platform_metric_snapshots")
      .select("*")
      .gte("week_start", weekAgo.toISOString().split("T")[0])
      .order("week_start", { ascending: true });

    if (metricName) {
      query = query.eq("metric_name", metricName);
    }

    const { data, error } = await query;
    if (error) console.error("useMetricSnapshots error:", error);
    setSnapshots(data ?? []);
    setLoading(false);
  }, [metricName, weeks]);

  useEffect(() => {
    fetchSnapshots();
  }, [fetchSnapshots]);

  const recordSnapshot = useCallback(async (
    name: string,
    value: number,
    unit?: string,
    sampleSize?: number,
    meta?: Record<string, unknown>
  ): Promise<boolean> => {
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - weekStart.getDay()); // Sunday
    const weekStr = weekStart.toISOString().split("T")[0];

    const { error } = await supabase
      .from("platform_metric_snapshots")
      .upsert({
        week_start: weekStr,
        metric_name: name,
        metric_value: value,
        metric_unit: unit,
        sample_size: sampleSize,
        metadata: meta,
      }, { onConflict: "week_start,metric_name" });

    if (error) {
      console.error("recordSnapshot error:", error);
      return false;
    }
    await fetchSnapshots();
    return true;
  }, [fetchSnapshots]);

  // Get trend for a specific metric
  const getTrend = useCallback((name: string) => {
    const data = snapshots.filter((s) => s.metric_name === name);
    if (data.length < 2) return { current: data[0]?.metric_value ?? 0, previous: 0, delta: 0, deltaPct: 0, direction: "stable" as const };
    const current = data[data.length - 1].metric_value;
    const previous = data[data.length - 2].metric_value;
    const delta = current - previous;
    const deltaPct = previous !== 0 ? Math.round((delta / previous) * 100) : 0;
    return {
      current,
      previous,
      delta,
      deltaPct,
      direction: delta > 0.01 ? "up" as const : delta < -0.01 ? "down" as const : "stable" as const,
    };
  }, [snapshots]);

  // Get sparkline data for a metric
  const getSparkline = useCallback((name: string): number[] => {
    return snapshots
      .filter((s) => s.metric_name === name)
      .map((s) => s.metric_value);
  }, [snapshots]);

  return {
    snapshots,
    loading,
    fetchSnapshots,
    recordSnapshot,
    getTrend,
    getSparkline,
  };
}