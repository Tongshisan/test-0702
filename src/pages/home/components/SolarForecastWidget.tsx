import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import {
  fetchSolarForecast,
  calcPortablePanelAdvice,
  calcOptimalParkingDirection,
  getMountType,
  mountSupportsDirectionAdvice,
  azimuthToCompass,
  DailyForecast,
  PortablePanelAdvice,
  SolarForecastResult,
  PanelMountType,
} from "@/lib/solarApi";
import { getEffectiveComponents } from "@/lib/componentsBridge";
import { OffGridSystem, LocationProfile, ExistingComponents } from "@/lib/systemData";
import { InstallationZone } from "@/components/setup/InstallationZones";
import { useUnitPreferences, resolveTempUnit } from "@/hooks/useUnitPreferences";
import { useAuth } from "@/contexts/AuthContext";
import { getEffectiveSystemEfficiency } from "@/lib/solarRuntime";
import { useCurrentLocation } from "@/hooks/useCurrentLocation";
import UnifiedLocationPicker from "@/components/feature/UnifiedLocationPicker";
import type { LocationResult } from "@/components/feature/UnifiedLocationPicker";
import type { UnifiedPowerModel } from "@/lib/powerModel";

// ── Types ─────────────────────────────────────────────────────────────────────

interface PanelData {
  watts: number;
  qty: number;
  totalWp: number;
  primaryTilt: number;
  primaryRoofDirection: number;
  mountType: PanelMountType;
  rawMount: string;
  isPortable: boolean;
  isFlexible: boolean;
  isRoofFixed: boolean;
  isRoofTilt: boolean;
  isMarineMoveable: boolean;
  supportsDirectionAdvice: boolean;
  zones: { name: string; mountType: PanelMountType; rawMount: string; tilt: number; roofDirection: number; areaM2: number }[];
  hasMultipleZones: boolean;
  hasPortableZone: boolean;
  hasFixedZone: boolean;
}

