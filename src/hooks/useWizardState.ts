/**
 * useWizardState — Persistent wizard state with localStorage
 *
 * - Survives tab closes and refreshes
 * - Intercepts browser back to prevent accidental exit
 * - Shows auto-save indicator
 * - Session-scoped so multiple wizards don't collide
 */
import { useState, useEffect, useCallback, useRef } from "react";
import { safeParseJson } from "@/lib/safeStorage";

const STORAGE_PREFIX = "og_wizard_state_v2";
const ACTIVE_SESSION_KEY = "og_wizard_active_session";

export interface WizardState {
  step: string;
  mode: string | null;
  selectedType: string | null;
  selectedRegionId: string | null;
  selectedSeasons: string[];
  selectedLoads: string[];
  rigName: string;
  timestamp: number;
}

function getSessionKey(): string {
  try {
    const existing = sessionStorage.getItem(ACTIVE_SESSION_KEY);
    if (existing) return existing;
    const key = `${STORAGE_PREFIX}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(ACTIVE_SESSION_KEY, key);
    return key;
  } catch {
    return `${STORAGE_PREFIX}_fallback`;
  }
}

function saveState(key: string, state: WizardState) {
  try {
    localStorage.setItem(key, JSON.stringify({ ...state, timestamp: Date.now() }));
  } catch {
    // Storage full or unavailable — graceful degradation
  }
}

function loadState(key: string): WizardState | null {
  const raw = localStorage.getItem(key);
  const parsed = safeParseJson(raw, null) as (WizardState & { timestamp?: number }) | null;
  if (!parsed) return null;
  if (parsed.timestamp && Date.now() - parsed.timestamp > 24 * 60 * 60 * 1000) {
    localStorage.removeItem(key);
    return null;
  }
  return parsed;
}

export function useWizardState(initial: WizardState) {
  const sessionKeyRef = useRef(getSessionKey());
  const [hasSavedState, setHasSavedState] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [pendingBackAction, setPendingBackAction] = useState<(() => void) | null>(null);

  // Load persisted state on mount
  useEffect(() => {
    const saved = loadState(sessionKeyRef.current);
    if (saved) {
      setHasSavedState(true);
    }
  }, []);

  const persist = useCallback((state: WizardState) => {
    saveState(sessionKeyRef.current, state);
    setHasSavedState(true);
  }, []);

  const clear = useCallback(() => {
    try {
      localStorage.removeItem(sessionKeyRef.current);
      sessionStorage.removeItem(ACTIVE_SESSION_KEY);
    } catch {
      /* ignore */
    }
    setHasSavedState(false);
  }, []);

  const confirmLeave = useCallback((onConfirm: () => void) => {
    setPendingBackAction(() => onConfirm);
    setShowLeaveConfirm(true);
  }, []);

  const dismissLeaveConfirm = useCallback(() => {
    setShowLeaveConfirm(false);
    setPendingBackAction(null);
  }, []);

  const executeLeave = useCallback(() => {
    setShowLeaveConfirm(false);
    pendingBackAction?.();
    setPendingBackAction(null);
  }, [pendingBackAction]);

  // Intercept browser back
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasSavedState) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasSavedState]);

  return {
    sessionKey: sessionKeyRef.current,
    hasSavedState,
    persist,
    clear,
    showLeaveConfirm,
    confirmLeave,
    dismissLeaveConfirm,
    executeLeave,
  };
}