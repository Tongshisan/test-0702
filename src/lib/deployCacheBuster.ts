/**
 * DeployCacheBuster — Automatic cache invalidation on new publishes.
 *
 * Reads the build version from a meta tag and compares it against the
 * last-seen version in localStorage. If different, clears all SW caches
 * and forces a hard reload.
 *
 * This eliminates the need for manual DevTools clearing after every publish.
 */

const VERSION_META_KEY = "offgrid_sw_version";
const LAST_VERSION_KEY = "offgrid_last_seen_version";
const SW_CLEAR_KEY = "offgrid_sw_cleared";
const DEVTOOLS_CLEARED_KEY = "offgrid_devtools_cleared";

export function checkForNewDeploy(): void {
  if (typeof window === "undefined" || !navigator.serviceWorker) return;

  const meta = document.querySelector('meta[name="app-version"]');
  const currentVersion = meta?.getAttribute("content") ?? "unknown";
  const lastVersion = (() => {
    try { return localStorage.getItem(LAST_VERSION_KEY); }
    catch { return null; }
  })();

  // First visit ever — just record the version, no action needed
  if (!lastVersion) {
    try { localStorage.setItem(LAST_VERSION_KEY, currentVersion); } catch { /* ignore */ }
    return;
  }

  // Same version — nothing to do
  if (lastVersion === currentVersion) return;

  console.log(`[DeployCacheBuster] New version detected: ${lastVersion} → ${currentVersion}. Clearing caches...`);

  // 1. Unregister service workers
  navigator.serviceWorker.getRegistrations().then((regs) => {
    for (const reg of regs) {
      reg.unregister();
      console.log("[DeployCacheBuster] Unregistered SW:", reg.scope);
    }
  });

  // 2. Clear all caches
  if ("caches" in window) {
    caches.keys().then((names) => {
      for (const name of names) {
        caches.delete(name);
        console.log("[DeployCacheBuster] Deleted cache:", name);
      }
    });
  }

  // 3. Clear localStorage version markers (but keep new version)
  try {
    localStorage.removeItem(SW_CLEAR_KEY);
    localStorage.removeItem(DEVTOOLS_CLEARED_KEY);
    localStorage.setItem(LAST_VERSION_KEY, currentVersion);
  } catch { /* ignore */ }

  // 4. Reload with cache-bust — but only once per version change
  const hasReloaded = sessionStorage.getItem("offgrid_version_reload");
  if (!hasReloaded) {
    sessionStorage.setItem("offgrid_version_reload", currentVersion);
    const url = new URL(window.location.href);
    url.searchParams.set("_v", currentVersion);
    url.searchParams.delete("v"); // remove old style
    window.location.replace(url.toString());
  }
}

/**
 * Call this on app startup (e.g. in App.tsx useEffect).
 */
export function initDeployCacheBuster(): void {
  // Run after a short delay so the page has rendered
  setTimeout(checkForNewDeploy, 500);
}