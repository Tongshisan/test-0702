/**
 * useWizardAnalytics — Lightweight wizard interaction tracking
 *
 * Tracks:
 *   - step_entry: when user lands on a step
 *   - step_exit: when user leaves a step (with duration)
 *   - selection: what they selected (region, rig type, season, load)
 *   - drop_off: if they close/refresh without completing
 *   - complete: when they finish the wizard
 *   - time_on_step: per-step dwell time
 *
 * Uses sessionStorage to survive refreshes, then flushes to
 * wizard_analytics edge function at completion or drop-off.
 */

import { useCallback, useRef, useEffect } from "react";
import { safeParseJson } from "@/lib/safeStorage";

interface AnalyticsEvent {
  type: string;
  step?: string;
  value?: string | number | boolean;
  timestamp: number;
  sessionId: string;
}

interface AnalyticsPayload {
  events: AnalyticsEvent[];
  startedAt: number;
  completedAt?: number;
  totalDurationMs: number;
  droppedOffAt?: string;
  dropOffStep?: string;
}

const SESSION_KEY = "offgrid_wizard_analytics";
const SESSION_ID_KEY = "offgrid_wizard_session_id";

function getOrCreateSessionId(): string {
  try {
    let id = sessionStorage.getItem(SESSION_ID_KEY);
    if (!id) {
      id = `wiz_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      sessionStorage.setItem(SESSION_ID_KEY, id);
    }
    return id;
  } catch {
    return `wiz_${Date.now()}`;
  }
}

function getAnalyticsState(): { events: AnalyticsEvent[]; startedAt: number } {
  const raw = sessionStorage.getItem(SESSION_KEY);
  const parsed = safeParseJson(raw, null) as { events: AnalyticsEvent[]; startedAt: number } | null;
  return parsed ?? { events: [], startedAt: Date.now() };
}

function saveAnalyticsState(state: { events: AnalyticsEvent[]; startedAt: number }) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(state));
  } catch { /* ignore */ }
}

function recordEvent(event: Omit<AnalyticsEvent, "timestamp" | "sessionId">) {
  const state = getAnalyticsState();
  state.events.push({
    ...event,
    timestamp: Date.now(),
    sessionId: getOrCreateSessionId(),
  });
  saveAnalyticsState(state);
}

export function useWizardAnalytics() {
  const currentStepRef = useRef<string>("");
  const stepEntryTimeRef = useRef<number>(0);

  // Track step entry
  const trackStepEntry = useCallback((step: string) => {
    const now = Date.now();
    // Record exit from previous step
    if (currentStepRef.current && stepEntryTimeRef.current) {
      const duration = now - stepEntryTimeRef.current;
      recordEvent({
        type: "step_exit",
        step: currentStepRef.current,
        value: duration,
      });
    }
    // Record entry to new step
    recordEvent({ type: "step_entry", step });
    currentStepRef.current = step;
    stepEntryTimeRef.current = now;
  }, []);

  // Track selections
  const trackSelect = useCallback((step: string, item: string, value?: string) => {
    recordEvent({
      type: "selection",
      step,
      value: `${item}${value ? `:${value}` : ""}`,
    });
  }, []);

  // Track load toggle
  const trackLoadToggle = useCallback((loadId: string, added: boolean) => {
    recordEvent({
      type: "load_toggle",
      step: "loads",
      value: `${loadId}:${added ? "add" : "remove"}`,
    });
  }, []);

  // Track completion
  const trackComplete = useCallback((systemType: string, loadCount: number) => {
    const now = Date.now();
    const state = getAnalyticsState();
    const payload: AnalyticsPayload = {
      events: state.events,
      startedAt: state.startedAt,
      completedAt: now,
      totalDurationMs: now - state.startedAt,
    };
    // Add completion metadata
    recordEvent({
      type: "complete",
      value: `type:${systemType},loads:${loadCount}`,
    });
    // Flush (fire-and-forget)
    flushAnalytics(payload);
    // Clear session
    try {
      sessionStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_ID_KEY);
    } catch { /* ignore */ }
  }, []);

  // Track drop-off on unmount
  useEffect(() => {
    return () => {
      const state = getAnalyticsState();
      if (state.events.length > 0 && !state.events.some((e) => e.type === "complete")) {
        const lastStep = currentStepRef.current;
        const payload: AnalyticsPayload = {
          events: state.events,
          startedAt: state.startedAt,
          totalDurationMs: Date.now() - state.startedAt,
          droppedOffAt: new Date().toISOString(),
          dropOffStep: lastStep,
        };
        flushAnalytics(payload);
      }
    };
  }, []);

  // Track "I'm done" shortcut
  const trackImDone = useCallback(() => {
    recordEvent({ type: "shortcut", value: "im_done" });
  }, []);

  // Track wizard exit path (where user was routed after completion)
  const trackWizardExitPath = useCallback((destination: string, intent?: string, isExistingUser?: boolean) => {
    recordEvent({
      type: "wizard_exit_path",
      value: JSON.stringify({ destination, intent, isExistingUser }),
    });
  }, []);

  // Track intent banner interactions
  const trackIntentBannerShown = useCallback((intent: string, rigId?: string) => {
    recordEvent({
      type: "intent_banner_shown",
      value: JSON.stringify({ intent, rigId }),
    });
  }, []);

  const trackIntentBannerDismissed = useCallback((intent: string, rigId?: string) => {
    recordEvent({
      type: "intent_banner_dismissed",
      value: JSON.stringify({ intent, rigId }),
    });
  }, []);

  const trackIntentBannerCtaClicked = useCallback((intent: string, ctaDest: string, rigId?: string) => {
    recordEvent({
      type: "intent_banner_cta_clicked",
      value: JSON.stringify({ intent, ctaDest, rigId }),
    });
  }, []);

  // Track sidebar intent highlight click
  const trackSidebarIntentHighlightClicked = useCallback((intent: string, path: string) => {
    recordEvent({
      type: "sidebar_intent_highlight_clicked",
      value: JSON.stringify({ intent, path }),
    });
  }, []);

  // Track bridge page abandonment
  const trackBridgePageAbandoned = useCallback((intent: string, haveType: string) => {
    recordEvent({
      type: "bridge_page_abandoned",
      value: JSON.stringify({ intent, haveType }),
    });
  }, []);

  // Track goal selector skip for existing users
  const trackGoalSelectorSkipped = useCallback((haveType: string, defaultGoalId: string) => {
    recordEvent({
      type: "goal_selector_skipped_existing_user",
      value: JSON.stringify({ haveType, defaultGoalId }),
    });
  }, []);

  // Track have selector back click
  const trackHaveSelectorBackClicked = useCallback(() => {
    recordEvent({ type: "have_selector_back_clicked" });
  }, []);

  return {
    trackStepEntry,
    trackSelect,
    trackLoadToggle,
    trackComplete,
    trackImDone,
    trackWizardExitPath,
    trackIntentBannerShown,
    trackIntentBannerDismissed,
    trackIntentBannerCtaClicked,
    trackSidebarIntentHighlightClicked,
    trackBridgePageAbandoned,
    trackGoalSelectorSkipped,
    trackHaveSelectorBackClicked,
    getSessionId: getOrCreateSessionId,
  };
}

// Fire-and-forget flush to edge function
async function flushAnalytics(payload: AnalyticsPayload) {
  try {
    // Use sendBeacon if available for reliable delivery
    const blob = new Blob([JSON.stringify(payload)], { type: "application/json" });
    const url = `${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/wizard-analytics`;
    if (navigator.sendBeacon) {
      navigator.sendBeacon(url, blob);
    } else {
      // Fallback: fetch with keepalive
      await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      });
    }
  } catch {
    // Silently fail — analytics should never block UX
  }
}

// Convenience: get summary for debugging
export function getAnalyticsSummary(): {
  sessionId: string;
  stepDurations: Record<string, number>;
  totalSteps: number;
  selections: string[];
  loadToggles: string[];
  completed: boolean;
} {
  const state = getAnalyticsState();
  const sessionId = getOrCreateSessionId();
  const stepDurations: Record<string, number> = {};
  const selections: string[] = [];
  const loadToggles: string[] = [];
  let completed = false;

  state.events.forEach((e) => {
    if (e.type === "step_exit" && e.step && typeof e.value === "number") {
      stepDurations[e.step] = (stepDurations[e.step] || 0) + e.value;
    }
    if (e.type === "selection" && e.value) {
      selections.push(String(e.value));
    }
    if (e.type === "load_toggle" && e.value) {
      loadToggles.push(String(e.value));
    }
    if (e.type === "complete") {
      completed = true;
    }
  });

  return {
    sessionId,
    stepDurations,
    totalSteps: Object.keys(stepDurations).length,
    selections,
    loadToggles,
    completed,
  };
}