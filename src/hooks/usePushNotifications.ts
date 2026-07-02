/**
 * usePushNotifications
 * - Manages Web Push API subscription lifecycle
 * - Stores subscriptions in Supabase push_subscriptions table
 * - Manages notification_preferences (SOC thresholds, daily summary, trip reminders)
 * - Watches Supabase realtime on monitoring_readings for SOC threshold breaches
 * - Fires local notifications when SOC drops below threshold (no server needed for local)
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

// ── Types ─────────────────────────────────────────────────────────────────────

export interface NotificationPreferences {
  soc_alert_enabled: boolean;
  soc_low_threshold: number;
  soc_critical_threshold: number;
  daily_summary_enabled: boolean;
  daily_summary_hour: number;
  trip_reminder_enabled: boolean;
  trip_reminder_hours_before: number;
}

export type PushPermission = "default" | "granted" | "denied" | "unsupported";

export interface PushNotificationState {
  isSupported: boolean;
  permission: PushPermission;
  isSubscribed: boolean;
  isLoading: boolean;
  preferences: NotificationPreferences;
  lastSocAlert: number | null;
  requestPermission: () => Promise<boolean>;
  subscribe: () => Promise<boolean>;
  unsubscribe: () => Promise<boolean>;
  updatePreferences: (prefs: Partial<NotificationPreferences>) => Promise<void>;
  sendTestNotification: () => void;
}

const DEFAULT_PREFS: NotificationPreferences = {
  soc_alert_enabled: true,
  soc_low_threshold: 20,
  soc_critical_threshold: 10,
  daily_summary_enabled: true,
  daily_summary_hour: 8,
  trip_reminder_enabled: true,
  trip_reminder_hours_before: 24,
};

// ── Helpers ───────────────────────────────────────────────────────────────────

function isNotificationSupported(): boolean {
  return typeof window !== "undefined" && "Notification" in window;
}

function showLocalNotification(title: string, body: string, icon?: string, tag?: string) {
  if (!isNotificationSupported() || Notification.permission !== "granted") return;
  try {
    new Notification(title, {
      body,
      icon: icon ?? "/manifest.json",
      tag: tag ?? "offgrid-alert",
      badge: "/manifest.json",
    });
  } catch {
    // Notification API may be blocked in some contexts
  }
}

// ── Hook ──────────────────────────────────────────────────────────────────────

export function usePushNotifications(systemId?: string): PushNotificationState {
  const { user } = useAuth();
  const [permission, setPermission] = useState<PushPermission>(
    isNotificationSupported() ? (Notification.permission as PushPermission) : "unsupported"
  );
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [preferences, setPreferences] = useState<NotificationPreferences>(DEFAULT_PREFS);
  const [lastSocAlert, setLastSocAlert] = useState<number | null>(null);
  const lastSocRef = useRef<number | null>(null);
  const alertCooldownRef = useRef<number>(0);
  const dailySummaryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isSupported = isNotificationSupported();

  // ── Load preferences from Supabase ──────────────────────────────────────────
  const loadPreferences = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("notification_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();

    if (data) {
      setPreferences({
        soc_alert_enabled: data.soc_alert_enabled ?? true,
        soc_low_threshold: data.soc_low_threshold ?? 20,
        soc_critical_threshold: data.soc_critical_threshold ?? 10,
        daily_summary_enabled: data.daily_summary_enabled ?? true,
        daily_summary_hour: data.daily_summary_hour ?? 8,
        trip_reminder_enabled: data.trip_reminder_enabled ?? true,
        trip_reminder_hours_before: data.trip_reminder_hours_before ?? 24,
      });
    }
  }, [user]);

  // ── Check if already subscribed ─────────────────────────────────────────────
  const checkSubscription = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("push_subscriptions")
      .select("id")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();
    setIsSubscribed(!!data);
  }, [user]);

  // ── Request permission ───────────────────────────────────────────────────────
  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!isSupported) return false;
    setIsLoading(true);
    try {
      const result = await Notification.requestPermission();
      setPermission(result as PushPermission);
      return result === "granted";
    } finally {
      setIsLoading(false);
    }
  }, [isSupported]);

  // ── Subscribe (store in Supabase) ────────────────────────────────────────────
  const subscribe = useCallback(async (): Promise<boolean> => {
    if (!user || !isSupported) return false;
    if (Notification.permission !== "granted") {
      const granted = await requestPermission();
      if (!granted) return false;
    }
    setIsLoading(true);
    try {
      // Store a lightweight subscription record (no actual push server needed for local notifications)
      const { error } = await supabase
        .from("push_subscriptions")
        .upsert({
          user_id: user.id,
          system_id: systemId ?? null,
          endpoint: `local:${user.id}`,
          p256dh: "local",
          auth_key: "local",
          user_agent: navigator.userAgent.slice(0, 200),
          is_active: true,
          last_used_at: new Date().toISOString(),
        }, { onConflict: "user_id,endpoint" });

      if (error) return false;
      setIsSubscribed(true);
      return true;
    } finally {
      setIsLoading(false);
    }
  }, [user, isSupported, systemId, requestPermission]);

  // ── Unsubscribe ──────────────────────────────────────────────────────────────
  const unsubscribe = useCallback(async (): Promise<boolean> => {
    if (!user) return false;
    const { error } = await supabase
      .from("push_subscriptions")
      .update({ is_active: false })
      .eq("user_id", user.id);
    if (error) return false;
    setIsSubscribed(false);
    return true;
  }, [user]);

  // ── Update preferences ───────────────────────────────────────────────────────
  const updatePreferences = useCallback(async (prefs: Partial<NotificationPreferences>) => {
    if (!user) return;
    const updated = { ...preferences, ...prefs };
    setPreferences(updated);
    await supabase
      .from("notification_preferences")
      .upsert({
        user_id: user.id,
        ...updated,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
  }, [user, preferences]);

  // ── Test notification ────────────────────────────────────────────────────────
  const sendTestNotification = useCallback(() => {
    showLocalNotification(
      "Off-Grid Build — Test Alert",
      "Push notifications are working! You'll get SOC alerts and daily summaries here.",
      undefined,
      "test"
    );
  }, []);

  // ── Realtime SOC watcher ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!user || !systemId || !isSubscribed || !preferences.soc_alert_enabled) return;
    if (Notification.permission !== "granted") return;

    const channel = supabase
      .channel(`soc-watcher-${systemId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "monitoring_readings",
          filter: `system_id=eq.${systemId}`,
        },
        (payload) => {
          const reading = payload.new as { soc_percent: number | null; system_id: string };
          if (reading.soc_percent === null) return;

          const soc = reading.soc_percent;
          const prev = lastSocRef.current;
          lastSocRef.current = soc;

          // Cooldown: don't alert more than once per 30 minutes
          const now = Date.now();
          if (now - alertCooldownRef.current < 30 * 60 * 1000) return;

          // Critical threshold breach
          if (soc <= preferences.soc_critical_threshold && (prev === null || prev > preferences.soc_critical_threshold)) {
            alertCooldownRef.current = now;
            setLastSocAlert(soc);
            showLocalNotification(
              `🚨 Battery Critical — ${soc}%`,
              `Your battery is critically low. Connect to shore power or reduce loads immediately.`,
              undefined,
              "soc-critical"
            );
          }
          // Low threshold breach
          else if (soc <= preferences.soc_low_threshold && (prev === null || prev > preferences.soc_low_threshold)) {
            alertCooldownRef.current = now;
            setLastSocAlert(soc);
            showLocalNotification(
              `⚠️ Battery Low — ${soc}%`,
              `Your battery is getting low. Consider charging soon.`,
              undefined,
              "soc-low"
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, systemId, isSubscribed, preferences.soc_alert_enabled, preferences.soc_low_threshold, preferences.soc_critical_threshold]);

  // ── Daily summary scheduler ──────────────────────────────────────────────────
  useEffect(() => {
    if (!isSubscribed || !preferences.daily_summary_enabled) return;
    if (Notification.permission !== "granted") return;

    const scheduleNext = () => {
      const now = new Date();
      const next = new Date();
      next.setHours(preferences.daily_summary_hour, 0, 0, 0);
      if (next <= now) next.setDate(next.getDate() + 1);
      const msUntil = next.getTime() - now.getTime();

      dailySummaryTimerRef.current = setTimeout(() => {
        showLocalNotification(
          "☀️ Daily Energy Summary",
          "Check your off-grid system — see today's solar yield, battery status, and energy balance.",
          undefined,
          "daily-summary"
        );
        scheduleNext(); // reschedule for tomorrow
      }, msUntil);
    };

    scheduleNext();
    return () => {
      if (dailySummaryTimerRef.current) clearTimeout(dailySummaryTimerRef.current);
    };
  }, [isSubscribed, preferences.daily_summary_enabled, preferences.daily_summary_hour]);

  // ── Trip reminder watcher ────────────────────────────────────────────────────
  useEffect(() => {
    if (!user || !isSubscribed || !preferences.trip_reminder_enabled) return;
    if (Notification.permission !== "granted") return;

    const checkUpcomingTrips = async () => {
      const hoursAhead = preferences.trip_reminder_hours_before;
      const windowEnd = new Date(Date.now() + hoursAhead * 60 * 60 * 1000).toISOString();
      const windowStart = new Date().toISOString();

      const { data: trips } = await supabase
        .from("trips")
        .select("id, name, start_date")
        .eq("user_id", user.id)
        .gte("start_date", windowStart)
        .lte("start_date", windowEnd)
        .limit(3);

      if (trips && trips.length > 0) {
        const trip = trips[0];
        const tripDate = new Date(trip.start_date);
        const hoursUntil = Math.round((tripDate.getTime() - Date.now()) / 3600000);
        showLocalNotification(
          `🗺️ Trip Reminder — ${trip.name ?? "Upcoming Trip"}`,
          `Your trip starts in ${hoursUntil} hour${hoursUntil !== 1 ? "s" : ""}. Check your battery and solar forecast.`,
          undefined,
          `trip-${trip.id}`
        );
      }
    };

    // Check once on mount, then every hour
    checkUpcomingTrips();
    const interval = setInterval(checkUpcomingTrips, 60 * 60 * 1000);
    return () => clearInterval(interval);
  }, [user, isSubscribed, preferences.trip_reminder_enabled, preferences.trip_reminder_hours_before]);

  // ── Initial load ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!user) return;
    loadPreferences();
    checkSubscription();
  }, [user, loadPreferences, checkSubscription]);

  // ── Sync permission state ────────────────────────────────────────────────────
  useEffect(() => {
    if (!isSupported) return;
    setPermission(Notification.permission as PushPermission);
  }, [isSupported]);

  return {
    isSupported,
    permission,
    isSubscribed,
    isLoading,
    preferences,
    lastSocAlert,
    requestPermission,
    subscribe,
    unsubscribe,
    updatePreferences,
    sendTestNotification,
  };
}
