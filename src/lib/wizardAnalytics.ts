/**
 * wizardAnalytics.ts — Track every step of the wizard for insights
 *
 * Sprint 7: Analytics & telemetry for the rig conversation wizard.
 * Events are sent to Supabase for aggregation.
 */

import { supabase } from "@/lib/supabase";

export type WizardEvent =
  | "wizard_started"
  | "wizard_step_viewed"
  | "wizard_step_completed"
  | "wizard_step_skipped"
  | "wizard_completed"
  | "wizard_abandoned"
  | "load_preloaded"
  | "load_edited"
  | "health_score_changed"
  | "theme_switched"
  | "active_rig_changed"
  | "progressive_nudge_shown"
  | "progressive_nudge_clicked"
  | "progressive_nudge_dismissed";

interface AnalyticsPayload {
  event: WizardEvent;
  user_id?: string;
  session_id: string;
  timestamp: string;
  data: Record<string, unknown>;
}

function getSessionId(): string {
  try {
    let sid = sessionStorage.getItem("offgrid_analytics_session");
    if (!sid) {
      sid = `sess-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem("offgrid_analytics_session", sid);
    }
    return sid;
  } catch {
    return `sess-${Date.now()}`;
  }
}

export async function trackWizardEvent(
  event: WizardEvent,
  userId: string | undefined,
  data: Record<string, unknown> = {}
): Promise<void> {
  const payload: AnalyticsPayload = {
    event,
    user_id: userId,
    session_id: getSessionId(),
    timestamp: new Date().toISOString(),
    data,
  };

  // Fire-and-forget to Supabase
  try {
    await supabase.from("ai_usage_log").insert({
      user_id: userId ?? null,
      feature: "wizard_analytics",
      action: event,
      metadata: payload,
      created_at: payload.timestamp,
    });
  } catch {
    // Silently fail — analytics should never block the user
  }

  // Also log to console in dev
  if (import.meta.env.DEV) {
    // Analytics logged silently
  }
}

// Convenience helpers
export function trackWizardStarted(userId: string | undefined, source: string): void {
  void trackWizardEvent("wizard_started", userId, { source });
}

export function trackStepViewed(userId: string | undefined, stepId: string, stepNumber: number): void {
  void trackWizardEvent("wizard_step_viewed", userId, { step_id: stepId, step_number: stepNumber });
}

export function trackStepCompleted(userId: string | undefined, stepId: string, answerValue: unknown): void {
  void trackWizardEvent("wizard_step_completed", userId, { step_id: stepId, answer_value: answerValue });
}

export function trackStepSkipped(userId: string | undefined, stepId: string): void {
  void trackWizardEvent("wizard_step_skipped", userId, { step_id: stepId });
}

export function trackWizardCompleted(userId: string | undefined, totalTimeMs: number, rigType: string): void {
  void trackWizardEvent("wizard_completed", userId, { total_time_ms: totalTimeMs, rig_type: rigType });
}

export function trackWizardAbandoned(userId: string | undefined, lastStep: string, timeSpentMs: number): void {
  void trackWizardEvent("wizard_abandoned", userId, { last_step: lastStep, time_spent_ms: timeSpentMs });
}

export function trackNudgeShown(userId: string | undefined, nudgeType: string, missingData: string): void {
  void trackWizardEvent("progressive_nudge_shown", userId, { nudge_type: nudgeType, missing_data: missingData });
}

export function trackNudgeClicked(userId: string | undefined, nudgeType: string, action: string): void {
  void trackWizardEvent("progressive_nudge_clicked", userId, { nudge_type: nudgeType, action });
}

export function trackNudgeDismissed(userId: string | undefined, nudgeType: string): void {
  void trackWizardEvent("progressive_nudge_dismissed", userId, { nudge_type: nudgeType });
}