/**
 * PushSetupPage — Dedicated push notification permission flow
 * Shows value props, handles permission request, and stores preferences.
 * Retention weapon: users who enable push are 3x more likely to return.
 */

import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import PageSEO from "@/components/base/PageSEO";
import { usePushNotifications } from "@/hooks/usePushNotifications";

const BENEFITS = [
  {
    icon: "ri-battery-low-line",
    color: "#f43f5e",
    title: "Battery SOC Alerts",
    desc: "Get notified when your battery drops below your chosen threshold. Never wake up to a dead system.",
    stat: "3x faster response",
  },
  {
    icon: "ri-sun-line",
    color: "var(--color-warning)",
    title: "Daily Solar Summary",
    desc: "Morning briefing with today's solar forecast, battery status, and any system alerts.",
    stat: "Sent at your chosen hour",
  },
  {
    icon: "ri-map-pin-line",
    color: "#0ea5e9",
    title: "Trip Reminders",
    desc: "Alert before your trip starts so you can check battery, loads, and weather. Never miss a departure.",
    stat: "Custom hours before",
  },
  {
    icon: "ri-community-line",
    color: "var(--color-success)",
    title: "Community Replies",
    desc: "Get notified when someone answers your question or comments on your build.",
    stat: "Real-time updates",
  },
];

const STEPS = [
  { num: 1, label: "Tap Enable", desc: "One tap to request permission" },
  { num: 2, label: "Allow in Browser", desc: "Click 'Allow' when your browser asks" },
  { num: 3, label: "Set Preferences", desc: "Choose which alerts you want and when" },
];

