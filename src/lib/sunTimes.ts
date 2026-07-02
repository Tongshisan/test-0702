// ── Sun Times utility — sunrise/sunset for SOC rhythm ────────────────────────
// Uses suncalc for accurate sunrise/sunset based on lat/lon + date.
// Falls back to sensible defaults if no coordinates available.

import SunCalc from "suncalc";

export interface SunTimes {
  sunrise: Date;
  sunset: Date;
  solarNoon: Date;
  nightHours: number;   // hours between sunset and sunrise
  dayHours: number;     // hours of daylight
}

export interface SocWindowTimes {
  morningPrompt: Date;    // sunrise + 30 min
  middayPrompt: Date;     // solar noon
  eveningPrompt: Date;    // sunset + 30 min
  nextMorningPrompt: Date;// tomorrow sunrise + 30 min
}

// Calculate sun times for a given location and date
export function getSunTimes(lat: number, lon: number, date: Date = new Date()): SunTimes {
  const times = SunCalc.getTimes(date, lat, lon);
  const sunrise = times.sunrise;
  const sunset = times.sunset;
  const solarNoon = times.solarNoon;

  // Handle polar cases where sunrise/sunset may be invalid
  const validSunrise = isValidDate(sunrise) ? sunrise : new Date(date.setHours(6, 0, 0, 0));
  const validSunset  = isValidDate(sunset)  ? sunset  : new Date(date.setHours(20, 0, 0, 0));
  const validNoon    = isValidDate(solarNoon) ? solarNoon : new Date(date.setHours(12, 0, 0, 0));

  const dayHours   = (validSunset.getTime() - validSunrise.getTime()) / 3600000;
  const nightHours = 24 - dayHours;

  return { sunrise: validSunrise, sunset: validSunset, solarNoon: validNoon, nightHours, dayHours };
}

// Get the 3 SOC prompt windows for the day
export function getSocPromptWindows(lat: number, lon: number, date: Date = new Date()): SocWindowTimes {
  const { sunrise, sunset, solarNoon } = getSunTimes(lat, lon, date);

  const morningPrompt = new Date(sunrise.getTime() + 30 * 60 * 1000);   // +30 min
  const eveningPrompt = new Date(sunset.getTime()  + 30 * 60 * 1000);   // +30 min

  // Tomorrow morning
  const tomorrow = new Date(date);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowTimes = getSunTimes(lat, lon, tomorrow);
  const nextMorningPrompt = new Date(tomorrowTimes.sunrise.getTime() + 30 * 60 * 1000);

  return { morningPrompt, middayPrompt: solarNoon, eveningPrompt, nextMorningPrompt };
}

// Determine which SOC window we are currently in
export type SocWindow = "morning" | "midday" | "evening" | "overnight" | null;

export function getCurrentSocWindow(lat: number, lon: number): { window: SocWindow; nextPrompt: Date; windowLabel: string } {
  const now = new Date();
  const { morningPrompt, middayPrompt, eveningPrompt, nextMorningPrompt } = getSocPromptWindows(lat, lon, now);

  const morn = morningPrompt.getTime();
  const noon  = middayPrompt.getTime();
  const eve   = eveningPrompt.getTime();
  const t     = now.getTime();

  // Window definitions (30 min either side of prompt time = 1hr window)
  const W = 30 * 60 * 1000;

  if (t >= morn - W && t <= morn + W) {
    return { window: "morning", nextPrompt: morningPrompt, windowLabel: "Morning check-in" };
  }
  if (t >= noon - W && t <= noon + W) {
    return { window: "midday", nextPrompt: middayPrompt, windowLabel: "Midday check-in" };
  }
  if (t >= eve - W && t <= eve + W) {
    return { window: "evening", nextPrompt: eveningPrompt, windowLabel: "Evening check-in" };
  }
  if (t > eve + W) {
    return { window: "overnight", nextPrompt: nextMorningPrompt, windowLabel: "Next morning" };
  }

  // Between morning and midday
  if (t > morn + W && t < noon - W) {
    return { window: null, nextPrompt: middayPrompt, windowLabel: "Midday check-in" };
  }
  // Between midday and evening
  return { window: null, nextPrompt: eveningPrompt, windowLabel: "Evening check-in" };
}

