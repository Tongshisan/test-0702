import { useState, useEffect } from "react";
import { safeParseJson } from "@/lib/safeStorage";

interface Props {
  id: string;
  children: React.ReactNode;
  title: string;
  description: string;
  position?: "top" | "bottom" | "left" | "right";
  delay?: number;
  duration?: number;
}

const DISMISSED_KEY = "offgrid_tooltip_dismissed_v1";

function getDismissed(): Set<string> {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    if (!raw) return new Set();
    return new Set(safeParseJson(raw, [] as string[]));
  } catch { return new Set(); }
}

function dismissTooltip(id: string) {
  try {
    const dismissed = getDismissed();
    dismissed.add(id);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...dismissed]));
  } catch { /* ignore */ }
}

export default function FirstTimeTooltip({
  id,
  children,
  title,
  description,
  position = "bottom",
  delay = 800,
  duration = 6000,
}: Props) {
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (getDismissed().has(id)) {
      setDismissed(true);
      return;
    }
    const timer = setTimeout(() => setVisible(true), delay);
    const autoHide = setTimeout(() => {
      setVisible(false);
      dismissTooltip(id);
      setDismissed(true);
    }, delay + duration);
    return () => { clearTimeout(timer); clearTimeout(autoHide); };
  }, [id, delay, duration]);

  const handleDismiss = () => {
    setVisible(false);
    dismissTooltip(id);
    setDismissed(true);
  };

  if (dismissed) return <>{children}</>;

  const posClasses = {
    top: "bottom-full left-1/2 -translate-x-1/2 mb-2",
    bottom: "top-full left-1/2 -translate-x-1/2 mt-2",
    left: "right-full top-1/2 -translate-y-1/2 mr-2",
    right: "left-full top-1/2 -translate-y-1/2 ml-2",
  };

  const arrowClasses = {
    top: "top-full left-1/2 -translate-x-1/2 border-l-[6px] border-r-[6px] border-t-[6px] border-l-transparent border-r-transparent border-t-white",
    bottom: "bottom-full left-1/2 -translate-x-1/2 border-l-[6px] border-r-[6px] border-b-[6px] border-l-transparent border-r-transparent border-b-white",
    left: "left-full top-1/2 -translate-y-1/2 border-t-[6px] border-b-[6px] border-l-[6px] border-t-transparent border-b-transparent border-l-white",
    right: "right-full top-1/2 -translate-y-1/2 border-t-[6px] border-b-[6px] border-r-[6px] border-t-transparent border-b-transparent border-r-white",
  };

  return (
    <div className="relative inline-block">
      {children}
      {visible && (
        <div
          className={`absolute z-[500] w-64 rounded-xl p-3.5 transition-all ${posClasses[position]}`}
          style={{
            background: "#fff",
            border: "1px solid #e0dbd0",
            boxShadow: "0 4px 20px rgba(28,43,30,0.10)",
            animation: "tooltipIn 0.22s cubic-bezier(0.16,1,0.3,1)",
          }}
        >
          <style>{`
            @keyframes tooltipIn {
              from { opacity: 0; transform: translateY(4px) scale(0.98); }
              to { opacity: 1; transform: translateY(0) scale(1); }
            }
          `}</style>
          <div className="flex items-start gap-2.5">
            <div className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "rgba(232,160,32,0.12)" }}>
              <i className="ri-lightbulb-flash-line text-xs" style={{ color: "#e8a020" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold mb-0.5" style={{ color: "#1c2b1e" }}>{title}</p>
              <p className="text-[11px] leading-relaxed" style={{ color: "#6b7c6e" }}>{description}</p>
            </div>
            <button
              onClick={handleDismiss}
              className="w-5 h-5 flex items-center justify-center rounded flex-shrink-0 cursor-pointer"
              style={{ color: "#c0c8c2" }}
            >
              <i className="ri-close-line text-xs" />
            </button>
          </div>
          {/* Arrow */}
          <div className={`absolute w-0 h-0 ${arrowClasses[position]}`} />
        </div>
      )}
    </div>
  );
}