/**
 * SwUpdateToast — Soft-update prompt when a new service worker is waiting.
 * Uses the "updatefound" event from the SW registration, then asks the user
 * to reload. The SW uses skipWaiting on demand to activate immediately.
 */
import { useState, useEffect } from "react";

export default function SwUpdateToast() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let registration: ServiceWorkerRegistration | undefined;

    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return;
      registration = reg;

      const onUpdateFound = () => {
        const installing = reg.installing;
        if (!installing) return;
        installing.addEventListener("statechange", () => {
          if (installing.state === "installed" && navigator.serviceWorker.controller) {
            // New SW is installed but waiting — show toast
            setShow(true);
          }
        });
      };

      reg.addEventListener("updatefound", onUpdateFound);

      // Also check if there's already a waiting worker on mount
      if (reg.waiting && navigator.serviceWorker.controller) {
        setShow(true);
      }

      return () => {
        reg.removeEventListener("updatefound", onUpdateFound);
      };
    });

    // Listen for messages from the SW (e.g., "skipWaiting" done)
    const onMessage = (e: MessageEvent) => {
      if (e.data && e.data.type === "SW_ACTIVATED") {
        window.location.reload();
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, []);

  const handleUpdate = () => {
    if (!navigator.serviceWorker.controller) {
      window.location.reload();
      return;
    }
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg?.waiting) {
        reg.waiting.postMessage({ type: "SKIP_WAITING" });
      } else {
        window.location.reload();
      }
    });
  };

  const handleDismiss = () => setShow(false);

  if (!show) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 z-[500] rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-learn)", boxShadow: "0 8px 32px color-mix(in srgb, #000 12%, transparent)" }}>
      <div className="flex items-start gap-3 p-4">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn)15" }}>
          <i className="ri-refresh-line text-lg" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Update available</p>
          <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            A new version of DIY Off-Grid Advisor is ready. Update now for the latest features and fixes.
          </p>
          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={handleUpdate}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-refresh-line text-xs" />
              Update now
            </button>
            <button
              onClick={handleDismiss}
              className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{ color: "var(--color-ink-faint)" }}
            >
              Later
            </button>
          </div>
        </div>
        <button
          onClick={handleDismiss}
          className="w-6 h-6 flex items-center justify-center rounded-full cursor-pointer flex-shrink-0"
          style={{ color: "var(--color-ink-faint)" }}
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>
    </div>
  );
}