// ── Push Notification Setup — SOC alerts, daily summary, trip reminders ──────
// Phase C: One-click push notification subscription with granular controls.
// Rolls Royce: Clean toggle cards, permission status, preview of alerts.

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/contexts/ToastContext";

interface NotificationPrefs {
  socAlerts: boolean;
  dailySummary: boolean;
  tripReminders: boolean;
  maintenanceDue: boolean;
  communityReplies: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  socAlerts: true,
  dailySummary: false,
  tripReminders: true,
  maintenanceDue: true,
  communityReplies: false,
};

export default function PushNotificationSetup() {
  const { showToast } = useToast();
  const [permission, setPermission] = useState<string>("default");
  const [subscribed, setSubscribed] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if ("Notification" in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const requestPermission = useCallback(async () => {
    if (!("Notification" in window)) {
      showToast("Push notifications not supported on this device", "error");
      return;
    }

    setLoading(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      if (result === "granted") {
        setSubscribed(true);
        showToast("Push notifications enabled", "success");
        // In production, this would register the push subscription with Supabase
      } else {
        showToast("Notification permission denied", "error");
      }
    } catch {
      showToast("Could not request notification permission", "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const togglePref = useCallback((key: keyof NotificationPrefs) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const prefCards: Array<{
    key: keyof NotificationPrefs;
    icon: string;
    title: string;
    description: string;
    color: string;
  }> = [
    {
      key: "socAlerts",
      icon: "ri-battery-2-charge-line",
      title: "SOC Alerts",
      description: "Get warned when battery drops below 30% or charges above 95%",
      color: "var(--color-success)",
    },
    {
      key: "dailySummary",
      icon: "ri-sun-line",
      title: "Daily Solar Summary",
      description: "Morning brief with solar forecast and system status",
      color: "#f59e0b",
    },
    {
      key: "tripReminders",
      icon: "ri-road-map-line",
      title: "Trip Reminders",
      description: "Pre-trip checklist alerts and route SOC warnings",
      color: "#38bdf8",
    },
    {
      key: "maintenanceDue",
      icon: "ri-tools-line",
      title: "Maintenance Due",
      description: "Service reminders based on mileage or time intervals",
      color: "var(--color-warning)",
    },
    {
      key: "communityReplies",
      icon: "ri-chat-3-line",
      title: "Community Replies",
      description: "When someone replies to your question or mentions you",
      color: "#a78bfa",
    },
  ];

  return (
    <div className="space-y-4">
      {/* Permission banner */}
      {permission === "default" && (
        <div
          className="rounded-xl border p-4 flex items-start gap-3"
          style={{ background: "rgba(45,106,79,0.04)", borderColor: "rgba(45,106,79,0.15)" }}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(45,106,79,0.1)" }}>
            <i className="ri-notification-3-line text-lg" style={{ color: "var(--color-learn)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Stay in the loop</p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              Enable push notifications for SOC alerts, trip reminders, and maintenance nudges — even when the app is closed.
            </p>
            <button
              onClick={requestPermission}
              disabled={loading}
              className="mt-2 inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap disabled:opacity-50 transition-all"
              style={{ background: "var(--color-learn)" }}
            >
              <i className={loading ? "ri-loader-4-line animate-spin" : "ri-notification-3-line"} />
              {loading ? "Requesting..." : "Enable Push Notifications"}
            </button>
          </div>
        </div>
      )}

      {permission === "denied" && (
        <div
          className="rounded-xl border p-4 flex items-start gap-3"
          style={{ background: "rgba(239,68,68,0.04)", borderColor: "rgba(239,68,68,0.15)" }}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(239,68,68,0.1)" }}>
            <i className="ri-notification-off-line text-lg" style={{ color: "#ef4444" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Notifications blocked</p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              You have denied notification permissions. Update this in your browser settings to receive alerts.
            </p>
          </div>
        </div>
      )}

      {permission === "granted" && subscribed && (
        <div
          className="rounded-xl border p-4 flex items-start gap-3"
          style={{ background: "rgba(34,197,94,0.04)", borderColor: "rgba(34,197,94,0.15)" }}
        >
          <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)" }}>
            <i className="ri-notification-3-line text-lg" style={{ color: "var(--color-success)" }} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Notifications active</p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              You will receive alerts based on your preferences below.
            </p>
          </div>
        </div>
      )}

      {/* Preference cards */}
      {permission === "granted" && (
        <div className="space-y-2">
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>
            Alert Preferences
          </p>
          {prefCards.map((card) => (
            <div
              key={card.key}
              onClick={() => togglePref(card.key)}
              className="flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all"
              style={{
                background: prefs[card.key] ? `${card.color}08` : "var(--color-card)",
                borderColor: prefs[card.key] ? `${card.color}30` : "var(--color-surface-border)",
              }}
            >
              <div
                className="w-9 h-9 flex items-center justify-center rounded-lg flex-shrink-0"
                style={{ background: prefs[card.key] ? `${card.color}15` : "var(--color-surface-muted)" }}
              >
                <i className={`${card.icon} text-sm`} style={{ color: prefs[card.key] ? card.color : "var(--color-ink-faint)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{card.title}</p>
                <p className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>{card.description}</p>
              </div>
              <div
                className="w-10 h-5 rounded-full relative flex-shrink-0 transition-all"
                style={{ background: prefs[card.key] ? card.color : "var(--color-surface-border)" }}
              >
                <div
                  className="absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all"
                  style={{ left: prefs[card.key] ? "calc(100% - 18px)" : "2px" }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Preview */}
      {permission === "granted" && (
        <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>
            Preview
          </p>
          <div className="flex items-center gap-3 p-3 rounded-xl border" style={{ background: "var(--color-surface-alt)", borderColor: "var(--color-surface-border)" }}>
            <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)" }}>
              <i className="ri-battery-2-charge-line text-lg" style={{ color: "var(--color-success)" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>SOC Alert</p>
              <p className="text-[9px]" style={{ color: "var(--color-ink-muted)" }}>
                Battery at 28% — consider charging soon
              </p>
            </div>
            <span className="text-[8px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: "rgba(34,197,94,0.1)", color: "var(--color-success)" }}>
              Now
            </span>
          </div>
        </div>
      )}
    </div>
  );
}