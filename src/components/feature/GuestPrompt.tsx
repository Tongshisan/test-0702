/**
 * GuestPrompt — Inline "join to unlock" CTA for guests
 * Shows contextual signup prompt without redirecting to auth page immediately.
 * Replaces hard auth redirects with soft, contextual nudges.
 */

import { useNavigate, Link } from "react-router-dom";

interface GuestPromptProps {
  action: string;               // e.g. "post a question", "list your gear"
  benefit?: string;           // e.g. "Your build is already saved — just sign up to publish it."
  context?: "inline" | "card" | "banner" | "modal";
  color?: string;
  icon?: string;
  onDismiss?: () => void;
  compact?: boolean;
}

export default function GuestPrompt({
  action,
  benefit,
  context = "banner",
  color = "var(--color-learn)",
  icon = "ri-lock-unlock-line",
  onDismiss,
  compact = false,
}: GuestPromptProps) {
  const navigate = useNavigate();

  if (context === "modal") {
    return (
      <div className="fixed inset-0 z-[400] flex items-center justify-center p-4" style={{ background: "color-mix(in srgb, #000 45%, transparent)" }}>
        <div className="relative w-full max-w-sm rounded-2xl p-6 text-center" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
          {onDismiss && (
            <button onClick={onDismiss} className="absolute top-3 right-3 w-8 h-8 flex items-center justify-center rounded-full cursor-pointer" style={{ background: "#f0ece4" }}>
              <i className="ri-close-line text-sm" style={{ color: "#6b7c6e" }} />
            </button>
          )}
          <div className="w-14 h-14 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: `${color}12`, border: `1px solid ${color}25` }}>
            <i className={`${icon} text-2xl`} style={{ color }} />
          </div>
          <h3 className="text-base font-black mb-2" style={{ color: "#1c2b1e" }}>Sign up to {action}</h3>
          {benefit && <p className="text-sm leading-relaxed mb-4" style={{ color: "#6b7c6e" }}>{benefit}</p>}
          <div className="flex flex-col gap-2">
            <Link
              to="/auth?intent=signup"
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-black text-white cursor-pointer whitespace-nowrap"
              style={{ background: color }}
            >
              <i className="ri-user-add-line" />
              Create free account
            </Link>
            <button
              onClick={() => onDismiss?.()}
              className="w-full py-2.5 rounded-xl text-sm font-semibold border cursor-pointer whitespace-nowrap"
              style={{ borderColor: "#e0dbd0", color: "#6b7c6e", background: "transparent" }}
            >
              Keep browsing
            </button>
          </div>
          <p className="text-[10px] mt-3" style={{ color: "#a0b0a4" }}>No credit card · 30 seconds · Your data carries over</p>
        </div>
      </div>
    );
  }

  if (context === "card") {
    return (
      <div className="rounded-xl p-4 flex flex-col items-center text-center gap-3" style={{ background: `${color}08`, border: `1px solid ${color}20` }}>
        <div className="w-10 h-10 flex items-center justify-center rounded-xl" style={{ background: `${color}12` }}>
          <i className={`${icon} text-base`} style={{ color }} />
        </div>
        <div>
          <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Sign up to {action}</p>
          {benefit && <p className="text-xs mt-1" style={{ color: "#6b7c6e" }}>{benefit}</p>}
        </div>
        <Link
          to="/auth?intent=signup"
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: color }}
        >
          <i className="ri-user-add-line" />
          Create free account
        </Link>
      </div>
    );
  }

  if (context === "inline") {
    return (
      <div className={`flex items-center gap-3 ${compact ? "px-3 py-2" : "px-4 py-3"} rounded-xl`} style={{ background: `${color}08`, border: `1px solid ${color}20` }}>
        <div className={`${compact ? "w-6 h-6" : "w-8 h-8"} flex items-center justify-center rounded-lg flex-shrink-0`} style={{ background: `${color}12` }}>
          <i className={`${icon} ${compact ? "text-xs" : "text-sm"}`} style={{ color }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`${compact ? "text-xs" : "text-sm"} font-bold`} style={{ color: "#1c2b1e" }}>
            Sign up to {action}
          </p>
          {benefit && !compact && <p className="text-xs mt-0.5" style={{ color: "#6b7c6e" }}>{benefit}</p>}
        </div>
        <Link
          to="/auth?intent=signup"
          className={`flex items-center gap-1.5 ${compact ? "px-2.5 py-1.5 text-[11px]" : "px-3 py-2 text-xs"} font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0 rounded-lg`}
          style={{ background: color }}
        >
          <i className="ri-user-add-line" />
          Join
        </Link>
      </div>
    );
  }

  // Default banner
  return (
    <div className="flex items-center gap-3 px-4 py-3 rounded-xl" style={{ background: `${color}08`, border: `1px solid ${color}20` }}>
      <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${color}12` }}>
        <i className={`${icon} text-sm`} style={{ color }} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold" style={{ color: "#1c2b1e" }}>Sign up to {action}</p>
        {benefit && <p className="text-xs mt-0.5" style={{ color: "#6b7c6e" }}>{benefit}</p>}
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <Link
          to="/auth?intent=signup"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold text-white cursor-pointer whitespace-nowrap"
          style={{ background: color }}
        >
          <i className="ri-user-add-line" />
          Join free
        </Link>
        {onDismiss && (
          <button onClick={onDismiss} className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "#a0b0a4" }}>
            <i className="ri-close-line text-xs" />
          </button>
        )}
      </div>
    </div>
  );
}