export default function PushSetupPage() {
  const navigate = useNavigate();
  const {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    subscribe,
    sendTestNotification,
    preferences,
    updatePreferences,
  } = usePushNotifications();

  const [step, setStep] = useState(0);
  const [showConfig, setShowConfig] = useState(false);
  const [lowThreshold, setLowThreshold] = useState(preferences.soc_low_threshold);
  const [dailyHour, setDailyHour] = useState(preferences.daily_summary_hour);
  const [tripHours, setTripHours] = useState(preferences.trip_reminder_hours_before);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setLowThreshold(preferences.soc_low_threshold);
    setDailyHour(preferences.daily_summary_hour);
    setTripHours(preferences.trip_reminder_hours_before);
  }, [preferences]);

  const handleEnable = async () => {
    setStep(1);
    const success = await subscribe();
    if (success) {
      setStep(2);
      setShowConfig(true);
    } else {
      setStep(0);
    }
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    await updatePreferences({
      soc_low_threshold: lowThreshold,
      daily_summary_hour: dailyHour,
      trip_reminder_hours_before: tripHours,
    });
    setSaving(false);
    setStep(3);
  };

  // Already subscribed — show config
  if (isSubscribed && !showConfig) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "#f8f6f1" }}>
        <PageSEO title="Push Notifications — Already Enabled" description="Your push notifications are active. Manage your preferences here." canonical="/push-setup" />
        <div className="w-full max-w-lg flex flex-col gap-5">
          <div className="text-center">
            <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "#dcfce7" }}>
              <i className="ri-notification-3-line text-2xl" style={{ color: "var(--color-success)" }} />
            </div>
            <h1 className="text-lg font-black mb-1" style={{ color: "var(--color-ink)" }}>Notifications Active</h1>
            <p className="text-sm" style={{ color: "#9a9a8a" }}>You're all set. Here's what's coming your way:</p>
          </div>

          <div className="flex flex-col gap-3">
            {BENEFITS.map((b) => (
              <div key={b.title} className="flex items-start gap-3 p-4 rounded-xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
                <div className="w-10 h-10 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${b.color}12` }}>
                  <i className={`${b.icon} text-lg`} style={{ color: b.color }} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{b.title}</p>
                  <p className="text-xs mt-0.5" style={{ color: "#9a9a8a" }}>{b.desc}</p>
                </div>
                <span className="text-[9px] font-bold px-2 py-1 rounded-full flex-shrink-0" style={{ background: `${b.color}12`, color: b.color }}>{b.stat}</span>
              </div>
            ))}
          </div>

          <button
            onClick={() => setShowConfig(true)}
            className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
            style={{ background: "var(--color-warning)" }}
          >
            <i className="ri-settings-3-line mr-1.5" />Manage Preferences
          </button>
        </div>
      </div>
    );
  }

  // Not supported
  if (!isSupported) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "#f8f6f1" }}>
        <PageSEO title="Push Notifications — Not Supported" description="Your browser doesn't support push notifications." canonical="/push-setup" />
        <div className="text-center">
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "#fef2f2" }}>
            <i className="ri-error-warning-line text-2xl" style={{ color: "#f43f5e" }} />
          </div>
          <h1 className="text-lg font-black mb-2" style={{ color: "var(--color-ink)" }}>Not Supported</h1>
          <p className="text-sm max-w-sm" style={{ color: "#9a9a8a" }}>
            Your browser doesn't support push notifications. Try Chrome, Edge, or Safari on a modern device.
          </p>
        </div>
      </div>
    );
  }

  // Permission denied
  if (permission === "denied") {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: "#f8f6f1" }}>
        <PageSEO title="Push Notifications — Blocked" description="Notifications are blocked. Here's how to re-enable them." canonical="/push-setup" />
        <div className="w-full max-w-lg text-center">
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "#fef2f2" }}>
            <i className="ri-forbid-line text-2xl" style={{ color: "#f43f5e" }} />
          </div>
          <h1 className="text-lg font-black mb-2" style={{ color: "var(--color-ink)" }}>Notifications Blocked</h1>
          <p className="text-sm mb-6" style={{ color: "#9a9a8a" }}>
            You've blocked notifications for this site. To re-enable:
          </p>
          <div className="flex flex-col gap-3 text-left">
            <div className="p-4 rounded-xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Chrome / Edge</p>
              <p className="text-xs" style={{ color: "#9a9a8a" }}>Click the lock icon in your address bar → Site settings → Notifications → Allow</p>
            </div>
            <div className="p-4 rounded-xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Safari (Mac)</p>
              <p className="text-xs" style={{ color: "#9a9a8a" }}>Safari menu → Settings → Websites → Notifications → Find this site → Allow</p>
            </div>
            <div className="p-4 rounded-xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Safari (iOS)</p>
              <p className="text-xs" style={{ color: "#9a9a8a" }}>Settings → Safari → Notifications → Find this site → Allow</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "#f8f6f1" }}>
      <PageSEO
        title="Enable Push Notifications — Never Miss an Alert"
        description="Enable push notifications for SOC alerts, daily solar summaries, and trip reminders. Stay connected to your off-grid system."
        keywords="push notifications, battery alerts, solar summary, trip reminders"
        canonical="/push-setup"
      />

      <div className="max-w-2xl mx-auto px-4 py-10 flex flex-col gap-8">
        {/* Header */}
        <div className="text-center">
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mx-auto mb-4" style={{ background: "rgba(249,115,22,0.1)" }}>
            <i className="ri-notification-3-line text-2xl" style={{ color: "var(--color-warning)" }} />
          </div>
          <h1 className="text-2xl font-black mb-2" style={{ color: "var(--color-ink)" }}>Stay in the Loop</h1>
          <p className="text-sm" style={{ color: "#9a9a8a" }}>
            Push notifications keep you connected to your build — even when you're not on the site.
          </p>
        </div>

        {/* Steps */}
        <div className="flex items-center justify-center gap-2">
          {STEPS.map((s, i) => (
            <div key={s.num} className="flex items-center gap-2">
              <div
                className="w-8 h-8 flex items-center justify-center rounded-full text-xs font-black"
                style={i <= step
                  ? { background: "var(--color-warning)", color: "#fff" }
                  : { background: "#f0ece4", color: "#9a9a8a" }
                }
              >
                {i < step ? <i className="ri-check-line" /> : s.num}
              </div>
              <div className="hidden sm:block">
                <p className="text-xs font-bold" style={{ color: i <= step ? "var(--color-ink)" : "#9a9a8a" }}>{s.label}</p>
                <p className="text-[9px]" style={{ color: "#9a9a8a" }}>{s.desc}</p>
              </div>
              {i < STEPS.length - 1 && (
                <div className="w-8 h-px hidden sm:block" style={{ background: i < step ? "var(--color-warning)" : "#e8e3da" }} />
              )}
            </div>
          ))}
        </div>

        {/* Benefits */}
        {!showConfig && (
          <div className="flex flex-col gap-3">
            {BENEFITS.map((b) => (
              <div key={b.title} className="flex items-start gap-4 p-4 rounded-2xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
                <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${b.color}10` }}>
                  <i className={`${b.icon} text-xl`} style={{ color: b.color }} />
                </div>
                <div className="flex-1">
                  <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>{b.title}</p>
                  <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "#9a9a8a" }}>{b.desc}</p>
                </div>
                <span className="text-[9px] font-bold px-2 py-1 rounded-full flex-shrink-0 self-start" style={{ background: `${b.color}10`, color: b.color, border: `1px solid ${b.color}25` }}>
                  {b.stat}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Enable button */}
        {!showConfig && step < 2 && (
          <button
            onClick={handleEnable}
            disabled={isLoading || step === 1}
            className="w-full py-4 rounded-2xl text-sm font-bold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
            style={{ background: "var(--color-warning)" }}
          >
            {isLoading || step === 1 ? (
              <><i className="ri-loader-4-line animate-spin mr-2" />Requesting permission...</>
            ) : (
              <><i className="ri-notification-3-line mr-2" />Enable Push Notifications</>
            )}
          </button>
        )}

        {/* Config panel */}
        {showConfig && step >= 2 && step < 3 && (
          <div className="flex flex-col gap-5 p-6 rounded-2xl" style={{ background: "#fff", border: "1px solid #e8e3da" }}>
            <div className="text-center">
              <div className="w-12 h-12 flex items-center justify-center rounded-xl mx-auto mb-2" style={{ background: "#dcfce7" }}>
                <i className="ri-check-line text-xl" style={{ color: "var(--color-success)" }} />
              </div>
              <p className="text-sm font-bold" style={{ color: "var(--color-success)" }}>Permission granted!</p>
              <p className="text-xs mt-1" style={{ color: "#9a9a8a" }}>Now set your preferences:</p>
            </div>

            {/* SOC threshold */}
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink)" }}>Low Battery Alert Threshold</label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={10}
                  max={50}
                  step={5}
                  value={lowThreshold}
                  onChange={(e) => setLowThreshold(Number(e.target.value))}
                  className="flex-1 cursor-pointer"
                />
                <span className="text-sm font-black w-10 text-right" style={{ color: "#f43f5e" }}>{lowThreshold}%</span>
              </div>
              <p className="text-[10px] mt-1" style={{ color: "#9a9a8a" }}>Alert when battery drops below this level</p>
            </div>

            {/* Daily summary hour */}
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink)" }}>Daily Summary Time</label>
              <div className="grid grid-cols-4 gap-2">
                {[6, 7, 8, 9, 10, 12, 18, 20].map((h) => (
                  <button
                    key={h}
                    onClick={() => setDailyHour(h)}
                    className="py-2 rounded-lg text-xs font-bold transition-all cursor-pointer"
                    style={dailyHour === h
                      ? { background: "var(--color-warning)", color: "#fff" }
                      : { background: "#f0ece4", color: "#6b7c6e" }
                    }
                  >
                    {h < 12 ? `${h}AM` : h === 12 ? "12PM" : `${h - 12}PM`}
                  </button>
                ))}
              </div>
            </div>

            {/* Trip reminder */}
            <div>
              <label className="text-xs font-bold mb-2 block" style={{ color: "var(--color-ink)" }}>Trip Reminder</label>
              <div className="flex items-center gap-2">
                <select
                  value={tripHours}
                  onChange={(e) => setTripHours(Number(e.target.value))}
                  className="flex-1 px-3 py-2 rounded-xl text-sm border outline-none cursor-pointer"
                  style={{ background: "#faf8f4", borderColor: "#e8e3da", color: "#1c2b1e" }}
                >
                  <option value={2}>2 hours before</option>
                  <option value={6}>6 hours before</option>
                  <option value={12}>12 hours before</option>
                  <option value={24}>24 hours before</option>
                  <option value={48}>48 hours before</option>
                </select>
              </div>
            </div>

            <button
              onClick={handleSaveConfig}
              disabled={saving}
              className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap"
              style={{ background: "var(--color-success)" }}
            >
              {saving ? (
                <><i className="ri-loader-4-line animate-spin mr-2" />Saving...</>
              ) : (
                <><i className="ri-check-line mr-2" />Save Preferences</>
              )}
            </button>
          </div>
        )}

        {/* Done state */}
        {step === 3 && (
          <div className="text-center flex flex-col gap-4">
            <div className="w-16 h-16 flex items-center justify-center rounded-full mx-auto" style={{ background: "#dcfce7" }}>
              <i className="ri-check-double-line text-2xl" style={{ color: "var(--color-success)" }} />
            </div>
            <div>
              <p className="text-lg font-black" style={{ color: "var(--color-success)" }}>All Set!</p>
              <p className="text-sm" style={{ color: "#9a9a8a" }}>You'll get your first notification soon.</p>
            </div>
            <button
              onClick={() => {
                sendTestNotification();
                setTimeout(() => navigate("/"), 2000);
              }}
              className="w-full py-3 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-warning)" }}
            >
              <i className="ri-notification-3-line mr-2" />Send Test & Go Home
            </button>
          </div>
        )}

        {/* Privacy note */}
        <div className="flex items-start gap-2 p-3 rounded-xl" style={{ background: "#f8f6f1", border: "1px solid #e8e3da" }}>
          <i className="ri-shield-check-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#9a9a8a" }} />
          <p className="text-[10px] leading-relaxed" style={{ color: "#9a9a8a" }}>
            Your notification data stays on your device. We don't send push tokens to third parties. You can disable notifications anytime in your browser settings or on this page.
          </p>
        </div>
      </div>
    </div>
  );
}