import { createContext, useContext, useState, useCallback, useRef } from "react";

export type ToastType = "success" | "error" | "info";

interface Toast {
  id: string;
  message: string;
  type: ToastType;
  subtext?: string;
  action?: { label: string; onClick: () => void };
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType, subtext?: string, action?: { label: string; onClick: () => void }) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timerRefs = useRef<Record<string, ReturnType<typeof setTimeout>>>();

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (timerRefs.current) {
      clearTimeout(timerRefs.current[id]);
      delete timerRefs.current[id];
    }
  }, []);

  const showToast = useCallback((message: string, type: ToastType = "success", subtext?: string, action?: { label: string; onClick: () => void }) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type, subtext, action }]);
    if (!timerRefs.current) timerRefs.current = {};
    timerRefs.current[id] = setTimeout(() => removeToast(id), action ? 8000 : 4500);
  }, [removeToast]);

  const iconMap: Record<ToastType, string> = {
    success: "ri-checkbox-circle-fill",
    error: "ri-error-warning-fill",
    info: "ri-information-fill",
  };

  const colorMap: Record<ToastType, { bg: string; border: string; icon: string; bar: string; text: string; subtext: string }> = {
    success: { bg: "bg-[#1a1a1e]", border: "border-[#22c55e]/30",  icon: "text-[#22c55e]",  bar: "bg-[#22c55e]", text: "text-white", subtext: "text-white/60" },
    error:   { bg: "bg-[#1a1a1e]", border: "border-[#ef4444]/30",   icon: "text-[#ef4444]",   bar: "bg-[#ef4444]", text: "text-white", subtext: "text-white/60" },
    info:    { bg: "bg-[#1a1a1e]", border: "border-[#3b82f6]/30",    icon: "text-[#3b82f6]",    bar: "bg-[#3b82f6]", text: "text-white", subtext: "text-white/60" },
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      <div className="fixed bottom-6 right-6 z-[99999] flex flex-col gap-3 pointer-events-none max-md:top-4 max-md:bottom-auto max-md:left-1/2 max-md:right-auto max-md:-translate-x-1/2" style={{ isolation: "isolate" }}>
        {toasts.map((toast) => {
          const c = colorMap[toast.type];
          return (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-3 ${c.bg} border ${c.border} rounded-2xl px-4 py-3.5 min-w-[280px] max-w-[360px] shadow-xl animate-slide-in-right`}
              style={{ animation: "slideInRight 0.3s cubic-bezier(0.34,1.56,0.64,1) both", opacity: 1 }}
            >
              <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i className={`${iconMap[toast.type]} ${c.icon} text-lg`} />
              </div>

              <div className="flex-1 min-w-0">
                <p className={`text-sm font-semibold leading-snug ${c.text}`}>{toast.message}</p>
                {toast.subtext && (
                  <p className={`text-xs mt-0.5 leading-snug ${c.subtext}`}>{toast.subtext}</p>
                )}
                {toast.action && (
                  <button
                    onClick={() => { toast.action?.onClick(); removeToast(toast.id); }}
                    className="mt-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors bg-white/15 text-white hover:bg-white/25"
                  >
                    {toast.action.label}
                  </button>
                )}
              </div>

              <button
                onClick={() => removeToast(toast.id)}
                className="w-5 h-5 flex items-center justify-center text-white/60 hover:text-white transition-colors cursor-pointer flex-shrink-0 mt-0.5"
              >
                <i className="ri-close-line text-sm" />
              </button>

              <div
                className={`absolute bottom-0 left-0 h-[2px] ${c.bar} rounded-b-2xl opacity-50`}
                style={{ animation: "shrinkBar 4.5s linear forwards", width: "100%" }}
              />
            </div>
          );
        })}
      </div>

      <style>{`
        @keyframes slideInRight {
          from { opacity: 0; transform: translateX(40px) scale(0.95); }
          to   { opacity: 1; transform: translateX(0)    scale(1);    }
        }
        @keyframes shrinkBar {
          from { width: 100%; }
          to   { width: 0%;   }
        }
      `}</style>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}