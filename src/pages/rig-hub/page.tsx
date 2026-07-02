import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { useParams, useSearchParams, useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { useWatt } from "@/contexts/WattContext";
import { useActiveRig } from "@/hooks/useActiveRig";
import { useRigHealthScore } from "@/hooks/useRigHealthScore";
import { useRigLog } from "@/hooks/useRigLog";
import { useBuildPhotos } from "@/hooks/useBuildPhotos";
import { useRigHardware } from "@/hooks/useRigHardware";
import { useRigMilestones } from "@/hooks/useRigMilestones";
import { useSeasonalProfile, type Season } from "@/hooks/useSeasonalProfile";
import { getCurrentSeasonForHemisphere } from "@/lib/seasonDetect";
import { usePredictiveMaintenance } from "@/hooks/usePredictiveMaintenance";
import { useMaintenanceReminders } from "@/hooks/useMaintenanceReminders";
import { useSafetyMode } from "@/hooks/useSafetyMode";
import { useSocHistory } from "@/hooks/useSocHistory";
import { useLiveMonitoring } from "@/hooks/useLiveMonitoring";
import { useMonitoringAnomalies } from "@/hooks/useMonitoringAnomalies";
import { usePredictiveSafety } from "@/hooks/usePredictiveSafety";
import { useRigValidation } from "@/hooks/useRigValidation";
import { useHealth } from "@/hooks/useHealth";
import { useHealthInsights } from "@/hooks/useHealthInsights";
import { useHealthScoreHistory } from "@/hooks/useHealthScoreHistory";
import { useWizardRegionDetection } from "@/hooks/useWizardRegionDetection";
import { useUserTier } from "@/hooks/useUserTier";
import { useRigReadiness } from "@/hooks/useRigReadiness";
import { loadAllSystemsAsync, loadLocationProfilesAsync, upsertLocationProfileAsync, upsertSystemAsync, getActiveSystemId } from "@/lib/systemData";
import { systemTotalBatteryAh, systemTotalSolarW } from "@/lib/componentsBridge";
import { loadAllLoadProfiles, loadAllLoadProfilesAsync, upsertLoadProfileAsync } from "@/pages/rig-hub/loads/data";
import { computeSeasonalDailyWh } from "@/components/feature/wizard/loads/calcEngine";
import { computeParasiticDraw, type ParasiticBreakdown } from "@/lib/parasiticDraw";
import { resolveLoadHoursForSeason } from "@/lib/loadEngine";
import { loadItemsToInstances } from "@/components/feature/loadPlannerV2/bridge";
import { getDisplayName, SYSTEM_TYPE_META } from "@/lib/systemData";
import type { OffGridSystem, LocationProfile, BuildCategory } from "@/lib/systemData";
import type { AtomicInventory } from "@/lib/atomicComponents";
import type { TabId, ScrollTarget } from "./components/RigHubTypes";
import { TAB_LIST, buildVisibleTabs, resolveTabVisibility, TAB_TIER, TAB_VISIBILITY } from "./components/RigHubTypes";
import { MOCK_BUILD_HUB_EMPTY } from "@/mocks/buildHub";
import HubShell from "@/components/feature/HubShell";
import RigDashboardTab from "./components/RigDashboardTab";
import RigComponentsTab from "./components/RigComponentsTab";
import RigLoadsTab from "./components/RigLoadsTab";
import RigContextTab from "./components/RigContextTab";
import RigLiveDataTab from "./components/RigLiveDataTab";
import RigIdentityTab from "./components/RigIdentityTab";
import TankManagerPanel from "./components/TankManagerPanel";
import TempMonitorPanel from "./components/TempMonitorPanel";
// RigHubMaintenance moved to BuildGuidePage
import RigHubPhotos from "./components/RigHubPhotos";
import RigConsideredFeaturesTab from "./components/RigConsideredFeaturesTab";
import RigWaterTab from "./components/RigWaterTab";
import RigPhotosTab from "./components/RigPhotosTab";
import SystemDiagramEditor from "./components/SystemDiagramEditor";
// build, journal, upgrades, gtd, maintenance moved to BuildGuidePage at /build-guide
import TierUpsellModal from "./components/TierUpsellModal";
import LogDeviceModal from "./components/LogDeviceModal";
import LocationWizardModal from "@/components/feature/LocationWizardModal";
import LocationCompactModal from "@/components/feature/LocationCompactModal";
import LoginModal from "@/components/feature/LoginModal";
import AIComponentPicker from "./components/AIComponentPicker";
import RigSmartTipsPanel, { generateSmartTips } from "./components/RigSmartTipsPanel";
import RigDefaultsChecklist from "./components/RigDefaultsChecklist";
import RigIdentityHeader from "./components/RigIdentityHeader";
import type { ComponentResult } from "@/hooks/useComponentSearch";
import RigHubHelpTab from "./components/RigHubHelpTab";
import AskWattTabSection from "./components/AskWattTabSection";
import RigHealthcheckTab from "./components/RigHealthcheckTab";
import TabTransition from "@/components/feature/TabTransition";
import RigHubSkeleton from "@/components/base/RigHubSkeleton";

const DASHBOARD_SEASON_ORDER: Season[] = ["summer", "autumn", "winter", "spring"];

export default function RigHubPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { setActiveRig } = useActiveRig();
  const { openWatt } = useWatt();
  /* ── Core state ── */
  const [smartTipsOpen, setSmartTipsOpen] = useState(false);
  // ── Save lock for dashboard: block tab switches when dirty ──
  const [isDashboardDirty, setIsDashboardDirty] = useState(false);
  // ── Load profile state — fetched from Supabase (primary) or localStorage (fallback) ──
  const [loadProfile, setLoadProfile] = useState<ReturnType<typeof loadAllLoadProfiles>[0] | null>(null);
  // ── Real concurrent peak from Power Planner (time-aware, not sum of all loads)
  // Compute directly from loadProfile so it's always available (independent of LoadPlannerRig mount)
  const computedConcurrentPeakW = useMemo(() => {
    if (!loadProfile) return 0;
    const dc = loadProfile.dcLoads ?? [];
    const ac = loadProfile.acLoads ?? [];
    if (dc.length === 0 && ac.length === 0) return 0;
    const instances = loadItemsToInstances(dc, ac);
    const active = instances.filter((l) => l.enabled);
    if (active.length === 0) return 0;
    let peak = 0;
    const STEP = 5 / 60;
    for (let h = 0; h < 24; h += STEP) {
      let w = 0;
      for (const l of active) {
        const segs = l.segments?.length ? l.segments : [{ startHour: 0, endHour: 24 }];
        if (segs.some((s) => {
          const sH = s.startHour; const eH = s.endHour;
          return eH <= sH ? (h >= sH || h < eH) : (h >= sH && h < eH);
        })) w += l.watts * l.qty;
      }
      if (w > peak) peak = w;
    }
    return Math.round(peak);
  }, [loadProfile]);

  // ── AC-only concurrent peak (for inverter sizing — inverter only powers AC loads)
  const acConcurrentPeakW = useMemo(() => {
    if (!loadProfile) return 0;
    const ac = loadProfile.acLoads ?? [];
    if (ac.length === 0) return 0;
    const instances = loadItemsToInstances([], ac);
    const active = instances.filter((l) => l.enabled);
    if (active.length === 0) return 0;
    let peak = 0;
    const STEP = 5 / 60;
    for (let h = 0; h < 24; h += STEP) {
      let w = 0;
      for (const l of active) {
        const segs = l.segments?.length ? l.segments : [{ startHour: 0, endHour: 24 }];
        if (segs.some((s) => {
          const sH = s.startHour; const eH = s.endHour;
          return eH <= sH ? (h >= sH || h < eH) : (h >= sH && h < eH);
        })) w += l.watts * l.qty;
      }
      if (w > peak) peak = w;
    }
    return Math.round(peak);
  }, [loadProfile]);

  // ── AC unscheduled peak: sum of all enabled AC loads regardless of scheduling (worst-case)
  const acUnscheduledPeakW = useMemo(() => {
    if (!loadProfile) return 0;
    return (loadProfile.acLoads ?? [])
      .filter((l) => l.enabled)
      .reduce((s, l) => s + l.watts * l.qty, 0);
  }, [loadProfile]);
  const [concurrentPeakW, setConcurrentPeakW] = useState(computedConcurrentPeakW);
  // Sync computed peak when loadProfile changes or LoadPlannerRig provides a real-time override
  useEffect(() => {
    setConcurrentPeakW((prev) => {
      // Only update if it changed significantly (>50W difference to avoid flicker)
      if (Math.abs(prev - computedConcurrentPeakW) > 50) return computedConcurrentPeakW;
      return prev;
    });
  }, [computedConcurrentPeakW]);
  const [pendingTabSwitch, setPendingTabSwitch] = useState<string | null>(null);
  const [showDirtyLockModal, setShowDirtyLockModal] = useState(false);
  const tripActionsRef = useRef<{ save: () => Promise<void>; cancel: () => void } | null>(null);
  const [dirtyLockSaving, setDirtyLockSaving] = useState(false);
  // Track whether the defaults checklist has been dismissed — refreshed after system loads
  const [sidebarChecklistDismissed, setSidebarChecklistDismissed] = useState(false);
  const [dismissedNonActiveBanner, setDismissedNonActiveBanner] = useState(false);
  const [system, setSystem] = useState<OffGridSystem | null>(null);
  const [allSystems, setAllSystems] = useState<OffGridSystem[]>([]);
  const [locationProfiles, setLocationProfiles] = useState<LocationProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [contentReady, setContentReady] = useState(false);
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [acknowledgedGaps, setAcknowledgedGaps] = useState<Set<string>>(new Set());
  const [showDiagramEditor, setShowDiagramEditor] = useState(false);
  const [logDeviceCategory, setLogDeviceCategory] = useState<string | null>(null);
  // ── Tier upsell modal state ──
  const [upsellModal, setUpsellModal] = useState<{ tabLabel: string; tabIcon: string; lockedLabel: string; requiredTier: string } | null>(null);
  const [locationWizardOpen, setLocationWizardOpen] = useState(false);
  const [locationEditOpen, setLocationEditOpen] = useState(false);
  const [locationEditFocusSeason, setLocationEditFocusSeason] = useState<Season | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [pendingLocationProfile, setPendingLocationProfile] = useState<LocationProfile | null>(null);
  // ── Dashboard season — single source of truth for all cards ──
  const [dashboardSeason, setDashboardSeason] = useState<Season>(() => getCurrentSeasonForHemisphere(null) as Season);
  const hasInitDashboardSeason = useRef(false);

  /* ── Edit component picker state ── */
  const [editPickerOpen, setEditPickerOpen] = useState(false);
  const [editPickerCategory, setEditPickerCategory] = useState<string>("battery");
  const [editPickerCategoryLabel, setEditPickerCategoryLabel] = useState<string>("Battery");
  const [editPickerCategoryIcon, setEditPickerCategoryIcon] = useState<string>("ri-battery-2-charge-line");
  const [editPickerCategoryColor, setEditPickerCategoryColor] = useState<string>("var(--color-success)");
  const [editPickerItem, setEditPickerItem] = useState<ComponentResult | null>(null);
  const [editPickerDeviceId, setEditPickerDeviceId] = useState<string | null>(null);
  const [editPickerCategoryId, setEditPickerCategoryId] = useState<string | null>(null);
  const categoriesRef = useRef<BuildCategory[]>([]);

  /* ── Scroll target + highlight state ── */
  const [scrollTarget, setScrollTarget] = useState<ScrollTarget | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const highlightRef = useRef<Set<string>>(new Set());
  const [highlightRings, setHighlightRings] = useState<Set<string>>(new Set());

  /* ── Content ready: hold skeleton for a brief moment after loading so sub-hooks settle ── */
  useEffect(() => {
    if (!loading && system) {
      const timer = setTimeout(() => setContentReady(true), 400);
      return () => clearTimeout(timer);
    } else if (loading) {
      setContentReady(false);
    }
  }, [loading, system]);

  /* ── Execute scroll + highlight when tab switches ── */
  useEffect(() => {
    if (!scrollTarget || activeTab !== scrollTarget.tab) return;
    const { section, highlight } = scrollTarget;
    setScrollTarget(null);
    requestAnimationFrame(() => {
      const el = document.querySelector(`[data-section="${section}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        if (highlight) {
          highlightRef.current.add(section);
          setHighlightRings(new Set(highlightRef.current));
          setTimeout(() => {
            highlightRef.current.delete(section);
            setHighlightRings(new Set(highlightRef.current));
          }, 2400);
        }
      }
    });
  }, [activeTab, scrollTarget]);

  /* ── Wizard state ── */
  const wizardDetection = useWizardRegionDetection();
  const { tier } = useUserTier();
  const userTierRank = TAB_TIER[tier ?? "scout"] ?? 0;

  /* ── Derived data ── */
  const locationProfile = useMemo(
    () =>
      // 1. Match by activeLocationProfileId (most specific)
      locationProfiles.find((p) => p.id === system?.activeLocationProfileId) ??
      // 2. Match by any ID in locationProfileIds array
      locationProfiles.find((p) => system?.locationProfileIds?.includes(p.id)) ??
      // 3. Match by systemId (broadest fallback)
      locationProfiles.find((p) => p.systemId === system?.id) ??
      null,
    [locationProfiles, system?.activeLocationProfileId, system?.locationProfileIds, system?.id]
  );

  // Snap dashboard season to hemisphere-aware current season once location loads (first load only)
  useEffect(() => {
    if (!hasInitDashboardSeason.current && locationProfile?.lat != null) {
      hasInitDashboardSeason.current = true;
      setDashboardSeason(getCurrentSeasonForHemisphere(locationProfile.lat) as Season);
    }
  }, [locationProfile?.lat]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Derived load values (must be BEFORE hooks that consume them) ── */
  // Use computeSeasonalDailyWh — the same engine used by the dashboard cards —
  // so that dcWh/acWh match what the Overview and Loads tabs display.
  const dcWh = useMemo(
    () =>
      (loadProfile?.dcLoads ?? [])
        .filter((l) => l.enabled)
        .reduce(
          (s, l) =>
            s + computeSeasonalDailyWh(l.watts, l.hoursPerDay, l.loadCycle, l.qty, false),
          0
        ) ?? 0,
    [loadProfile]
  );

  const acWh = useMemo(
    () =>
      (loadProfile?.acLoads ?? [])
        .filter((l) => l.enabled)
        .reduce(
          (s, l) =>
            s + computeSeasonalDailyWh(l.watts, l.hoursPerDay, l.loadCycle, l.qty, true),
          0
        ) ?? 0,
    [loadProfile]
  );

  const loadsCount = useMemo(
    () =>
      ((loadProfile?.dcLoads ?? []).filter((l) => l.enabled).length ?? 0) +
      ((loadProfile?.acLoads ?? []).filter((l) => l.enabled).length ?? 0),
    [loadProfile]
  );

  // ── Parasitic/system overhead draw (inverter idle, MPPT, BMS, monitoring) ──
  const parasiticBreakdown = useMemo(
    () => (system ? computeParasiticDraw(system) : null),
    [system]
  );
  const parasiticWh = parasiticBreakdown?.totalWh ?? 0;

  // ── Seasonal demand map (shared between Overview + Location tabs) ──
  const seasonalDemandMap = useMemo(() => {
    const map: Record<Season, number> = { spring: 0, summer: 0, autumn: 0, winter: 0 };
    if (!loadProfile) {
      for (const s of DASHBOARD_SEASON_ORDER) map[s as Season] = dcWh + acWh + parasiticWh;
      return map;
    }
    const allLoads = [...(loadProfile.dcLoads ?? []), ...(loadProfile.acLoads ?? [])];
    const allOverrides = loadProfile.seasonalOverrides ?? {};
    for (const season of DASHBOARD_SEASON_ORDER) {
      let total = 0;
      for (const load of allLoads) {
        if (!load.enabled) continue;
        const activeSeasons = (load.activeSeasons ?? []) as string[];
        if (activeSeasons.length > 0 && !activeSeasons.includes(season)) continue;
        const hours = resolveLoadHoursForSeason(load, season, allOverrides);
        if (hours === 0) continue;
        total += computeSeasonalDailyWh(load.watts, hours, load.loadCycle, load.qty, load.type === "ac");
      }
      map[season as Season] = (total > 0 ? total : dcWh + acWh) + parasiticWh;
    }
    return map;
  }, [loadProfile, dcWh, acWh, parasiticWh]);

  const readinessResult = useRigReadiness(system ?? null, locationProfile, loadsCount);
  const readiness = system ? readinessResult : null;

  /* ── Hooks ── */
  const rigHealth = useRigHealthScore(
    system ?? null,
    locationProfiles ?? [],
    ((loadProfile?.dcLoads ?? []).some((l) => l.enabled) || (loadProfile?.acLoads ?? []).some((l) => l.enabled)) ?? false,
    dcWh + acWh,
  );
  const rigLog = useRigLog(system?.id ?? null);
  const buildPhotos = useBuildPhotos(system?.id ?? null);
  const rigHardware = useRigHardware(system?.id ?? null);
  const milestones = useRigMilestones();
  // Get primary solar array tilt/azimuth from atomicInventory for accurate seasonal forecast
  const atomicInventoryForForecast = useMemo(() => {
    return (system?.atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined) ?? null;
  }, [system?.atomicInventory]);

  // Resolve tilt/azimuth from atomic array first, fallback to location profile
  const primaryArray = atomicInventoryForForecast?.solarArrays?.[0];
  const forecastTilt = primaryArray?.tiltAngle ?? locationProfile?.tilt ?? null;
  const forecastAzimuth = primaryArray?.azimuth ?? (typeof locationProfile?.roofDirection === "number" ? locationProfile.roofDirection : null);

  const seasonal = useSeasonalProfile(
    system?.id ?? null,
    locationProfile?.lat ?? null,
    locationProfile?.lon ?? null,
    forecastTilt,
    forecastAzimuth,
    atomicInventoryForForecast,
  );
  // Sync dashboard season to first selected season after ERA5 data arrives
  useEffect(() => {
    const selected = (seasonal.selectedSeasons ?? []) as Season[];
    const ordered = DASHBOARD_SEASON_ORDER.filter((s) => selected.includes(s));
    if (ordered.length > 0 && !ordered.includes(dashboardSeason)) {
      setDashboardSeason(ordered[0]);
    }
  }, [seasonal.selectedSeasons]);

  // Publish real ERA5 seasonal PSH data to window so Watt can use the same
  // numbers as the Season Overview cards (avoids rough-multiplier mismatch).
  useEffect(() => {
    if (seasonal.allSeasonsData) {
      (window as Record<string, unknown>).__rigSeasonalData__ = seasonal.allSeasonsData;
    }
  }, [seasonal.allSeasonsData]);

  const predictiveMaintenance = usePredictiveMaintenance(system?.id ?? null, system?.voltage ?? 12);
  const maintenanceReminders = useMaintenanceReminders(system?.id ?? null, system ?? null);
  const safetyMode = useSafetyMode(user?.id);
  const socHistory = useSocHistory(system?.id ?? "", 30);
  const liveMonitoring = useLiveMonitoring(system?.id ?? "");
  const anomalies = useMonitoringAnomalies(system?.id ?? null, String(system?.voltage ?? 12));
  const predictiveSafety = usePredictiveSafety();
  const rigValidation = useRigValidation(system ?? null);
  const health = useHealth({
    systemId: system?.id ?? null,
    system: system ?? null,
    locationProfiles: locationProfiles ?? [],
    hasLoads: ((loadProfile?.dcLoads ?? []).some((l) => l.enabled) || (loadProfile?.acLoads ?? []).some((l) => l.enabled)) ?? false,
    dailyLoadWh: dcWh + acWh,
  });
  const healthInsights = useHealthInsights();
  const healthScoreHistory = useHealthScoreHistory(
    system?.id ?? null,
    readiness?.totalScore ?? null,
    readiness?.grade ?? null
  );

  /* Active issues count */
  const SKIP_GAP_IDS = new Set([
    "no-dims", "no-weight", "no-photo", "no-build-status", "no-primary-use", "no-alternator",
    "no-loads", "no-load-profile",
  ]);
  const powerGaps = (readiness?.gaps ?? []).filter((g) => !SKIP_GAP_IDS.has(g.id));
  const activeIssues = powerGaps.filter((g) => g.severity !== "optimise" && !acknowledgedGaps.has(g.id));
  const activeIssuesCount = activeIssues.length;

  /* ── Tier-aware tabs with badges ── */
  const PREVIEW_EMAIL = "jontycollinssa@gmail.com";
  const isPreviewUser = user?.email === PREVIEW_EMAIL;
  const tabsWithBadges = useMemo(() => {
    const badges: Partial<Record<TabId, number>> = {};
    if (activeIssuesCount > 0) badges.healthcheck = activeIssuesCount;
    const allTabs = buildVisibleTabs(userTierRank, badges);
    // Features Considered tab is restricted to preview user only
    return isPreviewUser ? allTabs : allTabs.filter((t) => t.id !== "considered");
  }, [activeIssuesCount, userTierRank, isPreviewUser]);

  /* ── Tab from URL ── */
  useEffect(() => {
    const tab = searchParams.get("tab") as TabId | null;
    if (tab && TAB_LIST.some((t) => t.id === tab)) {
      const vis = resolveTabVisibility(userTierRank, tab);
      if (vis === "visible") {
        setActiveTab(tab);
      }
    }
  }, [searchParams, userTierRank]);

  /* ── Scroll + tab switch helper ── */
  const scrollToSection = useCallback(
    (tab: TabId, section: string, highlight = true) => {
      if (activeTab !== tab) {
        setScrollTarget({ tab, section, highlight });
        setActiveTab(tab);
        setSearchParams((prev) => {
          const next = new URLSearchParams(prev);
          next.set("tab", tab);
          return next;
        });
      } else {
        // Already on correct tab — scroll immediately
        requestAnimationFrame(() => {
          const el = document.querySelector(`[data-section="${section}"]`);
          if (el) {
            el.scrollIntoView({ behavior: "smooth", block: "center" });
            if (highlight) {
              highlightRef.current.add(section);
              setHighlightRings(new Set(highlightRef.current));
              setTimeout(() => {
                highlightRef.current.delete(section);
                setHighlightRings(new Set(highlightRef.current));
              }, 2400);
            }
          }
        });
      }
    },
    [activeTab, setSearchParams]
  );

  const handleTabChange = useCallback(
    (tab: string) => {
      // All Rigs is a navigation link, not a real tab
      if (tab === "all-rigs") {
        navigate("/rigs");
        return;
      }
      const t = tab as TabId;
      const vis = resolveTabVisibility(userTierRank, t);
      if (vis === "locked") {
        const config = TAB_LIST.find((c) => c.id === t);
        const visConfig = TAB_VISIBILITY.find((v) => v.tab === t);
        const tierNames = Object.entries(TAB_TIER).find(([, rank]) => rank === visConfig?.unlockTier)?.[0] ?? "builder";
        setUpsellModal({
          tabLabel: config?.label ?? t,
          tabIcon: config?.icon ?? "ri-lock-line",
          lockedLabel: config?.lockedLabel ?? visConfig?.lockedLabel ?? "Upgrade to access this feature",
          requiredTier: tierNames,
        });
        return;
      }
      // Block tab switch if dashboard has unsaved changes
      if (activeTab === "overview" && tab !== "overview" && isDashboardDirty) {
        setPendingTabSwitch(tab);
        setShowDirtyLockModal(true);
        return;
      }
      setActiveTab(t);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", t);
        return next;
      });
    },
    [setSearchParams, activeTab, isDashboardDirty, userTierRank, showToast]
  );

  // ── Dirty lock modal handlers ──
  const handleDirtyLockSave = useCallback(async () => {
    setDirtyLockSaving(true);
    try {
      await tripActionsRef.current?.save();
    } catch { /* ignore */ }
    setDirtyLockSaving(false);
    setShowDirtyLockModal(false);
    // Now switch to the pending tab
    if (pendingTabSwitch) {
      const t = pendingTabSwitch as TabId;
      setPendingTabSwitch(null);
      setActiveTab(t);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", t);
        return next;
      });
    }
  }, [pendingTabSwitch, setSearchParams]);

  const handleDirtyLockDiscard = useCallback(() => {
    tripActionsRef.current?.cancel();
    setShowDirtyLockModal(false);
    if (pendingTabSwitch) {
      const t = pendingTabSwitch as TabId;
      setPendingTabSwitch(null);
      setActiveTab(t);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        next.set("tab", t);
        return next;
      });
    }
  }, [pendingTabSwitch, setSearchParams]);

  const handleDirtyLockStay = useCallback(() => {
    setShowDirtyLockModal(false);
    setPendingTabSwitch(null);
  }, []);

  /* ── Load data ── */
  const load = useCallback(async (silent = false) => {
    if (!id) return;
    if (!silent) setLoading(true);
    try {
      const [systems, profiles] = await Promise.all([
        loadAllSystemsAsync(user?.id ?? null),
        loadLocationProfilesAsync(undefined, user?.id ?? null),
      ]);
      setAllSystems(systems);
      const target = systems.find((s) => s.id === id) ?? null;
      setSystem(target);
      // Filter profiles to this rig only — prevents cross-rig location pollution
      setLocationProfiles(profiles.filter((p) => p.systemId === id));
      if (target) {
        // ── Do NOT auto-set active rig just by opening any rig page ──
        const currentActiveId = getActiveSystemId();
        if (!currentActiveId) {
          await setActiveRig(target.id);
        }
        // Read dismissed state from localStorage
        try {
          setSidebarChecklistDismissed(localStorage.getItem(`defaults_dismissed_${target.id}`) === "1");
        } catch { /* noop */ }
        try {
          setDismissedNonActiveBanner(localStorage.getItem(`non_active_banner_dismissed_${target.id}`) === "1");
        } catch { /* noop */ }
        // ── Fetch load profile from Supabase (primary) or localStorage (fallback) ──
        try {
          const profiles = await loadAllLoadProfilesAsync(target.id);
          const found = profiles.find((p) => p.setupId === target.id) ?? null;
          // ── Merge seasonal_overrides from localStorage if Supabase copy is empty ──
          // This handles the migration window where overrides existed locally but hadn't
          // been synced to Supabase yet (before the seasonal_overrides column was added).
          if (found) {
            const hasSupabaseOverrides = found.seasonalOverrides && Object.keys(found.seasonalOverrides).length > 0;
            if (!hasSupabaseOverrides) {
              const local = loadAllLoadProfiles();
              const localProfile = local.find((p) => p.setupId === target.id || p.id === found.id);
              const localOverrides = localProfile?.seasonalOverrides ?? {};
              if (Object.keys(localOverrides).length > 0) {
                const merged = { ...found, seasonalOverrides: localOverrides };
                setLoadProfile(merged);
                // Back-fill to Supabase so it's correct next time
                upsertLoadProfileAsync(merged).catch(() => {});
              } else {
                setLoadProfile(found);
              }
            } else {
              setLoadProfile(found);
            }
          } else {
            setLoadProfile(null);
          }
        } catch {
          // Fallback to localStorage
          const local = loadAllLoadProfiles();
          setLoadProfile(local.find((p) => p.setupId === target.id) ?? null);
        }
      }
    } catch {
      if (!silent) showToast("Could not load rig data", "error");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [id, setActiveRig, showToast]);

  useEffect(() => {
    load();
  }, [load]);

  /* ── Refresh handler ── */
  const handleSystemChanged = useCallback((silent = true) => {
    load(silent);
    // Re-check dismiss state after any system change
    if (system?.id) {
      try {
        setSidebarChecklistDismissed(localStorage.getItem(`defaults_dismissed_${system.id}`) === "1");
      } catch { /* noop */ }
    }
  }, [load, system?.id]);

  const handleSwitchBuild = useCallback(
    async (buildId: string) => {
      // Set as the global active rig so all other pages (home, watt, etc.) also switch
      await setActiveRig(buildId);
      navigate(`/rigs/${buildId}`);
    },
    [navigate, setActiveRig]
  );

  const handleAcknowledgeGap = useCallback((gapId: string) => {
    setAcknowledgedGaps((prev) => {
      const next = new Set(prev);
      next.add(gapId);
      return next;
    });
  }, []);

  const handleEditLocationSave = useCallback(async (profile: LocationProfile) => {
    await upsertLocationProfileAsync(profile);
    showToast("Location updated", "success");
    setLocationEditOpen(false);
    setLocationEditFocusSeason(null);
    handleSystemChanged();
  }, [showToast, handleSystemChanged]);

  const handleQuickEditSeason = useCallback((season: Season) => {
    setLocationEditFocusSeason(season);
    setLocationEditOpen(true);
  }, []);

  const handleSaveLocation = useCallback(async (profile: LocationProfile) => {
    if (!user) {
      setPendingLocationProfile(profile);
      setLoginOpen(true);
      return;
    }
    await upsertLocationProfileAsync(profile);
    showToast("Location added", "success");
    setLocationWizardOpen(false);
    handleSystemChanged();
  }, [user, showToast, handleSystemChanged]);

  const handleLoginSuccess = useCallback(() => {
    setLoginOpen(false);
    if (pendingLocationProfile) {
      setTimeout(() => {
        upsertLocationProfileAsync(pendingLocationProfile).then(() => {
          showToast("Location added", "success");
          setLocationWizardOpen(false);
          handleSystemChanged();
          setPendingLocationProfile(null);
        });
      }, 200);
    }
  }, [pendingLocationProfile, showToast, handleSystemChanged]);

  /* ── Categories that have a ComponentPickerModal equivalent ── */
  const PICKER_SUPPORTED_CATEGORIES = new Set(["power_storage", "power_generation", "solar_charging", "power_conversion", "dc_charging", "ac_charging"]);

  /* ── Add component picker state (browse mode) ── */
  const [addPickerOpen, setAddPickerOpen] = useState(false);
  const [addPickerCategory, setAddPickerCategory] = useState<string>("battery");
  const [addPickerCategoryLabel, setAddPickerCategoryLabel] = useState<string>("Battery");
  const [addPickerCategoryIcon, setAddPickerCategoryIcon] = useState<string>("ri-battery-2-charge-line");
  const [addPickerCategoryColor, setAddPickerCategoryColor] = useState<string>("var(--color-success)");
  const [addPickerCategoryId, setAddPickerCategoryId] = useState<string>("power_storage");

  /* ── Category meta lookup for edit picker ── */
  const CATEGORY_META: Record<string, { label: string; icon: string; color: string; pickerCategory: string }> = {
    power_storage:    { label: "Battery",          icon: "ri-battery-2-charge-line", color: "var(--color-success)", pickerCategory: "battery" },
    power_generation: { label: "Solar Panel",       icon: "ri-sun-line",              color: "var(--color-build)", pickerCategory: "solar_panel" },
    solar_charging:   { label: "Charge Controller", icon: "ri-cpu-line",              color: "var(--color-build)", pickerCategory: "mppt" },
    power_conversion: { label: "Inverter",          icon: "ri-flashlight-line",       color: "var(--color-warning)", pickerCategory: "inverter" },
    dc_charging:      { label: "DC-DC Charger",     icon: "ri-car-line",              color: "var(--color-travel)", pickerCategory: "dcdc_charger" },
    ac_charging:      { label: "Shore Power",       icon: "ri-plug-line",             color: "var(--color-community)", pickerCategory: "shore_power" },
  };

  /* Build a ComponentResult from a BuildDevice for edit mode */
  const deviceToComponentResult = useCallback((categoryId: string, deviceId: string): ComponentResult | null => {
    const cats = categoriesRef.current;
    const cat = cats.find((c) => c.id === categoryId);
    if (!cat) return null;
    const device = cat.devices.find((d) => d.id === deviceId);
    if (!device) return null;
    const specs = device.specs ?? {};
    return {
      id: device.id,
      brand: device.brand,
      model_name: device.model,
      category: CATEGORY_META[categoryId]?.pickerCategory ?? categoryId,
      tier: "community",
      price_aud: null,
      voltage_v: (specs.voltage as number) ?? null,
      capacity_ah: (specs.ah as number) ?? null,
      continuous_watts: (specs.watts as number) ?? null,
      peak_watts: null,
      max_pv_input_watts: null,
      mppt_charge_current_a: (specs.maxChargeA as number) ?? null,
      output_current_a: (specs.outputA as number) ?? null,
      chemistry: (specs.chemistry as string) ?? null,
      warranty_years: null,
      image_url: null,
      notes: null,
      max_discharge_current_a: null,
      max_charge_current_a: null,
      voc_v: null,
      isc_a: null,
      vmp_v: null,
      imp_a: null,
      watt_peak_wp: null,
      input_voltage_v: null,
      output_voltage_v: null,
      inverter_type: null,
      max_pv_voltage_v: (specs.maxPvV as number) ?? null,
      battery_voltage_range: null,
      input_voltage_range_v: null,
      dual_battery_support: null,
      smart_alternator_compatible: null,
      series_allowed: null,
      max_parallel_strings: null,
      userQty: device.qty,
    };
  }, []);

  const handleEditDevice = useCallback((categoryId: string, deviceId: string) => {
    const meta = CATEGORY_META[categoryId];
    if (!meta) return;
    const item = deviceToComponentResult(categoryId, deviceId);
    if (!item) return;
    setEditPickerCategoryId(categoryId);
    setEditPickerDeviceId(deviceId);
    setEditPickerCategory(meta.pickerCategory);
    setEditPickerCategoryLabel(meta.label);
    setEditPickerCategoryIcon(meta.icon);
    setEditPickerCategoryColor(meta.color);
    setEditPickerItem(item);
    setEditPickerOpen(true);
  }, [deviceToComponentResult]);

  const handleEditChecklistItem = useCallback((type: string) => {
    switch (type) {
      case "name":
        scrollToSection("rig", "name", true);
        break;
      case "battery": {
        const ai = (system?.atomicInventory as AtomicInventory | null | undefined);
        const deviceId = ai?.batteries?.[0]?.id ?? "sys-battery";
        handleEditDevice("power_storage", deviceId);
        break;
      }
      case "solar": {
        const ai = (system?.atomicInventory as AtomicInventory | null | undefined);
        const deviceId = ai?.solarArrays?.[0]?.id ?? "sys-panels";
        handleEditDevice("power_generation", deviceId);
        break;
      }
      case "loads":
        scrollToSection("loads", "loads-summary", true);
        break;
      case "location":
        setLocationWizardOpen(true);
        break;
      case "alternator":
        // Navigate to Rig tab and scroll to the alternator section
        scrollToSection("rig", "alternator", true);
        break;
      case "vehicle":
        // Navigate to Rig tab and scroll to the vehicle section
        scrollToSection("rig", "vehicle", true);
        break;
    }
  }, [system, scrollToSection, handleEditDevice]);

  const handleRemoveDevice = useCallback(async (categoryId: string, deviceId: string) => {
    if (!system) return;
    const ai = (system.atomicInventory as AtomicInventory | null | undefined);
    if (!ai) {
      // Legacy existingComponents path
      const ec = { ...system.existingComponents };
      if (categoryId === "power_storage") ec.battery = null;
      else if (categoryId === "power_generation") ec.panels = null;
      else if (categoryId === "solar_charging") ec.mppt = null;
      else if (categoryId === "power_conversion") ec.inverter = null;
      else if (categoryId === "dc_charging") ec.dcdc = null;
      const updated = { ...system, existingComponents: ec, updatedAt: new Date().toISOString() };
      try {
        await upsertSystemAsync(updated);
        showToast("Component removed", "success");
        handleSystemChanged();
      } catch {
        showToast("Couldn\'t remove component", "error");
      }
      return;
    }
    // AtomicInventory path
    const newAi: AtomicInventory = {
      ...ai,
      batteries: ai.batteries.filter((b) => b.id !== deviceId),
      solarArrays: ai.solarArrays.filter((a) => a.id !== deviceId),
      chargeControllers: ai.chargeControllers.filter((c) => c.id !== deviceId),
      inverters: ai.inverters.filter((i) => i.id !== deviceId),
      dcdcChargers: ai.dcdcChargers.filter((d) => d.id !== deviceId),
    };
    const updated = { ...system, atomicInventory: newAi, updatedAt: new Date().toISOString() };
    try {
      await upsertSystemAsync(updated as OffGridSystem);
      showToast("Component removed", "success");
      handleSystemChanged();
    } catch {
      showToast("Couldn\'t remove component", "error");
    }
  }, [system, showToast, handleSystemChanged]);

  const handleEditPickerSelect = useCallback(async (result: ComponentResult) => {
    if (!system || !editPickerCategoryId || !editPickerDeviceId) return;
    const ai = (system.atomicInventory as AtomicInventory | null | undefined);
    if (!ai) {
      // Legacy path — update existingComponents
      const ec = { ...system.existingComponents };
      const qty = result.userQty ?? 1;
      if (editPickerCategoryId === "power_storage" && result.capacity_ah != null) {
        ec.battery = { brand: result.brand, model: result.model_name, ah: result.capacity_ah, qty, chemistry: (result.chemistry as import("@/lib/systemData").BatteryChemistry) ?? "lifepo4", voltageV: result.voltage_v ?? system.voltage };
      } else if (editPickerCategoryId === "power_generation" && result.continuous_watts != null) {
        ec.panels = { brand: result.brand, model: result.model_name, watts: result.continuous_watts, qty };
      } else if (editPickerCategoryId === "solar_charging" && result.mppt_charge_current_a != null) {
        ec.mppt = { brand: result.brand, model: result.model_name, maxChargeA: result.mppt_charge_current_a, maxPvV: result.max_pv_voltage_v ?? null };
      } else if (editPickerCategoryId === "power_conversion" && result.continuous_watts != null) {
        ec.inverter = { brand: result.brand, model: result.model_name, watts: result.continuous_watts, type: "pure-sine" };
      } else if (editPickerCategoryId === "dc_charging" && result.output_current_a != null) {
        ec.dcdc = { brand: result.brand, model: result.model_name, outputA: result.output_current_a };
      }
      const updated = { ...system, existingComponents: ec, updatedAt: new Date().toISOString() };
      try {
        await upsertSystemAsync(updated);
        showToast("Component updated", "success");
        handleSystemChanged();
      } catch {
        showToast("Couldn\'t update component", "error");
      }
      return;
    }
    // AtomicInventory path — replace the matching device by id
    const qty = result.userQty ?? 1;
    const newAi: AtomicInventory = {
      ...ai,
      batteries: ai.batteries.map((b) => b.id === editPickerDeviceId
        ? { ...b, brand: result.brand, model: result.model_name, nominalAh: result.capacity_ah ?? b.nominalAh, qty, chemistry: (result.chemistry as import("@/lib/atomicComponents").AtomicBattery["chemistry"]) ?? b.chemistry, dodPercent: (result as import("@/pages/component-wizard/hooks/useProducts").DBProduct).dod_percent ?? b.dodPercent }
        : b),
      solarArrays: ai.solarArrays.map((a) => a.id === editPickerDeviceId
        ? { ...a, brand: result.brand, model: result.model_name, wattsPerPanel: result.continuous_watts ?? a.wattsPerPanel, qty, mounting: (result.mounting as import("@/lib/atomicComponents").AtomicSolarArray["mounting"]) ?? a.mounting }
        : a),
      chargeControllers: ai.chargeControllers.map((c) => c.id === editPickerDeviceId
        ? { ...c, brand: result.brand, model: result.model_name, maxChargeA: result.mppt_charge_current_a ?? c.maxChargeA, qty }
        : c),
      inverters: ai.inverters.map((i) => i.id === editPickerDeviceId
        ? { ...i, brand: result.brand, model: result.model_name, continuousW: result.continuous_watts ?? i.continuousW, qty }
        : i),
      dcdcChargers: ai.dcdcChargers.map((d) => d.id === editPickerDeviceId
        ? { ...d, brand: result.brand, model: result.model_name, outputA: result.output_current_a ?? d.outputA, qty }
        : d),
    };
    const updated = { ...system, atomicInventory: newAi, updatedAt: new Date().toISOString() };
    try {
      await upsertSystemAsync(updated as OffGridSystem);
      showToast("Component updated", "success");
      handleSystemChanged();
    } catch {
      showToast("Couldn\'t update component", "error");
    }
  }, [system, editPickerCategoryId, editPickerDeviceId, showToast, handleSystemChanged]);

  /* ── Handle adding a new component via picker (browse mode) ── */
  const handleAddPickerSelect = useCallback(async (result: ComponentResult) => {
    if (!system) return;
    const ai = (system.atomicInventory as AtomicInventory | null | undefined);
    const qty = result.userQty ?? 1;
    if (!ai) {
      // Legacy existingComponents path
      const ec = { ...system.existingComponents };
      if (addPickerCategoryId === "power_storage" && result.capacity_ah != null) {
        ec.battery = { brand: result.brand, model: result.model_name, ah: result.capacity_ah, qty, chemistry: (result.chemistry as import("@/lib/systemData").BatteryChemistry) ?? "lifepo4", voltageV: result.voltage_v ?? system.voltage };
      } else if (addPickerCategoryId === "power_generation" && result.continuous_watts != null) {
        ec.panels = { brand: result.brand, model: result.model_name, watts: result.continuous_watts, qty, voc: null, isc: null };
      } else if (addPickerCategoryId === "solar_charging" && result.mppt_charge_current_a != null) {
        ec.mppt = { brand: result.brand, model: result.model_name, maxChargeA: result.mppt_charge_current_a, maxPvV: result.max_pv_voltage_v ?? null };
      } else if (addPickerCategoryId === "power_conversion" && result.continuous_watts != null) {
        ec.inverter = { brand: result.brand, model: result.model_name, watts: result.continuous_watts, type: "pure-sine" };
      } else if (addPickerCategoryId === "dc_charging" && result.output_current_a != null) {
        ec.dcdc = { brand: result.brand, model: result.model_name, outputA: result.output_current_a };
      }
      const updated = { ...system, existingComponents: ec, updatedAt: new Date().toISOString() };
      try {
        await upsertSystemAsync(updated);
        showToast("Component added", "success");
        handleSystemChanged();
      } catch {
        showToast("Couldn\'t add component", "error");
      }
      return;
    }
    // AtomicInventory path — append new device
    const { generateId } = await import("@/lib/systemData");
    const newId = generateId("dev");
    const newAi: AtomicInventory = { ...ai };
    if (addPickerCategoryId === "power_storage" && result.capacity_ah != null) {
      newAi.batteries = [...ai.batteries, { id: newId, brand: result.brand, model: result.model_name, nominalAh: result.capacity_ah, qty, chemistry: (result.chemistry as import("@/lib/atomicComponents").AtomicBattery["chemistry"]) ?? "lifepo4", nominalVoltage: result.voltage_v ?? system.voltage, wiring: "parallel", mounting: "fixed", dodPercent: (result as import("@/pages/component-wizard/hooks/useProducts").DBProduct).dod_percent ?? null }];
    } else if (addPickerCategoryId === "power_generation" && result.continuous_watts != null) {
      newAi.solarArrays = [...ai.solarArrays, { id: newId, name: `Array ${ai.solarArrays.length + 1}`, brand: result.brand, model: result.model_name, wattsPerPanel: result.continuous_watts, qty, voc: result.voc_v ?? null, isc: result.isc_a ?? null, mounting: "roof_fixed", wiring: "series" }];
    } else if (addPickerCategoryId === "solar_charging" && result.mppt_charge_current_a != null) {
      const isDualCtrl = !!(result.capabilities?.includes("dc_dc_charging") && result.capabilities?.includes("mppt_charging"));
      newAi.chargeControllers = [...ai.chargeControllers, {
        id: newId,
        brand: result.brand,
        model: result.model_name,
        maxChargeA: result.mppt_charge_current_a,
        maxPvVoltage: result.max_pv_voltage_v ?? null,
        qty,
        sourceSolarArrayIds: [],
        sourceAlternator: false,
        // For dual DC-DC+MPPT controllers, capture the low solar shutdown from config panel
        ...(isDualCtrl ? { lowSolarShutdownA: (result as Record<string, unknown>).lowSolarShutdownA as number ?? 7 } : {}),
      } as import("@/lib/atomicComponents").AtomicChargeController];
    } else if (addPickerCategoryId === "power_conversion" && result.continuous_watts != null) {
      newAi.inverters = [...ai.inverters, { id: newId, brand: result.brand, model: result.model_name, continuousW: result.continuous_watts, peakW: result.peak_watts ?? result.continuous_watts * 2, qty, inverterType: "inverter" as const, hasCharger: false }];
    } else if (addPickerCategoryId === "dc_charging" && result.output_current_a != null) {
      newAi.dcdcChargers = [...ai.dcdcChargers, { id: newId, brand: result.brand, model: result.model_name, outputA: result.output_current_a, qty }];
    }
    const updated = { ...system, atomicInventory: newAi, updatedAt: new Date().toISOString() };
    try {
      await upsertSystemAsync(updated as OffGridSystem);
      showToast("Component added", "success");
      handleSystemChanged();
    } catch {
      showToast("Couldn\'t add component", "error");
    }
  }, [system, addPickerCategoryId, showToast, handleSystemChanged]);



  /* ── Categories derived from real system data ── */
  const categories: BuildCategory[] = useMemo(() => {
    const ec = system?.existingComponents ?? {};
    const ai = system?.atomicInventory as AtomicInventory | undefined;
    const make = (cat: BuildCategory): BuildCategory => cat;

    // Helper: build battery devices from atomic inventory (multi-battery support)
    const batteryDevices = (() => {
      if (ai?.batteries && ai.batteries.length > 0) {
        return ai.batteries.map((b, i) => ({
          id: b.id,
          type: "battery" as const,
          brand: b.brand || "Unknown",
          model: b.model || `${b.nominalAh}Ah`,
          qty: b.qty,
          provides: ["battery"],
          primaryCategory: "power_storage",
          specs: { ah: b.nominalAh, chemistry: b.chemistry, voltage: b.nominalVoltage },
          status: "active" as const,
        }));
      }
      if (ec.battery) {
        return [{
          id: "sys-battery",
          type: "battery" as const,
          brand: ec.battery.brand ?? "Unknown",
          model: ec.battery.model ?? "",
          qty: ec.battery.qty ?? 1,
          provides: ["battery"],
          primaryCategory: "power_storage",
          specs: { ah: ec.battery.ah, chemistry: ec.battery.chemistry, voltage: ec.battery.voltageV },
          status: "active" as const,
        }];
      }
      return [];
    })();

    // Helper: build solar array devices from atomic inventory (labeled arrays)
    const panelDevices = (() => {
      if (ai?.solarArrays && ai.solarArrays.length > 0) {
        return ai.solarArrays.map((arr) => ({
          id: arr.id,
          type: "solar_panel" as const,
          brand: arr.brand || "Unknown",
          model: arr.model || `${arr.wattsPerPanel}W Panel`,
          qty: arr.qty,
          provides: ["panels"],
          primaryCategory: "power_generation",
          specs: { watts: arr.wattsPerPanel, voc: arr.voc, mounting: arr.mounting, name: arr.name },
          status: "active" as const,
        }));
      }
      if (ec.panels) {
        return [{
          id: "sys-panels",
          type: "solar_panel" as const,
          brand: ec.panels.brand ?? "Unknown",
          model: ec.panels.model ?? "",
          qty: ec.panels.qty ?? 1,
          provides: ["panels"],
          primaryCategory: "power_generation",
          specs: { watts: ec.panels.watts, voc: ec.panels.voc },
          status: "active" as const,
        }];
      }
      return [];
    })();

    // Helper: build charge controller devices with topology awareness
    const controllerDevices = (() => {
      if (ai?.chargeControllers && ai.chargeControllers.length > 0) {
        return ai.chargeControllers.map((c) => {
          const linkedArrays = c.sourceSolarArrayIds
            .map((aid) => ai.solarArrays.find((a) => a.id === aid))
            .filter(Boolean);
          const linkedWatts = linkedArrays.reduce((sum, a) => sum + ((a?.wattsPerPanel ?? 0) * (a?.qty ?? 1)), 0);
          const sources: string[] = [];
          if (linkedArrays.length > 0) sources.push(`${linkedWatts}W solar`);
          if (c.sourceAlternator) sources.push("alternator");
          if (c.sourceShore) sources.push("shore");
          return {
            id: c.id,
            type: "standalone_mppt" as const,
            brand: c.brand || "Unknown",
            model: c.model || `${c.maxChargeA}A Controller`,
            qty: c.qty,
            provides: ["mppt"],
            primaryCategory: "solar_charging",
            specs: { maxChargeA: c.maxChargeA, maxPvV: c.maxPvVoltage, topology: sources.join(" + ") || "unknown source" },
            status: "active" as const,
          };
        });
      }
      if (ec.mppt) {
        return [{
          id: "sys-mppt",
          type: "standalone_mppt" as const,
          brand: ec.mppt.brand ?? "Unknown",
          model: ec.mppt.model ?? "",
          qty: 1,
          provides: ["mppt"],
          primaryCategory: "solar_charging",
          specs: { maxChargeA: ec.mppt.maxChargeA, maxPvV: ec.mppt.maxPvV ?? null },
          status: "active" as const,
        }];
      }
      return [];
    })();

    // Helper: build inverter devices
    const inverterDevices = (() => {
      if (ai?.inverters && ai.inverters.length > 0) {
        return ai.inverters.map((inv) => ({
          id: inv.id,
          type: "inverter_charger" as const,
          brand: inv.brand || "Unknown",
          model: inv.model || `${inv.continuousW}W Inverter`,
          qty: inv.qty,
          provides: ["inverter", inv.hasCharger ? "ac_charger" : null].filter(Boolean) as string[],
          primaryCategory: "power_conversion",
          specs: { watts: inv.continuousW, type: inv.inverterType, hasCharger: inv.hasCharger },
          status: "active" as const,
        }));
      }
      if (ec.inverter) {
        return [{
          id: "sys-inverter",
          type: "inverter_charger" as const,
          brand: ec.inverter.brand ?? "Unknown",
          model: ec.inverter.model ?? "",
          qty: 1,
          provides: ["inverter", "ac_charger"],
          primaryCategory: "power_conversion",
          specs: { watts: ec.inverter.watts, type: ec.inverter.type },
          status: "active" as const,
        }];
      }
      return [];
    })();

    // Helper: detect dual MPPT+DC-DC by model name (DCC50S, BCDC, Orion Smart etc)
    const isDualDcdcByName = (model: string) => {
      const m = (model || "").toUpperCase();
      return m.includes("DCC") || m.includes("BCDC") || m.includes("ORION") ||
        m.includes("DC-DC") || m.includes("DCDC") || m.includes("D250") || m.includes("D300");
    };

    // Helper: build DC-DC devices (standalone OR dual MPPT+DC-DC charge controllers)
    const dcdcDevices = (() => {
      if (ai?.dcdcChargers && ai.dcdcChargers.length > 0) {
        return ai.dcdcChargers.map((d) => ({
          id: d.id,
          type: "standalone_dcdc" as const,
          brand: d.brand || "Unknown",
          model: d.model || `${d.outputA}A DC-DC`,
          qty: d.qty,
          provides: ["dcdc"],
          primaryCategory: "dc_charging",
          specs: { outputA: d.outputA },
          status: "active" as const,
        }));
      }
      // Dual MPPT+DC-DC units stored as charge controllers — detected by type OR model name
      const dualCtrls = ai?.chargeControllers?.filter(
        (c) => {
          const ct = c.controllerType;
          return ct === "mppt_dcdc" || ct === "mppt_dcdc_ac" || ct === "dcdc" || ct === "dcdc_ac" || ct === "power_hub" || isDualDcdcByName(c.model || "");
        }
      ) ?? [];
      if (dualCtrls.length > 0) {
        return dualCtrls.map((d) => ({
          id: `dcdc-from-ctrl-${d.id}`,
          type: "standalone_dcdc" as const,
          brand: d.brand || "Unknown",
          model: d.model ? `${d.model} (DC-DC)` : `${d.maxChargeA}A Dual Charger`,
          qty: d.qty,
          provides: ["dcdc"],
          primaryCategory: "dc_charging",
          specs: { outputA: d.maxChargeA, note: "Dual MPPT+DC-DC" },
          status: "active" as const,
        }));
      }
      if (ec.dcdc) {
        return [{
          id: "sys-dcdc",
          type: "standalone_dcdc" as const,
          brand: ec.dcdc.brand ?? "Unknown",
          model: ec.dcdc.model ?? "",
          qty: 1,
          provides: ["dcdc"],
          primaryCategory: "dc_charging",
          specs: { outputA: ec.dcdc.outputA },
          status: "active" as const,
        }];
      }
      return [];
    })();

    // Helper: build shore power device
    const shoreDevices = (() => {
      if (ai?.shorePower) {
        return [{
          id: ai.shorePower.id,
          type: "shore_power" as const,
          brand: "Shore",
          model: `${ai.shorePower.inletAmps}A Inlet`,
          qty: 1,
          provides: ["shore_power"],
          primaryCategory: "ac_charging",
          specs: { inletAmps: ai.shorePower.inletAmps, inletType: ai.shorePower.inletType },
          status: "active" as const,
        }];
      }
      if (system?.shorePower?.hasInlet) {
        return [{
          id: "sys-shore",
          type: "shore_power" as const,
          brand: "Shore",
          model: `${system.shorePower.inletAmps ?? 15}A Inlet`,
          qty: 1,
          provides: ["shore_power"],
          primaryCategory: "ac_charging",
          specs: { inletAmps: system.shorePower.inletAmps, inletType: system.shorePower.inletType },
          status: "active" as const,
        }];
      }
      return [];
    })();

    return [
      make({
        id: "power_generation",
        label: "Power Generation",
        icon: "ri-sun-cloudy-line",
        color: "var(--color-build)",
        description: "Solar panels, alternators, generators, and shore power",
        devices: panelDevices,
        sizingComplete: panelDevices.length > 0,
        warnings: [],
      }),
      make({
        id: "power_storage",
        label: "Power Storage",
        icon: "ri-battery-2-charge-line",
        color: "var(--color-success)",
        description: "Batteries, BMS, and balancers",
        devices: batteryDevices,
        sizingComplete: batteryDevices.length > 0,
        warnings: [],
      }),
      make({
        id: "power_conversion",
        label: "Power Conversion",
        icon: "ri-flashlight-line",
        color: "var(--color-warning)",
        description: "Inverters, inverter/chargers, and all-in-one units",
        devices: inverterDevices,
        sizingComplete: inverterDevices.length > 0,
        warnings: [],
      }),
      make({
        id: "solar_charging",
        label: "Solar Charging",
        icon: "ri-sun-line",
        color: "var(--color-build)",
        description: "MPPTs, PWM controllers, and dual DC-DC+MPPT units",
        devices: controllerDevices,
        sizingComplete: controllerDevices.length > 0,
        warnings: [],
      }),
      make({
        id: "dc_charging",
        label: "DC Charging",
        icon: "ri-car-line",
        color: "var(--color-travel)",
        description: "DC-DC chargers and alternator regulators",
        devices: dcdcDevices,
        sizingComplete: dcdcDevices.length > 0,
        warnings: [],
      }),
      make({
        id: "ac_charging",
        label: "AC Charging",
        icon: "ri-plug-line",
        color: "var(--color-community)",
        description: "Standalone AC chargers (or satisfied by inverter/charger)",
        devices: shoreDevices,
        sizingComplete: shoreDevices.length > 0,
        warnings: [],
      }),
      make({
        id: "power_distribution",
        label: "Power Distribution",
        icon: "ri-node-tree",
        color: "var(--color-ink-faint)",
        description: "Cables, fuses, busbars, isolators, breakers, and shunts",
        devices: [],
        sizingComplete: false,
        warnings: [],
      }),
      make({
        id: "monitoring",
        label: "Monitoring & Control",
        icon: "ri-dashboard-line",
        color: "var(--color-travel)",
        description: "Battery monitors, displays, smart shunts, and controllers",
        devices: [],
        sizingComplete: false,
        warnings: [],
      }),
      make({
        id: "ac_distribution",
        label: "AC Distribution",
        icon: "ri-outlet-line",
        color: "var(--color-danger)",
        description: "AC breaker panels, transfer switches, ATS, and surge protection",
        devices: [],
        sizingComplete: false,
        warnings: [],
      }),
      make({
        id: "safety_protection",
        label: "Safety & Protection",
        icon: "ri-shield-check-line",
        color: "var(--color-danger)",
        description: "Grounding, temperature sensors, battery heaters, and LVD",
        devices: [],
        sizingComplete: false,
        warnings: [],
      }),
      make({
        id: "automation",
        label: "Automation",
        icon: "ri-robot-2-line",
        color: "var(--color-community)",
        description: "Auto-start controllers, generator triggers, and smart relays",
        devices: [],
        sizingComplete: false,
        warnings: [],
      }),
    ];
  }, [system?.existingComponents, system?.atomicInventory, system?.shorePower]);
  categoriesRef.current = categories;

  const getCategory = useCallback(
    (catId: string): BuildCategory => {
      const found = categories.find((c) => c.id === catId);
      if (found) return found;
      return {
        id: catId,
        label: catId.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
        icon: "ri-cpu-line",
        color: "var(--color-ink-faint)",
        description: "",
        devices: [],
        sizingComplete: false,
        warnings: [],
      };
    },
    [categories]
  );

  const getCategoriesForGroup = useCallback(
    (groupKey: "generation" | "storage" | "conversion" | "distribution" | "safety" | "automation"): BuildCategory[] => {
      const groupIds: Record<string, string[]> = {
        generation: ["power_generation", "solar_charging", "dc_charging", "ac_charging"],
        storage: ["power_storage"],
        conversion: ["power_conversion"],
        distribution: ["power_distribution", "ac_distribution", "monitoring"],
        safety: ["safety_protection"],
        automation: ["automation"],
      };
      const ids = groupIds[groupKey] ?? [];
      return ids.map((id) => getCategory(id)).filter((c) => c.devices.length > 0 || !c.sizingComplete);
    },
    [getCategory]
  );

  /* ── Smart tips count ── */
  const smartTipCount = useMemo(() => {
    if (!system) return 0;
    return generateSmartTips(system, locationProfile).length;
  }, [system, locationProfile]);

  // ── Peak season daily demand (for health check stat tile)
  const peakSeasonDemandWh = useMemo(() => {
    const values = Object.values(seasonalDemandMap);
    return values.length > 0 ? Math.max(...values) : 0;
  }, [seasonalDemandMap]);

  /* ── Non-active rig banner ── */
  const isViewingNonActiveRig = system && getActiveSystemId() !== id;
  const activeRigForBanner = allSystems.find((s) => s.id === getActiveSystemId()) ?? null;

  /* ── Loading or settling ── */
  if (loading || !contentReady) {
    return <RigHubSkeleton />;
  }

  /* ── Not found ── */
  if (!system) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center px-6" style={{ background: "var(--color-surface)" }}>
        <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-subtle)" }}>
          <i className="ri-tools-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
        </div>
        <h1 className="text-lg font-extrabold mb-2" style={{ color: "var(--color-ink)" }}>Rig not found</h1>
        <p className="text-sm mb-6" style={{ color: "var(--color-ink-muted)" }}>
          This rig may have been deleted or the link is incorrect.
        </p>
        <button
          onClick={() => navigate("/rigs")}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white cursor-pointer"
          style={{ background: "var(--color-build)" }}
        >
          <i className="ri-arrow-left-line" /> Back to My Rig
        </button>
      </div>
    );
  }

  const meta = SYSTEM_TYPE_META[system.type];
  const accentColor = meta.color;

  // Resolve the active tab label for the ribbon header
  const activeTabLabel = TAB_LIST.find((t) => t.id === activeTab)?.label ?? "Rig Specs";

  /* ── Derived stats for Rig Pulse ── */
  const totalAh = systemTotalBatteryAh(system);
  const totalSolarW = systemTotalSolarW(system);
  const dailyWh = dcWh + acWh;
  // Total consumption = configured loads + system overhead (inverter idle, MPPT, BMS, monitoring)
  const totalDailyWh = dailyWh + parasiticWh;

  /* Autonomy calculation */
  const sunHours = locationProfile?.avgSunHours ?? 5;
  const DERATING = 0.80;
  const rawSolarWh = totalSolarW * sunHours * DERATING;
  const effVoltage = (() => {
    const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
    if (ai?.batteries?.length) {
      const chem = (ai.batteries[0].chemistry ?? "").toLowerCase();
      if (chem === "lifepo4" || chem === "lithium-ion") return 12.8;
    }
    return system.voltage ?? 12;
  })();
  const effectiveDod = (() => {
    const ai = (system as Record<string, unknown>).atomicInventory as import("@/lib/atomicComponents").AtomicInventory | null | undefined;
    if (ai?.batteries?.length) {
      const chem = (ai.batteries[0].chemistry ?? "lifepo4").toLowerCase();
      return chem === "lifepo4" ? 0.95 : chem === "agm" ? 0.50 : chem === "gel" ? 0.50 : 0.95;
    }
    const bat = (system.existingComponents as Record<string, unknown>)?.battery as Record<string, unknown> | null;
    if (bat) {
      const chem = ((bat.chemistry as string) ?? "lifepo4").toLowerCase();
      return chem === "lifepo4" ? 0.95 : chem === "agm" ? 0.50 : chem === "gel" ? 0.50 : 0.95;
    }
    return 0.95;
  })();
  const batteryWh = totalAh * effVoltage * effectiveDod;
  const netDrain = dailyWh > 0 ? Math.max(0, dailyWh - rawSolarWh) : null;
  const autonomyDays = netDrain && netDrain > 0
    ? (batteryWh / netDrain).toFixed(1)
    : netDrain === 0 && dailyWh > 0
      ? "∞"
      : null;

  /* Worst-case autonomy */
  const worstPsh = seasonal?.seasonalData?.psh ?? null;
  const worstRawSolarWh = worstPsh != null ? totalSolarW * worstPsh * DERATING : null;
  const worstNetDrain = worstRawSolarWh != null && dailyWh > 0
    ? Math.max(0, dailyWh - worstRawSolarWh)
    : null;
  const worstAutonomyDays = worstNetDrain && worstNetDrain > 0
    ? (batteryWh / worstNetDrain).toFixed(1)
    : worstNetDrain === 0 && dailyWh > 0
      ? "∞"
      : null;
  const bestSeasonPsh = seasonal?.allSeasonsData
    ? Math.max(...Object.values(seasonal.allSeasonsData).map((d) => d.psh))
    : null;
  const bestRawSolarWh = bestSeasonPsh != null ? totalSolarW * bestSeasonPsh * DERATING : null;
  const bestNetDrain = bestRawSolarWh != null && dailyWh > 0
    ? Math.max(0, dailyWh - bestRawSolarWh)
    : null;
  const bestAutonomyDays = bestNetDrain && bestNetDrain > 0
    ? (batteryWh / bestNetDrain).toFixed(1)
    : bestNetDrain === 0 && dailyWh > 0
      ? "∞"
      : null;

  const tabContent = (() => {
    switch (activeTab) {
      case "healthcheck":
        return (
          <RigHealthcheckTab
            system={system}
            locationProfile={locationProfile}
            loadProfile={loadProfile}
            loadsCount={loadsCount}
            dcWh={dcWh}
            acWh={acWh}
            peakDailyWh={peakSeasonDemandWh}
            readiness={readiness}
            acknowledgedGaps={acknowledgedGaps}
            onAcknowledgeGap={handleAcknowledgeGap}
            onTabChange={handleTabChange}
            onOpenLocationWizard={() => setLocationWizardOpen(true)}
            onLogDevice={(cat) => setLogDeviceCategory(cat)}
            onEditChecklistItem={handleEditChecklistItem}
            onSystemChanged={handleSystemChanged}
            onOpenSmartTips={() => setSmartTipsOpen(true)}
            smartTipCount={smartTipCount}
          />
        );
      case "overview":
        return (
          <RigDashboardTab
            system={system}
            locationProfile={locationProfile}
            loadProfile={loadProfile}
            locationProfiles={locationProfiles}
            loadsCount={loadsCount}
            dcWh={dcWh}
            acWh={acWh}
            totalAh={totalAh}
            totalSolarW={totalSolarW}
            autonomyDays={autonomyDays}
            worstAutonomyDays={worstAutonomyDays}
            bestAutonomyDays={bestAutonomyDays}
            worstPsh={worstPsh}
            bestSeasonPsh={bestSeasonPsh}
            readiness={readiness}
            acknowledgedGaps={acknowledgedGaps}
            onAcknowledgeGap={handleAcknowledgeGap}
            onTabChange={handleTabChange}
            onOpenLocationWizard={() => setLocationWizardOpen(true)}
            onEditLocation={() => setLocationEditOpen(true)}
            onQuickEditSeason={handleQuickEditSeason}
            scrollToSection={scrollToSection}
            onLogDevice={(cat) => setLogDeviceCategory(cat)}
            onEditChecklistItem={handleEditChecklistItem}
            onSystemChanged={handleSystemChanged}
            maintenanceReminders={maintenanceReminders.reminders ?? []}
            detectedRegionLabel={wizardDetection.detectedRegionLabel}
            onOpenSmartTips={() => setSmartTipsOpen(true)}
            smartTipCount={smartTipCount}
            allSeasonsData={seasonal.allSeasonsData}
            activeSeason={dashboardSeason}
            onActiveSeasonChange={setDashboardSeason}
            parasiticWh={parasiticWh}
            parasiticBreakdown={parasiticBreakdown}
            seasonalDemandMap={seasonalDemandMap}
            onDirtyChange={setIsDashboardDirty}
            tripActionsRef={tripActionsRef}
          />
        );
      case "loads":
        return <RigLoadsTab system={system} loadProfile={loadProfile} locationProfile={locationProfile} activeSeason={dashboardSeason} onPeakChange={setConcurrentPeakW} acConcurrentPeakW={acConcurrentPeakW} acUnscheduledPeakW={acUnscheduledPeakW} />;
      case "rig":
        return (
          <RigIdentityTab
            system={system}
            onSystemChanged={handleSystemChanged}
            highlightRings={highlightRings}
            activeSeason={dashboardSeason}
          />
        );
      case "components":
        return (
          <RigComponentsTab
            system={system}
            locationProfile={locationProfile}
            onSystemChanged={handleSystemChanged}
            onLogDevice={(cat) => setLogDeviceCategory(cat ?? "power_storage")}
            dailyWh={dcWh + acWh}
            sunHours={locationProfile?.avgSunHours ?? undefined}
            peakLoadW={(() => {
              const dcPeak = (loadProfile?.dcLoads ?? [])
                .filter((l) => l.enabled)
                .reduce((s, l) => s + l.watts * l.qty, 0);
              const acPeak = (loadProfile?.acLoads ?? [])
                .filter((l) => l.enabled)
                .reduce((s, l) => s + l.watts * l.qty, 0);
              return dcPeak + acPeak;
            })()}
            dcWh={dcWh}
            acWh={acWh}
            dcCount={(loadProfile?.dcLoads ?? []).filter((l) => l.enabled).length}
            acCount={(loadProfile?.acLoads ?? []).filter((l) => l.enabled).length}
            activeSeason={dashboardSeason}
            concurrentPeakW={concurrentPeakW}
            acConcurrentPeakW={acConcurrentPeakW}
            acUnscheduledPeakW={acUnscheduledPeakW}
          />
        );
      case "location":
        return (
          <RigContextTab
            system={system}
            locationProfile={locationProfile}
            onLocationChanged={handleSystemChanged}
            dailyWh={dailyWh}
            loadProfile={loadProfile}
            loadsCount={loadsCount}
            detectedRegionLabel={wizardDetection.detectedRegionLabel}
            seasonalDemandMap={seasonalDemandMap}
          />
        );
      case "livedata":
        return (
          <RigLiveDataTab
            systemId={system.id}
            system={system}
            activeSeason={dashboardSeason}
          />
        );
      case "water":
        return (
          <RigWaterTab
            systemId={system.id}
            system={system}
            season={dashboardSeason}
          />
        );

      case "photos":
        return (
          <RigPhotosTab
            systemId={system.id}
            system={system}
            accentColor={accentColor}
          />
        );
      case "considered":
        return (
          <RigConsideredFeaturesTab
            system={system}
            locationProfile={locationProfile}
            dailyWh={dailyWh}
            sunHours={locationProfile?.avgSunHours ?? 5}
            dcWh={dcWh}
            acWh={acWh}
            loadsCount={loadsCount}
            totalAh={totalAh}
            totalSolarW={totalSolarW}
            readinessGaps={powerGaps}
            onSystemChanged={handleSystemChanged}
            onLogDevice={(cat) => setLogDeviceCategory(cat)}
            onTabChange={handleTabChange}
            onAskWatt={(prefill) => openWatt({ prefill, page: "rig-hub" })}
            activeSeason={dashboardSeason}
            allSeasonsData={seasonal.allSeasonsData}
            onNavigateToArray={(arrayId) => {
              handleTabChange("components");
            }}
          />
        );

      default:
        return null;
    }
  })();

  /* ── Right sidebar: removed — header now carries identity context ── */
  // const rigHubRightSidebar = null;

  return (
    <div style={{ animation: "fadeInUp 0.5s ease-out forwards" }}>
      <HubShell
        hubName={activeTabLabel}
        hubTagline={getDisplayName(system)}
        hubColor="var(--color-build)"
        hubIcon={meta.icon}
        tabs={[]}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        fullWidth={true}
        maxWidth="max-w-full"
        heroStats={[
          { label: "voltage", value: `${system.voltage}V`, icon: "ri-flashlight-line" },
          { label: "solar", value: `${totalSolarW}W`, icon: "ri-sun-cloudy-line" },
          { label: "battery", value: `${totalAh}Ah`, icon: "ri-battery-2-charge-line" },
          { label: "health", value: `${readiness?.grade ?? "—"}`, icon: "ri-heart-pulse-line" },
        ]}

        rightSidebar={null}
        showBuildContext={false}
        seoTitle={`${getDisplayName(system)} — Rig Hub | DIY Off-Grid Advisor`}
        seoDescription={`View and manage your ${meta.label} build. Health score, components, loads, maintenance, and trip planning all in one place.`}
        seoKeywords="off-grid rig, solar build, van build hub, system health, off-grid dashboard"
        canonical={`/rigs/${system.id}`}
        schema={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          "name": `${getDisplayName(system)} — Rig Hub`,
          "description": `View and manage your ${meta.label} build with health score, components, loads, and maintenance.`,
          "url": `https://www.diyoffgridadvisor.com/rigs/${system.id}`,
        }}
      >
        {/* Inline overview nudge — show location prompt if missing */}
        {activeTab === "overview" && !locationProfile && (
          <div className="max-w-7xl mx-auto px-4 md:px-6 pt-5">
            <button
              onClick={() => setLocationWizardOpen(true)}
              className="rounded-2xl border p-4 text-left cursor-pointer group transition-all hover:border-amber-500/40 w-full"
              style={{ background: "var(--color-card)", borderColor: "var(--color-surface-border)" }}
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "rgba(251,191,36,0.12)" }}>
                  <i className="ri-map-pin-line text-sm" style={{ color: "var(--color-warning)" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Add a location</p>
                  <p className="text-[10px] leading-relaxed mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                    Unlock seasonal forecasts, autonomy estimates, and trip planning.
                  </p>
                </div>
                <i className="ri-arrow-right-line text-xs flex-shrink-0 mt-1 opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--color-warning)" }} />
              </div>
            </button>
          </div>
        )}

        {/* ── Non-active rig banner ── */}
        {isViewingNonActiveRig && activeRigForBanner && !dismissedNonActiveBanner && (
          <div className="max-w-7xl mx-auto px-4 md:px-6 pt-5 pb-6">
            <div
              className="rounded-xl border px-4 py-3 flex items-center gap-3"
              style={{
                background: "color-mix(in srgb, var(--color-build) 6%, var(--color-surface))",
                borderColor: "color-mix(in srgb, var(--color-build) 25%, var(--color-surface-border))",
              }}
            >
              <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-build) 15%, transparent)" }}>
                <i className="ri-information-line text-sm" style={{ color: "var(--color-build)" }} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  You&apos;re viewing <strong>{getDisplayName(system)}</strong>
                </p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                  This is not your active rig. Watt and trip planning currently use <strong>{getDisplayName(activeRigForBanner)}</strong> as default.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  onClick={async () => {
                    await setActiveRig(system.id);
                    showToast(`${getDisplayName(system)} set as active rig`, "success");
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-90"
                  style={{ background: "var(--color-build)", color: "var(--color-card)" }}
                >
                  <i className="ri-check-line text-xs" />
                  Set as active
                </button>
                <button
                  onClick={() => {
                    setDismissedNonActiveBanner(true);
                    try {
                      localStorage.setItem(`non_active_banner_dismissed_${system.id}`, "1");
                    } catch { /* noop */ }
                  }}
                  className="w-7 h-7 flex items-center justify-center rounded-lg cursor-pointer transition-all hover:opacity-80"
                  style={{ color: "var(--color-ink-faint)" }}
                  aria-label="Dismiss warning"
                  title="Dismiss"
                >
                  <i className="ri-close-line text-xs" />
                </button>
              </div>
            </div>
          </div>
        )}

        <TabTransition tabKey={activeTab}>
          {tabContent}
        </TabTransition>
      </HubShell>

      {/* ── Modals / Drawers ── */}
      {showDiagramEditor && (
        <SystemDiagramEditor
          build={MOCK_BUILD_HUB_EMPTY}
          onClose={() => setShowDiagramEditor(false)}
          onSave={() => setShowDiagramEditor(false)}
        />
      )}

      {logDeviceCategory && (
        <LogDeviceModal
          isOpen={!!logDeviceCategory}
          onClose={() => setLogDeviceCategory(null)}
          categoryId={logDeviceCategory}
          categoryLabel={logDeviceCategory}
          systemId={system.id}
          onSaved={handleSystemChanged}
        />
      )}

      {locationEditOpen && locationProfile && (
        <LocationCompactModal
          system={system}
          existingProfile={locationProfile}
          existingNames={locationProfiles.filter((p) => p.id !== locationProfile.id).map((p) => p.name)}
          onSave={(profile) => { handleEditLocationSave(profile); }}
          onCancel={() => { setLocationEditOpen(false); setLocationEditFocusSeason(null); }}
          focusSeason={locationEditFocusSeason ?? undefined}
        />
      )}

      {locationWizardOpen && (
        <LocationWizardModal
          system={system}
          existingNames={locationProfiles.filter((p) => p.systemId === system.id).map((p) => p.name)}
          detectedRegion={wizardDetection.detectedRegionLabel}
          detectedRegionCountry={wizardDetection.detectedRegionCountry}
          detectedSubRegionCode={wizardDetection.detectedSubRegionCode}
          onSave={handleSaveLocation}
          onCancel={() => setLocationWizardOpen(false)}
        />
      )}

      {/* Login modal for unauthenticated location save */}
      <LoginModal
        open={loginOpen}
        onClose={() => { setLoginOpen(false); setPendingLocationProfile(null); }}
        contextMessage="Sign in to save your camping location and get solar estimates tailored to your rig."
        onSuccess={handleLoginSuccess}
      />

      {/* Add component picker modal (browse mode) */}
      {addPickerOpen && (
        <AIComponentPicker
          system={system as Record<string, unknown>}
          locationProfile={locationProfile}
          onClose={() => setAddPickerOpen(false)}
          onSelectComponent={async (result) => {
            await handleAddPickerSelect(result);
            setAddPickerOpen(false);
          }}
        />
      )}

      {/* ── Save Lock Modal: unsaved dashboard changes block tab switch ── */}
      {showDirtyLockModal && (
        <div className="fixed inset-0 z-[400] flex items-center justify-center p-4">
          <div
            className="absolute inset-0"
            style={{ background: "rgba(28,43,30,0.45)", backdropFilter: "blur(8px)" }}
            onClick={handleDirtyLockStay}
          />
          <div
            className="relative w-full max-w-sm rounded-2xl border overflow-hidden"
            style={{
              background: "var(--color-card)",
              borderColor: "var(--color-surface-border)",
              animation: "modalEnter 220ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b flex items-center gap-3" style={{ borderColor: "var(--color-surface-border)", background: "color-mix(in srgb, var(--color-warning) 6%, var(--color-surface))" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
                <i className="ri-edit-line text-sm" style={{ color: "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-xs font-extrabold" style={{ color: "var(--color-ink)" }}>Unsaved trip settings</p>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>You have unsaved changes on the Overview tab.</p>
              </div>
            </div>
            <div className="px-5 py-3 text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
              Save your changes before switching tabs, or discard them. You won&apos;t be able to return to this tab until you choose.
            </div>
            <div className="px-5 py-3 border-t flex justify-end gap-2" style={{ borderColor: "var(--color-surface-border)" }}>
              <button
                onClick={handleDirtyLockStay}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)", border: "1px solid var(--color-surface-border)" }}
              >
                Stay on tab
              </button>
              <button
                onClick={handleDirtyLockDiscard}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all hover:opacity-80"
                style={{ background: "color-mix(in srgb, var(--color-danger) 8%, transparent)", color: "var(--color-danger)", border: "1px solid color-mix(in srgb, var(--color-danger) 20%, transparent)" }}
              >
                Discard changes
              </button>
              <button
                onClick={handleDirtyLockSave}
                disabled={dirtyLockSaving}
                className="px-3 py-1.5 rounded-lg text-[10px] font-bold text-white cursor-pointer whitespace-nowrap transition-all hover:opacity-80 disabled:opacity-50"
                style={{ background: "var(--color-primary)" }}
              >
                {dirtyLockSaving ? (<><i className="ri-loader-4-line animate-spin mr-1 text-[9px]" />Saving...</>) : (<><i className="ri-check-line mr-1 text-[9px]" />Save &amp; Leave</>)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Per-tab help drawer — same slide-out style as wizard help */}
      <RigHubHelpTab activeTab={activeTab as import("./components/RigHubHelpTab").RigHubTabId} />

      {/* Smart Tips Panel */}
      <RigSmartTipsPanel
        system={system}
        locationProfile={locationProfile}
        open={smartTipsOpen}
        onClose={() => setSmartTipsOpen(false)}
        onNavigate={(path) => navigate(path)}
      />

      {/* Edit component picker modal */}
      {editPickerOpen && editPickerItem && (
        <AIComponentPicker
          system={system as Record<string, unknown>}
          locationProfile={locationProfile}
          editItem={editPickerItem}
          onClose={() => {
            setEditPickerOpen(false);
            setEditPickerItem(null);
          }}
          onSelectComponent={async (result) => {
            await handleEditPickerSelect(result);
            setEditPickerOpen(false);
            setEditPickerItem(null);
          }}
        />
      )}

      {/* Tier Upsell Modal */}
      {upsellModal && (
        <TierUpsellModal
          open={!!upsellModal}
          tabLabel={upsellModal.tabLabel}
          tabIcon={upsellModal.tabIcon}
          lockedLabel={upsellModal.lockedLabel}
          currentTier={tier ?? "scout"}
          requiredTier={upsellModal.requiredTier}
          onClose={() => setUpsellModal(null)}
        />
      )}

      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}