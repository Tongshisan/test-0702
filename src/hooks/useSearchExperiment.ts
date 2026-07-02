/**
 * useSearchExperiment — A/B bucket assignment for Watt vs SmartSearch
 * Sticky per-device via localStorage. Tracks analytics events.
 */

import { useState, useEffect, useCallback } from "react";

const BUCKET_KEY = "offgrid_search_experiment_bucket";
const INTRO_SEEN_KEY = "offgrid_dashboard_intro_seen";

export type SearchBucket = "control" | "treatment" | null;

function assignBucket(): SearchBucket {
  // 50/50 split
  return Math.random() < 0.5 ? "control" : "treatment";
}

export function useSearchExperiment(): {
  bucket: SearchBucket;
  isControl: boolean;
  isTreatment: boolean;
  trackSearchUsed: () => void;
  trackWattUsed: () => void;
  trackResultClicked: () => void;
} {
  const [bucket, setBucket] = useState<SearchBucket>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(BUCKET_KEY) as SearchBucket | null;
      if (stored === "control" || stored === "treatment") {
        setBucket(stored);
      } else {
        const fresh = assignBucket();
        localStorage.setItem(BUCKET_KEY, fresh);
        setBucket(fresh);
      }
    } catch {
      setBucket("control");
    }
  }, []);

  const trackEvent = useCallback((eventName: string, meta?: Record<string, unknown>) => {
    try {
      // Simple local analytics — can be replaced with GA4 / PostHog
      const key = `offgrid_analytics_${eventName}`;
      const existing = parseInt(localStorage.getItem(key) ?? "0", 10);
      localStorage.setItem(key, String(existing + 1));
      // Also track session count
      const sessionKey = "offgrid_session_count";
      const sessions = parseInt(localStorage.getItem(sessionKey) ?? "0", 10);
      if (sessions === 0) localStorage.setItem(sessionKey, "1");
      // Track last seen
      localStorage.setItem("offgrid_last_seen", new Date().toISOString());
      // Detailed event log for analytics dashboard
      if (meta) {
        const logKey = `offgrid_analytics_log_${eventName}`;
        const existing = JSON.parse(localStorage.getItem(logKey) ?? "[]");
        existing.push({ ts: Date.now(), ...meta });
        localStorage.setItem(logKey, JSON.stringify(existing.slice(-100)));
      }
    } catch { /* ignore */ }
  }, []);

  const trackSearchUsed = useCallback(() => trackEvent("search_used"), [trackEvent]);
  const trackWattUsed = useCallback(() => trackEvent("watt_used"), [trackEvent]);
  const trackResultClicked = useCallback(() => trackEvent("search_result_clicked"), [trackEvent]);

  return {
    bucket,
    isControl: bucket === "control",
    isTreatment: bucket === "treatment",
    trackSearchUsed,
    trackWattUsed,
    trackResultClicked,
  };
}

export function useDashboardIntro(): {
  introSeen: boolean;
  markIntroSeen: () => void;
} {
  const [introSeen, setIntroSeen] = useState(() => {
    try { return localStorage.getItem(INTRO_SEEN_KEY) === "1"; }
    catch { return true; }
  });

  const markIntroSeen = useCallback(() => {
    try {
      localStorage.setItem(INTRO_SEEN_KEY, "1");
      setIntroSeen(true);
    } catch { /* ignore */ }
  }, []);

  return { introSeen, markIntroSeen };
}