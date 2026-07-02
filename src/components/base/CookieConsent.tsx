import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { usePalette } from "@/hooks/usePalette";
import { safeParseJson } from "@/lib/safeStorage";

const COOKIE_KEY = "offgrid_cookie_consent";

/** Returns true if consent has already been given in any format (splash or standalone banner) */
function hasConsentAlready(): boolean {
  try {
    const raw = localStorage.getItem(COOKIE_KEY);
    if (!raw) return false;
    // Plain string format: "accepted" or "declined"
    if (raw === "accepted" || raw === "declined") return true;
    // JSON format from SplashScreen: { accepted: true/false, date: "..." }
    const parsed = safeParseJson(raw, null) as { accepted?: boolean } | null;
    return typeof parsed?.accepted === "boolean";
  } catch {
    return !!localStorage.getItem(COOKIE_KEY);
  }
}

export default function CookieConsent() {
  const palette = usePalette();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // If consent was already given (via splash or a previous visit), never show
    if (hasConsentAlready()) return;
    // Small delay so the page settles before the banner appears
    const t = setTimeout(() => {
      // Re-check in case something wrote consent during the delay
      if (!hasConsentAlready()) setVisible(true);
    }, 2000);
    return () => clearTimeout(t);
  }, []);

  const handleAccept = () => {
    localStorage.setItem(COOKIE_KEY, "accepted");
    setVisible(false);
  };

  const handleDecline = () => {
    localStorage.setItem(COOKIE_KEY, "declined");
    setVisible(false);
  };

  if (!visible) return null;

  const T = {
    accent: palette.primary,
    bg: "var(--color-surface)",
    border: "var(--color-surface-border)",
    text: "var(--color-ink)",
    textMuted: "var(--color-ink-muted)",
    surface: "var(--color-surface-subtle)",
  };

  return (
    <div
      className="fixed bottom-4 left-4 right-4 md:left-auto md:right-6 md:max-w-sm z-[600] rounded-2xl p-4"
      style={{ background: T.bg, border: `1px solid ${T.border}`, boxShadow: "0 8px 32px color-mix(in srgb, #000 12%, transparent)" }}
    >
      <div className="flex items-start gap-3 mb-3">
        <div
          className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: `color-mix(in srgb, ${T.accent} 10%, transparent)` }}
        >
          <i className="ri-shield-check-line text-sm" style={{ color: T.accent }} />
        </div>
        <div>
          <p className="text-sm font-bold mb-1" style={{ color: T.text }}>We use cookies</p>
          <p className="text-xs leading-relaxed" style={{ color: T.textMuted }}>
            We use essential cookies to keep you logged in and remember your preferences. No tracking or advertising cookies.{" "}
            <Link to="/privacy" className="underline" style={{ color: T.accent }}>Privacy policy</Link>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={handleDecline}
          className="flex-1 py-2 rounded-xl text-xs font-semibold cursor-pointer transition-all hover:opacity-80 whitespace-nowrap"
          style={{ background: T.surface, border: `1px solid ${T.border}`, color: T.textMuted }}
        >
          Essential only
        </button>
        <button
          onClick={handleAccept}
          className="flex-1 py-2 rounded-xl text-xs font-bold cursor-pointer transition-opacity hover:opacity-90 whitespace-nowrap text-white"
          style={{ background: T.accent }}
        >
          Accept all
        </button>
      </div>
    </div>
  );
}