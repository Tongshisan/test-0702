/**
 * MobileSidebarDrawer — Bottom-sheet drawer for sidebar content on mobile.
 *
 * Usage: wrap any sidebar content. On desktop, children render inline.
 * On mobile (lg:hidden), a FAB opens a bottom sheet with the same content.
 */

import { useState, useCallback, useEffect } from "react";
import { createPortal } from "react-dom";

interface MobileSidebarDrawerProps {
  children: React.ReactNode;
  /** Icon for the FAB */
  fabIcon?: string;
  /** Label for the FAB */
  fabLabel?: string;
  className?: string;
}

export default function MobileSidebarDrawer({
  children,
  fabIcon = "ri-layout-right-line",
  fabLabel = "More",
  className = "",
}: MobileSidebarDrawerProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const close = useCallback(() => setOpen(false), []);

  // Lock body scroll when open
  useEffect(() => {
    if (open) {
      const original = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = original;
      };
    }
  }, [open]);

  // Close on ESC
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, close]);

  return (
    <>
      {/* Desktop: render inline, hidden on mobile */}
      <div className={`hidden lg:block ${className}`}>{children}</div>

      {/* Mobile: FAB trigger */}
      <div className="lg:hidden">
        <button
          onClick={() => setOpen(true)}
          className="fixed bottom-6 right-6 z-[60] flex items-center gap-2 px-4 py-3 rounded-full shadow-lg cursor-pointer whitespace-nowrap transition-transform active:scale-95"
          style={{
            background: "var(--color-card)",
            color: "var(--color-ink)",
            border: "1px solid var(--color-surface-border)",
            boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
          }}
          aria-label="Open sidebar"
        >
          <i className={`${fabIcon} text-sm`} />
          <span className="text-xs font-semibold">{fabLabel}</span>
        </button>

        {/* Bottom sheet */}
        {mounted &&
          open &&
          createPortal(
            <div className="fixed inset-0 z-[70]" aria-modal="true" role="dialog">
              {/* Backdrop */}
              <div
                className="absolute inset-0 bg-black/30 transition-opacity"
                onClick={close}
                aria-hidden="true"
              />

              {/* Sheet */}
              <div
                className="absolute bottom-0 left-0 right-0 max-h-[85vh] overflow-y-auto rounded-t-2xl transition-transform"
                style={{
                  background: "var(--color-card)",
                  animation: "sheetSlideUp 0.25s ease-out",
                }}
              >
                {/* Drag handle */}
                <div className="flex justify-center pt-3 pb-1 sticky top-0 bg-inherit z-10">
                  <div
                    className="w-10 h-1 rounded-full"
                    style={{ background: "var(--color-surface-border)" }}
                  />
                </div>

                {/* Header */}
                <div className="flex items-center justify-between px-5 pb-3">
                  <p
                    className="text-sm font-bold"
                    style={{ color: "var(--color-ink)" }}
                  >
                    {fabLabel}
                  </p>
                  <button
                    onClick={close}
                    className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
                    style={{ background: "var(--color-surface-subtle)" }}
                    aria-label="Close"
                  >
                    <i
                      className="ri-close-line text-sm"
                      style={{ color: "var(--color-ink-muted)" }}
                    />
                  </button>
                </div>

                {/* Content */}
                <div className="px-5 pb-8 space-y-4">{children}</div>
              </div>
            </div>,
            document.body
          )}
      </div>

      {/* Sheet animation keyframes */}
      <style>{`
        @keyframes sheetSlideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>
    </>
  );
}