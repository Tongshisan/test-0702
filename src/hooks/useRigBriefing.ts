/**
 * useRigBriefing — Unified daily briefing data hook
 *
 * Single source of truth for the home page dashboard.
 * Assembles: active rig + location + loads + trips + solar forecast + monitoring
 *
 * Data priority: Supabase > localStorage
 * Syncs on mount and on rig-saved events.
 */

import { useState, useEffect, useCallback, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useLiveMonitoring } from "@/hooks/useLiveMonitoring";
import { useMonitoringAnomalies } from "@/hooks/useMonitoringAnomalies";
import { useRigSolarForecast } from "@/hooks/useRigSolarForecast";
import { useSocHistory } from "@/hooks/useSocHistory";
import { useRigTime } from "@/hooks/useRigTime";
import { supabase } from "@/lib/supabase";
import {
  loadLocationProfilesAsync,
  type OffGridSystem,
  type LocationProfile,
} from "@/lib/systemData";
import { loadAllLoadProfilesAsync, type SavedLoadProfile } from "@/pages/rig-hub/loads/data";
import type { DailySolarSummary, HourlySolarSlot } from "@/hooks/useRigSolarForecast";
import {
  getEffectiveComponents,
  systemTotalBatteryAh,
  systemTotalSolarW,
} from "@/lib/componentsBridge";
import { computeSeasonalDailyWh } from "@/components/feature/wizard/loads/calcEngine";
import { resolveStandbyLoadHours } from "@/lib/loadEngine";
import { computeParasiticDraw } from "@/lib/parasiticDraw";
import { generateStandbyDefaults } from "@/lib/standbyDefaults";
import { safeParseJson } from "@/lib/safeStorage";

// ── Types ────────────────────────────────────────────────────────────────────

export interface UpcomingTrip {
  id: string;
  name: string;
  startDate: string;
  daysUntil: number;
  destinationName: string | null;
  destinationLat: number | null;
  destinationLon: number | null;
}

export interface RigBriefingState {
  // Core rig data (from Supabase, synced)
  rig: OffGridSystem | null;
  allRigs: OffGridSystem[];
  locationProfile: LocationProfile | null;
  loadProfile: SavedLoadProfile | null;

  // Computed load stats
  dailyLoadWh: number;
  dailyLoadAh: number;
  dcWh: number;
  acWh: number;
  peakAcW: number;
  loadsCount: number;

  // Standby mode
  standbyActive: boolean;
  standbyInverterOff: boolean;
  standbyDailyWh: number;
  standbyLoadsCount: number;
  toggleStandby: () => void;

  // Solar forecast (real physics engine)
  solarToday: DailySolarSummary | null;
  solarTomorrow: DailySolarSummary | null;
  solarNext7: DailySolarSummary[];
  solarHourlyToday: HourlySolarSlot[];
  solarLoading: boolean;
  solarError: string | null;

  // Live monitoring
  latestSoc: number | null;
  isMonitoringConnected: boolean;
  monitoringAnomalies: ReturnType<typeof useMonitoringAnomalies>["anomalies"];

  // Trips
  upcomingTrips: UpcomingTrip[];

  // Derived stats
  panelWatts: number;
  batteryAh: number;
  batteryWh: number;
  autonomyDays: number | null;

  // Location & fallback context
  isAtBase: boolean;

  // Safe display values
  socDisplay: string | null;

  // Last manual SOC check-in time (for dashboard pill)
  lastSocAt: { time: string; date: string; relative: string; iso: string } | null;

  // Morning briefing text
  morningBriefing: string;

  // Loading state
  loading: boolean;
  ready: boolean;
}

// ── Load stats helper ─────────────────────────────────────────────────────

