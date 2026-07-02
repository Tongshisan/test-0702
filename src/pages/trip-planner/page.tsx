import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";
import HubShell from "@/components/feature/HubShell";
import TripPlannerSkeleton from "@/components/base/TripPlannerSkeleton";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { loadAllSystemsAsync, getActiveSystemId, type OffGridSystem } from "@/lib/systemData";
import { fetchSolarProfile } from "@/lib/solarApi";
import { calculateSimplifiedDailyYield } from "@/lib/solarRuntime";
import TripStopCard from "./components/TripStopCard";
import TripRouteMap from "./components/TripRouteMap";
import TripWeatherAlerts from "./components/TripWeatherAlerts";
import TripShareModal from "./components/TripShareModal";
import TripViabilityPanel from "./components/TripViabilityPanel";
import TripSolarCompare from "./components/TripSolarCompare";
import { calculateTripViability, type ViabilityInputStop } from "@/lib/tripViability";
import { fetch14DayForecast, storeStopForecasts, type StopForecast } from "@/lib/weatherForecast";
import WhatIfSimulator from "./components/WhatIfSimulator";
import RouteOptimizerPanel from "./components/RouteOptimizerPanel";
import TripJournalCheckIn from "./components/TripJournalCheckIn";
import TripJournalSummary from "./components/TripJournalSummary";
import TripAwareBriefing from "./components/TripAwareBriefing";
import AITripBuilder from "./components/AITripBuilder";
import GpsCampsiteAlerts from "./components/GpsCampsiteAlerts";
import TripPhotoJournal from "./components/TripPhotoJournal";
import TripLegalAdvisor from "./components/TripLegalAdvisor";
import VehicleDimensionBanner from "./components/VehicleDimensionBanner";
import { loadJournalEntries, type TripJournalEntry } from "@/lib/tripJournal";
import SampleRigBanner from "@/components/feature/SampleRigBanner";
import AddStopModal from "./components/AddStopModal";
import TripSummaryCard from "./components/TripSummaryCard";
import AddJournalEntryModal from "@/components/feature/journal/AddJournalEntryModal";
import SmartHandoff from "@/components/feature/SmartHandoff";
import NpsFeedback from "@/components/feature/NpsFeedback";
import FirstTripCeremony from "@/components/feature/FirstTripCeremony";
import SmartEquipmentRecommendations from "@/components/feature/SmartEquipmentRecommendations";
import OfflinePackManager from "@/components/feature/OfflinePackManager";
import { useWattCompanion } from "@/hooks/useWattCompanion";
import WattPageIntroBanner from "@/components/feature/WattPageIntroBanner";
import TripExportModal from "./components/TripExportModal";
import TripTemplatesInline from "./components/TripTemplatesInline";
import RigHealthValidator from "@/components/feature/RigHealthValidator";
import LimitBanner, { LimitGate } from "@/components/feature/LimitBanner";
import { useResourceCounts } from "@/hooks/useResourceCounts";
import { useResourceLimit } from "@/hooks/useFeatureAccess";

// ─── Types ───────────────────────────────────────────────────────────────────
interface TripStop {
  id: string;
  trip_id: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  arrive_date: string | null;
  depart_date: string | null;
  nights: number | null;
  order_index: number;
  avg_sun_hours: number | null;
  estimated_yield_wh: number | null;
  estimated_daily_load_wh: number | null;
  coverage_pct: number | null;
  notes: string | null;
  distance_from_prev_km: number | null;
  driving_duration_min: number | null;
  weather_temp_max: number | null;
  weather_rain_chance: number | null;
  weather_cloud_cover: number | null;
}

