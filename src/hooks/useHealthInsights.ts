/**
 * useHealthInsights — CRUD for platform_health_insights table
 *
 * Persist insights with status tracking:
 *   new → in_progress → fixed → verified → dismissed / snoozed
 */

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

export interface HealthInsight {
  id: string;
  insight_id: string;
  title: string;
  description: string;
  severity: "critical" | "warning" | "info" | "positive";
  category: "issues" | "competitive" | "tables" | "performance" | "security";
  metric?: string;
  action: string;
  command: string;
  effort: "small" | "medium" | "large";
  status: "new" | "in_progress" | "fixed" | "verified" | "dismissed" | "snoozed";
  snoozed_until?: string;
  dismiss_reason?: string;
  roi_estimate?: string;
  causal_chain?: { symptom: string; root_cause: string; fix: string };
  ab_test_suggestion?: string;
  assigned_to?: string;
  started_at?: string;
  completed_at?: string;
  before_metric?: Record<string, number>;
  after_metric?: Record<string, number>;
  created_at: string;
  updated_at: string;
}

export interface InsightFilters {
  status?: HealthInsight["status"][];
  severity?: HealthInsight["severity"][];
  category?: HealthInsight["category"][];
}

export function useHealthInsights(filters?: InsightFilters) {
  const [insights, setInsights] = useState<HealthInsight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchInsights = useCallback(async () => {
    setLoading(true);
    try {
      let query = supabase
        .from("platform_health_insights")
        .select("*")
        .order("created_at", { ascending: false });

      if (filters?.status?.length) {
        query = query.in("status", filters.status);
      }
      if (filters?.severity?.length) {
        query = query.in("severity", filters.severity);
      }
      if (filters?.category?.length) {
        query = query.in("category", filters.category);
      }

      const { data, error: err } = await query;
      if (err) throw err;
      setInsights(data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [filters?.status?.join(","), filters?.severity?.join(","), filters?.category?.join(",")]);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  const createInsight = useCallback(async (
    insight: Omit<HealthInsight, "id" | "created_at" | "updated_at">
  ): Promise<HealthInsight | null> => {
    const { data, error: err } = await supabase
      .from("platform_health_insights")
      .insert({
        insight_id: insight.insight_id,
        title: insight.title,
        description: insight.description,
        severity: insight.severity,
        category: insight.category,
        metric: insight.metric,
        action: insight.action,
        command: insight.command,
        effort: insight.effort,
        status: insight.status,
        roi_estimate: insight.roi_estimate,
        causal_chain: insight.causal_chain,
        ab_test_suggestion: insight.ab_test_suggestion,
      })
      .select()
      .single();

    if (err) {
      setError(err.message);
      return null;
    }
    await fetchInsights();
    return data;
  }, [fetchInsights]);

  const updateStatus = useCallback(async (
    id: string,
    status: HealthInsight["status"],
    extra?: { dismiss_reason?: string; snoozed_until?: string; assigned_to?: string }
  ): Promise<boolean> => {
    const updates: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
    if (status === "in_progress") updates.started_at = new Date().toISOString();
    if (status === "fixed" || status === "verified") updates.completed_at = new Date().toISOString();
    if (status === "dismissed" && extra?.dismiss_reason) updates.dismiss_reason = extra.dismiss_reason;
    if (status === "snoozed" && extra?.snoozed_until) updates.snoozed_until = extra.snoozed_until;
    if (extra?.assigned_to) updates.assigned_to = extra.assigned_to;

    const { error: err } = await supabase
      .from("platform_health_insights")
      .update(updates)
      .eq("id", id);

    if (err) {
      setError(err.message);
      return false;
    }
    await fetchInsights();
    return true;
  }, [fetchInsights]);

  const saveBeforeAfter = useCallback(async (
    id: string,
    before: Record<string, number>,
    after: Record<string, number>
  ): Promise<boolean> => {
    const { error: err } = await supabase
      .from("platform_health_insights")
      .update({ before_metric: before, after_metric: after, updated_at: new Date().toISOString() })
      .eq("id", id);

    if (err) {
      setError(err.message);
      return false;
    }
    await fetchInsights();
    return true;
  }, [fetchInsights]);

  const deleteInsight = useCallback(async (id: string): Promise<boolean> => {
    const { error: err } = await supabase.from("platform_health_insights").delete().eq("id", id);
    if (err) {
      setError(err.message);
      return false;
    }
    await fetchInsights();
    return true;
  }, [fetchInsights]);

  const activeCount = insights.filter((i) => i.status === "new" || i.status === "in_progress").length;
  const criticalCount = insights.filter((i) => i.severity === "critical" && i.status !== "dismissed" && i.status !== "verified").length;

  return {
    insights,
    loading,
    error,
    activeCount,
    criticalCount,
    fetchInsights,
    createInsight,
    updateStatus,
    saveBeforeAfter,
    deleteInsight,
  };
}