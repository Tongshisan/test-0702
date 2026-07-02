import { useNavigate } from "react-router-dom";
import type { TripResult } from "../types";
import { MONTHS, verdictConfig } from "../types";
import WeatherForecastCard from "./WeatherForecastCard";
import DestinationIntelligence from "./DestinationIntelligence";
import CommunityDestinationInsights from "./CommunityDestinationInsights";
import PowerBudgetPanel from "./PowerBudgetPanel";
import ProgressiveDisclosure from "@/components/feature/ProgressiveDisclosure";
import WhatIfUpgradePanel from "./WhatIfUpgradePanel";
import SocProjectionChart from "./SocProjectionChart";
import TripReportCard from "./TripReportCard";
import ShareTripCard from "./ShareTripCard";
import CampsiteRecommendations from "./CampsiteRecommendations";
import ComparisonCard from "./ComparisonCard";
import SmartSuggestions from "./SmartSuggestions";
import PreTripChecklist from "./PreTripChecklist";
import SunHoursTooltip from "./SunHoursTooltip";
import TemperatureDerating from "./TemperatureDerating";
import type { OffGridSystem } from "@/lib/systemData";
import SanitationRulesAlert from "@/components/feature/SanitationRulesAlert";
import type { LocationResult } from "@/components/feature/UnifiedLocationPicker";

interface TripResultDisplayProps {
  result: TripResult;
  month: number;
  tripDays: number;
  isDemoMode: boolean;
  selectedSystem: OffGridSystem | null;
  panelWatts: number;
  batteryAh: number;
  batteryChemistry: string;
  usableWh: number;
  forecastAdjustedSunHours: number | null;
  forecastMaxTemp: number | null;
  drivingHoursPerDay: number;
  selectedLoadProfileWh: number | null;
  checklistProgress: { complete: number; total: number };
  aiAnalysis: { verdict: string; biggestFactor: string; recommendations: string[]; worstCase: string } | null;
  aiAnalysisLoading: boolean;
  onMonthChange: (m: number) => void;
  onForecastLoaded: (hours: number) => void;
  onLoadProfileChange: (wh: number | null) => void;
  onDrivingHoursChange: (h: number) => void;
  onChecklistProgressChange: (p: { complete: number; total: number }) => void;
  weatherForecast?: { tempMax: number; cloudCover: number; rainChance: number; solarHours: number; confidence: string } | null;
  weatherLoading?: boolean;
  solarUnplugged?: boolean;
  rawPanelWatts?: number;
  // ── NEW: Comparison & Suggestions props ──
  activeLocation: { name: string; lat: number; lon: number } | null;
  previewLocation: LocationResult | null;
  activeResult: TripResult | null;
  previewResult: TripResult | null;
  isPreviewing: boolean;
  selectedSeason: string | null;
}

