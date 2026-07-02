import { useState, useEffect, useMemo, useCallback } from "react";

/**
 * useRigTime — Returns the current time in the rig's timezone.
 *
 * Falls back to browser local time when no timezone is configured.
 * Ticks every 60 seconds to stay current.
 */

interface RigTime {
  /** Current hour (0-23) in the rig's timezone */
  hour: number;
  /** Current hour + fractional minutes (e.g. 14.5 = 2:30pm) */
  hourFloat: number;
  /** Current minute (0-59) */
  minute: number;
  /** Formatted time string like "2:30pm" */
  timeString: string;
  /** The IANA timezone identifier (e.g. "Australia/Melbourne") */
  timezone: string;
  /** Whether we're using rig timezone (true) or browser fallback (false) */
  isRigTimezone: boolean;
}

function getTimeInZone(timezone: string | null | undefined): {
  hour: number;
  minute: number;
  timeString: string;
  isRigTimezone: boolean;
} {
  const now = new Date();
  const tz = timezone || undefined;

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    }).formatToParts(now);

    let hour = 0;
    let minute = 0;
    let isPM = false;

    for (const part of parts) {
      if (part.type === "hour") hour = parseInt(part.value, 10);
      if (part.type === "minute") minute = parseInt(part.value, 10);
      if (part.type === "dayPeriod" && part.value === "PM") isPM = true;
    }

    // Convert to 24h
    if (isPM && hour !== 12) hour += 12;
    if (!isPM && hour === 12) hour = 0;

    const ampm = hour >= 12 ? "pm" : "am";
    const displayHr = hour % 12 || 12;

    return {
      hour,
      minute,
      timeString: `${displayHr}:${minute.toString().padStart(2, "0")}${ampm}`,
      isRigTimezone: !!timezone,
    };
  } catch {
    // Invalid timezone — fall back to browser local
    const h = now.getHours();
    const m = now.getMinutes();
    const ampm = h >= 12 ? "pm" : "am";
    const displayHr = h % 12 || 12;
    return {
      hour: h,
      minute: m,
      timeString: `${displayHr}:${m.toString().padStart(2, "0")}${ampm}`,
      isRigTimezone: false,
    };
  }
}

export function useRigTime(timezone: string | null | undefined): RigTime {
  const computeTime = useCallback(() => getTimeInZone(timezone), [timezone]);

  const [time, setTime] = useState(computeTime);

  useEffect(() => {
    setTime(computeTime());
    const interval = setInterval(() => {
      setTime(computeTime());
    }, 60000);
    return () => clearInterval(interval);
  }, [computeTime]);

  const hourFloat = useMemo(
    () => time.hour + time.minute / 60,
    [time.hour, time.minute],
  );

  return {
    hour: time.hour,
    hourFloat,
    minute: time.minute,
    timeString: time.timeString,
    timezone: timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
    isRigTimezone: time.isRigTimezone,
  };
}

/**
 * Static version — returns rig time once without subscribing.
 * Use this in useMemo/useCallback deps where a hook isn't possible.
 */
export function getRigHour(timezone: string | null | undefined): number {
  return getTimeInZone(timezone).hour;
}