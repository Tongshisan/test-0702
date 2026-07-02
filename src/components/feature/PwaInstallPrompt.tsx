/**
 * PwaInstallPrompt — Detects when PWA can be installed and shows a prompt
 * Uses the beforeinstallprompt event to capture the install prompt
 */
import { useState, useEffect, useCallback } from "react";
import { usePwaInstall } from "@/hooks/usePwaInstall";

export default function PwaInstallPrompt() {
  const { deferredPrompt, installed, promptInstall } = usePwaInstall();
  const [showPrompt, setShowPrompt] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (installed) return;
    const savedDismissed = localStorage.getItem("offgrid_pwa_dismissed");
    if (savedDismissed) {
      const dismissDate = new Date(savedDismissed);
      const daysSince = (Date.now() - dismissDate.getTime()) / (1000 * 60 * 60 * 24);
      if (daysSince < 7) {
        setDismissed(true);
      }
    }
  }, [installed]);

  useEffect(() => {
    if (deferredPrompt && !dismissed && !installed) {
      setShowPrompt(true);
    }
  }, [deferredPrompt, dismissed, installed]);

  const handleInstall = useCallback(async () => {
    const ok = await promptInstall();
    if (ok) {
      setShowPrompt(false);
    }
  }, [promptInstall]);

  const handleDismiss = useCallback(() => {
    setShowPrompt(false);
    setDismissed(true);
    localStorage.setItem("offgrid_pwa_dismissed", new Date().toISOString());
  }, []);

  if (!showPrompt || installed) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:w-80 z-[500] rounded-2xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-learn)", boxShadow: "0 8px 32px color-mix(in srgb, #000 12%, transparent)" }}>
      <div className="flex items-start gap-3 p-4">
        <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "var(--color-learn)15" }}>
          <i className="ri-download-cloud-line text-lg" style={{ color: "var(--color-learn)" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Add to Home Screen</p>
          <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
            Install DIY Off-Grid Advisor for quick access to your rig, Watt, and tools — even offline.
          </p>
          <div className="flex items-center gap-2 mt-3">
            <button
              onClick={handleInstall}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-learn)" }}
            >
              <i className="ri-add-circle-line text-xs" />
              Install
            </button>
            <button
              onClick={handleDismiss}
              className="px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
              style={{ color: "var(--color-ink-faint)" }}
            >
              Not now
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