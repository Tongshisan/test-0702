/**
 * FloatingWattButton — Premium, refined Watt access
 *
 * A subtle floating button with a gentle ambient glow.
 * No aggressive animations. Just a quiet invitation.
 */

import { useState, useEffect, useCallback } from "react";
import { useWatt } from "@/contexts/WattContext";

export default function FloatingWattButton() {
  const { isOpen, openWatt } = useWatt();
  const [hasBeenClicked, setHasBeenClicked] = useState(() => {
    try { return localStorage.getItem("offgrid_floating_watt_clicked") === "1"; }
    catch { return false; }
  });
  const [dismissed, setDismissed] = useState(false);

  const handleClick = useCallback(() => {
    openWatt();
    if (!hasBeenClicked) {
      try { localStorage.setItem("offgrid_floating_watt_clicked", "1"); } catch { /* ignore */ }
      setHasBeenClicked(true);
    }
  }, [openWatt, hasBeenClicked]);

  const handleDismiss = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setDismissed(true);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { question?: string } | undefined;
      openWatt(detail?.question ? { question: detail.question } : undefined);
      if (!hasBeenClicked) {
        try { localStorage.setItem("offgrid_floating_watt_clicked", "1"); } catch { /* ignore */ }
        setHasBeenClicked(true);
      }
    };
    window.addEventListener("offgrid:open-watt", handler);
    return () => window.removeEventListener("offgrid:open-watt", handler);
  }, [openWatt, hasBeenClicked]);

  if (isOpen || dismissed) return null;

  return (
    <button
      onClick={handleClick}
      className="fixed z-[350] flex items-center gap-2 cursor-pointer transition-all hover:scale-105 active:scale-95 rounded-full md:rounded-2xl px-2.5 py-2.5 md:px-4 md:py-3 md:bottom-6 md:right-6 bottom-4 right-4"
      style={{
        background: "linear-gradient(135deg, var(--color-build) 0%, #1a5c3a 100%)",
        boxShadow: "0 4px 24px rgba(26,92,58,0.25), 0 0 0 1px rgba(255,255,255,0.06)",
      }}
      aria-label="Open Watt AI assistant"
    >
      <div className="w-5 h-5 flex items-center justify-center">
        <i className="ri-robot-line text-sm text-white" />
      </div>

      {/* Label only on desktop; mobile stays icon-only for compactness */}
      <span className="hidden md:inline text-xs font-bold text-white whitespace-nowrap">
        Ask Watt
      </span>

      {/* Green dot — hidden on mobile to save space */}
      <span className="hidden md:inline w-2 h-2 rounded-full flex-shrink-0" style={{ background: "#22c55e" }} />

      {/* Dismiss only on desktop */}
      {!hasBeenClicked && (
        <span
          onClick={handleDismiss}
          className="hidden md:flex w-5 h-5 items-center justify-center rounded-full cursor-pointer transition-colors hover:bg-white/20 ml-1"
          style={{ color: "rgba(255,255,255,0.5)" }}
          title="Hide"
        >
          <i className="ri-close-line text-xs" />
        </span>
      )}
    </button>
  );
}