function computeLoadStats(
  profile: SavedLoadProfile | null,
  standbyOverrides?: Record<string, { enabled: boolean; hoursPerDay?: number }>,
  inverterOff?: boolean,
) {
  if (!profile) return { dcWh: 0, acWh: 0, peakAcW: 0, loadsCount: 0 };

  const useStandby = standbyOverrides && Object.keys(standbyOverrides).length > 0;

  // Null-guard arrays — if Supabase returns malformed data, dcLoads/acLoads may be undefined
  const dc = (profile.dcLoads ?? []).filter((l) => l?.enabled);
  const ac = (profile.acLoads ?? []).filter((l) => l?.enabled);

  function itemWh(l: (typeof dc)[0]): number {
    // In standby mode with inverter off, AC loads are zero
    if (useStandby && inverterOff && l.type === "ac") return 0;

    let hours: number;
    if (useStandby && standbyOverrides) {
      hours = resolveStandbyLoadHours(
        { id: l.id, hoursPerDay: l.hoursPerDay, loadClass: l.loadClass, activeSeasons: l.activeSeasons },
        standbyOverrides,
      );
      if (hours === 0) return 0;
    } else {
      hours = l.hoursPerDay;
    }

    const isAc = l.type === "ac";
    if (l.usageMode === "cyclic" && l.cycleCount && l.cycleDurationMinutes) {
      return computeSeasonalDailyWh(l.watts, (l.cycleCount * l.cycleDurationMinutes) / 60, 1, l.qty, isAc);
    }
    if (l.loadCycle != null && l.hoursPerDay === 24) {
      return computeSeasonalDailyWh(l.watts, hours, l.loadCycle, l.qty, isAc);
    }
    return computeSeasonalDailyWh(l.watts, hours, 1, l.qty, isAc);
  }

  const dcWh = dc.reduce((s, l) => s + itemWh(l), 0);
  const acWh = ac.reduce((s, l) => s + itemWh(l), 0);
  const peakAcW = useStandby && inverterOff ? 0 : ac.reduce((s, l) => s + (l.peakWatts || l.watts) * (l.qty || 1), 0);
  const loadsCount = useStandby
    ? dc.filter((l) => itemWh(l) > 0).length + ac.filter((l) => itemWh(l) > 0).length
    : dc.length + ac.length;

  return { dcWh, acWh, peakAcW, loadsCount };
}

// ── Morning briefing text generator ──────────────────────────────────────

function generateMorningBriefing(
  rig: OffGridSystem | null,
  solarToday: DailySolarSummary | null,
  latestSoc: number | null,
  upcomingTrips: UpcomingTrip[],
  dailyLoadWh: number,
  rigHour: number,
  standbyActive?: boolean,
  standbyDailyWh?: number,
): string {
  if (!rig) return "Set up your rig to see your daily briefing.";

  const parts: string[] = [];
  const greeting = rigHour < 12 ? "Good morning" : rigHour < 17 ? "Good afternoon" : "Good evening";

  parts.push(greeting + ".");

  // Standby context
  if (standbyActive && standbyDailyWh) {
    parts.push(`Rig is in standby mode — showing standby consumption (~${Math.round(standbyDailyWh)}Wh/day).`);
  }

  if (latestSoc !== null) {
    const socStr = `Battery is at ${Math.round(latestSoc)}%.`;
    parts.push(socStr);
  }

  if (solarToday) {
    const { conditionLabel, totalWh, peakHour, yieldVsLoad } = solarToday;
    const peakStr = peakHour > 0 ? ` Peak production around ${peakHour % 12 || 12}${peakHour >= 12 ? "pm" : "am"}.` : "";
    if (totalWh > 0) {
      parts.push(`${conditionLabel} today — expecting ${Math.round(totalWh)}Wh from solar.${peakStr}`);
    } else {
      parts.push(`${conditionLabel} today — minimal solar production expected.`);
    }

    if (yieldVsLoad) {
      if (yieldVsLoad.status === "surplus") {
        parts.push("You should be fully charged by midday.");
      } else if (yieldVsLoad.status === "shortfall") {
        const deficit = Math.round(dailyLoadWh - totalWh);
        parts.push(`Solar shortfall of ~${deficit}Wh — consider reducing loads.`);
      }
    }
  }

  const nextTrip = upcomingTrips[0];
  if (nextTrip) {
    if (nextTrip.daysUntil === 0) {
      parts.push(`Trip to ${nextTrip.name} starts today — check your rig readiness.`);
    } else if (nextTrip.daysUntil <= 3) {
      parts.push(`${nextTrip.name} in ${nextTrip.daysUntil} day${nextTrip.daysUntil !== 1 ? "s" : ""} — run a readiness check.`);
    } else if (nextTrip.daysUntil <= 14) {
      parts.push(`${nextTrip.name} coming up in ${nextTrip.daysUntil} days.`);
    }
  }

  return parts.join(" ");
}

