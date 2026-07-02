import { useState, useEffect, useRef, useCallback } from "react";

interface TestSession {
  startedAt: Date;
  elapsedSeconds: number;
  casesCompleted: number;
  isRunning: boolean;
}

const SESSION_KEY = "test-session-start";
const CASES_KEY = "test-session-cases";

export function useTestSession() {
  const [session, setSession] = useState<TestSession>(() => {
    const stored = sessionStorage.getItem(SESSION_KEY);
    const cases = parseInt(sessionStorage.getItem(CASES_KEY) ?? "0", 10);
    if (stored) {
      const startedAt = new Date(stored);
      const elapsedSeconds = Math.floor((Date.now() - startedAt.getTime()) / 1000);
      return { startedAt, elapsedSeconds, casesCompleted: cases, isRunning: true };
    }
    return { startedAt: new Date(), elapsedSeconds: 0, casesCompleted: 0, isRunning: false };
  });

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startSession = useCallback(() => {
    const now = new Date();
    sessionStorage.setItem(SESSION_KEY, now.toISOString());
    sessionStorage.setItem(CASES_KEY, "0");
    setSession({ startedAt: now, elapsedSeconds: 0, casesCompleted: 0, isRunning: true });
  }, []);

  const stopSession = useCallback(() => {
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(CASES_KEY);
    setSession((prev) => ({ ...prev, isRunning: false }));
  }, []);

  const recordCompletion = useCallback(() => {
    setSession((prev) => {
      const next = prev.casesCompleted + 1;
      sessionStorage.setItem(CASES_KEY, String(next));
      return { ...prev, casesCompleted: next };
    });
  }, []);

  useEffect(() => {
    if (!session.isRunning) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      setSession((prev) => ({
        ...prev,
        elapsedSeconds: Math.floor((Date.now() - prev.startedAt.getTime()) / 1000),
      }));
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [session.isRunning]);

  const formatDuration = (seconds: number): string => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  };

  return {
    session,
    startSession,
    stopSession,
    recordCompletion,
    formatDuration,
    isRunning: session.isRunning,
    elapsed: session.elapsedSeconds,
    formattedElapsed: formatDuration(session.elapsedSeconds),
    casesCompleted: session.casesCompleted,
  };
}
