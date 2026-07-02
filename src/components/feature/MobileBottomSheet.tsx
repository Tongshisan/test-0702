import { useState, useRef, useEffect, useCallback } from "react";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";

interface MobileBottomSheetProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title?: string;
  height?: "auto" | "half" | "full";
  hideDragHandle?: boolean;
}

export default function MobileBottomSheet({
  open,
  onClose,
  children,
  title,
  height = "auto",
  hideDragHandle = false,
}: MobileBottomSheetProps) {
  const isMobile = useIsMobile();
  const sheetRef = useRef<HTMLDivElement>(null);
  const [translateY, setTranslateY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const dragStartY = useRef(0);
  const startTranslateY = useRef(0);

  useLockBodyScroll(open && isMobile);

  const heightClass = {
    auto: "max-h-[85vh]",
    half: "h-[50vh]",
    full: "h-[calc(100vh-2rem)]",
  }[height];

  // Close on escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  // Reset translate on open
  useEffect(() => {
    if (open) setTranslateY(0);
  }, [open]);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    dragStartY.current = e.touches[0].clientY;
    startTranslateY.current = translateY;
    setIsDragging(true);
  }, [translateY]);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging) return;
    const delta = e.touches[0].clientY - dragStartY.current;
    if (delta > 0) {
      setTranslateY(delta);
    }
  }, [isDragging]);

  const handleTouchEnd = useCallback(() => {
    setIsDragging(false);
    if (translateY > 120) {
      onClose();
    } else {
      setTranslateY(0);
    }
  }, [translateY, onClose]);

  if (!open) return null;

  // Desktop: render as centered modal
  if (!isMobile) {
    return (
      <div
        className="fixed inset-0 z-[500] flex items-start justify-center pt-[15vh] px-4"
        style={{ background: "color-mix(in srgb, #000 50%, transparent)", backdropFilter: "blur(4px)" }}
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        <div
          ref={sheetRef}
          className={`w-full max-w-lg rounded-2xl overflow-hidden ${heightClass}`}
          style={{ background: "var(--color-card, #fff)", border: "1px solid var(--color-surface-border, #e0dbd0)", boxShadow: "0 24px 64px color-mix(in srgb, #000 18%, transparent)" }}
        >
          {title && (
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: "1px solid var(--color-surface-border, #e0dbd0)" }}>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink, #1c2b1e)" }}>{title}</p>
              <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint, #a0b0a4)" }}>
                <i className="ri-close-line text-sm" />
              </button>
            </div>
          )}
          <div className="overflow-y-auto" style={{ maxHeight: "calc(85vh - 4rem)" }}>
            {children}
          </div>
        </div>
      </div>
    );
  }

  // Mobile: bottom sheet
  return (
    <div
      className="fixed inset-0 z-[500] flex flex-col justify-end"
      style={{
        background: "color-mix(in srgb, #000 50%, transparent)",
        backdropFilter: "blur(4px)",
        touchAction: "none",
      }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={sheetRef}
        className={`w-full rounded-t-2xl overflow-hidden flex flex-col ${heightClass}`}
        style={{
          background: "var(--color-card, #fff)",
          transform: `translateY(${translateY}px)`,
          transition: isDragging ? "none" : "transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)",
          paddingBottom: "var(--safe-area-bottom, 0px)",
        }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Drag handle */}
        {!hideDragHandle && (
          <div className="flex justify-center pt-3 pb-1 cursor-grab active:cursor-grabbing">
            <div className="w-10 h-1 rounded-full" style={{ background: "var(--color-border, #e0dbd0)" }} />
          </div>
        )}

        {/* Header */}
        {title && (
          <div className="flex items-center justify-between px-5 py-3" style={{ borderBottom: "1px solid var(--color-surface-border, #e0dbd0)" }}>
            <p className="text-sm font-extrabold" style={{ color: "var(--color-ink, #1c2b1e)" }}>{title}</p>
            <button onClick={onClose} className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer" style={{ color: "var(--color-ink-faint, #a0b0a4)" }}>
              <i className="ri-close-line text-sm" />
            </button>
          </div>
        )}

        {/* Content */}
        <div className="overflow-y-auto flex-1 overscroll-contain" style={{ WebkitOverflowScrolling: "touch" }}>
          {children}
        </div>
      </div>
    </div>
  );
}