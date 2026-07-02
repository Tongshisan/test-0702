import { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useWatt } from "@/contexts/WattContext";
import { usePageHelp } from "@/contexts/PageHelpContext";
import { usePalette } from "@/hooks/usePalette";
import { useStreak } from "@/components/feature/StreakTracker";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useLiveMonitoring } from "@/hooks/useLiveMonitoring";
import { useMaintenanceBadgeCount } from "@/hooks/useMaintenanceBadgeCount";
import { useUnifiedPowerModel } from "@/hooks/useUnifiedPowerModel";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import { useRigTime } from "@/hooks/useRigTime";
import { getEffectiveComponents } from "@/lib/componentsBridge";
import { fmtWh } from "@/components/feature/wizard/loads/utils";
import { trackEvent } from "@/lib/telemetry";
import { buildWattSolarSnapshot } from "@/lib/wattSolarSnapshot";
import { getCurrentSeasonForHemisphere } from "@/lib/seasonDetect";
import { generateStandbyDefaults } from "@/lib/standbyDefaults";
import { resolveStandbyLoadHours } from "@/lib/loadEngine";
import type { RigBriefingState } from "@/hooks/useRigBriefing";
import { computeRemainingLoadWh } from "@/components/feature/DarkMonitorDashboard";
import FadeIn from "@/components/base/FadeIn";
import { SafeRender } from "@/components/base/SafeRender";
import { useMaintenanceReminders } from "@/hooks/useMaintenanceReminders";
import UrgencyBanner from "./UrgencyBanner";
import MultiRigSummary from "./MultiRigSummary";
import MorningBriefingInline from "./MorningBriefingInline";
import DashboardMetricCard from "./DashboardMetricCard";
import TopologyPowerDiagram from "./TopologyPowerDiagram";
import CombinedPowerChart from "./CombinedPowerChart";
import ContextSidebar from "./ContextSidebar";
import MaintenanceAlertsCard from "./MaintenanceAlertsCard";
import QuickActionDock from "./QuickActionDock";
import ActiveLoadsAndComponentsPanel from "./ActiveLoadsAndComponentsPanel";
import SocCheckInModal from "@/components/feature/SocCheckInModal";
import StandbyConfigModal from "@/pages/rig-hub/loads/components/StandbyConfigModal";

interface Props {
  briefing: RigBriefingState;
  isPreview?: boolean;
}

function yieldStatusColor(status: string): string {
  if (status === "surplus") return "var(--color-success)";
  if (status === "shortfall") return "var(--color-danger)";
  return "var(--color-warning)";
}

function socColor(soc: number): string {
  if (soc >= 70) return "var(--color-success)";
  if (soc >= 40) return "var(--color-warning)";
  return "var(--color-danger)";
}

function TripCard({ trip }: { trip: { id: string; name: string; daysUntil: number } }) {
  return (
    <div className="flex items-center gap-2 p-2 rounded-lg" style={{ background: "var(--color-surface-muted)" }}>
      <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "var(--color-warning)" }}>
        <i className="ri-road-map-line text-xs" style={{ color: "var(--color-ink)" }} />
      </div>
      <div>
        <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{trip.name}</p>
        <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>
          {trip.daysUntil === 0 ? "Today!" : `in ${trip.daysUntil} days`}
        </p>
      </div>
    </div>
  );
}

function SkeletonMetricRow() {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="rounded-xl p-4 flex flex-col gap-2" style={{ background: "var(--color-card)", border: "1px solid var(--color-border-light)" }}>
          <div className="h-3 w-16 rounded" style={{ background: "var(--color-surface-muted)" }} />
          <div className="h-6 w-20 rounded" style={{ background: "var(--color-surface-muted)" }} />
          <div className="h-2 w-24 rounded" style={{ background: "var(--color-surface-muted)" }} />
        </div>
      ))}
    </div>
  );
}

function BlurredDashboardPreview() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="text-center">
        <i className="ri-dashboard-line text-4xl mb-3" style={{ color: "var(--color-ink-faint)" }} />
        <p className="text-sm font-bold" style={{ color: "var(--color-ink-muted)" }}>Dashboard Preview</p>
        <p className="text-xs mt-1" style={{ color: "var(--color-ink-faint)" }}>Create a rig to see your live dashboard</p>
      </div>
    </div>
  );
}

