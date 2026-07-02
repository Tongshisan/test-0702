// ── P1–P6: Version-based cache invalidation (runs BEFORE Supabase init) ──
// This module MUST be imported at the very top of main.tsx so it executes
// before the Supabase client is created. Otherwise the stale auth token
// gets read into memory before we have a chance to clear it.
// ─────────────────────────────────────────────────────────────────────────

// Type declarations for Vite define() injected globals
declare const __READDY_VERSION_ID__: string | undefined;

const APP_VERSION_KEY = 'offgrid_app_version';
const APP_VERSION_SEEN_KEY = '__offgrid_version_seen__';
const RELOAD_LOCK_KEY = '__offgrid_reload_lock__';

// ── Build a STABLE version identifier ──────────────────────────────────────
// On Readdy preview: use the version ID injected by the platform. This only
// changes when the user explicitly deploys, NOT on every file-save rebuild.
// On production (live site): use a static version that only changes when WE
// bump it in src/lib/supabase.ts. No auto-changing timestamps.
const CURRENT_VERSION = (() => {
  try {
    if (typeof __READDY_VERSION_ID__ !== 'undefined' && __READDY_VERSION_ID__) {
      return String(__READDY_VERSION_ID__);
    }
  } catch { /* not defined */ }
  // Production fallback — never changes unless we bump it in code
  return 'prod-v2128';
})();

const IS_READDY_PREVIEW = typeof window !== 'undefined' && window.location.hostname === 'readdy.ai';

const STORED_VERSION = (() => {
  try { return localStorage.getItem(APP_VERSION_KEY); } catch { return null; }
})();

// ── Rate-limited reload guard ──────────────────────────────────────────────
// Prevents the catastrophic infinite-reload loop that happens when the
// version changes faster than localStorage can be read (e.g. Readdy preview
// rebuilding after every edit, or Date.now() timestamps changing every build).
function shouldReload(): boolean {
  try {
    const lockRaw = sessionStorage.getItem(RELOAD_LOCK_KEY);
    if (lockRaw) {
      const lockTime = parseInt(lockRaw, 10);
      if (!Number.isNaN(lockTime) && Date.now() - lockTime < 10000) {
        return false; // Locked — already reloaded within last 10s
      }
    }
  } catch { /* ignore */ }
  return true;
}

function setReloadLock(): void {
  try { sessionStorage.setItem(RELOAD_LOCK_KEY, Date.now().toString()); } catch { /* ignore */ }
}

// ── Version mismatch handling ──────────────────────────────────────────────
if (STORED_VERSION && STORED_VERSION !== CURRENT_VERSION) {
  // New deploy detected — nuke stale auth cache from BOTH localStorage and sessionStorage
  try {
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('sb-') || k.startsWith('supabase.'))) {
        localStorage.removeItem(k);
      }
    }
  } catch { /* ignore */ }

  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && (k.startsWith('sb-') || k.startsWith('supabase.') || k === '__dev_jwt_cache__')) {
        sessionStorage.removeItem(k);
      }
    }
  } catch { /* ignore */ }

  // P3: Unregister old service worker + wipe Cache API
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => reg.unregister());
    });
  }
  if ('caches' in window) {
    caches.keys().then((names) => {
      names.forEach((name) => caches.delete(name));
    });
  }

  // CRITICAL FIX: On Readdy preview, NEVER auto-reload. The preview iframe
  // rebuilds on every file save, which changes __READDY_VERSION_ID__ and
  // triggers an infinite reload loop. The preview already handles cache busting
  // via the build system — manual reload is unnecessary and destructive here.
  if (!IS_READDY_PREVIEW && shouldReload()) {
    setReloadLock();
    // Set the new version key BEFORE reloading so we don't loop
    try { localStorage.setItem(APP_VERSION_KEY, CURRENT_VERSION); } catch { /* ignore */ }
    // Hard reload to fetch fresh JS chunks
    window.location.reload();
  }
}

// Normal path: versions match (or first visit). Set the version key.
try {
  localStorage.setItem(APP_VERSION_KEY, CURRENT_VERSION);
} catch { /* ignore */ }

// P2 + P6: Signal UI to show "new features shipped" toast — once per version
if (!IS_READDY_PREVIEW) {
  try {
    if (localStorage.getItem(APP_VERSION_SEEN_KEY) !== CURRENT_VERSION) {
      (window as unknown as Record<string, unknown>).__OFFGRID_NEW_VERSION__ = true;
      localStorage.setItem(APP_VERSION_SEEN_KEY, CURRENT_VERSION);
    }
  } catch { /* ignore */ }
}