import { useEffect } from "react";
import { createPortal } from "react-dom";
import { usePalette } from "@/hooks/usePalette";
import { useLockBodyScroll } from "@/hooks/useLockBodyScroll";

interface ModalShellProps {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  maxWidth?: string;
  maxHeight?: string;
  title?: string;
  icon?: string;
  hideCloseButton?: boolean;
}

export default function ModalShell({
  open,
  onClose,
  children,
  maxWidth = "28rem",
  maxHeight = "85vh",
  title,
  icon,
  hideCloseButton = false,
}: ModalShellProps) {
  const palette = usePalette();
  useLockBodyScroll(open);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    if (open) window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[500] flex items-center justify-center p-4 overscroll-contain"
      style={{ background: "rgba(10,20,12,0.65)", backdropFilter: "blur(8px)" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="flex items-center justify-center w-full">
        <div
          className="w-full rounded-2xl overflow-hidden flex flex-col"
          style={{
            maxWidth,
            maxHeight,
            background: "var(--color-card, #fff)",
            border: "1px solid var(--color-surface-border, #e0dbd0)",
            boxShadow: "0 24px 64px color-mix(in srgb, #000 12%, transparent)",
          }}
        >
          {/* Header */}
          {(title || !hideCloseButton) && (
            <div
              className="flex items-center justify-between px-5 py-4 flex-shrink-0"
              style={{ borderBottom: "1px solid var(--color-surface-border, #e0dbd0)" }}
            >
              <div className="flex items-center gap-2.5">
                {icon && (
                  <div
                    className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
                    style={{ background: `${palette.learn}12` }}
                  >
                    <i className={`${icon} text-sm`} style={{ color: palette.learn }} />
                  </div>
                )}
                {title && (
                  <p className="text-sm font-extrabold" style={{ color: "var(--color-ink, #1c2b1e)" }}>
                    {title}
                  </p>
                )}
              </div>
              {!hideCloseButton && (
                <button
                  onClick={onClose}
                  className="w-9 h-9 flex items-center justify-center rounded-lg cursor-pointer transition-colors"
                  style={{ color: "var(--color-ink-faint, #a0b0a4)", minWidth: "36px", minHeight: "36px" }}
                  onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "var(--color-surface-muted, #f0ece4)"; }}
                  onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                >
                  <i className="ri-close-line text-sm" />
                </button>
              )}
            </div>
          )}

          {/* Content */}
          <div className="overflow-y-auto" style={{ color: "var(--color-ink, #1c2b1e)" }}>
            {children}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}