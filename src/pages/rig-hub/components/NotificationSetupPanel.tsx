/**
 * NotificationSetupPanel — Push notification preferences + setup
 *
 * Shows current notification settings (SOC alerts, daily summary, trip reminders)
 * and one-click setup CTA if not subscribed.
 */

import { usePushNotifications } from "@/hooks/usePushNotifications";

const P = {
  bg: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  a: "#b45309",
  aSoft: "rgba(180,83,9,0.06)",
  aLight: "rgba(180,83,9,0.10)",
  aText: "#92400e",
  ok: "var(--color-success)",
  okBg: "color-mix(in srgb, var(--color-success) 6%, transparent)",
};

interface Props {
  systemId: string;
}

export default function NotificationSetupPanel({ systemId }: Props) {
  const {
    isSupported,
    permission,
    isSubscribed,
    preferences,
    lastSocAlert,
    subscribe,
    sendTestNotification,
  } = usePushNotifications(systemId);

  const handleSubscribe = async () => {
    const ok = await subscribe();
    if (ok) sendTestNotification();
  };

  // If not supported or permission denied, show minimal info
  if (!isSupported || permission === "denied") {
    return (
      <div className="rounded-2xl border p-4" style={{ background: P.bg, borderColor: P.border }}>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: P.aLight }}>
            <i className="ri-notification-off-line text-lg" style={{ color: P.a }} />
          </div>
          <div>
            <p className="text-sm font-extrabold" style={{ color: P.ink }}>Notifications</p>
            <p className="text-[10px]" style={{ color: P.inkMuted }}>
              {!isSupported ? "Not supported in this browser" : "Permission denied — enable in browser settings"}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ background: P.bg, borderColor: P.border }}>
      <div className="p-4 border-b" style={{ borderColor: P.border }}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center rounded-xl" style={{ background: P.aLight }}>
              <i className="ri-notification-3-line text-lg" style={{ color: P.a }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: P.ink }}>Push Alerts</p>
              <p className="text-[10px]" style={{ color: P.inkFaint }}>
                {isSubscribed ? "Subscribed" : "Not set up"}
              </p>
            </div>
          </div>
          {!isSubscribed && (
            <button
              onClick={handleSubscribe}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: P.a }}
            >
              <i className="ri-bell-line text-[9px]" />Enable
            </button>
          )}
        </div>
      </div>

      {isSubscribed && (
        <div className="flex flex-col gap-2 p-4">
          {/* SOC Alert */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <i className="ri-battery-low-line text-xs" style={{ color: P.aText }} />
              <span className="text-[11px]" style={{ color: P.ink }}>SOC Alerts</span>
            </div>
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: preferences.soc_alert_enabled ? P.okBg : P.aSoft,
                color: preferences.soc_alert_enabled ? P.ok : P.inkMuted,
              }}
            >
              {preferences.soc_alert_enabled ? `Below ${preferences.soc_low_threshold}%` : "Off"}
            </span>
          </div>

          {/* Daily Summary */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <i className="ri-sun-line text-xs" style={{ color: P.aText }} />
              <span className="text-[11px]" style={{ color: P.ink }}>Daily Summary</span>
            </div>
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: preferences.daily_summary_enabled ? P.okBg : P.aSoft,
                color: preferences.daily_summary_enabled ? P.ok : P.inkMuted,
              }}
            >
              {preferences.daily_summary_enabled ? `${preferences.daily_summary_hour}:00` : "Off"}
            </span>
          </div>

          {/* Trip Reminder */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <i className="ri-road-map-line text-xs" style={{ color: P.aText }} />
              <span className="text-[11px]" style={{ color: P.ink }}>Trip Reminders</span>
            </div>
            <span
              className="text-[9px] font-bold px-1.5 py-0.5 rounded-full"
              style={{
                background: preferences.trip_reminder_enabled ? P.okBg : P.aSoft,
                color: preferences.trip_reminder_enabled ? P.ok : P.inkMuted,
              }}
            >
              {preferences.trip_reminder_enabled ? `${preferences.trip_reminder_hours_before}h before` : "Off"}
            </span>
          </div>

          {lastSocAlert != null && (
            <div className="flex items-center gap-2 pt-1">
              <i className="ri-alarm-warning-line text-xs" style={{ color: P.critical ?? "#dc2626" }} />
              <p className="text-[10px]" style={{ color: P.inkMuted }}>
                Last alert: SOC at {lastSocAlert}%
              </p>
            </div>
          )}
        </div>
      )}

      {isSubscribed && (
        <a
          href="/push-setup"
          className="block w-full text-center py-2.5 text-[10px] font-bold cursor-pointer"
          style={{ color: P.aText }}
        >
          Configure <i className="ri-arrow-right-line text-[9px]" />
        </a>
      )}
    </div>
  );
}