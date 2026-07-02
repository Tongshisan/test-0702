/**
 * WidgetBottomSheet — Mobile detail expansion for dashboard widgets
 * On mobile (< 768px), tapping a widget opens a bottom sheet with full detail.
 */

import { useState, useEffect, useCallback } from "react";

interface Props {
  children: React.ReactNode; // The widget content
  detailContent: React.ReactNode; // Full detail view shown in bottom sheet
  title: string;
  icon?: string;
  iconColor?: string;
}

export default function WidgetBottomSheet({ children, detailContent, title, icon, iconColor = "#f97316" }: Props) {
  const [open, setOpen] = useState(false);

  const handleOpen = useCallback(() => {
    if (window.innerWidth < 768) {
      setOpen(true);
      document.body.style.overflow = "hidden";
    }
  }, []);

  const handleClose = useCallback(() => {
    setOpen(false);
    document.body.style.overflow = "";
  }, []);

  useEffect(() => {
    return () => { document.body.style.overflow = ""; };
  }, []);

  return (
    <>
      <div onClick={handleOpen} className="cursor-pointer">
        {children}
      </div>

      {/* Mobile bottom sheet overlay */}
      {open && (
        <div
          className="fixed inset-0 z-[400] md:hidden flex flex-col justify-end"
          style={{ background: "color-mix(in srgb, #000 60%, transparent)", backdropFilter: "blur(4px)" }}
          onClick={(e) => { if (e.target === e.currentTarget) handleClose(); }}
        >
          <div
            className="flex flex-col max-h-[85vh] rounded-t-3xl overflow-hidden"
            style={{
              background: "#111",
              borderTop: "1px solid rgba(255,255,255,0.1)",
              animation: "sheetSlideUp 0.25s cubic-bezier(0.22, 1, 0.36, 1)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Handle */}
            <div className="flex justify-center pt-3 pb-1 flex-shrink-0">
              <div className="w-10 h-1 rounded-full" style={{ background: "rgba(255,255,255,0.2)" }} />
            </div>

            {/* Header */}
            <div className="flex items-center gap-3 px-5 py-3 border-b flex-shrink-0" style={{ borderColor: "rgba(255,255,255,0.06)" }}>
              {icon && (
                <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: `${iconColor}15` }}>
                  <i className={`${icon} text-sm`} style={{ color: iconColor }} />
                </div>
              )}
              <p className="text-sm font-extrabold text-white flex-1">{title}</p>
              <button
                onClick={handleClose}
                className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer"
                style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>

            {/* Detail content */}
            <div className="flex-1 overflow-y-auto px-5 py-4">
              {detailContent}
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes sheetSlideUp {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
      `}</style>
    </>
  );
}