export default function DashboardGrid({ briefing, isPreview = false }: Props) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, profile } = useAuth();
  const { openWatt } = useWatt();
  const palette = usePalette();
  const accent = palette.primary;
  const { streak } = useStreak();
  const { setActiveRig } = useActiveRig();
  const { latestReading, deviceMetrics, lastSyncAt, refresh } = useLiveMonitoring(briefing.rig?.id ?? "");
  const { effectiveLocation, clearManualLocation } = useCurrentLocation();

  // Destructure briefing early so all derived values can use the aliases
  const {
    rig, allRigs, locationProfile, loadProfile, solarToday, solarTomorrow, solarHourlyToday,
    solarLoading, latestSoc, isMonitoringConnected, upcomingTrips,
    panelWatts, batteryAh, batteryWh, autonomyDays, dailyLoadWh,
    loadsCount, loading, isAtBase, socDisplay, lastSocAt,
    dcWh, acWh, peakAcW,
    standbyActive, standbyInverterOff, standbyDailyWh, standbyLoadsCount, toggleStandby,
  } = briefing;

  // ── Unified power model — single data source for all three widgets ──────
  const rigTime = useRigTime(locationProfile?.timezone ?? null);
  const powerModel = useUnifiedPowerModel({
    rig: rig ?? null,
    liveReading: latestReading,
    isMonitoringConnected,
    solarHourlyToday,
    solarToday,
    dailyLoadWh,
    dcWh: dcWh ?? 0,
    acWh: acWh ?? 0,
    peakAcW: peakAcW ?? 0,
    batteryAh,
    batteryWh,
    voltage: rig?.voltage ?? 12,
    latestSoc,
    standbyActive,
    standbyOverrides: loadProfile?.standbyOverrides,
    rigHour: rigTime.hour,
  });

  // Stale SOC detection (>12h warning, >24h danger)
  // SUPPRESS stale badge when live monitoring is providing SOC — they don't conflict
  const socAgeHours = lastSocAt?.iso
    ? (Date.now() - new Date(lastSocAt.iso).getTime()) / 3600000
    : null;
  const isSocStale = !isMonitoringConnected && socAgeHours !== null && socAgeHours > 12;
  const isSocVeryStale = !isMonitoringConnected && socAgeHours !== null && socAgeHours > 24;
  const staleSocColor = isSocVeryStale ? "var(--color-danger)" : isSocStale ? "var(--color-warning)" : null;
  const staleSocBadge = isSocVeryStale ? "Update needed" : isSocStale ? "12h+ old" : undefined;
  const staleSocSub = isSocVeryStale ? "Check in for accurate data" : isSocStale ? "Data getting stale — check in" : undefined;

  const ec = rig ? getEffectiveComponents(rig) : null;

  // Maintenance badge count — moved after briefing destructuring
  const maintCount = useMaintenanceBadgeCount(rig?.id ?? null);

  // Maintenance reminders for the autonomy card — surface upcoming items
  const { reminders: maintReminders } = useMaintenanceReminders(rig?.id ?? null, rig ?? null);
  const pendingReminders = maintReminders.filter((r) => r.status === "pending");
  const overdueReminders = pendingReminders.filter((r) => r.due_date && new Date(r.due_date) < new Date());
  const upcomingReminderCount = pendingReminders.length;
  const nextReminder = overdueReminders[0] ?? pendingReminders[0] ?? null;

  // ── Exact standby load names ─────────────────────────────────────────────
  const standbyLoadNames = useMemo(() => {
    if (!loadProfile) return [];
    const allLoads = [
      ...(loadProfile.dcLoads ?? []),
      ...(loadProfile.acLoads ?? []),
    ];
    let overrides: Record<string, { enabled: boolean; hoursPerDay?: number }>;
    if (loadProfile.standbyOverrides && Object.keys(loadProfile.standbyOverrides).length > 0) {
      overrides = loadProfile.standbyOverrides;
    } else {
      const defaults = generateStandbyDefaults(allLoads);
      overrides = defaults.overrides;
    }
    const names: string[] = [];
    for (const load of allLoads) {
      const hrs = resolveStandbyLoadHours(load, overrides);
      if (hrs > 0) {
        names.push(load.label ?? load.presetId ?? "Unknown");
      }
    }
    return names;
  }, [loadProfile]);

  // ── Publish solar physics snapshot for Watt AI ──────────────────────────
  // Whenever the solar forecast updates, store a structured snapshot globally
  // so WattPanel can include pre-computed numbers (no AI hallucination).
  useEffect(() => {
    if (!briefing.rig) return;

    // Battery temp from live monitoring (most accurate) or null
    const batteryTempC = latestReading?.battery_temp_c ?? null;

    // Live solar W from monitoring (if fresh)
    const liveSolarW = latestReading?.pv_power_w ?? null;
    const liveReadingAgeMinutes = latestReading?.recorded_at
      ? Math.floor((Date.now() - new Date(latestReading.recorded_at).getTime()) / 60000)
      : null;

    // Geographic lat for blanket positioning
    const lat = briefing.locationProfile?.lat ?? 0;

    const snap = buildWattSolarSnapshot(
      briefing.solarToday,
      briefing.solarHourlyToday,
      briefing.solarNext7,
      briefing.dailyLoadWh,
      briefing.dcWh ?? 0,
      briefing.acWh ?? 0,
      briefing.rig,
      briefing.latestSoc,
      briefing.isMonitoringConnected,
      batteryTempC,
      liveSolarW,
      liveReadingAgeMinutes,
      lat,
    );
    // Store on window for WattPanel to read (avoids prop drilling through entire tree)
    (window as Record<string, unknown>).__wattSolarSnapshot__ = snap;
    // Also publish a timestamp change event for WattPanel live sync
    window.dispatchEvent(new CustomEvent("offgrid:solar-snapshot-updated", { detail: { timestamp: snap.snapshotTimestamp } }));
  }, [
    briefing.solarToday,
    briefing.solarHourlyToday,
    briefing.solarNext7,
    briefing.dailyLoadWh,
    briefing.dcWh,
    briefing.acWh,
    briefing.rig,
    briefing.latestSoc,
    briefing.isMonitoringConnected,
    briefing.locationProfile,
    latestReading,
  ]);

  const [socModalOpen, setSocModalOpen] = useState(false);
  const [standbyModalOpen, setStandbyModalOpen] = useState(false);

  // Auto-open check-in modal from URL flag
  useEffect(() => {
    if (searchParams.get("checkin") === "1" && !isPreview) {
      setSocModalOpen(true);
      // Clear the param so refresh doesn't reopen
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, isPreview, setSearchParams]);

  const voltage = rig?.voltage ?? 12;
  const hasSolar = panelWatts > 0;
  const hasBattery = batteryAh > 0;
  const hasLoads = loadsCount > 0;
  const showTrajectory = hasBattery && latestSoc !== null && (dailyLoadWh > 0 || hasSolar);
  const yieldColor = solarToday?.yieldVsLoad ? yieldStatusColor(solarToday.yieldVsLoad.status) : "var(--color-success)";
  // Compute hours remaining for urgency threshold
  // Critical = less than 4 hours at current load; urgent = less than 8 hours
  const hoursRemaining = autonomyDays !== null && autonomyDays < 999
    ? autonomyDays * 24
    : null;
  // Urgent when less than 4h remaining (regardless of SOC%) — avoids false alarms on large banks
  const isUrgent = hoursRemaining !== null && hoursRemaining < 4;

  const hour = rigTime.hour;
  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const displayName = profile?.display_name ?? user?.email?.split("@")[0] ?? "Explorer";

  // Use effective location for display (travel-aware)
  const displayLocation = effectiveLocation ?? locationProfile;

  // Normalize location display name — EffectiveLocation has .name, LocationProfile has .locationName
  const locationDisplayName = (displayLocation as { locationName?: string; name?: string })?.locationName
    ?? (displayLocation as { locationName?: string; name?: string })?.name
    ?? null;

  // Is the user currently in travel mode (manual override active)?
  const isTravelMode = effectiveLocation?.source === "manual";

  // Page help drawer state
  const { helpContent, helpColor, openDrawer } = usePageHelp();

  // ── 4-pill summary: Remaining Ah, Remaining Load, Remaining Solar, Solar Tomorrow ──
  const summaryPills = useMemo(() => {
    const nowHourFloat = rigTime.hourFloat;
    const nowHourInt = Math.floor(nowHourFloat);
    const frac = 1 - (nowHourFloat - nowHourInt);

    // 1. Remaining Ah
    const remainingAh = batteryAh && latestSoc != null
      ? (batteryAh * latestSoc / 100).toFixed(1)
      : null;

    // 2. Remaining load Wh
    let remainingLoadWh: string;
    if (hasLoads) {
      if (standbyActive) {
        const remainingHrs = Math.max(0, 24 - nowHourFloat);
        remainingLoadWh = fmtWh(Math.round(standbyDailyWh * remainingHrs / 24));
      } else {
        const wh = computeRemainingLoadWh(loadProfile, nowHourFloat, dailyLoadWh);
        remainingLoadWh = wh > 0 ? fmtWh(Math.round(wh)) : fmtWh(0);
      }
    } else {
      remainingLoadWh = '—';
    }

    // 3. Remaining solar Wh
    let remainingSolarWh: string;
    if (hasSolar && !solarLoading && solarToday !== null) {
      let remaining = 0;
      for (const s of solarHourlyToday) {
        if (s.hour > nowHourInt) {
          remaining += s.clippedPowerW;
        } else if (s.hour === nowHourInt) {
          remaining += s.clippedPowerW * frac;
        }
      }
      remainingSolarWh = fmtWh(Math.round(remaining));
    } else {
      remainingSolarWh = '—';
    }

    // 4. Solar tomorrow Wh
    const tomorrowWh = solarTomorrow ? fmtWh(solarTomorrow.totalWh) : '—';
    const tomorrowColor = solarTomorrow?.yieldVsLoad
      ? yieldStatusColor(solarTomorrow.yieldVsLoad.status ?? "balanced")
      : "var(--color-ink)";

    return [
      { icon: 'ri-battery-2-line', label: 'Remaining Ah', value: remainingAh ?? '—', unit: 'Ah', comment: 'remaining battery', color: socColor(latestSoc ?? 0) },
      { icon: 'ri-plug-2-line', label: 'Remaining Load', value: remainingLoadWh, comment: 'remaining today', color: 'var(--color-secondary)' },
      { icon: 'ri-sun-line', label: 'Remaining Solar', value: remainingSolarWh, comment: 'still to collect', color: yieldColor },
      { icon: 'ri-sun-cloudy-line', label: 'Solar Tomorrow', value: tomorrowWh, comment: solarTomorrow?.conditionLabel ?? 'forecast', color: tomorrowColor },
    ];
  }, [batteryAh, latestSoc, hasLoads, hasSolar, loadProfile, rigTime.hourFloat, dailyLoadWh, standbyActive, standbyDailyWh, solarLoading, solarToday, solarHourlyToday, solarTomorrow, yieldColor]);

  // Loading skeleton
  if (loading && !rig) {
    return (
      <div className="flex items-center justify-center py-20">
        <i className="ri-loader-4-line text-3xl animate-spin" style={{ color: "var(--color-ink-faint)" }} />
      </div>
    );
  }

  // ── No rig: show blurred preview instead of empty state ──────────
  if (!rig && !isPreview) {
    return <BlurredDashboardPreview />;
  }

  return (
    <div style={{ background: "var(--color-surface)" }}>
      <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-5 pb-28 md:pb-6">

        {/* Multi-rig switcher is available via the sidebar rig card — no need for a duplicate strip here */}

        {/* ══════════════════════════════════════════════
            HEADER STRIP: greeting + streak + rig selector
        ══════════════════════════════════════════════ */}
        <FadeIn delay={50} className="mb-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            {/* Left: greeting + rig info */}
            <div>
              <h1 className="text-xl font-extrabold" style={{ color: "var(--color-ink)" }}>
                {greeting}, {displayName.split(" ")[0]}
              </h1>
              {rig && (
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>
                    {rig.name}
                    {isMonitoringConnected && (
                      <span className="ml-2 inline-flex items-center gap-1 font-bold" style={{ color: "var(--color-success)" }}>
                        <span className="w-1.5 h-1.5 rounded-full animate-pulse inline-block" style={{ background: "var(--color-success)" }} />
                        Live
                      </span>
                    )}
                  </p>
                  {/* Season pill — first */}
                  {(() => {
                    const lat = locationProfile?.lat ?? null;
                    const season = getCurrentSeasonForHemisphere(lat);
                    const seasonLabels: Record<string, string> = { summer: "Summer", autumn: "Autumn", winter: "Winter", spring: "Spring" };
                    const seasonColors: Record<string, string> = { summer: "var(--color-warning)", autumn: "var(--color-danger)", winter: "var(--color-learn)", spring: "var(--color-success)" };
                    const seasonIcons: Record<string, string> = { summer: "ri-sun-line", autumn: "ri-leaf-line", winter: "ri-snowy-line", spring: "ri-plant-line" };
                    const color = seasonColors[season] ?? "var(--color-ink-faint)";
                    return (
                      <span className="flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded-md font-medium" style={{ background: `color-mix(in srgb, ${color} 8%, transparent)`, color }}>
                        <i className={`${seasonIcons[season] ?? "ri-calendar-line"} text-[9px]`} />
                        {seasonLabels[season] ?? season}
                      </span>
                    );
                  })()}
                  {/* Location — after season */}
                  {displayLocation && (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => navigate("/rigs?tab=location")}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium cursor-pointer whitespace-nowrap"
                        style={{ background: "var(--color-surface-muted)", color: "var(--color-ink-faint)", border: "1px solid var(--color-border-light)" }}
                      >
                        <i className="ri-map-pin-2-line" />
                        {locationDisplayName?.split(",")[0] ?? "Location"}
                        {isTravelMode && (
                          <span className="ml-1 px-1 py-0.5 rounded text-[8px] font-bold" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)", color: "var(--color-warning)" }}>
                            TRAVEL
                          </span>
                        )}
                      </button>
                      {isTravelMode && (
                        <button
                          onClick={() => {
                            clearManualLocation();
                            window.dispatchEvent(new CustomEvent("offgrid:current-location-changed", {
                              detail: { location: locationProfile ? { name: locationProfile.locationName, lat: locationProfile.lat, lon: locationProfile.lon } : null }
                            }));
                          }}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer whitespace-nowrap"
                          style={{
                            background: "color-mix(in srgb, var(--color-success) 10%, transparent)",
                            color: "var(--color-success)",
                            border: "1px solid color-mix(in srgb, var(--color-success) 25%, transparent)",
                          }}
                          title="Revert to your saved profile location"
                        >
                          <i className="ri-home-2-line" />
                          Back home
                        </button>
                      )}
                    </div>
                  )}
                  {/* Standby toggle moved to Energy Flow header */}
                </div>
              )}

            </div>

            {/* Right: streak counter + help button */}
            <div className="flex items-center gap-2 flex-wrap">
              {helpContent && (
                <button
                  onClick={openDrawer}
                  className="w-7 h-7 flex items-center justify-center rounded-lg border transition-all cursor-pointer"
                  style={{ backgroundColor: `${helpColor}12`, borderColor: `${helpColor}25`, color: `${helpColor}80` }}
                  title="Page help"
                >
                  <i className="ri-question-line text-xs" />
                </button>
              )}
            </div>
          </div>
        </FadeIn>

        {/* ══════════════════════════════════════════════
            ROW 1: Morning Briefing inline
        ══════════════════════════════════════════════ */}
        <FadeIn delay={80} className="mb-5">
          <MorningBriefingInline />
        </FadeIn>



        {/* ══════════════════════════════════════════════
            ROW 2: Energy Flow (moved to top)
        ══════════════════════════════════════════════ */}
        {/* Urgency banner — sits directly above energy flow, contextual with system state */}
        {isUrgent && latestSoc !== null && (
          <FadeIn delay={120} className="mb-3">
            <UrgencyBanner soc={latestSoc} hoursRemaining={hoursRemaining} />
          </FadeIn>
        )}
        <FadeIn delay={130} className="mb-2">
          <SafeRender name="TopologyPowerDiagram">
            <TopologyPowerDiagram briefing={briefing} liveReading={latestReading} powerModel={powerModel} deviceMetrics={deviceMetrics} lastSyncAt={lastSyncAt} refresh={refresh} standbyActive={standbyActive} standbyLoadNames={standbyLoadNames} standbyDailyWh={standbyDailyWh} standbyInverterOff={standbyInverterOff} onToggleStandby={toggleStandby} onConfigureStandby={() => setStandbyModalOpen(true)} />
          </SafeRender>
        </FadeIn>

        {/* ══════════════════════════════════════════════
            ROW 3: Remaining summary — 4 equal pills full width
        ══════════════════════════════════════════════ */}
        <FadeIn delay={160} className="mb-5">
          <DashboardMetricCard
            icon="ri-dashboard-line"
            label="Remaining"
            value=""
            color="var(--color-secondary)"
            pills={summaryPills}
            onClick={() => navigate("/rigs")}
          />
        </FadeIn>

        {/* ══════════════════════════════════════════════
            ROW 4: CombinedPowerChart (left) + ContextSidebar (right)
        ══════════════════════════════════════════════ */}
        <FadeIn delay={200}>
          <div className="grid grid-cols-12 gap-4 mb-5">
            {/* Left column: CombinedPowerChart + Active Loads */}
            <div className="col-span-12 lg:col-span-8 flex flex-col gap-4">
              <SafeRender name="CombinedPowerChart">
                <CombinedPowerChart
                  powerModel={powerModel}
                  batteryWh={batteryWh}
                  batteryChemistry={rig?.existingComponents?.battery?.chemistry ?? null}
                  hasSolar={hasSolar}
                  panelWatts={panelWatts}
                  locationProfile={locationProfile}
                  upcomingTrips={upcomingTrips}
                  solarNext7={briefing.solarNext7 ?? []}
                  solarTomorrow={solarTomorrow}
                  rig={rig}
                  solarHourlyToday={briefing.solarHourlyToday}
                  solarToday={solarToday}
                  dailyLoadWh={dailyLoadWh}
                />
              </SafeRender>

              {(hasLoads || rig && (rig as Record<string, unknown>).atomicInventory && ((rig as Record<string, unknown>).atomicInventory as { solarArrays?: unknown[] })?.solarArrays?.length) ? (
                <ActiveLoadsAndComponentsPanel briefing={briefing} />
              ) : null}
            </div>

            {/* Right column: Context Sidebar */}
            <div className="col-span-12 lg:col-span-4">
              <ContextSidebar
                briefing={briefing}
                powerModel={powerModel}
                locationDisplayName={locationDisplayName}
              />
            </div>
          </div>
        </FadeIn>

        {/* ══════════════════════════════════════════════
            ROW 5: Maintenance alerts
        ══════════════════════════════════════════════ */}
        <FadeIn delay={240}>
          <div className="mb-5">
            <MaintenanceAlertsCard />
          </div>
        </FadeIn>

        {/* ══════════════════════════════════════════════
            QUICK ACTION DOCK
        ══════════════════════════════════════════════ */}
        {!isPreview && (
          <FadeIn delay={280}>
            <QuickActionDock briefing={briefing} />
          </FadeIn>
        )}
      </div>

      {/* SOC Check-In Modal — travel-aware: passes location name for confirmation */}
      <SocCheckInModal
        rigId={rig?.id ?? null}
        currentSoc={latestSoc}
        open={socModalOpen}
        onClose={() => setSocModalOpen(false)}
        locationName={displayLocation?.name ?? null}
        onSaved={() => {
          window.dispatchEvent(new CustomEvent("offgrid:soc-checkin-saved"));
        }}
      />

      {/* Standby Config Modal — opens inline from Configure button in header */}
      {loadProfile && (
        <StandbyConfigModal
          open={standbyModalOpen}
          onClose={() => setStandbyModalOpen(false)}
          dcLoads={loadProfile.dcLoads ?? []}
          acLoads={loadProfile.acLoads ?? []}
          existingOverrides={loadProfile.standbyOverrides ?? {}}
          existingInverterOff={loadProfile.inverterOffInStandby ?? true}
          onSave={(overrides, inverterOff) => {
            // Persist the standby overrides to the load profile
            import("@/pages/rig-hub/loads/data").then(({ upsertLoadProfileAsync }) => {
              const updated = {
                ...loadProfile,
                standbyOverrides: overrides,
                inverterOffInStandby: inverterOff,
              };
              upsertLoadProfileAsync(updated).then(() => {
                window.dispatchEvent(new CustomEvent("offgrid:rig-saved"));
              });
            });
          }}
        />
      )}
    </div>
  );
}