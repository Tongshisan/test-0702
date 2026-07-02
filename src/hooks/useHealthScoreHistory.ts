/**
 * useHealthScoreHistory
 *
 * Reads and writes health score snapshots for a given system.
 * Writes a new snapshot at most once per day (deduped by date).
 * Returns last 30 days of history for trend display.
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface HealthScoreSnapshot {
  id: string;
  score: number;
  grade: string;
  recordedAt: string;
}

interface UseHealthScoreHistoryResult {
  history: HealthScoreSnapshot[];
  loading: boolean;
  trend: "up" | "down" | "flat" | null;
  delta: number | null;
}

export function useHealthScoreHistory(
  systemId: string | null,
  currentScore: number | null,
  currentGrade: string | null,
): UseHealthScoreHistoryResult {
  const [history, setHistory] = useState<HealthScoreSnapshot[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchHistory = useCallback(async () => {
    if (!systemId) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;

    setLoading(true);
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { data } = await supabase
      .from("health_score_history")
      .select("id, score, grade, recorded_at")
      .eq("system_id", systemId)
      .eq("user_id", session.user.id)
      .gte("recorded_at", thirtyDaysAgo)
      .order("recorded_at", { ascending: true });

    if (data) {
      setHistory(data.map((r) => ({
        id: r.id as string,
        score: r.score as number,
        grade: r.grade as string,
        recordedAt: r.recorded_at as string,
      })));
    }
    setLoading(false);
  }, [systemId]);

  // Write today's snapshot if not already written
  const writeSnapshot = useCallback(async () => {
    if (!systemId || currentScore === null || currentGrade === null) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return;

    const todayStr = new Date().toISOString().split("T")[0];
    const startOfDay = `${todayStr}T00:00:00.000Z`;
    const endOfDay = `${todayStr}T23:59:59.999Z`;

    // Check if we already wrote today
    const { data: existing } = await supabase
      .from("health_score_history")
      .select("id")
      .eq("system_id", systemId)
      .eq("user_id", session.user.id)
      .gte("recorded_at", startOfDay)
      .lte("recorded_at", endOfDay)
      .maybeSingle();

    if (existing) return; // already written today

    await supabase.from("health_score_history").insert({
      user_id: session.user.id,
      system_id: systemId,
      score: currentScore,
      grade: currentGrade,
    });

    // Refresh history after writing
    await fetchHistory();
  }, [systemId, currentScore, currentGrade, fetchHistory]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  useEffect(() => {
    if (currentScore !== null && currentGrade !== null) {
      writeSnapshot();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [systemId, currentScore]);

  // Compute trend from last 7 days vs previous 7 days
  const trend: "up" | "down" | "flat" | null = (() => {
    if (history.length < 2) return null;
    const recent = history.slice(-7);
    const older = history.slice(-14, -7);
    if (recent.length === 0 || older.length === 0) {
      const first = history[0].score;
      const last = history[history.length - 1].score;
      if (last > first + 2) return "up";
      if (last < first - 2) return "down";
      return "flat";
    }
    const recentAvg = recent.reduce((s, h) => s + h.score, 0) / recent.length;
    const olderAvg = older.reduce((s, h) => s + h.score, 0) / older.length;
    if (recentAvg > olderAvg + 2) return "up";
    if (recentAvg < olderAvg - 2) return "down";
    return "flat";
  })();

  const delta: number | null = history.length >= 2
    ? history[history.length - 1].score - history[0].score
    : null;

  return { history, loading, trend, delta };
}
