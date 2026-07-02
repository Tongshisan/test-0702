import { useState, useMemo } from "react";
import {
  calculateInstantYield,
  calculateDailyYield,
  translateYieldToConsumption,
  translateYieldToBatteryCharge,
  getAlbedo,
  type SolarPanelProduct,
  type MpptProduct,
  type InstantYieldResult,
  type DailyYieldResult,
  type HourlyYield,
} from "@/lib/solarEngine";
import type { CurrentConditions } from "@/hooks/useSolarForecastData";
import type { SolarForecastResult, SolarProfile } from "@/lib/solarApi";
import type { WiringConfig, WiringMode } from "@/lib/solarEngine";

interface ForecastConfig {
  lat: number;
  lng: number;
  locationName: string;
  panelSource: "database" | "custom";
  selectedPanelId: string | null;
  customPanel: {
    wattPeak: number;
    voc: number;
    vmp: number;
    isc: number;
    efficiency: number;
    tempCoeff: number;
  };
  panelQty: number;
  wiringMode: WiringMode;
  wiringConfig: WiringConfig;
  systemVoltage: 12 | 24;
  batterySource: "database" | "custom";
  selectedBatteryId: string | null;
  customBattery: { capacityAh: number; voltage: number; chemistry: string };
  batteryAh: number;
  batteryQty: number;
  batteryChemistry: string;
  mpptSource: "database" | "custom";
  selectedMpptId: string | null;
  customMppt: { maxPvVoltage: number; maxChargeCurrent: number };
  tilt: number;
  azimuth: number;
  mountType: string;
  shadeRisk: string;
  soilingProfile: string;
  surfaceType: string;
  wiringLossPercent: number;
  mismatchLossPercent: number;
  degradationPercent: number;
  vocTempCoeff: number;
  mpptEfficiency: number;
}

interface ResultsViewProps {
  config: ForecastConfig;
  current: CurrentConditions | null;
  forecast: SolarForecastResult | null;
  historical: SolarProfile | null;
  panels: SolarPanelProduct[];
  mppts: MpptProduct[];
  loading: boolean;
  error: string | null;
}

const P = {
  surface: "var(--color-card)",
  border: "var(--color-surface-border)",
  ink: "var(--color-ink)",
  inkMuted: "var(--color-ink-muted)",
  inkFaint: "var(--color-ink-faint)",
  accent: "var(--color-build, #c8860a)",
  green: "var(--color-success, #22c55e)",
  red: "var(--color-danger, #dc2626)",
  warn: "#f97316",
  yellow: "#eab308",
  darkBg: "linear-gradient(135deg, #1c2b1e 0%, #2d4a32 100%)",
  subtle: "var(--color-surface-subtle)",
  muted: "var(--color-surface-muted)",
};

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === tomorrow.toDateString()) return "Tomorrow";
  return d.toLocaleDateString("en-AU", { weekday: "short", day: "numeric", month: "short" });
}

function formatHourLabel(hour: number): string {
  const h = hour % 24;
  if (h === 0) return "12am";
  if (h === 12) return "12pm";
  if (h < 12) return `${h}am`;
  return `${h - 12}pm`;
}