// Check if a SOC check-in should be nudged right now (smart timing)
export function shouldNudgeSoc(
  lat: number,
  lon: number,
  lastCheckInAt: string | null,
  checksToday: number
): { shouldNudge: boolean; reason: string; windowLabel: string } {
  if (checksToday >= 3) {
    return { shouldNudge: false, reason: "Max 3 check-ins reached for today", windowLabel: "" };
  }

  const { window: currentWindow, windowLabel } = getCurrentSocWindow(lat, lon);
  if (!currentWindow) {
    return { shouldNudge: false, reason: "Not a prompt window", windowLabel };
  }

  // If there's been a recent check-in in this window, don't nudge
  if (lastCheckInAt) {
    const lastCheck = new Date(lastCheckInAt);
    const { morningPrompt, middayPrompt, eveningPrompt } = getSocPromptWindows(lat, lon, new Date());
    const windowStart = currentWindow === "morning" ? morningPrompt : currentWindow === "midday" ? middayPrompt : eveningPrompt;
    if (lastCheck.getTime() > windowStart.getTime() - 30 * 60 * 1000) {
      return { shouldNudge: false, reason: "Already checked in this window", windowLabel };
    }
  }

  return { shouldNudge: true, reason: `${windowLabel} window is active`, windowLabel };
}

// Format time as "6:32 AM"
export function formatTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });
}

// Calculate overnight drain between two SOC readings
export interface OvernightDrain {
  eveSoc: number;
  mornSoc: number;
  drainPercent: number;
  drainAh: number | null;   // if battery size known
  drainWh: number | null;   // if battery + voltage known
  nightHours: number;
  avgDrainPerHour: number | null;
  assessment: "expected" | "high" | "very_high" | "low";
  message: string;
}

export function calcOvernightDrain(
  eveSoc: number,
  mornSoc: number,
  batteryAh: number | null,
  voltageV: number,
  nightHours: number,
  estimatedNightWh: number | null // from loads page
): OvernightDrain {
  const drainPercent = Math.max(0, eveSoc - mornSoc);
  const drainAh = batteryAh ? (drainPercent / 100) * batteryAh : null;
  const drainWh = drainAh ? drainAh * voltageV : null;
  const avgDrainPerHour = drainWh && nightHours > 0 ? drainWh / nightHours : null;

  // Compare to estimated
  let assessment: OvernightDrain["assessment"] = "expected";
  let message = "";

  if (estimatedNightWh && drainWh !== null) {
    const ratio = drainWh / estimatedNightWh;
    if (ratio > 1.4) {
      assessment = "very_high";
      message = `You used ${Math.round(drainWh)}Wh overnight — ${Math.round((ratio - 1) * 100)}% more than your estimated ${Math.round(estimatedNightWh)}Wh. Your fridge may be working harder than expected, or there's a parasitic draw.`;
    } else if (ratio > 1.15) {
      assessment = "high";
      message = `You used ${Math.round(drainWh)}Wh overnight vs your estimated ${Math.round(estimatedNightWh)}Wh. Slightly higher than expected — cold night, or fridge running more?`;
    } else if (ratio < 0.7) {
      assessment = "low";
      message = `Nice — only ${Math.round(drainWh)}Wh overnight, well under your estimated ${Math.round(estimatedNightWh)}Wh. Battery efficiency looking good!`;
    } else {
      assessment = "expected";
      message = `Overnight draw of ${Math.round(drainWh)}Wh is right on track with your estimated loads. System is performing as expected.`;
    }
  } else if (drainWh !== null) {
    if (drainPercent > 30) {
      assessment = "high";
      message = `You dropped ${drainPercent}% overnight (${Math.round(drainWh)}Wh). Add your load estimates to see if this is normal for your setup.`;
    } else {
      assessment = "expected";
      message = `Overnight draw: ${drainPercent}% (${Math.round(drainWh)}Wh over ${nightHours.toFixed(1)} hours).`;
    }
  } else {
    message = `Battery dropped ${drainPercent}% overnight. Add your battery size for precise drain calculations.`;
  }

  return { eveSoc, mornSoc, drainPercent, drainAh, drainWh, nightHours, avgDrainPerHour, assessment, message };
}

