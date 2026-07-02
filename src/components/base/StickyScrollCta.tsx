import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { trackEvent } from "@/lib/telemetry";

export default function StickyScrollCta() {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY;
      const viewportHeight = window.innerHeight;
      // Show after scrolling past first viewport, hide if near bottom
      const nearBottom = document.documentElement.scrollHeight - scrollY - viewportHeight < 200;
      setVisible(scrollY > viewportHeight * 0.6 && !nearBottom);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  if (dismissed || !visible) return null;

  const handleDismiss = () => {
    trackEvent("sticky_cta_dismissed");
    setDismissed(true);
    try { localStorage.setItem("offgrid_sticky_cta_dismissed", Date.now().toString()); } catch { /* ignore */ }
  };

  const handleCta = (label: string) => {
    trackEvent("sticky_cta_click", { label });
  };

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[90] px-4 py-3 transition-transform duration-300"
      style={{
        background: "rgba(248, 247, 244, 0.95)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        borderTop: "1px solid var(--color-border-light)",
        transform: visible ? "translateY(0)" : "translateY(100%)",
      }}
    >
      <div className="max-w-[1400px] mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: "var(--color-learn-10)" }}
          >
            <i className="ri-hammer-line text-sm" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="min-w-0 hidden sm:block">
            <p className="text-sm font-semibold truncate" style={{ color: "var(--color-ink)" }}>
              Ready to build your off-grid system?
            </p>
            <p className="text-[11px] truncate" style={{ color: "var(--color-ink-muted)" }}>
              Start free — no account required for sizing tools.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <Link
            to="/new-rig"
            onClick={() => handleCta("start_build")}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:-translate-y-0.5"
            style={{ background: "var(--color-learn)", boxShadow: "0 4px 16px rgba(45,106,79,0.25)" }}
          >
            <i className="ri-hammer-line text-[10px]" />
            Start My Rig
          </Link>
          <Link
            to="/electrical-basics"
            onClick={() => handleCta("learn_first")}
            className="hidden md:inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
            style={{ border: "1px solid var(--color-border-light)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-book-open-line text-[10px]" />
            Learn First
          </Link>
          <button
            onClick={handleDismiss}
            className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0"
            style={{ color: "var(--color-ink-faint)" }}
            aria-label="Dismiss"
          >
            <i className="ri-close-line text-xs" />
          </button>
        </div>
      </div>
    </div>
  );
}