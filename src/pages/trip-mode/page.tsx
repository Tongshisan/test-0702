import { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { setPageContext } from "@/hooks/usePageContext";
import { calculateSimplifiedDailyYield, getSystemPanelWatts, getSystemBatteryUsableWh } from "@/lib/solarRuntime";
import HubShell from "@/components/feature/HubShell";
import { loadAllSystemsAsync, getActiveSystemId, type OffGridSystem, loadLocationProfilesAsync, type LocationProfile } from "@/lib/systemData";
import { loadAllLoadProfiles, type SavedLoadProfile, DC_LOAD_PRESETS, AC_LOAD_PRESETS, type LoadItem, type LoadPreset } from "@/pages/rig-hub/loads/data";
import { fetchSolarProfile } from "@/lib/solarApi";
import { fetch14DayForecast } from "@/lib/weatherForecast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/lib/supabase";
import TripDestinationInput from "./components/TripDestinationInput";
import TripModeHero from "./components/TripModeHero";
import CompactRigBar from "@/components/feature/CompactRigBar";
import TripResultDisplay from "./components/TripResultDisplay";
import TripModeSidebar from "./components/TripModeSidebar";
import UnifiedRigShell from "@/components/feature/UnifiedRigShell";
import { MONTHS, DEMO_SYSTEM, verdictConfig, type TripResult, type HistoryEntry, type CompareResult } from "./types";
import SmartHandoff from "@/components/feature/SmartHandoff";
import NpsFeedback from "@/components/feature/NpsFeedback";
import TripStreakCounter from "@/components/feature/TripStreakCounter";
import OfflinePackManager from "@/components/feature/OfflinePackManager";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import FeatureTasteStrip from "@/components/feature/FeatureTasteStrip";
import TripLocationPreview from "./components/TripLocationPreview";
import ComparisonCard from "./components/ComparisonCard";
import SmartSuggestions from "./components/SmartSuggestions";
import TripSkeletonLoader from "./components/TripSkeletonLoader";
import { safeParseJson } from "@/lib/safeStorage";
import { lifestyleTripDays } from "@/lib/wizardShared";
import type { LocationResult } from "@/components/feature/UnifiedLocationPicker";

const TABS = [
  { id: "check", label: "Trip Check", icon: "ri-road-map-line" },
  { id: "history", label: "History", icon: "ri-history-line" },
];

export default function TripModePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState("check");
  const [systems, setSystems] = useState<OffGridSystem[]>([]);
  const [systemsLoading, setSystemsLoading] = useState(true);
  const [selectedSystemId, setSelectedSystemId] = useState<string | null>(null);
  const [tripDays, setTripDays] = useState(7);
  const [destination, setDestination] = useState<{ name: string; lat: number; lon: number; country?: string } | null>(null);
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [result, setResult] = useState<TripResult | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [healthScore, setHealthScore] = useState<number | null>(null);
  const [forecastAdjustedSunHours, setForecastAdjustedSunHours] = useState<number | null>(null);
  const [drivingHoursPerDay, setDrivingHoursPerDay] = useState(0);
  const [selectedLoadProfileWh, setSelectedLoadProfileWh] = useState<number | null>(null);
  const [forecastMaxTemp, setForecastMaxTemp] = useState<number | null>(null);
  const [weatherForecast, setWeatherForecast] = useState<{ tempMax: number; cloudCover: number; rainChance: number; solarHours: number; confidence: string } | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [checklistProgress, setChecklistProgress] = useState({ complete: 0, total: 0 });
  const [aiAnalysis, setAiAnalysis] = useState<{ verdict: string; biggestFactor: string; recommendations: string[]; worstCase: string } | null>(null);
  const [aiAnalysisLoading, setAiAnalysisLoading] = useState(false);
  // Location profiles for season linking
  const [locationProfiles, setLocationProfiles] = useState<LocationProfile[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<string | null>(null);

  // ── NEW: Preview location state ──
  const [previewLocation, setPreviewLocation] = useState<LocationResult | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewResult, setPreviewResult] = useState<TripResult | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewSeason, setPreviewSeason] = useState<string | null>(null);
  const [comparisonMode, setComparisonMode] = useState(false);
  const [skeletonMessage, setSkeletonMessage] = useState<string | null>(null);

  const SEASON_META: Record<string, { label: string; icon: string; color: string }> = {
    summer: { label: "Summer", icon: "ri-sun-line", color: "#c8860a" },
    autumn: { label: "Autumn", icon: "ri-leaf-line", color: "#a0522d" },
    winter: { label: "Winter", icon: "ri-snowflake-line", color: "#5a7a96" },
    spring: { label: "Spring", icon: "ri-flower-line", color: "#6b8e5a" },
  };

  const CANONICAL_SEASONS = ["summer", "autumn", "winter", "spring"] as const;

  // Computed values used by effects and JSX — must be above all useEffect hooks
  const allSystems = isDemoMode ? [DEMO_SYSTEM, ...systems] : systems;
  const selectedSystem = allSystems.find((s) => s.id === selectedSystemId) ?? null;
  const rawPanelWatts = getSystemPanelWatts(selectedSystem);

  // ── Solar-MPPT gate: panels can't generate without a controller ──
  const solarHasController = useMemo(() => {
    if (!selectedSystem) return false;
    const ai = (selectedSystem as Record<string, unknown>).atomicInventory as Record<string, unknown> | undefined;
    const controllers = (ai?.chargeControllers ?? []) as Array<Record<string, unknown>>;
    const arrays = (ai?.solarArrays ?? []) as Array<Record<string, unknown>>;
    // Check for legacy panels too — they may not appear in atomicInventory yet
    const hasAtomicPanels = arrays.length > 0;
    const hasLegacyPanels = !!(selectedSystem.existingComponents?.panels);
    // No panels at all (neither atomic nor legacy) — gate doesn't matter
    if (!hasAtomicPanels && !hasLegacyPanels) return true;
    // Check: any controller that can handle solar (not pure DC-DC or AC charger)
    const solarCapableControllers = controllers.filter((c) => {
      const ct = (c.controllerType ?? "") as string;
      return ct !== "dcdc" && ct !== "dcdc_ac" && ct !== "ac_charger" && ct !== "other";
    });
    if (solarCapableControllers.length === 0) {
      // Only fall back to legacy MPPT if there are NO atomic panels
      // Atomic panels need a solar-capable atomic controller; legacy MPPT
      // does not power unlinked atomic arrays.
      if (!hasAtomicPanels && selectedSystem.existingComponents?.mppt) return true;
      return false;
    }
    // If panels are only in legacy format (no atomic arrays yet), they need a legacy MPPT to generate.
    // An atomic controller existing in inventory does NOT mean legacy panels are connected to it.
    if (!hasAtomicPanels && hasLegacyPanels) {
      return !!selectedSystem.existingComponents?.mppt;
    }
    // Authoritative source: controller's sourceSolarArrayIds list.
    // This is what's saved when the user ticks an array in the config panel.
    // linkedMpptId on arrays can be stale so we do NOT rely on it alone.
    const hasSourceLink = solarCapableControllers.some((c) => {
      const sourceIds = (c.sourceSolarArrayIds ?? []) as string[];
      return sourceIds.length > 0 && arrays.some((a) => sourceIds.includes(a.id as string));
    });
    return hasSourceLink;
  }, [selectedSystem]);

  const panelWatts = solarHasController ? rawPanelWatts : 0;
  const solarUnplugged = rawPanelWatts > 0 && !solarHasController;
  const battery = selectedSystem?.existingComponents.battery ?? null;

  // Active location profile — for season autonomy linking
  const activeLocationProfile = useMemo(() => {
    if (!selectedSystem) return null;
    const activeId = selectedSystem.activeLocationProfileId;
    if (!activeId) return locationProfiles.find(p => p.systemId === selectedSystem.id) ?? null;
    return locationProfiles.find(p => p.id === activeId) ?? locationProfiles.find(p => p.systemId === selectedSystem.id) ?? null;
  }, [selectedSystem, locationProfiles]);

  // Season click handler — auto-sets trip duration + month
  const handleSeasonClick = useCallback((season: string) => {
    const meta = SEASON_META[season];
    if (!meta) return;

    setSelectedSeason(season);

    // Get trip days from seasonDurations (wizard linkage) — NOT from autonomy
    const durType = (activeLocationProfile?.seasonDurations?.[season] ?? "weekend") as "weekend" | "touring" | "fulltime" | "custom";
    const days = lifestyleTripDays(durType);
    setTripDays(Math.max(1, days));

    // Set representative month (SH: Jan/Apr/Jul/Oct; NH: Jul/Oct/Jan/Apr)
    const country = activeLocationProfile?.country?.toLowerCase() ?? "";
    const isSH = ["au", "australia", "nz", "new zealand", "za", "south africa"].includes(country);
    const locName = (activeLocationProfile?.locationName ?? "").toLowerCase();
    const isSouthern = isSH || locName.includes("tasmania") || locName.includes("victoria") || locName.includes("queensland") || locName.includes("nsw") || locName.includes("south australia") || locName.includes("western australia");

    const monthMap: Record<string, number> = isSouthern
      ? { summer: 1, autumn: 4, winter: 7, spring: 10 }
      : { summer: 7, autumn: 10, winter: 1, spring: 4 };
    const newMonth = monthMap[season] ?? (new Date().getMonth() + 1);
    setMonth(newMonth);
  }, [activeLocationProfile]);
  const batteryAh = battery ? battery.ah * battery.qty : 0;
  const batteryChemistry = battery?.chemistry ?? "lifepo4";
  const usableWh = battery ? battery.ah * battery.qty * (selectedSystem?.voltage ?? 12) * (battery.chemistry === "lifepo4" ? 0.9 : 0.5) : 0;

  // Feed context to Watt
  useEffect(() => {
    setPageContext("/trip-mode", {
      destination: destination?.name ?? null,
      destinationLat: destination?.lat ?? null,
      destinationLon: destination?.lon ?? null,
      month,
      tripDays,
      resultVerdict: result?.verdict ?? null,
      coveragePercent: result?.coveragePercent ?? null,
      systemName: selectedSystem?.name ?? null,
      systemType: selectedSystem?.type ?? null,
      panelWatts,
      batteryAh,
      isDemoMode,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destination?.name, month, tripDays, result?.verdict, selectedSystem?.id, isDemoMode]);

  // Load systems
  useEffect(() => {
    setSystemsLoading(true);
    loadAllSystemsAsync().then((all) => {
      setSystems(all);
      const activeId = getActiveSystemId() ?? all[0]?.id ?? null;
      setSelectedSystemId(activeId);
      setSystemsLoading(false);

      // Load location profiles for season linking
      if (activeId && activeId !== "demo-trip-mode") {
        loadLocationProfilesAsync(activeId).then((profiles) => {
          setLocationProfiles(profiles);
        }).catch(() => {});
      }
    }).catch(() => setSystemsLoading(false));
  }, []);

  // Reload systems from DB when tab regains focus (catches edits from other tabs)
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        loadAllSystemsAsync().then((all) => {
          setSystems(all);
          // Keep current selectedSystemId if it still exists in the reloaded list
          setSelectedSystemId((prevId) => {
            if (prevId && all.some((s) => s.id === prevId)) return prevId;
            return getActiveSystemId() ?? all[0]?.id ?? null;
          });
        }).catch(() => { /* silent */ });
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  // Auto-recalculate when user switches rig and there's already a destination set
  useEffect(() => {
    if (!selectedSystemId || !destination || calculating) return;
    // Skip the initial load — only fire after user has already run a calculation
    if (!result) return;
    // Use a small delay so the state settles before recalculating
    const timer = setTimeout(() => {
      handleCalculate();
    }, 100);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSystemId]);

  // Load history
  useEffect(() => {
    try {
      const raw = localStorage.getItem("trip_mode_history");
      if (raw) setHistory(safeParseJson(raw, [] as unknown[]));
    } catch { /* ignore */ }
  }, []);

  // Load health score
  useEffect(() => {
    const activeId = selectedSystemId;
    if (!activeId || activeId === "demo-trip-mode") return;
    supabase.from("health_score_history").select("score").eq("system_id", activeId).order("recorded_at", { ascending: false }).limit(1).maybeSingle()
      .then(({ data }) => { if (data) setHealthScore((data as { score: number }).score); });
  }, [selectedSystemId]);



  const saveToHistory = useCallback((entry: HistoryEntry) => {
    setHistory((prev) => {
      const filtered = prev.filter((h) => h.location !== entry.location || h.month !== entry.month);
      const next = [entry, ...filtered].slice(0, 5);
      try { localStorage.setItem("trip_mode_history", JSON.stringify(next)); } catch { /* ignore */ }
      return next;
    });
  }, []);

  const handleCalculate = async () => {
    if (!destination || !selectedSystem) return;
    setCalculating(true);
    setCalcError(null);
    setAiAnalysis(null);
    setForecastAdjustedSunHours(null);
    setWeatherForecast(null);

    let effectiveDest = destination;
    if (destination.lat === 0 && destination.lon === 0) {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(destination.name)}&format=json&limit=1&addressdetails=1`);
        const data = await res.json();
        if (data && data.length > 0) {
          const item = data[0];
          effectiveDest = { name: destination.name, lat: parseFloat(item.lat), lon: parseFloat(item.lon), country: item.address?.country_code?.toUpperCase() };
          setDestination(effectiveDest);
        } else {
          setCalcError(`Couldn't find coordinates for "${destination.name}". Please search and select from the dropdown.`);
          setCalculating(false);
          return;
        }
      } catch {
        setCalcError("Couldn't look up that destination. Please try searching again.");
        setCalculating(false);
        return;
      }
    }

    try {
      // Fetch weather forecast for destination
      setWeatherLoading(true);
      let weatherData = null;
      if (effectiveDest.lat && effectiveDest.lon) {
        const forecast = await fetch14DayForecast(effectiveDest.lat, effectiveDest.lon);
        if (forecast && forecast.length > 0) {
          // Use first day forecast (closest to now)
          const firstDay = forecast[0];
          weatherData = {
            tempMax: firstDay.tempMax,
            cloudCover: firstDay.cloudCover,
            rainChance: firstDay.rainChance,
            solarHours: firstDay.solarHours,
            confidence: firstDay.confidence,
          };
          setWeatherForecast(weatherData);
          setForecastMaxTemp(firstDay.tempMax);
        }
      }
      setWeatherLoading(false);

      const profile = await fetchSolarProfile(effectiveDest.lat, effectiveDest.lon, 15, 180);
      const monthData = profile.monthly.find((m) => m.month === month) ?? profile.monthly[0];
      const sunHours = monthData.psh;

      // Adjust sun hours by weather forecast cloud cover if available
      let effectiveSunHours = sunHours;
      if (weatherData) {
        const cloudFactor = Math.max(0.3, 1 - (weatherData.cloudCover / 100) * 0.7);
        effectiveSunHours = Math.round(sunHours * cloudFactor * 10) / 10;
        setForecastAdjustedSunHours(effectiveSunHours);
      } else {
        effectiveSunHours = forecastAdjustedSunHours ?? sunHours;
      }

      // Use unified solarRuntime for yield calculation (replaces hardcoded 0.80)
      const yieldCalc = calculateSimplifiedDailyYield(
        panelWatts,
        effectiveSunHours,
        selectedSystem,
        weatherData?.cloudCover ?? 0,
        forecastMaxTemp ?? 25,
      );
      const dailyYieldWh = Math.round(yieldCalc.yieldWh);
      const tempDerateFactor = yieldCalc.tempDerateFactor ?? Math.max(0.5, 1 - Math.max(0, (forecastMaxTemp ?? 25) - 25) * 0.004);

      let dailyLoadWh: number;
      if (selectedLoadProfileWh !== null) {
        dailyLoadWh = selectedLoadProfileWh;
      } else {
        const loadProfiles = loadAllLoadProfiles();
        const lp = loadProfiles.find((p) => p.setupId === selectedSystem.id) ?? loadProfiles[0] ?? null;
        const dcWh = lp?.dcLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
        const acWh = lp?.acLoads.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
        dailyLoadWh = isDemoMode && selectedSystem.id === "demo-trip-mode" ? 800 : (dcWh + acWh || 800);
      }

      const hasDCDC = selectedSystem.existingComponents.dcdc != null;
      const dcdcChargeWhPerHour = hasDCDC ? 300 : 0;
      const drivingChargeWh = drivingHoursPerDay * dcdcChargeWhPerHour;
      const totalDailyYield = dailyYieldWh + drivingChargeWh;

      const autonomyDays = dailyLoadWh > 0 ? Math.round((usableWh / dailyLoadWh) * 10) / 10 : 0;
      const coveragePercent = dailyLoadWh > 0 ? Math.round((totalDailyYield / dailyLoadWh) * 100) : 0;

      let verdict: TripResult["verdict"] = "great";
      if (coveragePercent >= 100) verdict = "great";
      else if (coveragePercent >= 80) verdict = "ok";
      else if (coveragePercent >= 60) verdict = "tight";
      else verdict = "insufficient";

      const tips: string[] = [];
      if (isDemoMode && selectedSystem.id === "demo-trip-mode") {
        tips.push("This is a demo calculation using a sample 200Ah LiFePO4 + 400W solar van build.");
        tips.push("Add your real system in My Systems to get accurate results for your actual setup.");
      }
      if (coveragePercent < 100) tips.push(`Your system generates ${coveragePercent}% of daily needs — you'll draw ${Math.round(dailyLoadWh - totalDailyYield)}Wh/day from battery.`);
      if (drivingHoursPerDay > 0 && hasDCDC) tips.push(`Driving ${drivingHoursPerDay}h/day adds ~${drivingChargeWh}Wh from your DC-DC charger.`);
      if (autonomyDays < 2) tips.push("Less than 2 days battery autonomy — plan for daily driving or shore power.");
      if (sunHours < 3) tips.push(`${MONTHS[month - 1]} in ${destination.name.split(",")[0]} averages only ${sunHours}h sun — consider reducing loads.`);
      if (forecastMaxTemp && forecastMaxTemp > 35) tips.push(`Hot weather alert: ${forecastMaxTemp}°C will reduce panel output by ~${Math.round((1 - tempDerateFactor) * 100)}%.`);
      if (panelWatts === 0) tips.push("No panels entered in your system — add them in My Systems for accurate calculations.");
      if (solarUnplugged) tips.push(`Your ${rawPanelWatts}W of solar panels aren't connected to a charge controller — they can't charge your battery. Link them to an MPPT in My Systems.`);
      if (!battery) tips.push("No battery entered — add your battery in My Systems.");
      if (coveragePercent >= 100 && !isDemoMode) tips.push(`You're generating ${coveragePercent}% of daily needs — ${destination.name.split(",")[0]} in ${MONTHS[month - 1]} is a great destination!`);

      const tripResult: TripResult = {
        location: effectiveDest.name,
        lat: effectiveDest.lat,
        lon: effectiveDest.lon,
        avgSunHours: effectiveSunHours,
        dailyYieldWh: Math.round(totalDailyYield),
        dailyLoadWh: Math.round(dailyLoadWh),
        coveragePercent,
        autonomyDays,
        verdict,
        tips,
        monthlyData: profile.monthly,
      };

      setResult(tripResult);
      saveToHistory({ location: effectiveDest.name, month, coveragePercent, verdict, checkedAt: new Date().toISOString(), lat: effectiveDest.lat, lon: effectiveDest.lon });

      // AI analysis
      if (!isDemoMode) {
        setAiAnalysisLoading(true);
        try {
          const { data: { session } } = await supabase.auth.getSession();
          const token = session?.access_token;
          const aiRes = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/analyse-trip-result`, {
            method: "POST",
            headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
            body: JSON.stringify({
              system: selectedSystem,
              tripResult: { location: effectiveDest.name, avgSunHours: sunHours, dailyYieldWh: Math.round(dailyYieldWh), dailyLoadWh: Math.round(dailyLoadWh), coveragePercent, autonomyDays, verdict },
              tripDays,
              month,
            }),
          });
          if (aiRes.ok) {
            const aiData = await aiRes.json();
            if (aiData.verdict) setAiAnalysis(aiData);
          }
        } catch { /* silent */ } finally { setAiAnalysisLoading(false); }
      }
    } catch (err) {
      setResult(null);
      setCalcError(err instanceof Error ? err.message : "Couldn't fetch solar data. Check your connection and try again.");
    }
    setCalculating(false);
  };

  const handleRerun = (entry: HistoryEntry) => {
    setDestination({ name: entry.location, lat: entry.lat, lon: entry.lon });
    setMonth(entry.month);
  };

  // ── Preview location handlers ──
  const handlePreviewLocation = useCallback((loc: LocationResult) => {
    setPreviewLocation(loc);
    setIsPreviewing(true);
    setPreviewResult(null);
    setSkeletonMessage(`Looking up "${loc.name}" — fetching solar data...`);
    setPreviewLoading(true);

    // Auto-detect hemisphere and switch season if needed
    const country = loc.country?.toLowerCase() ?? "";
    const locName = loc.name.toLowerCase();
    const isSH = ["au", "australia", "nz", "new zealand", "za", "south africa", "cl", "chile", "ar", "argentina", "br", "brazil"].includes(country)
      || locName.includes("tasmania") || locName.includes("victoria") || locName.includes("queensland")
      || locName.includes("nsw") || locName.includes("south australia") || locName.includes("western australia");
    const isNH = ["us", "united states", "ca", "canada", "gb", "united kingdom", "de", "germany", "fr", "france", "it", "italy", "es", "spain"].includes(country);

    if (selectedSeason) {
      const currentMonth = month;
      // SH: Summer=Dec-Feb (12,1,2), NH: Summer=Jun-Aug (6,7,8)
      if (isSH && !isNH) {
        const southernSummer = [12, 1, 2];
        if (selectedSeason === "summer" && !southernSummer.includes(currentMonth)) {
          setPreviewSeason("winter");
        } else if (selectedSeason === "winter" && [6, 7, 8].includes(currentMonth)) {
          setPreviewSeason("summer");
        } else {
          setPreviewSeason(null);
        }
      } else if (isNH && !isSH) {
        const northernSummer = [6, 7, 8];
        if (selectedSeason === "summer" && !northernSummer.includes(currentMonth)) {
          setPreviewSeason("winter");
        } else if (selectedSeason === "winter" && [12, 1, 2].includes(currentMonth)) {
          setPreviewSeason("summer");
        } else {
          setPreviewSeason(null);
        }
      } else {
        setPreviewSeason(null);
      }
    }

    // Calculate preview
    const effectiveSeason = previewSeason ?? selectedSeason;

    if (!selectedSystem) { setPreviewLoading(false); return; }

    // Fetch solar data for preview location
    Promise.all([
      fetchSolarProfile(loc.lat, loc.lon, 15, 180),
      loc.lat !== 0 && loc.lon !== 0 ? fetch14DayForecast(loc.lat, loc.lon).catch(() => null) : Promise.resolve(null),
    ]).then(([profile, forecast]) => {
      const monthData = profile.monthly.find((m) => m.month === month) ?? profile.monthly[0];
      let effectiveSunHours = monthData.psh;

      let weatherData = null;
      if (forecast && forecast.length > 0) {
        weatherData = {
          tempMax: forecast[0].tempMax,
          cloudCover: forecast[0].cloudCover,
          rainChance: forecast[0].rainChance,
          solarHours: forecast[0].solarHours,
          confidence: forecast[0].confidence,
        };
        const cloudFactor = Math.max(0.3, 1 - (weatherData.cloudCover / 100) * 0.7);
        effectiveSunHours = Math.round(effectiveSunHours * cloudFactor * 10) / 10;
      }

      const yieldCalc = calculateSimplifiedDailyYield(
        panelWatts,
        effectiveSunHours,
        selectedSystem,
        weatherData?.cloudCover ?? 0,
        weatherData?.tempMax ?? 25,
      );
      const dailyYieldWh = Math.round(yieldCalc.yieldWh);

      let dailyLoadWh: number;
      if (selectedLoadProfileWh !== null) {
        dailyLoadWh = selectedLoadProfileWh;
      } else {
        const loadProfiles = loadAllLoadProfiles();
        const lp = loadProfiles.find((p) => p.setupId === selectedSystem.id) ?? loadProfiles[0] ?? null;
        const dcWh = lp?.dcLoads?.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
        const acWh = lp?.acLoads?.filter((l) => l.enabled).reduce((s, l) => s + (l.loadCycle != null ? l.watts * l.loadCycle : l.watts) * l.hoursPerDay * l.qty, 0) ?? 0;
        dailyLoadWh = isDemoMode && selectedSystem.id === "demo-trip-mode" ? 800 : (dcWh + acWh || 800);
      }

      const hasDCDC = selectedSystem.existingComponents.dcdc != null;
      const dcdcChargeWhPerHour = hasDCDC ? 300 : 0;
      const drivingChargeWh = drivingHoursPerDay * dcdcChargeWhPerHour;
      const totalDailyYield = dailyYieldWh + drivingChargeWh;

      const coveragePercent = dailyLoadWh > 0 ? Math.round((totalDailyYield / dailyLoadWh) * 100) : 0;
      const autonomyDays = dailyLoadWh > 0 ? Math.round((usableWh / dailyLoadWh) * 10) / 10 : 0;
      let verdict: TripResult["verdict"] = "great";
      if (coveragePercent >= 100) verdict = "great";
      else if (coveragePercent >= 80) verdict = "ok";
      else if (coveragePercent >= 60) verdict = "tight";
      else verdict = "insufficient";

      const tips: string[] = [];
      if (coveragePercent < 100) tips.push(`Your system generates ${coveragePercent}% of daily needs at ${loc.name.split(",")[0]}.`);
      if (coveragePercent >= 100) tips.push(`Your system covers ${coveragePercent}% of needs — ${loc.name.split(",")[0]} works well in ${MONTHS[month - 1]}!`);

      const previewTripResult: TripResult = {
        location: loc.name,
        lat: loc.lat,
        lon: loc.lon,
        avgSunHours: effectiveSunHours,
        dailyYieldWh: Math.round(totalDailyYield),
        dailyLoadWh: Math.round(dailyLoadWh),
        coveragePercent,
        autonomyDays,
        verdict,
        tips,
        monthlyData: profile.monthly,
      };
      setPreviewResult(previewTripResult);
      setSkeletonMessage(null);
    }).catch(() => {
      setSkeletonMessage(null);
    }).finally(() => {
      setPreviewLoading(false);
    });
  }, [selectedSystem, month, panelWatts, drivingHoursPerDay, selectedLoadProfileWh, isDemoMode, usableWh, selectedSeason, previewSeason]);

  const handleResetToActive = useCallback(() => {
    setPreviewLocation(null);
    setIsPreviewing(false);
    setPreviewResult(null);
    setPreviewSeason(null);
    setSkeletonMessage(null);
  }, []);

  const handleSetActiveLocation = useCallback((loc: LocationResult) => {
    // TODO: integrate with location profile system to update active location
    // For now, just set as preview with intent to change
    handlePreviewLocation(loc);
  }, [handlePreviewLocation]);

  // Unauthenticated gate
  if (!user) {
    return (
        <HubShell
          hubName="Trip"
          hubTagline="Know before you go."
          hubColor="var(--color-warning)"
          hubIcon="ri-road-map-line"
          hubTheme="travel"
          tabs={TABS}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          heroCTA={{ label: "Create Free Account", to: "/signup", icon: "ri-user-add-line" }}
          heroSecondaryCTA={{ label: "Sign In", to: "/auth", icon: "ri-login-box-line" }}
          seoTitle="Trip Mode — Power Command Centre | DIY Off-Grid Advisor"
          seoDescription="Know before you go. Trip Mode checks if your off-grid system will cope at any destination."
          seoKeywords="off-grid trip planner, solar power travel, will my system cope"
          canonical="/trip-mode"
          heroStats={[
            { label: "Destinations", value: "15,000+", icon: "ri-map-pin-line" },
            { label: "Solar Data", value: "Real-time", icon: "ri-sun-line" },
            { label: "Systems Checked", value: "10,000+", icon: "ri-battery-line" },
          ]}
        >
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
              <i className="ri-road-map-line text-2xl" style={{ color: "#c8d4ca" }} />
            </div>
            <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Sign in to check your trip</p>
            <p className="text-xs max-w-xs leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>Create a free account to see if your system will cope at any destination.</p>
          </div>
        </HubShell>
    );
  }

  const rightSidebar = (
    <div className="flex flex-col gap-4">
      <TripStreakCounter />
      <TripModeSidebar history={history} systemsCount={systems.length} onRerun={handleRerun} />
      <OfflinePackManager />
      <div className="rounded-xl border p-4" style={{ background: "#fff", borderColor: "#e0dbd0" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Related</p>
        <div className="flex flex-col gap-2">
          <SmartHandoff from="travel" to="learn" context={{ section: "electrical-basics" }} />
          <SmartHandoff from="travel" to="support" />
          <SmartHandoff from="travel" to="community" context={{ query: "trip advice" }} />
        </div>
      </div>
    </div>
  );

  return (
    <HubShell
      hubName="Trip"
      hubTagline="Will your system cope?"
      hubColor="var(--color-warning)"
      hubIcon="ri-road-map-line"
      hubTheme="travel"
      tabs={TABS}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      heroCTA={{ label: "Check My Trip", onClick: handleCalculate, icon: "ri-road-map-line" }}
      heroSecondaryCTA={{ label: "Trip Planner", to: "/trip-planner", icon: "ri-route-line" }}
      rightSidebar={rightSidebar}
      seoTitle="Trip Mode — Power Command Centre | DIY Off-Grid Advisor"
      seoDescription="Know before you go. Trip Mode checks if your off-grid system will cope at any destination — real solar data, AI analysis, pre-trip checklist, and power budget simulator."
      seoKeywords="off-grid trip planner, solar power travel, will my system cope, solar forecast, van life power calculator"
      canonical="/trip-mode"
      heroStats={[
        { label: "Sun Hours", value: result ? `${result.avgSunHours}h` : "—", icon: "ri-sun-line" },
        { label: "Coverage", value: result ? `${result.coveragePercent}%` : "—", icon: "ri-battery-charge-line" },
        { label: "Autonomy", value: result ? `${result.autonomyDays}d` : "—", icon: "ri-time-line" },
        { label: "Checks", value: history.length, icon: "ri-history-line" },
      ]}
    >
      {activeTab === "check" && (
        <div className="flex flex-col gap-6">
          {/* Watt intro */}
          <WattPageIntroBanner pagePath="/trip-mode" systemName={selectedSystem?.name ?? null} systemType={selectedSystem?.type ?? null} />

          {/* Rig context bar */}
          <div className="mb-4">
            <UnifiedRigShell mode="compact" showActions />
          </div>

          {/* Hero */}
          <TripModeHero
            systemName={selectedSystem?.name ?? null}
            systemVoltage={selectedSystem?.voltage ?? null}
            systemType={selectedSystem?.type ?? null}
            systemColor={selectedSystem?.color ?? "var(--color-warning)"}
            panelWatts={panelWatts}
            batteryAh={batteryAh}
            batteryChemistry={batteryChemistry}
            healthScore={healthScore}
          />

          {/* Input card */}
          <div className="rounded-2xl overflow-hidden" style={{ background: "#fff", border: "1px solid #e0dbd0" }}>
            <div className="px-5 py-4 border-b flex items-center gap-2.5" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
              <div className="w-8 h-8 flex items-center justify-center rounded-lg" style={{ background: "#f9731612", border: "1px solid #f9731625" }}>
                <i className="ri-map-pin-line text-sm" style={{ color: "var(--color-warning)" }} />
              </div>
              <p className="text-sm font-black" style={{ color: "var(--color-ink)" }}>Trip Details</p>
            </div>
            <div className="p-5 flex flex-col gap-5">
              {/* System selector */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: "var(--color-ink-faint)" }}>Your Build</label>
                <CompactRigBar
                  systems={systems}
                  selectedSystemId={selectedSystemId}
                  onSelect={(id) => { setSelectedSystemId(id); setIsDemoMode(false); }}
                  isDemoMode={isDemoMode}
                  onSelectDemo={() => { setIsDemoMode(true); setSelectedSystemId("demo-trip-mode"); }}
                  loading={systemsLoading}
                  accentColor="var(--color-warning)"
                />
              </div>

              {/* Season Overview — links per-season autonomy to trip duration */}
              {activeLocationProfile && activeLocationProfile.selectedSeasons?.length > 0 && (
                <div>
                  <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: "var(--color-ink-faint)" }}>
                    Season Overview
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {CANONICAL_SEASONS.map((season) => {
                      const meta = SEASON_META[season];
                      const isActive = activeLocationProfile.selectedSeasons?.includes(season);
                      const durType = (activeLocationProfile?.seasonDurations?.[season] ?? null) as string | null;
                      const tripLabel = durType === "fulltime" ? "Full-time" : durType === "touring" ? "Week" : durType === "weekend" ? "Weekend" : null;
                      const isSelected = selectedSeason === season;
                      return (
                        <button
                          key={season}
                          onClick={() => { if (isActive) handleSeasonClick(season); }}
                          disabled={!isActive}
                          className="flex flex-col items-center gap-1 py-2.5 px-1 rounded-xl text-center cursor-pointer transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                          style={{
                            background: isSelected ? `color-mix(in srgb, ${meta.color} 12%, var(--color-surface))` : "var(--color-surface-subtle)",
                            border: isSelected ? `2px solid ${meta.color}` : isActive ? "1px solid var(--color-surface-border)" : "1px dashed var(--color-surface-border)",
                          }}
                        >
                          <i className={`${meta.icon} text-sm`} style={{ color: isActive ? meta.color : "var(--color-ink-faint)" }} />
                          <span className="text-[9px] font-bold" style={{ color: isActive ? meta.color : "var(--color-ink-faint)" }}>
                            {meta.label}
                          </span>
                          {isActive ? (
                            <span className="text-[9px] font-semibold" style={{ color: "var(--color-ink-muted)" }}>
                              {tripLabel ?? `${activeLocationProfile.seasonalAutonomy?.[season] ?? 2}d`}
                            </span>
                          ) : (
                            <span className="text-[8px]" style={{ color: "var(--color-ink-faint)" }}>
                              Not set
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {selectedSeason && (
                    <p className="text-[9px] mt-1.5 flex items-center gap-1" style={{ color: "var(--color-ink-faint)" }}>
                      <i className="ri-information-line text-[9px]" />
                      Trip set to {tripDays} days · {MONTHS[month - 1]} — pick a destination and hit Calculate
                    </p>
                  )}
                </div>
              )}

              {/* Location Preview Picker */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: "var(--color-ink-faint)" }}>Try a Location</label>
                <TripLocationPreview
                  activeLocation={activeLocationProfile}
                  locationProfiles={locationProfiles}
                  previewLocation={previewLocation}
                  isPreviewing={isPreviewing}
                  onPreviewLocation={handlePreviewLocation}
                  onSetActiveLocation={handleSetActiveLocation}
                  onResetToActive={handleResetToActive}
                  accentColor="var(--color-warning)"
                />
              </div>

              {/* Hemisphere mismatch banner */}
              {isPreviewing && previewSeason && (
                <div className="flex items-start gap-2 px-3 py-2 rounded-lg" style={{ background: "rgba(56,189,248,0.08)", border: "1px solid rgba(56,189,248,0.2)" }}>
                  <i className="ri-earth-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#38bdf8" }} />
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    {previewSeason === "winter"
                      ? `You're set to ${selectedSeason} loads, but ${previewLocation?.name?.split(",")[0] ?? "this location"} in ${MONTHS[month - 1]} is in the opposite hemisphere. We've switched to winter loads for this preview.`
                      : `You're set to ${selectedSeason} loads, but ${previewLocation?.name?.split(",")[0] ?? "this location"} in ${MONTHS[month - 1]} is in the opposite hemisphere. We've switched to summer loads for this preview.`}
                  </p>
                </div>
              )}

              {/* Destination */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Destination</label>
                </div>
                <TripDestinationInput
                  value={destination}
                  onChange={(r) => { setDestination(r); }}
                  placeholder="Where are you heading?"
                  accentColor="var(--color-warning)"
                />
              </div>

              {/* Month picker */}
              <div>
                <label className="text-[10px] font-black uppercase tracking-widest mb-2 block" style={{ color: "var(--color-ink-faint)" }}>Travel Month</label>
                <div className="grid grid-cols-6 gap-1.5">
                  {MONTHS.map((m, i) => (
                    <button
                      key={m}
                      onClick={() => setMonth(i + 1)}
                      className="py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                      style={month === i + 1 ? { background: "var(--color-warning)", color: "#ffffff" } : { background: "#f0ece4", color: "#6b7c6e" }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Trip duration */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Trip Duration</label>
                  <span className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{tripDays} days</span>
                </div>
                <input type="range" min={1} max={30} value={tripDays} onChange={(e) => setTripDays(Number(e.target.value))} className="w-full" style={{ accentColor: "var(--color-warning)" }} />
                <div className="flex justify-between text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                  <span>1 day</span><span>30 days</span>
                </div>
              </div>

              {/* Calculate button */}
              <button
                onClick={handleCalculate}
                disabled={!destination || !selectedSystem || calculating}
                className="flex items-center justify-center gap-2 text-white font-bold px-6 py-3.5 rounded-xl transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                style={{ background: "linear-gradient(135deg, #f97316 0%, #ea6c0a 100%)" }}
              >
                {calculating ? (
                  <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Fetching solar data...</>
                ) : (
                  <><i className="ri-road-map-line" />Check My Trip</>
                )}
              </button>

              {/* Calculation error */}
              {calcError && (
                <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl" style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.2)" }}>
                  <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: "#f43f5e" }} />
                  <div>
                    <p className="text-xs font-bold" style={{ color: "#f43f5e" }}>Couldn't check this trip</p>
                    <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>{calcError}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Skeleton loader while preview is calculating */}
          {previewLoading && skeletonMessage && (
            <TripSkeletonLoader message={skeletonMessage} />
          )}

          {/* Preview result */}
          {previewResult && !previewLoading && (
            <TripResultDisplay
              result={previewResult}
              month={month}
              tripDays={tripDays}
              isDemoMode={isDemoMode}
              selectedSystem={selectedSystem}
              panelWatts={panelWatts}
              batteryAh={batteryAh}
              batteryChemistry={batteryChemistry}
              usableWh={usableWh}
              forecastAdjustedSunHours={forecastAdjustedSunHours}
              forecastMaxTemp={forecastMaxTemp}
              drivingHoursPerDay={drivingHoursPerDay}
              selectedLoadProfileWh={selectedLoadProfileWh}
              checklistProgress={checklistProgress}
              aiAnalysis={aiAnalysis}
              aiAnalysisLoading={aiAnalysisLoading}
              weatherForecast={weatherForecast}
              weatherLoading={weatherLoading}
              solarUnplugged={solarUnplugged}
              rawPanelWatts={rawPanelWatts}
              onMonthChange={setMonth}
              onForecastLoaded={setForecastAdjustedSunHours}
              onLoadProfileChange={setSelectedLoadProfileWh}
              onDrivingHoursChange={setDrivingHoursPerDay}
              onChecklistProgressChange={setChecklistProgress}
              activeLocation={activeLocationProfile ? { name: activeLocationProfile.locationName, lat: activeLocationProfile.lat ?? 0, lon: activeLocationProfile.lon ?? 0 } : null}
              previewLocation={previewLocation}
              activeResult={result}
              previewResult={previewResult}
              isPreviewing={isPreviewing}
              selectedSeason={selectedSeason}
            />
          )}

          {/* Main result (from Calculate button) */}
          {result && !isPreviewing && (
            <TripResultDisplay
              result={result}
              month={month}
              tripDays={tripDays}
              isDemoMode={isDemoMode}
              selectedSystem={selectedSystem}
              panelWatts={panelWatts}
              batteryAh={batteryAh}
              batteryChemistry={batteryChemistry}
              usableWh={usableWh}
              forecastAdjustedSunHours={forecastAdjustedSunHours}
              forecastMaxTemp={forecastMaxTemp}
              drivingHoursPerDay={drivingHoursPerDay}
              selectedLoadProfileWh={selectedLoadProfileWh}
              checklistProgress={checklistProgress}
              aiAnalysis={aiAnalysis}
              aiAnalysisLoading={aiAnalysisLoading}
              weatherForecast={weatherForecast}
              weatherLoading={weatherLoading}
              solarUnplugged={solarUnplugged}
              rawPanelWatts={rawPanelWatts}
              onMonthChange={setMonth}
              onForecastLoaded={setForecastAdjustedSunHours}
              onLoadProfileChange={setSelectedLoadProfileWh}
              onDrivingHoursChange={setDrivingHoursPerDay}
              onChecklistProgressChange={setChecklistProgress}
              activeLocation={activeLocationProfile ? { name: activeLocationProfile.locationName, lat: activeLocationProfile.lat ?? 0, lon: activeLocationProfile.lon ?? 0 } : null}
              previewLocation={null}
              activeResult={null}
              previewResult={null}
              isPreviewing={false}
              selectedSeason={null}
            />
          )}

          {/* Comparison card between home + preview */}
          {isPreviewing && previewResult && !previewLoading && result && (
            <ComparisonCard
              activeLocation={activeLocationProfile ? { name: activeLocationProfile.locationName, lat: activeLocationProfile.lat ?? 0, lon: activeLocationProfile.lon ?? 0 } : null}
              previewLocation={previewLocation}
              activeResult={result}
              previewResult={previewResult}
            />
          )}

          {/* Terrain Power taste — show after result or when result is empty */}
          {(result || previewResult) && (
            <FeatureTasteStrip feature="terrain_power" variant="teaser" />
          )}

          {/* Empty state */}
          {!result && !previewLoading && !previewResult && !calculating && (
            <div className="flex flex-col items-center justify-center py-16 rounded-2xl text-center" style={{ border: "2px dashed #e0dbd0" }}>
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
                <i className="ri-road-map-line text-2xl" style={{ color: "#c8d4ca" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>Ready to check your trip</p>
              <p className="text-xs max-w-xs leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>
                Pick a destination and travel month above, then hit "Check My Trip" to get your power forecast.
              </p>
            </div>
          )}
        </div>
      )}

      {activeTab === "history" && (
        <div className="flex flex-col gap-4">
          <p className="text-sm font-bold" style={{ color: "var(--color-ink)" }}>Recent Trip Checks</p>
          {history.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 rounded-2xl text-center" style={{ border: "2px dashed #e0dbd0" }}>
              <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
                <i className="ri-history-line text-2xl" style={{ color: "#c8d4ca" }} />
              </div>
              <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No history yet</p>
              <p className="text-xs max-w-xs leading-relaxed" style={{ color: "var(--color-ink-faint)" }}>Your last 5 trip checks will appear here.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {history.map((entry, i) => (
                <button
                  key={i}
                  onClick={() => handleRerun(entry)}
                  className="flex items-start gap-3 p-3 rounded-xl border text-left cursor-pointer transition-all"
                  style={{ background: "#faf8f4", borderColor: "#e8e3da" }}
                >
                  <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0" style={{ background: verdictConfig[entry.verdict].bg }}>
                    <i className={`${verdictConfig[entry.verdict].icon} text-xs`} style={{ color: verdictConfig[entry.verdict].color }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>{entry.location.split(",")[0]}</p>
                    <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>{MONTHS[entry.month - 1]} · {entry.coveragePercent}% coverage</p>
                  </div>
                  <span className="text-[9px] font-bold px-2 py-0.5 rounded-full flex-shrink-0" style={{ background: verdictConfig[entry.verdict].bg, color: verdictConfig[entry.verdict].color }}>
                    {entry.verdict}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <NpsFeedback featureId="trip-mode" featureName="Trip Mode — Will My System Cope?" delay={60000} />
    </HubShell>
  );
}