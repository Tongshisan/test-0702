/**
 * PointsToast — Real-time points feedback
 *
 * Shows a beautiful "+12 pts · Answer posted · 88 pts from Spotter" toast
 * every time points are awarded. Closes the broken feedback loop.
 *
 * Usage:
 *   import { firePointsToast } from "@/components/feature/PointsToast";
 *   firePointsToast({ pts: 12, action: "Answer posted", nextTier: "Spotter", ptsToNext: 88 });
 */

import { useEffect, useState, useCallback } from "react";

export interface PointsToastPayload {
  pts: number;
  action: string;
  nextTier?: string;
  ptsToNext?: number;
  tierUp?: boolean;
  newTier?: string;
  newTierColor?: string;
  newTierIcon?: string;
}

const TIER_COLORS: Record<string, string> = {
  scout:    "var(--color-success)",
  spotter:  "#38bdf8",
  sleuth:   "var(--color-warning)",
  guardian: "#e8a020",
  sentinel: "#ef4444",
};

const TIER_ICONS: Record<string, string> = {
  scout:    "ri-seedling-line",
  spotter:  "ri-eye-line",
  sleuth:   "ri-search-eye-line",
  guardian: "ri-shield-user-line",
  sentinel: "ri-star-line",
};

// ── Global event bus ──────────────────────────────────────────────────────────
export function firePointsToast(payload: PointsToastPayload) {
  window.dispatchEvent(new CustomEvent("offgrid:points-toast", { detail: payload }));
}

// ── Toast item ────────────────────────────────────────────────────────────────
interface ToastItem extends PointsToastPayload {
  id: string;
  visible: boolean;
}

export default function PointsToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.map((t) => t.id === id ? { ...t, visible: false } : t));
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 400);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const payload = (e as CustomEvent<PointsToastPayload>).detail;
      const id = `pts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const item: ToastItem = { ...payload, id, visible: true };
      setToasts((prev) => [...prev.slice(-2), item]);
      // Auto-dismiss after 5s (tier-up stays 7s)
      setTimeout(() => dismiss(id), payload.tierUp ? 7000 : 5000);
    };
    window.addEventListener("offgrid:points-toast", handler);
    return () => window.removeEventListener("offgrid:points-toast", handler);
  }, [dismiss]);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-[9990] flex flex-col gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <PointsToastItem key={toast.id} toast={toast} onDismiss={() => dismiss(toast.id)} />
      ))}
    </div>
  );
}

function PointsToastItem({ toast, onDismiss }: { toast: ToastItem; onDismiss: () => void }) {
  const tierColor = toast.newTierColor ?? (toast.nextTier ? TIER_COLORS[toast.nextTier.toLowerCase()] : "var(--color-success)");
  const tierIcon = toast.newTierIcon ?? (toast.nextTier ? TIER_ICONS[toast.nextTier.toLowerCase()] : "ri-add-circle-line");

  return (
    <div
      className="pointer-events-auto"
      style={{
        animation: toast.visible
          ? "ptsSlideIn 0.35s cubic-bezier(0.34,1.56,0.64,1) both"
          : "ptsSlideOut 0.3s ease-in both",
      }}
    >
      {toast.tierUp ? (
        // ── Tier-up variant — bigger, more celebratory ──
        <div
          className="rounded-2xl overflow-hidden min-w-[300px] max-w-[360px]"
          style={{
            background: "#0f1a0f",
            border: `1px solid ${tierColor}40`,
          }}
        >
          <div className="px-4 py-3.5 flex items-start gap-3">
            <div
              className="w-11 h-11 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `${tierColor}20` }}
            >
              <i className={`${toast.newTierIcon ?? "ri-star-line"} text-xl`} style={{ color: tierColor }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <span
                  className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
                  style={{ background: `${tierColor}20`, color: tierColor }}
                >
                  Tier Up!
                </span>
              </div>
              <p className="text-sm font-black text-white leading-snug">
                You&apos;re now a {toast.newTier}
              </p>
              <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.45)" }}>
                +{toast.pts} pts · {toast.action}
              </p>
            </div>
            <button
              onClick={onDismiss}
              className="w-5 h-5 flex items-center justify-center text-white/20 hover:text-white/50 transition-colors cursor-pointer flex-shrink-0 mt-0.5"
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
          <div className="h-[2px]" style={{ background: `linear-gradient(to right, ${tierColor}, transparent)` }} />
        </div>
      ) : (
        // ── Standard points variant ──
        <div
          className="rounded-xl overflow-hidden min-w-[260px] max-w-[340px]"
          style={{
            background: "#0f1a0f",
            border: "1px solid rgba(34,197,94,0.2)",
          }}
        >
          <div className="px-4 py-3 flex items-center gap-3">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0"
              style={{ background: "rgba(34,197,94,0.15)" }}
            >
              <i className={`${tierIcon} text-sm`} style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-black" style={{ color: "var(--color-success)" }}>+{toast.pts} pts</span>
                <span className="text-xs text-white/60 truncate">{toast.action}</span>
              </div>
              {toast.nextTier && toast.ptsToNext !== undefined && (
                <p className="text-[10px] mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
                  {toast.ptsToNext} pts to {toast.nextTier}
                </p>
              )}
            </div>
            <button
              onClick={onDismiss}
              className="w-5 h-5 flex items-center justify-center text-white/20 hover:text-white/50 transition-colors cursor-pointer flex-shrink-0"
            >
              <i className="ri-close-line text-sm" />
            </button>
          </div>
          <div className="h-[2px] w-full" style={{ background: "rgba(255,255,255,0.04)" }}>
            <div
              className="h-full"
              style={{
                background: "var(--color-success)",
                animation: "shrinkPtsBar 5s linear forwards",
                width: "100%",
              }}
            />
          </div>
        </div>
      )}

      <style>{`
        @keyframes ptsSlideIn {
          from { opacity: 0; transform: translateX(40px) scale(0.95); }
          to   { opacity: 1; transform: translateX(0) scale(1); }
        }
        @keyframes ptsSlideOut {
          from { opacity: 1; transform: translateX(0) scale(1); }
          to   { opacity: 0; transform: translateX(40px) scale(0.9); }
        }
        @keyframes shrinkPtsBar {
          from { width: 100%; }
          to   { width: 0%; }
        }
      `}</style>
    </div>
  );
}