// ── Main hook ─────────────────────────────────────────────────────────────

export function useRigBriefing(): RigBriefingState {
  const { user, authReady } = useAuth();
  const { activeRig, allRigs, loading: rigLoading } = useActiveRig();

  const [locationProfile, setLocationProfile] = useState<LocationProfile | null>(null);
  const [loadProfile, setLoadProfile] = useState<SavedLoadProfile | null>(null);
  const [upcomingTrips, setUpcomingTrips] = useState<UpcomingTrip[]>([]);
  const [dataLoading, setDataLoading] = useState(true);

  // ── Standby mode state (persisted in localStorage) ─────────────────
  const [standbyActive, setStandbyActive] = useState(() => {
    return safeParseJson(localStorage.getItem("offgrid_standby_mode"), { active: false }).active;
  });

  // Persist standby state changes
  const toggleStandby = useCallback(() => {
    setStandbyActive((prev) => {
      const next = !prev;
      localStorage.setItem("offgrid_standby_mode", JSON.stringify({ active: next }));
      window.dispatchEvent(new CustomEvent("offgrid:standby-changed", { detail: { active: next } }));
      return next;
    });
  }, []);

  // ── Load location + load profiles ──────────────────────────────────────
  const activeRigId = activeRig?.id ?? null;
  const activeLocationProfileId = activeRig?.activeLocationProfileId ?? null;
  const locationProfileIds = activeRig?.locationProfileIds ?? [];

  const loadData = useCallback(async () => {
    if (!activeRigId) {
      setLocationProfile(null);
      setLoadProfile(null);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    try {
      // Wrap each fetch independently so one failure doesn’t block the other
      const profilesResult = await loadLocationProfilesAsync(activeRigId).catch(() => [] as import("@/lib/systemData").LocationProfile[]);
      const loadProfilesResult = await loadAllLoadProfilesAsync(activeRigId).catch(() => [] as import("@/pages/rig-hub/loads/data").SavedLoadProfile[]);

      const loc =
        (profilesResult ?? []).find((p) => p.id === activeLocationProfileId) ??
        (profilesResult ?? []).find((p) => (locationProfileIds ?? []).includes(p.id)) ??
        (profilesResult ?? [])[0] ??
        null;
      setLocationProfile(loc);

      const lp = (loadProfilesResult ?? []).find((p) => p.setupId === activeRigId) ?? null;
      setLoadProfile(lp);
    } catch (err) {
      // Log but don’t crash — keep whatever we had
      console.warn("[useRigBriefing] loadData failed:", err);
    } finally {
      setDataLoading(false);
    }
  }, [activeRigId, activeLocationProfileId]);

  useEffect(() => {
    if (!rigLoading) loadData();
  }, [loadData, rigLoading]);

  // Listen for rig-saved events to re-sync
  useEffect(() => {
    const handler = () => loadData();
    window.addEventListener("offgrid:rig-saved", handler);
    window.addEventListener("offgrid:setup-saved", handler);
    window.addEventListener("offgrid:soc-checkin-saved", handler);
    return () => {
      window.removeEventListener("offgrid:rig-saved", handler);
      window.removeEventListener("offgrid:setup-saved", handler);
      window.removeEventListener("offgrid:soc-checkin-saved", handler);
    };
  }, [loadData]);

  // ── Fetch upcoming trips ──────────────────────────────────────────────
  useEffect(() => {
    if (!user || !authReady) return;
    const today = new Date().toISOString().split("T")[0];
    supabase
      .from("trips")
      .select("id, name, start_date, destination_name, destination_lat, destination_lon")
      .eq("user_id", user.id)
      .gte("start_date", today)
      .order("start_date", { ascending: true })
      .limit(5)
      .then(({ data }) => {
        if (data) {
          const now = new Date();
          setUpcomingTrips(
            data.map((t) => ({
              id: t.id as string,
              name: t.name as string,
              startDate: t.start_date as string,
              daysUntil: Math.max(0, Math.ceil((new Date(t.start_date as string).getTime() - now.getTime()) / 86400000)),
              destinationName: (t.destination_name as string | null) ?? null,
              destinationLat: (t.destination_lat as number | null) ?? null,
              destinationLon: (t.destination_lon as number | null) ?? null,
            }))
          );
        }
      })
      .catch(() => {});
  }, [user, authReady]);

  // ── Derived load stats ────────────────────────────────────────────────
  const loadStats = useMemo(() => {
    if (standbyActive && loadProfile?.standbyOverrides && Object.keys(loadProfile.standbyOverrides).length > 0) {
      return computeLoadStats(loadProfile, loadProfile.standbyOverrides, loadProfile.inverterOffInStandby ?? true);
    }
    return computeLoadStats(loadProfile);
  }, [loadProfile, standbyActive]);

  const standbyStats = useMemo(() => {
    if (!loadProfile) return { dailyWh: 0, loadsCount: 0 };
    // Always compute standby stats (even when not active) for display in the banner
    if (loadProfile.standbyOverrides && Object.keys(loadProfile.standbyOverrides).length > 0) {
      const stats = computeLoadStats(loadProfile, loadProfile.standbyOverrides, loadProfile.inverterOffInStandby ?? true);
      return { dailyWh: stats.dcWh + stats.acWh, loadsCount: stats.loadsCount };
    }
    // No overrides configured — generate smart defaults for preview
    const allLoads = [...(loadProfile.dcLoads ?? []), ...(loadProfile.acLoads ?? [])];
    const defaults = generateStandbyDefaults(allLoads);
    const preview = computeLoadStats(loadProfile, defaults.overrides, defaults.inverterOff);
    return { dailyWh: preview.dcWh + preview.acWh, loadsCount: preview.loadsCount };
  }, [loadProfile]);

  // When standby is active, daily load = standby consumption. Otherwise normal.
  const effectiveDailyLoadWh = standbyActive ? standbyStats.dailyWh : loadStats.dcWh + loadStats.acWh;
  const dailyLoadWh = effectiveDailyLoadWh;
  const dailyLoadAh = activeRig?.voltage ? dailyLoadWh / activeRig.voltage : 0;

  // ── Panel + battery stats ─────────────────────────────────────────────
  const ec = activeRig ? getEffectiveComponents(activeRig) : null;
  const panelWatts = activeRig ? systemTotalSolarW(activeRig) : 0;
  const batteryAh = activeRig ? systemTotalBatteryAh(activeRig) : 0;
  const voltage = activeRig?.voltage ?? 12;
  const batteryWh = batteryAh * voltage;

  // ── Solar forecast (real physics engine) ─────────────────────────────
  // useRigSolarForecast v2: reads all derating from activeRig.atomicInventory directly.
  // Per-array mount type, soiling, panel age, tilt, azimuth, shade risk, MPPT clipping
  // are all resolved inside the hook from atomicInventory — no intermediate derived state.
  const solar = useRigSolarForecast(
    activeRig,
    locationProfile,
    dailyLoadWh,
  );

  // ── Live monitoring ───────────────────────────────────────────────────
  const { latestReading: liveReading, isConnected: isMonitoringConnected } = useLiveMonitoring(activeRig?.id ?? "");
  // SOC fix: only query soc_history when we have a valid rig ID.
  // Passing "" causes WHERE system_id = '' → no results → latestSoc stays null.
  const socHistory = useSocHistory(activeRigId ?? "");
  const manualSoc = socHistory.latestSoc;
  const { anomalies: monitoringAnomalies } = useMonitoringAnomalies(
    activeRig?.id ?? null,
    String(voltage)
  );

  // Safe SOC resolution: live > manual > null (never NaN)
  const latestSoc: number | null = useMemo(() => {
    if (liveReading?.soc_percent != null && !Number.isNaN(liveReading.soc_percent)) return liveReading.soc_percent;
    if (manualSoc != null && !Number.isNaN(Number(manualSoc))) return Number(manualSoc);
    return null;
  }, [liveReading, manualSoc]);

  // Last manual check-in timestamp (local timezone) for the dashboard pill
  const lastSocAt = socHistory.lastCheckInAt;

  // ── Autonomy calculation ──────────────────────────────────────────────
  const autonomyDays = useMemo(() => {
    if (!batteryWh || !dailyLoadWh || latestSoc === null) return null;
    const usableFactor = ec?.battery?.chemistry === "lifepo4" ? 0.9 : 0.5;
    // CRITICAL FIX: use REMAINING energy based on current SOC, not full capacity
    const remainingWh = batteryWh * usableFactor * (latestSoc / 100);
    const solarWh = solar.today?.totalWh ?? 0;
    const netDrain = Math.max(0, dailyLoadWh - solarWh);
    if (netDrain === 0) return 999;
    const days = remainingWh / netDrain;
    return Math.round(days * 10) / 10;
  }, [batteryWh, dailyLoadWh, solar.today, ec?.battery?.chemistry, latestSoc]);

  // ── "At base" location-aware autonomy (when no trips planned) ──────────
  const isAtBase = useMemo(() => {
    // No upcoming trips = assume currently at base location
    return upcomingTrips.length === 0 && locationProfile != null;
  }, [upcomingTrips.length, locationProfile]);

  // ── Safe SOC display string (never NaN%) ─────────────────────────────
  const socDisplay = useMemo(() => {
    if (latestSoc === null) return null;
    const rounded = Math.round(latestSoc);
    if (Number.isNaN(rounded)) return null;
    return `${rounded}%`;
  }, [latestSoc]);

  // ── Morning briefing text ─────────────────────────────────────────────
  const brigRigTime = useRigTime(locationProfile?.timezone ?? null);
  const morningBriefing = useMemo(() =>
    generateMorningBriefing(activeRig, solar.today, latestSoc, upcomingTrips, dailyLoadWh, brigRigTime.hour, standbyActive, standbyStats.dailyWh),
    [activeRig, solar.today, latestSoc, upcomingTrips, dailyLoadWh, brigRigTime.hour, standbyActive, standbyStats.dailyWh]
  );

  const loading = rigLoading || dataLoading;
  const ready = !loading && !rigLoading;

  return {
    rig: activeRig,
    allRigs,
    locationProfile,
    loadProfile,
    dailyLoadWh,
    dailyLoadAh,
    dcWh: loadStats.dcWh,
    acWh: loadStats.acWh,
    peakAcW: loadStats.peakAcW,
    loadsCount: loadStats.loadsCount,
    // Standby mode
    standbyActive,
    standbyInverterOff: loadProfile?.inverterOffInStandby ?? true,
    standbyDailyWh: standbyStats.dailyWh,
    standbyLoadsCount: standbyStats.loadsCount,
    toggleStandby: toggleStandby,
    solarToday: solar.today,
    solarTomorrow: solar.tomorrow,
    solarNext7: solar.next7Days,
    solarHourlyToday: solar.hourly[0] ?? [],
    solarLoading: solar.loading,
    solarError: solar.error,
    latestSoc,
    isMonitoringConnected,
    monitoringAnomalies,
    upcomingTrips,
    panelWatts,
    batteryAh,
    batteryWh,
    autonomyDays,
    isAtBase,
    socDisplay,
    lastSocAt,
    morningBriefing,
    loading,
    ready,
  };
}