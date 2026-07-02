/**
 * WattModalIntroChip — Compact page intro for inside modals
 *
 * Smaller than the full banner. Designed for modal headers or
 * just below the modal title. Disappears when dismissed.
 */

import { useState, useCallback } from "react";
import { useFirstVisit } from "@/hooks/useFirstVisit";
import { getPageIntro } from "./wattPageIntros";
import { useWatt } from "@/contexts/WattContext";

interface Props {
  pagePath: string;
  skip?: boolean;
  onDismiss?: () => void;
}

export default function WattModalIntroChip({ pagePath, skip = false, onDismiss }: Props) {
  const { hasSeen, markSeen } = useFirstVisit(pagePath);
  const [dismissing, setDismissing] = useState(false);
  const { openWatt } = useWatt();
  const intro = getPageIntro(pagePath);

  const handleDismiss = useCallback(() => {
    setDismissing(true);
    markSeen();
    onDismiss?.();
  }, [markSeen, onDismiss]);

  const handleAction = useCallback(() => {
    if (intro?.firstActionPrompt) {
      openWatt({ question: intro.firstActionPrompt, page: pagePath });
    }
    markSeen();
  }, [intro, openWatt, pagePath, markSeen]);

  if (skip || hasSeen === true || hasSeen === null || !intro) return null;

  return (
    <div
      className={`relative rounded-xl border mb-4 transition-all duration-400 ${
        dismissing ? "opacity-0 -translate-y-1 scale-[0.98]" : "opacity-100 translate-y-0 scale-100"
      }`}
      style={{
        background: "linear-gradient(135deg, rgba(34,197,94,0.04) 0%, rgba(8,145,178,0.02) 100%)",
        borderColor: "rgba(34,197,94,0.12)",
      }}
    >
      <div className="px-3 py-2.5 flex items-center gap-2.5">
        <div
          className="w-7 h-7 flex items-center justify-center rounded-lg flex-shrink-0"
          style={{ background: "rgba(34,197,94,0.08)" }}
        >
          <i className="ri-robot-line text-[11px]" style={{ color: "#22c55e" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold leading-snug" style={{ color: "var(--color-ink)" }}>
            {intro.headline}
          </p>
          <p className="text-[10px] leading-relaxed truncate" style={{ color: "var(--color-ink-muted)" }}>
            {intro.whatYouCanDo[0]}
          </p>
        </div>
        <button
          onClick={handleAction}
          className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap flex-shrink-0 transition-all hover:opacity-90"
          style={{ background: "#22c55e" }}
        >
          {intro.suggestedFirstAction}
        </button>
        <button
          onClick={handleDismiss}
          className="w-5 h-5 flex items-center justify-center rounded cursor-pointer flex-shrink-0"
          style={{ color: "var(--color-ink-faint)" }}
          title="Got it"
        >
          <i className="ri-close-line text-xs" />
        </button>
      </div>
    </div>
  );
}