// Streak helpers
export function calcStreak(checkIns: { recorded_at: string }[]): {
  current: number; longest: number; streakFreezes: number; lastCheckIn: Date | null;
} {
  if (checkIns.length === 0) return { current: 0, longest: 0, streakFreezes: 0, lastCheckIn: null };

  // Group by calendar day
  const daySet = new Set<string>();
  checkIns.forEach((c) => {
    const d = new Date(c.recorded_at);
    daySet.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
  });

  const days = Array.from(daySet).sort().reverse();
  const todayKey = (() => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; })();

  let current = 0;
  let longest = 0;
  let tempStreak = 0;
  let expectedDate = new Date();
  expectedDate.setHours(0, 0, 0, 0);

  // Build streak from today backwards
  for (let i = 0; i < days.length; i++) {
    const [y, m, day] = days[i].split("-").map(Number);
    const d = new Date(y, m, day);
    const diff = Math.round((expectedDate.getTime() - d.getTime()) / 86400000);

    if (diff <= 1) {
      tempStreak++;
      if (days[i] === todayKey || i === 0) current = tempStreak;
      expectedDate = d;
      expectedDate.setDate(expectedDate.getDate() - 1);
    } else {
      if (tempStreak > longest) longest = tempStreak;
      tempStreak = 1;
      expectedDate = d;
      expectedDate.setDate(expectedDate.getDate() - 1);
    }
  }
  if (tempStreak > longest) longest = tempStreak;

  // Streak freezes: 1 per 7 days of any check-in activity
  const streakFreezes = Math.floor(checkIns.length / 7);

  const sorted = [...checkIns].sort((a, b) => new Date(b.recorded_at).getTime() - new Date(a.recorded_at).getTime());
  const lastCheckIn = sorted[0] ? new Date(sorted[0].recorded_at) : null;

  return { current, longest, streakFreezes, lastCheckIn };
}

// Badges
export interface SocBadge {
  id: string; label: string; description: string; icon: string; earned: boolean; color: string;
}

export function getSocBadges(streak: number, totalCheckIns: number, accuracyPct: number | null): SocBadge[] {
  return [
    {
      id: "first_checkin",
      label: "First Light",
      description: "Logged your first SOC check-in",
      icon: "ri-sun-line",
      earned: totalCheckIns >= 1,
      color: "#f97316",
    },
    {
      id: "week_streak",
      label: "7-Day Streak",
      description: "Checked in 7 days in a row",
      icon: "ri-fire-line",
      earned: streak >= 7,
      color: "#ef4444",
    },
    {
      id: "month_streak",
      label: "30-Day Streak",
      description: "30 consecutive days of check-ins",
      icon: "ri-award-line",
      earned: streak >= 30,
      color: "#eab308",
    },
    {
      id: "early_bird",
      label: "Early Bird",
      description: "10+ morning check-ins at sunrise",
      icon: "ri-sun-foggy-line",
      earned: totalCheckIns >= 10,
      color: "#f59e0b",
    },
    {
      id: "night_owl",
      label: "Night Owl",
      description: "10+ evening check-ins at sunset",
      icon: "ri-moon-line",
      earned: totalCheckIns >= 20,
      color: "#818cf8",
    },
    {
      id: "precision",
      label: "Precision Logger",
      description: "Forecast accuracy within 10% on 5+ days",
      icon: "ri-focus-3-line",
      earned: accuracyPct !== null && accuracyPct >= 90 && totalCheckIns >= 5,
      color: "#22c55e",
    },
  ];
}

function isValidDate(d: unknown): d is Date {
  return d instanceof Date && !isNaN(d.getTime());
}
