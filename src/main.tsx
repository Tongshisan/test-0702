// ── P1: Polyfill MUST run before any library that touches navigator.locks ──
import "./lib/locksPolyfill";

// ── P2: Version-based cache invalidation ───────────────────────────────────
import "./lib/versionCheck";

// ── P3: Global error logger (non-blocking, NEVER reloads) ────────────────
// Readdy's preview iframe restricts APIs that Supabase GoTrue assumes exist.
// We log every error so we can diagnose, but we NEVER auto-reload — that
// causes infinite loops inside sandboxed iframes where sessionStorage
// does not persist across refreshes.
if (typeof window !== "undefined") {
  const seenErrors = new Set<string>();

  const logBootError = (
    type: string,
    e: ErrorEvent | PromiseRejectionEvent,
  ) => {
    let key = "";
    let msg = "";
    let filename = "";

    if ("filename" in e) {
      msg = e.message ?? "";
      filename = e.filename ?? "";
      key = `err:${msg}:${filename}:${e.lineno ?? 0}`;
    } else {
      const reason = (e as PromiseRejectionEvent).reason;
      msg =
        typeof reason === "string"
          ? reason
          : (reason?.message ?? String(reason));
      filename =
        typeof reason === "object" && reason !== null
          ? (reason.stack ?? "")
          : "";
      key = `rej:${msg}`;
    }

    if (seenErrors.has(key)) return;
    seenErrors.add(key);

    // eslint-disable-next-line no-console
    console.warn(
      `[BootTrap:${type}]`,
      msg,
      filename ? `at ${filename}` : "",
    );
  };

  window.addEventListener("error", (e) => {
    logBootError("error", e);
    // preventDefault quiets the browser console spam, but it does NOT
    // resurrect a crashed ES module. We keep it for cleanliness only.
    e.preventDefault();
  });

  window.addEventListener("unhandledrejection", (e) => {
    logBootError("unhandledrejection", e);
    e.preventDefault();
  });
}

// ── P4: App imports ────────────────────────────────────────────────────────
import { StrictMode } from "react";
import "./i18n";
import "./styles/hub-utilities.css";
import { createRoot } from "react-dom/client";
import "./styles/wizard-skeleton.css";
import "./index.css";
import App from "./App.tsx";
import { initPalette } from "./lib/palette";
import { debugRunTests } from "./lib/rigTopologyIntegrationTests";

// Expose integration test runner to browser console for Sprint 12 validation
if (typeof window !== "undefined") {
  (window as unknown as Record<string, unknown>).debugRunTests = debugRunTests;
}

// Restore saved palette before first render so CSS vars are ready immediately
initPalette();

// Register Service Worker for offline mode
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const isReaddyPreview = window.location.hostname === "readdy.ai";
    if (isReaddyPreview) {
      // Aggressively nuke any existing service worker registrations
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => reg.unregister());
      });
      // Also clear the Cache API storage
      if ("caches" in window) {
        caches.keys().then((names) => {
          names.forEach((name) => caches.delete(name));
        });
      }
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Silently fail — offline mode is a progressive enhancement
    });
  });
}

// ── P5: Safe React mount with manual DOM fallback ──────────────────────────
const rootEl = document.getElementById("root");

function showFatalFallback(err: unknown) {
  if (!rootEl) return;
  const msg = err instanceof Error ? err.message : String(err);
  rootEl.innerHTML =
    '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f8f7f4;font-family:system-ui,sans-serif;">' +
    '<div style="max-width:420px;width:100%;background:#fff;border:1px solid rgba(239,68,68,0.3);border-radius:16px;padding:24px;text-align:center;color:#1c1c1c;">' +
    '<div style="font-size:32px;margin-bottom:12px;">⚠️</div>' +
    '<h2 style="margin:0 0 8px;font-size:18px;font-weight:700;">Preview sandbox error</h2>' +
    '<p style="margin:0 0 16px;font-size:13px;color:#6e6e6e;line-height:1.5;">' +
    "The app hit a runtime error in the preview environment. " +
    "This is usually caused by a sandboxed API restriction or a duplicate dependency conflict." +
    "</p>" +
    '<pre style="background:#f5f3ee;border:1px solid #e0dbd0;border-radius:8px;padding:12px;font-size:11px;color:#ef4444;overflow:auto;max-height:120px;margin-bottom:16px;text-align:left;">' +
    msg.replace(/</g, "&lt;") +
    "</pre>" +
    '<button onclick="window.location.reload()" style="width:100%;padding:12px;border-radius:10px;background:#f97316;color:#fff;font-size:14px;font-weight:600;border:none;cursor:pointer;">' +
    "Hard Reload" +
    "</button>" +
    "</div></div>";
}

if (!rootEl) {
  // eslint-disable-next-line no-console
  console.error("[Boot] #root element not found — cannot mount React");
} else {
  try {
    createRoot(rootEl).render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[Boot] React mount failed:", err);
    showFatalFallback(err);
  }
}