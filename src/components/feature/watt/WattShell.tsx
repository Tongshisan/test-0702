/**
 * WattShell — Panel container with theme-aware shell
 * 
 * Philosophy:
 * - No hardcoded dark colors. Uses CSS vars for everything.
 * - Clean, spacious layout inspired by best-in-class AI chat (Claude, ChatGPT)
 * - Mobile-first: full-screen on mobile, elegant centered modal on desktop
 * - Three-column layout: sidebar | chat | artifacts (optional)
 */

import { useRef, useCallback } from "react";
import { soundManager } from "@/lib/soundManager";

interface Props {
  children: React.ReactNode;
  onClose: () => void;
  showArtifacts?: boolean;
}

export default function WattShell({ children, onClose, showArtifacts }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const touchStartY = useRef(0);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;
    if (deltaY > 120 && window.innerWidth < 640) {
      soundManager.play("click");
      onClose();
    }
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[400] flex items-end sm:items-center justify-end sm:justify-center"
      style={{ background: "color-mix(in srgb, #000 45%, transparent)", backdropFilter: "blur(12px)" }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Watt AI Assistant"
    >
      <div
        ref={panelRef}
        className={`
          w-full sm:rounded-2xl flex flex-col overflow-hidden relative
          h-[100dvh] sm:h-[85vh] md:h-[88vh]
          sm:max-w-[520px] md:max-w-[720px] lg:max-w-[940px] xl:max-w-[1100px]
        `}
        style={{
          background: "var(--color-watt-bg)",
          border: "1px solid var(--color-watt-border)",
          boxShadow: "0 32px 100px color-mix(in srgb, #000 35%, transparent)",
          animation: "wattSlideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        }}
        onClick={(e) => e.stopPropagation()}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <style>{`
          @keyframes wattSlideUp {
            from { opacity: 0; transform: translateY(16px) scale(0.98); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }
          .watt-scroll::-webkit-scrollbar { width: 5px; }
          .watt-scroll::-webkit-scrollbar-track { background: transparent; }
          .watt-scroll::-webkit-scrollbar-thumb { background: var(--color-watt-border); border-radius: 10px; }
        `}</style>
        {children}
      </div>
    </div>
  );
}