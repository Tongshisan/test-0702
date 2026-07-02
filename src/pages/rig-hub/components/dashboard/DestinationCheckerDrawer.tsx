import { useState, useCallback, useMemo } from "react";
import type { OffGridSystem, LocationProfile } from "@/lib/systemData";
import { upsertLocationProfileAsync, upsertSystemAsync, generateId } from "@/lib/systemData";
import { systemLinkedSolarArrays } from "@/lib/componentsBridge";
import { computeArrayDerating } from "@/lib/solarEngine";
import { fetchSolarProfile } from "@/lib/solarApi";
import TripLocationPreview from "@/pages/trip-mode/components/TripLocationPreview";
import ComparisonCard from "@/pages/trip-mode/components/ComparisonCard";
import SmartSuggestions from "@/pages/trip-mode/components/SmartSuggestions";
import TripSkeletonLoader from "@/pages/trip-mode/components/TripSkeletonLoader";
import type { TripResult } from "@/pages/trip-mode/types";
import type { LocationResult } from "@/components/feature/UnifiedLocationPicker";
import type { SeasonalPortableConfig } from "./PortableDeployPanel";
import type { Season } from "@/hooks/useSeasonalProfile";
import { broadcastLocationChange, toEffectiveLocation } from "@/hooks/useCurrentLocation";
import { useToast } from "@/contexts/ToastContext";

// ──────────────────────────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  onClose: () => void;
  system: OffGridSystem;
  locationProfile: LocationProfile | null;
  locationProfiles: LocationProfile[];
  activeSeason: Season;
  /** Already-computed PSH for active season */
  psh: number;
  /** Temp mean (°C) for active season */
  tempMeanC: number | null;
  /** Realistic solar Wh for active location */
  solarWh: number;
  /** Daily demand (Wh) for active season */
  demand: number;
  /** Usable battery Wh */
  usableWh: number;
  /** Effective total solar W (deployed arrays) */
  effectiveTotalSolarW: number;
  /** Panel retention % for fallback calcs */
  retentionPct: number;
  /** Seasonal portable configs */
  seasonalPortableConfigs: SeasonalPortableConfig[];
  /** Season month index (1-12) for solar API */
  seasonMonth: number;
  /** Trip days for scenario */
  scenarioDays: number;
  /** Accent color from active season */
  accentColor: string;
  /** Called after a location is persisted so the parent can reload */
  onSystemChanged?: () => void;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

const DURATION_OPTIONS: { id: "weekend" | "week" | "fulltime"; label: string; days: number }[] = [
  { id: "weekend", label: "Weekend", days: 2 },
  { id: "week", label: "Week", days: 7 },
  { id: "fulltime", label: "Full-time", days: 14 },
];

function getSeasonForMonth(month: number, isSouthernHemisphere: boolean): Season {
  const m = ((month - 1) % 12) + 1;
  if (isSouthernHemisphere) {
    if ([12, 1, 2].includes(m)) return "summer";
    if ([3, 4, 5].includes(m)) return "autumn";
    if ([6, 7, 8].includes(m)) return "winter";
    return "spring";
  }
  if ([12, 1, 2].includes(m)) return "winter";
  if ([3, 4, 5].includes(m)) return "spring";
  if ([6, 7, 8].includes(m)) return "summer";
  return "autumn";
}

function seasonLabel(s: Season): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ──────────────────────────────────────────────────────────────────────────────

