/**
 * WattRigAmbientNudge — Phase 3 ambient intelligence
 *
 * Fires 2 seconds after landing on a rig page with critical gaps.
 * Watt proactively surfaces the most important issue — not waiting to be asked.
 *
 * Design: subtle bottom-left slide-in, not a modal, not blocking.
 * Dismisses permanently per gap (stored in localStorage).
 * One tap opens Watt with the gap pre-loaded.
 */

import { useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import { useWatt, type WattRigReadiness } from "@/contexts/WattContext";
import { safeParseJson } from "@/lib/safeStorage";

interface Props {
  rigReadiness: WattRigReadiness | null;
  systemId: string;
}

const DISMISSED_KEY = "offgrid_watt_ambient_dismissed";

function getDismissed(): Set<string> {
  const raw = localStorage.getItem(DISMISSED_KEY);
  return new Set(safeParseJson(raw, [] as string[]));
}

function addDismissed(key: string) {
  let set: Set<string>;
  try {
    set = getDismissed();
    set.add(key);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...set]));
  } catch { /* ignore */ return; }
  // Also sync to cloud
  const userId = (() => {
    try {
      const raw = localStorage.getItem("sb-");
      if (!raw) return null;
      const parsed = safeParseJson(raw, null) as Record<string, unknown> | null;
      return parsed?.user?.id as string | undefined || null;
    } catch { return null; }
  })();
  if (userId && set!) {
    import("@/lib/userFlags").then(({ saveDismissedSet }) => {
      saveDismissedSet(userId, "watt_ambient_dismissed", set).catch(() => {});
    });
  }
}

export default function WattRigAmbientNudge({ rigReadiness, systemId }: Props) {
  const { openWatt } = useWatt();
  const location = useLocation();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const topGap = rigReadiness?.gaps.find((g) => g.severity === "critical") ?? null;
  const dismissKey = topGap ? `${systemId}:${topGap.id}` : null;

  // Suppress toast if user is already on the rig hub page — the inline card owns that territory
  const isOnRigHub = location.pathname.startsWith("/rigs/");

  useEffect(() => {
    if (!topGap || !dismissKey) return;
    // Don't fire if already on the rig hub — inline card handles it
    if (isOnRigHub) return;
    // Check if already dismissed
    if (getDismissed().has(dismissKey)) return;
    // Fire after 2.5s
    const timer = setTimeout(() => setVisible(true), 2500);
    return () => clearTimeout(timer);
  }, [topGap, dismissKey, isOnRigHub]);

  const handleDismiss = useCallback(() => {
    setVisible(false);
    setDismissed(true);
    if (dismissKey) addDismissed(dismissKey);
  }, [dismissKey]);

  const handleAsk = useCallback(() => {
    if (!topGap || !rigReadiness) return;
    openWatt({
      question: `I just landed on my rig page and Watt flagged this: "${topGap.title}". ${topGap.message} Can you walk me through fixing it?`,
      page: "rig-hub",
      rigReadiness,
    });
    handleDismiss();
  }, [topGap, rigReadiness, openWatt, handleDismiss]);

  if (!visible || dismissed || !topGap) return null;

  return (
    <>
      <style>{`
        @keyframes wattNudgeSlideIn {
          from { opacity: 0; transform: translateY(16px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
      <div
        className="fixed bottom-6 left-5 z-[350] max-w-sm w-full"
        style={{ animation: "wattNudgeSlideIn 0.35s cubic-bezier(0.16,1,0.3,1)" }}
      >
        <div
          className="rounded-2xl overflow-hidden"
          style={{
            background: "linear-gradient(180deg, #18181c 0%, #0e0e11 100%)",
            border: "1px solid rgba(255,255,255,0.08)",
            boxShadow: "0 20px 60px color-mix(in srgb, #000 50%, transparent), 0 0 0 1px rgba(255,255,255,0.03)",
          }}
        >
          {/* Header */}
          <div
            className="flex items-center gap-2.5 px-4 py-3 border-b"
            style={{ borderColor: "rgba(255,255,255,0.06)" }}
          >
            <div
              className="w-7 h-7 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: "linear-gradient(135deg, #1a5c3a 0%, #0e3d22 100%)" }}
            >
              <i className="ri-robot-line text-xs text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "rgba(255,255,255,0.9)" }}>Watt noticed something</p>
              <p className="text-[9px]" style={{ color: "rgba(255,255,255,0.35)" }}>Before you go — your rig needs attention</p>
            </div>
            <button
              onClick={handleDismiss}
              className="w-6 h-6 flex items-center justify-center rounded-lg cursor-pointer flex-shrink-0 transition-all"
              style={{ color: "rgba(255,255,255,0.3)" }}
              onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.06)"; }}
              onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.background = "transparent"; }}
            >
              <i className="ri-close-line text-xs" />
            </button>
          </div>

          {/* Gap content */}
          <div className="px-4 py-3.5">
            <div className="flex items-start gap-2.5 mb-3">
              <div
                className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 mt-0.5"
                style={{ background: "rgba(239,68,68,0.12)" }}
              >
                <i className="ri-error-warning-line text-[10px]" style={{ color: "#ef4444" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold mb-0.5" style={{ color: "rgba(255,255,255,0.85)" }}>{topGap.title}</p>
                <p className="text-[10px] leading-relaxed" style={{ color: "rgba(255,255,255,0.4)" }}>
                  {topGap.message.slice(0, 110)}{topGap.message.length > 110 ? "..." : ""}
                </p>
              </div>
            </div>

            {/* Score context */}
            {rigReadiness && (
              <div
                className="flex items-center gap-2 px-3 py-2 rounded-xl mb-3"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}
              >
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: rigReadiness.levelColor }} />
                  <span className="text-[10px] font-bold" style={{ color: "rgba(255,255,255,0.55)" }}>
                    {rigReadiness.totalScore}/100 · {rigReadiness.levelLabel}
                  </span>
                </div>
                {rigReadiness.criticalCount > 1 && (
                  <>
                    <span className="text-[9px]" style={{ color: "rgba(255,255,255,0.2)" }}>·</span>
                    <span className="text-[10px]" style={{ color: "rgba(255,255,255,0.35)" }}>
                      +{rigReadiness.criticalCount - 1} more critical
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={handleAsk}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap transition-all"
                style={{ background: "linear-gradient(135deg, #1a5c3a 0%, #0e3d22 100%)" }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLElement).style.opacity = "0.88"; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLElement).style.opacity = "1"; }}
              >
                <i className="ri-robot-line text-[10px]" />
                Fix with Watt
              </button>
              <button
                onClick={handleDismiss}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap transition-all"
                style={{ color: "rgba(255,255,255,0.35)", background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.06)" }}
              >
                Later
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
