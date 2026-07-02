/**
 * DebugContext — global silent error/warning/query/action interceptor.
 * Completely invisible to regular users. Activated via Ctrl+Shift+D or
 * tapping the version number 5 times in the footer.
 *
 * Captures:
 * - console.error / console.warn calls
 * - Supabase query results (via custom event)
 * - Edge function calls (via custom event)
 * - Modal open/close events (via custom event)
 * - User actions (navigation, button clicks via custom event)
 * - React render errors (via ErrorBoundary integration)
 */

import { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { useLocation } from "react-router-dom";

// ── Types ─────────────────────────────────────────────────────────────────────

export type LogLevel = "error" | "warn" | "info" | "success" | "action" | "query" | "edge_fn" | "modal" | "page";

export interface DebugEntry {
  id: string;
  ts: number;
  level: LogLevel;
  source: string;
  message: string;
  detail?: string;
  durationMs?: number;
  rowCount?: number;
}

export type PageHealth = "green" | "yellow" | "red" | "unknown";

export interface PageStatus {
  path: string;
  health: PageHealth;
  loadedAt: number;
  renderOk: boolean;
  authOk: boolean | null;
  buildLoaded: boolean | null;
  errorCount: number;
  warnCount: number;
}

interface DebugContextValue {
  isOpen: boolean;
  openPanel: () => void;
  closePanel: () => void;
  togglePanel: () => void;
  entries: DebugEntry[];
  pageStatus: PageStatus | null;
  modalStack: string[];
  recentActions: string[];
  clearLogs: () => void;
  logEntry: (level: LogLevel, source: string, message: string, detail?: string, extra?: { durationMs?: number; rowCount?: number }) => void;
}

const DebugContext = createContext<DebugContextValue | null>(null);

export function useDebug() {
  const ctx = useContext(DebugContext);
  if (!ctx) throw new Error("useDebug must be used within DebugProvider");
  return ctx;
}

// ── Constants ─────────────────────────────────────────────────────────────────
const MAX_ENTRIES = 100;
const MAX_ACTIONS = 20;

let entryCounter = 0;
function makeId() { return `dbg-${Date.now()}-${++entryCounter}`; }

// ── Provider ──────────────────────────────────────────────────────────────────
export function DebugProvider({ children }: { children: React.ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [entries, setEntries] = useState<DebugEntry[]>([]);
  const [pageStatus, setPageStatus] = useState<PageStatus | null>(null);
  const [modalStack, setModalStack] = useState<string[]>([]);
  const [recentActions, setRecentActions] = useState<string[]>([]);
  const location = useLocation();
  const originalConsoleError = useRef<typeof console.error | null>(null);
  const originalConsoleWarn = useRef<typeof console.warn | null>(null);

  const logEntry = useCallback((
    level: LogLevel,
    source: string,
    message: string,
    detail?: string,
    extra?: { durationMs?: number; rowCount?: number }
  ) => {
    const entry: DebugEntry = {
      id: makeId(),
      ts: Date.now(),
      level,
      source,
      message,
      detail,
      ...extra,
    };
    setEntries((prev) => [entry, ...prev].slice(0, MAX_ENTRIES));

    // Update page health
    setPageStatus((prev) => {
      if (!prev) return prev;
      const errorCount = level === "error" ? prev.errorCount + 1 : prev.errorCount;
      const warnCount = level === "warn" ? prev.warnCount + 1 : prev.warnCount;
      const health: PageHealth = errorCount > 0 ? "red" : warnCount > 0 ? "yellow" : "green";
      return { ...prev, errorCount, warnCount, health };
    });
  }, []);

  // ── Intercept console.error and console.warn ──────────────────────────────
  useEffect(() => {
    // Preview mode kill-switch: Readdy's iframe sandbox injects its own
    // console interceptors that chain back to us, causing infinite loops.
    // Disable console interception entirely in preview to prevent crashes.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((window as any).__IS_PREVIEW__) {
      return;
    }

    // Boolean guard (not a depth counter) — if we're already inside our own
    // interceptor, bail immediately. This prevents infinite loops when
    // React DevTools, Vite overlay, or another interceptor is already
    // wrapping console.warn/error and calls console.warn again inside itself.
    const inside = { error: false, warn: false };

    // Save originals
    originalConsoleError.current = console.error;
    originalConsoleWarn.current = console.warn;

    console.error = (...args: unknown[]) => {
      // Immediate bail if already inside our own interceptor.
      if (inside.error) return;
      inside.error = true;

      try {
        originalConsoleError.current?.(...args);

        const msg = args.map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a))).join(" ");
        // Filter out React DevTools noise
        if (msg.includes("Warning: ReactDOM.render") || msg.includes("act(...)")) return;
        logEntry("error", "console", msg.slice(0, 200));
      } finally {
        inside.error = false;
      }
    };

    console.warn = (...args: unknown[]) => {
      if (inside.warn) return;
      inside.warn = true;

      try {
        originalConsoleWarn.current?.(...args);

        const msg = args.map((a) => (typeof a === "object" ? JSON.stringify(a) : String(a))).join(" ");
        if (msg.includes("Warning: ReactDOM.render") || msg.includes("act(...)")) return;
        logEntry("warn", "console", msg.slice(0, 200));
      } finally {
        inside.warn = false;
      }
    };

    return () => {
      if (originalConsoleError.current) console.error = originalConsoleError.current;
      if (originalConsoleWarn.current) console.warn = originalConsoleWarn.current;
    };
  }, [logEntry]);

  // ── Listen for custom debug events ───────────────────────────────────────
  useEffect(() => {
    const handleSupabaseQuery = (e: Event) => {
      const ev = e as CustomEvent<{ table: string; rowCount: number; error?: string; durationMs: number }>;
      const { table, rowCount, error, durationMs } = ev.detail;
      if (error) {
        logEntry("error", `supabase:${table}`, `Query failed: ${error}`, undefined, { durationMs });
      } else {
        logEntry("query", `supabase:${table}`, `${rowCount} row${rowCount !== 1 ? "s" : ""} returned`, undefined, { durationMs, rowCount });
      }
    };

    const handleEdgeFn = (e: Event) => {
      const ev = e as CustomEvent<{ fn: string; success: boolean; durationMs: number; error?: string; mode?: string }>;
      const { fn, success, durationMs, error, mode } = ev.detail;
      if (success) {
        logEntry("edge_fn", `edge:${fn}`, `${mode ? `[${mode}] ` : ""}OK in ${durationMs}ms`, undefined, { durationMs });
      } else {
        logEntry("error", `edge:${fn}`, `${mode ? `[${mode}] ` : ""}Failed: ${error ?? "unknown error"}`, undefined, { durationMs });
      }
    };

    const handleModalOpen = (e: Event) => {
      const ev = e as CustomEvent<{ name: string }>;
      setModalStack((prev) => [...prev.filter((m) => m !== ev.detail.name), ev.detail.name]);
      logEntry("modal", "modal", `Opened: ${ev.detail.name}`);
    };

    const handleModalClose = (e: Event) => {
      const ev = e as CustomEvent<{ name: string }>;
      setModalStack((prev) => prev.filter((m) => m !== ev.detail.name));
      logEntry("modal", "modal", `Closed: ${ev.detail.name}`);
    };

    const handleUserAction = (e: Event) => {
      const ev = e as CustomEvent<{ action: string }>;
      setRecentActions((prev) => [ev.detail.action, ...prev].slice(0, MAX_ACTIONS));
    };

    const handleRenderError = (e: Event) => {
      const ev = e as CustomEvent<{ error: string; component?: string }>;
      logEntry("error", ev.detail.component ?? "render", `Render error: ${ev.detail.error}`);
    };

    window.addEventListener("offgrid:debug:supabase", handleSupabaseQuery);
    window.addEventListener("offgrid:debug:edge_fn", handleEdgeFn);
    window.addEventListener("offgrid:debug:modal_open", handleModalOpen);
    window.addEventListener("offgrid:debug:modal_close", handleModalClose);
    window.addEventListener("offgrid:debug:action", handleUserAction);
    window.addEventListener("offgrid:debug:render_error", handleRenderError);

    return () => {
      window.removeEventListener("offgrid:debug:supabase", handleSupabaseQuery);
      window.removeEventListener("offgrid:debug:edge_fn", handleEdgeFn);
      window.removeEventListener("offgrid:debug:modal_open", handleModalOpen);
      window.removeEventListener("offgrid:debug:modal_close", handleModalClose);
      window.removeEventListener("offgrid:debug:action", handleUserAction);
      window.removeEventListener("offgrid:debug:render_error", handleRenderError);
    };
  }, [logEntry]);

  // ── Track page navigation ─────────────────────────────────────────────────
  useEffect(() => {
    const newStatus: PageStatus = {
      path: location.pathname,
      health: "unknown",
      loadedAt: Date.now(),
      renderOk: true,
      authOk: null,
      buildLoaded: null,
      errorCount: 0,
      warnCount: 0,
    };
    setPageStatus(newStatus);
    setModalStack([]);
    logEntry("page", "router", `Navigated to ${location.pathname}`);

    // Check auth state
    try {
      const session = localStorage.getItem("sb-session") ?? localStorage.getItem("supabase.auth.token");
      newStatus.authOk = !!session;
    } catch { /* ignore */ }

    // Check active build
    try {
      const build = localStorage.getItem("offgrid_active_setup");
      newStatus.buildLoaded = !!build;
    } catch { /* ignore */ }

    // Mark green after 2s if no errors
    const timer = setTimeout(() => {
      setPageStatus((prev) => {
        if (!prev || prev.path !== location.pathname) return prev;
        return {
          ...prev,
          health: prev.errorCount > 0 ? "red" : prev.warnCount > 0 ? "yellow" : "green",
          renderOk: true,
          authOk: prev.authOk,
          buildLoaded: prev.buildLoaded,
        };
      });
    }, 2000);

    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // ── Keyboard shortcut: Ctrl+Shift+D ──────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && e.key === "D") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const clearLogs = useCallback(() => {
    setEntries([]);
    setRecentActions([]);
    setPageStatus((prev) => prev ? { ...prev, errorCount: 0, warnCount: 0, health: "green" } : prev);
  }, []);

  return (
    <DebugContext.Provider value={{
      isOpen,
      openPanel: () => setIsOpen(true),
      closePanel: () => setIsOpen(false),
      togglePanel: () => setIsOpen((p) => !p),
      entries,
      pageStatus,
      modalStack,
      recentActions,
      clearLogs,
      logEntry,
    }}>
      {children}
    </DebugContext.Provider>
  );
}

// ── Helper: fire a debug event from anywhere in the app ───────────────────────

/** Call this after any Supabase query to log it in the debug panel */
export function debugSupabase(table: string, rowCount: number, durationMs: number, error?: string) {
  window.dispatchEvent(new CustomEvent("offgrid:debug:supabase", {
    detail: { table, rowCount, durationMs, error },
  }));
}

/** Call this after any edge function call */
export function debugEdgeFn(fn: string, success: boolean, durationMs: number, error?: string, mode?: string) {
  window.dispatchEvent(new CustomEvent("offgrid:debug:edge_fn", {
    detail: { fn, success, durationMs, error, mode },
  }));
}

/** Call this when a modal opens */
export function debugModalOpen(name: string) {
  window.dispatchEvent(new CustomEvent("offgrid:debug:modal_open", { detail: { name } }));
}

/** Call this when a modal closes */
export function debugModalClose(name: string) {
  window.dispatchEvent(new CustomEvent("offgrid:debug:modal_close", { detail: { name } }));
}

/** Log a user action (button click, form submit, etc.) */
export function debugAction(action: string) {
  window.dispatchEvent(new CustomEvent("offgrid:debug:action", { detail: { action } }));
}