export default function ResultsView({
  config,
  current,
  forecast,
  historical,
  panels,
  mppts,
  loading,
  error,
}: ResultsViewProps) {
  const [previewHour, setPreviewHour] = useState<number | null>(null);
  const [isTouchLocked, setIsTouchLocked] = useState(false);

  const selectedPanel = useMemo(() => {
    if (config.panelSource !== "database" || !config.selectedPanelId) return null;
    return panels.find((p) => p.id === config.selectedPanelId) || null;
  }, [config, panels]);

  const isPanelConfigured = useMemo(() => {
    if (config.panelSource === "database") return selectedPanel !== null;
    if (config.panelSource === "custom") return config.customPanel.wattPeak > 0;
    return false;
  }, [config, selectedPanel]);

  const panelWatts = useMemo(() => {
    if (config.panelSource === "database" && selectedPanel) return selectedPanel.wattPeakWp;
    if (config.panelSource === "custom") return config.customPanel.wattPeak;
    return 0;
  }, [config, selectedPanel]);

  const panelVoc = useMemo(() => {
    if (config.panelSource === "database" && selectedPanel) return selectedPanel.vocV || 0;
    if (config.panelSource === "custom") return config.customPanel.voc;
    return 0;
  }, [config, selectedPanel]);

  const panelVmp = useMemo(() => {
    if (config.panelSource === "database" && selectedPanel) return selectedPanel.vmpV || 0;
    if (config.panelSource === "custom") return config.customPanel.vmp;
    return 0;
  }, [config, selectedPanel]);

  const panelIsc = useMemo(() => {
    if (config.panelSource === "database" && selectedPanel) return selectedPanel.iscA || 0;
    if (config.panelSource === "custom") return config.customPanel.isc;
    return 0;
  }, [config, selectedPanel]);

  const tempCoeff = useMemo(() => {
    if (config.panelSource === "database" && selectedPanel) return selectedPanel.tempCoefficient || config.customPanel.tempCoeff;
    if (config.panelSource === "custom") return config.customPanel.tempCoeff;
    return 0;
  }, [config, selectedPanel]);

  const vocTempCoeff = useMemo(() => {
    if (config.panelSource === "database" && selectedPanel) return selectedPanel.vocTempCoefficient ?? config.vocTempCoeff;
    return config.vocTempCoeff;
  }, [config, selectedPanel]);

  const mpptEfficiency = useMemo(() => {
    if (config.mpptSource === "database" && config.selectedMpptId) {
      return (mppts.find((m) => m.id === config.selectedMpptId)?.efficiencyPercent ?? config.mpptEfficiency) / 100;
    }
    return config.mpptEfficiency / 100;
  }, [config, mppts]);

  const mpptMaxVoltage = useMemo(() => {
    if (config.mpptSource === "database" && config.selectedMpptId) {
      return mppts.find((m) => m.id === config.selectedMpptId)?.maxPvVoltageV || config.customMppt.maxPvVoltage;
    }
    return config.customMppt.maxPvVoltage;
  }, [config, mppts]);

  const mpptMaxCurrent = useMemo(() => {
    if (config.mpptSource === "database" && config.selectedMpptId) {
      return mppts.find((m) => m.id === config.selectedMpptId)?.mpptChargeCurrentA || config.customMppt.maxChargeCurrent;
    }
    return config.customMppt.maxChargeCurrent;
  }, [config, mppts]);

  const instantYield = useMemo<InstantYieldResult | null>(() => {
    if (!current || !isPanelConfigured || panelWatts <= 0) return null;
    return calculateInstantYield({
      lat: config.lat,
      lon: config.lng,
      panelWatts,
      panelQty: config.panelQty,
      wiring: config.wiringConfig,
      tilt: config.tilt,
      azimuth: config.azimuth,
      voc: panelVoc || 24,
      vmp: panelVmp || 20,
      isc: panelIsc || 9,
      tempCoeff,
      vocTempCoeff,
      mpptMaxVoltage: mpptMaxVoltage || 100,
      mpptMaxCurrent: mpptMaxCurrent || 20,
      mpptEfficiency,
      systemVoltage: config.systemVoltage,
      ghi: current.ghi,
      dni: current.dni,
      dhi: current.dhi,
      ambientTemp: current.tempC,
      windSpeed: current.windSpeed,
      mountType: config.mountType,
      wiringLoss: config.wiringLossPercent / 100,
      mismatchLoss: config.mismatchLossPercent / 100,
      degradationLoss: config.degradationPercent / 100,
      albedo: getAlbedo(config.surfaceType),
    }, current.cloudCover);
  }, [current, config, panelWatts, panelVoc, panelVmp, panelIsc, tempCoeff, vocTempCoeff, mpptMaxVoltage, mpptMaxCurrent, mpptEfficiency, isPanelConfigured]);

  const dailyYields = useMemo<DailyYieldResult[]>(() => {
    if (!forecast || !isPanelConfigured || panelWatts <= 0) return [];
    return forecast.daily.map((day) => {
      const hourlyData = forecast.hourlyByDay[day.date] || [];
      return calculateDailyYield(
        day.date,
        hourlyData,
        config.lat,
        config.lng,
        panelWatts,
        config.panelQty,
        config.wiringConfig,
        config.tilt,
        config.azimuth,
        tempCoeff,
        vocTempCoeff,
        mpptMaxCurrent || 20,
        config.systemVoltage,
        config.shadeRisk,
        config.soilingProfile,
        config.mountType,
        config.wiringLossPercent / 100,
        config.mismatchLossPercent / 100,
        config.degradationPercent / 100,
        getAlbedo(config.surfaceType),
        mpptEfficiency,
      );
    });
  }, [forecast, config, panelWatts, tempCoeff, vocTempCoeff, mpptMaxCurrent, mpptEfficiency, isPanelConfigured]);

  const monthlyYields = useMemo(() => {
    if (!historical || !isPanelConfigured || panelWatts <= 0) return [];
    const systemEff = 0.75; // rule of thumb for monthly view
    return historical.monthly.map((m) => ({
      month: m.monthName,
      wh: Math.round(panelWatts * config.panelQty * m.psh * systemEff),
      psh: m.psh,
    }));
  }, [historical, panelWatts, config.panelQty, isPanelConfigured]);

  const todayYield = dailyYields[0] || null;

  // Find the preview hour data from today's yield
  const previewHourData: HourlyYield | null = useMemo(() => {
    if (previewHour === null || !todayYield) return null;
    return todayYield.hourly.find((h) => h.hour === previewHour) || null;
  }, [previewHour, todayYield]);

  // Determine what to show in the green box: preview or current
  const displayYield: InstantYieldResult | HourlyYield | null = previewHourData || instantYield;
  const isPreview = previewHourData !== null;
  const previewTimeLabel = previewHour !== null ? formatHourLabel(previewHour) : null;

  const totalDailyWh = todayYield?.totalWh || 0;
  const consumption = translateYieldToConsumption(totalDailyWh);
  const batteryCharge = translateYieldToBatteryCharge(
    totalDailyWh,
    config.batteryAh,
    config.batteryQty,
    config.systemVoltage,
    config.batteryChemistry,
  );

  const ratedArrayWatts = useMemo(() => (panelWatts || 0) * config.panelQty, [panelWatts, config.panelQty]);

  // Only show daylight hours in the chart
  const daylightHours = useMemo(() => {
    if (!todayYield) return [];
    return todayYield.hourly.filter((h) => h.sunUp);
  }, [todayYield]);



  const handleBarHover = (hour: number) => {
    if (!isTouchLocked) setPreviewHour(hour);
  };

  const handleBarLeave = () => {
    if (!isTouchLocked) setPreviewHour(null);
  };

  const handleBarClick = (hour: number) => {
    if (isTouchLocked && previewHour === hour) {
      setIsTouchLocked(false);
      setPreviewHour(null);
    } else {
      setIsTouchLocked(true);
      setPreviewHour(hour);
    }
  };

  // Guard NaN derating — fallback to .derating for HourlyYield type
  const deratingDisplay = useMemo(() => {
    if (!displayYield) return "—";
    const d = (displayYield as InstantYieldResult).deratingFactor ?? (displayYield as HourlyYield).derating;
    if (typeof d !== "number" || isNaN(d)) return "—";
    return `${Math.round(d * 100)}%`;
  }, [displayYield]);

  const hasAnyData = current || forecast || historical;

  if (loading && !hasAnyData) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-2xl h-48 animate-pulse" style={{ background: "#f0ece4" }} />
        <div className="rounded-xl h-32 animate-pulse" style={{ background: "#f0ece4" }} />
        <div className="rounded-xl h-48 animate-pulse" style={{ background: "#f0ece4" }} />
      </div>
    );
  }

  if (error && !hasAnyData) {
    return (
      <div className="rounded-2xl p-6 text-center" style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.2)" }}>
        <i className="ri-error-warning-line text-2xl mb-2 block" style={{ color: P.red }} />
        <p className="text-sm font-bold mb-1" style={{ color: P.red }}>Couldn&apos;t fetch weather data</p>
        <p className="text-xs" style={{ color: P.inkMuted }}>{error}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Updating indicator — visible only when refreshing data we already have */}
      {loading && hasAnyData && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: "#faf8f4", border: `1px solid ${P.border}` }}>
          <div className="w-3.5 h-3.5 border-2 border-[#f59e0b] border-t-transparent rounded-full animate-spin" />
          <span className="text-[10px] font-semibold" style={{ color: P.inkMuted }}>Updating weather data for new conditions...</span>
        </div>
      )}

      {/* Inline error — non-blocking, shown above existing data */}
      {error && hasAnyData && (
        <div className="rounded-lg p-3 flex items-start gap-2" style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.2)" }}>
          <i className="ri-error-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: P.red }} />
          <p className="text-[10px]" style={{ color: P.inkMuted }}>{error}</p>
        </div>
      )}

      {/* ── TODAY DAILY TOTAL HIGHLIGHT ── */}
      {todayYield && (
        <div className="rounded-xl border p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3" style={{ background: P.surface, borderColor: P.border }}>
          <div className="flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5" style={{ color: P.inkFaint }}>Today&apos;s forecast</p>
            <p className="text-2xl font-black" style={{ color: P.ink }}>{todayYield.totalWh.toLocaleString()} <span className="text-sm font-bold" style={{ color: P.inkMuted }}>Wh</span></p>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs" style={{ color: P.inkMuted }}>
            <span className="flex items-center gap-1"><i className="ri-flashlight-line" style={{ color: P.accent }} /> Peak {todayYield.peakW}W</span>
            <span className="flex items-center gap-1"><i className="ri-time-line" style={{ color: P.accent }} /> {todayYield.sunHours}h sun</span>
            <span className="flex items-center gap-1"><i className="ri-battery-charge-line" style={{ color: P.accent }} /> {todayYield.totalAh.toFixed(1)}Ah</span>
            <span className="flex items-center gap-1"><i className="ri-temp-hot-line" style={{ color: todayYield.avgCellTemp > 45 ? P.warn : P.accent }} /> Avg cell {todayYield.avgCellTemp.toFixed(0)}°C</span>
          </div>
        </div>
      )}

      {/* ── RIGHT NOW / PREVIEW ── */}
      {displayYield && (
        <div className="relative overflow-hidden rounded-2xl p-6 text-white" style={{ background: P.darkBg }}>
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-64 h-64 rounded-full" style={{ background: "radial-gradient(circle, #f59e0b 0%, transparent 70%)", transform: "translate(30%, -30%)" }} />
          </div>
          <div className="relative">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: displayYield.sunUp ? (isPreview ? P.accent : P.green) : P.red }} />
              <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.6)" }}>
                {isPreview
                  ? `Preview: ${previewTimeLabel}`
                  : displayYield.sunUp
                  ? "Sun is up — live conditions"
                  : "Sun is down — no production"}
              </span>
              {isPreview && (
                <button
                  onClick={() => { setIsTouchLocked(false); setPreviewHour(null); }}
                  className="ml-auto text-[10px] font-semibold px-2 py-0.5 rounded-full cursor-pointer"
                  style={{ background: "rgba(255,255,255,0.12)", border: "1px solid rgba(255,255,255,0.2)", color: "rgba(255,255,255,0.7)" }}
                >
                  Back to now
                </button>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-4 sm:gap-8 mb-2">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "rgba(255,255,255,0.4)" }}>
                  {config.panelQty} × {panelWatts}W = {ratedArrayWatts}W array
                </p>
                <div className="text-4xl font-black tracking-tight">
                  {(displayYield as InstantYieldResult).clippedPower !== undefined
                    ? (displayYield as InstantYieldResult).clippedPower
                    : (displayYield as HourlyYield).clippedPower}
                  <span className="text-lg font-semibold ml-1" style={{ color: "rgba(255,255,255,0.5)" }}>W</span>
                </div>
                <span
                  className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-1"
                  style={{
                    background: ((displayYield as InstantYieldResult).isClipping !== undefined
                      ? (displayYield as InstantYieldResult).isClipping
                      : (displayYield as HourlyYield).isClipping)
                      ? "rgba(249,115,22,0.2)"
                      : "rgba(34,197,94,0.2)",
                    color: ((displayYield as InstantYieldResult).isClipping !== undefined
                      ? (displayYield as InstantYieldResult).isClipping
                      : (displayYield as HourlyYield).isClipping)
                      ? P.warn
                      : P.green,
                    border: `1px solid ${((displayYield as InstantYieldResult).isClipping !== undefined
                      ? (displayYield as InstantYieldResult).isClipping
                      : (displayYield as HourlyYield).isClipping) ? "rgba(249,115,22,0.3)" : "rgba(34,197,94,0.3)"}`,
                  }}
                >
                  {((displayYield as InstantYieldResult).isClipping !== undefined
                    ? (displayYield as InstantYieldResult).isClipping
                    : (displayYield as HourlyYield).isClipping)
                    ? "Clipped by MPPT"
                    : "No MPPT clipping"}
                </span>
              </div>
              <div className="flex-1 flex flex-wrap gap-x-4 gap-y-2">
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "rgba(255,255,255,0.4)" }}>Cell temp</p>
                  <p className="text-sm font-bold">{displayYield.cellTemp}°C</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "rgba(255,255,255,0.4)" }}>Sun elevation</p>
                  <p className="text-sm font-bold">{displayYield.sunElevation}°</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "rgba(255,255,255,0.4)" }}>Current</p>
                  <p className="text-sm font-bold">
                    {(displayYield as InstantYieldResult).current !== undefined
                      ? (displayYield as InstantYieldResult).current
                      : (displayYield as HourlyYield).productionAh}
                    {(displayYield as InstantYieldResult).current !== undefined ? "A" : "Ah/hr"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "rgba(255,255,255,0.4)" }}>Derating</p>
                  <p className="text-sm font-bold">{deratingDisplay}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-wider font-bold" style={{ color: "rgba(255,255,255,0.4)" }}>MPPT limit</p>
                  <p className="text-sm font-bold">{mpptMaxCurrent}A @ {config.systemVoltage}V</p>
                </div>
              </div>
            </div>
            <p className="text-xs mb-3" style={{ color: "rgba(255,255,255,0.5)" }}>
              {(() => {
                const ratedWatts = (panelWatts || 0) * config.panelQty;
                const clipped = (displayYield as InstantYieldResult).clippedPower !== undefined
                  ? (displayYield as InstantYieldResult).clippedPower
                  : (displayYield as HourlyYield).clippedPower;
                const pctOfRated = ratedWatts > 0 ? Math.round((clipped / ratedWatts) * 100) : 0;

                if ((displayYield as InstantYieldResult).totalPower !== undefined &&
                    (displayYield as InstantYieldResult).totalPower > (displayYield as InstantYieldResult).clippedPower) {
                  return `Array produces ${(displayYield as InstantYieldResult).totalPower}W (${pctOfRated}% of ${ratedWatts}W rated) — clipped to ${(displayYield as InstantYieldResult).clippedPower}W by MPPT limit`;
                }
                if ((displayYield as HourlyYield).isClipping) {
                  return `Array produces ${(displayYield as HourlyYield).systemPower}W (${pctOfRated}% of ${ratedWatts}W rated) — clipped to ${(displayYield as HourlyYield).clippedPower}W by MPPT limit`;
                }
                return `Array producing ${clipped}W (${pctOfRated}% of ${ratedWatts}W rated) — no MPPT clipping`;
              })()}
            </p>

            {/* Forecast description */}
            <div className="rounded-lg p-2.5 mb-3" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}>
              <p className="text-xs leading-relaxed" style={{ color: "rgba(255,255,255,0.7)" }}>
                <i className="ri-information-line mr-1" style={{ color: P.accent }} />
                {(displayYield as HourlyYield).forecastLabel || (displayYield as InstantYieldResult).forecastLabel || "Live conditions"}
              </p>
            </div>

            {/* Physics detail badges */}
            {(displayYield as InstantYieldResult).iamFactor !== undefined && (
              <div className="flex flex-wrap gap-2 mb-3">
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.1)" }}>
                  IAM: {Math.round(((displayYield as InstantYieldResult).iamFactor ?? 1) * 100)}%
                </span>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.1)" }}>
                  Wind: {Math.round(((displayYield as InstantYieldResult).windCoolingFactor ?? 1) * 100)}%
                </span>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.1)" }}>
                  Mount: {Math.round(((displayYield as InstantYieldResult).mountThermalFactor ?? 1) * 100)}%
                </span>
                <span className="text-[9px] font-bold px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.08)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.1)" }}>
                  Low-light: {Math.round(((displayYield as InstantYieldResult).lowIrradianceFactor ?? 1) * 100)}%
                </span>
              </div>
            )}

            {/* Weather context (only for live) */}
            {!isPreview && current && (
              <div className="flex flex-wrap gap-3 text-xs" style={{ color: "rgba(255,255,255,0.5)" }}>
                <span className="flex items-center gap-1">
                  <i className="ri-temp-hot-line" /> {current.tempC}°C ambient
                </span>
                <span className="flex items-center gap-1">
                  <i className="ri-cloud-line" /> {current.cloudCover}% cloud
                </span>
                <span className="flex items-center gap-1">
                  <i className="ri-windy-line" /> {current.windSpeed} km/h
                </span>
                <span className="flex items-center gap-1">
                  <i className="ri-sun-line" /> {current.ghi} W/m² GHI
                </span>
              </div>
            )}

            {/* Safety check */}
            {instantYield && !instantYield.vocSafe && (
              <div className="mt-4 rounded-xl p-3 flex items-start gap-2" style={{ background: "rgba(244,63,94,0.15)", border: "1px solid rgba(244,63,94,0.3)" }}>
                <i className="ri-alarm-warning-line text-sm flex-shrink-0 mt-0.5" style={{ color: P.red }} />
                <div>
                  <p className="text-xs font-bold" style={{ color: P.red }}>Cold Voc Safety Warning</p>
                  <p className="text-[10px]" style={{ color: "rgba(255,255,255,0.7)" }}>
                    Cold Voc rises to {instantYield.vocCold}V — exceeds your MPPT&apos;s {mpptMaxVoltage}V max input.
                    Reduce series strings or use a higher-voltage controller.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── TODAY HOURLY CHART ── */}
      {todayYield && daylightHours.length > 0 && (
        <div className="rounded-xl border p-4" style={{ background: P.surface, borderColor: P.border }}>
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold" style={{ color: P.ink }}>Today&apos;s production curve</h3>
              <p className="text-[10px]" style={{ color: P.inkFaint }}>
                {isTouchLocked ? "Tap another bar to compare, tap again to unlock" : "Hover or tap a bar to preview that hour"}
              </p>
            </div>
            <span className="text-xs font-semibold" style={{ color: P.inkMuted }}>{todayYield.totalWh.toLocaleString()} Wh total</span>
          </div>
          <div
            className="flex gap-1 h-56 overflow-x-auto pb-2 select-none"
            onMouseLeave={handleBarLeave}
          >
            {daylightHours.map((h) => {
              const heightPct = ratedArrayWatts > 0 ? (h.clippedPower / ratedArrayWatts) * 100 : 0;
              const isNow = h.hour === new Date().getHours() && previewHour === null;
              const isPreviewed = previewHour === h.hour;
              return (
                <button
                  key={h.hour}
                  className="flex-1 flex flex-col items-center gap-0.5 min-w-[44px] cursor-pointer group relative"
                  onMouseEnter={() => handleBarHover(h.hour)}
                  onClick={() => handleBarClick(h.hour)}
                  style={{ touchAction: "manipulation" }}
                >
                  {/* Watt value label above bar */}
                  <span
                    className="text-[9px] font-bold transition-opacity"
                    style={{
                      color: isPreviewed || isNow ? P.accent : P.inkMuted,
                      opacity: h.clippedPower > 0 ? 1 : 0,
                    }}
                  >
                    {h.clippedPower}W
                  </span>
                  {/* Bar drawable area — flex-1 so percentage height maps to actual space */}
                  <div className="flex-1 w-full flex items-end">
                    <div
                      className="w-full rounded-t-sm transition-all"
                      style={{
                        height: `${Math.max(4, heightPct)}%`,
                        background: isPreviewed
                          ? "var(--color-build, #c8860a)"
                          : h.isClipping
                          ? "#f97316"
                          : isNow
                          ? "#22c55e"
                          : heightPct >= 70
                          ? "#22c55e"        // strong output — green
                          : heightPct >= 40
                          ? "#84cc16"        // decent output — lime
                          : heightPct >= 20
                          ? "#eab308"        // modest output — yellow
                          : "#f97316",       // low output — orange
                        minHeight: "2px",
                        opacity: isPreviewed ? 1 : 0.9,
                      }}
                    />
                  </div>
                  <span
                    className="text-[9px] font-semibold"
                    style={{
                      color: isPreviewed || isNow ? P.accent : P.inkFaint,
                    }}
                  >
                    {formatHourLabel(h.hour)}
                  </span>
                  {/* Tooltip on hover for desktop */}
                  <div
                    className="hidden group-hover:block absolute bottom-full mb-1 px-2 py-1 rounded text-[10px] font-semibold whitespace-nowrap z-10 pointer-events-none"
                    style={{
                      background: P.ink,
                      color: "#fff",
                    }}
                  >
                    {h.clippedPower}W · {h.productionWh}Wh
                  </div>
                </button>
              );
            })}
          </div>
          {previewHourData && (
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px]" style={{ color: P.inkMuted }}>
              <span>{previewHourData.poa} W/m² on panel</span>
              <span>{previewHourData.cellTemp}°C cell temp</span>
              <span>{previewHourData.productionWh}Wh produced</span>
              <span>{previewHourData.productionAh}Ah @ {config.systemVoltage}V</span>
            </div>
          )}
        </div>
      )}

      {/* ── 7-DAY FORECAST ── */}
      {dailyYields.length > 0 && (
        <div className="rounded-xl border p-4" style={{ background: P.surface, borderColor: P.border }}>
          <h3 className="text-sm font-bold mb-3" style={{ color: P.ink }}>7-day forecast</h3>
          <div className="flex flex-col gap-2.5">
            {dailyYields.slice(0, 7).map((day, i) => {
              const isToday = i === 0;
              const referenceDailyWh = ratedArrayWatts * 5;
              const barWidth = referenceDailyWh > 0 ? (day.totalWh / referenceDailyWh) * 100 : 0;
              const statusColor = day.totalWh >= totalDailyWh * 1.1 ? P.green : day.totalWh >= totalDailyWh * 0.7 ? P.yellow : P.warn;
              return (
                <div key={day.date} className={`rounded-xl border p-3 ${isToday ? "ring-2" : ""}`} style={{ background: isToday ? "#faf8f4" : P.surface, borderColor: isToday ? P.accent : P.border, ringColor: isToday ? `${P.accent}20` : undefined }}>
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-xs font-black w-16 flex-shrink-0" style={{ color: isToday ? P.accent : P.ink }}>{formatDate(day.date)}</span>
                    <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${barWidth}%`, background: statusColor }} />
                    </div>
                    <span className="text-xs font-bold w-16 text-right" style={{ color: P.ink }}>{day.totalWh.toLocaleString()} Wh</span>
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px]" style={{ color: P.inkMuted }}>
                    <span className="flex items-center gap-1">
                      <i className="ri-sun-line" style={{ color: day.conditionColor }} /> {day.conditionLabel}
                    </span>
                    <span>Peak {day.peakW}W @ {day.peakHour}:00</span>
                    <span>{day.sunHours}h sun</span>
                    <span>{day.totalAh.toFixed(1)}Ah @ {config.systemVoltage}V</span>
                    {day.avgCellTemp > 45 && (
                      <span style={{ color: P.warn }}>Hot panels ({day.avgCellTemp.toFixed(0)}°C)</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── MONTHLY AVERAGES ── */}
      {monthlyYields.length > 0 && (
        <div className="rounded-xl border p-4" style={{ background: P.surface, borderColor: P.border }}>
          <h3 className="text-sm font-bold mb-3" style={{ color: P.ink }}>Monthly averages (historical)</h3>
          <div className="flex flex-col gap-2">
            {monthlyYields.map((m) => {
              const referenceDailyWh = ratedArrayWatts * 5;
              const barPct = referenceDailyWh > 0 ? (m.wh / referenceDailyWh) * 100 : 0;
              return (
                <div key={m.month} className="flex items-center gap-3">
                  <span className="text-xs font-bold w-10 flex-shrink-0" style={{ color: P.ink }}>{m.month}</span>
                  <div className="flex-1 h-4 rounded-full overflow-hidden" style={{ background: "#f0ece4" }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(2, barPct))}%`,
                        background: m.psh >= 5 ? P.green : m.psh >= 3 ? P.yellow : P.warn,
                      }}
                    />
                  </div>
                  <span className="text-xs font-bold w-20 text-right flex-shrink-0" style={{ color: P.inkMuted }}>{m.wh.toLocaleString()} Wh</span>
                </div>
              );
            })}
          </div>
          <p className="text-[10px] mt-3" style={{ color: P.inkFaint }}>
            Based on 20-year historical irradiance data (ERA5 reanalysis). Bars scaled against a 5 peak-sun-hour reference day. Actual daily output varies with weather.
          </p>
        </div>
      )}

      {/* ── CONSUMPTION TRANSLATIONS ── */}
      {consumption.length > 0 && totalDailyWh > 0 && (
        <div className="rounded-xl border p-4" style={{ background: P.surface, borderColor: P.border }}>
          <h3 className="text-sm font-bold mb-3" style={{ color: P.ink }}>What this means for your rig</h3>

          {/* Battery charge */}
          <div className="rounded-lg p-3 mb-3" style={{ background: "#f0fdf4", border: "1px solid #bbf7d0" }}>
            <div className="flex items-center gap-2 mb-1">
              <i className="ri-battery-charge-line text-sm" style={{ color: P.green }} />
              <span className="text-xs font-bold" style={{ color: P.ink }}>Battery charge</span>
            </div>
            <p className="text-sm font-black" style={{ color: P.ink }}>
              {batteryCharge.chargePercent}% of your {config.batteryAh}Ah {config.batteryChemistry.toUpperCase()} bank
            </p>
            <p className="text-[10px]" style={{ color: P.inkMuted }}>{batteryCharge.label}</p>
          </div>

          {/* Appliance equivalents */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {consumption.slice(0, 4).map((item) => (
              <div key={item.label} className="rounded-lg p-2.5 border" style={{ background: "#faf8f4", borderColor: P.border }}>
                <div className="flex items-center gap-1.5 mb-1">
                  <i className={`${item.icon} text-xs`} style={{ color: P.accent }} />
                  <span className="text-[10px] font-bold" style={{ color: P.inkMuted }}>{item.label}</span>
                </div>
                <p className="text-lg font-black" style={{ color: P.ink }}>{item.value}</p>
                <p className="text-[9px]" style={{ color: P.inkFaint }}>{item.detail}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Empty state — only when there is genuinely no data at all */}
      {!instantYield && !todayYield && dailyYields.length === 0 && monthlyYields.length === 0 && !loading && !error && (
        <div className="flex flex-col items-center justify-center py-16 rounded-2xl text-center" style={{ border: "2px dashed #e0dbd0" }}>
          <div className="w-16 h-16 flex items-center justify-center rounded-2xl mb-4" style={{ background: "#f0ece4", border: "1px solid #e0dbd0" }}>
            <i className="ri-sun-line text-2xl" style={{ color: "#c0c8c2" }} />
          </div>
          <p className="text-sm font-bold mb-1" style={{ color: P.ink }}>Configure your setup</p>
          <p className="text-xs max-w-xs leading-relaxed" style={{ color: P.inkFaint }}>
            Select a solar panel from the database or enter custom specs to see your real-time and forecasted solar output.
          </p>
        </div>
      )}
    </div>
  );
}