interface Trip {
  id: string;
  user_id: string;
  system_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  status: "planned" | "active" | "completed" | "cancelled";
  coverage_pct: number | null;
  worst_stop_name: string | null;
  worst_stop_psh: number | null;
  is_public: boolean;
  share_token: string | null;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function formatDate(d: string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" });
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function fetchWeatherForStop(lat: number, lng: number): Promise<{ temp_max: number; rain_chance: number; cloud_cover: number } | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,precipitation_probability_max,cloudcover_mean&timezone=auto&forecast_days=7`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const daily = data.daily;
    if (!daily) return null;
    const avg = (arr: number[]) => arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
    return { temp_max: avg(daily.temperature_2m_max ?? []), rain_chance: avg(daily.precipitation_probability_max ?? []), cloud_cover: avg(daily.cloudcover_mean ?? []) };
  } catch { return null; }
}

// ─── Sample preview data ─────────────────────────────────────────────────────
const SAMPLE_TRIP: Trip = {
  id: "preview-trip-1", user_id: "guest", system_id: "preview-sys",
  name: "Great Ocean Road — Sample Preview",
  start_date: new Date().toISOString().slice(0, 10), end_date: null,
  status: "planned", coverage_pct: 78, worst_stop_name: "Twelve Apostles", worst_stop_psh: 4.2,
  is_public: false, share_token: null,
};

const SAMPLE_STOPS: TripStop[] = [
  { id: "stop-1", trip_id: "preview-trip-1", location_name: "Melbourne (Start)", lat: -37.81, lng: 144.96, arrive_date: new Date().toISOString().slice(0, 10), depart_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10), nights: 1, order_index: 0, avg_sun_hours: 5.1, estimated_yield_wh: 1224, estimated_daily_load_wh: 1560, coverage_pct: 78, notes: null, distance_from_prev_km: 0, driving_duration_min: 0, weather_temp_max: 22, weather_rain_chance: 15, weather_cloud_cover: 25 },
  { id: "stop-2", trip_id: "preview-trip-1", location_name: "Apollo Bay", lat: -38.76, lng: 143.67, arrive_date: new Date(Date.now() + 86400000).toISOString().slice(0, 10), depart_date: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10), nights: 2, order_index: 1, avg_sun_hours: 4.8, estimated_yield_wh: 1152, estimated_daily_load_wh: 1560, coverage_pct: 74, notes: null, distance_from_prev_km: 185, driving_duration_min: 150, weather_temp_max: 19, weather_rain_chance: 30, weather_cloud_cover: 40 },
  { id: "stop-3", trip_id: "preview-trip-1", location_name: "Twelve Apostles", lat: -38.66, lng: 143.10, arrive_date: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10), depart_date: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10), nights: 1, order_index: 2, avg_sun_hours: 4.2, estimated_yield_wh: 1008, estimated_daily_load_wh: 1560, coverage_pct: 65, notes: null, distance_from_prev_km: 95, driving_duration_min: 75, weather_temp_max: 18, weather_rain_chance: 45, weather_cloud_cover: 55 },
  { id: "stop-4", trip_id: "preview-trip-1", location_name: "Warrnambool", lat: -38.38, lng: 142.48, arrive_date: new Date(Date.now() + 4 * 86400000).toISOString().slice(0, 10), depart_date: new Date(Date.now() + 6 * 86400000).toISOString().slice(0, 10), nights: 2, order_index: 3, avg_sun_hours: 4.9, estimated_yield_wh: 1176, estimated_daily_load_wh: 1560, coverage_pct: 75, notes: null, distance_from_prev_km: 110, driving_duration_min: 85, weather_temp_max: 20, weather_rain_chance: 20, weather_cloud_cover: 30 },
];

const SAMPLE_SYSTEM: OffGridSystem = {
  id: "preview-sys", name: "Sample Sprinter Build", type: "van", color: "var(--color-build, var(--color-warning))", voltage: 12, powerMode: "ac-dc",
  vehicleMake: "Mercedes-Benz", vehicleModel: "Sprinter 316", vehicleYear: "2021", vehicleColor: null,
  alternator: { hasAlternator: true, alternatorAmps: 100, alternatorType: "standard", engineType: "diesel" },
  existingComponents: {
    battery: { brand: "Victron", model: "SmartLithium 200Ah", ah: 200, qty: 1, chemistry: "lifepo4", voltageV: 12 },
    panels: { brand: "Victron", model: "175W Blue Solar", watts: 175, qty: 2, voc: 28.3, isc: 7.5 },
    inverter: { brand: "Victron", model: "Phoenix 12/1200", watts: 1200, type: "pure-sine" },
    mppt: { brand: "Victron", model: "SmartSolar 100/30", maxChargeA: 30, maxPvV: 100 },
    dcdc: { brand: "Redarc", model: "BCDC1225D", outputA: 25 },
  },
  locationProfileIds: [], activeLocationProfileId: null, photoUrl: null, sortOrder: 0,
  buildStatus: "built", primaryUse: "weekend", locationHint: null,
  autonomyDays: 2,
  createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
};

// TABS is computed dynamically from state in the component

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function TripPlannerPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isPreview = searchParams.get("preview") === "true";
  const fromWizard = searchParams.get("fromWizard") === "true";
  const wizardRigId = searchParams.get("rigId");
  const [activeTab, setActiveTab] = useState("planner");
  // Wrap tab change to trigger viability recalc when switching to viability tab
  const handleTabChange = useCallback((tabId: string) => {
    setActiveTab(tabId);
    if (tabId === "viability") {
      setShouldRecalculateViability(true);
    }
  }, []);
  const [activeSystem, setActiveSystem] = useState<OffGridSystem | null>(null);
  const [homeLocationProfile, setHomeLocationProfile] = useState<import("@/lib/systemData").LocationProfile | null>(null);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [stops, setStops] = useState<TripStop[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [showAddStop, setShowAddStop] = useState(false);
  const [tripName, setTripName] = useState("");
  const [startDate, setStartDate] = useState("");
  const [showMap, setShowMap] = useState(true);
  const [showShare, setShowShare] = useState(false);
  const [viabilityResult, setViabilityResult] = useState<ReturnType<typeof calculateTripViability> | null>(null);
  const [calculatingViability, setCalculatingViability] = useState(false);
  const [stopForecasts, setStopForecasts] = useState<StopForecast[]>([]);
  const [refreshingWeather, setRefreshingWeather] = useState(false);
  const [lastWeatherRefresh, setLastWeatherRefresh] = useState<string | null>(null);
  const [showAIBuilder, setShowAIBuilder] = useState(false);
  const [allCampsites, setAllCampsites] = useState<{ id: string; name: string; lat: number; lng: number; avg_sun_hours: number | null; solar_score: number | null; type: string }[]>([]);
  const [journalEntries, setJournalEntries] = useState<TripJournalEntry[]>([]);
  const [checkInStop, setCheckInStop] = useState<{ id: string; name: string; index: number } | null>(null);
  const [showFirstTripCeremony, setShowFirstTripCeremony] = useState(false);
  const [firstTripId, setFirstTripId] = useState<string | null>(null);
  const [showJournalModal, setShowJournalModal] = useState(false);
  const [journalSystems, setJournalSystems] = useState<OffGridSystem[]>([]);
  const [showExportModal, setShowExportModal] = useState(false);
  const [shouldRecalculateViability, setShouldRecalculateViability] = useState(false);

  // Compute tab list with viability badge (coverage %)
  const TABS = useMemo(() => {
    const coveragePct = activeTrip?.coverage_pct;
    const viabilityBadge = coveragePct != null && stops.length > 0 ? `${coveragePct}%` : undefined;
    return [
      { id: "planner", label: "Planner", icon: "ri-route-line" },
      { id: "viability", label: "Viability", icon: "ri-bar-chart-line", badge: viabilityBadge },
      { id: "journal", label: "Journal", icon: "ri-book-open-line" },
      { id: "templates", label: "Templates", icon: "ri-file-copy-line" },
    ];
  }, [activeTrip?.coverage_pct, stops.length]);

  // Resource limit tracking
  const resourceCounts = useResourceCounts();
  const tripLimit = useResourceLimit("trips", resourceCounts.trips);
  const showTripLimitBanner = !tripLimit.withinLimit || tripLimit.percentUsed >= 80;

  // Watt companion sidebar for trip planner
  useWattCompanion({
    page: "trip-planner",
    system: activeSystem,
    extraContext: {
      stopsCount: stops.length,
      coveragePct: activeTrip?.coverage_pct ?? null,
      hasTripSoon: activeTrip?.status === "planned" && activeTrip?.start_date
        ? new Date(activeTrip.start_date).getTime() - Date.now() < 7 * 86400000
        : false,
    },
  });

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  useEffect(() => {
    supabase.from("campsites").select("id, name, lat, lng, avg_sun_hours, solar_score, type").then(({ data }) => {
      if (data) setAllCampsites(data as typeof allCampsites);
    });
    // Note: journalSystems shares the same load as activeSystem below.
    // We load them once and set both to avoid duplicate Supabase calls.
  }, []);

  useEffect(() => {
    if (!activeTrip) return;
    loadJournalEntries(activeTrip.id).then(setJournalEntries);
  }, [activeTrip?.id]);

  const handleApplyOptimization = (newOrder: { id: string; location_name: string; lat: number; lng: number; avg_sun_hours: number | null; nights: number | null }[]) => {
    const reordered = newOrder.map((s, i) => {
      const existing = stops.find((os) => os.id === s.id);
      if (!existing) return null;
      return { ...existing, order_index: i };
    }).filter(Boolean) as TripStop[];
    setStops(reordered);
    for (const stop of reordered) {
      supabase.from("trip_stops").update({ order_index: stop.order_index }).eq("id", stop.id);
    }
    recalculateStops(reordered, activeSystem);
  };

  useEffect(() => {
    loadAllSystemsAsync(user?.id ?? null).then(async (all) => {
      const activeId = getActiveSystemId();
      // If coming from wizard with a specific rigId, prefer that rig
      const sys = (wizardRigId ? all.find((s) => s.id === wizardRigId) : null)
        ?? all.find((s) => s.id === activeId)
        ?? all[0]
        ?? null;
      setActiveSystem(sys);
      // Share the systems list with journal to avoid a duplicate fetch
      setJournalSystems(all);
      if (sys) {
        const { loadLocationProfilesAsync } = await import("@/lib/systemData");
        const profiles = await loadLocationProfilesAsync(sys.id);
        const loc = profiles.find((p) => p.id === sys.activeLocationProfileId) ?? profiles[0] ?? null;
        setHomeLocationProfile(loc);
      }
    });
  }, [wizardRigId, user?.id]);

  const loadTrips = useCallback(async () => {
    if (!user) { setLoading(false); return; }
    const { data } = await supabase.from("trips").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
    if (data) {
      setTrips(data as Trip[]);
      if (data.length > 0) {
        const first = data[0] as Trip;
        setActiveTrip(first);
        loadStops(first.id);
      } else {
        // No trips — clear stale state from previous sessions
        setActiveTrip(null);
        setStops([]);
      }
    }
    setLoading(false);
  }, [user]);

  useEffect(() => { loadTrips(); }, [loadTrips]);

  const loadStops = async (tripId: string) => {
    const { data } = await supabase.from("trip_stops").select("*").eq("trip_id", tripId).order("order_index");
    if (data) setStops(data as TripStop[]);
  };

  const calcStopSolar = useCallback(async (stop: TripStop, sys: OffGridSystem | null): Promise<Partial<TripStop>> => {
    if (!stop.lat || !stop.lng || !sys) return {};
    try {
      const profile = await fetchSolarProfile(stop.lat, stop.lng, sys.existingComponents.panels ? 15 : 0, 180);
      const month = stop.arrive_date ? new Date(stop.arrive_date).getMonth() + 1 : new Date().getMonth() + 1;
      const monthData = profile.monthly.find((m) => m.month === month) ?? profile.monthly[0];
      const psh = monthData.psh;
      const panels = sys.existingComponents.panels;
      const panelWatts = panels ? panels.watts * panels.qty : 0;
      // Use unified solarRuntime instead of hardcoded 0.80
      const yieldCalc = calculateSimplifiedDailyYield(panelWatts, psh, sys);
      const dailyYieldWh = Math.round(yieldCalc.yieldWh);
      const battery = sys.existingComponents.battery;
      const usableWh = battery ? battery.ah * battery.qty * sys.voltage * (battery.chemistry === "lifepo4" ? 0.9 : 0.5) : 0;
      const estimatedDailyLoad = usableWh > 0 ? Math.round(usableWh * 0.6 / 2) : 600;
      const coveragePct = estimatedDailyLoad > 0 ? Math.round((dailyYieldWh / estimatedDailyLoad) * 100) : 0;
      return { avg_sun_hours: psh, estimated_yield_wh: dailyYieldWh, estimated_daily_load_wh: estimatedDailyLoad, coverage_pct: Math.min(150, coveragePct) };
    } catch { return {}; }
  }, []);

  const recalculateStops = useCallback(async (stopsToCalc: TripStop[], sys: OffGridSystem | null) => {
    if (!sys || stopsToCalc.length === 0) return;
    setCalculating(true);
    setRefreshingWeather(true);
    // Fetch all stop weather forecasts in parallel — sequential fetching was the primary cause of hangs
    const forecastResults = await Promise.all(
      stopsToCalc.map(async (stop) => {
        if (!stop.lat || !stop.lng) return null;
        try {
          const dailyForecasts = await fetch14DayForecast(stop.lat, stop.lng);
          if (!dailyForecasts) return null;
          return {
            stopId: stop.id,
            stopName: stop.location_name,
            lat: stop.lat,
            lng: stop.lng,
            arriveDate: stop.arrive_date ?? "",
            departDate: stop.depart_date ?? "",
            nights: stop.nights ?? 1,
            dailyForecasts,
          } as StopForecast;
        } catch {
          return null;
        }
      })
    );
    const forecasts: StopForecast[] = forecastResults.filter((f): f is StopForecast => f !== null);
    if (activeTrip && forecasts.length > 0) {
      await storeStopForecasts(activeTrip.id, forecasts);
      setStopForecasts(forecasts);
      setLastWeatherRefresh(new Date().toLocaleString("en", { hour: "numeric", minute: "2-digit", day: "numeric", month: "short" }));
    }
    const updated = await Promise.all(stopsToCalc.map(async (s, i) => {
      const solar = await calcStopSolar(s, sys);
      let distKm: number | null = null;
      let driveMins: number | null = null;
      if (i > 0) {
        const prev = stopsToCalc[i - 1];
        if (prev.lat && prev.lng && s.lat && s.lng) {
          const straight = haversineKm(prev.lat, prev.lng, s.lat, s.lng);
          distKm = Math.round(straight * 1.3);
          driveMins = Math.round((distKm / 80) * 60);
        }
      }
      const stopForecast = forecasts.find((f) => f.stopId === s.id);
      const weather = stopForecast?.dailyForecasts[0];
      return { ...s, ...solar, weather_temp_max: weather?.tempMax ?? null, weather_rain_chance: weather?.rainChance ?? null, weather_cloud_cover: weather?.cloudCover ?? null, distance_from_prev_km: distKm, driving_duration_min: driveMins };
    }));
    setStops(updated);
    for (const stop of updated) {
      await supabase.from("trip_stops").update({
        avg_sun_hours: stop.avg_sun_hours, estimated_yield_wh: stop.estimated_yield_wh, estimated_daily_load_wh: stop.estimated_daily_load_wh, coverage_pct: stop.coverage_pct,
        weather_temp_max: stop.weather_temp_max, weather_rain_chance: stop.weather_rain_chance, weather_cloud_cover: stop.weather_cloud_cover,
        distance_from_prev_km: stop.distance_from_prev_km, driving_duration_min: stop.driving_duration_min,
      }).eq("id", stop.id);
    }
    if (activeTrip && updated.length > 0) {
      const stopsWithData = updated.filter((s) => s.coverage_pct != null);
      const avgCoverage = stopsWithData.length > 0 ? Math.round(stopsWithData.reduce((a, s) => a + (s.coverage_pct ?? 0), 0) / stopsWithData.length) : null;
      const worst = stopsWithData.length > 0 ? stopsWithData.reduce((w, s) => ((s.coverage_pct ?? 100) < (w.coverage_pct ?? 100) ? s : w)) : null;
      await supabase.from("trips").update({ coverage_pct: avgCoverage, worst_stop_name: worst?.location_name ?? null, worst_stop_psh: worst?.avg_sun_hours ?? null }).eq("id", activeTrip.id);
    }
    setCalculating(false);
    setRefreshingWeather(false);
  }, [activeTrip, calcStopSolar]);

  const recalculateViability = useCallback(async (currentStops: TripStop[], sys: OffGridSystem | null) => {
    if (!sys || currentStops.length === 0) { setViabilityResult(null); return; }
    setCalculatingViability(true);
    const inputStops: ViabilityInputStop[] = currentStops.map((s) => {
      const forecast = stopForecasts.find((f) => f.stopId === s.id);
      const arrive = s.arrive_date ? new Date(s.arrive_date) : null;
      const nights = s.nights ?? 1;
      let dailyCloud: number[] | undefined;
      let dailyRain: number[] | undefined;
      let confidence: ViabilityInputStop["forecastConfidence"];
      if (forecast && arrive) {
        dailyCloud = []; dailyRain = [];
        for (let day = 0; day < nights; day++) {
          const targetDate = new Date(arrive); targetDate.setDate(targetDate.getDate() + day);
          const dateStr = targetDate.toISOString().split("T")[0];
          const dayForecast = forecast.dailyForecasts.find((df) => df.date === dateStr);
          dailyCloud.push(dayForecast?.cloudCover ?? s.weather_cloud_cover ?? 0);
          dailyRain.push(dayForecast?.rainChance ?? s.weather_rain_chance ?? 0);
        }
        const confidences = dailyCloud.map((_, i) => {
          const targetDate = new Date(arrive); targetDate.setDate(targetDate.getDate() + i);
          const dateStr = targetDate.toISOString().split("T")[0];
          return forecast.dailyForecasts.find((df) => df.date === dateStr)?.confidence ?? "high";
        });
        const confOrder = { high: 3, medium: 2, low: 1 };
        confidence = confidences.reduce((min, c) => confOrder[c] < confOrder[min] ? c : min, "high" as ViabilityInputStop["forecastConfidence"]);
      }
      return { id: s.id, location_name: s.location_name, order_index: s.order_index, lat: s.lat, lng: s.lng, arrive_date: s.arrive_date, nights: s.nights, avg_sun_hours: s.avg_sun_hours, distance_from_prev_km: s.distance_from_prev_km, driving_duration_min: s.driving_duration_min, weather_cloud_cover: s.weather_cloud_cover, weather_rain_chance: s.weather_rain_chance, dailyCloudCover: dailyCloud, dailyRainChance: dailyRain, forecastConfidence: confidence };
    });
    let startingSoc = 100;
    try {
      const { data: monitorData } = await supabase.from("monitoring_readings").select("soc_percent").eq("system_id", sys.id).order("recorded_at", { ascending: false }).limit(1).maybeSingle();
      if (monitorData && monitorData.soc_percent != null) startingSoc = monitorData.soc_percent as number;
    } catch { /* ignore */ }
    const result = calculateTripViability(inputStops, sys, startingSoc);
    setViabilityResult(result);
    setCalculatingViability(false);
  }, [stopForecasts]);

  // Only recalculate viability on demand (viability tab switch or explicit Refresh)
  // This prevents the page hang from automatic recalculation on every state change

  useEffect(() => {
    if (!shouldRecalculateViability) return;
    setShouldRecalculateViability(false);
    recalculateViability(stops, activeSystem);
  }, [shouldRecalculateViability, stops, activeSystem, recalculateViability]);

  // Trigger viability recalc when switching to viability tab

  const handleCreateTrip = async () => {
    if (!user || !activeSystem || !tripName.trim()) return;
    // Check trip limit before creating
    if (!tripLimit.withinLimit) return;
    setSaving(true);
    const { data, error } = await supabase.from("trips").insert({
      user_id: user.id, system_id: activeSystem.id, name: tripName.trim(), start_date: startDate || null, status: "planned",
    }).select().maybeSingle();
    if (!error && data) {
      const trip = data as Trip;
      setTrips((prev) => [trip, ...prev]);
      setActiveTrip(trip);
      setStops([]);
      setTripName("");
      // Trigger first trip ceremony for new users
      const tripCount = trips.length;
      if (tripCount === 0) {
        setFirstTripId(trip.id);
        setShowFirstTripCeremony(true);
      }
    }
    setSaving(false);
  };

  const handleAddStop = async (stopData: Omit<TripStop, "id" | "trip_id" | "order_index" | "avg_sun_hours" | "estimated_yield_wh" | "estimated_daily_load_wh" | "coverage_pct" | "distance_from_prev_km" | "driving_duration_min" | "weather_temp_max" | "weather_rain_chance" | "weather_cloud_cover">) => {
    if (!activeTrip) return;
    // Use functional state update to get the freshest stops array — avoids stale closure
    setStops((currentStops) => {
      const newStop = { ...stopData, trip_id: activeTrip.id, order_index: currentStops.length, avg_sun_hours: null, estimated_yield_wh: null, estimated_daily_load_wh: null, coverage_pct: null, distance_from_prev_km: null, driving_duration_min: null, weather_temp_max: null, weather_rain_chance: null, weather_cloud_cover: null };
      // Kick off the async insert + enrichment without blocking state update
      (async () => {
        const { data, error } = await supabase.from("trip_stops").insert(newStop).select().maybeSingle();
        if (!error && data) {
          const inserted = data as TripStop;
          const solar = await calcStopSolar(inserted, activeSystem);
          const weather = inserted.lat && inserted.lng ? await fetchWeatherForStop(inserted.lat, inserted.lng) : null;
          setStops((latest) => {
            const i = latest.length; // index for the newly appended stop
            let distKm: number | null = null;
            let driveMins: number | null = null;
            if (i > 0) {
              const prev = latest[i - 1];
              if (prev?.lat && prev?.lng && inserted.lat && inserted.lng) {
                const straight = haversineKm(prev.lat, prev.lng, inserted.lat, inserted.lng);
                distKm = Math.round(straight * 1.3);
                driveMins = Math.round((distKm / 80) * 60);
              }
            }
            const withData = { ...inserted, ...solar, weather_temp_max: weather?.temp_max ?? null, weather_rain_chance: weather?.rain_chance ?? null, weather_cloud_cover: weather?.cloud_cover ?? null, distance_from_prev_km: distKm, driving_duration_min: driveMins };
            supabase.from("trip_stops").update({ ...solar, weather_temp_max: withData.weather_temp_max, weather_rain_chance: withData.weather_rain_chance, weather_cloud_cover: withData.weather_cloud_cover, distance_from_prev_km: distKm, driving_duration_min: driveMins }).eq("id", inserted.id);
            return [...latest, withData];
          });
        }
      })();
      // Optimistically add placeholder
      return currentStops;
    });
  };

  const handleRemoveStop = async (stopId: string) => {
    await supabase.from("trip_stops").delete().eq("id", stopId);
    // Use functional update to avoid stale closure on stops
    setStops((prev) => prev.filter((s) => s.id !== stopId).map((s, i) => ({ ...s, order_index: i })));
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    // Functional update ensures we work with the latest stops state
    setStops((prev) => {
      const oldIndex = prev.findIndex((s) => s.id === active.id);
      const newIndex = prev.findIndex((s) => s.id === over.id);
      if (oldIndex === -1 || newIndex === -1) return prev;
      const reordered = arrayMove(prev, oldIndex, newIndex).map((s, i) => ({ ...s, order_index: i }));
      // Fire DB updates in background
      Promise.all(reordered.map((stop) =>
        supabase.from("trip_stops").update({ order_index: stop.order_index }).eq("id", stop.id)
      )).then(() => recalculateStops(reordered, activeSystem));
      return reordered;
    });
  };

  const nextArrivalDate = stops.length > 0 && stops[stops.length - 1].depart_date
    ? stops[stops.length - 1].depart_date!
    : startDate || new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (isPreview) {
      setActiveSystem(SAMPLE_SYSTEM);
      setTrips([SAMPLE_TRIP]);
      setActiveTrip(SAMPLE_TRIP);
      setStops(SAMPLE_STOPS);
      setLoading(false);
    }
  }, [isPreview]);

  // Guest preview: show sample trip by default instead of hard sign-in wall.
  // Only navigate; the isPreview effect above handles state population.
  // Keeping deps explicit avoids the eslint-disable suppression.
  const guestInitDone = useRef(false);
  useEffect(() => {
    if (!user && !isPreview && !guestInitDone.current) {
      guestInitDone.current = true;
      navigate("/trip-planner?preview=true", { replace: true });
    }
  }, [user, isPreview, navigate]);

  // Trip sidebar
  const tripSidebar = (
    <div className="flex flex-col gap-4">
      {/* New trip form */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-surface)", borderColor: "var(--color-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>New Trip</p>

        {/* Trip limit banner */}
        {showTripLimitBanner && (
          <LimitBanner
            resource="trips"
            overrideCount={resourceCounts.trips}
            variant="inline"
            onUpgrade={() => window.location.href = "/pricing"}
            actionLabel="Upgrade"
          />
        )}

        <div className="flex flex-col gap-2.5">
          <input type="text" placeholder="Trip name..." value={tripName} onChange={(e) => setTripName(e.target.value)} className="w-full px-3 py-2 rounded-xl text-sm border outline-none" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)", color: "var(--color-ink)" }} />
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-2 rounded-xl text-sm border outline-none" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)", color: "var(--color-ink)" }} />
          <LimitGate resource="trips" onUpgrade={() => window.location.href = "/pricing"}>
            <button onClick={handleCreateTrip} disabled={!tripName.trim() || !activeSystem || saving || !tripLimit.withinLimit} className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-bold text-white cursor-pointer disabled:opacity-40" style={{ background: "var(--color-build, var(--color-warning))" }}>
              <i className="ri-add-line" />{saving ? "Creating..." : "New Trip"}
            </button>
          </LimitGate>
        </div>
      </div>

      {/* AI Builder shortcut */}
      <button
        onClick={() => setShowAIBuilder(true)}
        className="flex items-center gap-3 p-4 rounded-xl border text-left cursor-pointer transition-all bg-foreground-900"
        style={{ borderColor: "var(--color-border)" }}
      >
        <div className="w-9 h-9 flex items-center justify-center rounded-xl flex-shrink-0 bg-primary-500/20">
          <i className="ri-sparkling-2-line text-sm text-primary-500" />
        </div>
        <div className="flex-1">
          <p className="text-xs font-bold text-background-50">AI Trip Builder</p>
          <p className="text-[10px] text-background-50/60">Describe your trip — AI plans the route</p>
        </div>
        <i className="ri-arrow-right-s-line text-sm text-background-50/40" />
      </button>

      {/* Trip list */}
      <div className="rounded-xl border overflow-hidden" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <div className="px-4 py-3 border-b" style={{ borderColor: "var(--color-border-light)" }}>
          <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Your Trips ({trips.length})</p>
        </div>
        <div className="flex flex-col gap-1 p-3">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-16 rounded-xl animate-pulse" style={{ background: "var(--color-surface-muted)" }} />
            ))
          ) : trips.length === 0 ? (
            <div className="flex flex-col items-center py-6 text-center">
              <p className="text-[11px] mb-3" style={{ color: "var(--color-ink-muted)" }}>No trips yet. Create your first one above, or let AI plan it.</p>
              <button
                onClick={() => setShowAIBuilder(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold border cursor-pointer whitespace-nowrap bg-background-50 border-background-200 text-foreground-500"
              >
                <i className="ri-sparkling-line text-primary-500" />
                AI Trip Builder
              </button>
            </div>
          ) : trips.map((trip) => {
            const isActive = activeTrip?.id === trip.id;
            const color = trip.coverage_pct != null ? (trip.coverage_pct >= 100 ? "var(--color-success)" : trip.coverage_pct >= 80 ? "var(--color-build, var(--color-warning))" : trip.coverage_pct >= 60 ? "var(--color-warning)" : "var(--color-danger)") : "var(--color-ink-faint)";
            return (
              <button key={trip.id} onClick={() => { setActiveTrip(trip); loadStops(trip.id); }} className="flex flex-col gap-1 p-3 rounded-xl text-left cursor-pointer transition-all border" style={isActive ? { background: "color-mix(in srgb, var(--color-build, var(--color-warning)) 8%, white)", borderColor: "color-mix(in srgb, var(--color-build, var(--color-warning)) 30%, transparent)" } : { background: "var(--color-surface)", borderColor: "var(--color-border-light)" }}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold truncate" style={{ color: "var(--color-ink)" }}>{trip.name}</p>
                  {trip.coverage_pct != null && (
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full flex-shrink-0" style={{ background: `${color}12`, color }}>{trip.coverage_pct}%</span>
                  )}
                </div>
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                  {trip.start_date ? formatDate(trip.start_date) : "Date TBD"} · {stops.length} stop{stops.length !== 1 ? "s" : ""}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Smart Handoffs */}
      <div className="rounded-xl border p-4" style={{ background: "var(--color-card)", borderColor: "var(--color-border)" }}>
        <p className="text-[10px] font-black uppercase tracking-widest mb-3" style={{ color: "var(--color-ink-faint)" }}>Related</p>
        <div className="flex flex-col gap-2">
          <SmartHandoff from="travel" to="learn" context={{ section: "electrical-basics" }} />
          <SmartHandoff from="travel" to="support" />
          <SmartHandoff from="travel" to="community" context={{ query: "trip advice" }} />
        </div>
      </div>
    </div>
  );

  if (loading && !isPreview) {
    return <TripPlannerSkeleton />;
  }

  return (
    <HubShell
      hubName="Trip Planner"
      hubTagline="Plan your multi-stop off-grid adventure."
      hubColor="var(--color-warning)"
      hubIcon="ri-route-line"
      tabs={TABS as { id: string; label: string; icon: string; badge?: string | number }[]}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      heroCTA={{ label: "Add Stop", onClick: () => setShowAddStop(true), icon: "ri-map-pin-add-line" }}
      heroSecondaryCTA={{ label: "Trip Mode", to: "/trip-mode", icon: "ri-road-map-line" }}
      rightSidebar={tripSidebar}
      seoTitle="Trip Planner — Multi-Stop Solar Trip Planning"
      seoDescription="Plan multi-stop off-grid trips with per-stop solar forecasts, weather, and driving distances."
      seoKeywords="off-grid trip planner, solar trip, van life itinerary, campsite solar"
      canonical="/trip-planner"
      contextBarBuild={activeSystem ? {
        id: activeSystem.id,
        name: activeSystem.name,
        type: activeSystem.type,
        voltage: activeSystem.voltage,
      } : null}
      contextBarFallback={{
        message: "No active build — create a rig to see solar forecasts",
        action: { label: "Create Rig", to: "/rigs", icon: "ri-add-line" },
      }}
      heroStats={[
        { label: "stops", value: stops.length, icon: "ri-map-pin-line" },
        { label: "coverage", value: activeTrip?.coverage_pct != null ? `${activeTrip.coverage_pct}%` : "—", icon: "ri-battery-charge-line" },
        { label: "status", value: activeTrip?.status ? activeTrip.status.charAt(0).toUpperCase() + activeTrip.status.slice(1) : "—", icon: "ri-flag-line" },
        { label: "trips", value: trips.length, icon: "ri-route-line" },
      ]}
    >
      {isPreview && <SampleRigBanner buildName="Sample Sprinter Build" buildType="van" />}

      {/* Intent breadcrumb trail removed — user hasn't planned a trip yet, don't show */}

      {/* Wizard handoff banner */}
      {fromWizard && activeSystem && (
        <div
          className="mb-5 rounded-xl border px-4 py-3 flex items-center gap-3 bg-secondary-50/50 border-secondary-200/50"
        >
          <div className="w-8 h-8 flex items-center justify-center rounded-lg flex-shrink-0 bg-secondary-100/50">
            <i className="ri-check-double-line text-sm text-secondary-600" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
              Rig loaded from your wizard — {activeSystem.name}
            </p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              Your battery ({activeSystem.existingComponents?.battery?.ah ?? "—"}Ah), solar ({activeSystem.existingComponents?.panels ? activeSystem.existingComponents.panels.watts * activeSystem.existingComponents.panels.qty : "—"}W), and loads are all wired in. Create a trip below to see real autonomy forecasts.
            </p>
          </div>
        </div>
      )}

      {/* Breadcrumb removed per user feedback */}

      <WattPageIntroBanner
        pagePath="/trip-planner"
        systemName={activeSystem?.name ?? null}
        systemType={activeSystem?.type ?? null}
        skip={trips.length === 0}
      />

      <RigHealthValidator context="trip" system={activeSystem} className="mb-5" />

      {!activeTrip ? (
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "var(--color-surface-muted)", border: "1px solid var(--color-border-light)" }}>
            <i className="ri-route-line text-2xl" style={{ color: "var(--color-ink-faint)" }} />
          </div>
          <h2 className="text-lg font-black mb-2" style={{ color: "var(--color-ink)" }}>No trip selected</h2>
          <p className="text-sm mb-4" style={{ color: "var(--color-ink-muted)" }}>Create a new trip in the sidebar, or start from a template.</p>
          <div className="flex items-center gap-3 flex-wrap justify-center">
            <button
              onClick={() => setShowAIBuilder(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)", color: "var(--color-ink-muted)" }}
              title="Let AI build your trip from a description"
            >
              <i className="ri-sparkling-line" style={{ color: "var(--color-build, var(--color-warning))" }} />
              AI Trip Builder
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* Trip header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-black" style={{ color: "var(--color-ink)" }}>{activeTrip.name}</h1>
              <p className="text-sm mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                {activeTrip.start_date ? formatDate(activeTrip.start_date) : "Date TBD"} · {stops.length} stop{stops.length !== 1 ? "s" : ""}
                {activeSystem && ` · ${activeSystem.name}`}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
              <button onClick={() => setShowShare(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)", color: "var(--color-ink-muted)" }}>
                <i className="ri-share-line text-xs" />Share
              </button>
              <button onClick={() => setShowExportModal(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)", color: "var(--color-ink-muted)" }}>
                <i className="ri-download-line text-xs" />Export
              </button>
              <button onClick={() => setShowMap(!showMap)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={showMap ? { background: "oklch(var(--accent-500) / 0.10)", borderColor: "oklch(var(--accent-500) / 0.30)", color: "oklch(var(--accent-500))" } : { background: "var(--color-card)", borderColor: "var(--color-border-light)", color: "var(--color-ink-muted)" }}>
                <i className="ri-map-2-line text-xs" />{showMap ? "Hide Map" : "Show Map"}
              </button>
              {stops.length > 0 && (
                <button onClick={() => recalculateStops(stops, activeSystem)} disabled={calculating || refreshingWeather} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap" style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)", color: "var(--color-ink-muted)" }}>
                  <i className={`ri-refresh-line text-xs ${calculating || refreshingWeather ? "animate-spin" : ""}`} />
                  {refreshingWeather ? "Fetching weather..." : calculating ? "Calculating..." : "Refresh"}
                </button>
              )}
              <button onClick={() => setShowAddStop(true)} className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white cursor-pointer whitespace-nowrap" style={{ background: "var(--color-build, var(--color-warning))" }}>
                <i className="ri-map-pin-add-line text-xs" />Add stop
              </button>
              <button
                onClick={() => setShowAIBuilder(true)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap"
                style={{ background: "var(--color-card)", borderColor: "var(--color-border-light)", color: "var(--color-ink-muted)" }}
                title="Let AI build your trip from a description"
              >
                <i className="ri-sparkling-line text-xs" style={{ color: "var(--color-build, var(--color-warning))" }} />
                AI Builder
              </button>
            </div>
          </div>

          <VehicleDimensionBanner system={activeSystem} />

          {/* Weather refresh info */}
          {lastWeatherRefresh && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-accent-50/50 border border-accent-200/50">
              <i className="ri-cloud-line text-xs text-accent-600" />
              <span className="text-[10px] text-foreground-600">
                Weather refreshed {lastWeatherRefresh}
                {viabilityResult?.stops.some((s) => s.forecastConfidence === "low") && (
                  <span> · Some forecasts beyond 7 days have low confidence</span>
                )}
              </span>
            </div>
          )}

          {/* Planner Tab */}
          {activeTab === "planner" && (
            <div className="flex flex-col gap-5">
              <GpsCampsiteAlerts tripStatus={activeTrip.status} />
              <TripLegalAdvisor stops={stops.map((s) => ({ id: s.id, location_name: s.location_name, nights: s.nights, campsite_id: null }))} />
              <TripAwareBriefing
                tripId={activeTrip.id}
                tripName={activeTrip.name}
                stops={stops.map((s) => ({ id: s.id, location_name: s.location_name, arrive_date: s.arrive_date, depart_date: s.depart_date, nights: s.nights, avg_sun_hours: s.avg_sun_hours, weather_cloud_cover: s.weather_cloud_cover, weather_rain_chance: s.weather_rain_chance, order_index: s.order_index }))}
                viabilityResult={viabilityResult}
                system={activeSystem}
              />
              <TripWeatherAlerts tripId={activeTrip.id} />
              <TripSummaryCard stops={stops} />
              {showMap && stops.length > 0 && <TripRouteMap stops={stops} />}

              {/* Stops list */}
              {stops.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 rounded-2xl border-2 border-dashed text-center border-background-200">
                <i className="ri-map-pin-add-line text-3xl mb-3 text-foreground-400" />
                <p className="text-sm font-bold mb-1" style={{ color: "var(--color-ink)" }}>No stops yet</p>
                <p className="text-xs mb-4 text-foreground-500">Add stops to build your route and see solar forecasts, weather, and driving distances.</p>
                <div className="flex items-center gap-2 flex-wrap justify-center">
                  <button onClick={() => setShowAddStop(true)} className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold text-white cursor-pointer whitespace-nowrap bg-primary-500">
                    <i className="ri-map-pin-add-line" />Add First Stop
                  </button>
                  <button
                    onClick={() => setShowAIBuilder(true)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold border cursor-pointer whitespace-nowrap bg-background-50 border-background-200 text-foreground-500"
                  >
                    <i className="ri-sparkling-line text-primary-500" />
                    Or Let AI Build It
                  </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 mb-1">
                    <i className="ri-drag-move-line text-[11px]" style={{ color: "var(--color-ink-faint)" }} />
                  <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>Drag the numbered circles to reorder stops</span>
                  </div>
                  <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                    <SortableContext items={stops.map((s) => s.id)} strategy={verticalListSortingStrategy}>
                      {stops.map((stop, i) => (
                        <TripStopCard key={stop.id} stop={stop} index={i} isCalculating={calculating} onRemove={handleRemoveStop} onCheckIn={(id, name, idx) => setCheckInStop({ id, name, index: idx })} hasJournalEntry={journalEntries.some((e) => e.stop_id === stop.id)} />
                      ))}
                    </SortableContext>
                  </DndContext>
                  <button onClick={() => setShowAddStop(true)} className="flex items-center justify-center gap-1.5 py-3 rounded-2xl text-sm font-semibold border-2 border-dashed cursor-pointer transition-all mt-2" style={{ borderColor: "var(--color-border-light)", color: "var(--color-ink-muted)" }}>
                    <i className="ri-map-pin-add-line" />Add another stop
                  </button>
                </div>
              )}

              <RouteOptimizerPanel stops={stops} allCampsites={allCampsites} system={activeSystem} onApplyOptimization={handleApplyOptimization} />

              <div className="flex items-center gap-3 pt-2 flex-wrap">
                <Link to="/campsites" className="flex items-center gap-1.5 text-sm font-semibold cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>
                  <i className="ri-tent-line text-xs" />Browse campsites
                </Link>
                <div className="w-px h-4 bg-background-200" />

                <Link to="/trip-mode" className="flex items-center gap-1.5 text-sm font-semibold cursor-pointer" style={{ color: "var(--color-ink-muted)" }}>
                  <i className="ri-road-map-line text-xs" />Quick trip check
                </Link>
              </div>
            </div>
          )}

          {/* Viability Tab */}
          {activeTab === "viability" && (
            <div className="flex flex-col gap-5">
              <TripViabilityPanel result={viabilityResult} isCalculating={calculatingViability} />
              {stops.length > 0 && (
                <TripSolarCompare
                  stops={stops.map((s) => ({ id: s.id, location_name: s.location_name, lat: s.lat, lng: s.lng, arrive_date: s.arrive_date, nights: s.nights, avg_sun_hours: s.avg_sun_hours, estimated_yield_wh: s.estimated_yield_wh, coverage_pct: s.coverage_pct }))}
                  system={activeSystem}
                  homeLocationProfile={homeLocationProfile}
                  dailyLoadWh={activeSystem?.existingComponents?.panels ? (activeSystem.existingComponents.panels.watts * activeSystem.existingComponents.panels.qty * 0.5) : 1200}
                />
              )}
              <SmartEquipmentRecommendations
                inputStops={stops.map((s) => ({ id: s.id, location_name: s.location_name, order_index: s.order_index, lat: s.lat, lng: s.lng, arrive_date: s.arrive_date, nights: s.nights, avg_sun_hours: s.avg_sun_hours, distance_from_prev_km: s.distance_from_prev_km, driving_duration_min: s.driving_duration_min, weather_cloud_cover: s.weather_cloud_cover, weather_rain_chance: s.weather_rain_chance }))}
                system={activeSystem}
                startingSoc={100}
              />
              <WhatIfSimulator
                baseResult={viabilityResult}
                inputStops={stops.map((s) => ({ id: s.id, location_name: s.location_name, order_index: s.order_index, lat: s.lat, lng: s.lng, arrive_date: s.arrive_date, nights: s.nights, avg_sun_hours: s.avg_sun_hours, distance_from_prev_km: s.distance_from_prev_km, driving_duration_min: s.driving_duration_min, weather_cloud_cover: s.weather_cloud_cover, weather_rain_chance: s.weather_rain_chance }))}
                system={activeSystem}
                startingSoc={100}
              />
            </div>
          )}

          {/* Journal Tab */}
          {activeTab === "journal" && (
            <div className="flex flex-col gap-5">
              <TripPhotoJournal
                tripId={activeTrip.id}
                systemId={activeSystem?.id ?? null}
                onAddEntry={() => setShowJournalModal(true)}
              />
              <TripJournalSummary tripId={activeTrip.id} viabilityResult={viabilityResult} />
            </div>
          )}

          {/* Templates Tab */}
          {activeTab === "templates" && (
            <TripTemplatesInline
              onUseTemplate={async (templateId) => {
                // Reload trips after template use
                await loadTrips();
              }}
            />
          )}
        </div>
      )}

      {/* RigContextBar removed — already present in HubShell sidebar */}

      {/* Modals */}
      {showAddStop && (
        <AddStopModal onAdd={handleAddStop} onClose={() => setShowAddStop(false)} defaultArrival={nextArrivalDate} />
      )}

      {showShare && activeTrip && (
        <TripShareModal
          tripId={activeTrip.id}
          tripName={activeTrip.name}
          isPublic={activeTrip.is_public}
          shareToken={activeTrip.share_token}
          onClose={() => setShowShare(false)}
          onTogglePublic={(isPublic, token) => {
            setActiveTrip((prev) => prev ? { ...prev, is_public: isPublic, share_token: token } : null);
            setTrips((prev) => prev.map((t) => t.id === activeTrip.id ? { ...t, is_public: isPublic, share_token: token } : t));
          }}
        />
      )}

      {showJournalModal && activeTrip && (
        <AddJournalEntryModal
          open={showJournalModal}
          onClose={() => setShowJournalModal(false)}
          onSubmitted={() => {
            setShowJournalModal(false);
            loadJournalEntries(activeTrip.id).then(setJournalEntries);
          }}
          systems={journalSystems}
          activeSystemId={activeSystem?.id ?? null}
          tripId={activeTrip.id}
        />
      )}

      {showAIBuilder && (
        <AITripBuilder
          onTripCreated={async (tripId) => {
            setShowAIBuilder(false);
            await loadTrips();
            const { data } = await supabase.from("trips").select("*").eq("id", tripId).maybeSingle();
            if (data) {
              setActiveTrip(data as Trip);
              loadStops(tripId);
            }
          }}
          onClose={() => setShowAIBuilder(false)}
        />
      )}

      {checkInStop && activeTrip && (
        <TripJournalCheckIn
          tripId={activeTrip.id}
          stopId={checkInStop.id}
          stopName={checkInStop.name}
          stopIndex={checkInStop.index}
          viabilityResult={viabilityResult}
          systemId={activeSystem?.id ?? ""}
          onClose={() => setCheckInStop(null)}
          onSaved={() => loadJournalEntries(activeTrip.id).then(setJournalEntries)}
        />
      )}

      <NpsFeedback featureId="trip-planner" featureName="Trip Planner — Multi-Stop Route Planning" delay={300000} />



      {/* First Trip Ceremony */}
      {showFirstTripCeremony && firstTripId && activeTrip && (
        <FirstTripCeremony
          tripId={firstTripId}
          tripName={activeTrip.name}
          system={activeSystem}
          stopsCount={stops.length}
          onClose={() => setShowFirstTripCeremony(false)}
        />
      )}

      {showExportModal && activeTrip && (
        <TripExportModal
          tripId={activeTrip.id}
          onClose={() => setShowExportModal(false)}
        />
      )}
    </HubShell>
  );
}