export default function DestinationCheckerDrawer({
  open,
  onClose,
  system,
  locationProfile,
  locationProfiles,
  activeSeason,
  psh,
  tempMeanC,
  solarWh,
  demand,
  usableWh,
  effectiveTotalSolarW,
  retentionPct,
  seasonalPortableConfigs,
  seasonMonth,
  scenarioDays,
  accentColor,
  onSystemChanged,
}: Props) {
  const { showToast } = useToast();

  // ── User-controlled month + duration ──
  const [selectedMonth, setSelectedMonth] = useState<number>(seasonMonth);
  const [selectedDuration, setSelectedDuration] = useState<"weekend" | "week" | "fulltime">(() => {
    if (scenarioDays >= 10) return "fulltime";
    if (scenarioDays >= 5) return "week";
    return "weekend";
  });

  const tripDays = DURATION_OPTIONS.find((d) => d.id === selectedDuration)?.days ?? scenarioDays;

  // ── Filter location profiles to this rig only (deduped by ID) ──
  const rigLocationProfiles = useMemo(() => {
    if (!system?.id) return locationProfiles;
    return locationProfiles
      .filter((p) =>
        p.systemId === system.id ||
        system.locationProfileIds?.includes(p.id) ||
        p.id === system.activeLocationProfileId
      )
      .filter((p, i, arr) => arr.findIndex((x) => x.id === p.id) === i);
  }, [locationProfiles, system]);

  // ── Preview location state ──
  const [previewLocation, setPreviewLocation] = useState<LocationResult | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [previewPsh, setPreviewPsh] = useState<number | null>(null);
  const [previewTempMeanC, setPreviewTempMeanC] = useState<number | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewSeason, setPreviewSeason] = useState<Season | null>(null);

  // ── All active arrays (for preview solar calc) ──
  const allArrays = useMemo(() => systemLinkedSolarArrays(system), [system]);

  const portableArrayIds = useMemo(() => {
    const ids = new Set<string>();
    for (const arr of allArrays) {
      if (
        arr.mounting === "portable" ||
        arr.mountType === "portable-ground" ||
        (arr.name ?? "").toLowerCase().includes("blanket") ||
        (arr.name ?? "").toLowerCase().includes("portable")
      ) {
        ids.add(arr.id);
      }
    }
    return ids;
  }, [allArrays]);

  // ── Home result for ComparisonCard ──
  const coveragePct = demand > 0 ? Math.round((solarWh / demand) * 100) : 0;
  const autonomyD = demand > 0 ? Math.round((usableWh / demand) * 10) / 10 : 0;

  const homeResult: TripResult = useMemo(() => ({
    location: locationProfile?.locationName ?? "Home",
    lat: locationProfile?.lat ?? 0,
    lon: locationProfile?.lon ?? 0,
    avgSunHours: psh,
    dailyYieldWh: solarWh,
    dailyLoadWh: demand,
    coveragePercent: coveragePct,
    autonomyDays: autonomyD,
    verdict: solarWh >= demand ? "great" : coveragePct >= 80 ? "ok" : coveragePct >= 60 ? "tight" : "insufficient",
    tips: [],
    monthlyData: [],
  }), [locationProfile, psh, solarWh, demand, coveragePct, autonomyD]);

  // ── Preview solar calc ──
  const previewSolarWh = useMemo(() => {
    if (!previewPsh || !isPreviewing || allArrays.length === 0) return 0;
    const safePsh = (previewPsh > 0 && isFinite(previewPsh)) ? previewPsh : 4;
    let totalWh = 0;
    const effectiveSeason = previewSeason ?? activeSeason;
    for (const arr of allArrays) {
      const arrW = (arr.wattsPerPanel ?? 0) * (arr.qty ?? 1);
      if (arrW <= 0) continue;
      const isPortable = portableArrayIds.has(arr.id);
      const savedCfg = isPortable
        ? seasonalPortableConfigs.find((c) => c.arrayId === arr.id && c.season === effectiveSeason) ?? null
        : null;
      const result = computeArrayDerating(
        {
          wattsPerPanel: arr.wattsPerPanel,
          qty: arr.qty,
          voc: arr.voc,
          vmp: arr.vmp,
          isc: arr.isc,
          imp: arr.imp,
          seriesCount: arr.seriesCount ?? 1,
          parallelCount: arr.parallelCount ?? 1,
          panelTechnology: (arr.panelTechnology as import("@/lib/solarEngine").PanelTechnology) ?? "perc",
          mountType: arr.mountType ?? "standoff-brackets",
          tiltAngle: arr.tiltAngle,
          azimuth: arr.azimuth,
          shadeRisk: arr.shadeRisk ?? "light",
          soilingLevel: arr.soilingLevel ?? "average",
          panelAge: arr.panelAge ?? "new",
        },
        {
          systemType: system.type ?? "van",
          latitude: previewLocation?.lat ?? null,
          pshIsSeasonal: true,
          avgSunHours: safePsh,
          seasonScenario: effectiveSeason,
          realTempMeanC: previewTempMeanC,
          systemVoltage: system.voltage,
        },
      );
      totalWh += isFinite(result.realisticKwh) ? Math.round(result.realisticKwh * 1000) : 0;
    }
    return totalWh;
  }, [previewPsh, isPreviewing, allArrays, portableArrayIds, seasonalPortableConfigs, system, previewLocation, previewSeason, activeSeason, previewTempMeanC]);

  const previewCoverage = demand > 0 ? Math.round((previewSolarWh / demand) * 100) : 0;

  const previewResult: TripResult | null = useMemo(() => {
    if (!previewLocation || !previewPsh) return null;
    const effectiveSolarWh = previewSolarWh > 0
      ? previewSolarWh
      : Math.round(effectiveTotalSolarW * previewPsh * retentionPct / 100);
    const coverage = demand > 0 ? Math.round((effectiveSolarWh / demand) * 100) : 0;
    return {
      location: previewLocation.name,
      lat: previewLocation.lat,
      lon: previewLocation.lon,
      avgSunHours: previewPsh,
      dailyYieldWh: effectiveSolarWh,
      dailyLoadWh: demand,
      coveragePercent: coverage,
      autonomyDays: demand > 0 ? Math.round((usableWh / demand) * 10) / 10 : 0,
      verdict: coverage >= 100 ? "great" : coverage >= 80 ? "ok" : coverage >= 60 ? "tight" : "insufficient",
      tips: [],
      monthlyData: [],
    };
  }, [previewLocation, previewPsh, previewSolarWh, effectiveTotalSolarW, retentionPct, demand, usableWh]);

  // ── Handlers ──
  const handlePreviewLocation = useCallback(async (loc: LocationResult) => {
    setPreviewLocation(loc);
    setIsPreviewing(true);
    setPreviewLoading(true);
    setPreviewPsh(null);
    setPreviewTempMeanC(null);

    // Hemisphere detection — derive correct season for the selected month
    const country = loc.country?.toLowerCase() ?? "";
    const locName = loc.name.toLowerCase();
    const isSH = [
      "au", "australia", "nz", "new zealand", "za", "south africa",
      "cl", "chile", "ar", "argentina", "br", "brazil",
    ].includes(country)
      || ["tasmania", "victoria", "queensland", "nsw", "south australia", "western australia"].some((k) => locName.includes(k));

    const currentIsSH = (locationProfile?.lat ?? 0) < 0;
    const destSeason = getSeasonForMonth(selectedMonth, isSH);
    setPreviewSeason(destSeason);

    try {
      const profile = await fetchSolarProfile(loc.lat, loc.lon, 15, 180);
      // Defensive: monthly might be missing or malformed in edge cases
      const monthly = Array.isArray(profile?.monthly) ? profile.monthly : [];
      const monthData = monthly.find((m) => m.month === selectedMonth) ?? monthly[0] ?? null;
      setPreviewPsh(monthData?.psh ?? psh);
      setPreviewTempMeanC(null);
    } catch {
      setPreviewPsh(psh);
    }
    setPreviewLoading(false);
  }, [selectedMonth, locationProfile?.lat, psh]);

  const handleResetToActive = useCallback(() => {
    setPreviewLocation(null);
    setIsPreviewing(false);
    setPreviewPsh(null);
    setPreviewTempMeanC(null);
    setPreviewLoading(false);
    setPreviewSeason(null);
  }, []);

  // ── Persist preview location as active ──
  const [isSettingActive, setIsSettingActive] = useState(false);

  const handleSetActiveAndPersist = useCallback(async (loc: LocationResult) => {
    setIsSettingActive(true);
    try {
      const now = new Date().toISOString();
      const newProfile: LocationProfile = {
        id: generateId("loc"),
        systemId: system.id,
        name: loc.name.split(",")[0].trim(),
        locationName: loc.name,
        lat: loc.lat,
        lon: loc.lon,
        country: loc.country ?? null,
        selectedSeasons: locationProfile?.selectedSeasons ?? ["summer", "autumn", "winter", "spring"],
        avgSunHours: previewPsh ?? 4,
        tilt: 0,
        roofDirection: loc.lat >= 0 ? 180 : 0,
        shadeRisk: "medium",
        selectedMount: "roof",
        selectedCharging: [],
        installationZones: [],
        autonomyDays: 2,
        isHome: false,
        createdAt: now,
        updatedAt: now,
      };

      await upsertLocationProfileAsync(newProfile);

      const updatedProfileIds = Array.from(
        new Set([...(system.locationProfileIds ?? []), newProfile.id])
      );

      const updatedSystem = {
        ...system,
        activeLocationProfileId: newProfile.id,
        locationProfileIds: updatedProfileIds,
        updatedAt: now,
      };
      await upsertSystemAsync(updatedSystem);

      broadcastLocationChange(toEffectiveLocation(null, newProfile));
      window.dispatchEvent(new CustomEvent("offgrid:rig-saved"));

      showToast(
        `${loc.name.split(",")[0]} is now your active location`,
        "success",
        "Solar estimates and trip readiness have updated for this location"
      );

      handleResetToActive();
      onSystemChanged?.();
    } catch (err) {
      console.error("Failed to set active location:", err);
      const message = err instanceof Error ? err.message : "Could not save location. Please try again.";
      showToast(message, "error", "Check your connection and try again");
    } finally {
      setIsSettingActive(false);
    }
  }, [system, locationProfile, previewPsh, handleResetToActive, onSystemChanged, showToast]);

  const handleClose = useCallback(() => {
    handleResetToActive();
    onClose();
  }, [handleResetToActive, onClose]);

  // Context strings for ComparisonCard
  const activeContext = useMemo(() => {
    const isSH = (locationProfile?.lat ?? 0) < 0;
    const homeSeason = getSeasonForMonth(seasonMonth, isSH);
    const durLabel = DURATION_OPTIONS.find((d) => d.id === selectedDuration)?.label ?? "";
    return `${seasonLabel(homeSeason)} (${MONTH_NAMES[seasonMonth - 1]}) · ${durLabel} · ${tripDays}d`;
  }, [locationProfile?.lat, seasonMonth, selectedDuration, tripDays]);

  const previewContext = useMemo(() => {
    if (!previewLocation || !previewSeason) return null;
    const durLabel = DURATION_OPTIONS.find((d) => d.id === selectedDuration)?.label ?? "";
    return `${seasonLabel(previewSeason)} (${MONTH_NAMES[selectedMonth - 1]}) · ${durLabel} · ${tripDays}d`;
  }, [previewLocation, previewSeason, selectedMonth, selectedDuration, tripDays]);

  // ── Render ──
  if (!open) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[200]"
        style={{ background: "rgba(0,0,0,0.3)", backdropFilter: "blur(2px)" }}
        onClick={handleClose}
      />

      {/* Drawer */}
      <div
        className="fixed right-0 top-0 bottom-0 z-[201] flex flex-col overflow-hidden"
        style={{
          width: "min(480px, 95vw)",
          background: "var(--color-card)",
          borderLeft: "1px solid var(--color-surface-border)",
          animation: "drawerSlideIn 240ms cubic-bezier(0.22, 1, 0.36, 1) forwards",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b flex-shrink-0"
          style={{
            borderColor: `color-mix(in srgb, ${accentColor} 20%, var(--color-surface-border))`,
            background: `color-mix(in srgb, ${accentColor} 5%, var(--color-card))`,
            borderTop: `2px solid ${accentColor}`,
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 flex items-center justify-center rounded-xl flex-shrink-0"
              style={{ background: `color-mix(in srgb, ${accentColor} 12%, transparent)` }}
            >
              <i className="ri-map-pin-range-line text-sm" style={{ color: accentColor }} />
            </div>
            <div>
              <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>Destination Checker</p>
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                See if your rig can handle a new location
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg cursor-pointer transition-all hover:opacity-70"
            style={{ background: "var(--color-surface-subtle)", color: "var(--color-ink-muted)" }}
          >
            <i className="ri-close-line text-sm" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Location picker */}
          <TripLocationPreview
            activeLocation={locationProfile}
            locationProfiles={rigLocationProfiles}
            previewLocation={previewLocation}
            isPreviewing={isPreviewing}
            onPreviewLocation={handlePreviewLocation}
            onSetActiveLocation={handleSetActiveAndPersist}
            onResetToActive={handleResetToActive}
            accentColor={accentColor}
            isSavingActive={isSettingActive}
          />

          {/* Month + Duration selectors */}
          <div className="flex items-center gap-2">
            {/* Month */}
            <div className="flex-1">
              <label className="block text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>
                Month
              </label>
              <select
                value={selectedMonth}
                onChange={(e) => {
                  const m = parseInt(e.target.value, 10);
                  setSelectedMonth(m);
                  // If already previewing, re-derive season and re-fetch
                  if (isPreviewing && previewLocation) {
                    const country = previewLocation.country?.toLowerCase() ?? "";
                    const locName = previewLocation.name.toLowerCase();
                    const isSH = [
                      "au", "australia", "nz", "new zealand", "za", "south africa",
                      "cl", "chile", "ar", "argentina", "br", "brazil",
                    ].includes(country)
                      || ["tasmania", "victoria", "queensland", "nsw", "south australia", "western australia"].some((k) => locName.includes(k));
                    const destSeason = getSeasonForMonth(m, isSH);
                    setPreviewSeason(destSeason);
                    // Re-fetch PSH for new month
                    setPreviewLoading(true);
                    fetchSolarProfile(previewLocation.lat, previewLocation.lon, 15, 180)
                      .then((profile) => {
                        const monthly = Array.isArray(profile?.monthly) ? profile.monthly : [];
                        const monthData = monthly.find((d) => d.month === m) ?? monthly[0] ?? null;
                        setPreviewPsh(monthData?.psh ?? psh);
                      })
                      .catch(() => setPreviewPsh(psh))
                      .finally(() => setPreviewLoading(false));
                  }
                }}
                className="w-full px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer"
                style={{
                  background: "var(--color-surface-subtle)",
                  color: "var(--color-ink)",
                  border: "1px solid var(--color-surface-border)",
                }}
              >
                {MONTH_NAMES.map((name, i) => (
                  <option key={name} value={i + 1}>{name}</option>
                ))}
              </select>
            </div>
            {/* Duration */}
            <div className="flex-1">
              <label className="block text-[9px] font-black uppercase tracking-wider mb-1" style={{ color: "var(--color-ink-faint)" }}>
                Trip length
              </label>
              <div className="flex gap-1">
                {DURATION_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setSelectedDuration(opt.id)}
                    className="flex-1 px-2 py-2 rounded-xl text-[10px] font-bold cursor-pointer whitespace-nowrap transition-all"
                    style={{
                      background: selectedDuration === opt.id
                        ? `color-mix(in srgb, ${accentColor} 12%, var(--color-surface-subtle))`
                        : "var(--color-surface-subtle)",
                      color: selectedDuration === opt.id ? accentColor : "var(--color-ink-muted)",
                      border: `1px solid ${selectedDuration === opt.id
                        ? `color-mix(in srgb, ${accentColor} 30%, var(--color-surface-border))`
                        : "var(--color-surface-border)"}`,
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Hemisphere mismatch banner */}
          {isPreviewing && previewSeason && previewLocation && (
            <div
              className="flex items-start gap-2 px-3 py-2 rounded-lg"
              style={{ background: "rgba(56,189,248,0.08)", border: "1px solid rgba(56,189,248,0.2)" }}
            >
              <i className="ri-earth-line text-xs flex-shrink-0 mt-0.5" style={{ color: "#38bdf8" }} />
              <p className="text-[10px]" style={{ color: "var(--color-ink-muted)" }}>
                Showing{" "}
                <strong>{seasonLabel(previewSeason)} ({MONTH_NAMES[selectedMonth - 1]})</strong>{" "}
                solar data for this destination{" "}
                {previewSeason !== activeSeason && `— your home is in ${seasonLabel(activeSeason)}`}.
              </p>
            </div>
          )}

          {/* Loading skeleton */}
          {previewLoading && isPreviewing && (
            <TripSkeletonLoader
              message={`Looking up "${previewLocation?.name ?? "location"}" — fetching solar data...`}
            />
          )}

          {/* Results once loaded */}
          {isPreviewing && !previewLoading && previewResult && (
            <>
              <ComparisonCard
                activeLocation={
                  locationProfile
                    ? { name: locationProfile.locationName, lat: locationProfile.lat ?? 0, lon: locationProfile.lon ?? 0 }
                    : null
                }
                previewLocation={{
                  name: previewLocation?.name ?? "",
                  lat: previewLocation?.lat ?? 0,
                  lon: previewLocation?.lon ?? 0,
                }}
                activeResult={locationProfile ? homeResult : null}
                previewResult={previewResult}
                activeContext={locationProfile ? activeContext : null}
                previewContext={previewContext}
              />

              {previewCoverage < 100 && (
                <SmartSuggestions
                  selectedSystem={system}
                  previewLocation={
                    previewLocation
                      ? { name: previewLocation.name, lat: previewLocation.lat, lon: previewLocation.lon }
                      : null
                  }
                  coveragePercent={previewCoverage}
                  dailyLoadWh={demand}
                  dailyYieldWh={previewSolarWh}
                  selectedSeason={previewSeason ?? activeSeason}
                  month={selectedMonth}
                  tripDays={tripDays}
                  isPreviewing={true}
                />
              )}

              {/* Success state when trip works */}
              {previewCoverage >= 100 && (
                <div
                  className="flex items-center gap-3 px-4 py-3.5 rounded-xl"
                  style={{
                    background: "color-mix(in srgb, var(--color-success) 6%, var(--color-surface-subtle))",
                    border: "1px solid color-mix(in srgb, var(--color-success) 25%, var(--color-surface-border))",
                  }}
                >
                  <i className="ri-checkbox-circle-fill text-lg flex-shrink-0" style={{ color: "var(--color-success)" }} />
                  <div>
                    <p className="text-xs font-extrabold" style={{ color: "var(--color-success)" }}>
                      Your rig handles this destination!
                    </p>
                    <p className="text-[10px] mt-0.5" style={{ color: "var(--color-ink-muted)" }}>
                      {Math.round(previewPsh ?? 0)}h sun, {previewSolarWh > 0 ? previewSolarWh : "—"}Wh/day at {previewLocation?.name?.split(",")[0]}.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Empty state — nothing searched yet */}
          {!isPreviewing && (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <div
                className="w-14 h-14 flex items-center justify-center rounded-2xl"
                style={{ background: `color-mix(in srgb, ${accentColor} 8%, var(--color-surface-subtle))` }}
              >
                <i className="ri-route-line text-2xl" style={{ color: accentColor }} />
              </div>
              <div>
                <p className="text-sm font-extrabold" style={{ color: "var(--color-ink)" }}>
                  Where are you heading?
                </p>
                <p className="text-[11px] leading-relaxed mt-1 max-w-xs" style={{ color: "var(--color-ink-muted)" }}>
                  Search any location in the world to see how your rig will perform — sun hours, daily yield, and whether you'll make it through the trip.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes drawerSlideIn {
          from { transform: translateX(100%); opacity: 0; }
          to   { transform: translateX(0);    opacity: 1; }
        }
      `}</style>
    </>
  );
}