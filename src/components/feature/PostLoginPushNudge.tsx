/**
 * PostLoginPushNudge — Prompts user to enable push notifications after login
 * Shows once per session, dismissible
 */

import { useState, useEffect } from "react";
import { usePushNotifications } from "@/hooks/usePushNotifications";
import PushNotificationSetup from "./PushNotificationSetup";
import { safeParseJson } from "@/lib/safeStorage";

const DISMISSED_KEY = "offgrid_push_nudge_dismissed";

export default function PostLoginPushNudge() {
  const { isSupported, permission, isSubscribed } = usePushNotifications();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Show if: supported, not denied, not subscribed, not previously dismissed this session
    if (!isSupported) return;
    if (permission === "denied") return;
    if (isSubscribed) return;
    if (sessionStorage.getItem(DISMISSED_KEY)) return;

    // Only show if user has been around for a bit — not on first login
    // Check if they have any rigs (if not, they have nothing to get alerts about)
    try {
      const systems = safeParseJson(localStorage.getItem("offgrid_systems_v2"), [] as unknown[]);
      if (!Array.isArray(systems) || systems.length === 0) return;
    } catch { return; }

    // Delay 3 seconds after login
    const timer = setTimeout(() => setVisible(true), 3000);
    return () => clearTimeout(timer);
  }, [isSupported, permission, isSubscribed]);

  const handleDismiss = () => {
    sessionStorage.setItem(DISMISSED_KEY, "1");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[500] w-full max-w-md px-4"
      style={{ animation: "slideUp 0.4s cubic-bezier(0.34,1.56,0.64,1)" }}
    >
      <div
        className="rounded-2xl border p-4 shadow-xl"
        style={{ background: "#fff", borderColor: "#e0dbd0" }}
      >
        <div className="flex items-start gap-3">
          <div
            className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0"
            style={{ background: "rgba(249,115,22,0.1)" }}
          >
            <i className="ri-notification-3-line text-lg" style={{ color: "#f97316" }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>
                  Get alerts for your system
                </p>
                <p className="text-xs mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                  Battery low warnings, trip reminders, and community replies — even when the app is closed.
                </p>
              </div>
              <button
                onClick={handleDismiss}
                className="w-6 h-6 flex items-center justify-center rounded-lg flex-shrink-0 cursor-pointer"
                style={{ color: "#a0b0a4" }}
              >
                <i className="ri-close-line text-sm" />
              </button>
            </div>
            <div className="mt-3">
              <PushNotificationSetup compact />
            </div>
          </div>
        </div>
      </div>
      <style>{`
        @keyframes slideUp {
          from { opacity: 0; transform: translate(-50%, 20px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }
      `}</style>
    </div>
  );
}