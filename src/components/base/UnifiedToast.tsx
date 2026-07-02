/**
 * UnifiedToast — Single toast system with priority levels
 *
 * Priority levels:
 * - critical: Persistent until dismissed, sound/haptic, top-center position
 * - warning: Auto-dismiss 8s, bottom-right, progress bar
 * - success: Auto-dismiss 4s, bottom-right
 * - info: Auto-dismiss 3s, bottom-right
 *
 * Replaces: ToastContext, NotificationToast, AchievementToast
 */

import { createContext, useContext, useState, useCallback, useRef, useEffect } from "react";

export type ToastPriority = "critical" | "warning" | "success" | "info";

interface Toast {
  id: string;
  message: string;
  priority: ToastPriority;
  subtext?: string;
  action?: { label: string; onClick: () => void };
  icon?: string;
  groupKey?: string;
}

interface ToastContextValue {
  showToast: (message: string, priority?: ToastPriority, subtext?: string, action?: { label: string; onClick: () => void }, icon?: string, groupKey?: string) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const PRIORITY_CONFIG: Record<ToastPriority, {
  icon: string;
  bgClass: string;
  borderClass: string;
  iconClass: string;
  barClass: string;
  textClass: string;
  subtextClass: string;
  closeClass: string;
  duration: number;
  position: "top-center" | "bottom-right";
}> = {
  critical: {
    icon: "ri-alarm-warning-fill",
    bgClass: "bg-secondary-500",
    borderClass: "border-secondary-300/40",
    iconClass: "text-background-50",
    barClass: "bg-background-50",
    textClass: "text-background-50",
    subtextClass: "text-background-50/60",
    closeClass: "text-background-50/60 hover:text-background-50",
    duration: 0,
    position: "top-center",
  },
  warning: {
    icon: "ri-error-warning-fill",
    bgClass: "bg-accent-500",
    borderClass: "border-accent-300/35",
    iconClass: "text-background-50",
    barClass: "bg-background-50",
    textClass: "text-background-50",
    subtextClass: "text-background-50/60",
    closeClass: "text-background-50/60 hover:text-background-50",
    duration: 8000,
    position: "bottom-right",
  },
  success: {
    icon: "ri-checkbox-circle-fill",
    bgClass: "bg-primary-500",
    borderClass: "border-primary-300/30",
    iconClass: "text-background-50",
    barClass: "bg-background-50",
    textClass: "text-background-50",
    subtextClass: "text-background-50/60",
    closeClass: "text-background-50/60 hover:text-background-50",
    duration: 4000,
    position: "bottom-right",
  },
  info: {
    icon: "ri-information-fill",
    bgClass: "bg-background-50",
    borderClass: "border-background-200/70",
    iconClass: "text-foreground-400",
    barClass: "bg-foreground-400",
    textClass: "text-foreground-950",
    subtextClass: "text-foreground-600",
    closeClass: "text-foreground-400 hover:text-foreground-950",
    duration: 3000,
    position: "bottom-right",
  },
};

export function UnifiedToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timerRefs = useRef<Record<string, ReturnType<typeof setTimeout>>>();
  const groupCounts = useRef<Record<string, number>>();

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    clearTimeout(timerRefs.current[id]);
    delete timerRefs.current[id];
  }, []);

  const showToast = useCallback((
    message: string,
    priority: ToastPriority = "info",
    subtext?: string,
    action?: { label: string; onClick: () => void },
    icon?: string,
    groupKey?: string
  ) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const config = PRIORITY_CONFIG[priority];

    if (groupKey) {
      const existing = toasts.find((t) => t.groupKey === groupKey);
      if (existing) {
        groupCounts.current[groupKey] = (groupCounts.current[groupKey] || 1) + 1;
        setToasts((prev) =>
          prev.map((t) =>
            t.id === existing.id
              ? { ...t, message: `${message} (${groupCounts.current[groupKey]} new)` }
              : t
          )
        );
        return;
      }
      groupCounts.current[groupKey] = 1;
    }

    setToasts((prev) => {
      const filtered = prev.filter((t) => t.priority === "critical").length >= 4
        ? prev.slice(-3)
        : prev.filter((t) => t.priority !== "critical").slice(-2).concat(prev.filter((t) => t.priority === "critical"));
      return [...filtered, { id, message, priority, subtext, action, icon, groupKey }].slice(-4);
    });

    if (config.duration > 0) {
      timerRefs.current[id] = setTimeout(() => dismissToast(id), config.duration);
    }
  }, [toasts, dismissToast]);

  useEffect(() => {
    const criticalOrWarning = toasts.filter((t) => t.priority === "critical" || t.priority === "warning");
    if (criticalOrWarning.length > 0 && "vibrate" in navigator) {
      navigator.vibrate(criticalOrWarning[0].priority === "critical" ? [200, 100, 200] : [100]);
    }
  }, [toasts]);

  const criticalToasts = toasts.filter((t) => t.priority === "critical");
  const otherToasts = toasts.filter((t) => t.priority !== "critical");

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}

      {criticalToasts.length > 0 && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[99999] flex flex-col gap-3 pointer-events-none w-full max-w-lg px-4" style={{ isolation: "isolate" }}>
          {criticalToasts.map((toast) => (
            <CriticalToast key={toast.id} toast={toast} onDismiss={() => dismissToast(toast.id)} />
          ))}
        </div>
      )}

      {otherToasts.length > 0 && (
        <div className="fixed bottom-6 right-6 z-[99999] flex flex-col gap-3 pointer-events-none" style={{ isolation: "isolate" }}>
          {otherToasts.map((toast) => (
            <StandardToast key={toast.id} toast={toast} onDismiss={() => dismissToast(toast.id)} />
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
}

function CriticalToast({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const config = PRIORITY_CONFIG.critical;
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((p) => (p === 100 ? 95 : 100));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className={`pointer-events-auto w-full rounded-2xl overflow-hidden shadow-2xl border-2 backdrop-blur-md ${config.borderClass} ${config.bgClass}`}
      style={{
        animation: "criticalPulse 2s ease-in-out infinite",
      }}
    >
      <div className="flex items-start gap-3 p-4">
        <div className={`w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0 bg-primary-500/20`}>
          <i className={`${toast.icon ?? config.icon} text-xl ${config.iconClass}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-bold ${config.textClass}`}>{toast.message}</p>
          {toast.subtext && (
            <p className={`text-xs mt-1 ${config.subtextClass}`}>{toast.subtext}</p>
          )}
          {toast.action && (
            <button
              onClick={() => { toast.action!.onClick(); onDismiss(); }}
              className="mt-2 text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer whitespace-nowrap bg-primary-500 text-background-50 hover:bg-primary-600 transition-colors"
            >
              {toast.action.label}
            </button>
          )}
        </div>
        <button
          onClick={onDismiss}
          className={`w-6 h-6 flex items-center justify-center rounded-lg transition-colors cursor-pointer flex-shrink-0 ${config.closeClass}`}
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>
      <div className="h-1 w-full">
        <div
          className={`h-full ${config.barClass}`}
          style={{
            opacity: progress / 100,
            transition: "opacity 0.5s ease",
          }}
        />
      </div>
      <style>{`
        @keyframes criticalPulse {
          0%, 100% { box-shadow: 0 0 0 0 oklch(var(--secondary-500) / 0.25); }
          50% { box-shadow: 0 0 20px 4px oklch(var(--secondary-500) / 0.15); }
        }
      `}</style>
    </div>
  );
}

function StandardToast({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const config = PRIORITY_CONFIG[toast.priority];
  const duration = config.duration;

  return (
    <div
      className={`pointer-events-auto min-w-[300px] max-w-[380px] rounded-2xl overflow-hidden shadow-xl border backdrop-blur-md ${config.borderClass} ${config.bgClass}`}
      style={{
        animation: "toastSlideIn 0.3s cubic-bezier(0.34,1.56,0.64,1) both",
      }}
    >
      <div className="flex items-start gap-3 px-4 py-3.5">
        <div className="w-5 h-5 flex items-center justify-center flex-shrink-0 mt-0.5">
          <i className={`${toast.icon ?? config.icon} text-lg ${config.iconClass}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-sm font-semibold leading-snug ${config.textClass}`}>{toast.message}</p>
          {toast.subtext && (
            <p className={`text-xs mt-0.5 ${config.subtextClass}`}>{toast.subtext}</p>
          )}
          {toast.action && (
            <button
              onClick={() => { toast.action!.onClick(); onDismiss(); }}
              className={`mt-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${config.iconClass}`}
            >
              {toast.action.label} &rarr;
            </button>
          )}
        </div>
        <button
          onClick={onDismiss}
          className={`w-5 h-5 flex items-center justify-center transition-colors cursor-pointer flex-shrink-0 mt-0.5 ${config.closeClass}`}
        >
          <i className="ri-close-line text-sm" />
        </button>
      </div>
      {duration > 0 && (
        <div className="h-[2px] w-full bg-white/10">
          <div
            className={`h-full ${config.barClass}`}
            style={{
              animation: `shrinkBar ${duration}ms linear forwards`,
              width: "100%",
            }}
          />
        </div>
      )}
      <style>{`
        @keyframes toastSlideIn {
          from { opacity: 0; transform: translateX(40px) scale(0.95); }
          to   { opacity: 1; transform: translateX(0) scale(1); }
        }
        @keyframes shrinkBar {
          from { width: 100%; }
          to   { width: 0%; }
        }
      `}</style>
    </div>
  );
}

export function useUnifiedToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useUnifiedToast must be used within UnifiedToastProvider");
  return ctx;
}