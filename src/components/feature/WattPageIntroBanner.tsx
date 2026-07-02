/**
 * WattPageIntroBanner — Contextual first-time page explanation
 *
 * Shows a dismissable banner when a user visits a page for the first time.
 * Uses the page intros from wattPageIntros.ts for content.
 *
 * Design rules:
 * - Never blocks the user (dismissable in one click)
 * - Never repeats (tracked via useFirstVisit)
 * - Personalized when possible (mentions rig context)
 * - Brief: headline + 2 bullet points + 1 action CTA
 */

import { useState, useCallback } from "react";
import { useFirstVisit } from "@/hooks/useFirstVisit";
import { getPageIntro } from "./watt/wattPageIntros";
import { useWatt } from "@/contexts/WattContext";
import { useAuth } from "@/contexts/AuthContext";

interface Props {
  pagePath: string;
  /** Optional rig context for personalization */
  systemName?: string | null;
  systemType?: string | null;
  /** Optional: hide the banner even if first visit (e.g., wizard already explained it) */
  skip?: boolean;
  /** Called when user clicks the primary action */
  onAction?: (prompt: string) => void;
  /** Called when banner is dismissed */
  onDismiss?: () => void;
}

export default function WattPageIntroBanner({
  pagePath,
  systemName,
  systemType,
  skip = false,
  onAction,
  onDismiss,
}: Props) {
  const { hasSeen, markSeen } = useFirstVisit(pagePath);
  const [dismissing, setDismissing] = useState(false);
  const { openWatt } = useWatt();
  const { user } = useAuth();

  const intro = getPageIntro(pagePath);

  const handleDismiss = useCallback(() => {
    setDismissing(true);
    markSeen();
    onDismiss?.();
  }, [markSeen, onDismiss]);

  const handleAction = useCallback(() => {
    if (intro?.firstActionPrompt) {
      openWatt({ question: intro.firstActionPrompt, page: pagePath });
      onAction?.(intro.firstActionPrompt);
    }
    markSeen();
  }, [intro, openWatt, pagePath, onAction, markSeen]);

  // Don't show if: guest user, already seen, explicitly skipped, still loading, or no intro defined
  if (!user || skip || hasSeen === true || hasSeen === null || !intro) return null;

  const personalizedHeadline = systemName
    ? intro.headline.replace("your", `${systemName}'s`).replace("Your", `${systemName}'s`)
    : intro.headline;

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border mb-6 transition-all duration-500 ${
        dismissing ? "opacity-0 -translate-y-2 scale-[0.98]" : "opacity-100 translate-y-0 scale-100"
      }`}
      style={{
        background: "linear-gradient(135deg, rgba(34,197,94,0.04) 0%, rgba(8,145,178,0.03) 100%)",
        borderColor: "rgba(34,197,94,0.15)",
      }}
    >
      {/* Subtle top accent line */}
      <div
        className="absolute top-0 left-0 right-0 h-[2px]"
        style={{
          background: "linear-gradient(90deg, #22c55e 0%, #0891b2 50%, #22c55e 100%)",
          opacity: 0.4,
        }}
      />

      <div className="p-4 md:p-5">
        <div className="flex items-start gap-3">
          {/* Watt icon */}
          <div
            className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 mt-0.5"
            style={{ background: "rgba(34,197,94,0.10)" }}
          >
            <i className="ri-robot-line text-sm" style={{ color: "var(--color-success)" }} />
          </div>

          <div className="flex-1 min-w-0">
            {/* Headline */}
            <div className="flex items-start justify-between gap-2">
              <h3
                className="text-sm font-bold leading-snug"
                style={{ color: "var(--color-ink)" }}
              >
                {personalizedHeadline}
              </h3>
              <button
                onClick={handleDismiss}
                className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0 transition-colors"
                style={{ color: "var(--color-ink-faint)" }}
                title="Got it — don't show again"
                aria-label="Dismiss page introduction"
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            {/* What you can do bullets */}
            <ul className="mt-2 space-y-1">
              {intro.whatYouCanDo.map((point, i) => (
                <li key={i} className="flex items-start gap-2">
                  <i
                    className="ri-check-line text-[10px] mt-1 flex-shrink-0"
                    style={{ color: "var(--color-success)" }}
                  />
                  <span
                    className="text-[11px] leading-relaxed"
                    style={{ color: "var(--color-ink-muted)" }}
                  >
                    {point}
                  </span>
                </li>
              ))}
            </ul>

            {/* Action bar */}
            <div className="flex items-center gap-3 mt-3">
              <button
                onClick={handleAction}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-[11px] font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "var(--color-success)" }}
              >
                <i className="ri-sparkling-line text-[10px]" />
                {intro.suggestedFirstAction}
              </button>
              <button
                onClick={handleDismiss}
                className="text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors"
                style={{ color: "var(--color-ink-faint)" }}
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}