export default function TripResultDisplay({
  result,
  month,
  tripDays,
  isDemoMode,
  selectedSystem,
  panelWatts,
  batteryAh,
  batteryChemistry,
  usableWh,
  forecastAdjustedSunHours,
  forecastMaxTemp,
  drivingHoursPerDay,
  selectedLoadProfileWh,
  checklistProgress,
  aiAnalysis,
  aiAnalysisLoading,
  onMonthChange,
  onForecastLoaded,
  onLoadProfileChange,
  onDrivingHoursChange,
  onChecklistProgressChange,
  weatherForecast,
  weatherLoading,
  solarUnplugged,
  rawPanelWatts,
  activeLocation,
  previewLocation,
  activeResult,
  previewResult,
  isPreviewing,
  selectedSeason,
}: TripResultDisplayProps) {
  const navigate = useNavigate();

  const getFixTripUrl = () => {
    if (!result || !selectedSystem) return "/rigs";
    return `/rigs/${selectedSystem.id}?tab=components`;
  };

  const getComponentsTabUrl = () => {
    if (!selectedSystem) return "/rigs";
    return `/rigs/${selectedSystem.id}?tab=components`;
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Demo banner */}
      {isDemoMode && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-xl" style={{ background: "rgba(249,115,22,0.06)", border: "1px solid rgba(249,115,22,0.2)" }}>
          <i className="ri-flask-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
          <div>
            <p className="text-xs font-bold" style={{ color: "var(--color-warning)" }}>Demo mode — using sample van build</p>
            <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
              <button onClick={() => navigate("/rigs")} className="underline cursor-pointer" style={{ color: "var(--color-warning)" }}>Add your real system</button> for accurate results
            </p>
          </div>
        </div>
      )}

      {/* Solar unplugged warning + explainer */}
      {solarUnplugged && rawPanelWatts && rawPanelWatts > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex items-start gap-3 px-4 py-3 rounded-xl" style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.2)" }}>
            <i className="ri-plug-2-line text-sm flex-shrink-0 mt-0.5" style={{ color: "var(--color-danger)" }} />
            <div className="flex-1">
              <p className="text-xs font-bold" style={{ color: "var(--color-danger)" }}>Solar panels not connected to a controller</p>
              <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                Your {rawPanelWatts}W of panels have no MPPT or charge controller. Solar generation is 0W until you connect them.
              </p>
              <button onClick={() => selectedSystem && navigate(getComponentsTabUrl())} className="mt-1.5 flex items-center gap-1 text-[10px] font-bold underline cursor-pointer" style={{ color: "var(--color-danger)" }}>
                <i className="ri-tools-line text-[10px]" />Fix in My Systems — Components tab
              </button>
            </div>
          </div>
          {/* "What do I need to make solar work?" inline explainer */}
          <div className="rounded-xl border p-4" style={{ background: "rgba(251,191,36,0.04)", borderColor: "rgba(251,191,36,0.25)" }}>
            <div className="flex items-center gap-2 mb-3">
              <i className="ri-lightbulb-line text-sm flex-shrink-0" style={{ color: "var(--color-warning)" }} />
              <p className="text-xs font-black" style={{ color: "var(--color-ink)" }}>What do I need to make solar work?</p>
            </div>
            <div className="space-y-2.5">
              {[
                { step: 1, icon: "ri-sun-line", title: "Solar panels", desc: `You already have ${rawPanelWatts}W — this part is done!`, done: true },
                { step: 2, icon: "ri-cpu-line", title: "MPPT charge controller", desc: "Converts panel voltage to the right charging voltage for your battery. Without this, panels produce nothing.", done: false },
                { step: 3, icon: "ri-battery-2-charge-line", title: "Battery", desc: "Stores the power the panels generate throughout the day.", done: !!(selectedSystem?.existingComponents?.battery || ((selectedSystem as Record<string, unknown>)?.atomicInventory as Record<string, unknown> | null)?.batteries) },
                { step: 4, icon: "ri-link-m", title: "Link panels to controller", desc: "In My Systems → Components, wire your panel array to your charge controller.", done: false },
              ].map((item) => (
                <div key={item.step} className="flex items-start gap-2.5">
                  <div className="w-5 h-5 flex items-center justify-center rounded-full flex-shrink-0 mt-0.5" style={{ background: item.done ? "rgba(34,197,94,0.15)" : "rgba(251,191,36,0.15)" }}>
                    {item.done
                      ? <i className="ri-check-line text-[9px]" style={{ color: "var(--color-success)" }} />
                      : <span className="text-[8px] font-bold" style={{ color: "var(--color-warning)" }}>{item.step}</span>
                    }
                  </div>
                  <div className="flex-1">
                    <p className="text-[10px] font-bold" style={{ color: item.done ? "var(--color-success)" : "var(--color-ink)" }}>{item.title}</p>
                    <p className="text-[9px] mt-0.5 leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => selectedSystem && navigate(getComponentsTabUrl())}
              className="mt-3 w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap"
              style={{ background: "var(--color-warning)", color: "white" }}
            >
              <i className="ri-add-circle-line" />Add an MPPT controller
            </button>
          </div>
        </div>
      )}

      {/* Verdict card */}
      <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: `1px solid ${verdictConfig[result.verdict].border}` }}>
        <div className="px-5 py-4 border-b" style={{ background: verdictConfig[result.verdict].bg, borderColor: verdictConfig[result.verdict].border }}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: `${verdictConfig[result.verdict].color}15`, border: `1px solid ${verdictConfig[result.verdict].border}` }}>
              <i className={`${verdictConfig[result.verdict].icon} text-xl`} style={{ color: verdictConfig[result.verdict].color }} />
            </div>
            <div className="flex-1">
              <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{verdictConfig[result.verdict].label}</p>
              <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>
                {result.location.split(",")[0]} · {MONTHS[month - 1]} · {tripDays} days
              </p>
            </div>
            <div className="text-right flex-shrink-0">
              <p className="text-3xl font-black" style={{ color: verdictConfig[result.verdict].color }}>{result.coveragePercent}%</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>solar coverage</p>
            </div>
          </div>
        </div>

        <div className="p-5">
          {/* Coverage bar */}
          <div className="w-full rounded-full h-2 mb-5" style={{ background: "var(--color-surface-muted)" }}>
            <div className="h-2 rounded-full transition-all" style={{ width: `${Math.min(result.coveragePercent, 100)}%`, background: verdictConfig[result.verdict].color }} />
          </div>

          {/* Stats grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            {[
              { label: "Sun Hours/Day", value: `${result.avgSunHours}h`, icon: "ri-sun-line", color: "var(--color-warning)" },
              { label: "Daily Yield", value: `${result.dailyYieldWh}Wh`, icon: "ri-flashlight-line", color: "var(--color-success)" },
              { label: "Daily Load", value: `${result.dailyLoadWh}Wh`, icon: "ri-plug-2-line", color: "var(--color-danger)" },
              { label: "Battery Backup", value: `${result.autonomyDays}d`, icon: "ri-battery-2-charge-line", color: "var(--color-info)" },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl p-3" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
                <div className="flex items-center gap-1.5 mb-1">
                  <i className={`${stat.icon} text-xs`} style={{ color: stat.color }} />
                  <p className="text-[9px] uppercase tracking-wider" style={{ color: "var(--color-ink-faint)" }}>{stat.label}</p>
                </div>
                <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{stat.value}</p>
              </div>
            ))}
          </div>

          {/* Forecast-adjusted note */}
          {forecastAdjustedSunHours !== null && forecastAdjustedSunHours !== result.avgSunHours && (
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg mb-4" style={{ background: forecastAdjustedSunHours > result.avgSunHours ? "rgba(34,197,94,0.06)" : "rgba(249,115,22,0.06)", border: `1px solid ${forecastAdjustedSunHours > result.avgSunHours ? "rgba(34,197,94,0.2)" : "rgba(249,115,22,0.2)"}` }}>
              <i className={`${forecastAdjustedSunHours > result.avgSunHours ? "ri-sun-line" : "ri-cloud-windy-line"} text-xs flex-shrink-0`} style={{ color: forecastAdjustedSunHours > result.avgSunHours ? "var(--color-success)" : "var(--color-warning)" }} />
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                Live forecast shows <strong>{forecastAdjustedSunHours}h/day</strong> actual sun
                {forecastAdjustedSunHours > result.avgSunHours ? ` — better than the ${result.avgSunHours}h historical average!` : ` — less than the ${result.avgSunHours}h historical average.`}
              </p>
            </div>
          )}

          {/* Live Weather Forecast */}
          {(weatherLoading || weatherForecast) && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-lg mb-4" style={{ background: weatherForecast ? "rgba(56,189,248,0.06)" : "rgba(160,176,164,0.06)", border: weatherForecast ? "1px solid rgba(56,189,248,0.2)" : "1px solid rgba(160,176,164,0.2)" }}>
              <i className={`${weatherLoading ? "ri-loader-4-line animate-spin" : weatherForecast!.rainChance > 50 ? "ri-rainy-line" : "ri-sun-cloudy-line"} text-xs flex-shrink-0 mt-0.5`} style={{ color: weatherLoading ? "var(--color-ink-faint)" : "var(--color-info)" }} />
              {weatherLoading ? (
                <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>Fetching live weather forecast...</p>
              ) : weatherForecast ? (
                <div className="flex-1">
                  <p className="text-[10px] font-bold mb-0.5" style={{ color: "var(--color-ink)" }}>
                    7-Day Forecast: {weatherForecast.tempMax}°C · {weatherForecast.cloudCover}% cloud · {weatherForecast.rainChance}% rain
                    <span className="ml-1 text-[8px] font-normal" style={{ color: "var(--color-ink-faint)" }}>({weatherForecast.confidence} confidence)</span>
                  </p>
                  <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                    {weatherForecast.cloudCover > 60
                      ? `Heavy cloud reduces solar by ~${Math.round((weatherForecast.cloudCover / 100) * 40)}% — sun hours adjusted to ${weatherForecast.solarHours}h/day`
                      : `Clear skies expected — ${weatherForecast.solarHours}h/day estimated solar`
                    }
                  </p>
                </div>
              ) : null}
            </div>
          )}

          {/* Tips */}
          {result.tips.length > 0 && (
            <div className="rounded-xl p-3.5" style={{ background: "var(--color-surface-subtle)", border: "1px solid var(--color-surface-border)" }}>
              <p className="text-[9px] font-black uppercase tracking-widest mb-2.5" style={{ color: "var(--color-ink-faint)" }}>Recommendations</p>
              <div className="flex flex-col gap-2">
                {result.tips.map((tip, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                    <i className="ri-arrow-right-s-line flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                    {tip}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* FixThis Trip button */}
        {result.coveragePercent < 90 && !isDemoMode && (
          <div className="px-5 pb-5">
            <button
              onClick={() => navigate(getFixTripUrl())}
              className="w-full flex items-center justify-center gap-2 font-bold px-5 py-3 rounded-xl transition-all cursor-pointer text-sm whitespace-nowrap"
              style={{ background: result.coveragePercent < 60 ? "linear-gradient(135deg, var(--color-danger) 0%, #e11d48 100%)" : "linear-gradient(135deg, var(--color-warning) 0%, #ea6c0a 100%)", color: "#fff" }}
            >
              <i className="ri-tools-line" />
              FixThis Trip — Upgrade My System
              <span className="ml-1 text-[10px] font-black px-2 py-0.5 rounded-full" style={{ background: "rgba(255,255,255,0.2)" }}>{result.coveragePercent}% → 100%</span>
            </button>
            <p className="text-[10px] text-center mt-2" style={{ color: "var(--color-ink-faint)" }}>Opens Component Wizard with your system pre-loaded — see exactly what to add</p>
          </div>
        )}
      </div>

      {/* Regional sanitation rules */}
      {result.location && (
        <SanitationRulesAlert
          country={result.location.includes("Australia") ? "AU" : result.location.includes("United Kingdom") ? "GB" : result.location.includes("New Zealand") ? "NZ" : null}
          compact
        />
      )}

      {/* 7-Day Weather Forecast */}
      {result.lat !== 0 && result.lon !== 0 && (
        <WeatherForecastCard lat={result.lat} lon={result.lon} locationName={result.location} tripDays={tripDays} avgSunHours={result.avgSunHours} onForecastLoaded={onForecastLoaded} />
      )}

      {/* Smart Suggestions — show when previewing and coverage < 100% */}
      {isPreviewing && previewLocation && (
        <SmartSuggestions
          selectedSystem={selectedSystem}
          previewLocation={previewLocation}
          coveragePercent={result.coveragePercent}
          dailyLoadWh={result.dailyLoadWh}
          dailyYieldWh={result.dailyYieldWh}
          selectedSeason={selectedSeason}
          month={month}
          tripDays={tripDays}
          isPreviewing={isPreviewing}
          locationName={result.location}
        />
      )}

      {/* AI Trip Advisor */}
      {(aiAnalysisLoading || aiAnalysis) && !isDemoMode && (
        <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
          <div className="flex items-center gap-2.5 px-5 py-3.5 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
            <div className="w-7 h-7 flex items-center justify-center rounded-lg" style={{ background: "#a78bfa12", border: "1px solid #a78bfa25" }}>
              <i className="ri-sparkling-line text-xs" style={{ color: "#a78bfa" }} />
            </div>
            <p className="text-sm font-black flex-1" style={{ color: "var(--color-ink)" }}>AI Trip Advisor</p>
            <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: "#a78bfa12", color: "#a78bfa" }}>AI</span>
          </div>
          <div className="p-5">
            {aiAnalysisLoading ? (
              <div className="flex items-center gap-2.5 py-2">
                <div className="w-4 h-4 border-2 rounded-full animate-spin flex-shrink-0" style={{ borderColor: "#a78bfa20", borderTopColor: "#a78bfa" }} />
                <p className="text-xs" style={{ color: "var(--color-ink-faint)" }}>Analysing your trip...</p>
              </div>
            ) : aiAnalysis && (
              <div className="flex flex-col gap-3">
                <p className="text-xs font-semibold leading-relaxed" style={{ color: "var(--color-ink)" }}>{aiAnalysis.verdict}</p>
                <div className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: "#a78bfa08", border: "1px solid #a78bfa18" }}>
                  <i className="ri-focus-3-line text-xs mt-0.5 flex-shrink-0" style={{ color: "#a78bfa" }} />
                  <p className="text-[11px] leading-relaxed" style={{ color: "#3d5a40" }}>{aiAnalysis.biggestFactor}</p>
                </div>
                {aiAnalysis.recommendations?.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <p className="text-[9px] font-black uppercase tracking-widest" style={{ color: "var(--color-ink-faint)" }}>Recommendations</p>
                    {aiAnalysis.recommendations.map((rec, i) => (
                      <div key={i} className="flex items-start gap-2 text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>
                        <i className="ri-arrow-right-s-line flex-shrink-0 mt-0.5" style={{ color: "var(--color-warning)" }} />
                        {rec}
                      </div>
                    ))}
                  </div>
                )}
                {aiAnalysis.worstCase && (
                  <div className="flex items-start gap-2 p-2.5 rounded-lg" style={{ background: "rgba(244,63,94,0.04)", border: "1px solid rgba(244,63,94,0.12)" }}>
                    <i className="ri-cloud-windy-line text-xs mt-0.5 flex-shrink-0" style={{ color: "var(--color-danger)" }} />
                    <div>
                      <p className="text-[9px] font-bold mb-0.5" style={{ color: "var(--color-danger)" }}>Worst case</p>
                      <p className="text-[11px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>{aiAnalysis.worstCase}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Destination Intelligence */}
      {result.monthlyData.length > 0 && (
        <DestinationIntelligence locationName={result.location} monthlyData={result.monthlyData} selectedMonth={month} onMonthSelect={onMonthChange} />
      )}

      {/* Community Destination Insights */}
      {result.lat !== 0 && result.lon !== 0 && (
        <CommunityDestinationInsights locationName={result.location} lat={result.lat} lon={result.lon} />
      )}

      {/* Power Budget Simulator */}
      <PowerBudgetPanel dailyYieldWh={result.dailyYieldWh} dailyLoadWh={result.dailyLoadWh} batteryUsableWh={usableWh} avgSunHours={result.avgSunHours} panelWatts={panelWatts} />

      {/* ── ADVANCED FEATURES (grouped into 3 categories) ── */}
      <ProgressiveDisclosure defaultVisible={3} storageKey="trip_mode_advanced" showMoreLabel="Show advanced analysis" showLessLabel="Hide advanced analysis">
        {/* Category 1: System & Load Adjustments */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
          <div className="px-5 py-3 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}><i className="ri-equalizer-line mr-1.5" style={{ color: "var(--color-warning)" }} />System & Load Adjustments</p>
          </div>
          <div className="p-4 flex flex-col gap-4">
            {/* Driving / Charging Contribution */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold" style={{ color: "var(--color-ink)" }}>
                  <i className="ri-car-line mr-1.5" style={{ color: "var(--color-success)" }} />Hours driving per day
                </label>
                <span className="text-xs font-black px-2 py-0.5 rounded-full" style={{ background: "color-mix(in srgb, var(--color-success) 7%, transparent)", color: "var(--color-success)" }}>{drivingHoursPerDay}h</span>
              </div>
              <input type="range" min={0} max={6} step={0.5} value={drivingHoursPerDay} onChange={(e) => onDrivingHoursChange(Number(e.target.value))} className="w-full" style={{ accentColor: "var(--color-success)" }} />
              <div className="flex justify-between text-[9px] mt-1" style={{ color: "var(--color-ink-faint)" }}>
                <span>Stationary</span><span>6h driving</span>
              </div>
              {drivingHoursPerDay > 0 && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg mt-2" style={{ background: "color-mix(in srgb, var(--color-success) 6%, transparent)", border: "1px solid color-mix(in srgb, var(--color-success) 15%, transparent)" }}>
                  <i className="ri-battery-charge-line text-xs flex-shrink-0 mt-0.5" style={{ color: "var(--color-success)" }} />
                  <p className="text-[10px] leading-relaxed" style={{ color: "var(--color-ink-muted)" }}>Driving {drivingHoursPerDay}h/day adds ~{Math.round(drivingHoursPerDay * 300)}Wh from your alternator/DC-DC charger.</p>
                </div>
              )}
            </div>
            {/* Temperature Derating */}
            {forecastMaxTemp != null && (
              <TemperatureDerating tempMax={forecastMaxTemp} panelWatts={panelWatts} avgSunHours={result.avgSunHours} />
            )}
            {/* Sun Hours Tooltip */}
            <div className="flex items-center justify-between px-1">
              <SunHoursTooltip avgSunHours={result.avgSunHours} daylightHours={Math.round(result.avgSunHours * 2.5)} />
              <span className="text-[10px]" style={{ color: "var(--color-ink-faint)" }}>{result.avgSunHours}h peak sun · ~{Math.round(result.avgSunHours * 2.5)}h daylight</span>
            </div>
          </div>
        </div>

        {/* Category 2: Upgrade & Projection Tools */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
          <div className="px-5 py-3 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}><i className="ri-bar-chart-line mr-1.5" style={{ color: "var(--color-accent)" }} />Upgrade & Projection Tools</p>
          </div>
          <div className="p-4 flex flex-col gap-4">
            <WhatIfUpgradePanel
              currentPanelWatts={panelWatts}
              currentBatteryAh={batteryAh}
              currentBatteryWh={usableWh}
              currentVoltage={selectedSystem?.voltage ?? 12}
              dailyLoadWh={result.dailyLoadWh}
              avgSunHours={result.avgSunHours}
              currentCoveragePercent={result.coveragePercent}
              hasDCDC={selectedSystem?.existingComponents.dcdc != null}
            />
            <SocProjectionChart
              tripDays={tripDays}
              dailyYieldWh={result.dailyYieldWh}
              dailyLoadWh={result.dailyLoadWh}
              batteryUsableWh={usableWh}
              drivingHoursPerDay={drivingHoursPerDay}
              dcdcChargeWhPerHour={300}
              hasDCDC={selectedSystem?.existingComponents.dcdc != null}
              solarUnplugged={solarUnplugged}
            />
            {/* Panel Tilt */}
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 flex items-center justify-center rounded-xl flex-shrink-0" style={{ background: "color-mix(in srgb, var(--color-warning) 8%, transparent)", border: "1px solid color-mix(in srgb, var(--color-warning) 15%, transparent)" }}>
                <i className="ri-compass-3-line text-2xl" style={{ color: "var(--color-warning)" }} />
              </div>
              <div>
                <p className="text-lg font-black" style={{ color: "var(--color-ink)" }}>{Math.abs(result.lat).toFixed(0)}° tilt</p>
                <p className="text-xs" style={{ color: "var(--color-ink-muted)" }}>At latitude {Math.abs(result.lat).toFixed(1)}°{result.lat >= 0 ? "N" : "S"}, tilt panels to ~{Math.abs(result.lat).toFixed(0)}° for optimal year-round output</p>
              </div>
            </div>
          </div>
        </div>

        {/* Category 3: Planning & Sharing */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "var(--color-surface)", border: "1px solid var(--color-surface-border)" }}>
          <div className="px-5 py-3 border-b" style={{ borderColor: "#f0ece4", background: "#faf8f4" }}>
            <p className="text-xs font-bold" style={{ color: "var(--color-ink)" }}><i className="ri-route-line mr-1.5" style={{ color: "var(--color-info)" }} />Planning & Sharing</p>
          </div>
          <div className="p-4 flex flex-col gap-4">
            <ComparisonCard
              activeLocation={activeLocation}
              previewLocation={previewLocation}
              activeResult={activeResult}
              previewResult={previewResult}
            />
            <CampsiteRecommendations lat={result.lat} lon={result.lon} locationName={result.location} />
            <ShareTripCard location={result.location} month={MONTHS[month - 1]} coveragePercent={result.coveragePercent} verdict={result.verdict} tripDays={tripDays} />
            <TripReportCard
              location={result.location}
              month={MONTHS[month - 1]}
              tripDays={tripDays}
              coveragePercent={result.coveragePercent}
              verdict={result.verdict}
              avgSunHours={result.avgSunHours}
              dailyYieldWh={result.dailyYieldWh}
              dailyLoadWh={result.dailyLoadWh}
              autonomyDays={result.autonomyDays}
              systemName={selectedSystem?.name ?? "My System"}
              panelWatts={panelWatts}
              batteryAh={batteryAh}
              batteryChemistry={batteryChemistry}
              checklistComplete={checklistProgress.complete}
              checklistTotal={checklistProgress.total}
            />
          </div>
        </div>

        {/* Pre-Trip Checklist */}
        <PreTripChecklist
          systemId={selectedSystem?.id ?? null}
          systemVoltage={selectedSystem?.voltage ?? null}
          batteryChemistry={batteryChemistry}
          panelWatts={panelWatts}
          coveragePercent={result.coveragePercent}
          destinationName={result.location}
          tripDays={tripDays}
          onProgressChange={onChecklistProgressChange}
        />

        {/* Action buttons */}
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            <button onClick={() => navigate("/rigs")} className="flex items-center justify-center gap-2 border font-bold px-4 py-3 rounded-xl transition-colors cursor-pointer text-sm whitespace-nowrap" style={{ borderColor: "var(--color-surface-border)", color: "#6b7c6e", background: "#fff" }}>
              <i className="ri-tools-line" />My Rigs
            </button>
            <button onClick={() => navigate("/trip-planner")} className="flex items-center justify-center gap-2 border font-bold px-4 py-3 rounded-xl transition-colors cursor-pointer text-sm whitespace-nowrap" style={{ borderColor: "var(--color-surface-border)", color: "#6b7c6e", background: "#fff" }}>
              <i className="ri-route-line" />Multi-Stop Planner
            </button>
          </div>
        </div>
      </ProgressiveDisclosure>
    </div>
  );
}