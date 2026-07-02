/**
 * RigModalShell — Unified modal container for all rig operations
 *
 * All rig modals (new, edit, delete, select, intake) use this shell.
 * Light theme only, consistent rounded-2xl, backdrop-blur-sm,
 * and a single entrance animation.
 */
import { useEffect, useRef } from "react";

interface RigModalShellProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: string;
  iconColor?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  maxHeight?: string;
  zIndex?: number;
  /** If true, clicking backdrop won't close — user must use footer buttons */
  persistent?: boolean;
}

export default function RigModalShell({
  open,
  onClose,
  title,
  subtitle,
  icon,
  iconColor = "var(--color-learn)",
  children,
  footer,
  maxWidth = "540px",
  maxHeight = "calc(100vh - 48px)",
  zIndex = 400,
  persistent = false,
}: RigModalShellProps) {
  const contentRef = useRef<HTMLDivElement>(null);

  // Escape to close
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !persistent) onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose, persistent]);

  // Focus trap
  useEffect(() => {
    if (!open) return;
    const el = contentRef.current;
    if (!el) return;
    const focusable = el.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    );
    const first = focusable[0];
    first?.focus();

    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      if (focusable.length === 0) return;
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    el.addEventListener("keydown", trap);
    return () => el.removeEventListener("keydown", trap);
  }, [open]);

  // Lock body scroll
  useEffect(() => {
    if (open) {
      const original = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = original; };
    }
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 flex items-center justify-center p-4"
      style={{ zIndex, background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !persistent) onClose();
      }}
    >
      <div
        ref={contentRef}
        className="relative w-full flex flex-col rounded-2xl overflow-hidden"
        style={{
          maxWidth,
          maxHeight,
          background: "#ffffff",
          border: "1px solid #e0dbd0",
          animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 flex-shrink-0 border-b"
          style={{ borderColor: "#f0ece4" }}
        >
          <div className="flex items-center gap-3">
            {icon && (
              <div
                className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0"
                style={{ background: `${iconColor}15` }}
              >
                <i className={`${icon} text-base`} style={{ color: iconColor }} />
              </div>
            )}
            <div>
              <h2 className="text-sm font-extrabold" style={{ color: "#1c2b1e" }}>
                {title}
              </h2>
              {subtitle && (
                <p className="text-[11px] mt-0.5" style={{ color: "#9a9a8a" }}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {!persistent && (
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-xl cursor-pointer transition-colors"
              style={{ color: "#a0a89e" }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLElement).style.background = "#f0ece4";
                (e.currentTarget as HTMLElement).style.color = "#1c2b1e";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLElement).style.background = "transparent";
                (e.currentTarget as HTMLElement).style.color = "#a0a89e";
              }}
            >
              <i className="ri-close-line text-base" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-5 py-5">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div
            className="px-5 py-4 border-t flex-shrink-0 flex gap-3"
            style={{ borderColor: "#f0ece4", background: "#fafaf8" }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}