interface SolarForecastWidgetProps {
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  dailyLoadWh: number;
  powerModel?: UnifiedPowerModel;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function extractPanelData(
  components: ExistingComponents,
  locationProfile: LocationProfile | null,
): PanelData | null {
  const panels = components.panels;
  if (!panels || panels.watts <= 0 || panels.qty <= 0) return null;

  const zones = locationProfile?.installationZones ?? [];

  if (zones.length > 0) {
    const zoneData = zones.map((z: InstallationZone) => ({
      name: z.name,
      mountType: getMountType(z.mountType),
      rawMount: z.mountType,
      tilt: z.tilt,
      roofDirection: z.roofDirection,
      areaM2: z.widthM * z.lengthM,
    }));
    const primary = zoneData.reduce((best, z) => (z.areaM2 > best.areaM2 ? z : best), zoneData[0]);
    const hasPortableZone = zoneData.some((z) => z.mountType === "portable" || z.mountType === "flexible");
    const hasFixedZone = zoneData.some((z) => z.mountType === "roof_fixed" || z.mountType === "roof_tilt" || z.mountType === "ground");
    return {
      watts: panels.watts, qty: panels.qty, totalWp: panels.watts * panels.qty,
      primaryTilt: primary.tilt, primaryRoofDirection: primary.roofDirection,
      mountType: primary.mountType, rawMount: primary.rawMount,
      isPortable: primary.mountType === "portable", isFlexible: primary.mountType === "flexible",
      isRoofFixed: primary.mountType === "roof_fixed", isRoofTilt: primary.mountType === "roof_tilt",
      isMarineMoveable: primary.mountType === "marine_moveable",
      supportsDirectionAdvice: mountSupportsDirectionAdvice(primary.mountType),
      zones: zoneData, hasMultipleZones: zoneData.length > 1, hasPortableZone, hasFixedZone,
    };
  }

  const mountType = getMountType(locationProfile?.selectedMount ?? null);
  const tilt = locationProfile?.tilt ?? 15;
  const roofDirection = locationProfile?.roofDirection ?? 180;
  return {
    watts: panels.watts, qty: panels.qty, totalWp: panels.watts * panels.qty,
    primaryTilt: tilt, primaryRoofDirection: roofDirection,
    mountType, rawMount: locationProfile?.selectedMount ?? "unknown",
    isPortable: mountType === "portable", isFlexible: mountType === "flexible",
    isRoofFixed: mountType === "roof_fixed", isRoofTilt: mountType === "roof_tilt",
    isMarineMoveable: mountType === "marine_moveable",
    supportsDirectionAdvice: mountSupportsDirectionAdvice(mountType),
    zones: [], hasMultipleZones: false,
    hasPortableZone: mountType === "portable" || mountType === "flexible",
    hasFixedZone: mountType === "roof_fixed" || mountType === "roof_tilt" || mountType === "ground",
  };
}

function formatHour(h: number): string {
  if (h === 0) return "12am";
  if (h < 12) return `${h}am`;
  if (h === 12) return "12pm";
  return `${h - 12}pm`;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  if (dateStr === today.toISOString().split("T")[0]) return "Today";
  if (dateStr === tomorrow.toISOString().split("T")[0]) return "Tomorrow";
  return d.toLocaleDateString("en", { weekday: "short", month: "short", day: "numeric" });
}

/** Label for day pill — day name for first 7 days, short date after that */
function getDayPillLabel(dateStr: string, index: number): string {
  if (index === 0) return "Today";
  if (index === 1) return "Tmrw";
  const d = new Date(dateStr + "T12:00:00");
  if (index < 7) {
    return d.toLocaleDateString("en", { weekday: "short" });
  }
  // After 7 days — show short date so user knows which week
  return d.toLocaleDateString("en", { month: "short", day: "numeric" });
}

function getYieldColor(yieldWh: number, loadWh: number): string {
  if (loadWh <= 0) return "var(--color-success)";
  const ratio = yieldWh / loadWh;
  if (ratio >= 1.2) return "var(--color-success)";
  if (ratio >= 0.85) return "var(--color-warning)";
  return "var(--color-danger)";
}

function getYieldLabel(yieldWh: number, loadWh: number): string {
  if (loadWh <= 0) return "No loads set";
  const ratio = yieldWh / loadWh;
  if (ratio >= 1.2) return "Surplus";
  if (ratio >= 0.85) return "Balanced";
  return "Shortfall";
}

function getWeatherIconAndColor(cloudCover: number): { icon: string; color: string } {
  if (cloudCover < 20) return { icon: "ri-sun-line", color: "var(--color-warning)" };
  if (cloudCover < 40) return { icon: "ri-sun-cloudy-line", color: "var(--color-warning)" };
  if (cloudCover < 60) return { icon: "ri-cloudy-2-line", color: "var(--color-ink-faint)" };
  if (cloudCover < 80) return { icon: "ri-cloudy-line", color: "var(--color-ink-faint)" };
  return { icon: "ri-cloud-line", color: "var(--color-ink-faint)" };
}

// ── Missing data gate ─────────────────────────────────────────────────────────

function MissingDataGate({ missingItems }: { missingItems: { label: string; link: string; icon: string }[] }) {
  return (
    <div className="bg-[var(--color-card)] border border-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] rounded-2xl p-5">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_12%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] flex-shrink-0">
          <i className="ri-sun-line text-[var(--color-warning)] text-base" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-[var(--color-ink)]">Charging Strategy</h3>
          <p className="text-[11px] text-[var(--color-ink)]/35">A few things needed to show your forecast</p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {missingItems.map((item) => (
          <Link key={item.label} to={item.link}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl border border-dashed border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_5%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] hover:border-[color-mix(in_srgb,var(--color-warning)_35%,transparent)] transition-all cursor-pointer"
          >
            <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] flex-shrink-0">
              <i className={`${item.icon} text-[var(--color-warning)] text-sm`} />
            </div>
            <p className="text-xs font-semibold text-[var(--color-warning)] flex-1">{item.label}</p>
            <i className="ri-arrow-right-line text-[var(--color-warning)]/50 text-xs flex-shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  );
}

// ── Autocomplete location search ──────────────────────────────────────────────

interface LocationResult { name: string; lat: number; lon: number }

function LocationAutocomplete({ onSelect, onClose }: {
  onSelect: (r: LocationResult) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<LocationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 2) { setResults([]); return; }
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query.trim())}&format=json&limit=6&addressdetails=1`,
          { headers: { "Accept-Language": "en" } }
        );
        const data = await res.json();
        setResults(
          data.map((r: { display_name: string; lat: string; lon: string; address?: { city?: string; town?: string; state?: string; country?: string } }) => {
            const addr = r.address ?? {};
            const city = addr.city ?? addr.town ?? "";
            const state = addr.state ?? "";
            const country = addr.country ?? "";
            const shortName = [city, state, country].filter(Boolean).join(", ") || r.display_name.split(",").slice(0, 3).join(", ");
            return { name: shortName, lat: parseFloat(r.lat), lon: parseFloat(r.lon) };
          })
        );
      } catch { setResults([]); }
      finally { setLoading(false); }
    }, 350);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query]);

  return (
    <div className="bg-[var(--color-surface)] border border-[color-mix(in_srgb,var(--color-ink)_12%,transparent)] rounded-xl p-4 mt-3">
      <div className="flex items-center justify-between mb-3">
        <p className="text-xs font-bold text-[var(--color-ink)]/60">Try a different location</p>
        <button onClick={onClose} className="text-[var(--color-ink)]/30 hover:text-[var(--color-ink)]/60 transition-colors cursor-pointer">
          <i className="ri-close-line text-sm" />
        </button>
      </div>
      <div className="relative">
        <div className="flex items-center gap-2 bg-[var(--color-surface-muted)] border border-[color-mix(in_srgb,var(--color-ink)_12%,transparent)] rounded-lg px-3 py-2 focus-within:border-[color-mix(in_srgb,var(--color-ink)_25%,transparent)] transition-colors">
          {loading
            ? <i className="ri-loader-4-line animate-spin text-[var(--color-ink)]/30 text-sm flex-shrink-0" />
            : <i className="ri-search-line text-[var(--color-ink)]/30 text-sm flex-shrink-0" />}
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setTimeout(() => setFocused(false), 150)}
            placeholder="Type a location..."
            className="flex-1 bg-transparent text-sm text-[var(--color-ink)] placeholder-white/20 outline-none text-sm"
          />
          {query && (
            <button onClick={() => { setQuery(""); setResults([]); }} className="text-[var(--color-ink)]/25 hover:text-[var(--color-ink)]/50 cursor-pointer flex-shrink-0">
              <i className="ri-close-line text-xs" />
            </button>
          )}
        </div>
        {/* Suggestions dropdown */}
        {(focused || results.length > 0) && results.length > 0 && (
          <div className="absolute top-full left-0 right-0 mt-1 bg-[var(--color-card)] border border-[color-mix(in_srgb,var(--color-ink)_12%,transparent)] rounded-xl overflow-hidden z-20 shadow-xl">
            {results.map((r, i) => (
              <button
                key={`${r.lat},${r.lon}-${i}`}
                onMouseDown={() => onSelect(r)}
                className="flex items-center gap-2.5 w-full px-3 py-2.5 text-left hover:bg-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] transition-colors cursor-pointer border-b border-[color-mix(in_srgb,var(--color-ink)_5%,transparent)] last:border-0"
              >
                <i className="ri-map-pin-line text-[var(--color-build)] text-xs flex-shrink-0" />
                <span className="text-xs text-[var(--color-ink)]/70 truncate">{r.name}</span>
              </button>
            ))}
          </div>
        )}
        {query.trim().length >= 2 && !loading && results.length === 0 && (
          <div className="mt-2 px-3 py-2 text-xs text-[var(--color-ink)]/30 text-center">No locations found — try a different search</div>
        )}
      </div>
    </div>
  );
}

// ── Day selector ──────────────────────────────────────────────────────────────

function DaySelector({ days, selectedIdx, onSelect, panelData, dailyLoadWh, hasPanels, system }: {
  days: DailyForecast[];
  selectedIdx: number;
  onSelect: (idx: number) => void;
  panelData: PanelData;
  dailyLoadWh: number;
  hasPanels: boolean;
  system: OffGridSystem;
}) {
  const canGoPrev = selectedIdx > 0;
  const canGoNext = selectedIdx < days.length - 1;

  const selectedDay = days[selectedIdx];
  const sysEff = getEffectiveSystemEfficiency(system);
  const yieldWh = hasPanels ? Math.round((selectedDay?.estimatedPsh ?? 0) * panelData.totalWp * sysEff.combined) : 0;
  const yieldColor = hasPanels ? getYieldColor(yieldWh, dailyLoadWh) : "var(--color-ink-faint)";

  // Group days by month for the month picker
  const monthGroups = (() => {
    const groups: { label: string; startIdx: number }[] = [];
    days.forEach((d, i) => {
      const month = new Date(d.date + "T12:00:00").toLocaleDateString("en", { month: "short", year: "numeric" });
      if (groups.length === 0 || groups[groups.length - 1].label !== month) {
        groups.push({ label: month, startIdx: i });
      }
    });
    return groups;
  })();

  const currentMonthIdx = (() => {
    for (let i = monthGroups.length - 1; i >= 0; i--) {
      if (selectedIdx >= monthGroups[i].startIdx) return i;
    }
    return 0;
  })();

  const canPrevMonth = currentMonthIdx > 0;
  const canNextMonth = currentMonthIdx < monthGroups.length - 1;

  return (
    <div className="flex flex-col gap-2">
      {/* Month picker row */}
      {monthGroups.length > 1 && (
        <div className="flex items-center justify-between mb-0.5">
          <button
            onClick={() => canPrevMonth && onSelect(monthGroups[currentMonthIdx - 1].startIdx)}
            disabled={!canPrevMonth}
            className="w-6 h-6 flex items-center justify-center rounded-md border border-[color-mix(in_srgb,var(--color-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)] text-[var(--color-ink)]/40 hover:text-[var(--color-ink)]/70 hover:bg-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] disabled:opacity-25 disabled:cursor-not-allowed transition-all cursor-pointer flex-shrink-0"
          >
            <i className="ri-arrow-left-s-line text-xs" />
          </button>
          <span className="text-[10px] font-bold text-[var(--color-ink)]/40 tracking-wide">{monthGroups[currentMonthIdx].label}</span>
          <button
            onClick={() => canNextMonth && onSelect(monthGroups[currentMonthIdx + 1].startIdx)}
            disabled={!canNextMonth}
            className="w-6 h-6 flex items-center justify-center rounded-md border border-[color-mix(in_srgb,var(--color-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)] text-[var(--color-ink)]/40 hover:text-[var(--color-ink)]/70 hover:bg-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] disabled:opacity-25 disabled:cursor-not-allowed transition-all cursor-pointer flex-shrink-0"
          >
            <i className="ri-arrow-right-s-line text-xs" />
          </button>
        </div>
      )}

      {/* Arrow nav + current day label */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => canGoPrev && onSelect(selectedIdx - 1)}
          disabled={!canGoPrev}
          className="w-7 h-7 flex items-center justify-center rounded-lg border border-[color-mix(in_srgb,var(--color-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)] text-[var(--color-ink)]/40 hover:text-[var(--color-ink)]/70 hover:bg-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] hover:border-[color-mix(in_srgb,var(--color-ink)_20%,transparent)] disabled:opacity-25 disabled:cursor-not-allowed transition-all cursor-pointer flex-shrink-0"
        >
          <i className="ri-arrow-left-s-line text-sm" />
        </button>

        {/* Day pills */}
        <div className="flex-1 flex gap-1.5 overflow-hidden">
          {days.map((day, i) => {
            const dYieldWh = hasPanels ? Math.round(day.estimatedPsh * panelData.totalWp * sysEff.combined) : 0;
            const dYieldColor = hasPanels ? getYieldColor(dYieldWh, dailyLoadWh) : "var(--color-ink-faint)";
            const isSelected = i === selectedIdx;
            const { icon: dIcon, color: dColor } = getWeatherIconAndColor(day.cloudCoverMean);
            const dayLabel = getDayPillLabel(day.date, i);
            return (
              <button
                key={day.date}
                onClick={() => onSelect(i)}
                className="flex flex-col items-center gap-1 px-2 py-2 rounded-xl border transition-all cursor-pointer flex-shrink-0 min-w-[52px]"
                style={isSelected
                  ? { backgroundColor: `${dYieldColor}18`, borderColor: `${dYieldColor}50` }
                  : { backgroundColor: "color-mix(in srgb, var(--color-ink) 3%, transparent)", borderColor: "color-mix(in srgb, var(--color-ink) 6%, transparent)" }}
              >
                <span className="text-[9px] font-bold text-[var(--color-ink)]/40 uppercase tracking-wider whitespace-nowrap">{dayLabel}</span>
                <div className="w-4 h-4 flex items-center justify-center flex-shrink-0">
                  <i className={`${dIcon} text-xs`} style={{ color: dColor }} />
                </div>
                {day.tempMax !== null && day.tempMin !== null ? (
                  <div className="flex items-center gap-0.5">
                    <span className="text-[9px] font-bold text-[var(--color-ink)]/70">{day.tempMax}°</span>
                    <span className="text-[8px] text-[var(--color-ink)]/25">{day.tempMin}°</span>
                  </div>
                ) : (
                  <span className="text-[9px] font-bold" style={{ color: isSelected ? dYieldColor : "color-mix(in srgb, var(--color-ink) 30%, transparent)" }}>
                    {day.estimatedPsh.toFixed(1)}h
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => canGoNext && onSelect(selectedIdx + 1)}
          disabled={!canGoNext}
          className="w-7 h-7 flex items-center justify-center rounded-lg border border-[color-mix(in_srgb,var(--color-ink)_10%,transparent)] bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)] text-[var(--color-ink)]/40 hover:text-[var(--color-ink)]/70 hover:bg-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] hover:border-[color-mix(in_srgb,var(--color-ink)_20%,transparent)] disabled:opacity-25 disabled:cursor-not-allowed transition-all cursor-pointer flex-shrink-0"
        >
          <i className="ri-arrow-right-s-line text-sm" />
        </button>
      </div>

      {/* Day counter */}
      <div className="flex items-center justify-center gap-1">
        {days.map((_, i) => (
          <button
            key={i}
            onClick={() => onSelect(i)}
            className="rounded-full transition-all cursor-pointer"
            style={{
              width: i === selectedIdx ? "16px" : "4px",
              height: "4px",
              backgroundColor: i === selectedIdx ? yieldColor : "color-mix(in srgb, var(--color-ink) 15%, transparent)",
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ── Hourly chart ──────────────────────────────────────────────────────────────

function HourlyChart({ hourlyData, bestStart, bestEnd }: {
  hourlyData: { hour: number; shortwaveRadiation: number; cloudCover: number }[];
  bestStart: number;
  bestEnd: number;
}) {
  const dayHours = hourlyData.filter((h) => h.hour >= 5 && h.hour <= 20);
  if (dayHours.length === 0) return null;
  const maxRad = Math.max(...dayHours.map((h) => h.shortwaveRadiation), 1);
  return (
    <div>
      <p className="text-[9px] text-[var(--color-ink)]/25 uppercase tracking-wider mb-2">Hourly irradiance</p>
      <div className="flex items-end gap-0.5 h-12">
        {dayHours.map((h) => {
          const pct = h.shortwaveRadiation / maxRad;
          const inWindow = h.hour >= bestStart && h.hour < bestEnd;
          return (
            <div key={h.hour} className="flex-1 rounded-t-sm transition-all"
              style={{ height: `${Math.max(4, pct * 100)}%`, backgroundColor: inWindow ? "var(--color-success)" : "color-mix(in srgb, var(--color-ink) 12%, transparent)", opacity: pct < 0.05 ? 0.3 : 1 }}
              title={`${h.hour}:00 — ${Math.round(h.shortwaveRadiation)} W/m²`}
            />
          );
        })}
      </div>
      <div className="flex justify-between mt-1">
        <span className="text-[8px] text-[var(--color-ink)]/20">5am</span>
        <span className="text-[8px] text-[var(--color-success)]/60">Best window highlighted</span>
        <span className="text-[8px] text-[var(--color-ink)]/20">8pm</span>
      </div>
    </div>
  );
}

// ── Zone breakdown strip ──────────────────────────────────────────────────────

function ZoneBreakdownStrip({ zones }: { zones: PanelData["zones"] }) {
  if (zones.length <= 1) return null;
  const mountLabel = (mt: PanelMountType) => {
    const map: Record<PanelMountType, string> = {
      roof_fixed: "Fixed roof", roof_tilt: "Tilt rack", portable: "Portable",
      flexible: "Flexible", ground: "Ground", marine_moveable: "Marine", unknown: "Unknown",
    };
    return map[mt] ?? mt;
  };
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-[9px] text-[var(--color-ink)]/25 uppercase tracking-wider">Installation zones</p>
      <div className="flex flex-col gap-1">
        {zones.map((z) => (
          <div key={z.name} className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)] border border-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]">
            <i className="ri-layout-grid-line text-[10px] text-[var(--color-ink)]/30 flex-shrink-0" />
            <span className="text-[11px] font-semibold text-[var(--color-ink)]/70 flex-1 truncate">{z.name}</span>
            <span className="text-[10px] text-[var(--color-ink)]/35">{mountLabel(z.mountType)}</span>
            <span className="text-[10px] text-[var(--color-ink)]/25">·</span>
            <span className="text-[10px] text-[var(--color-ink)]/35">{z.tilt}° tilt</span>
            <span className="text-[10px] text-[var(--color-ink)]/25">·</span>
            <span className="text-[10px] text-[var(--color-ink)]/35">{z.areaM2.toFixed(1)} m²</span>
          </div>
        ))}
      </div>
      <p className="text-[9px] text-[var(--color-ink)]/20 leading-relaxed">
        Forecast uses the largest zone ({zones.reduce((b, z) => (z.areaM2 > b.areaM2 ? z : b), zones[0]).name}) for tilt &amp; direction.
      </p>
    </div>
  );
}

// ── Main widget ───────────────────────────────────────────────────────────────

export default function SolarForecastWidget({ system, locationProfile, dailyLoadWh, powerModel }: SolarForecastWidgetProps) {
  const { user } = useAuth();
  const { prefs } = useUnitPreferences(user?.id);
  const tempUnit = resolveTempUnit(prefs.temperature) === "fahrenheit" ? "°F" : "°C";

  const { setManualLocation } = useCurrentLocation();

  const [forecast, setForecast] = useState<SolarForecastResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [portableAdvice, setPortableAdvice] = useState<PortablePanelAdvice | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [overrideLocation, setOverrideLocation] = useState<LocationResult | null>(null);

  const panelData = extractPanelData(getEffectiveComponents(system), locationProfile);
  const hasPanels = panelData !== null;

  const activeLat = overrideLocation?.lat ?? locationProfile?.lat ?? null;
  const activeLon = overrideLocation?.lon ?? locationProfile?.lon ?? null;
  const activeLocationName = overrideLocation?.name ?? locationProfile?.locationName ?? null;

  const tilt = panelData?.primaryTilt ?? locationProfile?.tilt ?? 15;
  const roofDirection = panelData?.primaryRoofDirection ?? locationProfile?.roofDirection ?? 180;

  // Missing data gate — only block on location (panels optional — show weather without yield)
  const missingItems: { label: string; link: string; icon: string }[] = [];
  if (!activeLat || !activeLon) missingItems.push({ label: "Add a location to your setup", link: "/locations", icon: "ri-map-pin-line" });

  const loadForecast = useCallback(async (lat: number, lon: number) => {
    setLoading(true); setError(null);
    try {
      const result = await fetchSolarForecast(lat, lon, tilt, roofDirection);
      if (panelData) {
        // Use per-rig system efficiency instead of hardcoded 0.80
        const sysEff = getEffectiveSystemEfficiency(system);
        result.daily = result.daily.map((d) => ({ ...d, estimatedYieldWh: Math.round(d.estimatedPsh * panelData.totalWp * sysEff.combined) }));
      }
      setForecast(result);
    } catch { setError("Couldn't load forecast — check your connection"); }
    finally { setLoading(false); }
  }, [tilt, roofDirection, panelData]);

  useEffect(() => {
    if (activeLat && activeLon) loadForecast(activeLat, activeLon);
  }, [activeLat, activeLon, loadForecast]);

  useEffect(() => {
    if (!forecast || !panelData || !activeLat || !activeLon) return;
    const day = forecast.daily[selectedDayIdx];
    if (!day) return;
    const hourly = forecast.hourlyByDay[day.date] ?? [];
    if (hourly.length === 0) return;
    if (panelData.isPortable || panelData.isFlexible || panelData.hasPortableZone) {
      setPortableAdvice(calcPortablePanelAdvice(day.date, hourly, activeLat, activeLon, panelData.watts, panelData.qty));
    } else {
      setPortableAdvice(null);
    }
  }, [forecast, selectedDayIdx, panelData, activeLat, activeLon]);

  const handleLocationSelect = (r: LocationResult) => {
    setOverrideLocation(r);
    setShowLocationPicker(false);
    // Also sync to all other dashboard widgets globally
    setManualLocation({
      name: r.name,
      lat: r.lat,
      lon: r.lon,
      country: r.country ?? null,
      state: r.state ?? null,
      postcode: r.postcode ?? null,
    });
  };

  if (missingItems.length > 0) return <MissingDataGate missingItems={missingItems} />;

  const selectedDay = forecast?.daily[selectedDayIdx] ?? null;
  const yieldWh = selectedDay?.estimatedYieldWh ?? 0;
  const yieldColor = hasPanels ? getYieldColor(yieldWh, dailyLoadWh) : "var(--color-ink-faint)";
  const yieldLabel = hasPanels ? getYieldLabel(yieldWh, dailyLoadWh) : "";
  const surplus = yieldWh - dailyLoadWh;

  const parkingAdvice = selectedDay && activeLat && activeLon && panelData?.supportsDirectionAdvice
    ? calcOptimalParkingDirection(activeLat, activeLon, selectedDay.date)
    : null;

  return (
    <div className="bg-[var(--color-card)] border border-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-5 pt-5 pb-4 border-b border-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]">
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <div className="w-9 h-9 flex items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_12%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] flex-shrink-0">
            <i className="ri-flashlight-line text-[var(--color-warning)] text-base" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[var(--color-ink)]">Charging Strategy</h3>
              {powerModel?.isMonitoringConnected && powerModel.inputs.solar.totalW > 0 && (
                <span className="flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-full"
                  style={{ background: "color-mix(in srgb, var(--color-success) 10%, transparent)", color: "var(--color-success)" }}>
                  <span className="w-1.5 h-1.5 rounded-full animate-pulse inline-block" style={{ background: "var(--color-success)" }} />
                  {powerModel.inputs.solar.totalW}W Live
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              <i className="ri-map-pin-line text-[9px] text-[var(--color-ink)]/30 flex-shrink-0" />
              <span className="text-[10px] text-[var(--color-ink)]/35 truncate max-w-[120px]">{activeLocationName?.split(",")[0] ?? "Your location"}</span>
              {overrideLocation && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] text-[var(--color-warning)] border border-[color-mix(in_srgb,var(--color-warning)_20%,transparent)] whitespace-nowrap">Preview</span>}
              <button
                onClick={() => setShowLocationPicker((v) => !v)}
                className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-semibold border border-[color-mix(in_srgb,var(--color-ink)_10%,transparent)] text-[var(--color-ink)]/30 hover:text-[var(--color-ink)]/55 hover:border-[color-mix(in_srgb,var(--color-ink)_20%,transparent)] bg-[color-mix(in_srgb,var(--color-ink)_3%,transparent)] transition-all cursor-pointer whitespace-nowrap"
              >
                <i className="ri-map-pin-2-line text-[9px]" />Change
              </button>
              {overrideLocation && (
                <button onClick={() => setOverrideLocation(null)}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-semibold border border-[color-mix(in_srgb,var(--color-warning)_30%,transparent)] text-[var(--color-warning)] hover:bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] bg-[color-mix(in_srgb,var(--color-warning)_8%,transparent)] transition-all cursor-pointer whitespace-nowrap"
                >
                  <i className="ri-close-line text-[9px]" />Reset
                </button>
              )}
              {panelData?.hasMultipleZones && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] text-[var(--color-ink)]/40 border border-[color-mix(in_srgb,var(--color-ink)_10%,transparent)] whitespace-nowrap">
                  {panelData.zones.length} zones · {panelData.primaryTilt}° tilt
                </span>
              )}
            </div>
          </div>
        </div>

        {showLocationPicker && (
          <div className="mt-3 p-3 rounded-xl border" style={{ borderColor: "color-mix(in srgb, var(--color-ink) 10%, transparent)", background: "var(--color-surface-muted)" }}>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[10px] font-bold text-[var(--color-ink)]/50">Try a different location for forecast</p>
              <button onClick={() => setShowLocationPicker(false)} className="text-[var(--color-ink)]/30 hover:text-[var(--color-ink)]/60 transition-colors cursor-pointer">
                <i className="ri-close-line text-sm" />
              </button>
            </div>
            <UnifiedLocationPicker
              mode="compact"
              value={overrideLocation}
              onSelect={handleLocationSelect}
              onClear={() => { setOverrideLocation(null); setShowLocationPicker(false); }}
              placeholder="Search suburb, city..."
              accentColor="var(--color-warning)"
              showTypeLabels={false}
              showGPS={false}
              autoFocus={true}
            />
          </div>
        )}
      </div>

      {loading && (
        <div className="px-5 py-8 flex flex-col items-center gap-3">
          <i className="ri-loader-4-line text-2xl text-[var(--color-ink)]/20 animate-spin" />
          <p className="text-xs text-[var(--color-ink)]/30">Fetching 14-day solar forecast...</p>
        </div>
      )}

      {error && !loading && (
        <div className="px-5 py-5 flex items-center gap-3">
          <i className="ri-error-warning-line text-[var(--color-danger)] text-sm flex-shrink-0" />
          <p className="text-xs text-[var(--color-danger)]/70 flex-1">{error}</p>
          <button onClick={() => activeLat && activeLon && loadForecast(activeLat, activeLon)} className="text-xs font-bold text-[var(--color-build)] hover:text-[var(--color-build)] transition-colors cursor-pointer whitespace-nowrap">Retry</button>
        </div>
      )}

      {forecast && !loading && (
        <div className="px-5 py-4 flex flex-col gap-4">
          <DaySelector
            days={forecast.daily}
            selectedIdx={selectedDayIdx}
            onSelect={setSelectedDayIdx}
            panelData={panelData ?? { totalWp: 0 } as PanelData}
            dailyLoadWh={dailyLoadWh}
            hasPanels={hasPanels}
            system={system}
          />

          {selectedDay && (
            <div className="flex flex-col gap-3">
              {/* Date + condition */}
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-[var(--color-ink)]">{formatDate(selectedDay.date)}</p>
                  <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                    <span className="text-[10px] font-semibold" style={{ color: selectedDay.conditionColor }}>{selectedDay.conditionLabel}</span>
                    <span className="text-[10px] text-[var(--color-ink)]/25">·</span>
                    <span className="text-[10px] text-[var(--color-ink)]/35">{Math.round(selectedDay.cloudCoverMean)}% cloud</span>
                    {selectedDay.tempMax !== null && selectedDay.tempMin !== null && (
                      <>
                        <span className="text-[10px] text-[var(--color-ink)]/25">·</span>
                        <span className="text-[10px] text-[var(--color-ink)]/50 font-semibold">
                          {selectedDay.tempMax}{tempUnit} / {selectedDay.tempMin}{tempUnit}
                        </span>
                      </>
                    )}
                  </div>
                </div>
                {/* Only show kWh if user has panels */}
                {hasPanels && (
                  <div className="text-right">
                    <p className="text-lg font-extrabold" style={{ color: yieldColor }}>{(yieldWh / 1000).toFixed(2)} kWh</p>
                    <p className="text-[10px] text-[var(--color-ink)]/35">estimated yield</p>
                  </div>
                )}
              </div>

              {/* No panels nudge */}
              {!hasPanels && (
                <Link to="/rigs"
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-warning)_6%,transparent)] border border-[color-mix(in_srgb,var(--color-warning)_15%,transparent)] hover:bg-[color-mix(in_srgb,var(--color-warning)_10%,transparent)] transition-all cursor-pointer"
                >
                  <i className="ri-sun-line text-[var(--color-warning)] text-sm flex-shrink-0" />
                  <p className="text-[11px] text-[var(--color-warning)]/70 flex-1">Add solar panels to see yield forecast</p>
                  <i className="ri-arrow-right-line text-[var(--color-warning)]/40 text-xs flex-shrink-0" />
                </Link>
              )}

              {/* Yield vs load bar — only with panels */}
              {hasPanels && dailyLoadWh > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] text-[var(--color-ink)]/40">Solar yield vs daily load</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ backgroundColor: `${yieldColor}18`, color: yieldColor }}>
                      {yieldLabel}{surplus !== 0 && <span className="ml-1">({surplus > 0 ? "+" : ""}{(surplus / 1000).toFixed(2)} kWh)</span>}
                    </span>
                  </div>
                  <div className="h-2 bg-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] rounded-full overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-500" style={{ width: `${Math.min(100, (yieldWh / dailyLoadWh) * 100)}%`, backgroundColor: yieldColor }} />
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-[9px] text-[var(--color-ink)]/25">0</span>
                    <span className="text-[9px] text-[var(--color-ink)]/25">{(dailyLoadWh / 1000).toFixed(1)} kWh load</span>
                  </div>
                </div>
              )}

              {/* Stats tiles */}
              <div className={`grid gap-2 ${hasPanels ? "grid-cols-2" : "grid-cols-1"}`}>
                <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)] border border-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]">
                  <div className="w-5 h-5 flex items-center justify-center"><i className="ri-sun-line text-xs text-[var(--color-warning)]" /></div>
                  <p className="text-sm font-bold text-[var(--color-ink)]">{selectedDay.estimatedPsh.toFixed(1)}h</p>
                  <p className="text-[9px] text-[var(--color-ink)]/30 leading-tight">Peak Sun Hours</p>
                  <p className="text-[8px] text-[var(--color-ink)]/20 leading-tight">Today&apos;s forecast</p>
                </div>
                {hasPanels && panelData && panelData.totalWp > 0 && (
                  <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)] border border-[color-mix(in_srgb,var(--color-ink)_6%,transparent)]">
                    <div className="w-5 h-5 flex items-center justify-center"><i className="ri-flashlight-line text-xs text-[var(--color-build)]" /></div>
                    <p className="text-sm font-bold text-[var(--color-ink)]">{panelData.totalWp}Wp</p>
                    <p className="text-[9px] text-[var(--color-ink)]/30 leading-tight">Panel Output</p>
                    <p className="text-[8px] text-[var(--color-ink)]/20 leading-tight">{panelData.qty} × {panelData.watts}W</p>
                  </div>
                )}
              </div>

              {/* Zone breakdown */}
              {panelData?.hasMultipleZones && <ZoneBreakdownStrip zones={panelData.zones} />}

              {/* Shortfall warning */}
              {hasPanels && dailyLoadWh > 0 && yieldWh < dailyLoadWh * 0.85 && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-start gap-3 px-3 py-3 rounded-xl bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-danger)_20%,transparent)]">
                    <i className="ri-alert-line text-[var(--color-danger)] text-sm flex-shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-[var(--color-danger)]">Solar shortfall today</p>
                      <p className="text-[11px] text-[var(--color-danger)]/60 leading-relaxed mt-0.5">
                        Forecast yield ({(yieldWh / 1000).toFixed(2)} kWh) is {Math.round((1 - yieldWh / dailyLoadWh) * 100)}% below your daily load. Reduce non-essential loads to stretch your battery.
                      </p>
                    </div>
                  </div>
                  {(() => {
                    const selectedCharging = locationProfile?.selectedCharging ?? [];
                    const hasShorePower = selectedCharging.includes("shore") || selectedCharging.includes("inverter-charger");
                    if (!hasShorePower) return null;
                    const deficitWh = dailyLoadWh - yieldWh;
                    const recoveryHours = Math.ceil(deficitWh / 500);
                    return (
                      <div className="flex items-start gap-3 px-3 py-3 rounded-xl bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)] border border-[color-mix(in_srgb,var(--color-ink)_10%,transparent)]">
                        <i className="ri-plug-2-line text-[var(--color-ink)]/30 text-sm flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-[var(--color-ink)]/50">Shore power backup available</p>
                          <p className="text-[11px] text-[var(--color-ink)]/30 leading-relaxed mt-0.5">
                            ~<strong className="text-[var(--color-ink)]/50">{recoveryHours}h plugged in</strong> would recover today&apos;s {(deficitWh / 1000).toFixed(2)} kWh deficit.
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Portable panel advice */}
              {portableAdvice && panelData && (panelData.isPortable || panelData.isFlexible || panelData.hasPortableZone) && (
                <div className="bg-[var(--color-surface-muted)] border border-[color-mix(in_srgb,var(--color-ink)_8%,transparent)] rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-6 h-6 flex items-center justify-center rounded-lg bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] flex-shrink-0">
                      <i className="ri-compass-3-line text-[var(--color-success)] text-sm" />
                    </div>
                    <h4 className="text-xs font-bold text-[var(--color-ink)]">
                      {panelData.isPortable ? "Portable Panel" : panelData.isFlexible ? "Flexible Panel" : "Portable Zone"} Advice
                    </h4>
                    <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full bg-[color-mix(in_srgb,var(--color-success)_15%,transparent)] text-[var(--color-success)] border border-[color-mix(in_srgb,var(--color-success)_20%,transparent)] whitespace-nowrap">{formatDate(portableAdvice.date)}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-3">
                    <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_15%,transparent)]">
                      <p className="text-[9px] text-[var(--color-success)]/60 uppercase tracking-wider">Best window</p>
                      <p className="text-sm font-bold text-[var(--color-success)]">{formatHour(portableAdvice.bestStartHour)} – {formatHour(portableAdvice.bestEndHour)}</p>
                    </div>
                    <div className="flex flex-col gap-1 px-3 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-success)_8%,transparent)] border border-[color-mix(in_srgb,var(--color-success)_15%,transparent)]">
                      <p className="text-[9px] text-[var(--color-success)]/60 uppercase tracking-wider">Face panels</p>
                      <p className="text-sm font-bold text-[var(--color-success)]">{portableAdvice.bestAzimuthLabel}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-[color-mix(in_srgb,var(--color-ink)_4%,transparent)] border border-[color-mix(in_srgb,var(--color-ink)_6%,transparent)] mb-3">
                    <div className="flex-1 text-center">
                      <p className="text-[9px] text-[var(--color-ink)]/30 uppercase tracking-wider mb-0.5">Following advice</p>
                      <p className="text-sm font-bold text-[var(--color-success)]">{(portableAdvice.estimatedYieldWh / 1000).toFixed(2)} kWh</p>
                    </div>
                    <div className="w-px h-8 bg-white/10 flex-shrink-0" />
                    <div className="flex-1 text-center">
                      <p className="text-[9px] text-[var(--color-ink)]/30 uppercase tracking-wider mb-0.5">Without advice</p>
                      <p className="text-sm font-bold text-[var(--color-ink)]/40">{(portableAdvice.estimatedYieldWithoutWh / 1000).toFixed(2)} kWh</p>
                    </div>
                    <div className="w-px h-8 bg-white/10 flex-shrink-0" />
                    <div className="flex-1 text-center">
                      <p className="text-[9px] text-[var(--color-ink)]/30 uppercase tracking-wider mb-0.5">Gain</p>
                      <p className="text-sm font-bold text-[var(--color-success)]">+{((portableAdvice.estimatedYieldWh - portableAdvice.estimatedYieldWithoutWh) / 1000).toFixed(2)} kWh</p>
                    </div>
                  </div>
                  <HourlyChart hourlyData={forecast.hourlyByDay[selectedDay.date] ?? []} bestStart={portableAdvice.bestStartHour} bestEnd={portableAdvice.bestEndHour} />
                </div>
              )}

              {/* Roof tilt panels */}
              {parkingAdvice && panelData?.isRoofTilt && (
                <div className="flex items-start gap-3 px-3 py-3 rounded-xl bg-[var(--color-cool)]/8 border border-[var(--color-cool)]/20">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--color-cool)]/15 flex-shrink-0">
                    <i className="ri-compass-3-line text-[var(--color-cool)] text-sm" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[var(--color-cool)]">Tilt Panel Direction</p>
                    <p className="text-[11px] text-[var(--color-cool)]/60 leading-relaxed mt-0.5">
                      {parkingAdvice.explanation}. Tilt your panels toward <strong className="text-[var(--color-cool)]">{azimuthToCompass(portableAdvice?.peakSunAzimuth ?? parkingAdvice.facingDeg)}</strong> for maximum yield today.
                    </p>
                  </div>
                </div>
              )}

              {/* Marine moveable */}
              {parkingAdvice && panelData?.isMarineMoveable && (
                <div className="flex items-start gap-3 px-3 py-3 rounded-xl bg-[var(--color-cool)]/8 border border-[var(--color-cool)]/20">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--color-cool)]/15 flex-shrink-0">
                    <i className="ri-ship-line text-[var(--color-cool)] text-sm" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[var(--color-cool)]">Anchoring Direction</p>
                    <p className="text-[11px] text-[var(--color-cool)]/60 leading-relaxed mt-0.5">{parkingAdvice.explanation}</p>
                    <span className="inline-flex items-center gap-1 mt-2 text-[10px] font-bold px-2 py-1 rounded-lg bg-[var(--color-cool)]/15 text-[var(--color-cool)] border border-[var(--color-cool)]/25 whitespace-nowrap">
                      <i className="ri-compass-3-line text-[9px]" />Face {parkingAdvice.facingLabel}
                    </span>
                  </div>
                </div>
              )}

              {/* Fixed roof panels */}
              {parkingAdvice && panelData?.isRoofFixed && !panelData.isMarineMoveable && (
                <div className="flex items-start gap-3 px-3 py-3 rounded-xl bg-[var(--color-cool)]/8 border border-[var(--color-cool)]/20">
                  <div className="w-7 h-7 flex items-center justify-center rounded-lg bg-[var(--color-cool)]/15 flex-shrink-0">
                    <i className="ri-compass-3-line text-[var(--color-cool)] text-sm" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-bold text-[var(--color-cool)]">Parking Direction</p>
                    <p className="text-[11px] text-[var(--color-cool)]/60 leading-relaxed mt-0.5">{parkingAdvice.explanation}</p>
                    <span className="inline-flex items-center gap-1 mt-2 text-[10px] font-bold px-2 py-1 rounded-lg bg-[var(--color-cool)]/15 text-[var(--color-cool)] border border-[var(--color-cool)]/25 whitespace-nowrap">
                      <i className="ri-compass-3-line text-[9px]" />Face {parkingAdvice.facingLabel}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
